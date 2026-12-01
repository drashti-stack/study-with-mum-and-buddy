"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Buddy } from "./Characters";

export function subjectTone(name: string) {
  const tones: Record<string, string> = {
    "Hindi Literature": "bg-[#ece4ff] text-[#6d56b0]",
    "Hindi Grammar": "bg-[#f8d7e8] text-[#9d3d6b]",
    "English Literature": "bg-[#fff1c2] text-[#8a6a12]",
    "English Grammar": "bg-[#ffe8c2] text-[#8a5a12]",
    EVS: "bg-[#d5f5ea] text-[#1f7a68]",
    Maths: "bg-[#d7ebff] text-[#2f6fa8]",
    Gujarati: "bg-[#ffe4d4] text-[#b86a45]",
  };
  return tones[name] ?? "bg-[#f3efe8] text-[#6b7280]";
}

export function Badge({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${className}`}>
      {children}
    </span>
  );
}

export function BusyLabel({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center justify-center gap-2">
      <span className="inline-flex items-end gap-1" aria-hidden>
        <span className="loader-dot h-2 w-2 rounded-full bg-white" />
        <span className="loader-dot h-2 w-2 rounded-full bg-[#ffe9a0] [animation-delay:0.15s]" />
        <span className="loader-dot h-2 w-2 rounded-full bg-[#ffd0e4] [animation-delay:0.3s]" />
      </span>
      {label}
    </span>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex min-h-56 items-center justify-center py-6" role="status" aria-live="polite">
      <div className="flex w-full max-w-sm flex-col items-center rounded-[2rem] bg-gradient-to-br from-[#d7ebff] via-[#fff8ee] to-[#ffe9a0] px-8 py-8 text-center shadow-[0_16px_40px_rgba(90,140,190,0.18)]">
        <Buddy className="buddy-float h-24 w-20" />
        <span className="mt-2 inline-flex items-end gap-2" aria-hidden>
          <span className="loader-dot h-3 w-3 rounded-full bg-[#7eb6ea]" />
          <span className="loader-dot h-3 w-3 rounded-full bg-[#ffe08a] [animation-delay:0.15s]" />
          <span className="loader-dot h-3 w-3 rounded-full bg-[#f3a0b8] [animation-delay:0.3s]" />
        </span>
        <p className="mt-4 text-lg font-extrabold text-[#243044]">{label}</p>
      </div>
    </div>
  );
}

export function NavigationLoader({ active }: { active: boolean }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!active) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setVisible(true), 160);
    return () => window.clearTimeout(timer);
  }, [active]);

  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#fff6ea]/80 p-6 backdrop-blur-[2px]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 overflow-hidden bg-[#ffe9a0]">
        <div className="loader-bar h-full w-1/3 rounded-full bg-[#2f6fa8]" />
      </div>
      <Spinner label="One moment" />
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700" role="alert">
      {message}
    </p>
  );
}

export function PageBanner({
  kicker,
  title,
  body,
  children,
}: {
  kicker?: string;
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  const showKicker = Boolean(kicker && kicker.trim().toLowerCase() !== title.trim().toLowerCase());
  return (
    <section className="flex flex-wrap items-end justify-between gap-4 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#d7ebff] via-[#fff8ee] to-[#ffe9a0] p-5 shadow-[0_16px_40px_rgba(90,140,190,0.14)] sm:p-6">
      <div className="min-w-0">
        {showKicker ? <p className="mb-3 inline-flex rounded-full bg-white/80 px-3 py-1 text-sm font-extrabold text-[#2f6fa8]">{kicker}</p> : null}
        <h1 className="text-3xl font-extrabold text-[#243044]">{title}</h1>
        {body ? <p className="mt-1 max-w-xl font-bold text-[#5c6574]">{body}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-[#3a465c] dark:bg-[#243044]">
      <p className="text-lg font-extrabold text-slate-800 dark:text-[#f4efe6]">{title}</p>
      <p className="mt-2 text-slate-500 dark:text-[#b7c0ce]">{body}</p>
    </div>
  );
}

export function ProgressBar({ percent, tone = "bg-sky-500" }: { percent: number; tone?: string }) {
  return (
    <div className="h-3 overflow-hidden rounded-full bg-slate-200">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
    </div>
  );
}

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="block space-y-1.5">
      <span className="text-sm font-bold text-slate-700">{label}</span>
      {children}
      {error ? <span className="block text-sm font-semibold text-rose-600">{error}</span> : null}
    </div>
  );
}

export const inputClass =
  "w-full max-w-full rounded-2xl border border-[#eadfce] bg-white px-4 py-3 text-base text-[#3c4454] outline-none ring-[#d7ebff] focus:border-[#8ebff0] focus:ring-4 dark:border-[#3a465c] dark:bg-[#1e2940] dark:text-[#f4efe6]";

export const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#243044] px-5 py-3 font-extrabold text-white shadow-sm transition hover:bg-[#1a2433] disabled:opacity-60";

export const iconButtonClass =
  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#243044] text-white shadow-sm transition hover:bg-[#1a2433] disabled:opacity-60";
