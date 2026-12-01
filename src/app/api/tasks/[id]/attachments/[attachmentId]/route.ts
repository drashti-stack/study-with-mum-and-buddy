import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { assertSameOrigin, handleError } from "@/server/errors";
import { deleteAttachment } from "@/server/tasks";

type Context = { params: Promise<{ id: string; attachmentId: string }> };

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { id, attachmentId } = await context.params;
    return NextResponse.json({ task: await deleteAttachment(id, attachmentId) });
  } catch (error) {
    return handleError(error);
  }
}
