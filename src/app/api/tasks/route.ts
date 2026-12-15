import { NextResponse } from "next/server";
import { requireMother, requireUser } from "@/server/auth";
import { ApiError, assertSameOrigin, handleError } from "@/server/errors";
import { copyTask, createTask, listTasks, repeatDates } from "@/server/tasks";
import { repeatSchema, storedUploadsSchema, taskSchema } from "@/server/validators";
import type { TaskFilters } from "@/lib/types";

function filesFrom(form: FormData, key: string) {
  return form
    .getAll(key)
    .filter((item): item is File => item instanceof File && item.size > 0 && item.name !== "");
}

function storedFrom(form: FormData) {
  const raw = form.get("stored");
  if (typeof raw !== "string" || raw.trim() === "") return [];
  try {
    return storedUploadsSchema.parse(JSON.parse(raw));
  } catch (error) {
    if (error instanceof SyntaxError) throw new ApiError(400, "Those files could not be saved");
    throw error;
  }
}

export async function GET(request: Request) {
  try {
    await requireUser();
    const url = new URL(request.url);
    const filters: TaskFilters = {
      q: url.searchParams.get("q")?.trim() || undefined,
      date: url.searchParams.get("date") || undefined,
      month: url.searchParams.get("month") || undefined,
      from: url.searchParams.get("from") || undefined,
      to: url.searchParams.get("to") || undefined,
      subjectId: url.searchParams.get("subjectId") || undefined,
      type: url.searchParams.get("type") || undefined,
      status: url.searchParams.get("status") || undefined,
      important: url.searchParams.get("important") || undefined,
      examId: url.searchParams.get("examId") || undefined,
      overdue: url.searchParams.get("overdue") || undefined,
    };
    const result = await listTasks(filters);
    return NextResponse.json(result);
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const mother = await requireMother();
    const form = await request.formData();
    const input = taskSchema.parse({
      title: String(form.get("title") ?? ""),
      description: String(form.get("description") ?? ""),
      type: String(form.get("type") ?? ""),
      subjectId: String(form.get("subjectId") ?? ""),
      assignedDate: String(form.get("assignedDate") ?? ""),
      isImportant: form.get("isImportant") === "true",
      examId: form.get("examId") ? String(form.get("examId")) : null,
      timerMinutes: form.get("timerMinutes") ? Number(form.get("timerMinutes")) : null,
    });
    const images = filesFrom(form, "images");
    const pdfs = filesFrom(form, "pdfs");
    const stored = storedFrom(form);
    const repeat = repeatSchema.parse({
      mode: String(form.get("repeatMode") || "none"),
      until: form.get("repeatUntil") ? String(form.get("repeatUntil")) : undefined,
    });
    const task = await createTask(input, images, pdfs, mother.id, stored);
    // "Repeat": the same task (and its files) on the following days, created once.
    const copies = await copyTask(task.id, repeatDates(input.assignedDate, repeat.mode, repeat.until));
    return NextResponse.json({ task, copies }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
