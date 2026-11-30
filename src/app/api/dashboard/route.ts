import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/errors";
import { childHome, dashboardData } from "@/lib/tasks";

export async function GET() {
  try {
    const user = await requireUser();
    const data = user.role === "MOTHER" ? await dashboardData() : await childHome();
    return NextResponse.json(data);
  } catch (error) {
    return handleError(error);
  }
}
