import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { addDays, eachDate, formatDateOnly, monthBounds, parseDateOnly, percent, todayISO, weekRange } from "@/lib/dates";
import { ApiError } from "./errors";
import { LIMITS, claimBlobUpload, readUpload, removeStored, removeTaskFolder, saveTaskFile } from "./files";
import { isTaskCompleted, serializeTask, taskInclude, type TaskRecord } from "./serializers";
import { pushTo } from "./push";
import type { CalendarDay, MumMessage, ProgressReport, RepeatMode, RewardGoal, Rewards, TaskFilters } from "@/lib/types";

async function student() {
  const child = await prisma.user.findFirst({
    where: { role: "CHILD" },
    orderBy: { createdAt: "asc" },
  });
  if (!child) throw new ApiError(500, "No student account is set up");
  return child;
}

export async function getChildId() {
  return (await student()).id;
}

function taskWhere(filters: TaskFilters, childId: string): Prisma.TaskWhereInput {
  const where: Prisma.TaskWhereInput = {};
  if (filters.q) {
    where.OR = [
      { title: { contains: filters.q, mode: "insensitive" } },
      { description: { contains: filters.q, mode: "insensitive" } },
    ];
  }
  if (filters.month && !filters.date) {
    let bounds: { start: string; end: string };
    try {
      bounds = monthBounds(filters.month);
    } catch {
      throw new ApiError(400, "Choose a valid month");
    }
    onOwnDate(where, { gte: parseDateOnly(bounds.start), lte: parseDateOnly(bounds.end) });
  }
  if (filters.from && filters.to && !filters.date) {
    try {
      onOwnDate(where, { gte: parseDateOnly(filters.from), lte: parseDateOnly(filters.to) });
    } catch {
      throw new ApiError(400, "Choose valid dates");
    }
  }
  if (filters.date) onOwnDate(where, { equals: parseDateOnly(filters.date) });
  if (filters.overdue === "true") {
    where.assignedDate = { lt: parseDateOnly(todayISO()) };
    where.NOT = { completions: { some: { childId, isCompleted: true } } };
  }
  if (filters.subjectId) where.subjectId = filters.subjectId;
  if (filters.type === "HOMEWORK" || filters.type === "CLASSWORK") where.type = filters.type;
  if (filters.important === "true") where.isImportant = true;
  if (filters.important === "false") where.isImportant = false;
  if (filters.examId) {
    where.isImportant = true;
    where.examId = filters.examId === "none" ? null : filters.examId;
  }
  if (filters.status === "completed") {
    where.completions = { some: { childId, isCompleted: true } };
  }
  if (filters.status === "pending") {
    where.NOT = { completions: { some: { childId, isCompleted: true } } };
  }
  return where;
}

/**
 * Order of one day's tasks everywhere: the day's own tasks first (newest created on top),
 * then unfinished tasks moved in from earlier days (the most recent day first).
 */
export const TASKS_OF_A_DAY: Prisma.TaskOrderByWithRelationInput[] = [{ originalDate: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }];

/** A task's own date: the day it was set for, even after Mum moved it to another day. */
export function ownDate(task: { assignedDate: Date; originalDate: Date | null }) {
  return formatDateOnly(task.originalDate ?? task.assignedDate);
}

/** Date searches use the task's own date, not the day it was moved to. */
function onOwnDate(where: Prisma.TaskWhereInput, range: Prisma.DateTimeFilter) {
  const and = Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : [];
  where.AND = [...and, { OR: [{ originalDate: null, assignedDate: range }, { originalDate: range }] }];
}

export async function listTasks(filters: TaskFilters) {
  const childId = await getChildId();
  const tasks = await prisma.task.findMany({
    where: taskWhere(filters, childId),
    include: taskInclude,
    orderBy: [{ assignedDate: "desc" }, ...TASKS_OF_A_DAY],
    take: 500,
  });
  // Group by the task's own date (newest day first, or oldest first for a month), keeping each day's order.
  const ascending = Boolean(filters.month && !filters.date);
  const sorted = tasks
    .map((task, index) => ({ task, index, day: ownDate(task) }))
    .sort((a, b) => (a.day === b.day ? a.index - b.index : ascending ? a.day.localeCompare(b.day) : b.day.localeCompare(a.day)))
    .map((item) => item.task);
  return {
    tasks: sorted.map((task) => serializeTask(task, childId)),
    total: sorted.length,
  };
}

export async function getTask(id: string) {
  const childId = await getChildId();
  const task = await prisma.task.findUnique({ where: { id }, include: taskInclude });
  if (!task) throw new ApiError(404, "Task not found");
  return serializeTask(task, childId);
}

async function notifyChildren(task: { id: string; title: string; type: "HOMEWORK" | "CLASSWORK"; isImportant: boolean }) {
  const children = await prisma.user.findMany({ where: { role: "CHILD" } });
  if (children.length === 0) return;
  const kind = task.type === "HOMEWORK" ? "homework" : "classwork";
  await prisma.notification.createMany({
    data: children.map((child) => ({
      userId: child.id,
      taskId: task.id,
      type: task.isImportant ? "IMPORTANT_TASK" : task.type === "HOMEWORK" ? "HOMEWORK_ASSIGNED" : "CLASSWORK_ASSIGNED",
      title: task.isImportant ? `Important ${kind} added` : `New ${kind} assigned`,
      body: task.title,
    })),
  });
  await pushTo(
    children.map((child) => child.id),
    { title: task.isImportant ? `⭐ Important ${kind} from Mum` : `New ${kind} from Mum`, body: task.title, url: "/child" },
  );
}

type IncomingFile = { bytes: Buffer; mime: string; name: string; kind: "IMAGE" | "PDF" };
type StoredUpload = { pathname: string; name: string; kind: "IMAGE" | "PDF" };
type ClaimedFile = {
  filePath: string;
  fileName: string;
  fileType: string;
  sizeBytes: number;
  kind: "IMAGE" | "PDF";
};

async function collectFiles(images: File[], pdfs: File[]) {
  if (images.length > LIMITS.maxImages) {
    throw new ApiError(400, `You can upload up to ${LIMITS.maxImages} images`);
  }
  if (pdfs.length > LIMITS.maxPdfs) {
    throw new ApiError(400, `You can upload up to ${LIMITS.maxPdfs} PDFs`);
  }
  const files: IncomingFile[] = [];
  for (const image of images) {
    const parsed = await readUpload(image, "image");
    files.push({ ...parsed, kind: "IMAGE" });
  }
  for (const pdf of pdfs) {
    const parsed = await readUpload(pdf, "pdf");
    files.push({ ...parsed, kind: "PDF" });
  }
  return files;
}

async function persistFiles(taskId: string, files: IncomingFile[]) {
  const saved = [];
  for (const file of files) {
    const stored = await saveTaskFile(taskId, file.name, file.bytes, file.mime);
    saved.push({ taskId, ...stored, kind: file.kind });
  }
  if (saved.length > 0) {
    await prisma.attachment.createMany({ data: saved });
  }
  return saved;
}

async function claimUploads(items: StoredUpload[]) {
  const images = items.filter((item) => item.kind === "IMAGE").length;
  const pdfs = items.filter((item) => item.kind === "PDF").length;
  if (images > LIMITS.maxImages) throw new ApiError(400, `You can upload up to ${LIMITS.maxImages} images`);
  if (pdfs > LIMITS.maxPdfs) throw new ApiError(400, `You can upload up to ${LIMITS.maxPdfs} PDFs`);
  const claimed: ClaimedFile[] = [];
  try {
    for (const item of items) claimed.push(await claimBlobUpload(item));
    return claimed;
  } catch (error) {
    await Promise.all(claimed.map((file) => removeStored(file.filePath)));
    throw error;
  }
}

async function persistClaimed(taskId: string, files: ClaimedFile[]) {
  if (files.length === 0) return;
  await prisma.attachment.createMany({
    data: files.map((file) => ({ taskId, ...file })),
  });
}

/** The exam of a starred task (it must exist); unstarred tasks have none. */
async function examFor(input: { isImportant: boolean; examId: string | null }) {
  if (!input.isImportant) return null;
  const exam = input.examId ? await prisma.exam.findUnique({ where: { id: input.examId } }) : null;
  if (!exam) throw new ApiError(422, "Choose the exam", { examId: "Choose the exam" });
  return exam.id;
}

export async function createTask(
  input: {
    title: string;
    description: string;
    type: "HOMEWORK" | "CLASSWORK";
    subjectId: string;
    assignedDate: string;
    isImportant: boolean;
    examId: string | null;
    timerMinutes: number | null;
  },
  images: File[],
  pdfs: File[],
  motherId: string,
  stored: StoredUpload[] = [],
) {
  const subject = await prisma.subject.findUnique({ where: { id: input.subjectId } });
  if (!subject) throw new ApiError(422, "Choose a valid subject", { subjectId: "Choose a valid subject" });
  const examId = await examFor(input);
  if ((images.length > 0 || pdfs.length > 0) && stored.length > 0) {
    throw new ApiError(400, "Send each file once");
  }
  const files = stored.length > 0 ? [] : await collectFiles(images, pdfs);
  const claimed = stored.length > 0 ? await claimUploads(stored) : [];
  const task = await prisma.task.create({
    data: {
      title: input.title,
      description: input.description,
      type: input.type,
      subjectId: input.subjectId,
      assignedDate: parseDateOnly(input.assignedDate),
      isImportant: input.isImportant,
      examId,
      timerMinutes: input.timerMinutes,
      createdById: motherId,
    },
  });
  try {
    await persistFiles(task.id, files);
    await persistClaimed(task.id, claimed);
    await notifyChildren(task);
  } catch (error) {
    await prisma.task.delete({ where: { id: task.id } }).catch(() => undefined);
    await Promise.all(claimed.map((file) => removeStored(file.filePath)));
    await removeTaskFolder(task.id);
    throw error;
  }
  return getTask(task.id);
}

export async function updateTask(
  id: string,
  input: {
    title: string;
    description: string;
    type: "HOMEWORK" | "CLASSWORK";
    subjectId: string;
    assignedDate: string;
    isImportant: boolean;
    examId: string | null;
    timerMinutes: number | null;
  },
) {
  const existing = await prisma.task.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, "Task not found");
  const subject = await prisma.subject.findUnique({ where: { id: input.subjectId } });
  if (!subject) throw new ApiError(422, "Choose a valid subject", { subjectId: "Choose a valid subject" });
  const examId = await examFor(input);
  const task = await prisma.task.update({
    where: { id },
    data: {
      title: input.title,
      description: input.description,
      type: input.type,
      subjectId: input.subjectId,
      assignedDate: parseDateOnly(input.assignedDate),
      // Choosing a new date in the edit form makes that the task's own date.
      ...(formatDateOnly(existing.assignedDate) === input.assignedDate ? {} : { originalDate: null }),
      isImportant: input.isImportant,
      examId,
      timerMinutes: input.timerMinutes,
    },
  });
  if (!existing.isImportant && task.isImportant) {
    await notifyChildren(task);
  }
  return getTask(id);
}

export async function addAttachments(taskId: string, images: File[], pdfs: File[], stored: StoredUpload[] = []) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { attachments: true },
  });
  if (!task) throw new ApiError(404, "Task not found");
  if ((images.length > 0 || pdfs.length > 0) && stored.length > 0) {
    throw new ApiError(400, "Send each file once");
  }
  const addedImages = stored.length > 0 ? stored.filter((item) => item.kind === "IMAGE").length : images.length;
  const addedPdfs = stored.length > 0 ? stored.filter((item) => item.kind === "PDF").length : pdfs.length;
  // The child's "finished work" photos don't count towards Mum's attachment limits.
  const mumFiles = task.attachments.filter((item) => !item.isProof);
  const imageCount = mumFiles.filter((item) => item.kind === "IMAGE").length + addedImages;
  const pdfCount = mumFiles.filter((item) => item.kind === "PDF").length + addedPdfs;
  if (imageCount > LIMITS.maxImages) throw new ApiError(400, `You can upload up to ${LIMITS.maxImages} images`);
  if (pdfCount > LIMITS.maxPdfs) throw new ApiError(400, `You can upload up to ${LIMITS.maxPdfs} PDFs`);
  const files = stored.length > 0 ? [] : await collectFiles(images, pdfs);
  const claimed = stored.length > 0 ? await claimUploads(stored) : [];
  try {
    await persistFiles(taskId, files);
    await persistClaimed(taskId, claimed);
  } catch (error) {
    await Promise.all(claimed.map((file) => removeStored(file.filePath)));
    throw error;
  }
  return getTask(taskId);
}

export async function deleteAttachment(taskId: string, attachmentId: string) {
  const attachment = await prisma.attachment.findFirst({ where: { id: attachmentId, taskId } });
  if (!attachment) throw new ApiError(404, "Attachment not found");
  await prisma.attachment.delete({ where: { id: attachment.id } });
  await removeStoredIfUnused(attachment.filePath);
  return getTask(taskId);
}

// Files of a repeated task live in the first task's folder; keep that folder while copies use it.
function blobShared(attachments: { filePath: string }[]) {
  return attachments.some((item) => item.filePath.startsWith("vercel-blob:"));
}

export async function deleteTask(id: string) {
  const task = await prisma.task.findUnique({ where: { id }, include: { attachments: true } });
  if (!task) throw new ApiError(404, "Task not found");
  await prisma.notification.deleteMany({ where: { taskId: id } });
  await prisma.task.delete({ where: { id } });
  await Promise.all(task.attachments.map((item) => removeStoredIfUnused(item.filePath)));
  if (!blobShared(task.attachments)) await removeTaskFolder(id);
}

/** Copied (repeated) tasks can share one stored file, so only delete it when nothing else uses it. */
async function removeStoredIfUnused(filePath: string) {
  const users = await prisma.attachment.count({ where: { filePath } });
  if (users === 0) await removeStored(filePath);
}

async function removeProofPhotos(taskId: string) {
  const photos = await prisma.attachment.findMany({ where: { taskId, isProof: true }, select: { id: true, filePath: true } });
  if (photos.length === 0) return;
  await prisma.attachment.deleteMany({ where: { id: { in: photos.map((photo) => photo.id) } } });
  await Promise.all(photos.map((photo) => removeStoredIfUnused(photo.filePath)));
}

function secondsSince(from: Date, to = new Date()) {
  return Math.max(0, Math.round((to.getTime() - from.getTime()) / 1000));
}

export async function setCompletion(
  taskId: string,
  childId: string,
  action: "start" | "stop" | "pause" | "resume" | "complete" | "reopen",
  photo: File | null = null,
) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) throw new ApiError(404, "Task not found");
  const child = await prisma.user.findFirst({ where: { id: childId, role: "CHILD" } });
  if (!child) throw new ApiError(403, "Only a student can do that");

  if (action === "start") {
    const existing = await prisma.taskCompletion.findUnique({
      where: { taskId_childId: { taskId, childId } },
    });
    if (existing?.isCompleted) throw new ApiError(409, "This task is already completed");
    if (existing?.startedAt) return getTask(taskId);
    const startedAt = new Date();
    if (existing) {
      await prisma.taskCompletion.update({
        where: { id: existing.id },
        data: { startedAt, pausedAt: null, pausedSeconds: 0, isCompleted: false, completedAt: null },
      });
    } else {
      await prisma.taskCompletion.create({
        data: { taskId, childId, isCompleted: false, startedAt, completedAt: null },
      });
    }
    return getTask(taskId);
  }

  if (action === "stop") {
    // "Oops, start later": started by mistake or put on hold. Back to "to do" and the
    // timer starts afresh next time. A "redo" note from Mum stays.
    const existing = await prisma.taskCompletion.findUnique({
      where: { taskId_childId: { taskId, childId } },
    });
    if (existing?.isCompleted) throw new ApiError(409, "This task is already completed");
    if (existing?.startedAt) {
      await prisma.taskCompletion.update({ where: { id: existing.id }, data: { startedAt: null, pausedAt: null, pausedSeconds: 0 } });
    }
    return getTask(taskId);
  }

  if (action === "pause" || action === "resume") {
    // A break: the timer stops, and the paused time is not counted as time spent.
    const existing = await prisma.taskCompletion.findUnique({
      where: { taskId_childId: { taskId, childId } },
    });
    if (existing?.isCompleted) throw new ApiError(409, "This task is already completed");
    if (!existing?.startedAt) throw new ApiError(400, "Start the task first");
    if (action === "pause" && !existing.pausedAt) {
      await prisma.taskCompletion.update({ where: { id: existing.id }, data: { pausedAt: new Date() } });
    }
    if (action === "resume" && existing.pausedAt) {
      await prisma.taskCompletion.update({
        where: { id: existing.id },
        data: { pausedAt: null, pausedSeconds: existing.pausedSeconds + secondsSince(existing.pausedAt) },
      });
    }
    return getTask(taskId);
  }

  if (action === "reopen") {
    const existing = await prisma.taskCompletion.findUnique({
      where: { taskId_childId: { taskId, childId } },
    });
    if (!existing?.isCompleted) throw new ApiError(400, "This task is not completed");
    // A task marked done today can always be undone (it was probably a mistake).
    // Older finished tasks can only be reopened when Mum allows it in Settings.
    const doneToday = existing.completedAt != null && todayISO(existing.completedAt) === todayISO();
    if (!doneToday) {
      const settings = await prisma.appSetting.findUnique({ where: { id: "app" } });
      if (!settings?.childCanReopenTasks) {
        throw new ApiError(403, "Completed tasks stay completed unless Mum allows reopening");
      }
    }
    // Back to "in progress", not "to do".
    await prisma.taskCompletion.update({
      where: { id: existing.id },
      data: { isCompleted: false, completedAt: null, startedAt: existing.startedAt ?? new Date(), reviewStatus: null, reviewNote: "", reviewedAt: null },
    });
    // The photo belonged to the "Done" that was a mistake; a new one is needed next time.
    await removeProofPhotos(taskId);
    return getTask(taskId);
  }

  // "Done" needs a photo of the finished work so Mum can see it.
  if (!photo) throw new ApiError(400, "Take a photo of your finished work first");
  const already = await prisma.taskCompletion.findUnique({ where: { taskId_childId: { taskId, childId } } });
  if (already?.isCompleted) throw new ApiError(409, "This task is already completed");
  const upload = await readUpload(photo, "image");
  const stored = await saveTaskFile(taskId, upload.name, upload.bytes, upload.mime);

  const mothers = await prisma.user.findMany({ where: { role: "MOTHER" } });
  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.taskCompletion.findUnique({
        where: { taskId_childId: { taskId, childId } },
      });
      if (existing?.isCompleted) throw new ApiError(409, "This task is already completed");
      const completedAt = new Date();
      if (existing) {
        // A fresh "Done" waits for Mum to look at the new photo.
        await tx.taskCompletion.update({
          where: { id: existing.id },
          // Done during a pause: the pause ends now and is not counted.
          data: {
            isCompleted: true,
            completedAt,
            reviewStatus: null,
            reviewedAt: null,
            pausedAt: null,
            pausedSeconds: existing.pausedSeconds + (existing.pausedAt ? secondsSince(existing.pausedAt, completedAt) : 0),
          },
        });
      } else {
        await tx.taskCompletion.create({
          data: { taskId, childId, isCompleted: true, completedAt },
        });
      }
      await tx.attachment.create({ data: { taskId, ...stored, kind: "IMAGE", isProof: true } });
      if (mothers.length > 0) {
        await tx.notification.createMany({
          data: mothers.map((mother) => ({
            userId: mother.id,
            taskId,
            type: "TASK_COMPLETED",
            title: "Task marked as completed",
            body: `${child.name} finished “${task.title}” and sent a photo`,
          })),
        });
      }
    });
  } catch (error) {
    await removeStored(stored.filePath);
    if (error instanceof ApiError) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ApiError(409, "This task is already completed");
    }
    throw error;
  }
  await pushTo(
    mothers.map((mother) => mother.id),
    { title: `${child.name} finished a task ✅`, body: `“${task.title}”, with a photo of the work`, url: `/mother/tasks/${taskId}` },
  );
  await celebrateIfDayDone(task.assignedDate, child, mothers);
  return getTask(taskId);
}

/**
 * When the child finishes the last of today's tasks, Mum's message on the child's
 * Today screen is set to a "well done" automatically, so Mum does not have to write it.
 * Sent once a day: undoing a task and finishing it again does not send it again.
 * Never throws: the task is already saved as done.
 */
async function celebrateIfDayDone(
  assignedDate: Date,
  child: { id: string; name: string },
  mothers: { id: string }[],
) {
  try {
    const today = todayISO();
    if (formatDateOnly(assignedDate) !== today) return;
    const left = await prisma.task.count({
      where: { assignedDate: parseDateOnly(today), NOT: { completions: { some: { childId: child.id, isCompleted: true } } } },
    });
    if (left > 0) return;
    const message = `🎉 Well done, ${child.name}! You finished all of today's work. I'm so proud of you! 💛`;
    const settings = await prisma.appSetting.findUnique({ where: { id: "app" } });
    const sentToday = settings?.childMessageAt != null && todayISO(settings.childMessageAt) === today && settings.childMessage === message;
    if (sentToday) return;
    const at = new Date();
    await prisma.appSetting.upsert({
      where: { id: "app" },
      update: { childMessage: message, childMessageAt: at },
      create: { id: "app", childCanReopenTasks: false, childMessage: message, childMessageAt: at },
    });
    await pushTo([child.id], { title: "💛 Message from Mum", body: message, url: "/child" });
    await pushTo(
      mothers.map((mother) => mother.id),
      { title: `${child.name} finished everything today 🎉`, body: "A “well done” message was sent automatically.", url: "/mother" },
    );
  } catch (error) {
    console.error("All-done message failed", error);
  }
}

export async function reviewTask(taskId: string, decision: "approve" | "redo", note: string) {
  const child = await student();
  const completion = await prisma.taskCompletion.findUnique({ where: { taskId_childId: { taskId, childId: child.id } }, include: { task: true } });
  if (!completion?.isCompleted) throw new ApiError(400, "This task is not finished yet");
  const reviewedAt = new Date();
  if (decision === "approve") {
    await prisma.taskCompletion.update({ where: { id: completion.id }, data: { reviewStatus: "APPROVED", reviewNote: note, reviewedAt } });
  } else {
    // Back to "doing": the child fixes it and sends a new photo.
    await prisma.taskCompletion.update({
      where: { id: completion.id },
      data: { isCompleted: false, completedAt: null, startedAt: completion.startedAt ?? reviewedAt, reviewStatus: "REDO", reviewNote: note, reviewedAt },
    });
    await removeProofPhotos(taskId);
  }
  const title = decision === "approve" ? "Mum says: looks good! 👍" : "Mum asked you to redo a task";
  const body = decision === "approve" ? completion.task.title : `${completion.task.title}${note ? `: ${note}` : ""}`;
  await prisma.notification.create({
    data: { userId: child.id, taskId, type: decision === "approve" ? "TASK_APPROVED" : "TASK_REDO", title, body },
  });
  await pushTo([child.id], { title, body, url: `/child/tasks/${taskId}` });
  return getTask(taskId);
}

/** Dates for "repeat": from the day after `start` up to `until` (max 60 copies, 90 days ahead). */
export function repeatDates(start: string, mode: RepeatMode, until?: string) {
  if (mode === "none" || !until || until <= start) return [];
  const last = until < addDays(start, 90) ? until : addDays(start, 90);
  return eachDate(addDays(start, 1), last)
    .filter((date) => {
      const day = new Date(`${date}T12:00:00.000Z`).getUTCDay();
      if (mode === "weekdays") return day >= 1 && day <= 5;
      if (mode === "monsat") return day >= 1 && day <= 6;
      return true;
    })
    .slice(0, 60);
}

/** Copies a task (with Mum's pictures and PDFs, not the child's photos) to other days. */
export async function copyTask(taskId: string, dates: string[]) {
  const task = await prisma.task.findUnique({ where: { id: taskId }, include: { attachments: { where: { isProof: false } } } });
  if (!task) throw new ApiError(404, "Task not found");
  const unique = [...new Set(dates)].filter((date) => date !== formatDateOnly(task.assignedDate));
  for (const date of unique) {
    await prisma.task.create({
      data: {
        title: task.title,
        description: task.description,
        type: task.type,
        subjectId: task.subjectId,
        assignedDate: parseDateOnly(date),
        isImportant: task.isImportant,
        examId: task.examId,
        timerMinutes: task.timerMinutes,
        createdById: task.createdById,
        attachments: {
          create: task.attachments.map((item) => ({
            filePath: item.filePath,
            fileName: item.fileName,
            fileType: item.fileType,
            kind: item.kind,
            sizeBytes: item.sizeBytes,
            content: item.content,
          })),
        },
      },
    });
  }
  return unique.length;
}

export async function bulkTasks(ids: string[], action: "move" | "delete", date?: string) {
  if (action === "move") {
    if (!date) throw new ApiError(400, "Choose a date");
    // The task shows up on the new day but keeps its own date ("12-12-2026 · moved to today").
    const target = parseDateOnly(date);
    const tasks = await prisma.task.findMany({ where: { id: { in: ids } }, select: { id: true, assignedDate: true, originalDate: true } });
    await prisma.$transaction(
      tasks.map((task) => {
        const own = task.originalDate ?? task.assignedDate;
        return prisma.task.update({
          where: { id: task.id },
          data: { assignedDate: target, originalDate: formatDateOnly(own) === date ? null : own },
        });
      }),
    );
    return tasks.length;
  }
  let count = 0;
  for (const id of ids) {
    await deleteTask(id).then(() => (count += 1)).catch(() => undefined);
  }
  return count;
}

function tally(tasks: TaskRecord[], childId: string) {
  const completed = tasks.filter((task) => isTaskCompleted(task.completions, childId)).length;
  return { assigned: tasks.length, completed, pending: tasks.length - completed, percent: percent(completed, tasks.length) };
}

export async function progressReport(): Promise<ProgressReport> {
  const childId = await getChildId();
  const today = todayISO();
  const week = weekRange(today);
  const [tasks, subjects] = await Promise.all([
    prisma.task.findMany({ include: taskInclude }),
    prisma.subject.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const totals = tally(tasks, childId);
  const todayTasks = tasks.filter((task) => formatDateOnly(task.assignedDate) === today);
  const weekTasks = tasks.filter((task) => {
    const date = formatDateOnly(task.assignedDate);
    return date >= week.start && date <= week.end;
  });
  const importantTasks = tasks.filter((task) => task.isImportant);
  const days = eachDate(week.start, week.end).map((date) => {
    const items = weekTasks.filter((task) => formatDateOnly(task.assignedDate) === date);
    const stats = tally(items, childId);
    return { date, assigned: stats.assigned, completed: stats.completed, percent: stats.percent };
  });
  return {
    totals: { assigned: totals.assigned, completed: totals.completed, pending: totals.pending, percent: totals.percent },
    today: tally(todayTasks, childId),
    week: { ...tally(weekTasks, childId), start: week.start, end: week.end, days },
    subjects: subjects.map((subject) => {
      const items = tasks.filter((task) => task.subjectId === subject.id);
      const stats = tally(items, childId);
      return { id: subject.id, name: subject.name, ...stats };
    }),
    important: tally(importantTasks, childId),
  };
}

type RewardDayTally = { assigned: number; completed: number; onTime: number };

/**
 * Per day up to today: tasks given, finished, and finished on (or before) that day.
 * A task Mum moved to another day counts on its own date, so stars, bonuses and streaks
 * follow the day the work was set for.
 */
async function rewardDays(childId: string) {
  const today = todayISO();
  const tasks = await prisma.task.findMany({
    select: { assignedDate: true, originalDate: true, completions: { where: { childId }, select: { isCompleted: true, completedAt: true } } },
  });
  const days = new Map<string, RewardDayTally>();
  for (const task of tasks) {
    const date = ownDate(task);
    if (date > today) continue;
    const day = days.get(date) ?? { assigned: 0, completed: 0, onTime: 0 };
    day.assigned += 1;
    const done = task.completions.find((item) => item.isCompleted);
    if (done) {
      day.completed += 1;
      // Late work still earns stars, but only work finished on the day keeps a streak going.
      if (!done.completedAt || todayISO(done.completedAt) <= date) day.onTime += 1;
    }
    days.set(date, day);
  }
  return days;
}

/**
 * Days in a row, walking back from today: a day counts when every task was finished on
 * that day. Today only counts once it is finished, so an unfinished today does not break
 * the run. Days without tasks are skipped. With `since`, days before it are not counted
 * (a treat counts only from the day it was added).
 */
function streakFrom(days: Map<string, RewardDayTally>, today: string, since?: string) {
  let streak = 0;
  const dates = [...days.keys()].filter((date) => !since || date >= since).sort().reverse();
  for (const date of dates) {
    const day = days.get(date)!;
    const finished = day.onTime === day.assigned;
    if (date === today && !finished) continue;
    if (!finished) break;
    streak += 1;
  }
  return streak;
}

export async function childRewards(childId: string): Promise<Rewards> {
  const today = todayISO();
  const days = await rewardDays(childId);
  let stars = 0;
  for (const day of days.values()) {
    stars += day.completed;
    if (day.assigned > 0 && day.completed === day.assigned) stars += 2;
  }
  const streak = streakFrom(days, today);
  const week = eachDate(addDays(today, -7), today).map((date) => {
    const day = days.get(date);
    return { date, assigned: day?.assigned ?? 0, completed: day?.completed ?? 0 };
  });
  const given = await prisma.reward.aggregate({ where: { kind: "STARS", givenAt: { not: null } }, _sum: { target: true } });
  const spent = given._sum.target ?? 0;
  return { stars: Math.max(0, stars - spent), earned: stars, spent, streak, week };
}

export async function rewardGoals(rewards?: Rewards): Promise<RewardGoal[]> {
  const childId = await getChildId();
  const current = rewards ?? (await childRewards(childId));
  const today = todayISO();
  const items = await prisma.reward.findMany({ orderBy: [{ givenAt: { sort: "desc", nulls: "first" } }, { target: "asc" }] });
  const days = items.some((item) => item.kind === "STREAK") ? await rewardDays(childId) : null;
  return Promise.all(
    items.map(async (item) => {
      const startDate = item.startDate ? formatDateOnly(item.startDate) : null;
      const endDate = item.endDate ? formatDateOnly(item.endDate) : null;
      const base = { id: item.id, title: item.title, kind: item.kind, givenAt: item.givenAt?.toISOString() ?? null, startDate, endDate };
      if (item.kind === "WEEK" && item.startDate && item.endDate) {
        // Every task from the first to the last day has to be done, and the treat
        // is only ready once the last day (e.g. Sunday) has come.
        const tasks = await prisma.task.findMany({
          where: { assignedDate: { gte: item.startDate, lte: item.endDate } },
          select: { completions: { where: { childId }, select: { isCompleted: true } } },
        });
        const left = tasks.filter((task) => !task.completions.some((entry) => entry.isCompleted)).length;
        return {
          ...base,
          target: tasks.length,
          unlocked: !item.givenAt && left === 0 && today >= endDate!,
          remaining: item.givenAt ? 0 : left,
        };
      }
      // A days-in-a-row treat counts only from the day it was added (or offered again).
      const have = item.kind === "STARS" ? current.stars : streakFrom(days!, today, todayISO(item.createdAt));
      return {
        ...base,
        target: item.target,
        unlocked: !item.givenAt && have >= item.target,
        remaining: item.givenAt ? 0 : Math.max(0, item.target - have),
      };
    }),
  );
}

export async function mumMessage(): Promise<MumMessage> {
  const settings = await prisma.appSetting.findUnique({ where: { id: "app" } });
  return { message: settings?.childMessage ?? "", at: settings?.childMessageAt?.toISOString() ?? null };
}

export async function dashboardData() {
  const report = await progressReport();
  const childId = await getChildId();
  const today = todayISO();
  const tasks = await prisma.task.findMany({
    where: { assignedDate: parseDateOnly(today) },
    include: taskInclude,
    orderBy: TASKS_OF_A_DAY,
  });
  const all = await prisma.task.findMany({ select: { type: true, isImportant: true, assignedDate: true, originalDate: true } });
  // Today's own tasks; unfinished tasks Mum moved in from earlier days are counted on their own.
  const todayOwn = all.filter((task) => formatDateOnly(task.assignedDate) === today && !task.originalDate);
  const notifications = await prisma.notification.findMany({
    where: { user: { role: "MOTHER" }, taskId: { not: null } },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  const child = await student();
  const [rewards, message, toReview, overdueCount] = await Promise.all([
    childRewards(child.id),
    mumMessage(),
    prisma.task.findMany({
      where: {
        attachments: { some: { isProof: true } },
        completions: { some: { childId: child.id, isCompleted: true, reviewStatus: null } },
      },
      include: taskInclude,
      orderBy: { updatedAt: "desc" },
      take: 10,
    }),
    prisma.task.count({
      where: {
        assignedDate: { lt: parseDateOnly(today) },
        NOT: { completions: { some: { childId: child.id, isCompleted: true } } },
      },
    }),
  ]);
  const goals = await rewardGoals(rewards);
  return {
    childName: child.name,
    rewards,
    message,
    goals,
    overdueCount,
    toReview: toReview
      .map((task) => serializeTask(task, child.id))
      .sort((a, b) => (b.completion.completedAt ?? "").localeCompare(a.completion.completedAt ?? "")),
    stats: {
      total: report.totals.assigned,
      todayHomework: todayOwn.filter((task) => task.type === "HOMEWORK").length,
      todayClasswork: todayOwn.filter((task) => task.type === "CLASSWORK").length,
      movedToday: all.filter((task) => formatDateOnly(task.assignedDate) === today && task.originalDate).length,
      completed: report.totals.completed,
      pending: report.totals.pending,
      important: report.important.assigned,
      today: { assigned: report.today.assigned, completed: report.today.completed, percent: report.today.percent },
    },
    todayTasks: tasks.map((task) => serializeTask(task, childId)),
    notifications: notifications.map((item) => ({
      id: item.id,
      type: item.type,
      title: item.title,
      body: item.body,
      taskId: item.taskId,
      readAt: item.readAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
    })),
  };
}

export async function calendarMonth(month: string) {
  let bounds: { start: string; end: string };
  try {
    bounds = monthBounds(month);
  } catch {
    throw new ApiError(400, "Choose a valid month");
  }
  const childId = await getChildId();
  const where: Prisma.TaskWhereInput = {};
  onOwnDate(where, { gte: parseDateOnly(bounds.start), lte: parseDateOnly(bounds.end) });
  const tasks = await prisma.task.findMany({ where, include: taskInclude, orderBy: TASKS_OF_A_DAY });
  const days: Record<string, CalendarDay> = {};
  for (const task of tasks) {
    const date = ownDate(task);
    const bucket = days[date] ?? { homework: 0, classwork: 0, important: 0, tasks: [] };
    if (task.type === "HOMEWORK") bucket.homework += 1;
    else bucket.classwork += 1;
    if (task.isImportant) bucket.important += 1;
    bucket.tasks.push({
      id: task.id,
      title: task.title,
      type: task.type,
      subject: task.subject.name,
      isImportant: task.isImportant,
      isCompleted: isTaskCompleted(task.completions, childId),
    });
    days[date] = bucket;
  }
  return { month, days };
}

export async function childHome() {
  const child = await student();
  const report = await progressReport();
  const today = todayISO();
  const yesterday = addDays(today, -1);
  const [todayTasks, yesterdayTasks, importantTasks, notifications, settings] = await Promise.all([
    prisma.task.findMany({
      where: { assignedDate: parseDateOnly(today) },
      include: taskInclude,
      orderBy: TASKS_OF_A_DAY,
    }),
    prisma.task.findMany({
      where: { assignedDate: parseDateOnly(yesterday) },
      include: taskInclude,
      orderBy: TASKS_OF_A_DAY,
    }),
    prisma.task.findMany({
      where: { isImportant: true },
      include: taskInclude,
      orderBy: [{ assignedDate: "desc" }, ...TASKS_OF_A_DAY],
      take: 8,
    }),
    prisma.notification.findMany({
      where: { userId: child.id, taskId: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.appSetting.findUnique({ where: { id: "app" } }),
  ]);
  const rewards = await childRewards(child.id);
  const goals = await rewardGoals(rewards);
  return {
    name: child.name,
    rewards,
    goals,
    message: { message: settings?.childMessage ?? "", at: settings?.childMessageAt?.toISOString() ?? null },
    today,
    yesterday,
    childCanReopenTasks: settings?.childCanReopenTasks ?? false,
    stats: {
      completed: report.totals.completed,
      pending: report.totals.pending,
      important: report.important.pending,
      today: report.today,
    },
    todayTasks: todayTasks.map((task) => serializeTask(task, child.id)),
    // Keep yesterday's work that is still open, plus anything from yesterday the
    // child finished today, so it stays on screen instead of vanishing on refresh.
    yesterdayTasks: yesterdayTasks
      .map((task) => serializeTask(task, child.id))
      .filter((task) => !task.completion.isCompleted || (task.completion.completedAt !== null && todayISO(new Date(task.completion.completedAt)) === today)),
    importantTasks: importantTasks.map((task) => serializeTask(task, child.id)),
    notifications: notifications.map((item) => ({
      id: item.id,
      type: item.type,
      title: item.title,
      body: item.body,
      taskId: item.taskId,
      readAt: item.readAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
    })),
  };
}
