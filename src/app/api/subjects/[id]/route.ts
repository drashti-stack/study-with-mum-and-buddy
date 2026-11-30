import { NextResponse } from "next/server";
import { requireMother } from "@/lib/auth";
import { assertSameOrigin, handleError } from "@/lib/errors";
import { deleteSubject } from "@/lib/subjects";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { id } = await context.params;
    const withTasks = new URL(request.url).searchParams.get("withTasks") === "1";
    await deleteSubject(id, withTasks);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
