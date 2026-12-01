import "server-only";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { ApiError } from "./errors";
import { SESSION_COOKIE, verifySession } from "./session";

export async function requireUser() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) throw new ApiError(401, "Please sign in");
  const session = await verifySession(token);
  if (!session) throw new ApiError(401, "Please sign in");
  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user) throw new ApiError(401, "Please sign in");
  return user;
}

export async function requireMother() {
  const user = await requireUser();
  if (user.role !== "MOTHER") {
    throw new ApiError(403, "Only a parent can do that");
  }
  return user;
}

export async function requireChild() {
  const user = await requireUser();
  if (user.role !== "CHILD") {
    throw new ApiError(403, "Only a student can do that");
  }
  return user;
}

export function publicUser(user: { id: string; name: string; email: string; role: "MOTHER" | "CHILD" }) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}
