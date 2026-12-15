"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { currentMonth, formatLongDate, todayISO } from "@/lib/dates";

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

export function DateField({
  value,
  onChange,
  required = false,
  allowClear = false,
}: {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  allowClear?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => (value ? value.slice(0, 7) : currentMonth()));
  const rootRef = useRef<HTMLDivElement>(null);
  const today = todayISO();
  const cells = useMemo(() => cellsFor(month), [month]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function choose(date: string) {
    onChange(date);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (!open) setMonth(value ? value.slice(0, 7) : currentMonth());
          setOpen(!open);
        }}
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#eadfce] bg-white px-4 py-3 text-left text-base font-extrabold text-[#243044] shadow-sm outline-none ring-[#d7ebff] transition hover:border-[#c9bba6] focus:border-[#8ebff0] focus:ring-4 dark:border-[#3a465c] dark:bg-[#1e2940] dark:text-[#f4efe6]"
      >
        <span className={value ? "" : "font-semibold text-[#8b93a1] dark:text-[#9aa6b8]"}>{value ? formatLongDate(value) : "DD-MM-YYYY"}</span>
        <CalendarDays className="h-5 w-5 shrink-0 text-[#2f6fa8] dark:text-[#9ec9f5]" />
      </button>
      <input className="sr-only" tabIndex={-1} aria-hidden value={value} required={required} onChange={() => undefined} />
      {open ? (
        <div className="absolute left-0 z-30 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-[1.5rem] border border-[#eadfce] bg-white shadow-[0_18px_40px_rgba(36,48,68,0.16)] dark:border-[#3a465c] dark:bg-[#243044] dark:text-[#f4efe6]">
          <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#d7ebff] via-[#fff8ee] to-[#ffe9a0] px-3 py-3 dark:from-[#243044] dark:via-[#2c3850] dark:to-[#33405a]">
            <button type="button" className="rounded-full bg-white/90 p-1.5 text-[#2f6fa8] dark:bg-[#243044]/90 dark:text-[#9ec9f5]" onClick={() => setMonth((current) => shift(current, -1))} aria-label="Previous month">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <p className="text-base font-extrabold text-[#243044] dark:text-[#f4efe6]">{monthTitle(month)}</p>
            <button type="button" className="rounded-full bg-white/90 p-1.5 text-[#2f6fa8] dark:bg-[#243044]/90 dark:text-[#9ec9f5]" onClick={() => setMonth((current) => shift(current, 1))} aria-label="Next month">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 px-3 pb-3 pt-3">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, index) => (
              <p key={label} className={`rounded-full py-1 text-center text-[10px] font-extrabold ${index >= 5 ? "bg-[#ffe4d4] text-[#b86a45] dark:bg-[#4a2f24]" : "bg-[#e7f3ff] text-[#2f6fa8] dark:bg-[#1f3a5c]"}`}>
                {label.slice(0, 1)}
              </p>
            ))}
            {cells.map((date, index) => {
              const weekend = index % 7 >= 5;
              const selected = date === value;
              const isToday = date === today;
              return (
                <button
                  key={`${date ?? "empty"}-${index}`}
                  type="button"
                  disabled={!date}
                  onClick={() => date && choose(date)}
                  className={`flex h-9 items-center justify-center rounded-xl text-sm font-extrabold transition ${
                    !date
                      ? "bg-transparent"
                      : selected
                        ? "bg-[#2f6fa8] text-white shadow-sm"
                        : isToday
                          ? "bg-[#243044] text-white dark:bg-[#2f6fa8]"
                          : weekend
                            ? "bg-[#fff8ee] text-[#b86a45] hover:bg-[#ffe4d4] dark:bg-[#1e2940]"
                            : "text-[#3c4454] hover:bg-[#e7f3ff] dark:text-[#f4efe6] dark:hover:bg-[#1e2940]"
                  }`}
                >
                  {date ? Number(date.slice(-2)) : ""}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-[#f3efe8] px-3 py-2.5 dark:border-[#3a465c]">
            <button type="button" className="rounded-full bg-[#fff1c2] px-3 py-1.5 text-sm font-extrabold text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]" onClick={() => choose(today)}>
              Today
            </button>
            {allowClear ? (
              <button
                type="button"
                className="rounded-full px-3 py-1.5 text-sm font-extrabold text-[#8b93a1] dark:text-[#9aa6b8]"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
