import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { handleError } from "@/server/errors";
import { calendarMonth } from "@/server/tasks";
import { currentMonth } from "@/lib/dates";

export async function GET(request: Request) {
  try {
    await requireMother();
    const month = new URL(request.url).searchParams.get("month") || currentMonth();
    return NextResponse.json(await calendarMonth(month));
  } catch (error) {
    return handleError(error);
  }
}
