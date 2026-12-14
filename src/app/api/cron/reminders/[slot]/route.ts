import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { handleError } from "@/server/errors";
import { pushTo } from "@/server/push";
import { addDays, APP_TIMEZONE, parseDateOnly, todayISO } from "@/lib/dates";
import { isReminderSlot, parseReminderTimes } from "@/lib/reminders";

// A few friendly lines so the reminder doesn't read the same every day.
const CHEERS = [
  "Please check the app, champ! 💪",
  "Open the app and let's go, champ! 🚀",
  "Buddy is waiting for you, champ! 🐻",
  "You can do it, champ! Check the app. ⭐",
];

function reminderMessage(name: string, pending: number, today: string) {
  const cheer = CHEERS[Number(today.slice(8, 10)) % CHEERS.length];
  const left = pending === 1 ? "1 task is waiting." : `${pending} tasks are waiting.`;
  return {
    title: `📚 It's your homework time, ${name}!`,
    body: `${cheer} ${left}`,
    url: "/child",
  };
}

type Context = { params: Promise<{ slot: string }> };

/**
 * After-school reminder. vercel.json runs one daily job per time slot (2:45 pm–8 pm in the app's timezone);
 * the slots Mum ticked in Settings send, on the days she ticked, unless reminders are paused.
 * Vercel sends `Authorization: Bearer $CRON_SECRET`; anything else is refused.
 */
export async function GET(request: Request, context: Context) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Not allowed" }, { status: 401 });
    }
    const { slot } = await context.params;
    if (!isReminderSlot(slot)) return NextResponse.json({ error: "Unknown reminder time" }, { status: 404 });
    const settings = await prisma.appSetting.findUnique({ where: { id: "app" } });
    const chosen = parseReminderTimes(settings?.reminderTimes ?? "1445,1500");
    const days = (settings?.reminderDays ?? "1,2,3,4,5,6").split(",").map(Number);
    const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
      new Intl.DateTimeFormat("en-US", { timeZone: APP_TIMEZONE, weekday: "short" }).format(new Date()),
    );
    if (settings?.remindersPaused) return NextResponse.json({ ok: true, skipped: "paused" });
    if (!chosen.includes(slot)) return NextResponse.json({ ok: true, skipped: "not this time" });
    if (!days.includes(weekday)) return NextResponse.json({ ok: true, skipped: "not today" });

    const today = todayISO();
    const children = await prisma.user.findMany({ where: { role: "CHILD" } });
    let sent = 0;
    for (const child of children) {
      const pending = await prisma.task.count({
        where: {
          assignedDate: { gte: parseDateOnly(addDays(today, -1)), lte: parseDateOnly(today) },
          NOT: { completions: { some: { childId: child.id, isCompleted: true } } },
        },
      });
      if (pending === 0) continue;
      await pushTo([child.id], reminderMessage(child.name, pending, today));
      sent += 1;
    }
    return NextResponse.json({ ok: true, sent });
  } catch (error) {
    return handleError(error);
  }
}
