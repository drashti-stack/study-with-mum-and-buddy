import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { handleError } from "@/server/errors";
import { pushTo } from "@/server/push";
import { addDays, APP_TIMEZONE, parseDateOnly, todayISO } from "@/lib/dates";

type Context = { params: Promise<{ hour: string }> };

/**
 * After-school reminder. vercel.json runs one daily job per time slot (3 pm–8 pm in the app's timezone);
 * only the slot Mum chose in Settings sends, on the days she ticked, unless reminders are paused.
 * Vercel sends `Authorization: Bearer $CRON_SECRET`; anything else is refused.
 */
export async function GET(request: Request, context: Context) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Not allowed" }, { status: 401 });
    }
    const { hour } = await context.params;
    const settings = await prisma.appSetting.findUnique({ where: { id: "app" } });
    const chosenHour = settings?.reminderHour ?? 16;
    const days = (settings?.reminderDays ?? "1,2,3,4,5,6").split(",").map(Number);
    const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
      new Intl.DateTimeFormat("en-US", { timeZone: APP_TIMEZONE, weekday: "short" }).format(new Date()),
    );
    if (settings?.remindersPaused) return NextResponse.json({ ok: true, skipped: "paused" });
    if (Number(hour) !== chosenHour) return NextResponse.json({ ok: true, skipped: "not this time" });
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
      await pushTo([child.id], {
        title: `Hi ${child.name}! 📚`,
        body: pending === 1 ? "You have 1 task to finish. Buddy is waiting!" : `You have ${pending} tasks to finish. Buddy is waiting!`,
        url: "/child",
      });
      sent += 1;
    }
    return NextResponse.json({ ok: true, sent });
  } catch (error) {
    return handleError(error);
  }
}
