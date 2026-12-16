import "server-only";
import type { Attachment, Prisma, TaskCompletion } from "@prisma/client";
import { formatDateOnly } from "@/lib/dates";
import type { Completion, Task } from "@/lib/types";

const taskInclude = {
  subject: true,
  exam: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
  attachments: { orderBy: { createdAt: "asc" as const }, omit: { content: true } },
  completions: { include: { child: { select: { id: true, name: true } } } },
} satisfies Prisma.TaskInclude;

export type TaskRecord = Prisma.TaskGetPayload<{ include: typeof taskInclude }>;

export { taskInclude };

export function serializeAttachment(attachment: Pick<Attachment, "id" | "fileName" | "fileType" | "kind" | "sizeBytes">) {
  return {
    id: attachment.id,
    fileName: attachment.fileName,
    fileType: attachment.fileType,
    kind: attachment.kind,
    sizeBytes: attachment.sizeBytes,
    url: `/api/files/${attachment.id}`,
  };
}

export function pickCompletion(completions: TaskRecord["completions"], childId: string | null): Completion {
  const match = childId
    ? completions.find((item) => item.childId === childId)
    : completions.find((item) => item.isCompleted) ?? completions[0];
  if (!match) {
    return {
      isCompleted: false,
      startedAt: null,
      pausedAt: null,
      pausedSeconds: 0,
      completedAt: null,
      childId: null,
      childName: null,
      reviewStatus: null,
      reviewNote: "",
      reviewedAt: null,
    };
  }
  return {
    isCompleted: match.isCompleted,
    startedAt: match.startedAt?.toISOString() ?? null,
    pausedAt: match.pausedAt?.toISOString() ?? null,
    pausedSeconds: match.pausedSeconds,
    completedAt: match.isCompleted ? match.completedAt?.toISOString() ?? null : null,
    childId: match.childId,
    childName: match.child.name,
    reviewStatus: match.reviewStatus === "APPROVED" || match.reviewStatus === "REDO" ? match.reviewStatus : null,
    reviewNote: match.reviewNote,
    reviewedAt: match.reviewedAt?.toISOString() ?? null,
  };
}

export function serializeTask(task: TaskRecord, childId: string | null): Task {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    type: task.type,
    subject: { id: task.subject.id, name: task.subject.name },
    assignedDate: formatDateOnly(task.assignedDate),
    originalDate: task.originalDate ? formatDateOnly(task.originalDate) : null,
    isImportant: task.isImportant,
    exam: task.isImportant ? task.exam : null,
    timerMinutes: task.timerMinutes,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    createdBy: task.createdBy,
    attachments: task.attachments.filter((item) => !item.isProof).map(serializeAttachment),
    proofPhotos: task.attachments.filter((item) => item.isProof).map(serializeAttachment),
    completion: pickCompletion(task.completions, childId),
  };
}

export function isTaskCompleted(completions: Pick<TaskCompletion, "childId" | "isCompleted">[], childId: string) {
  return completions.some((item) => item.childId === childId && item.isCompleted);
}
