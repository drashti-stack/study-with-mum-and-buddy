import type { ReactNode } from "react";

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

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-10 text-slate-500" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-sky-500" />
      {label}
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

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <p className="text-lg font-extrabold text-slate-800">{title}</p>
      <p className="mt-2 text-slate-500">{body}</p>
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
    <label className="block space-y-1.5">
      <span className="text-sm font-bold text-slate-700">{label}</span>
      {children}
      {error ? <span className="block text-sm font-semibold text-rose-600">{error}</span> : null}
    </label>
  );
}

export const inputClass =
  "w-full max-w-full rounded-2xl border border-[#eadfce] bg-white px-4 py-3 text-base text-[#3c4454] outline-none ring-[#d7ebff] focus:border-[#8ebff0] focus:ring-4";

export const selectClass =
  "w-full max-w-full appearance-none rounded-2xl border border-[#d7cbb8] bg-[#fffdf8] bg-[length:1.15rem] bg-[position:right_1rem_center] bg-no-repeat px-4 py-3 pr-12 text-base font-bold text-[#243044] shadow-sm outline-none ring-[#e7e1d8] focus:border-[#243044] focus:ring-4 bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20viewBox=%270%200%2020%2020%27%20fill=%27none%27%20stroke=%27%23243044%27%20stroke-width=%272%27%20stroke-linecap=%27round%27%20stroke-linejoin=%27round%27%3E%3Cpath%20d=%27M5%207.5%2010%2012.5%2015%207.5%27/%3E%3C/svg%3E')]";

export const buttonClass =
  "inline-flex items-center justify-center rounded-full bg-[#243044] px-5 py-3 font-extrabold text-white shadow-sm transition hover:bg-[#1a2433] disabled:opacity-60";
