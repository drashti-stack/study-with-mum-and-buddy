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
    <section className="flex items-center gap-3 rounded-3xl bg-[#ece4ff] px-3 py-2 text-[#3c4454] shadow-sm dark:bg-[#352c52] dark:text-[#f4efe6]">
      <Buddy stars={earned} className="h-12 w-10 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1 text-base leading-none" aria-label={`Buddy has ${unlocked.length} of ${BUDDY_LOOKS.length} things`}>
          {BUDDY_LOOKS.map((look) => (
            <span key={look.key} title={`${look.stars} stars: ${look.name}`} className={earned >= look.stars ? "" : "opacity-30 grayscale"}>
              {look.emoji}
            </span>
          ))}
        </div>
        {next ? (
          <>
            <p className="mt-1 truncate text-sm font-bold">
              {next.stars - earned} more ⭐ for {next.name} {next.emoji}
            </p>
            <div className="mt-1">
              <ProgressBar percent={((earned - from) / (next.stars - from)) * 100} tone="bg-[#8b5cf6]" />
            </div>
          </>
        ) : (
          <p className="mt-1 text-sm font-bold">Buddy has everything, {name}! 🌟</p>
        )}
      </div>
    </section>
  );
}
