"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { api } from "@/lib/client";
import { addDays, eachDate, formatLongDate, todayISO } from "@/lib/dates";
import type { Task } from "@/lib/types";
import { StickerChart } from "@/components/rewards/Rewards";
import { Buddy } from "@/components/ui/Characters";
import { ErrorBanner, Spinner } from "@/components/ui";
import { byProgress } from "@/components/dashboard/Dashboards";
import { TaskCard } from "./TaskCard";

type Show = "all" | "pending" | "completed";
const ALL_WEEK = "week";

function weekday(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" }).format(new Date(`${iso}T12:00:00.000Z`));
}

function dayName(iso: string, today: string) {
  if (iso === today) return "Today";
  if (iso === addDays(today, -1)) return "Yesterday";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long" }).format(new Date(`${iso}T12:00:00.000Z`));
}

/**
 * "My work" for the child: a simple strip of the last week (same weekday last week up to today),
 * and just three choices, All / Pending / Done, instead of search and filters.
 */
export function ChildWeek() {
  const today = useMemo(() => todayISO(), []);
  const days = useMemo(() => eachDate(addDays(today, -7), today), [today]);
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [canReopen, setCanReopen] = useState(false);
  const [error, setError] = useState("");
  const [day, setDay] = useState(today);
  const [show, setShow] = useState<Show>("all");
  const todayChip = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    api<{ tasks: Task[] }>(`/api/tasks?from=${days[0]}&to=${today}`)
      .then((data) => setTasks(data.tasks))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load your work"));
    api<{ childCanReopenTasks: boolean }>("/api/settings")
      .then((data) => setCanReopen(data.childCanReopenTasks))
      .catch(() => setCanReopen(false));
  }, [days, today]);

  useEffect(() => {
    todayChip.current?.scrollIntoView({ block: "nearest", inline: "end" });
  }, [tasks]);

  const byDay = useMemo(() => {
    const map: Record<string, Task[]> = {};
    for (const task of tasks ?? []) (map[task.assignedDate.slice(0, 10)] ??= []).push(task);
    return map;
  }, [tasks]);

  if (error) return <ErrorBanner message={error} />;
  if (!tasks) return <Spinner label="Getting your work ready" />;

  const inDay = day === ALL_WEEK ? tasks : byDay[day] ?? [];
  const pendingCount = inDay.filter((task) => !task.completion.isCompleted).length;
  const doneCount = inDay.length - pendingCount;
  const visible = (list: Task[]) =>
    byProgress(list.filter((task) => (show === "all" ? true : show === "pending" ? !task.completion.isCompleted : task.completion.isCompleted)));
  const shownDays = day === ALL_WEEK ? [...days].reverse() : [day];
  const anything = shownDays.some((date) => visible(byDay[date] ?? []).length > 0);

  function update(next: Task) {
    setTasks((current) => current?.map((task) => (task.id === next.id ? next : task)) ?? null);
  }

  const showButtons: { value: Show; label: string; count: number; on: string }[] = [
    { value: "all", label: "All", count: inDay.length, on: "bg-[#243044] text-white dark:bg-[#f4efe6] dark:text-[#243044]" },
    { value: "pending", label: "Pending", count: pendingCount, on: "bg-[#e08a5c] text-white" },
    { value: "completed", label: "Done", count: doneCount, on: "bg-[#2f8a6f] text-white" },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-3 text-3xl font-extrabold text-[#3c4454] dark:text-[#f4efe6]">
          <Buddy className="h-14 w-12 sm:h-16 sm:w-14" />
          My work
        </h1>
        <p className="mt-1 font-bold text-[#5c6574] dark:text-[#d5deea]">Tap a day to see its work.</p>
      </div>

      <StickerChart
        week={days.map((date) => {
          const list = byDay[date] ?? [];
          return { date, assigned: list.length, completed: list.filter((task) => task.completion.isCompleted).length };
        })}
      />

      <div className="-mx-4 overflow-x-auto px-4 pb-1">
        <div className="flex w-max gap-2">
          <button
            type="button"
            onClick={() => setDay(ALL_WEEK)}
            className={`flex w-20 flex-col items-center justify-center rounded-3xl px-2 py-3 font-extrabold shadow-sm ${
              day === ALL_WEEK ? "bg-[#2f6fa8] text-white" : "bg-white text-[#3c4454] dark:bg-[#243044] dark:text-[#f4efe6]"
            }`}
          >
            <span className="text-sm">Whole</span>
            <span className="text-lg">week</span>
          </button>
          {days.map((date) => {
            const list = byDay[date] ?? [];
            const left = list.filter((task) => !task.completion.isCompleted).length;
            const active = day === date;
            return (
              <button
                key={date}
                ref={date === today ? todayChip : undefined}
                type="button"
                onClick={() => setDay(date)}
                aria-pressed={active}
                aria-label={`${dayName(date, today)}, ${formatLongDate(date)}: ${list.length} tasks, ${left} pending`}
                className={`flex w-16 flex-col items-center rounded-3xl px-2 py-3 font-extrabold shadow-sm ${
                  active ? "bg-[#2f6fa8] text-white" : "bg-white text-[#3c4454] dark:bg-[#243044] dark:text-[#f4efe6]"
                }`}
              >
                <span className="text-xs">{date === today ? "Today" : weekday(date)}</span>
                <span className="text-2xl leading-tight">{Number(date.slice(8, 10))}</span>
                {list.length === 0 ? (
                  <span className="h-5 text-xs opacity-60">–</span>
                ) : left === 0 ? (
                  <CheckCircle2 className={`h-5 w-5 ${active ? "text-white" : "text-[#2f8a6f] dark:text-[#7fd6b4]"}`} />
                ) : (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e08a5c] px-1.5 text-xs text-white">{left}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-full bg-white p-1 shadow-sm dark:bg-[#243044]" role="group" aria-label="Show">
        {showButtons.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={show === item.value}
            onClick={() => setShow(item.value)}
            className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 py-3 text-base font-extrabold sm:text-lg ${show === item.value ? item.on : "text-[#5c6574] dark:text-[#d5deea]"}`}
          >
            {item.label}
            <span className={`rounded-full px-2 text-sm ${show === item.value ? "bg-white/25" : "bg-[#f3efe8] dark:bg-[#2c3850]"}`}>{item.count}</span>
          </button>
        ))}
      </div>

      {!anything ? (
        <p className="rounded-[2rem] bg-white p-6 text-center text-lg font-bold text-[#5c6574] dark:bg-[#243044] dark:text-[#d5deea]">
          {inDay.length === 0
            ? "No work on this day."
            : show === "pending"
              ? "Nothing pending here. Great job!"
              : "Nothing finished here yet."}
        </p>
      ) : null}

      {shownDays.map((date) => {
        const list = visible(byDay[date] ?? []);
        if (list.length === 0) return null;
        return (
          <section key={date} className="space-y-3">
            <h2 className="text-2xl font-extrabold text-[#3c4454] dark:text-[#f4efe6]">
              {dayName(date, today)} <span className="text-base font-bold text-[#5c6574] dark:text-[#b7c0ce]">{formatLongDate(date)}</span>
            </h2>
            {list.map((task) => (
              <TaskCard key={task.id} task={task} audience="child" canReopen={canReopen} compact onChange={update} />
            ))}
          </section>
        );
      })}
    </div>
  );
}
