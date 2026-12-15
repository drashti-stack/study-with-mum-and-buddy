"use client";

import { useEffect } from "react";
import { Buddy, BUDDY_LOOKS } from "@/components/ui/Characters";
import { celebrate } from "@/components/ui/Celebration";
import { ProgressBar } from "@/components/ui";

const SEEN_KEY = "buddy-looks-seen";

/** Buddy dresses up as stars are earned: what he has, and what comes next. */
export function BuddyGrows({ earned, name }: { earned: number; name: string }) {
  const unlocked = BUDDY_LOOKS.filter((look) => earned >= look.stars);
  const next = BUDDY_LOOKS.find((look) => earned < look.stars);
  const from = unlocked.at(-1)?.stars ?? 0;

  // Cheer once on this phone for each new thing Buddy gets.
  useEffect(() => {
    const got = BUDDY_LOOKS.filter((look) => earned >= look.stars);
    const seen = Number(localStorage.getItem(SEEN_KEY)) || 0;
    if (got.length > seen) {
      const newest = got[got.length - 1];
      celebrate(`${newest.emoji} Buddy got ${newest.name}!`);
    }
    if (got.length !== seen) localStorage.setItem(SEEN_KEY, String(got.length));
  }, [earned]);

  return (
    <section className="flex items-center gap-4 rounded-[2rem] bg-[#ece4ff] p-4 text-[#3c4454] shadow-sm dark:bg-[#352c52] dark:text-[#f4efe6]">
      <Buddy stars={earned} className="h-28 w-24 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm font-extrabold uppercase tracking-wide text-[#5b3f9a] dark:text-[#c7b8f5]">Buddy grows with your stars</p>
        <div className="flex flex-wrap gap-1.5">
          {BUDDY_LOOKS.map((look) => {
            const got = earned >= look.stars;
            return (
              <span
                key={look.key}
                title={got ? `Buddy has ${look.name}` : `${look.stars} stars`}
                className={`whitespace-nowrap rounded-full px-2.5 py-1 text-sm font-extrabold ${
                  got ? "bg-white dark:bg-[#4a3d70]" : "bg-white/50 text-[#7b8494] dark:bg-[#2c3850] dark:text-[#9aa6b8]"
                }`}
              >
                {got ? look.emoji : "🔒"} {look.stars}
              </span>
            );
          })}
        </div>
        {next ? (
          <>
            <ProgressBar percent={((earned - from) / (next.stars - from)) * 100} tone="bg-[#8b5cf6]" />
            <p className="font-bold">
              {next.stars - earned} more {next.stars - earned === 1 ? "star" : "stars"} and Buddy gets {next.name} {next.emoji}
            </p>
          </>
        ) : (
          <p className="font-bold">Buddy has everything! You&apos;re a superstar, {name}!</p>
        )}
      </div>
    </section>
  );
}
