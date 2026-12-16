import "server-only";
import { prisma } from "./db";
import { getChildId, TASKS_OF_A_DAY } from "./tasks";
import { addDays, eachDate, formatDateOnly, parseDateOnly } from "@/lib/dates";
import type { WeeklySummary } from "@/lib/types";

/** Mum's weekly report: done and missed work, time per subject, and the photos sent. */
export async function weeklySummary(start: string): Promise<WeeklySummary> {
  const end = addDays(start, 6);
  const childId = await getChildId();
  const child = await prisma.user.findUniqueOrThrow({ where: { id: childId } });
  const tasks = await prisma.task.findMany({
    where: { assignedDate: { gte: parseDateOnly(start), lte: parseDateOnly(end) } },
    include: {
      subject: true,
      completions: { where: { childId } },
      attachments: { where: { isProof: true }, select: { id: true } },
    },
    orderBy: [{ assignedDate: "asc" }, ...TASKS_OF_A_DAY],
  });

  const minutesOf = (task: (typeof tasks)[number]) => {
    const done = task.completions[0];
    if (!done?.isCompleted || !done.startedAt || !done.completedAt) return null;
    const minutes = Math.round((done.completedAt.getTime() - done.startedAt.getTime() - done.pausedSeconds * 1000) / 60000);
    return minutes >= 0 ? minutes : null;
  };
  const isDone = (task: (typeof tasks)[number]) => task.completions[0]?.isCompleted ?? false;

  const subjects = new Map<string, { name: string; assigned: number; completed: number; minutes: number[] }>();
  for (const task of tasks) {
    const entry = subjects.get(task.subjectId) ?? { name: task.subject.name, assigned: 0, completed: 0, minutes: [] };
    entry.assigned += 1;
    if (isDone(task)) entry.completed += 1;
    const minutes = minutesOf(task);
    if (minutes !== null) entry.minutes.push(minutes);
    subjects.set(task.subjectId, entry);
  }

  const completed = tasks.filter(isDone).length;
  const allMinutes = tasks.map(minutesOf).filter((value): value is number => value !== null);
  return {
    start,
    end,
    childName: child.name,
    totals: {
      assigned: tasks.length,
      completed,
      missed: tasks.length - completed,
      percent: tasks.length ? Math.round((completed / tasks.length) * 100) : 0,
      minutes: allMinutes.reduce((sum, value) => sum + value, 0),
      approved: tasks.filter((task) => task.completions[0]?.reviewStatus === "APPROVED").length,
      redo: tasks.filter((task) => task.completions[0]?.reviewStatus === "REDO").length,
    },
    days: eachDate(start, end).map((date) => {
      const items = tasks.filter((task) => formatDateOnly(task.assignedDate) === date);
      return { date, assigned: items.length, completed: items.filter(isDone).length };
    }),
    subjects: [...subjects.values()]
      .map((entry) => ({
        name: entry.name,
        assigned: entry.assigned,
        completed: entry.completed,
        avgMinutes: entry.minutes.length ? Math.round(entry.minutes.reduce((a, b) => a + b, 0) / entry.minutes.length) : null,
      }))
      .sort((a, b) => b.assigned - a.assigned),
    missed: tasks
      .filter((task) => !isDone(task))
      .map((task) => ({ id: task.id, title: task.title, subject: task.subject.name, date: formatDateOnly(task.assignedDate) })),
    photos: tasks.flatMap((task) =>
      task.attachments.map((photo) => {
        const review = task.completions[0]?.reviewStatus;
        return {
          taskId: task.id,
          title: task.title,
          subject: task.subject.name,
          date: formatDateOnly(task.assignedDate),
          url: `/api/files/${photo.id}`,
          review: review === "APPROVED" || review === "REDO" ? review : null,
        };
      }),
    ),
  };
}
