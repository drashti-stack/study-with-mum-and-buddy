import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { assertSameOrigin, handleError, ApiError } from "@/server/errors";
import { publicUser } from "@/server/auth";
import { SESSION_COOKIE, sessionCookie, signSession } from "@/server/session";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = (await request.json().catch(() => null)) as { email?: string; password?: string } | null;
    const email = body?.email?.trim().toLowerCase() ?? "";
    const password = body?.password ?? "";
    if (!email || !password) throw new ApiError(422, "Email and password are required");
    const user = await prisma.user.findUnique({ where: { email } });
    const matches = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !matches) throw new ApiError(401, "Those details do not match");
    const token = await signSession(publicUser(user));
    const response = NextResponse.json({ user: publicUser(user) });
    response.cookies.set(SESSION_COOKIE, token, sessionCookie);
    return response;
  } catch (error) {
    return handleError(error);
  }
}
