import { NextResponse } from "next/server";
import { publicUser, requireUser } from "@/server/auth";
import { handleError } from "@/server/errors";

export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ user: publicUser(user) });
  } catch (error) {
    return handleError(error);
  }
}
