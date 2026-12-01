"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Clock3, Download, Play, Star } from "lucide-react";
import { api, ApiClientError } from "@/lib/client";
import { formatDateTime, formatLongDate } from "@/lib/dates";
import type { Task } from "@/lib/types";
import { downloadAttachments, ImageGallery, PdfList } from "./ImageGallery";
import { SubjectMascot } from "@/components/ui/Characters";
import { Badge, BusyLabel, ErrorBanner, subjectTone } from "@/components/ui";

export function TaskCard({
  task,
  audience,
  canReopen,
  onChange,
}: {
  task: Task;
  audience: "mother" | "child";
  canReopen?: boolean;
  onChange?: (task: Task) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [savingFiles, setSavingFiles] = useState(false);
  const [error, setError] = useState("");
  const images = task.attachments.filter((item) => item.kind === "IMAGE");
  const pdfs = task.attachments.filter((item) => item.kind === "PDF");
  const href = audience === "mother" ? `/mother/tasks/${task.id}` : `/child/tasks/${task.id}`;

  async function update(action: "start" | "complete" | "reopen") {
    setBusy(true);
    setError("");
    try {
      const data = await api<{ task: Task }>(`/api/tasks/${task.id}/complete`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      onChange?.(data.task);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        onChange?.({
          ...task,
          completion: {
            ...task.completion,
            isCompleted: true,
            completedAt: task.completion.completedAt ?? new Date().toISOString(),
          },
        });
        return;
      }
      setError(err instanceof ApiClientError ? err.message : "Could not update this task");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="rounded-[2rem] bg-white p-5 shadow-[0_10px_30px_rgba(120,100,70,0.06)] dark:bg-[#243044] dark:shadow-[0_10px_30px_rgba(0,0,0,0.22)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={subjectTone(task.subject.name)}>{task.subject.name}</Badge>
            <Badge className={task.type === "HOMEWORK" ? "bg-[#d7ebff] text-[#2f6fa8]" : "bg-[#d5f5ea] text-[#1f7a68]"}>
              {task.type === "HOMEWORK" ? "Homework" : "Classwork"}
            </Badge>
            {task.isImportant ? (
              <Badge className="bg-[#fff1c2] text-[#8a6a12]">
                <Star className="h-3.5 w-3.5 fill-[#f6c94a] text-[#f6c94a]" /> Star
              </Badge>
            ) : null}
          </div>
          <h3 className="flex items-start gap-2 text-xl font-extrabold text-slate-900 dark:text-[#f4efe6]">
            {audience === "child" ? <SubjectMascot name={task.subject.name} className="h-12 w-12 shrink-0" /> : null}
            <Link href={href} className="min-w-0 hover:text-sky-700 dark:hover:text-[#9ec9f5]">
              {task.title}
            </Link>
          </h3>
          <p className="text-sm font-semibold text-slate-500 dark:text-[#b7c0ce]">{formatLongDate(task.assignedDate)}</p>
        </div>
        {task.completion.isCompleted ? (
          <Badge className="bg-[#d5f5ea] text-[#1f7a68]">
            <CheckCircle2 className="h-4 w-4" /> {audience === "child" ? "Done" : "Completed"}
          </Badge>
        ) : task.completion.startedAt ? (
          <Badge className="bg-[#d7ebff] text-[#2f6fa8]">
            <Play className="h-4 w-4" /> Started
          </Badge>
        ) : (
          <Badge className="bg-[#ffe4d4] text-[#b86a45]">
            <Clock3 className="h-4 w-4" /> {audience === "child" ? "To do" : "Pending"}
          </Badge>
        )}
      </div>
      {task.description ? (
        <p className="mt-4 whitespace-pre-wrap rounded-2xl bg-slate-50 px-4 py-3 text-slate-700">{task.description}</p>
      ) : null}
      {task.attachments.length > 0 ? (
        <button
          type="button"
          disabled={savingFiles}
          onClick={() => {
            setSavingFiles(true);
            void downloadAttachments(task.attachments).finally(() => setSavingFiles(false));
          }}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#2f6fa8] px-4 py-3 font-extrabold text-white shadow-sm disabled:opacity-60"
        >
          <Download className="h-5 w-5" />
          {savingFiles ? "Saving" : "Download all"}
        </button>
      ) : null}
      <div className="mt-4 space-y-4">
        <ImageGallery images={images} />
        <PdfList files={pdfs} />
      </div>
      {audience === "mother" && task.completion.completedAt ? (
        <p className="mt-4 text-sm font-semibold text-emerald-700">
          Finished {formatDateTime(task.completion.completedAt)}
          {task.completion.childName ? ` by ${task.completion.childName}` : ""}
        </p>
      ) : null}
      <ErrorBanner message={error} />
      {audience === "child" ? (
        <div className="mt-4">
          {!task.completion.isCompleted && !task.completion.startedAt ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => update("start")}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#2f6fa8] px-4 py-4 text-xl font-extrabold text-white shadow-sm transition hover:bg-[#245a8a] disabled:opacity-60"
            >
              <Play className="h-6 w-6" />
              {busy ? <BusyLabel label="Starting" /> : "Start"}
            </button>
          ) : !task.completion.isCompleted ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => update("complete")}
              className="w-full rounded-full bg-[#243044] px-4 py-4 text-xl font-extrabold text-white shadow-sm transition hover:bg-[#1a2433] disabled:opacity-60"
            >
              {busy ? <BusyLabel label="Finishing" /> : "Done"}
            </button>
          ) : canReopen ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => update("reopen")}
              className="rounded-full bg-[#243044] px-4 py-3 font-extrabold text-white shadow-sm disabled:opacity-60"
            >
              {busy ? <BusyLabel label="Reopening" /> : "Reopen task"}
            </button>
          ) : (
            <p className="text-lg font-extrabold text-[#1f7a68]">Yay! All done.</p>
          )}
        </div>
      ) : null}
    </article>
  );
}
