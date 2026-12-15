"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pencil, Star, Trash2 } from "lucide-react";
import { api, ApiClientError } from "@/lib/client";
import { currentMonth, formatDateTime, formatLongDate, todayISO } from "@/lib/dates";
import type { CalendarDay, Task } from "@/lib/types";
import { TaskDate } from "@/components/tasks/TaskDate";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Badge, EmptyState, ErrorBanner, iconButtonClass, Spinner, subjectTone } from "@/components/ui";

function shift(month: string, delta: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function cellsFor(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, monthNumber - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const cells: Array<string | null> = [];
  for (let index = 0; index < lead; index += 1) cells.push(null);
  for (let day = 1; day <= count; day += 1) cells.push(`${month}-${String(day).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  return cells;
}

function monthTitle(month: string) {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00.000Z`));
}

/** To do / Started / Done, always on one line. */
function StatusBadge({ task }: { task: Task }) {
  const { completion } = task;
  return (
    <Badge className={completion.isCompleted ? "bg-[#d5f5ea] text-[#1f7a68] dark:bg-[#1f4038] dark:text-[#7fd6b4]" : completion.startedAt ? "bg-[#d7ebff] text-[#2f6fa8] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]" : "bg-[#ffe4d4] text-[#b86a45] dark:bg-[#4a2f24] dark:text-[#ffb48a]"}>
      {completion.isCompleted ? "Done" : completion.startedAt ? "Started" : "To do"}
    </Badge>
  );
}

export function CalendarView({ audience }: { audience: "mother" | "child" }) {
  const [month, setMonth] = useState(currentMonth());
  const [days, setDays] = useState<Record<string, CalendarDay>>({});
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selected, setSelected] = useState(todayISO());
  const [wholeMonth, setWholeMonth] = useState(audience === "mother");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const cells = useMemo(() => cellsFor(month), [month]);
  const selectedDay = days[selected];
  const href = (id: string) => (audience === "mother" ? `/mother/tasks/${id}` : `/child/tasks/${id}`);
  const visibleTasks = wholeMonth ? tasks : tasks.filter((task) => task.assignedDate === selected);
  const pendingTask = tasks.find((task) => task.id === pendingDelete) ?? null;

  function openMonth(next: string) {
    setLoading(true);
    setWholeMonth(true);
    setMonth(next);
  }

  useEffect(() => {
    let ignore = false;
    const calendar = api<{ days: Record<string, CalendarDay> }>(`/api/calendar?month=${month}`);
    const monthTasks = audience === "mother" ? api<{ tasks: Task[] }>(`/api/tasks?month=${month}`) : Promise.resolve({ tasks: [] as Task[] });
    Promise.all([calendar, monthTasks])
      .then(([calendarData, taskData]) => {
        if (ignore) return;
        setDays(calendarData.days);
        setTasks(taskData.tasks);
        setError("");
      })
      .catch((err: unknown) => {
        if (!ignore) setError(err instanceof Error ? err.message : "Could not load the calendar");
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [month, audience]);

  async function removeTask(id: string) {
    setDeleting(true);
    setError("");
    try {
      await api(`/api/tasks/${id}`, { method: "DELETE" });
      setTasks((current) => current.filter((task) => task.id !== id));
      setDays((current) => {
        const next = { ...current };
        for (const date of Object.keys(next)) {
          const remaining = next[date].tasks.filter((task) => task.id !== id);
          if (remaining.length === next[date].tasks.length) continue;
          next[date] = {
            homework: remaining.filter((task) => task.type === "HOMEWORK").length,
            classwork: remaining.filter((task) => task.type === "CLASSWORK").length,
            important: remaining.filter((task) => task.isImportant).length,
            tasks: remaining,
          };
        }
        return next;
      });
      setPendingDelete(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not delete this task");
    } finally {
      setDeleting(false);
    }
  }

  const today = todayISO();
  const monthCount = audience === "mother" ? tasks.length : Object.values(days).reduce((sum, day) => sum + day.tasks.length, 0);

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-[2rem] bg-white shadow-[0_16px_40px_rgba(90,140,190,0.14)] dark:bg-[#243044]">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#d7ebff] via-[#fff8ee] to-[#ffe9a0] px-5 py-5 sm:px-6 dark:from-[#243044] dark:via-[#2c3850] dark:to-[#33405a]">
          <div>
            <p className="text-sm font-extrabold text-[#2f6fa8] dark:text-[#9ec9f5]">Tasks</p>
            <h1 className="mt-1 text-3xl font-extrabold text-[#243044] dark:text-[#f4efe6]">Calendar</h1>
            <p className="mt-1 max-w-md text-sm font-bold text-[#5c6574] dark:text-[#b7c0ce]">
              {audience === "mother" ? "Pick a month, then a day, to see the work in the table." : "Tap a day to see that day’s work."}
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-white/90 p-1.5 shadow-sm dark:bg-[#2c3850]">
            <button type="button" className="rounded-full p-2 text-[#2f6fa8] transition hover:bg-[#e7f3ff] dark:hover:bg-[#2c3850] dark:text-[#9ec9f5]" onClick={() => openMonth(shift(month, -1))} aria-label="Previous month">
              <ChevronLeft />
            </button>
            <button type="button" className="min-w-40 rounded-full px-3 py-2 text-center text-lg font-extrabold text-[#243044] dark:text-[#f4efe6]" onClick={() => setWholeMonth(true)}>
              {monthTitle(month)}
            </button>
            <button type="button" className="rounded-full p-2 text-[#2f6fa8] transition hover:bg-[#e7f3ff] dark:hover:bg-[#2c3850] dark:text-[#9ec9f5]" onClick={() => openMonth(shift(month, 1))} aria-label="Next month">
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className="px-3 py-4 sm:px-5 sm:py-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="rounded-full bg-[#fff1c2] px-3 py-1 text-sm font-extrabold text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]">
              {monthCount} {monthCount === 1 ? "task" : "tasks"} this month
            </p>
            <div className="flex flex-wrap gap-2 text-xs font-extrabold">
              <span className="rounded-full bg-[#d7ebff] px-2.5 py-1 text-[#2f6fa8] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]">Homework</span>
              <span className="rounded-full bg-[#d5f5ea] px-2.5 py-1 text-[#1f7a68] dark:bg-[#1f4038] dark:text-[#7fd6b4]">Classwork</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#fff1c2] px-2.5 py-1 text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]">
                <Star className="h-3.5 w-3.5 fill-[#f6c94a] text-[#f6c94a]" /> Star
              </span>
            </div>
          </div>
          <ErrorBanner message={error} />
          {loading ? <Spinner label="Opening the month" /> : null}
          <div className={`grid grid-cols-7 gap-1.5 sm:gap-2 ${loading ? "opacity-60" : ""}`}>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, index) => (
              <p key={label} className={`rounded-full py-1 text-center text-[11px] font-extrabold sm:text-xs ${index >= 5 ? "bg-[#ffe4d4] text-[#b86a45]" : "bg-[#e7f3ff] text-[#2f6fa8]"}`}>
                <span className="sm:hidden">{label.slice(0, 1)}</span>
                <span className="hidden sm:inline">{label}</span>
              </p>
            ))}
            {cells.map((date, index) => {
              const day = date ? days[date] : undefined;
              const isToday = date === today;
              const isPicked = date === selected && !wholeMonth;
              const weekend = index % 7 >= 5;
              return (
                <button
                  key={`${date ?? "empty"}-${index}`}
                  type="button"
                  disabled={!date}
                  onClick={() => {
                    if (!date) return;
                    setSelected(date);
                    setWholeMonth(false);
                  }}
                  className={`flex min-h-[4.25rem] flex-col rounded-2xl border p-1.5 text-left transition sm:min-h-28 sm:p-2 ${
                    date
                      ? isPicked
                        ? "border-[#2f6fa8] bg-[#e7f3ff] shadow-[0_8px_20px_rgba(47,111,168,0.16)] dark:bg-[#2c3f5c]"
                        : weekend
                          ? "border-[#ffe4d4] bg-[#fff8ee] hover:border-[#f6c94a] dark:border-[#4a3a3a] dark:bg-[#1e2940]"
                          : "border-[#f3efe8] bg-[#fffdf9] hover:border-[#8ebff0] hover:bg-[#f4f9ff] dark:border-[#3a465c] dark:bg-[#1e2940] dark:hover:bg-[#2c3850]"
                      : "border-transparent bg-transparent"
                  }`}
                >
                  {date ? (
                    <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-extrabold ${isToday ? "bg-[#243044] text-white dark:bg-[#2f6fa8]" : "text-[#3c4454] dark:text-[#f4efe6]"}`}>
                      {Number(date.slice(-2))}
                    </span>
                  ) : null}
                  {day ? (
                    <span className="mt-1 flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex items-center gap-1 sm:hidden">
                        {day.homework > 0 ? <span className="h-1.5 w-1.5 rounded-full bg-[#5eb0ea]" /> : null}
                        {day.classwork > 0 ? <span className="h-1.5 w-1.5 rounded-full bg-[#3dbe9a]" /> : null}
                        {day.important > 0 ? <Star className="h-3 w-3 fill-[#f6c94a] text-[#f6c94a]" /> : null}
                      </span>
                      {day.tasks.slice(0, 2).map((task) => (
                        <span
                          key={task.id}
                          className={`hidden truncate rounded-full px-1.5 py-0.5 text-[10px] font-bold sm:block ${
                            task.isCompleted ? "bg-[#d5f5ea] text-[#1f7a68] line-through" : task.type === "HOMEWORK" ? "bg-[#d7ebff] text-[#2f6fa8]" : "bg-[#d8f3c8] text-[#3d6b24]"
                          }`}
                        >
                          {task.isImportant ? "★ " : ""}
                          {task.title}
                        </span>
                      ))}
                      {day.tasks.length > 2 ? <span className="hidden text-[10px] font-extrabold text-[#8b93a1] sm:block dark:text-[#9aa6b8]">+{day.tasks.length - 2} more</span> : null}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </section>
      {audience === "mother" ? (
        <section className="space-y-3 rounded-[2rem] bg-white p-4 shadow-[0_12px_32px_rgba(120,100,70,0.06)] sm:p-5 dark:bg-[#243044]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-extrabold text-[#2f6fa8] dark:text-[#9ec9f5]">{wholeMonth ? monthTitle(month) : "One day"}</p>
              <h2 className="text-2xl font-extrabold text-[#243044] dark:text-[#f4efe6]">{wholeMonth ? "All tasks" : formatLongDate(selected)}</h2>
            </div>
            {wholeMonth ? null : (
              <button type="button" className="rounded-full bg-[#e7f3ff] px-4 py-2 font-extrabold text-[#2f6fa8] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]" onClick={() => setWholeMonth(true)}>
                Whole month
              </button>
            )}
          </div>
          {!loading && visibleTasks.length === 0 ? (
            <EmptyState title="No tasks this month" body={wholeMonth ? "Nothing is assigned in this month yet." : "Nothing is assigned on this date."} />
          ) : null}
          {visibleTasks.length > 0 ? (
            <>
              <div className="grid gap-3 md:hidden">
                {visibleTasks.map((task) => (
                  <article key={task.id} className="rounded-3xl bg-white p-4 shadow-sm dark:bg-[#243044]">
                    <div className="flex items-start justify-between gap-3">
                      <Link href={`/mother/tasks/${task.id}`} className="min-w-0 flex-1 break-words font-extrabold text-[#3c4454] dark:text-[#f4efe6]">
                        {task.isImportant ? "★ " : ""}
                        {task.title}
                      </Link>
                      <StatusBadge task={task} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-slate-500 dark:text-[#b7c0ce]">
                      <Badge className={subjectTone(task.subject.name)}>{task.subject.name}</Badge>
                      <span>
                        {task.type === "HOMEWORK" ? "Homework" : "Classwork"} · <TaskDate task={task} />
                      </span>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Link href={`/mother/tasks/${task.id}/edit?back=${encodeURIComponent("/mother/calendar")}`} className={iconButtonClass} aria-label={`Edit ${task.title}`} title="Edit">
                        <Pencil className="h-5 w-5" />
                      </Link>
                      <button type="button" onClick={() => setPendingDelete(task.id)} className={iconButtonClass} aria-label={`Delete ${task.title}`} title="Delete">
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              <div className="hidden overflow-x-auto rounded-[1.5rem] border border-[#f3efe8] md:block dark:border-[#3a465c]">
                <table className="min-w-[860px] w-full text-left text-sm">
                  <thead className="bg-[#fff8ee] text-[#8b93a1] dark:bg-[#1e2940] dark:text-[#9aa6b8]">
                    <tr>
                      <th className="px-4 py-3 font-bold">Task</th>
                      <th className="px-4 py-3 font-bold">Type</th>
                      <th className="px-4 py-3 font-bold">Subject</th>
                      <th className="px-4 py-3 font-bold">Date</th>
                      <th className="px-4 py-3 font-bold">Status</th>
                      <th className="px-4 py-3 font-bold">Completed</th>
                      <th className="px-4 py-3 font-bold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleTasks.map((task) => (
                      <tr key={task.id} className="border-b border-slate-50 dark:border-[#2c3850]">
                        <td className="px-4 py-3">
                          <Link href={`/mother/tasks/${task.id}`} className="font-extrabold text-[#3c4454] hover:text-[#2f6fa8] dark:text-[#f4efe6]">
                            {task.title}
                          </Link>
                          {task.isImportant ? <span className="ml-2 text-amber-600 dark:text-[#f6c94a]">★</span> : null}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">{task.type === "HOMEWORK" ? "Homework" : "Classwork"}</td>
                        <td className="px-4 py-3">
                          <Badge className={subjectTone(task.subject.name)}>{task.subject.name}</Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                    <TaskDate task={task} stacked />
                  </td>
                        <td className="px-4 py-3">
                          <StatusBadge task={task} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">{task.completion.completedAt ? formatDateTime(task.completion.completedAt) : "—"}</td>
                        <td className="px-4 py-3">
                          <span className="flex gap-2">
                            <Link href={`/mother/tasks/${task.id}/edit?back=${encodeURIComponent("/mother/calendar")}`} className={iconButtonClass} aria-label={`Edit ${task.title}`} title="Edit">
                              <Pencil className="h-5 w-5" />
                            </Link>
                            <button type="button" onClick={() => setPendingDelete(task.id)} className={iconButtonClass} aria-label={`Delete ${task.title}`} title="Delete">
                              <Trash2 className="h-5 w-5" />
                            </button>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
          <ConfirmDialog
            open={pendingTask != null}
            title="Delete this task?"
            body={pendingTask ? `“${pendingTask.title}” will be removed, including its pictures and PDFs.` : ""}
            confirmLabel="Delete"
            busy={deleting}
            onClose={() => setPendingDelete(null)}
            onConfirm={() => {
              if (pendingTask) void removeTask(pendingTask.id);
            }}
          />
        </section>
      ) : null}
      {audience === "child" ? (
      <div className="rounded-[2rem] bg-white p-5 shadow-[0_12px_32px_rgba(120,100,70,0.06)] dark:bg-[#243044]">
        <p className="text-sm font-extrabold text-[#2f6fa8] dark:text-[#9ec9f5]">This day</p>
        <h2 className="text-2xl font-extrabold text-[#243044] dark:text-[#f4efe6]">{formatLongDate(selected)}</h2>
        {!selectedDay || selectedDay.tasks.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="No work on this date" body="Choose another day to see what was assigned." />
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {selectedDay.tasks.map((task) => (
              <li key={task.id} className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3 dark:bg-[#1e2940]">
                <div className="min-w-0">
                  <Link href={href(task.id)} className="font-extrabold text-slate-900 dark:text-[#f4efe6]">
                    {task.isImportant ? "★ " : ""}
                    {task.title}
                  </Link>
                  <p className="text-sm text-slate-500 dark:text-[#b7c0ce]">
                    {task.subject} · {task.type === "HOMEWORK" ? "Homework" : "Classwork"}
                  </p>
                </div>
                <span className={`shrink-0 whitespace-nowrap ${task.isCompleted ? "font-bold text-emerald-600 dark:text-[#7fd6b4]" : "font-bold text-orange-600 dark:text-[#ffb48a]"}`}>
                  {task.isCompleted ? "Completed" : "Pending"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      ) : null}
    </div>
  );
}
