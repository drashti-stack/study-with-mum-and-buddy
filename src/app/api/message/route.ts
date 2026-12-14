import { NextResponse } from "next/server";
import { requireMother, requireUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { assertSameOrigin, handleError } from "@/server/errors";
import { pushTo } from "@/server/push";
import { mumMessage } from "@/server/tasks";
import { messageSchema } from "@/server/validators";

export async function GET() {
  try {
    await requireUser();
    return NextResponse.json(await mumMessage());
  } catch (error) {
    return handleError(error);
  }
}

/** Mum writes (or clears) the message shown on the child's Today screen. */
export async function PUT(request: Request) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { message } = messageSchema.parse(await request.json());
    const at = message ? new Date() : null;
    await prisma.appSetting.upsert({
      where: { id: "app" },
      update: { childMessage: message, childMessageAt: at },
      create: { id: "app", childCanReopenTasks: false, childMessage: message, childMessageAt: at },
    });
    if (message) {
      const children = await prisma.user.findMany({ where: { role: "CHILD" }, select: { id: true } });
      await pushTo(children.map((child) => child.id), { title: "💛 Message from Mum", body: message, url: "/child" });
    }
    return NextResponse.json({ message, at: at?.toISOString() ?? null });
  } catch (error) {
    return handleError(error);
  }
}
