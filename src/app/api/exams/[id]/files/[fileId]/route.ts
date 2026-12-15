import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { assertSameOrigin, handleError } from "@/server/errors";
import { deleteExamFile } from "@/server/exams";

type Context = { params: Promise<{ id: string; fileId: string }> };

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { id, fileId } = await context.params;
    return NextResponse.json({ files: await deleteExamFile(id, fileId) });
  } catch (error) {
    return handleError(error);
  }
}
