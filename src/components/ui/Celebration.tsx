"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Starry } from "./Characters";

type Burst = { id: number; message: string };

const listeners = new Set<(burst: Burst) => void>();
let nextBurst = 1;

const COLORS = ["#f6c94a", "#7eb6ea", "#f3a0b8", "#7fd6b4", "#ffb48a", "#b9a4f0"];
// Fixed positions so every burst looks lively without random numbers during render.
const PIECES = Array.from({ length: 40 }, (_, index) => {
  const wave = Math.sin(index * 12.9898) * 43758.5453;
  const spread = wave - Math.floor(wave);
  return {
    left: `${(index * 97) % 100}%`,
    delay: `${(spread * 0.5).toFixed(2)}s`,
    duration: `${(1.6 + spread * 1.2).toFixed(2)}s`,
    drift: `${Math.round((spread - 0.5) * 160)}px`,
    color: COLORS[index % COLORS.length],
    round: index % 3 === 0,
  };
});

function cheer() {
  try {
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((frequency, index) => {
      const start = ctx.currentTime + index * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.32);
    });
    window.setTimeout(() => void ctx.close(), 1000);
  } catch {
    // Sound is a bonus; ignore phones that block it.
  }
}

/** Confetti, a happy jingle and a big message. Call after the child finishes a task. */
export function celebrate(message: string) {
  const burst = { id: nextBurst++, message };
  listeners.forEach((listener) => listener(burst));
  cheer();
}

export function Celebration() {
  const [burst, setBurst] = useState<Burst | null>(null);

  useEffect(() => {
    const listener = (next: Burst) => setBurst(next);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => setBurst(null), 2800);
    return () => window.clearTimeout(timer);
  }, [burst]);

  if (!burst || typeof document === "undefined") return null;

  return createPortal(
    <div key={burst.id} className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" role="status" aria-live="polite">
      {PIECES.map((piece, index) => (
        <span
          key={index}
          className={`confetti-piece absolute top-0 block h-3 w-2 ${piece.round ? "rounded-full" : "rounded-sm"}`}
          style={
            {
              left: piece.left,
              backgroundColor: piece.color,
              animationDelay: piece.delay,
              animationDuration: piece.duration,
              "--drift": piece.drift,
            } as React.CSSProperties
          }
        />
      ))}
      <div className="absolute inset-x-4 top-1/3 flex justify-center">
        <div className="pop-in flex items-center gap-3 rounded-[2rem] bg-white px-6 py-5 text-center shadow-[0_20px_50px_rgba(36,48,68,0.25)] dark:bg-[#243044]">
          <Starry className="h-14 w-14 shrink-0" />
          <p className="text-2xl font-extrabold text-[#3c4454] dark:text-[#f4efe6]">{burst.message}</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
