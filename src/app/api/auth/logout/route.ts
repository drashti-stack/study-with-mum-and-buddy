import { NextResponse } from "next/server";
import { assertSameOrigin, handleError } from "@/lib/errors";
import { SESSION_COOKIE, sessionCookie } from "@/lib/session";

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
