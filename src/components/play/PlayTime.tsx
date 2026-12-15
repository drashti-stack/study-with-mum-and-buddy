"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Task } from "@/lib/types";
import { ErrorBanner, Spinner } from "@/components/ui";
import { LaneDash, PLAY_SECONDS } from "./LaneDash";

type DayState = {
  name: string;
  today: string;
  stats: { pending: number; completed: number };
  yesterdayTasks: Task[];
};

/** Play time unlocks once everything is finished, yesterday's leftovers included. */
export function playUnlocked(day: DayState) {
  const leftover = day.yesterdayTasks.some((task) => !task.completion.isCompleted);
  return day.stats.pending === 0 && day.stats.completed > 0 && !leftover;
}

export function PlayTime() {
  const [day, setDay] = useState<DayState | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<DayState>("/api/dashboard")
      .then(setDay)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not check today’s work"));
  }, []);

  if (error) return <ErrorBanner message={error} />;
  if (!day) return <Spinner label="Warming up the engine" />;

  if (!playUnlocked(day)) {
    return (
      <section className="rounded-[2rem] bg-gradient-to-br from-[#ffe4d4] via-[#fff8ee] to-[#ffe9a0] px-6 py-10 text-center dark:from-[#4a2f24] dark:via-[#243044] dark:to-[#3d3420]">
        <p className="text-6xl" aria-hidden>
          🔒
        </p>
        <h1 className="mt-3 text-3xl font-extrabold text-[#3c4454] dark:text-[#f4efe6]">The game is locked</h1>
        <p className="mt-2 text-lg font-bold text-[#b86a45] dark:text-[#ffb48a]">
          Finish all your tasks first, {day.name}, then Buddy&apos;s car is ready for you.
        </p>
        <Link href="/child" className="mt-5 inline-block rounded-full bg-[#d7ebff] px-6 py-3 font-extrabold text-[#2f6fa8] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]">
          Back to today
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <div className="text-center">
        <h1 className="text-3xl font-extrabold">🎮 Play time</h1>
        <p className="font-bold text-[#5c6574] dark:text-[#d5deea]">
          You earned {PLAY_SECONDS / 60} minutes today, {day.name}!
        </p>
      </div>
      <LaneDash date={day.today} name={day.name} />
      <p className="text-center">
        <Link href="/child" className="font-extrabold text-[#2f6fa8] underline dark:text-[#9ec9f5]">
          Back to today
        </Link>
      </p>
    </div>
  );
}
