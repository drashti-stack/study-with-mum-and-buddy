import { NextResponse } from "next/server";
import { requireMother } from "@/lib/auth";
import { assertSameOrigin, handleError } from "@/lib/errors";
import { deleteAttachment } from "@/lib/tasks";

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
