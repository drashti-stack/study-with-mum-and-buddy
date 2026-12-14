import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { ApiError, handleError } from "@/server/errors";
import { weeklySummary } from "@/server/summary";
import { todayISO, weekRange } from "@/lib/dates";

export async function GET(request: Request) {
  try {
    await requireMother();
    const start = new URL(request.url).searchParams.get("start") || weekRange(todayISO()).start;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) throw new ApiError(400, "Choose a valid week");
    return NextResponse.json(await weeklySummary(weekRange(start).start));
  } catch (error) {
    return handleError(error);
  }
}
