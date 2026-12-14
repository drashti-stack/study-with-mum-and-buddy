import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { prisma } from "@/server/db";
import { ApiError, assertSameOrigin, handleError } from "@/server/errors";
import { pushEnabled, pushTo } from "@/server/push";
import { reminderMessage, unfinishedCount } from "@/server/reminders";

/** Mum taps "Remind now": the homework reminder goes to the child's phone straight away. */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireMother();
    if (!pushEnabled()) {
      throw new ApiError(503, "Phone notifications are not set up yet. Add the notification keys in Vercel and redeploy.");
    }
    const children = await prisma.user.findMany({ where: { role: "CHILD" }, select: { id: true, name: true } });
    let delivered = 0;
    for (const child of children) {
      delivered += await pushTo([child.id], reminderMessage(child.name, await unfinishedCount(child.id)));
    }
    if (delivered === 0) {
      throw new ApiError(409, "Your child's phone isn't set up for reminders yet. On their phone, open the app and tap “Remind me” on the Today screen.");
    }
    return NextResponse.json({ ok: true, delivered });
  } catch (error) {
    return handleError(error);
  }
}
