"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "@/lib/client";
import { addDays, currentMonth, eachDate, formatLongDate, monthBounds, monthCells, monthTitle, shiftMonth, todayISO, weekRange } from "@/lib/dates";
import type { Task } from "@/lib/types";
import { StickerChart } from "@/components/rewards/Rewards";
import { Buddy } from "@/components/ui/Characters";
import { ErrorBanner, Spinner } from "@/components/ui";
import { byNewest } from "@/components/dashboard/Dashboards";
import { TaskCard } from "./TaskCard";
import { ownDateOf } from "./TaskDate";

type Range = "today" | "week" | "month";
type Show = "all" | "pending" | "completed";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function weekday(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" }).format(new Date(`${iso}T12:00:00.000Z`));
}

function dayName(iso: string, today: string) {
  if (iso === today) return "Today";
  if (iso === addDays(today, -1)) return "Yesterday";
  if (iso === addDays(today, 1)) return "Tomorrow";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long" }).format(new Date(`${iso}T12:00:00.000Z`));
}

/** "15 Dec – 21 Dec". */
function weekTitle(start: string) {
  const short = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(`${iso}T12:00:00.000Z`));
  return `${short(start)} – ${short(addDays(start, 6))}`;
}

/**
 * "My work" for the child: Today, a week (Monday to Sunday) or a month. Tapping a day
 * shows just that day; tapping it again goes back to the whole week or month.
 * Three simple choices, All / Pending / Done, instead of search and filters.
 */
export function ChildWeek() {
  const today = useMemo(() => todayISO(), []);
  const [range, setRange] = useState<Range>("today");
  const [weekStart, setWeekStart] = useState(() => weekRange(today).start);
  const [month, setMonth] = useState(() => currentMonth());
  const [selected, setSelected] = useState<string | null>(null);
  const [show, setShow] = useState<Show>("all");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [canReopen, setCanReopen] = useState(false);
  const [error, setError] = useState("");

  const bounds = range === "today" ? { start: today, end: today } : range === "week" ? { start: weekStart, end: addDays(weekStart, 6) } : monthBounds(month);
  const key = `${bounds.start}_${bounds.end}`;
  const loading = loadedFor !== key;

  useEffect(() => {
    const [from, to] = key.split("_");
    api<{ tasks: Task[] }>(`/api/tasks?from=${from}&to=${to}`)
      .then((data) => {
        setTasks(data.tasks);
        setError("");
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load your work"))
      .finally(() => setLoadedFor(key));
  }, [key]);

  useEffect(() => {
    api<{ childCanReopenTasks: boolean }>("/api/settings")
      .then((data) => setCanReopen(data.childCanReopenTasks))
      .catch(() => setCanReopen(false));
  }, []);

  const byDay = useMemo(() => {
    const map: Record<string, Task[]> = {};
    for (const task of tasks) (map[ownDateOf(task)] ??= []).push(task);
    return map;
  }, [tasks]);

  function pick(next: Range) {
    setRange(next);
    setSelected(null);
    if (next === "week") setWeekStart(weekRange(today).start);
    if (next === "month") setMonth(currentMonth());
  }

  /** Tap a day to see it; tap it again to see the whole week or month. */
  function toggleDay(date: string) {
    setSelected((current) => (current === date ? null : date));
  }

  function moveWeek(by: number) {
    setWeekStart(addDays(weekStart, by * 7));
    setSelected(null);
  }

  function moveMonth(by: number) {
    setMonth(shiftMonth(month, by));
    setSelected(null);
  }

  function update(next: Task) {
    setTasks((current) => current.map((task) => (task.id === next.id ? next : task)));
  }

  const rangeDates = eachDate(bounds.start, bounds.end);
  const shownDates = selected ? [selected] : [...rangeDates].reverse();
  const inScope = shownDates.flatMap((date) => byDay[date] ?? []);
  const pendingCount = inScope.filter((task) => !task.completion.isCompleted).length;
  const doneCount = inScope.length - pendingCount;
  const visible = (list: Task[]) =>
    byNewest(list.filter((task) => (show === "all" ? true : show === "pending" ? !task.completion.isCompleted : task.completion.isCompleted)));
  const anything = shownDates.some((date) => visible(byDay[date] ?? []).length > 0);
  const scopeName = selected ? dayName(selected, today).toLowerCase() : range === "today" ? "today" : range === "week" ? "this week" : "this month";
  const thisWeek = weekStart === weekRange(today).start;

  const rangeButtons: { value: Range; label: string }[] = [
    { value: "today", label: "Today" },
    { value: "week", label: "Week" },
    { value: "month", label: "Month" },
  ];
  const showButtons: { value: Show; label: string; count: number; on: string }[] = [
    { value: "all", label: "All", count: inScope.length, on: "bg-[#243044] text-white dark:bg-[#f4efe6] dark:text-[#243044]" },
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
        <p className="mt-1 font-bold text-[#5c6574] dark:text-[#d5deea]">
          {range === "today" ? "Here is your work for today." : `Tap a day to see its work. Tap it again to see the whole ${range}.`}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-full bg-white p-1 shadow-sm dark:bg-[#243044]" role="tablist" aria-label="Show work for">
        {rangeButtons.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={range === item.value}
            onClick={() => pick(item.value)}
            className={`whitespace-nowrap rounded-full px-2 py-3 text-base font-extrabold sm:text-lg ${
              range === item.value ? "bg-[#2f6fa8] text-white" : "text-[#5c6574] dark:text-[#d5deea]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {range === "week" ? (
        <section className="space-y-3 rounded-[2rem] bg-white p-3 shadow-sm dark:bg-[#243044]">
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => moveWeek(-1)} className="rounded-full bg-[#f3efe8] p-2.5 dark:bg-[#2c3850]" aria-label="Previous week">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <p className="text-lg font-extrabold text-[#3c4454] dark:text-[#f4efe6]">{thisWeek ? "This week" : weekTitle(weekStart)}</p>
            <button type="button" onClick={() => moveWeek(1)} className="rounded-full bg-[#f3efe8] p-2.5 dark:bg-[#2c3850]" aria-label="Next week">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {rangeDates.map((date) => {
              const list = byDay[date] ?? [];
              const left = list.filter((task) => !task.completion.isCompleted).length;
              const active = selected === date;
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => toggleDay(date)}
                  aria-pressed={active}
                  aria-label={`${dayName(date, today)}, ${formatLongDate(date)}: ${list.length} tasks, ${left} pending`}
                  className={`flex min-w-0 flex-col items-center rounded-2xl px-1 py-2 font-extrabold ${
                    active
                      ? "bg-[#2f6fa8] text-white"
                      : date === today
                        ? "bg-[#d7ebff] text-[#1d4f86] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]"
                        : "bg-[#fff8ee] text-[#3c4454] dark:bg-[#1e2940] dark:text-[#f4efe6]"
                  }`}
                >
                  <span className="text-[11px] sm:text-xs">{date === today ? "Today" : weekday(date)}</span>
                  <span className="text-xl leading-tight sm:text-2xl">{Number(date.slice(8, 10))}</span>
                  {loading ? <span className="h-5" /> : <DayMark count={list.length} left={left} active={active} />}
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {range === "month" ? (
        <section className="space-y-3 rounded-[2rem] bg-white p-3 shadow-sm dark:bg-[#243044]">
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => moveMonth(-1)} className="rounded-full bg-[#f3efe8] p-2.5 dark:bg-[#2c3850]" aria-label="Previous month">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <p className="text-lg font-extrabold text-[#3c4454] dark:text-[#f4efe6]">{monthTitle(month)}</p>
            <button type="button" onClick={() => moveMonth(1)} className="rounded-full bg-[#f3efe8] p-2.5 dark:bg-[#2c3850]" aria-label="Next month">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-extrabold text-[#8b93a1] dark:text-[#9aa6b8]">
            {WEEKDAYS.map((name) => (
              <span key={name}>{name}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {monthCells(month).map((date, index) => {
              if (!date) return <span key={`blank-${index}`} />;
              const list = byDay[date] ?? [];
              const left = list.filter((task) => !task.completion.isCompleted).length;
              const active = selected === date;
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => toggleDay(date)}
                  aria-pressed={active}
                  aria-label={`${formatLongDate(date)}: ${list.length} tasks, ${left} pending`}
                  className={`flex aspect-square min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl font-extrabold ${
                    active
                      ? "bg-[#2f6fa8] text-white"
                      : date === today
                        ? "bg-[#d7ebff] text-[#1d4f86] ring-2 ring-[#2f6fa8] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]"
                        : list.length > 0
                          ? "bg-[#fff8ee] text-[#3c4454] dark:bg-[#1e2940] dark:text-[#f4efe6]"
                          : "text-[#8b93a1] dark:text-[#9aa6b8]"
                  }`}
                >
                  <span className="text-base leading-none sm:text-lg">{Number(date.slice(8, 10))}</span>
                  {loading ? <span className="h-4" /> : <DayMark count={list.length} left={left} active={active} small />}
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {range === "week" && !loading ? (
        <StickerChart
          label={thisWeek ? "this week" : weekTitle(weekStart)}
          week={rangeDates.map((date) => {
            const list = byDay[date] ?? [];
            return { date, assigned: list.length, completed: list.filter((task) => task.completion.isCompleted).length };
          })}
        />
      ) : null}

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
            <span className={`rounded-full px-2 text-sm ${show === item.value ? "bg-white/25" : "bg-[#f3efe8] dark:bg-[#2c3850]"}`}>{loading ? "…" : item.count}</span>
          </button>
        ))}
      </div>

      <ErrorBanner message={error} />
      {loading ? <Spinner label="Getting your work ready" /> : null}

      {!loading && !anything ? (
        <p className="rounded-[2rem] bg-white p-6 text-center text-lg font-bold text-[#5c6574] dark:bg-[#243044] dark:text-[#d5deea]">
          {inScope.length === 0
            ? `No work for ${scopeName}.`
            : show === "pending"
              ? "Nothing pending here. Great job!"
              : "Nothing finished here yet."}
        </p>
      ) : null}

      {!loading
        ? shownDates.map((date) => {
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
          })
        : null}
    </div>
  );
}

/** Under a day: a tick when all its work is done, the number still to do, or a dash. */
function DayMark({ count, left, active, small = false }: { count: number; left: number; active: boolean; small?: boolean }) {
  if (count === 0) return <span className={`${small ? "h-4" : "h-5"} text-xs opacity-50`}>{small ? "" : "–"}</span>;
  if (left === 0) return <CheckCircle2 className={`${small ? "h-4 w-4" : "h-5 w-5"} ${active ? "text-white" : "text-[#2f8a6f] dark:text-[#7fd6b4]"}`} />;
  return (
    <span className={`flex ${small ? "h-4 min-w-4 text-[10px]" : "h-5 min-w-5 text-xs"} items-center justify-center rounded-full bg-[#e08a5c] px-1 text-white`}>{left}</span>
  );
}
