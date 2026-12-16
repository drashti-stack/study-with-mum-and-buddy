"use client";

import { useEffect, useState } from "react";
import { Pause, Timer } from "lucide-react";

function clock(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * Shown while a task is in progress: a countdown if Mum set a time, otherwise how long it has been.
 * Paused time is left out, and the clock stands still during a pause.
 */
export function TaskTimer({
  startedAt,
  minutes,
  pausedAt,
  pausedSeconds,
}: {
  startedAt: string;
  minutes: number | null;
  pausedAt: string | null;
  pausedSeconds: number;
}) {
  const [now, setNow] = useState(() => Date.now());
  const paused = pausedAt != null;

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [paused]);

  const until = paused ? new Date(pausedAt).getTime() : now;
  const elapsed = (until - new Date(startedAt).getTime()) / 1000 - pausedSeconds;
  const pauseNote = paused ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#fff1c2] px-3 py-1 text-base text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]">
      <Pause className="h-4 w-4" /> Paused
    </span>
  ) : null;

  if (!minutes) {
    return (
      <p className="mt-4 inline-flex flex-wrap items-center gap-2 rounded-full bg-[#d7ebff] px-4 py-2 text-lg font-extrabold text-[#1d4f86] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]">
        <Timer className="h-5 w-5" /> Working for {clock(elapsed)} {pauseNote}
      </p>
    );
  }

  const total = minutes * 60;
  const left = total - elapsed;
  const percent = Math.max(0, Math.min(100, (left / total) * 100));
  const over = left <= 0;

  return (
    <div className={`mt-4 rounded-3xl p-4 ${over ? "bg-[#ffe4d4] dark:bg-[#4a2f24]" : "bg-[#d7ebff] dark:bg-[#1f3a5c]"}`}>
      <p className={`flex flex-wrap items-center gap-2 text-xl font-extrabold ${over ? "text-[#9a4e2d] dark:text-[#ffb48a]" : "text-[#1d4f86] dark:text-[#9ec9f5]"}`}>
        <Timer className="h-6 w-6" />
        {over ? "Time's up! Finish when you're ready." : `${clock(left)} left`}
        {pauseNote}
      </p>
      <div className="mt-3 h-4 overflow-hidden rounded-full bg-white/70 dark:bg-[#1e2940]/70">
        <div
          className={`h-full rounded-full transition-[width] duration-1000 ${over ? "bg-[#e08a5c]" : percent < 25 ? "bg-[#f6c94a]" : "bg-[#2f6fa8]"}`}
          style={{ width: `${over ? 100 : percent}%` }}
        />
      </div>
    </div>
  );
}

/** "Took 23 min" for Mum, once a started task is finished. Paused time is left out. */
export function timeTaken(startedAt: string | null, completedAt: string | null, pausedSeconds = 0) {
  if (!startedAt || !completedAt) return null;
  const minutes = Math.round((new Date(completedAt).getTime() - new Date(startedAt).getTime() - pausedSeconds * 1000) / 60000);
  if (minutes < 0) return null;
  if (minutes < 1) return "under a minute";
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
