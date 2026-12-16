import { z } from "zod";
import { REMINDER_SLOT_IDS } from "@/lib/reminders";

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160, "Title is too long"),
  description: z.string().max(8000, "Notes are too long").optional().default(""),
  type: z.enum(["HOMEWORK", "CLASSWORK"]),
  subjectId: z.string().min(1, "Choose a subject"),
  assignedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date"),
  isImportant: z.boolean(),
  examId: z.string().max(60).nullable().optional().default(null),
  timerMinutes: z.number().int().min(1, "Choose a time").max(240, "Keep it under 4 hours").nullable().optional().default(null),
}).superRefine((value, ctx) => {
  // A task starred for exams says which exam it is for.
  if (value.isImportant && !value.examId) ctx.addIssue({ code: "custom", message: "Choose the exam", path: ["examId"] });
});

export const storedUploadSchema = z.object({
  pathname: z.string().regex(/^uploads\/[A-Za-z0-9][A-Za-z0-9._/-]{0,200}$/, "That file could not be saved"),
  name: z.string().trim().min(1).max(180),
  kind: z.enum(["IMAGE", "PDF"]),
});

export const storedUploadsSchema = z.array(storedUploadSchema).max(11);

export const examSchema = z.object({
  name: z.string().trim().min(1, "Type an exam name").max(30, "That name is too long"),
});

export const examFileSchema = z.object({
  subjectId: z.string().min(1, "Choose a subject"),
});

export const subjectSchema = z.object({
  name: z.string().trim().min(1, "Type a subject name").max(60, "That name is too long"),
});

export const settingsSchema = z
  .object({
    childCanReopenTasks: z.boolean(),
    reminderTimes: z.array(z.enum(REMINDER_SLOT_IDS)).max(REMINDER_SLOT_IDS.length),
    reminderDays: z.array(z.number().int().min(0).max(6)).max(7),
    remindersPaused: z.boolean(),
  })
  .partial();

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date");

export const repeatSchema = z.object({
  mode: z.enum(["none", "daily", "weekdays", "monsat"]),
  until: isoDate.optional(),
});

export const copySchema = z.object({ dates: z.array(isoDate).min(1).max(60) });

export const bulkSchema = z.object({
  ids: z.array(z.string().min(1)).min(1, "Choose at least one task").max(200),
  action: z.enum(["move", "delete"]),
  date: isoDate.optional(),
});

export const reviewSchema = z.object({
  decision: z.enum(["approve", "redo"]),
  note: z.string().trim().max(300, "Keep the note short").optional().default(""),
});

export const rewardSchema = z.discriminatedUnion("kind", [
  z.object({
    title: z.string().trim().min(1, "Name the treat").max(80, "That name is too long"),
    kind: z.enum(["STARS", "STREAK"]),
    target: z.number().int().min(1, "Choose a number").max(1000, "That number is too big"),
  }),
  z
    .object({
      title: z.string().trim().min(1, "Name the treat").max(80, "That name is too long"),
      kind: z.literal("WEEK"),
      startDate: isoDate,
      endDate: isoDate,
    })
    .refine((value) => value.startDate <= value.endDate, { message: "The last day must be on or after the first day", path: ["endDate"] }),
]);

export const templateSchema = z.object({
  name: z.string().trim().min(1, "Name the template").max(60, "That name is too long"),
  title: z.string().trim().min(1, "Title is required").max(160),
  description: z.string().max(8000).optional().default(""),
  type: z.enum(["HOMEWORK", "CLASSWORK"]),
  subjectId: z.string().min(1, "Choose a subject"),
  isImportant: z.boolean(),
  timerMinutes: z.number().int().min(1).max(240).nullable().optional().default(null),
});

export const messageSchema = z.object({
  message: z.string().trim().max(300, "Keep the message short"),
});

export const pushSubscribeSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(300), auth: z.string().min(1).max(300) }),
});

export const completeSchema = z.object({
  action: z.enum(["start", "stop", "pause", "resume", "complete", "reopen"]),
});

export const readNotificationSchema = z.object({
  id: z.string().optional(),
  all: z.boolean().optional(),
});
