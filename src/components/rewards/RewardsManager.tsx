"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, Flame, Gift, RotateCcw, Star, Trash2 } from "lucide-react";
import { api, ApiClientError } from "@/lib/client";
import { CHILD_NAME } from "@/lib/brand";
import { formatDateTime, formatLongDate, todayISO, weekRange } from "@/lib/dates";
import { DateField } from "@/components/ui/DateField";
import type { RewardGoal, RewardKind, Rewards } from "@/lib/types";
import { MenuSelect } from "@/components/ui/MenuSelect";
import { buttonClass, ErrorBanner, Field, iconButtonClass, inputClass, PageBanner, Spinner } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { notify } from "@/components/ui/Toast";
import { RewardTiles } from "./Rewards";

type Data = { rewards: Rewards; goals: RewardGoal[] };

/** How a "every task until Sunday" treat is going, for Mum. Null for other treats. */
export function weekStatus(goal: RewardGoal, who = CHILD_NAME) {
  if (goal.kind !== "WEEK" || !goal.endDate) return null;
  if (goal.remaining > 0) return `${goal.remaining} of ${goal.target} ${goal.target === 1 ? "task" : "tasks"} left`;
  return `All done so far · ${who} must keep going until ${formatLongDate(goal.endDate)}`;
}

/** Mum's treats: "30 stars = ice cream" (spends the stars) or "7-day streak = park trip". */
export function RewardsManager() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<RewardKind>("STARS");
  const [target, setTarget] = useState("20");
  const [startDate, setStartDate] = useState(() => weekRange(todayISO()).start);
  const [endDate, setEndDate] = useState(() => weekRange(todayISO()).end);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<RewardGoal | null>(null);

  useEffect(() => {
    api<Data>("/api/rewards/goals")
      .then(setData)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load rewards"));
  }, []);

  async function run(work: () => Promise<Data>, message: string) {
    setBusy(true);
    setError("");
    try {
      setData(await work());
      notify(message);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  if (!data && !error) return <Spinner label="Loading rewards" />;

  const open = data?.goals.filter((goal) => !goal.givenAt) ?? [];
  const given = data?.goals.filter((goal) => goal.givenAt) ?? [];

  return (
    <div className="max-w-3xl space-y-5">
      <PageBanner title="Rewards" body={`Set treats ${CHILD_NAME} can work towards. Star treats spend the stars when you give them.`} />
      <ErrorBanner message={error} />
      {data ? <RewardTiles rewards={data.rewards} who={CHILD_NAME} /> : null}
      {data ? (
        <p className="text-sm font-bold text-[#5c6574] dark:text-[#b7c0ce]">
          Earned {data.rewards.earned} ⭐ in total, {data.rewards.spent} spent on treats, {data.rewards.stars} left to spend.
        </p>
      ) : null}

      <form
        className="space-y-4 rounded-3xl bg-white p-5 shadow-sm dark:bg-[#243044]"
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            const next = await api<Data>("/api/rewards/goals", { method: "POST", body: JSON.stringify(kind === "WEEK" ? { title, kind, startDate, endDate } : { title, kind, target: Number(target) }) });
            setTitle("");
            return next;
          }, "Treat added");
        }}
      >
        <h2 className="text-xl font-extrabold text-[#243044] dark:text-[#f4efe6]">Add a treat</h2>
        <Field label="Treat">
          <input className={inputClass} value={title} maxLength={80} required placeholder="Ice cream, park trip, extra cartoon…" onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Earned by">
            <MenuSelect
              label="Earned by"
              value={kind}
              onChange={(value) => setKind(value as RewardKind)}
              options={[
                { value: "STARS", label: "Stars (spent when given)" },
                { value: "STREAK", label: "Days in a row" },
                { value: "WEEK", label: "Every task done, from one day to another" },
              ]}
            />
          </Field>
          {kind === "WEEK" ? null : (
            <Field label={kind === "STARS" ? "Stars needed" : "Days in a row needed"}>
              <input className={inputClass} type="number" min={1} max={1000} required value={target} onChange={(event) => setTarget(event.target.value)} />
            </Field>
          )}
        </div>
        {kind === "STREAK" ? (
          <p className="text-sm font-bold text-[#5c6574] dark:text-[#b7c0ce]">
            Counts from today. A day counts only when {CHILD_NAME} finishes all of that day&apos;s tasks on the day itself. Days with no tasks are skipped.
          </p>
        ) : null}
        {kind === "WEEK" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="From">
                <DateField value={startDate} onChange={(value) => setStartDate(value || weekRange(todayISO()).start)} />
              </Field>
              <Field label="Until (e.g. Sunday)">
                <DateField value={endDate} onChange={(value) => setEndDate(value || weekRange(todayISO()).end)} />
              </Field>
            </div>
            <p className="text-sm font-bold text-[#5c6574] dark:text-[#b7c0ce]">
              Ready to give only when every task from {formatLongDate(startDate)} to {formatLongDate(endDate)} is done, on or after {formatLongDate(endDate)}.
            </p>
          </>
        ) : null}
        <button type="submit" disabled={busy || !title.trim() || (kind === "WEEK" && startDate > endDate)} className={buttonClass}>
          <Gift className="h-5 w-5" /> Add treat
        </button>
      </form>

      <section className="space-y-3">
        <h2 className="text-xl font-extrabold text-[#243044] dark:text-[#f4efe6]">Working towards</h2>
        {open.length === 0 ? <p className="rounded-3xl bg-white p-5 font-bold text-[#7b8494] dark:bg-[#243044] dark:text-[#b7c0ce]">No treats yet. Add one above.</p> : null}
        {open.map((goal) => (
          <article key={goal.id} className={`rounded-3xl p-4 shadow-sm ${goal.unlocked ? "bg-[#d8f3c8] dark:bg-[#24402f]" : "bg-white dark:bg-[#243044]"}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-lg font-extrabold text-[#243044] dark:text-[#f4efe6]">{goal.title}</p>
                <p className="flex items-center gap-1 text-sm font-bold text-[#5c6574] dark:text-[#b7c0ce]">
                  {goal.kind === "STARS" ? (
                    <Star className="h-4 w-4 fill-[#f6c94a] text-[#f6c94a]" />
                  ) : goal.kind === "STREAK" ? (
                    <Flame className="h-4 w-4 text-[#e08a5c]" />
                  ) : (
                    <CalendarCheck className="h-4 w-4 text-[#2f6fa8] dark:text-[#9ec9f5]" />
                  )}
                  {goal.kind === "WEEK" ? `Every task ${formatLongDate(goal.startDate!)} to ${formatLongDate(goal.endDate!)}` : `${goal.target} ${goal.kind === "STARS" ? "stars" : "days in a row"}`} ·{" "}
                  {goal.unlocked ? "Ready to give! 🎉" : weekStatus(goal) ?? `${goal.remaining} more to go`}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy || !goal.unlocked}
                  onClick={() => void run(() => api<Data>(`/api/rewards/goals/${goal.id}`, { method: "PATCH", body: JSON.stringify({ action: "give" }) }), `Given: ${goal.title}`)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#2f8a6f] px-4 py-3 font-extrabold text-white disabled:opacity-40"
                >
                  <Gift className="h-5 w-5" /> Give
                </button>
                <button type="button" className={iconButtonClass} aria-label={`Remove ${goal.title}`} title="Remove" onClick={() => setRemoving(goal)}>
                  <Trash2 className="h-5 w-5" />
                </button>
              </div>
            </div>
            {!goal.unlocked ? (
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-[#3a465c]">
                <div className="h-full rounded-full bg-[#f6c94a]" style={{ width: `${goal.target ? Math.round(((goal.target - goal.remaining) / goal.target) * 100) : 0}%` }} />
              </div>
            ) : null}
          </article>
        ))}
      </section>

      {given.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold text-[#243044] dark:text-[#f4efe6]">Already given</h2>
          {given.map((goal) => (
            <article key={goal.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white p-4 shadow-sm dark:bg-[#243044]">
              <div>
                <p className="font-extrabold text-[#243044] dark:text-[#f4efe6]">🎁 {goal.title}</p>
                <p className="text-sm font-bold text-[#5c6574] dark:text-[#b7c0ce]">Given {formatDateTime(goal.givenAt!)}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(() => api<Data>(`/api/rewards/goals/${goal.id}`, { method: "PATCH", body: JSON.stringify({ action: "again" }) }), "Treat offered again")}
                className="inline-flex items-center gap-2 rounded-full bg-[#fff1c2] px-4 py-2 font-extrabold text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]"
              >
                <RotateCcw className="h-4 w-4" /> Offer again
              </button>
            </article>
          ))}
        </section>
      ) : null}

      <ConfirmDialog
        open={removing != null}
        title="Remove this treat?"
        body={removing ? `“${removing.title}” will be removed from ${CHILD_NAME}'s list.` : ""}
        confirmLabel="Remove"
        busy={busy}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          const goal = removing;
          setRemoving(null);
          if (goal) void run(() => api<Data>(`/api/rewards/goals/${goal.id}`, { method: "DELETE" }), "Treat removed");
        }}
      />
    </div>
  );
}
