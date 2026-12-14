import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { ApiError, assertSameOrigin, handleError } from "@/server/errors";
import { pushEnabled, pushPublicKey } from "@/server/push";
import { pushSubscribeSchema } from "@/server/validators";

/** Tells the page whether phone notifications are set up on the server. */
export async function GET() {
  try {
    await requireUser();
    return NextResponse.json({ publicKey: pushEnabled() ? pushPublicKey() : null });
  } catch (error) {
    return handleError(error);
  }
}

/** Saves this phone so reminders can be sent to it. */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    if (!pushEnabled()) throw new ApiError(503, "Phone notifications are not set up yet");
    const input = pushSubscribeSchema.parse(await request.json());
    await prisma.pushSubscription.upsert({
      where: { endpoint: input.endpoint },
      update: { userId: user.id, p256dh: input.keys.p256dh, auth: input.keys.auth },
      create: { userId: user.id, endpoint: input.endpoint, p256dh: input.keys.p256dh, auth: input.keys.auth },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const { endpoint } = z.object({ endpoint: z.string().max(1000) }).parse(await request.json());
    await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: user.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
