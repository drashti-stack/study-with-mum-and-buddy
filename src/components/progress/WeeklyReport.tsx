"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Printer } from "lucide-react";
import { api } from "@/lib/client";
import { addDays, formatLongDate, todayISO, weekRange } from "@/lib/dates";
import type { WeeklySummary } from "@/lib/types";
import { Badge, ErrorBanner, ProgressBar, Spinner, subjectTone } from "@/components/ui";

function minutes(total: number) {
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

function weekday(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" }).format(new Date(`${iso}T12:00:00.000Z`));
}

/** A printable summary of one week: done and missed work, time per subject, and the photos sent. */
export function WeeklyReport() {
  const [start, setStart] = useState(() => weekRange(todayISO()).start);
  const [report, setReport] = useState<WeeklySummary | null>(null);
  const [error, setError] = useState("");
  const thisWeek = weekRange(todayISO()).start;

  useEffect(() => {
    let cancelled = false;
    api<WeeklySummary>(`/api/summary?start=${start}`)
      .then((data) => {
        if (!cancelled) {
          setReport(data);
          setError("");
        }
      })
      .catch((err: unknown) => !cancelled && setError(err instanceof Error ? err.message : "Could not load the report"));
    return () => {
      cancelled = true;
    };
  }, [start]);

  const shown = report?.start === start ? report : null;

  return (
    <div className="weekly-report max-w-4xl space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[2rem] bg-gradient-to-br from-[#d7ebff] via-[#fff8ee] to-[#ffe9a0] p-5 shadow-sm dark:from-[#243044] dark:via-[#2c3850] dark:to-[#33405a]">
        <div>
          <p className="text-sm font-extrabold text-[#2f6fa8] dark:text-[#9ec9f5]">Weekly report{shown ? ` · ${shown.childName}` : ""}</p>
          <h1 className="text-2xl font-extrabold text-[#243044] sm:text-3xl dark:text-[#f4efe6]">
            {formatLongDate(start)} to {formatLongDate(addDays(start, 6))}
          </h1>
        </div>
        <div className="no-print flex items-center gap-2">
          <button type="button" onClick={() => setStart(addDays(start, -7))} className="rounded-full bg-white p-3 shadow-sm dark:bg-[#243044]" aria-label="Previous week">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" disabled={start >= thisWeek} onClick={() => setStart(addDays(start, 7))} className="rounded-full bg-white p-3 shadow-sm disabled:opacity-40 dark:bg-[#243044]" aria-label="Next week">
            <ChevronRight className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-full bg-[#243044] px-4 py-3 font-extrabold text-white dark:bg-[#2f6fa8]">
            <Printer className="h-5 w-5" /> Print / PDF
          </button>
        </div>
      </section>

      <ErrorBanner message={error} />
      {!shown && !error ? <Spinner label="Loading the week" /> : null}
      {shown ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Finished", `${shown.totals.completed} of ${shown.totals.assigned}`, "bg-[#d8f3c8] text-[#3d6b24] dark:bg-[#24402f] dark:text-[#9be07a]"],
              ["Missed", String(shown.totals.missed), "bg-[#ffd6e0] text-[#9a3458] dark:bg-[#4a2433] dark:text-[#f3a0b8]"],
              ["Time spent", minutes(shown.totals.minutes), "bg-[#d7ebff] text-[#1d4f86] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]"],
              ["Photos checked", `👍 ${shown.totals.approved} · ↩️ ${shown.totals.redo}`, "bg-[#fff1c2] text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]"],
            ].map(([label, value, tone]) => (
              <div key={label} className={`rounded-3xl p-4 ${tone}`}>
                <p className="text-sm font-extrabold opacity-80">{label}</p>
                <p className="mt-1 text-2xl font-extrabold">{value}</p>
              </div>
            ))}
          </div>

          <section className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#243044]">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-[#243044] dark:text-[#f4efe6]">Day by day</h2>
              <span className="font-extrabold text-[#2f6fa8] dark:text-[#9ec9f5]">{shown.totals.percent}%</span>
            </div>
            <ProgressBar percent={shown.totals.percent} tone="bg-[#2f6fa8]" />
            <ol className="mt-4 grid grid-cols-7 gap-2 text-center">
              {shown.days.map((day) => (
                <li key={day.date} className="rounded-2xl bg-[#fff8ee] p-2 dark:bg-[#1e2940]">
                  <p className="text-xs font-extrabold text-[#5c6574] dark:text-[#b7c0ce]">{weekday(day.date)}</p>
                  <p className="text-lg font-extrabold text-[#243044] dark:text-[#f4efe6]">{day.assigned ? `${day.completed}/${day.assigned}` : "–"}</p>
                  <p className="text-lg">{day.assigned === 0 ? "" : day.completed === day.assigned ? "⭐" : day.completed > 0 ? "🙂" : "○"}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#243044]">
            <h2 className="mb-3 text-xl font-extrabold text-[#243044] dark:text-[#f4efe6]">By subject</h2>
            {shown.subjects.length === 0 ? <p className="font-bold text-[#7b8494] dark:text-[#b7c0ce]">No tasks this week.</p> : null}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="text-[#5c6574] dark:text-[#b7c0ce]">
                  <tr>
                    <th className="py-2 pr-3 font-bold">Subject</th>
                    <th className="py-2 pr-3 font-bold">Finished</th>
                    <th className="py-2 font-bold">Average time</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.subjects.map((subject) => (
                    <tr key={subject.name} className="border-t border-slate-100 dark:border-[#3a465c]">
                      <td className="py-2 pr-3">
                        <Badge className={subjectTone(subject.name)}>{subject.name}</Badge>
                      </td>
                      <td className="py-2 pr-3 font-extrabold text-[#243044] dark:text-[#f4efe6]">
                        {subject.completed} of {subject.assigned}
                      </td>
                      <td className="py-2 font-bold text-[#243044] dark:text-[#f4efe6]">{subject.avgMinutes === null ? "—" : minutes(subject.avgMinutes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#243044]">
            <h2 className="mb-3 text-xl font-extrabold text-[#243044] dark:text-[#f4efe6]">Not finished ({shown.missed.length})</h2>
            {shown.missed.length === 0 ? <p className="font-bold text-[#3d6b24] dark:text-[#9be07a]">Everything was finished. 🎉</p> : null}
            <ul className="space-y-2">
              {shown.missed.map((task) => (
                <li key={task.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#fff8ee] px-4 py-3 dark:bg-[#1e2940]">
                  <Link href={`/mother/tasks/${task.id}`} className="font-extrabold text-[#243044] dark:text-[#f4efe6]">
                    {task.title}
                  </Link>
                  <span className="text-sm font-bold text-[#5c6574] dark:text-[#b7c0ce]">
                    {task.subject} · {formatLongDate(task.date)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#243044]">
            <h2 className="mb-3 text-xl font-extrabold text-[#243044] dark:text-[#f4efe6]">Photos of finished work ({shown.photos.length})</h2>
            {shown.photos.length === 0 ? <p className="font-bold text-[#7b8494] dark:text-[#b7c0ce]">No photos this week.</p> : null}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {shown.photos.map((photo) => (
                <Link key={photo.url} href={`/mother/tasks/${photo.taskId}`} className="block overflow-hidden rounded-2xl border border-slate-100 bg-[#fff8ee] dark:bg-[#1e2940] dark:border-[#3a465c]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt={photo.title} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                  <div className="p-2">
                    <p className="truncate text-sm font-extrabold text-[#243044] dark:text-[#f4efe6]">
                      {photo.review === "APPROVED" ? "👍 " : photo.review === "REDO" ? "↩️ " : ""}
                      {photo.title}
                    </p>
                    <p className="text-xs font-bold text-[#5c6574] dark:text-[#b7c0ce]">
                      {photo.subject} · {formatLongDate(photo.date)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
