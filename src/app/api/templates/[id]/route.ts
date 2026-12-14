import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { prisma } from "@/server/db";
import { assertSameOrigin, handleError } from "@/server/errors";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { id } = await context.params;
    await prisma.taskTemplate.deleteMany({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
