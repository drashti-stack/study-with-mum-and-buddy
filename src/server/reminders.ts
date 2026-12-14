import "server-only";
import { prisma } from "./db";
import { addDays, parseDateOnly, todayISO } from "@/lib/dates";
import type { PushPayload } from "./push";

// A few friendly lines so the reminder doesn't read the same every day.
const CHEERS = [
  "Please check the app, champ! 💪",
  "Open the app and let's go, champ! 🚀",
  "Buddy is waiting for you, champ! 🐻",
  "You can do it, champ! Check the app. ⭐",
];

/** Today's and yesterday's tasks the child has not finished yet. */
export async function unfinishedCount(childId: string, today = todayISO()) {
  return prisma.task.count({
    where: {
      assignedDate: { gte: parseDateOnly(addDays(today, -1)), lte: parseDateOnly(today) },
      NOT: { completions: { some: { childId, isCompleted: true } } },
    },
  });
}

export function reminderMessage(name: string, pending: number, today = todayISO()): PushPayload {
  const cheer = CHEERS[Number(today.slice(8, 10)) % CHEERS.length];
  const left = pending === 0 ? "" : pending === 1 ? " 1 task is waiting." : ` ${pending} tasks are waiting.`;
  return {
    title: `📚 It's your homework time, ${name}!`,
    body: `${cheer}${left}`,
    url: "/child",
  };
}
