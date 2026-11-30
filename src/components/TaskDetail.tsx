"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, ApiClientError } from "@/lib/client";
import type { Task } from "@/lib/types";
import { TaskCard } from "./TaskCard";
import { ErrorBanner, Spinner } from "./ui";

export function TaskDetailScreen({ audience }: { audience: "mother" | "child" }) {
  const params = useParams<{ id: string }>();
  const id = params.id;
  if (!id) return <p className="font-bold text-slate-500">Loading task...</p>;
  return <TaskDetail id={id} audience={audience} />;
}

export function TaskDetail({ id, audience }: { id: string; audience: "mother" | "child" }) {
  const router = useRouter();
  const [task, setTask] = useState<Task | null>(null);
  const [canReopen, setCanReopen] = useState(false);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);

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
    setError("");
    try {
      await api(`/api/tasks/${id}`, { method: "DELETE" });
      router.push("/mother/tasks");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not delete this task");
    }
  }

  if (error && !task) return <ErrorBanner message={error} />;
  if (!task) return <Spinner label="Loading task" />;

  return (
    <div className="space-y-4">
      {audience === "mother" ? (
        <div className="flex flex-wrap gap-2">
          <Link href={`/mother/tasks/${id}/edit`} className="rounded-full bg-[#243044] px-4 py-3 font-extrabold text-white shadow-sm transition hover:bg-[#1a2433]">
            Edit
          </Link>
          {confirming ? (
            <>
              <button type="button" onClick={remove} className="rounded-full bg-[#243044] px-4 py-3 font-extrabold text-white shadow-sm">
                Confirm delete
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="rounded-full bg-[#243044] px-4 py-3 font-extrabold text-white shadow-sm">
                Cancel
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="rounded-full bg-[#243044] px-4 py-3 font-extrabold text-white shadow-sm">
              Delete
            </button>
          )}
        </div>
      ) : null}
      <ErrorBanner message={task ? error : ""} />
      <TaskCard task={task} audience={audience} canReopen={canReopen} onChange={setTask} />
    </div>
  );
}
