import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { handleError } from "@/server/errors";
import { childHome, dashboardData } from "@/server/tasks";

export async function GET() {
  try {
    const user = await requireUser();
    const data = user.role === "MOTHER" ? await dashboardData() : await childHome();
    return NextResponse.json(data);
  } catch (error) {
    return handleError(error);
  }
}
