"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { api } from "@/lib/client";
import { currentMonth, formatLongDate, todayISO } from "@/lib/dates";
import type { CalendarDay } from "@/lib/types";
import { EmptyState, ErrorBanner, Spinner } from "./ui";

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

export function CalendarView({ audience }: { audience: "mother" | "child" }) {
  const [month, setMonth] = useState(currentMonth());
  const [days, setDays] = useState<Record<string, CalendarDay>>({});
  const [selected, setSelected] = useState(todayISO());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const cells = useMemo(() => cellsFor(month), [month]);
  const selectedDay = days[selected];
  const href = (id: string) => (audience === "mother" ? `/mother/tasks/${id}` : `/child/tasks/${id}`);

  useEffect(() => {
    let ignore = false;
    api<{ days: Record<string, CalendarDay> }>(`/api/calendar?month=${month}`)
      .then((data) => {
        if (ignore) return;
        setDays(data.days);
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
  }, [month]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Calendar</h1>
          <p className="text-slate-500">Homework, classwork, and exam tasks by date.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="rounded-full bg-white p-2 shadow-sm" onClick={() => { setLoading(true); setMonth((value) => shift(value, -1)); }} aria-label="Previous month">
            <ChevronLeft />
          </button>
          <p className="min-w-36 text-center font-extrabold">{formatLongDate(`${month}-01`).replace(/^\w+,\s/, "")}</p>
          <button type="button" className="rounded-full bg-white p-2 shadow-sm" onClick={() => { setLoading(true); setMonth((value) => shift(value, 1)); }} aria-label="Next month">
            <ChevronRight />
          </button>
        </div>
      </div>
      <ErrorBanner message={error} />
      {loading ? <Spinner /> : null}
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => (
          <p key={label} className="text-center text-[11px] font-extrabold text-slate-400 sm:text-xs">
            <span className="sm:hidden">{label.slice(0, 1)}</span>
            <span className="hidden sm:inline">{label}</span>
          </p>
        ))}
        {cells.map((date, index) => {
          const day = date ? days[date] : undefined;
          return (
            <button
              key={`${date ?? "empty"}-${index}`}
              type="button"
              disabled={!date}
              onClick={() => date && setSelected(date)}
              className={`min-h-14 rounded-xl p-1 text-left sm:min-h-20 sm:rounded-2xl sm:p-2 ${date ? "bg-white shadow-sm" : "bg-transparent"} ${selected === date ? "ring-2 ring-sky-500" : ""}`}
            >
              {date ? <span className="text-sm font-extrabold text-slate-800 sm:text-base">{Number(date.slice(-2))}</span> : null}
              {day ? (
                <span className="mt-1 flex flex-wrap items-center gap-1">
                  {day.homework > 0 ? <span className="h-1.5 w-1.5 rounded-full bg-sky-400 sm:hidden" /> : null}
                  {day.classwork > 0 ? <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 sm:hidden" /> : null}
                  {day.homework > 0 ? <span className="hidden rounded-full bg-sky-100 px-1.5 text-[10px] font-bold text-sky-700 sm:inline">H {day.homework}</span> : null}
                  {day.classwork > 0 ? <span className="hidden rounded-full bg-emerald-100 px-1.5 text-[10px] font-bold text-emerald-700 sm:inline">C {day.classwork}</span> : null}
                  {day.important > 0 ? <Star className="h-3 w-3 fill-amber-400 text-amber-500 sm:h-3.5 sm:w-3.5" /> : null}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="rounded-3xl bg-white p-5 shadow-sm">
        <h2 className="text-xl font-extrabold">{formatLongDate(selected)}</h2>
        {!selectedDay || selectedDay.tasks.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="No work on this date" body="Choose another day to see what was assigned." />
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {selectedDay.tasks.map((task) => (
              <li key={task.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 px-4 py-3">
                <div>
                  <Link href={href(task.id)} className="font-extrabold text-slate-900">
                    {task.isImportant ? "★ " : ""}
                    {task.title}
                  </Link>
                  <p className="text-sm text-slate-500">
                    {task.subject} · {task.type === "HOMEWORK" ? "Homework" : "Classwork"}
                  </p>
                </div>
                <span className={task.isCompleted ? "font-bold text-emerald-600" : "font-bold text-orange-600"}>
                  {task.isCompleted ? "Completed" : "Pending"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
