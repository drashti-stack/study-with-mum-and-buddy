import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { addDays, eachDate, formatDateOnly, monthBounds, parseDateOnly, percent, todayISO, weekRange } from "@/lib/dates";
import { ApiError } from "./errors";
import { LIMITS, claimBlobUpload, readUpload, removeStored, removeTaskFolder, saveTaskFile } from "./files";
import { isTaskCompleted, serializeTask, taskInclude, type TaskRecord } from "./serializers";
import type { CalendarDay, ProgressReport, TaskFilters } from "@/lib/types";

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
    where.assignedDate = { gte: parseDateOnly(bounds.start), lte: parseDateOnly(bounds.end) };
  }
  if (filters.date) where.assignedDate = parseDateOnly(filters.date);
  if (filters.subjectId) where.subjectId = filters.subjectId;
  if (filters.type === "HOMEWORK" || filters.type === "CLASSWORK") where.type = filters.type;
  if (filters.important === "true") where.isImportant = true;
  if (filters.important === "false") where.isImportant = false;
  if (filters.status === "completed") {
    where.completions = { some: { childId, isCompleted: true } };
  }
  if (filters.status === "pending") {
    where.NOT = { completions: { some: { childId, isCompleted: true } } };
  }
  return where;
}

export async function listTasks(filters: TaskFilters) {
  const childId = await getChildId();
  const tasks = await prisma.task.findMany({
    where: taskWhere(filters, childId),
    include: taskInclude,
    orderBy: filters.month && !filters.date ? [{ assignedDate: "asc" }, { createdAt: "asc" }] : [{ assignedDate: "desc" }, { createdAt: "desc" }],
    take: 500,
  });
  return {
    tasks: tasks.map((task) => serializeTask(task, childId)),
    total: tasks.length,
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

export async function createTask(
  input: {
    title: string;
    description: string;
    type: "HOMEWORK" | "CLASSWORK";
    subjectId: string;
    assignedDate: string;
    isImportant: boolean;
  },
  images: File[],
  pdfs: File[],
  motherId: string,
  stored: StoredUpload[] = [],
) {
  const subject = await prisma.subject.findUnique({ where: { id: input.subjectId } });
  if (!subject) throw new ApiError(422, "Choose a valid subject", { subjectId: "Choose a valid subject" });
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
  },
) {
  const existing = await prisma.task.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, "Task not found");
  const subject = await prisma.subject.findUnique({ where: { id: input.subjectId } });
  if (!subject) throw new ApiError(422, "Choose a valid subject", { subjectId: "Choose a valid subject" });
  const task = await prisma.task.update({
    where: { id },
    data: {
      title: input.title,
      description: input.description,
      type: input.type,
      subjectId: input.subjectId,
      assignedDate: parseDateOnly(input.assignedDate),
      isImportant: input.isImportant,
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
  const imageCount = task.attachments.filter((item) => item.kind === "IMAGE").length + addedImages;
  const pdfCount = task.attachments.filter((item) => item.kind === "PDF").length + addedPdfs;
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
  await removeStored(attachment.filePath);
  return getTask(taskId);
}

export async function deleteTask(id: string) {
  const task = await prisma.task.findUnique({ where: { id }, include: { attachments: true } });
  if (!task) throw new ApiError(404, "Task not found");
  await prisma.notification.deleteMany({ where: { taskId: id } });
  await prisma.task.delete({ where: { id } });
  await Promise.all(task.attachments.map((item) => removeStored(item.filePath)));
  await removeTaskFolder(id);
}

export async function setCompletion(taskId: string, childId: string, action: "start" | "complete" | "reopen") {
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
        data: { startedAt, isCompleted: false, completedAt: null },
      });
    } else {
      await prisma.taskCompletion.create({
        data: { taskId, childId, isCompleted: false, startedAt, completedAt: null },
      });
    }
    return getTask(taskId);
  }

  if (action === "reopen") {
    const settings = await prisma.appSetting.findUnique({ where: { id: "app" } });
    if (!settings?.childCanReopenTasks) {
      throw new ApiError(403, "Completed tasks stay completed unless Mum allows reopening");
    }
    const existing = await prisma.taskCompletion.findUnique({
      where: { taskId_childId: { taskId, childId } },
    });
    if (!existing?.isCompleted) throw new ApiError(400, "This task is not completed");
    await prisma.taskCompletion.update({
      where: { id: existing.id },
      data: { isCompleted: false, completedAt: null },
    });
    return getTask(taskId);
  }

  const mothers = await prisma.user.findMany({ where: { role: "MOTHER" } });
  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.taskCompletion.findUnique({
        where: { taskId_childId: { taskId, childId } },
      });
      if (existing?.isCompleted) throw new ApiError(409, "This task is already completed");
      const completedAt = new Date();
      if (existing) {
        await tx.taskCompletion.update({
          where: { id: existing.id },
          data: { isCompleted: true, completedAt },
        });
      } else {
        await tx.taskCompletion.create({
          data: { taskId, childId, isCompleted: true, completedAt },
        });
      }
      if (mothers.length > 0) {
        await tx.notification.createMany({
          data: mothers.map((mother) => ({
            userId: mother.id,
            taskId,
            type: "TASK_COMPLETED",
            title: "Task marked as completed",
            body: `${child.name} finished “${task.title}”`,
          })),
        });
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ApiError(409, "This task is already completed");
    }
    throw error;
  }
  return getTask(taskId);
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

export async function dashboardData() {
  const report = await progressReport();
  const childId = await getChildId();
  const today = todayISO();
  const tasks = await prisma.task.findMany({
    where: { assignedDate: parseDateOnly(today) },
    include: taskInclude,
    orderBy: [{ isImportant: "desc" }, { createdAt: "asc" }],
  });
  const all = await prisma.task.findMany({ select: { type: true, isImportant: true, assignedDate: true } });
  const notifications = await prisma.notification.findMany({
    where: { user: { role: "MOTHER" }, taskId: { not: null } },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  return {
    stats: {
      total: report.totals.assigned,
      todayHomework: all.filter((task) => formatDateOnly(task.assignedDate) === today && task.type === "HOMEWORK").length,
      todayClasswork: all.filter((task) => formatDateOnly(task.assignedDate) === today && task.type === "CLASSWORK").length,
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
  const tasks = await prisma.task.findMany({
    where: {
      assignedDate: { gte: parseDateOnly(bounds.start), lte: parseDateOnly(bounds.end) },
    },
    include: taskInclude,
    orderBy: { createdAt: "asc" },
  });
  const days: Record<string, CalendarDay> = {};
  for (const task of tasks) {
    const date = formatDateOnly(task.assignedDate);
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
      orderBy: [{ isImportant: "desc" }, { createdAt: "asc" }],
    }),
    prisma.task.findMany({
      where: { assignedDate: parseDateOnly(yesterday) },
      include: taskInclude,
      orderBy: [{ isImportant: "desc" }, { createdAt: "asc" }],
    }),
    prisma.task.findMany({
      where: { isImportant: true },
      include: taskInclude,
      orderBy: [{ assignedDate: "desc" }, { createdAt: "desc" }],
      take: 8,
    }),
    prisma.notification.findMany({
      where: { userId: child.id, taskId: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.appSetting.findUnique({ where: { id: "app" } }),
  ]);
  return {
    name: child.name,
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
    yesterdayTasks: yesterdayTasks
      .filter((task) => !isTaskCompleted(task.completions, child.id))
      .map((task) => serializeTask(task, child.id)),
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
