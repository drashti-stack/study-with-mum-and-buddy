import { NextResponse } from "next/server";
import { requireMother, requireUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { assertSameOrigin, handleError } from "@/server/errors";
import { settingsSchema } from "@/server/validators";
import { parseReminderTimes } from "@/lib/reminders";

type Record = Awaited<ReturnType<typeof prisma.appSetting.upsert>>;

function shape(record: Record) {
  return {
    childCanReopenTasks: record.childCanReopenTasks,
    reminderTimes: parseReminderTimes(record.reminderTimes),
    reminderDays: record.reminderDays
      .split(",")
      .map(Number)
      .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6),
    remindersPaused: record.remindersPaused,
  };
}

export async function GET() {
  try {
    await requireUser();
    const record = await prisma.appSetting.upsert({ where: { id: "app" }, update: {}, create: { id: "app" } });
    return NextResponse.json(shape(record));
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const input = settingsSchema.parse(await request.json());
    const data = {
      ...(input.childCanReopenTasks === undefined ? {} : { childCanReopenTasks: input.childCanReopenTasks }),
      ...(input.reminderTimes === undefined ? {} : { reminderTimes: parseReminderTimes(input.reminderTimes.join(",")).join(",") }),
      ...(input.reminderDays === undefined ? {} : { reminderDays: [...new Set(input.reminderDays)].sort().join(",") }),
      ...(input.remindersPaused === undefined ? {} : { remindersPaused: input.remindersPaused }),
    };
    const record = await prisma.appSetting.upsert({ where: { id: "app" }, update: data, create: { id: "app", ...data } });
    return NextResponse.json(shape(record));
  } catch (error) {
    return handleError(error);
  }
}
