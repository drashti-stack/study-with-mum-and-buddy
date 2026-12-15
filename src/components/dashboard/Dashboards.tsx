"use client";

import Link from "next/link";
import { BellRing } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiClientError } from "@/lib/client";
import { formatDateTime, formatLongDate, todayISO } from "@/lib/dates";
import type { DashboardData, MumMessage, RewardGoal, Rewards, Task } from "@/lib/types";
import { Buddy, Starry } from "@/components/ui/Characters";
import { TaskCard } from "@/components/tasks/TaskCard";
import { GoalsCard, RewardTiles, StickerChart } from "@/components/rewards/Rewards";
import { PushToggle } from "@/components/ui/PushToggle";
import { ReadAloud } from "@/components/ui/ReadAloud";
import { buttonClass, ErrorBanner, inputClass, ProgressBar, Spinner } from "@/components/ui";
import { notify } from "@/components/ui/Toast";
import { BuddyGrows } from "@/components/rewards/BuddyGrows";
import { DailySurprise } from "@/components/play/DailySurprise";
import { playUnlocked } from "@/components/play/PlayTime";

// Child lists show what still needs doing first: to do, then in progress, then done.
/**
 * Order of one day's tasks: the day's own tasks first, newest created on top; then
 * unfinished tasks moved in from earlier days, the most recent day first.
 */
export function byNewest(tasks: Task[]) {
  return [...tasks].sort((a, b) => {
    if (!a.originalDate !== !b.originalDate) return a.originalDate ? 1 : -1;
    if (a.originalDate && b.originalDate && a.originalDate !== b.originalDate) return b.originalDate.localeCompare(a.originalDate);
    return b.createdAt.localeCompare(a.createdAt);
  });
}

type ChildHome = {
  name: string;
  rewards: Rewards;
  goals: RewardGoal[];
  message: MumMessage;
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

function MessageForChild({ initial, childName }: { initial: MumMessage; childName: string }) {
  const [saved, setSaved] = useState(initial);
  const [text, setText] = useState(initial.message);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(message: string) {
    setBusy(true);
    setError("");
    try {
      const next = await api<MumMessage>("/api/message", { method: "PUT", body: JSON.stringify({ message }) });
      setSaved(next);
      setText(next.message);
      notify(next.message ? `Message sent to ${childName}` : "Message removed");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save the message");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm dark:bg-[#243044]">
      <div>
        <h2 className="text-xl font-extrabold text-[#243044] dark:text-[#f4efe6]">💛 Message for {childName}</h2>
        <p className="text-sm font-bold text-[#5c6574] dark:text-[#b7c0ce]">
          Shown at the top of {childName}&apos;s Today screen, with a button to hear it read aloud.
          {saved.at ? ` Last sent ${formatDateTime(saved.at)}.` : ""}
        </p>
      </div>
      <textarea
        className={`${inputClass} min-h-24`}
        value={text}
        maxLength={300}
        placeholder="Well done yesterday! Maths first today."
        onChange={(event) => setText(event.target.value)}
      />
      <ErrorBanner message={error} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass} disabled={busy || !text.trim() || text.trim() === saved.message} onClick={() => void save(text)}>
          {busy ? "Sending" : "Send"}
        </button>
        {saved.message ? (
          <button type="button" className="rounded-full bg-[#f3efe8] px-5 py-3 font-extrabold text-[#243044] dark:bg-[#2c3850] dark:text-[#f4efe6]" disabled={busy} onClick={() => void save("")}>
            Remove
          </button>
        ) : null}
      </div>
    </section>
  );
}

/** Mum taps once and the homework reminder pops up on the child's phone. */
function RemindNow({ childName }: { childName: string | null }) {
  const [sending, setSending] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState("");
  const who = childName || "your child";

  async function remind() {
    setSending(true);
    setError("");
    try {
      await api<{ delivered: number }>("/api/remind", { method: "POST", body: "{}" });
      notify(`Reminder sent to ${who}'s phone.`);
      // A short pause so one tap can't turn into a flood of notifications.
      setWaiting(true);
      window.setTimeout(() => setWaiting(false), 30_000);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not send the reminder");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white p-4 shadow-sm dark:bg-[#243044]">
      <div className="min-w-0 flex-1">
        <p className="font-extrabold text-[#243044] dark:text-[#f4efe6]">📣 Homework time?</p>
        <p className="text-sm text-slate-500 dark:text-[#b7c0ce]">Send a reminder to {who}&apos;s phone right now.</p>
      </div>
      <button
        type="button"
        disabled={sending || waiting}
        onClick={() => void remind()}
        className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#2f6fa8] px-5 py-3 font-extrabold text-white shadow-sm disabled:opacity-60"
      >
        <BellRing className="h-5 w-5" />
        {sending ? "Sending" : waiting ? "Sent ✓" : "Remind now"}
      </button>
      {error ? <p className="w-full text-sm font-bold text-[#b0413e] dark:text-[#ffb4a8]">{error}</p> : null}
    </section>
  );
}

export function MotherDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<DashboardData>("/api/dashboard")
      .then(setData)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load the dashboard"));
  }, []);

  function reviewed(next: Task) {
    setData((current) =>
      current
        ? {
            ...current,
            toReview: current.toReview.filter((task) => task.id !== next.id),
            todayTasks: current.todayTasks.map((task) => (task.id === next.id ? next : task)),
          }
        : current,
    );
  }

  if (error) return <ErrorBanner message={error} />;
  if (!data) return <Spinner label="Loading dashboard" />;

  const cards = [
    ["All tasks", data.stats.total, "/mother/tasks", "bg-[#d7ebff] text-[#1d4f86] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]"],
    ["Today's homework", data.stats.todayHomework, "/mother/tasks", "bg-[#ffe4d4] text-[#9a4e2d] dark:bg-[#4a2f24] dark:text-[#ffb48a]"],
    ["Today's classwork", data.stats.todayClasswork, "/mother/tasks", "bg-[#d5f5ea] text-[#1a6b58] dark:bg-[#1f4038] dark:text-[#7fd6b4]"],
    ["Completed", data.stats.completed, "/mother/tasks", "bg-[#d8f3c8] text-[#3d6b24] dark:bg-[#24402f] dark:text-[#9be07a]"],
    ["Pending", data.stats.pending, "/mother/tasks", "bg-[#ffd6e0] text-[#9a3458] dark:bg-[#4a2433] dark:text-[#f3a0b8]"],
    ["Exam tasks", data.stats.important, "/mother/exams", "bg-[#fff1c2] text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]"],
  ] as const;

  const statusGroups = [
    {
      key: "pending",
      label: "To do",
      tone: "bg-[#ffe4d4] text-[#9a4e2d] dark:bg-[#4a2f24] dark:text-[#ffb48a]",
      dot: "bg-[#e08a5c]",
      tasks: byNewest(data.todayTasks.filter((task) => !task.completion.isCompleted && !task.completion.startedAt)),
    },
    {
      key: "in-progress",
      label: "In progress",
      tone: "bg-[#d7ebff] text-[#1d4f86] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]",
      dot: "bg-[#2f6fa8]",
      tasks: byNewest(data.todayTasks.filter((task) => !task.completion.isCompleted && task.completion.startedAt)),
    },
    {
      key: "completed",
      label: "Completed",
      tone: "bg-[#d8f3c8] text-[#3d6b24] dark:bg-[#24402f] dark:text-[#9be07a]",
      dot: "bg-[#5a9a3a]",
      tasks: byNewest(data.todayTasks.filter((task) => task.completion.isCompleted)),
    },
  ];

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-[2rem] bg-gradient-to-r from-[#d7ebff] via-[#fff8ee] to-[#ffe9a0] px-6 py-5 shadow-[0_16px_40px_rgba(90,140,190,0.14)] dark:from-[#243044] dark:via-[#2c3850] dark:to-[#33405a]">
        <p className="text-sm font-extrabold text-[#2f6fa8] dark:text-[#9ec9f5]">Today</p>
        <h1 className="mt-1 text-3xl font-extrabold text-[#243044] dark:text-[#f4efe6]">{formatLongDate(todayISO())}</h1>
      </section>
      <RemindNow childName={data.childName} />
      <div className="grid grid-cols-3 gap-2 lg:grid-cols-6">
        {cards.map(([label, value, href, tone]) => (
          <Link key={label} href={href} className={`min-w-0 rounded-2xl px-3 py-2 shadow-sm ${tone}`}>
            <p className="text-2xl font-extrabold leading-tight">{value}</p>
            <p className="truncate text-xs font-extrabold opacity-80" title={label}>
              {label}
            </p>
          </Link>
        ))}
      </div>
      {data.stats.movedToday > 0 ? (
        <p className="-mt-2 text-xs font-bold text-[#5c6574] dark:text-[#b7c0ce]">
          + {data.stats.movedToday} unfinished {data.stats.movedToday === 1 ? "task" : "tasks"} moved to today from earlier days (not counted in today&apos;s homework and classwork).
        </p>
      ) : null}
      {data.overdueCount > 0 ? (
        <Link href="/mother/overdue" className="flex items-center justify-between gap-3 rounded-3xl bg-[#ffd6e0] p-5 font-extrabold text-[#9a3458] shadow-sm dark:bg-[#4a2433] dark:text-[#f3a0b8]">
          <span>
            ⏰ {data.overdueCount} unfinished {data.overdueCount === 1 ? "task" : "tasks"} from earlier days
          </span>
          <span className="rounded-full bg-white/80 px-4 py-2 text-sm dark:bg-[#243044]/80">Review</span>
        </Link>
      ) : null}
      {data.toReview.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold text-[#243044] dark:text-[#f4efe6]">📷 Photos to check ({data.toReview.length})</h2>
          <p className="text-sm font-bold text-[#5c6574] dark:text-[#b7c0ce]">
            Tap “Looks good”, or “Ask to redo” to send it back to {data.childName} with a note.
          </p>
          {data.toReview.map((task) => (
            <TaskCard key={task.id} task={task} audience="mother" onChange={reviewed} />
          ))}
        </section>
      ) : null}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-[#243044] dark:text-[#f4efe6]">{data.childName}&apos;s rewards</h2>
          <Link href="/mother/rewards" className="rounded-full bg-[#fff1c2] px-4 py-2 text-sm font-extrabold text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]">
            Treats
          </Link>
        </div>
        <RewardTiles rewards={data.rewards} who={data.childName} />
        <StickerChart week={data.rewards.week} />
        <GoalsCard goals={data.goals} forMum />
      </section>
      <MessageForChild initial={data.message} childName={data.childName} />
      <section className="rounded-3xl bg-gradient-to-r from-[#e7f3ff] to-[#fff8ee] p-5 shadow-sm dark:from-[#243044] dark:via-[#2c3850] dark:to-[#33405a]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-[#243044] dark:text-[#f4efe6]">Daily progress</h2>
          <span className="rounded-full bg-[#243044] px-3 py-1 text-lg font-extrabold text-white dark:bg-[#2f6fa8]">{data.stats.today.percent}%</span>
        </div>
        <ProgressBar percent={data.stats.today.percent} tone="bg-[#2f6fa8]" />
        <p className="mt-2 text-sm font-bold text-[#5c6574] dark:text-[#b7c0ce]">
          {data.stats.today.completed} of {data.stats.today.assigned} tasks assigned today are finished.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-extrabold text-[#243044] dark:text-[#f4efe6]">Today’s tasks</h2>
        {data.todayTasks.length === 0 ? <p className="rounded-3xl bg-[#fff8ee] p-6 font-bold text-[#7b8494] dark:bg-[#1e2940] dark:text-[#b7c0ce]">Nothing is assigned for today.</p> : null}
        {data.todayTasks.length > 0 ? (
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {statusGroups.map((group) => (
              <a key={group.key} href={`#today-${group.key}`} className={`flex items-center justify-center gap-2 rounded-2xl px-3 py-2 shadow-sm ${group.tone}`}>
                <span className="text-xl font-extrabold leading-none">{group.tasks.length}</span>
                <span className="truncate text-xs font-extrabold opacity-80">{group.label}</span>
              </a>
            ))}
          </div>
        ) : null}
        {statusGroups
          .filter((group) => group.tasks.length > 0)
          .map((group) => (
            <div key={group.key} id={`today-${group.key}`} className="scroll-mt-4 space-y-3 pt-2">
              <h3 className="flex items-center gap-2 text-lg font-extrabold text-[#243044] dark:text-[#f4efe6]">
                <span className={`h-3 w-3 rounded-full ${group.dot}`} />
                {group.label} ({group.tasks.length})
              </h3>
              {group.tasks.map((task) => (
                <TaskCard key={task.id} task={task} audience="mother" onChange={reviewed} />
              ))}
            </div>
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
    api<{ rewards: Rewards; goals: RewardGoal[] }>("/api/rewards/goals")
      .then(({ rewards, goals }) => setData((current) => (current ? { ...current, rewards, goals } : current)))
      .catch(() => undefined);
  }

  useEffect(() => {
    api<ChildHome>("/api/dashboard")
      .then(setData)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load today’s work"));
  }, []);

  if (error) return <ErrorBanner message={error} />;
  if (!data) return <Spinner label="Getting your work ready" />;
  // Star tasks already shown under Today or Yesterday are not repeated here.
  const shownAbove = new Set([...data.todayTasks, ...data.yesterdayTasks].map((task) => task.id));
  const stars = data.importantTasks.filter((task) => !task.completion.isCompleted && !shownAbove.has(task.id));
  const leftover = data.yesterdayTasks.filter((task) => !task.completion.isCompleted);
  const todayFinished = data.todayTasks.every((task) => task.completion.isCompleted);
  const yesterdayWaiting = todayFinished && leftover.length > 0;
  const allDone = data.stats.pending === 0 && data.stats.completed > 0;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#ffe9a0] via-[#fff8ee] to-[#c7e7ff] p-5 shadow-[0_16px_40px_rgba(90,140,190,0.18)] sm:p-6 dark:from-[#3d3420] dark:via-[#243044] dark:to-[#1f3a5c]">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold leading-tight text-[#3c4454] sm:text-4xl dark:text-[#f4efe6]">Hello, {data.name}!</h1>
            <p className="mt-2 text-base font-bold text-[#5c6574] sm:text-lg dark:text-[#d5deea]">{formatLongDate(data.today)}</p>
          </div>
          <Buddy stars={data.rewards.earned} className="h-24 w-20 shrink-0 sm:h-40 sm:w-32" />
        </div>
      </section>
      {data.message.message ? (
        <section className="rounded-[2rem] border-4 border-[#ffd0e4] bg-white p-5 text-[#3c4454] shadow-sm dark:border-[#7a4b6a] dark:bg-[#243044] dark:text-[#f4efe6]">
          <p className="text-sm font-extrabold text-[#9a3458] dark:text-[#f3a0b8]">💛 Message from Mum</p>
          <p className="mt-2 whitespace-pre-wrap text-2xl font-extrabold leading-snug">{data.message.message}</p>
          <ReadAloud text={`Message from Mum. ${data.message.message}`} label="Hear it" className="mt-3" />
        </section>
      ) : null}
      <RewardTiles rewards={data.rewards} />
      <BuddyGrows earned={data.rewards.earned} name={data.name} />
      <GoalsCard goals={data.goals} />
      {allDone ? (
        <section className="mt-8 rounded-[2rem] bg-gradient-to-br from-[#d8f3c8] via-[#fff8ee] to-[#ffe9a0] px-6 pb-8 pt-12 text-center shadow-[0_16px_40px_rgba(90,140,190,0.12)] dark:from-[#24402f] dark:via-[#243044] dark:to-[#3d3420]">
          <Starry className="mx-auto h-16 w-16" />
          <h2 className="mt-3 text-3xl font-extrabold leading-tight text-[#3c4454] sm:text-4xl dark:text-[#f4efe6]">Wow... You completed all your tasks!</h2>
          <p className="mt-3 text-xl font-extrabold text-[#3d6b24] dark:text-[#9be07a]">It&apos;s your play time, {data.name}!</p>
          {playUnlocked(data) ? (
            <>
              <DailySurprise date={data.today} name={data.name} />
              <Link
                href="/child/play"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#3b82d6] px-6 py-3 text-xl font-extrabold text-white shadow-[0_10px_24px_rgba(59,130,214,0.35)] transition hover:scale-105"
              >
                🎮 Play Buddy&apos;s Lane Dash
              </Link>
              <p className="mt-2 text-sm font-bold text-[#5c6574] dark:text-[#d5deea]">3 minutes of play time today</p>
            </>
          ) : null}
        </section>
      ) : null}
      {yesterdayWaiting ? (
        <section className="mt-8 rounded-[2rem] bg-gradient-to-br from-[#ffe4d4] via-[#fff8ee] to-[#ffe9a0] px-6 pb-8 pt-12 text-center shadow-[0_16px_40px_rgba(184,106,69,0.12)] dark:from-[#4a2f24] dark:via-[#243044] dark:to-[#3d3420]">
          <h2 className="text-3xl font-extrabold leading-tight text-[#3c4454] sm:text-4xl dark:text-[#f4efe6]">
            Your yesterday&apos;s {leftover.length === 1 ? "task is" : "tasks are"} incomplete.
          </h2>
          <p className="mt-3 text-xl font-extrabold text-[#b86a45] dark:text-[#ffb48a]">
            Please finish {leftover.length === 1 ? "that" : "those"} first, {data.name}, then you can play.
          </p>
        </section>
      ) : null}
      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold">Today’s work</h2>
        {data.todayTasks.length === 0 && !allDone && !yesterdayWaiting ? <p className="rounded-[2rem] bg-white p-6 font-bold text-[#7b8494] dark:bg-[#243044] dark:text-[#d5deea]">Nothing for today. Time to play.</p> : null}
        {byNewest(data.todayTasks).map((task) => (
          <TaskCard key={task.id} task={task} audience="child" canReopen={data.childCanReopenTasks} compact onChange={apply} />
        ))}
      </section>
      {data.yesterdayTasks.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-2xl font-extrabold">Yesterday</h2>
          {leftover.length > 0 ? (
            <p className="font-bold text-[#b86a45] dark:text-[#ffb48a]">{formatLongDate(data.yesterday)} still needs finishing.</p>
          ) : (
            <p className="font-bold text-[#3d6b24] dark:text-[#9be07a]">{formatLongDate(data.yesterday)} is all finished. Well done!</p>
          )}
          {byNewest(data.yesterdayTasks).map((task) => (
            <TaskCard key={task.id} task={task} audience="child" canReopen={data.childCanReopenTasks} compact onChange={apply} />
          ))}
        </section>
      ) : null}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-2xl font-extrabold">
            <Starry className="h-10 w-10" /> Star work
          </h2>
          <Link href="/child/exams" className="rounded-full bg-[#fff1c2] px-4 py-2 font-extrabold text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]">
            See all
          </Link>
        </div>
        {stars.length === 0 ? (
          <p className="rounded-[2rem] bg-white p-5 font-bold text-[#7b8494] dark:bg-[#243044] dark:text-[#d5deea]">
            {data.importantTasks.some((task) => !task.completion.isCompleted) ? "Your star work is in the list above." : "No star work right now."}
          </p>
        ) : null}
        {stars.map((task) => (
          <TaskCard key={task.id} task={task} audience="child" canReopen={data.childCanReopenTasks} compact onChange={apply} />
        ))}
      </section>
      <PushToggle hint="Want Buddy to remind you about homework?" offLabel="Remind me" onLabel="Buddy will remind you about homework on this phone." />
    </div>
  );
}
