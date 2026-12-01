"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { api, ApiClientError } from "@/lib/client";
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

  if (error && !task) return <ErrorBanner message={error} />;
  if (!task) return <Spinner label="Loading task" />;

  return (
    <div className="space-y-4">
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
