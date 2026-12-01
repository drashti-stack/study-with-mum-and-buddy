"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { formatLongDate, todayISO } from "@/lib/dates";
import type { DashboardData, Task } from "@/lib/types";
import { Buddy, Starry } from "@/components/ui/Characters";
import { TaskCard } from "@/components/tasks/TaskCard";
import { ErrorBanner, ProgressBar, Spinner } from "@/components/ui";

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
  yesterday: string;
  yesterdayTasks: Task[];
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
    ["All tasks", data.stats.total, "/mother/tasks", "bg-[#d7ebff] text-[#1d4f86]"],
    ["Today's homework", data.stats.todayHomework, "/mother/tasks", "bg-[#ffe4d4] text-[#9a4e2d]"],
    ["Today's classwork", data.stats.todayClasswork, "/mother/tasks", "bg-[#d5f5ea] text-[#1a6b58]"],
    ["Completed", data.stats.completed, "/mother/tasks", "bg-[#d8f3c8] text-[#3d6b24]"],
    ["Pending", data.stats.pending, "/mother/tasks", "bg-[#ffd6e0] text-[#9a3458]"],
    ["Exam tasks", data.stats.important, "/mother/exams", "bg-[#fff1c2] text-[#8a6a12]"],
  ] as const;

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-[2rem] bg-gradient-to-r from-[#d7ebff] via-[#fff8ee] to-[#ffe9a0] px-6 py-5 shadow-[0_16px_40px_rgba(90,140,190,0.14)]">
        <p className="text-sm font-extrabold text-[#2f6fa8]">Today</p>
        <h1 className="mt-1 text-3xl font-extrabold text-[#243044]">{formatLongDate(todayISO())}</h1>
      </section>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {cards.map(([label, value, href, tone]) => (
          <Link key={label} href={href} className={`rounded-3xl p-5 shadow-sm ${tone}`}>
            <p className="text-sm font-extrabold opacity-80">{label}</p>
            <p className="mt-2 text-4xl font-extrabold">{value}</p>
          </Link>
        ))}
      </div>
      <section className="rounded-3xl bg-gradient-to-r from-[#e7f3ff] to-[#fff8ee] p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-[#243044]">Daily progress</h2>
          <span className="rounded-full bg-[#243044] px-3 py-1 text-lg font-extrabold text-white">{data.stats.today.percent}%</span>
        </div>
        <ProgressBar percent={data.stats.today.percent} tone="bg-[#2f6fa8]" />
        <p className="mt-2 text-sm font-bold text-[#5c6574]">
          {data.stats.today.completed} of {data.stats.today.assigned} tasks assigned today are finished.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-extrabold text-[#243044]">Today’s tasks</h2>
        {data.todayTasks.length === 0 ? <p className="rounded-3xl bg-[#fff8ee] p-6 font-bold text-[#7b8494]">Nothing is assigned for today.</p> : null}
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
      const previous = [...current.todayTasks, ...current.yesterdayTasks].find((task) => task.id === next.id);
      const wasDone = previous?.completion.isCompleted ?? false;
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
        yesterdayTasks: current.yesterdayTasks.map(replace),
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
  const leftover = data.yesterdayTasks.filter((task) => !task.completion.isCompleted);
  const todayFinished = data.todayTasks.every((task) => task.completion.isCompleted);
  const yesterdayWaiting = todayFinished && leftover.length > 0;
  const allDone = data.stats.pending === 0 && data.stats.completed > 0;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#ffe9a0] via-[#fff8ee] to-[#c7e7ff] p-5 shadow-[0_16px_40px_rgba(90,140,190,0.18)] sm:p-6">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold leading-tight text-[#3c4454] sm:text-4xl dark:text-[#243044]">Hello, {data.name}!</h1>
            <p className="mt-2 text-base font-bold text-[#5c6574] sm:text-lg dark:text-[#3c4454]">{formatLongDate(data.today)}</p>
          </div>
          <Buddy className="h-24 w-20 shrink-0 sm:h-40 sm:w-32" />
        </div>
      </section>
      {allDone ? (
        <section className="mt-8 rounded-[2rem] bg-gradient-to-br from-[#d8f3c8] via-[#fff8ee] to-[#ffe9a0] px-6 pb-8 pt-12 text-center shadow-[0_16px_40px_rgba(90,140,190,0.12)]">
          <Starry className="mx-auto h-16 w-16" />
          <h2 className="mt-3 text-3xl font-extrabold leading-tight text-[#3c4454] sm:text-4xl">Wow... You completed all your tasks!</h2>
          <p className="mt-3 text-xl font-extrabold text-[#3d6b24]">It&apos;s your play time, {data.name}!</p>
        </section>
      ) : null}
      {yesterdayWaiting ? (
        <section className="mt-8 rounded-[2rem] bg-gradient-to-br from-[#ffe4d4] via-[#fff8ee] to-[#ffe9a0] px-6 pb-8 pt-12 text-center shadow-[0_16px_40px_rgba(184,106,69,0.12)]">
          <h2 className="text-3xl font-extrabold leading-tight text-[#3c4454] sm:text-4xl">
            Your yesterday&apos;s {leftover.length === 1 ? "task is" : "tasks are"} incomplete.
          </h2>
          <p className="mt-3 text-xl font-extrabold text-[#b86a45]">
            Please finish {leftover.length === 1 ? "that" : "those"} first, {data.name}, then you can play.
          </p>
        </section>
      ) : null}
      {leftover.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-2xl font-extrabold">Yesterday</h2>
          <p className="font-bold text-[#b86a45]">{formatLongDate(data.yesterday)} still needs finishing.</p>
          {leftover.map((task) => (
            <TaskCard key={task.id} task={task} audience="child" canReopen={data.childCanReopenTasks} onChange={apply} />
          ))}
        </section>
      ) : null}
      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold">Today’s work</h2>
        {data.todayTasks.length === 0 && !allDone && !yesterdayWaiting ? <p className="rounded-[2rem] bg-white p-6 font-bold text-[#7b8494] dark:bg-[#243044] dark:text-[#d5deea]">Nothing for today. Time to play.</p> : null}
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
        {stars.length === 0 ? <p className="rounded-[2rem] bg-white p-6 font-bold text-[#7b8494] dark:bg-[#243044] dark:text-[#d5deea]">No star work right now.</p> : null}
        {stars.map((task) => (
          <TaskCard key={task.id} task={task} audience="child" canReopen={data.childCanReopenTasks} onChange={apply} />
        ))}
      </section>
    </div>
  );
}
