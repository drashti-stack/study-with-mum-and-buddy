import { NextResponse } from "next/server";
import { requireMother } from "@/lib/auth";
import { handleError } from "@/lib/errors";
import { calendarMonth } from "@/lib/tasks";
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
