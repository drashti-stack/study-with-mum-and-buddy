"use client";

import { Flame, Gift, Star } from "lucide-react";
import { formatLongDate, todayISO } from "@/lib/dates";
import type { RewardDay, RewardGoal, Rewards } from "@/lib/types";

/** Two big tiles: total stars and the streak of fully finished days. */
export function RewardTiles({ rewards, who = "You" }: { rewards: Rewards; who?: string }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-3xl bg-[#fff1c2] p-4 text-center text-[#8a6a12] shadow-sm dark:bg-[#3d3420] dark:text-[#f6d77a]">
        <p className="flex items-center justify-center gap-2 text-4xl font-extrabold">
          <Star className="h-9 w-9 fill-[#f6c94a] text-[#f6c94a]" />
          {rewards.stars}
        </p>
        <p className="mt-1 text-sm font-extrabold">stars</p>
      </div>
      <div className="rounded-3xl bg-[#ffe4d4] p-4 text-center text-[#9a4e2d] shadow-sm dark:bg-[#4a2f24] dark:text-[#ffb48a]">
        <p className="flex items-center justify-center gap-2 text-4xl font-extrabold">
          <Flame className="h-9 w-9 fill-[#ffb48a] text-[#e08a5c]" />
          {rewards.streak}
        </p>
        <p className="mt-1 text-sm font-extrabold">
          {rewards.streak === 1 ? "day in a row" : "days in a row"}
          {rewards.streak >= 3 ? "!" : ""}
        </p>
        {rewards.streak === 0 ? <p className="mt-1 text-xs font-bold opacity-80">{who === "You" ? "Finish a whole day to start one" : `${who} can start one today`}</p> : null}
      </div>
    </div>
  );
}

function sticker(day: RewardDay) {
  if (day.assigned === 0) return { icon: "·", tone: "bg-[#f3efe8] text-[#b7c0ce] dark:bg-[#2c3850]", label: "no work" };
  if (day.completed === day.assigned) return { icon: "⭐", tone: "bg-[#fff1c2] dark:bg-[#3d3420]", label: "all done" };
  if (day.completed > 0) return { icon: "🙂", tone: "bg-[#d7ebff] dark:bg-[#1f3a5c]", label: `${day.completed} of ${day.assigned} done` };
  return { icon: "○", tone: "bg-[#ffe4d4] text-[#b86a45] dark:bg-[#4a2f24] dark:text-[#ffb48a]", label: "not done yet" };
}

/** A sticker chart for the last week: a star for every day with all work finished. */
/** One sticker per day: `label` names the days shown (default "this week"). */
export function StickerChart({ week, label = "this week" }: { week: RewardDay[]; label?: string }) {
  const today = todayISO();
  const full = week.filter((day) => day.assigned > 0 && day.completed === day.assigned).length;
  return (
    <section className="rounded-[2rem] bg-white p-4 text-[#3c4454] shadow-sm dark:bg-[#243044] dark:text-[#f4efe6]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold">Sticker chart</h2>
        <p className="text-sm font-extrabold text-[#8a6a12] dark:text-[#f6c94a]">
          {full} ⭐ {label}
        </p>
      </div>
      <ol className="grid gap-1 sm:gap-2" style={{ gridTemplateColumns: `repeat(${week.length}, minmax(0, 1fr))` }}>
        {week.map((day) => {
          const item = sticker(day);
          const weekday = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "narrow" }).format(new Date(`${day.date}T12:00:00.000Z`));
          return (
            <li key={day.date} className="flex flex-col items-center gap-1" aria-label={`${day.date}: ${item.label}`}>
              <span
                className={`flex aspect-square w-full max-w-12 items-center justify-center rounded-2xl text-xl sm:text-2xl ${item.tone} ${
                  day.date === today ? "ring-2 ring-[#2f6fa8] ring-offset-2 dark:ring-offset-[#243044]" : ""
                }`}
              >
                {item.icon}
              </span>
              <span className="text-xs font-extrabold text-[#5c6574] dark:text-[#b7c0ce]">{day.date === today ? "Now" : weekday}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** The child's treats from Mum: ready ones first, then the closest one still to earn. */
export function GoalsCard({ goals, forMum = false }: { goals: RewardGoal[]; forMum?: boolean }) {
  const open = goals.filter((goal) => !goal.givenAt);
  if (open.length === 0) return null;
  const ready = open.filter((goal) => goal.unlocked);
  const next = open.filter((goal) => !goal.unlocked).sort((a, b) => a.remaining - b.remaining)[0];
  return (
    <section className="space-y-3 rounded-[2rem] bg-white p-5 text-[#3c4454] shadow-sm dark:bg-[#243044] dark:text-[#f4efe6]">
      <h2 className="flex items-center gap-2 text-xl font-extrabold">
        <Gift className="h-6 w-6 text-[#e08a5c]" /> {forMum ? "Treats" : "My treats"}
      </h2>
      {ready.map((goal) => (
        <p key={goal.id} className="rounded-3xl bg-[#d8f3c8] px-4 py-3 text-lg font-extrabold text-[#3d6b24] dark:bg-[#24402f] dark:text-[#9be07a]">
          🎉 {forMum ? `Ready to give: ${goal.title}` : `You earned: ${goal.title}! Ask Mum.`}
        </p>
      ))}
      {next ? (
        <div>
          <p className="font-extrabold">
            Next: {next.title}{" "}
            <span className="text-[#5c6574] dark:text-[#b7c0ce]">
              ·{" "}
              {next.kind === "WEEK"
                ? next.remaining > 0
                  ? `finish every task until ${formatLongDate(next.endDate!)} (${next.remaining} left)`
                  : `all done so far, keep going until ${formatLongDate(next.endDate!)}`
                : `${next.remaining} more ${next.kind === "STARS" ? "⭐" : next.remaining === 1 ? "day in a row" : "days in a row"}`}
            </span>
          </p>
          <div className="mt-2 h-4 overflow-hidden rounded-full bg-[#f3efe8] dark:bg-[#3a465c]">
            <div className="h-full rounded-full bg-[#f6c94a]" style={{ width: `${next.target ? Math.round(((next.target - next.remaining) / next.target) * 100) : 0}%` }} />
          </div>
        </div>
      ) : null}
    </section>
  );
}
