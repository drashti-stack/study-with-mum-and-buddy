import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySession, SESSION_COOKIE } from "@/server/session";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;

  // The daily reminder job is called by Vercel Cron and checks its own secret.
  if (pathname.startsWith("/api/auth/login") || pathname === "/api/auth/logout" || pathname.startsWith("/api/cron/")) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    if (!session) {
      return NextResponse.json({ error: "Please sign in" }, { status: 401 });
    }
    return NextResponse.next();
  }

  if (!session) {
    if (pathname === "/login" || pathname === "/privacy" || pathname === "/terms") return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  const home = session.role === "MOTHER" ? "/mother" : "/child";
  if (pathname === "/" || pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = home;
    return NextResponse.redirect(url);
  }
  if (pathname.startsWith("/mother") && session.role !== "MOTHER") {
    const url = request.nextUrl.clone();
    url.pathname = "/child";
    return NextResponse.redirect(url);
  }
  if (pathname.startsWith("/child") && session.role !== "CHILD") {
    const url = request.nextUrl.clone();
    url.pathname = "/mother";
    return NextResponse.redirect(url);
  }
  if (
    session.role === "CHILD" &&
    (pathname.startsWith("/child/calendar") ||
      pathname.startsWith("/child/progress") ||
      pathname.startsWith("/child/notifications"))
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/child";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
