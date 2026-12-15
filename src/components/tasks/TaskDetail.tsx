"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Copy, Pencil, Trash2 } from "lucide-react";
import { api, ApiClientError } from "@/lib/client";
import { addDays, formatLongDate, todayISO } from "@/lib/dates";
import { DateField } from "@/components/ui/DateField";
import type { Task } from "@/lib/types";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { TaskCard } from "./TaskCard";
import { ErrorBanner, iconButtonClass, Spinner } from "@/components/ui";
import { notify } from "@/components/ui/Toast";

export function TaskDetailScreen({ audience }: { audience: "mother" | "child" }) {
  const params = useParams<{ id: string }>();
  const id = params.id;
  if (!id) return <Spinner label="Loading task" />;
  return <TaskDetail id={id} audience={audience} />;
}

export function TaskDetail({ id, audience }: { id: string; audience: "mother" | "child" }) {
  const router = useRouter();
  const [task, setTask] = useState<Task | null>(null);
  const [canReopen, setCanReopen] = useState(false);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copyDate, setCopyDate] = useState("");
  const [copying, setCopying] = useState(false);

  useEffect(() => {
    api<{ task: Task }>(`/api/tasks/${id}`)
      .then((data) => setTask(data.task))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Task not found"));
    if (audience === "child") {
      api<{ childCanReopenTasks: boolean }>("/api/settings")
        .then((data) => setCanReopen(data.childCanReopenTasks))
        .catch(() => undefined);
    }
  }, [id, audience]);

  async function remove() {
    setDeleting(true);
    setError("");
    try {
      await api(`/api/tasks/${id}`, { method: "DELETE" });
      notify("Task has been deleted");
      setDeleting(false);
      setConfirming(false);
      router.push("/mother/tasks");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not delete this task");
      setDeleting(false);
    }
  }

  async function copyTo(date: string) {
    setCopying(true);
    setError("");
    try {
      const data = await api<{ copies: number }>(`/api/tasks/${id}/copy`, { method: "POST", body: JSON.stringify({ dates: [date] }) });
      notify(data.copies ? `Copied to ${formatLongDate(date)}` : "It is already on that day");
      setCopyDate("");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not copy this task");
    } finally {
      setCopying(false);
    }
  }

  if (error && !task) return <ErrorBanner message={error} />;
  if (!task) return <Spinner label="Loading task" />;

  return (
    <div className="space-y-4">
      {audience === "child" ? (
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/child"))}
          className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-3 font-extrabold text-[#3c4454] shadow-sm dark:bg-[#243044] dark:text-[#f4efe6]"
        >
          <ArrowLeft className="h-5 w-5" /> Back
        </button>
      ) : null}
      {audience === "mother" ? (
        <div className="flex flex-wrap gap-2">
          <Link href={`/mother/tasks/${id}/edit`} className={iconButtonClass} aria-label="Edit task" title="Edit">
            <Pencil className="h-5 w-5" />
          </Link>
          <button type="button" onClick={() => setConfirming(true)} className={iconButtonClass} aria-label="Delete task" title="Delete">
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
      ) : null}
      <ErrorBanner message={task ? error : ""} />
      {audience === "mother" ? (
        <section className="flex flex-wrap items-end gap-2 rounded-3xl bg-white p-4 shadow-sm dark:bg-[#243044]">
          <button
            type="button"
            disabled={copying}
            onClick={() => void copyTo(addDays(task.assignedDate > todayISO() ? task.assignedDate : todayISO(), 1))}
            className="inline-flex items-center gap-2 rounded-full bg-[#d7ebff] px-4 py-3 font-extrabold text-[#1d4f86] disabled:opacity-60 dark:bg-[#1f3a5c] dark:text-[#9ec9f5]"
          >
            <Copy className="h-5 w-5" /> Copy to {task.assignedDate >= todayISO() ? "next day" : "tomorrow"}
          </button>
          <div className="min-w-48 flex-1">
            <DateField value={copyDate} onChange={setCopyDate} allowClear />
          </div>
          <button
            type="button"
            disabled={!copyDate || copying}
            onClick={() => void copyTo(copyDate)}
            className="rounded-full bg-[#243044] px-4 py-3 font-extrabold text-white disabled:opacity-50 dark:bg-[#2f6fa8]"
          >
            {copying ? "Copying" : "Copy to this day"}
          </button>
        </section>
      ) : null}
      <TaskCard task={task} audience={audience} canReopen={canReopen} onChange={setTask} />
      <ConfirmDialog
        open={confirming}
        title="Delete this task?"
        body={`“${task.title}” will be removed, including its pictures and PDFs.`}
        confirmLabel="Delete"
        busy={deleting}
        onClose={() => setConfirming(false)}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
