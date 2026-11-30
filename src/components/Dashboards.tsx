"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { formatLongDate, todayISO } from "@/lib/dates";
import type { DashboardData, Task } from "@/lib/types";
import { Buddy, Starry } from "./Characters";
import { TaskCard } from "./TaskCard";
import { ErrorBanner, ProgressBar, Spinner } from "./ui";

type ChildHome = {
  name: string;
  today: string;
  childCanReopenTasks: boolean;
  stats: {
    completed: number;
    pending: number;
    important: number;
    today: { assigned: number; completed: number; percent: number };
  };
  todayTasks: Task[];
  importantTasks: Task[];
};

export function MotherDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<DashboardData>("/api/dashboard")
      .then(setData)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load the dashboard"));
  }, []);

  if (error) return <ErrorBanner message={error} />;
  if (!data) return <Spinner label="Loading dashboard" />;

  const cards = [
    ["All tasks", data.stats.total, "/mother/tasks"],
    ["Today's homework", data.stats.todayHomework, "/mother/tasks"],
    ["Today's classwork", data.stats.todayClasswork, "/mother/tasks"],
    ["Completed", data.stats.completed, "/mother/tasks"],
    ["Pending", data.stats.pending, "/mother/tasks"],
    ["Exam tasks", data.stats.important, "/mother/exams"],
  ] as const;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900">Dashboard</h1>
        <p className="text-slate-500">Today is {formatLongDate(todayISO())}.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(([label, value, href]) => (
          <Link key={label} href={href} className="rounded-3xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold text-slate-500">{label}</p>
            <p className="mt-2 text-4xl font-extrabold text-slate-900">{value}</p>
          </Link>
        ))}
      </div>
      <section className="rounded-3xl bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-extrabold">Daily progress</h2>
          <span className="text-2xl font-extrabold text-[#2f6fa8]">{data.stats.today.percent}%</span>
        </div>
        <ProgressBar percent={data.stats.today.percent} tone="bg-[#7eb6ea]" />
        <p className="mt-2 text-sm text-slate-500">
          {data.stats.today.completed} of {data.stats.today.assigned} tasks assigned today are finished.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-extrabold">Today’s tasks</h2>
        {data.todayTasks.length === 0 ? <p className="rounded-3xl bg-white p-6 text-slate-500">Nothing is assigned for today.</p> : null}
        {data.todayTasks.map((task) => (
          <TaskCard key={task.id} task={task} audience="mother" />
        ))}
      </section>
    </div>
  );
}

export function ChildDashboard() {
  const [data, setData] = useState<ChildHome | null>(null);
  const [error, setError] = useState("");

  function apply(next: Task) {
    setData((current) => {
      if (!current) return current;
      const replace = (task: Task) => (task.id === next.id ? next : task);
      const wasDone = current.todayTasks.find((task) => task.id === next.id)?.completion.isCompleted;
      const completedDelta = wasDone === next.completion.isCompleted ? 0 : next.completion.isCompleted ? 1 : -1;
      const todayCompleted = current.stats.today.completed + (current.todayTasks.some((task) => task.id === next.id) ? completedDelta : 0);
      return {
        ...current,
        stats: {
          ...current.stats,
          completed: current.stats.completed + completedDelta,
          pending: current.stats.pending - completedDelta,
          important: current.stats.important - (next.isImportant ? completedDelta : 0),
          today: {
            ...current.stats.today,
            completed: todayCompleted,
            percent: current.stats.today.assigned ? Math.round((todayCompleted / current.stats.today.assigned) * 100) : 0,
          },
        },
        todayTasks: current.todayTasks.map(replace),
        importantTasks: current.importantTasks.map(replace),
      };
    });
  }

  useEffect(() => {
    api<ChildHome>("/api/dashboard")
      .then(setData)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load today’s work"));
  }, []);

  if (error) return <ErrorBanner message={error} />;
  if (!data) return <Spinner label="Getting your work ready" />;
  const stars = data.importantTasks.filter((task) => !task.completion.isCompleted);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#ffe9a0] via-[#fff8ee] to-[#c7e7ff] p-5 shadow-[0_16px_40px_rgba(90,140,190,0.18)] sm:p-6">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="inline-flex rounded-full bg-white/80 px-3 py-1 text-sm font-extrabold text-[#2f6fa8]">Today</p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight text-[#3c4454] sm:text-4xl">Hello, {data.name}!</h1>
            <p className="mt-2 text-base font-bold text-[#5c6574] sm:text-lg">{formatLongDate(data.today)}</p>
          </div>
          <Buddy className="h-24 w-20 shrink-0 sm:h-40 sm:w-32" />
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold">Today’s work</h2>
        {data.todayTasks.length === 0 ? <p className="rounded-[2rem] bg-white p-6 font-bold text-[#7b8494]">Nothing for today. Time to play.</p> : null}
        {data.todayTasks.map((task) => (
          <TaskCard key={task.id} task={task} audience="child" canReopen={data.childCanReopenTasks} onChange={apply} />
        ))}
      </section>
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-2xl font-extrabold">
            <Starry className="h-10 w-10" /> Star work
          </h2>
          <Link href="/child/exams" className="rounded-full bg-[#fff1c2] px-4 py-2 font-extrabold text-[#8a6a12]">
            See all
          </Link>
        </div>
        {stars.length === 0 ? <p className="rounded-[2rem] bg-white p-6 font-bold text-[#7b8494]">No star work right now.</p> : null}
        {stars.map((task) => (
          <Link key={task.id} href={`/child/tasks/${task.id}`} className="block rounded-[2rem] bg-[#fff8ee] px-5 py-4 shadow-sm">
            <p className="text-sm font-extrabold text-[#b86a45]">★ {task.subject.name}</p>
            <p className="text-xl font-extrabold">{task.title}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
