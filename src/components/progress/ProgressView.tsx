"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/lib/client";
import { formatLongDate } from "@/lib/dates";
import type { ProgressReport } from "@/lib/types";
import { ErrorBanner, PageBanner, ProgressBar, Spinner } from "@/components/ui";

export function ProgressView({ audience }: { audience: "mother" | "child" }) {
  const [report, setReport] = useState<ProgressReport | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<ProgressReport>("/api/progress")
      .then(setReport)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load progress"));
  }, []);

  if (error) return <ErrorBanner message={error} />;
  if (!report) return <Spinner label="Loading progress" />;

  const cards = [
    ["Assigned", report.totals.assigned, "bg-[#d7ebff] text-[#1d4f86] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]"],
    ["Completed", report.totals.completed, "bg-[#d8f3c8] text-[#3d6b24] dark:bg-[#24402f] dark:text-[#9be07a]"],
    ["Pending", report.totals.pending, "bg-[#ffe4d4] text-[#9a4e2d] dark:bg-[#4a2f24] dark:text-[#ffb48a]"],
    ["Today", `${report.today.percent}%`, "bg-[#fff1c2] text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]"],
    ["This week", `${report.week.percent}%`, "bg-[#ece4ff] text-[#6d56b0] dark:bg-[#352c52] dark:text-[#c7b8f5]"],
  ] as const;

  return (
    <div className="space-y-5">
      {audience === "mother" ? (
        <PageBanner title="Progress" body={`Week of ${formatLongDate(report.week.start)} to ${formatLongDate(report.week.end)}`} />
      ) : (
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-[#f4efe6]">My progress</h1>
          <p className="text-slate-500 dark:text-[#b7c0ce]">
            Week of {formatLongDate(report.week.start)} to {formatLongDate(report.week.end)}
          </p>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map(([label, value, tone]) => (
          <div key={label} className={`rounded-3xl p-4 shadow-sm ${audience === "mother" ? tone : "bg-white text-[#3c4454] dark:bg-[#243044] dark:text-[#f4efe6]"}`}>
            <p className={`text-sm font-extrabold ${audience === "mother" ? "opacity-80" : "font-bold text-slate-500 dark:text-[#b7c0ce]"}`}>{label}</p>
            <p className="mt-2 text-3xl font-extrabold">{value}</p>
          </div>
        ))}
      </div>
      <div className="rounded-3xl bg-white p-5 text-[#3c4454] shadow-sm dark:bg-[#243044] dark:text-[#f4efe6]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-extrabold">Today</h2>
          <span className="font-extrabold text-sky-700 dark:text-[#9ec9f5]">{report.today.percent}%</span>
        </div>
        <ProgressBar percent={report.today.percent} />
        <p className="mt-2 text-sm text-slate-500 dark:text-[#b7c0ce]">
          {report.today.completed} of {report.today.assigned} tasks finished today.
        </p>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="h-80 rounded-3xl bg-white p-4 text-[#3c4454] shadow-sm dark:bg-[#243044] dark:text-[#f4efe6]">
          <h2 className="mb-3 font-extrabold">This week</h2>
          <ResponsiveContainer width="100%" height="85%">
            <BarChart data={report.week.days.map((day) => ({ ...day, label: formatLongDate(day.date) }))}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="assigned" fill="#bae6fd" radius={8} />
              <Bar dataKey="completed" fill="#0ea5e9" radius={8} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="h-[28rem] rounded-3xl bg-white p-4 text-[#3c4454] shadow-sm dark:bg-[#243044] dark:text-[#f4efe6]">
          <h2 className="mb-3 font-extrabold">By subject</h2>
          <ResponsiveContainer width="100%" height="88%">
            <BarChart data={report.subjects} layout="vertical" margin={{ left: 4, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey="name" width={108} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="completed" fill="#34d399" radius={8} />
              <Bar dataKey="pending" fill="#fdba74" radius={8} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
