"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api, ApiClientError } from "@/lib/client";
import { formatDateTime, formatLongDate, todayISO } from "@/lib/dates";
import type { Subject, Task } from "@/lib/types";
import { Buddy, Starry } from "@/components/ui/Characters";
import { TaskCard } from "./TaskCard";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MenuSelect } from "@/components/ui/MenuSelect";
import { DateField } from "@/components/ui/DateField";
import { Badge, buttonClass, EmptyState, ErrorBanner, iconButtonClass, inputClass, PageBanner, Spinner, subjectTone } from "@/components/ui";
import { notify } from "@/components/ui/Toast";

export function TaskBrowser({
  audience,
  title,
  intro,
  importantOnly = false,
}: {
  audience: "mother" | "child";
  title: string;
  intro: string;
  importantOnly?: boolean;
}) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [canReopen, setCanReopen] = useState(false);
  const [q, setQ] = useState("");
  const [date, setDate] = useState(() => (importantOnly ? "" : todayISO()));
  const [subjectId, setSubjectId] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [important, setImportant] = useState(importantOnly ? "true" : "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const pendingTask = tasks.find((task) => task.id === pendingDelete) ?? null;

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

  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (date) params.set("date", date);
    if (subjectId) params.set("subjectId", subjectId);
    if (type) params.set("type", type);
    if (status) params.set("status", status);
    if (important) params.set("important", important);
    setLoading(true);
    const handle = window.setTimeout(() => {
      api<{ tasks: Task[] }>(`/api/tasks?${params.toString()}`)
        .then((data) => {
          setTasks(data.tasks);
          setError("");
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load tasks"))
        .finally(() => setLoading(false));
    }, 200);
    return () => window.clearTimeout(handle);
  }, [q, date, subjectId, type, status, important]);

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
      {audience === "mother" ? (
        <PageBanner title={title} body={intro}>
          {!importantOnly ? (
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
      <div className="grid min-w-0 gap-3 rounded-3xl bg-white p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-3 dark:bg-[#243044]">
        <input className={inputClass} placeholder="Search" value={q} onChange={(event) => setQ(event.target.value)} />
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
      </div>
      <ErrorBanner message={error} />
      {loading ? <Spinner label="Loading tasks" /> : null}
      {!loading && tasks.length === 0 ? (
        <EmptyState title="No data available" body="Nothing matches these filters yet. Try another filter, or add a task." />
      ) : null}
      {!loading && tasks.length > 0 && audience === "child" ? (
        <div className="grid gap-4">
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              audience="child"
              canReopen={canReopen}
              onChange={(next) => setTasks((current) => current.map((item) => (item.id === next.id ? next : item)))}
            />
          ))}
        </div>
      ) : !loading && tasks.length > 0 ? (
        <>
        <div className="grid gap-3 md:hidden">
          {tasks.map((task) => (
            <article key={task.id} className="rounded-3xl bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/mother/tasks/${task.id}`} className="min-w-0 font-extrabold text-[#3c4454]">
                  {task.isImportant ? "★ " : ""}
                  {task.title}
                </Link>
                <Badge className={task.completion.isCompleted ? "bg-[#d5f5ea] text-[#1f7a68]" : task.completion.startedAt ? "bg-[#d7ebff] text-[#2f6fa8]" : "bg-[#ffe4d4] text-[#b86a45]"}>
                  {task.completion.isCompleted ? "Done" : task.completion.startedAt ? "Started" : "To do"}
                </Badge>
              </div>
              <p className="mt-2 text-sm font-bold text-slate-500">
                {task.type === "HOMEWORK" ? "Homework" : "Classwork"} · {formatLongDate(task.assignedDate)}
              </p>
              <div className="mt-3">
                <Badge className={subjectTone(task.subject.name)}>{task.subject.name}</Badge>
              </div>
              <div className="mt-3 flex gap-2">
                <Link href={`/mother/tasks/${task.id}/edit`} className={iconButtonClass} aria-label={`Edit ${task.title}`} title="Edit">
                  <Pencil className="h-5 w-5" />
                </Link>
                <button type="button" onClick={() => setPendingDelete(task.id)} className={iconButtonClass} aria-label={`Delete ${task.title}`} title="Delete">
                  <Trash2 className="h-5 w-5" />
                </button>
              </div>
            </article>
          ))}
        </div>
        <div className="hidden overflow-x-auto rounded-3xl bg-white shadow-sm md:block">
          <table className="min-w-[860px] w-full text-left text-sm">
            <thead className="border-b border-slate-100 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-bold">Task</th>
                <th className="px-4 py-3 font-bold">Type</th>
                <th className="px-4 py-3 font-bold">Subject</th>
                <th className="px-4 py-3 font-bold">Date</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold">Completed</th>
                <th className="px-4 py-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr key={task.id} className="border-b border-slate-50">
                  <td className="px-4 py-3">
                    <Link href={`/mother/tasks/${task.id}`} className="font-extrabold text-[#3c4454] hover:text-[#2f6fa8]">
                      {task.title}
                    </Link>
                    {task.isImportant ? <span className="ml-2 text-amber-600">★</span> : null}
                  </td>
                  <td className="px-4 py-3">{task.type === "HOMEWORK" ? "Homework" : "Classwork"}</td>
                  <td className="px-4 py-3">
                    <Badge className={subjectTone(task.subject.name)}>{task.subject.name}</Badge>
                  </td>
                  <td className="px-4 py-3">{formatLongDate(task.assignedDate)}</td>
                  <td className="px-4 py-3">{task.completion.isCompleted ? "Completed" : task.completion.startedAt ? "Started" : "Pending"}</td>
                  <td className="px-4 py-3">{task.completion.completedAt ? formatDateTime(task.completion.completedAt) : "—"}</td>
                  <td className="px-4 py-3">
                    <span className="flex gap-2">
                      <Link href={`/mother/tasks/${task.id}/edit`} className={iconButtonClass} aria-label={`Edit ${task.title}`} title="Edit">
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
