import { NextResponse } from "next/server";
import { requireMother, requireUser } from "@/server/auth";
import { ApiError, assertSameOrigin, handleError } from "@/server/errors";
import { addExamFiles, listExamFiles } from "@/server/exams";
import { examFileSchema, storedUploadsSchema } from "@/server/validators";

type Context = { params: Promise<{ id: string }> };

function filesFrom(form: FormData, key: string) {
  return form.getAll(key).filter((item): item is File => item instanceof File && item.size > 0 && item.name !== "");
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

/** Mum's papers for one exam (both Mum and the child can see them). */
export async function GET(_request: Request, context: Context) {
  try {
    await requireUser();
    const { id } = await context.params;
    return NextResponse.json({ files: await listExamFiles(id) });
  } catch (error) {
    return handleError(error);
  }
}

/** Mum uploads PDFs or pictures for an exam and subject. */
export async function POST(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { id } = await context.params;
    const form = await request.formData();
    const { subjectId } = examFileSchema.parse({ subjectId: String(form.get("subjectId") ?? "") });
    const files = await addExamFiles(id, subjectId, filesFrom(form, "images"), filesFrom(form, "pdfs"), storedFrom(form));
    return NextResponse.json({ files }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
