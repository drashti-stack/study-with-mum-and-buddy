import { z } from "zod";

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160, "Title is too long"),
  description: z.string().max(8000, "Notes are too long").optional().default(""),
  type: z.enum(["HOMEWORK", "CLASSWORK"]),
  subjectId: z.string().min(1, "Choose a subject"),
  assignedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date"),
  isImportant: z.boolean(),
});

export const storedUploadSchema = z.object({
  pathname: z.string().regex(/^uploads\/[A-Za-z0-9][A-Za-z0-9._/-]{0,200}$/, "That file could not be saved"),
  name: z.string().trim().min(1).max(180),
  kind: z.enum(["IMAGE", "PDF"]),
});

export const storedUploadsSchema = z.array(storedUploadSchema).max(11);

export const subjectSchema = z.object({
  name: z.string().trim().min(1, "Type a subject name").max(60, "That name is too long"),
});

export const settingsSchema = z.object({
  childCanReopenTasks: z.boolean(),
});

export const completeSchema = z.object({
  action: z.enum(["start", "complete", "reopen"]),
});

export const readNotificationSchema = z.object({
  id: z.string().optional(),
  all: z.boolean().optional(),
});
