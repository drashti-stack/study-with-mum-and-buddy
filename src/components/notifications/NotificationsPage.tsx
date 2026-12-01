"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { formatDateTime } from "@/lib/dates";
import type { AppNotification } from "@/lib/types";
import { buttonClass, EmptyState, PageBanner, Spinner } from "@/components/ui";

export function NotificationsPage({ audience }: { audience: "mother" | "child" }) {
  const router = useRouter();
  const [notes, setNotes] = useState<AppNotification[] | null>(null);

  useEffect(() => {
    api<{ notifications: AppNotification[] }>("/api/notifications")
      .then((data) => setNotes(data.notifications))
      .catch(() => setNotes([]));
  }, []);

  async function open(note: AppNotification) {
    if (!note.readAt) {
      await api("/api/notifications", { method: "POST", body: JSON.stringify({ id: note.id }) });
      setNotes((current) => current?.map((item) => (item.id === note.id ? { ...item, readAt: new Date().toISOString() } : item)) ?? null);
    }
    if (note.taskId) router.push(audience === "mother" ? `/mother/tasks/${note.taskId}` : `/child/tasks/${note.taskId}`);
  }

  async function readAll() {
    await api("/api/notifications", { method: "POST", body: JSON.stringify({ all: true }) });
    setNotes((current) => current?.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })) ?? null);
  }

  if (!notes) return <Spinner />;
  return (
    <div className="space-y-4">
      {audience === "mother" ? (
        <PageBanner title="Notifications" body="Homework, star work, and finished tasks land here.">
          <button type="button" onClick={readAll} className={buttonClass}>
            Mark all read
          </button>
        </PageBanner>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-extrabold">Notifications</h1>
          <button type="button" onClick={readAll} className="rounded-2xl bg-white px-4 py-2 font-bold shadow-sm">
            Mark all read
          </button>
        </div>
      )}
      {notes.length === 0 ? <EmptyState title="All quiet" body="New homework, exam tasks, and completions will show up here." /> : null}
      <ul className="space-y-3">
        {notes.map((note) => (
          <li key={note.id}>
            <button type="button" onClick={() => open(note)} className={`w-full rounded-3xl px-4 py-4 text-left shadow-sm ${note.readAt ? "bg-white" : "bg-amber-50"}`}>
              <p className="font-extrabold">{note.title}</p>
              <p className="text-slate-600">{note.body}</p>
              <p className="mt-1 text-sm font-semibold text-slate-400">{formatDateTime(note.createdAt)}</p>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
