"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Camera, ChevronLeft, ChevronRight, ClipboardList, Pencil, Plus, Search, Timer, Trash2 } from "lucide-react";
import { api, ApiClientError } from "@/lib/client";
import { addDays, formatDateTime, formatLongDate, todayISO } from "@/lib/dates";
import type { Subject, Task } from "@/lib/types";
import { Buddy, Starry } from "@/components/ui/Characters";
import { TaskCard } from "./TaskCard";
import { AttachmentStrip } from "./ImageGallery";
import { ownDateOf, TaskDate } from "@/components/tasks/TaskDate";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MenuSelect } from "@/components/ui/MenuSelect";
import { DateField } from "@/components/ui/DateField";
import { Badge, buttonClass, EmptyState, ErrorBanner, iconButtonClass, inputClass, PageBanner, Spinner, subjectTone } from "@/components/ui";
import { notify } from "@/components/ui/Toast";

const chip = "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold";

/** "20 min given" or "No time limit". */
function timeGiven(task: Task) {
  return task.timerMinutes ? `${task.timerMinutes} min given` : "No time limit";
}

/** Just the time on the task's own day ("3:20 pm"), otherwise date and time. */
function when(iso: string, task: Task) {
  const full = formatDateTime(iso);
  return todayISO(new Date(iso)) === ownDateOf(task) ? full.split(", ")[1] ?? full : full;
}

/** Minutes Kahaan spent, from Start to Done ("23 min", "95 min", "less than 1 min"). Null until both are known. */
function minutesSpent(task: Task) {
  const { startedAt, completedAt, pausedSeconds } = task.completion;
  if (!startedAt || !completedAt) return null;
  const minutes = (new Date(completedAt).getTime() - new Date(startedAt).getTime() - pausedSeconds * 1000) / 60000;
  if (minutes < 0) return null;
  return { minutes, label: minutes < 1 ? "less than 1 min" : `${Math.round(minutes)} min` };
}

/** True when the time spent went over the time Mum gave. */
function overTime(task: Task) {
  const spent = minutesSpent(task);
  return task.timerMinutes != null && spent != null && spent.minutes > task.timerMinutes;
}

/** Everything Mum added to a task, and how it went, for her task lists. `times` adds started, finished and time spent as tags. */
function TaskDetails({ task, times = true }: { task: Task; times?: boolean }) {
  const { completion } = task;
  const spent = minutesSpent(task);
  const over = overTime(task);
  return (
    <div className="space-y-2">
      {task.description ? (
        <p className="whitespace-pre-wrap break-words rounded-2xl bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:bg-[#1e2940] dark:text-[#e6ebf2]">{task.description}</p>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        <span className={`${chip} bg-[#f3efe8] text-[#5c6574] dark:bg-[#2c3850] dark:text-[#d5deea]`}>
          <Timer className="h-3.5 w-3.5" /> {timeGiven(task)}
        </span>
        {task.isImportant ? <span className={`${chip} bg-[#fff1c2] text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]`}>★ {task.exam ? task.exam.name : "Important for exams"}</span> : null}
        {task.proofPhotos.length > 0 ? (
          <span className={`${chip} bg-[#d7ebff] text-[#1d4f86] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]`}>
            <Camera className="h-3.5 w-3.5" /> Photo of work sent
          </span>
        ) : null}
        {completion.reviewStatus === "APPROVED" ? <span className={`${chip} bg-[#d5f5ea] text-[#1f7a68] dark:bg-[#1f4038] dark:text-[#7fd6b4]`}>✓ You checked it</span> : null}
        {completion.reviewStatus === "REDO" ? <span className={`${chip} bg-[#ffe4d4] text-[#9a4e2d] dark:bg-[#4a2f24] dark:text-[#ffb48a]`}>↺ Redo asked</span> : null}
        {times && completion.startedAt ? <span className={`${chip} bg-[#d7ebff] text-[#2f6fa8] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]`}>▶ Started {when(completion.startedAt, task)}</span> : null}
        {times && completion.completedAt ? <span className={`${chip} bg-[#d5f5ea] text-[#1f7a68] dark:bg-[#1f4038] dark:text-[#7fd6b4]`}>✓ Finished {when(completion.completedAt, task)}</span> : null}
        {times && spent ? (
          <span className={`${chip} ${over ? "bg-[#ffe4d4] text-[#9a4e2d] dark:bg-[#4a2f24] dark:text-[#ffb48a]" : "bg-[#ece4ff] text-[#6d56b0] dark:bg-[#352c52] dark:text-[#c7b8f5]"}`} title={over ? `Over the ${task.timerMinutes} min given` : undefined}>
            ⌛ Spent {spent.label}
            {over ? " (over time)" : ""}
          </span>
        ) : null}
      </div>
      {completion.reviewStatus === "REDO" && completion.reviewNote ? (
        <p className="text-sm font-bold text-[#9a4e2d] dark:text-[#ffcfb0]">Redo note: {completion.reviewNote}</p>
      ) : null}
    </div>
  );
}

export function TaskBrowser({
  audience,
  title,
  intro,
  importantOnly = false,
  overdueOnly = false,
  searchPage = false,
  initialDate,
  examId,
  embedded = false,
}: {
  audience: "mother" | "child";
  title: string;
  intro: string;
  importantOnly?: boolean;
  /** Unfinished tasks from earlier days, with no filters. */
  overdueOnly?: boolean;
  /** Mum's Search page: search box and all filters, across every day. */
  searchPage?: boolean;
  /** Day to open Mum's Tasks list on (from ?date=), e.g. after editing a task. */
  initialDate?: string;
  /** Starred tasks of one exam ("none": starred tasks without an exam yet). */
  examId?: string;
  /** Shown inside another page: no page title. */
  embedded?: boolean;
}) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [canReopen, setCanReopen] = useState(false);
  const [q, setQ] = useState("");
  const [date, setDate] = useState(() => (importantOnly || overdueOnly || searchPage ? "" : initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : todayISO()));
  const pathname = usePathname();
  const [subjectId, setSubjectId] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [important, setImportant] = useState(importantOnly ? "true" : "");
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "search">("list");
  const [error, setError] = useState("");
  const router = useRouter();
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const pendingTask = tasks.find((task) => task.id === pendingDelete) ?? null;
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [moveDate, setMoveDate] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const selectable = audience === "mother";
  const visibleSelected = tasks.filter((task) => selected.has(task.id));

  /** Edit link that brings Mum back to this list (and this day) after saving. */
  function editHref(id: string) {
    const here = listOnly && date ? `${pathname}?date=${date}` : pathname;
    return `/mother/tasks/${id}/edit?back=${encodeURIComponent(here)}`;
  }

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function bulk(action: "move" | "delete", target?: string) {
    const ids = visibleSelected.map((task) => task.id);
    if (ids.length === 0) return;
    setBulkBusy(true);
    setError("");
    try {
      const data = await api<{ count: number }>("/api/tasks/bulk", { method: "POST", body: JSON.stringify({ ids, action, date: target }) });
      notify(action === "move" ? `Moved ${data.count} ${data.count === 1 ? "task" : "tasks"} to ${formatLongDate(target!)}` : `Deleted ${data.count} ${data.count === 1 ? "task" : "tasks"}`);
      setSelected(new Set());
      setConfirmBulkDelete(false);
      setMoveDate("");
      setReloadKey((value) => value + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not update those tasks");
    } finally {
      setBulkBusy(false);
    }
  }

  useEffect(() => {
    api<{ subjects: Subject[] }>("/api/subjects")
      .then((data) => setSubjects(data.subjects))
      .catch(() => setSubjects([]));
    if (audience === "child") {
      api<{ childCanReopenTasks: boolean }>("/api/settings")
        .then((data) => setCanReopen(data.childCanReopenTasks))
        .catch(() => setCanReopen(false));
    }
  }, [audience]);

  const query = (() => {
    const params = new URLSearchParams();
    if (overdueOnly) params.set("overdue", "true");
    if (q.trim()) params.set("q", q.trim());
    if (date) params.set("date", date);
    if (subjectId) params.set("subjectId", subjectId);
    if (type) params.set("type", type);
    if (status) params.set("status", status);
    if (important) params.set("important", important);
    if (examId) params.set("examId", examId);
    // reloadKey forces a fresh load after moving or deleting tasks.
    return `${params.toString()}#${reloadKey}`;
  })();
  const loading = loadedQuery !== query;

  useEffect(() => {
    const handle = window.setTimeout(() => {
      api<{ tasks: Task[] }>(`/api/tasks?${query.split("#")[0]}`)
        .then((data) => {
          setTasks(data.tasks);
          setError("");
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load tasks"))
        .finally(() => setLoadedQuery(query));
    }, 200);
    return () => window.clearTimeout(handle);
  }, [query]);

  const defaultDate = importantOnly || overdueOnly || searchPage ? "" : todayISO();
  const activeFilters = [q.trim(), subjectId, type, status, importantOnly ? "" : important].filter(Boolean).length + (date !== defaultDate ? 1 : 0);
  // Mum's Tasks page is only the list for one day; searching lives on its own Search page.
  const listOnly = audience === "mother" && !overdueOnly && !importantOnly && !searchPage;
  const tabbed = audience === "mother" && importantOnly;

  function clearFilters() {
    setQ("");
    setDate(defaultDate);
    setSubjectId("");
    setType("");
    setStatus("");
    setImportant(importantOnly ? "true" : "");
  }

  async function removeTask(id: string) {
    setDeleting(true);
    setError("");
    try {
      await api(`/api/tasks/${id}`, { method: "DELETE" });
      setTasks((current) => current.filter((task) => task.id !== id));
      setPendingDelete(null);
      notify("Task has been deleted");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not delete this task");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      {embedded ? null : audience === "mother" ? (
        <PageBanner title={title} body={intro}>
          {overdueOnly ? null : !importantOnly ? (
            <button type="button" className={buttonClass} onClick={() => router.push(`/mother/tasks/new?n=${crypto.randomUUID()}`)}>
              <Plus className="h-5 w-5" />
              New task
            </button>
          ) : (
            <Starry className="h-16 w-16 shrink-0" />
          )}
        </PageBanner>
      ) : (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-3 text-3xl font-extrabold text-slate-900 dark:text-[#f4efe6]">
              {importantOnly ? <Starry className="h-12 w-12 sm:h-14 sm:w-14" /> : <Buddy className="h-14 w-12 sm:h-16 sm:w-14" />}
              {title}
            </h1>
            <p className="mt-1 text-slate-500 dark:text-[#b7c0ce]">{intro}</p>
          </div>
        </div>
      )}
      {listOnly ? (
        <div className="flex flex-wrap items-center gap-2 rounded-3xl bg-white p-3 shadow-sm dark:bg-[#243044]">
          <button type="button" onClick={() => setDate(addDays(date || todayISO(), -1))} className="rounded-full bg-[#f3efe8] p-3 dark:bg-[#2c3850]" aria-label="Previous day">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="min-w-40 flex-1">
            <DateField value={date} onChange={(value) => setDate(value || todayISO())} />
          </div>
          <button type="button" onClick={() => setDate(addDays(date || todayISO(), 1))} className="rounded-full bg-[#f3efe8] p-3 dark:bg-[#2c3850]" aria-label="Next day">
            <ChevronRight className="h-5 w-5" />
          </button>
          {date !== todayISO() ? (
            <button type="button" onClick={() => setDate(todayISO())} className="rounded-full bg-[#d7ebff] px-4 py-3 font-extrabold text-[#1d4f86] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]">
              Today
            </button>
          ) : null}
          <Link href="/mother/search" className="inline-flex items-center gap-2 rounded-full bg-[#f3efe8] px-4 py-3 font-extrabold text-[#5c6574] dark:bg-[#2c3850] dark:text-[#d5deea]">
            <Search className="h-5 w-5" /> Search
          </Link>
        </div>
      ) : null}
      {tabbed ? (
        <div className="space-y-2 md:hidden">
          <div className="grid grid-cols-2 rounded-full bg-white p-1 shadow-sm dark:bg-[#243044]" role="tablist" aria-label="Tasks view">
            {(["list", "search"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={view === tab}
                onClick={() => setView(tab)}
                className={`flex items-center justify-center gap-2 rounded-full px-4 py-3 font-extrabold ${view === tab ? "bg-[#243044] text-white dark:bg-[#2f6fa8]" : "text-[#8b93a1] dark:text-[#9aa6b8]"}`}
              >
                {tab === "list" ? <ClipboardList className="h-5 w-5" /> : <Search className="h-5 w-5" />}
                {tab === "list" ? "Tasks" : "Search"}
                {tab === "search" && activeFilters > 0 ? (
                  <span className="rounded-full bg-[#ffe4d4] px-2 text-xs text-[#b86a45] dark:bg-[#4a2f24] dark:text-[#ffb48a]">{activeFilters}</span>
                ) : null}
              </button>
            ))}
          </div>
          {view === "list" ? (
            <div className="flex items-center justify-between gap-2 px-2 text-sm font-bold text-[#5c6574] dark:text-[#b7c0ce]">
              <span className="min-w-0 truncate">
                {date ? formatLongDate(date) : "Every day"}
                {activeFilters > 0 ? ` · ${activeFilters} filter${activeFilters === 1 ? "" : "s"} on` : ""}
              </span>
              {activeFilters > 0 ? (
                <button type="button" onClick={clearFilters} className="shrink-0 font-extrabold text-[#2f6fa8] dark:text-[#9ec9f5]">
                  Clear
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {audience === "child" ? (
        <div className="grid grid-cols-3 gap-2 rounded-full bg-white p-1 shadow-sm dark:bg-[#243044]" role="group" aria-label="Show">
          {[
            { value: "", label: "All", on: "bg-[#243044] text-white dark:bg-[#f4efe6] dark:text-[#243044]" },
            { value: "pending", label: "Pending", on: "bg-[#e08a5c] text-white" },
            { value: "completed", label: "Done", on: "bg-[#2f8a6f] text-white" },
          ].map((item) => (
            <button
              key={item.value || "all"}
              type="button"
              aria-pressed={status === item.value}
              onClick={() => setStatus(item.value)}
              className={`whitespace-nowrap rounded-full px-2 py-3 text-base font-extrabold sm:text-lg ${status === item.value ? item.on : "text-[#5c6574] dark:text-[#d5deea]"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
      <div className={`${overdueOnly || listOnly || audience === "child" ? "hidden" : tabbed && view === "list" ? "hidden md:grid" : "grid"} min-w-0 gap-3 rounded-3xl bg-white p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-3 dark:bg-[#243044]`}>
        <input
          className={`${inputClass} ${searchPage ? "sm:col-span-2 xl:col-span-3" : ""}`}
          placeholder={searchPage ? "Search task titles and notes" : "Search"}
          value={q}
          autoFocus={searchPage}
          onChange={(event) => setQ(event.target.value)}
        />
        <DateField value={date} onChange={setDate} allowClear />
        <MenuSelect
          label="Subject"
          value={subjectId}
          onChange={setSubjectId}
          options={[{ value: "", label: "All subjects" }, ...subjects.map((subject) => ({ value: subject.id, label: subject.name }))]}
        />
        <MenuSelect
          label="Task type"
          value={type}
          onChange={setType}
          options={[
            { value: "", label: "Homework and classwork" },
            { value: "HOMEWORK", label: "Homework" },
            { value: "CLASSWORK", label: "Classwork" },
          ]}
        />
        <MenuSelect
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: "", label: "Any status" },
            { value: "pending", label: "Pending" },
            { value: "completed", label: "Completed" },
          ]}
        />
        {importantOnly ? null : (
          <MenuSelect
            label="Importance"
            value={important}
            onChange={setImportant}
            options={[
              { value: "", label: "Any importance" },
              { value: "true", label: "Important for exams" },
              { value: "false", label: "Not marked important" },
            ]}
          />
        )}
        {(tabbed || searchPage) && activeFilters > 0 ? (
          <button type="button" onClick={clearFilters} className="rounded-full bg-[#fff8ee] px-4 py-3 font-extrabold text-[#2f6fa8] md:hidden dark:bg-[#1e2940] dark:text-[#9ec9f5]">
            Clear filters
          </button>
        ) : null}
      </div>
      <ErrorBanner message={error} />
      {loading ? <Spinner label="Loading tasks" /> : null}
      {!loading && tasks.length === 0 ? (
        overdueOnly ? (
          <EmptyState title="Nothing overdue 🎉" body="Every task from earlier days is finished." />
        ) : (
          <EmptyState title="No data available" body="Nothing matches these filters yet. Try another filter, or add a task." />
        )
      ) : null}
      {selectable && !loading && tasks.length > 0 ? (
        <div className="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-3xl bg-white p-3 shadow-[0_8px_24px_rgba(36,48,68,0.12)] dark:bg-[#243044]">
          <label className="inline-flex items-center gap-2 px-1 font-extrabold text-[#3c4454] dark:text-[#f4efe6]">
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={visibleSelected.length === tasks.length}
              onChange={(event) => setSelected(event.target.checked ? new Set(tasks.map((task) => task.id)) : new Set())}
            />
            {visibleSelected.length ? `${visibleSelected.length} selected` : "Select all"}
          </label>
          {visibleSelected.length > 0 ? (
            <>
              <button type="button" disabled={bulkBusy} onClick={() => void bulk("move", todayISO())} className="rounded-full bg-[#d7ebff] px-4 py-2 font-extrabold text-[#1d4f86] disabled:opacity-60 dark:bg-[#1f3a5c] dark:text-[#9ec9f5]">
                Move to today
              </button>
              <div className="min-w-44 flex-1 sm:flex-none">
                <DateField value={moveDate} onChange={setMoveDate} allowClear />
              </div>
              <button type="button" disabled={bulkBusy || !moveDate} onClick={() => void bulk("move", moveDate)} className="rounded-full bg-[#243044] px-4 py-2 font-extrabold text-white disabled:opacity-50 dark:bg-[#2f6fa8]">
                Move
              </button>
              <button type="button" disabled={bulkBusy} onClick={() => setConfirmBulkDelete(true)} className="inline-flex items-center gap-1 rounded-full bg-[#ffd6e0] px-4 py-2 font-extrabold text-[#9a3458] disabled:opacity-60 dark:bg-[#4a2433] dark:text-[#f3a0b8]">
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            </>
          ) : overdueOnly ? (
            <span className="text-sm font-bold text-[#5c6574] dark:text-[#b7c0ce]">Tick tasks to move them to today or delete them.</span>
          ) : null}
        </div>
      ) : null}
      {!loading && tasks.length > 0 && audience === "child" ? (
        <div className="grid gap-4">
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              audience="child"
              canReopen={canReopen}
              compact
              onChange={(next) => setTasks((current) => current.map((item) => (item.id === next.id ? next : item)))}
            />
          ))}
        </div>
      ) : !loading && tasks.length > 0 ? (
        <>
        <div className="grid gap-3 md:hidden">
          {tasks.map((task) => (
            <article key={task.id} className={`rounded-3xl bg-white p-4 shadow-sm dark:bg-[#243044] ${selected.has(task.id) ? "ring-2 ring-[#2f6fa8]" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={selected.has(task.id)} onChange={() => toggle(task.id)} aria-label={`Select ${task.title}`} />
                <Link href={`/mother/tasks/${task.id}`} className="min-w-0 flex-1 break-words font-extrabold text-[#3c4454] dark:text-[#f4efe6]">
                  {task.isImportant ? "★ " : ""}
                  {task.title}
                </Link>
                <Badge className={task.completion.isCompleted ? "bg-[#d5f5ea] text-[#1f7a68] dark:bg-[#1f4038] dark:text-[#7fd6b4]" : task.completion.startedAt ? "bg-[#d7ebff] text-[#2f6fa8] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]" : "bg-[#ffe4d4] text-[#b86a45] dark:bg-[#4a2f24] dark:text-[#ffb48a]"}>
                  {task.completion.isCompleted ? "Done" : task.completion.startedAt ? "Started" : "To do"}
                </Badge>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-slate-500 dark:text-[#b7c0ce]">
                <Badge className={subjectTone(task.subject.name)}>{task.subject.name}</Badge>
                <span>
                  {task.type === "HOMEWORK" ? "Homework" : "Classwork"} · <TaskDate task={task} />
                </span>
              </div>
              <div className="mt-3">
                <TaskDetails task={task} />
              </div>
              {task.attachments.length > 0 ? (
                <div className="mt-3">
                  <AttachmentStrip files={task.attachments} />
                </div>
              ) : null}
              <div className="mt-3 flex gap-2">
                <Link href={editHref(task.id)} className={iconButtonClass} aria-label={`Edit ${task.title}`} title="Edit">
                  <Pencil className="h-5 w-5" />
                </Link>
                <button type="button" onClick={() => setPendingDelete(task.id)} className={iconButtonClass} aria-label={`Delete ${task.title}`} title="Delete">
                  <Trash2 className="h-5 w-5" />
                </button>
              </div>
            </article>
          ))}
        </div>
        <div className="hidden overflow-x-auto rounded-3xl bg-white shadow-sm md:block dark:bg-[#243044]">
          <table className="min-w-[1100px] w-full text-left text-sm">
            <thead className="border-b border-slate-100 text-slate-500 dark:text-[#b7c0ce] dark:border-[#3a465c]">
              <tr>
                <th className="w-10 px-4 py-3 font-bold">
                  <span className="sr-only">Select</span>
                </th>
                <th className="px-4 py-3 font-bold">Task</th>
                <th className="px-4 py-3 font-bold">Type</th>
                <th className="px-4 py-3 font-bold">Subject</th>
                <th className="px-4 py-3 font-bold">Date</th>
                <th className="px-4 py-3 font-bold">Time given</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold">Started</th>
                <th className="px-4 py-3 font-bold">Finished</th>
                <th className="px-4 py-3 font-bold">Time spent</th>
                <th className="px-4 py-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr key={task.id} className={`border-b border-slate-50 dark:border-[#2c3850] ${selected.has(task.id) ? "bg-[#e7f3ff] dark:bg-[#1f3a5c]" : ""}`}>
                  <td className="px-4 py-3">
                    <input type="checkbox" className="h-5 w-5" checked={selected.has(task.id)} onChange={() => toggle(task.id)} aria-label={`Select ${task.title}`} />
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/mother/tasks/${task.id}`} className="font-extrabold text-[#3c4454] hover:text-[#2f6fa8] dark:text-[#f4efe6]">
                      {task.title}
                    </Link>
                    {task.isImportant ? <span className="ml-2 text-amber-600 dark:text-[#f6c94a]">★</span> : null}
                    <div className="mt-2 max-w-md">
                      <TaskDetails task={task} times={false} />
                    </div>
                    {task.attachments.length > 0 ? (
                      <div className="mt-2">
                        <AttachmentStrip files={task.attachments} size="sm" />
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">{task.type === "HOMEWORK" ? "Homework" : "Classwork"}</td>
                  <td className="px-4 py-3">
                    <Badge className={subjectTone(task.subject.name)}>{task.subject.name}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <TaskDate task={task} stacked />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">{task.timerMinutes ? `${task.timerMinutes} min` : "No limit"}</td>
                  <td className="px-4 py-3">{task.completion.isCompleted ? "Completed" : task.completion.startedAt ? "Started" : "Pending"}</td>
                  <td className="whitespace-nowrap px-4 py-3">{task.completion.startedAt ? when(task.completion.startedAt, task) : "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3">{task.completion.completedAt ? when(task.completion.completedAt, task) : "—"}</td>
                  <td className={`whitespace-nowrap px-4 py-3 font-bold ${overTime(task) ? "text-[#b86a45] dark:text-[#ffb48a]" : ""}`}>
                    {minutesSpent(task)?.label ?? "—"}
                    {overTime(task) ? " (over)" : ""}
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex gap-2">
                      <Link href={editHref(task.id)} className={iconButtonClass} aria-label={`Edit ${task.title}`} title="Edit">
                        <Pencil className="h-5 w-5" />
                      </Link>
                      <button type="button" onClick={() => setPendingDelete(task.id)} className={iconButtonClass} aria-label={`Delete ${task.title}`} title="Delete">
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      ) : null}
      <ConfirmDialog
        open={confirmBulkDelete}
        title={`Delete ${visibleSelected.length} ${visibleSelected.length === 1 ? "task" : "tasks"}?`}
        body="They will be removed, including their pictures, PDFs and photos."
        confirmLabel="Delete"
        busy={bulkBusy}
        onClose={() => setConfirmBulkDelete(false)}
        onConfirm={() => void bulk("delete")}
      />
      <ConfirmDialog
        open={pendingTask != null}
        title="Delete this task?"
        body={pendingTask ? `“${pendingTask.title}” will be removed, including its pictures and PDFs.` : ""}
        confirmLabel="Delete"
        busy={deleting}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingTask) void removeTask(pendingTask.id);
        }}
      />
    </div>
  );
}
