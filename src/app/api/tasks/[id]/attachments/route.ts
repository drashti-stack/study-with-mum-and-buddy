import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { ApiError, assertSameOrigin, handleError } from "@/server/errors";
import { addAttachments } from "@/server/tasks";
import { storedUploadsSchema } from "@/server/validators";

type Context = { params: Promise<{ id: string }> };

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

export async function POST(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { id } = await context.params;
    const form = await request.formData();
    const task = await addAttachments(id, filesFrom(form, "images"), filesFrom(form, "pdfs"), storedFrom(form));
    return NextResponse.json({ task });
  } catch (error) {
    return handleError(error);
  }
}
