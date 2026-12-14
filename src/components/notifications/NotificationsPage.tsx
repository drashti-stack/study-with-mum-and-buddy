"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { announceNotificationsChanged, api, NOTIFICATIONS_CHANGED } from "@/lib/client";
import { formatDateTime } from "@/lib/dates";
import type { AppNotification } from "@/lib/types";
import { buttonClass, EmptyState, PageBanner, Spinner } from "@/components/ui";

export function NotificationsPage({ audience }: { audience: "mother" | "child" }) {
  const router = useRouter();
  const [notes, setNotes] = useState<AppNotification[] | null>(null);

  useEffect(() => {
    function load() {
      api<{ notifications: AppNotification[] }>("/api/notifications")
        .then((data) => setNotes(data.notifications))
        .catch(() => setNotes((current) => current ?? []));
    }
    load();
    window.addEventListener(NOTIFICATIONS_CHANGED, load);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, load);
  }, []);

  async function open(note: AppNotification) {
    if (!note.readAt) {
      setNotes((current) => current?.map((item) => (item.id === note.id ? { ...item, readAt: new Date().toISOString() } : item)) ?? null);
      await api("/api/notifications", { method: "POST", body: JSON.stringify({ id: note.id }) }).catch(() => undefined);
      announceNotificationsChanged();
    }
    if (note.taskId) router.push(audience === "mother" ? `/mother/tasks/${note.taskId}` : `/child/tasks/${note.taskId}`);
  }

  async function readAll() {
    setNotes((current) => current?.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })) ?? null);
    await api("/api/notifications", { method: "POST", body: JSON.stringify({ all: true }) }).catch(() => undefined);
    announceNotificationsChanged();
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
          <button type="button" onClick={readAll} className="rounded-2xl bg-white px-4 py-2 font-bold text-[#3c4454] shadow-sm dark:bg-[#243044] dark:text-[#f4efe6]">
            Mark all read
          </button>
        </div>
      )}
      {notes.length === 0 ? <EmptyState title="All quiet" body="New homework, exam tasks, and completions will show up here." /> : null}
      <ul className="space-y-3">
        {notes.map((note) => (
          <li key={note.id}>
            <button type="button" onClick={() => open(note)} className={`w-full rounded-3xl px-4 py-4 text-left shadow-sm ${note.readAt ? "bg-white text-[#3c4454] dark:bg-[#243044] dark:text-[#f4efe6]" : "bg-amber-50 text-[#3c4454] dark:bg-[#3a3424] dark:text-[#fff1c2]"}`}>
              <p className="font-extrabold">{note.title}</p>
              <p className="text-slate-600 dark:text-[#d5deea]">{note.body}</p>
              <p className="mt-1 text-sm font-semibold text-slate-400 dark:text-[#9aa5b5]">{formatDateTime(note.createdAt)}</p>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
