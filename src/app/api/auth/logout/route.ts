import { NextResponse } from "next/server";
import { assertSameOrigin, handleError } from "@/server/errors";
import { SESSION_COOKIE, sessionCookie } from "@/server/session";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, "", { ...sessionCookie, maxAge: 0 });
    return response;
  } catch (error) {
    return handleError(error);
  }
}
