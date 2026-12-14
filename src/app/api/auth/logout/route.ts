import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { assertSameOrigin, handleError } from "@/server/errors";
import { SESSION_COOKIE, sessionCookie } from "@/server/session";

const logoutSchema = z.object({ endpoint: z.string().max(1000).optional() });

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    // Forget this browser's phone notifications, so a signed-out browser gets no reminders.
    // The endpoint is a long random URL only this browser knows, so it is safe to delete by it alone.
    const { endpoint } = logoutSchema.parse(await request.json().catch(() => ({})));
    if (endpoint) {
      await prisma.pushSubscription.deleteMany({ where: { endpoint } }).catch(() => undefined);
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, "", { ...sessionCookie, maxAge: 0 });
    return response;
  } catch (error) {
    return handleError(error);
  }
}
