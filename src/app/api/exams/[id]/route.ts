import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { assertSameOrigin, handleError } from "@/server/errors";
import { deleteExam, renameExam } from "@/server/exams";
import { examSchema } from "@/server/validators";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { id } = await context.params;
    const { name } = examSchema.parse(await request.json());
    return NextResponse.json({ exams: await renameExam(id, name) });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { id } = await context.params;
    return NextResponse.json({ exams: await deleteExam(id) });
  } catch (error) {
    return handleError(error);
  }
}
