"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Clock3, Download, Paperclip, Pause, Play, RotateCcw, Send, Star, ThumbsUp, Timer, Undo2, X } from "lucide-react";
import { api, ApiClientError } from "@/lib/client";
import { formatDateTime, todayISO } from "@/lib/dates";
import { compressPhoto } from "@/lib/image";
import type { Task } from "@/lib/types";
import { downloadAttachments, ImageGallery, PdfList } from "./ImageGallery";
import { TaskDate } from "@/components/tasks/TaskDate";
import { TaskTimer, timeTaken } from "./TaskTimer";
import { SubjectMascot } from "@/components/ui/Characters";
import { celebrate } from "@/components/ui/Celebration";
import { ReadAloud } from "@/components/ui/ReadAloud";
import { Badge, BusyLabel, ErrorBanner, subjectTone } from "@/components/ui";

const CHEERS = ["Great job!", "Well done!", "You did it!", "Super star!", "Brilliant!"];

type Status = "todo" | "doing" | "done";

// Big, colourful status for the child, so it can be read without reading words.
const CHILD_STATUS: Record<Status, { border: string; badge: string; label: string }> = {
  todo: { border: "border-l-[#e08a5c]", badge: "bg-[#ffe4d4] text-[#9a4e2d] dark:bg-[#4a2f24] dark:text-[#ffb48a]", label: "To do" },
  doing: { border: "border-l-[#2f6fa8]", badge: "bg-[#d7ebff] text-[#1d4f86] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]", label: "Doing" },
  done: { border: "border-l-[#2f8a6f]", badge: "bg-[#d5f5ea] text-[#1f7a68] dark:bg-[#1f4038] dark:text-[#7fd6b4]", label: "Done" },
};

export function TaskCard({
  task,
  audience,
  canReopen,
  compact,
  onChange,
}: {
  task: Task;
  audience: "mother" | "child";
  canReopen?: boolean;
  /** In a list: files open on the task's own page instead of filling the card. */
  compact?: boolean;
  onChange?: (task: Task) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [acting, setActing] = useState<string | null>(null);
  const [savingFiles, setSavingFiles] = useState(false);
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
  const [redoOpen, setRedoOpen] = useState(false);
  const [redoNote, setRedoNote] = useState("");
  const images = task.attachments.filter((item) => item.kind === "IMAGE");
  const pdfs = task.attachments.filter((item) => item.kind === "PDF");
  const href = audience === "mother" ? `/mother/tasks/${task.id}` : `/child/tasks/${task.id}`;
  const status: Status = task.completion.isCompleted ? "done" : task.completion.startedAt ? "doing" : "todo";
  const child = audience === "child";
  // Same rule as the server: a task marked done today can always be undone.
  const doneToday = task.completion.completedAt != null && todayISO(new Date(task.completion.completedAt)) === todayISO();
  const canUndo = canReopen || doneToday;
  const filesHere = !(child && compact);
  const took = timeTaken(task.completion.startedAt, task.completion.completedAt, task.completion.pausedSeconds);
  const paused = status === "doing" && task.completion.pausedAt != null;

  useEffect(() => {
    return () => {
      if (photo) URL.revokeObjectURL(photo.url);
    };
  }, [photo]);

  async function send(action: "start" | "stop" | "pause" | "resume" | "complete" | "reopen") {
    setBusy(true);
    setActing(action);
    setError("");
    try {
      let body: BodyInit;
      if (action === "complete") {
        if (!photo) throw new Error("Take a photo of your finished work first");
        const form = new FormData();
        form.set("action", "complete");
        form.set("photo", photo.file);
        body = form;
      } else {
        body = JSON.stringify({ action });
      }
      const data = await api<{ task: Task }>(`/api/tasks/${task.id}/complete`, { method: "POST", body });
      if (action === "complete") {
        setPhoto(null);
        celebrate(CHEERS[task.title.length % CHEERS.length]);
      }
      onChange?.(data.task);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setPhoto(null);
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
      setError(err instanceof Error ? err.message : "Could not update this task");
    } finally {
      setBusy(false);
    }
  }

  async function review(decision: "approve" | "redo") {
    setBusy(true);
    setError("");
    try {
      const data = await api<{ task: Task }>(`/api/tasks/${task.id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, note: decision === "redo" ? redoNote : "" }),
      });
      setRedoOpen(false);
      setRedoNote("");
      onChange?.(data.task);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  async function takePhoto(files: FileList | null) {
    const file = files?.[0];
    if (camera.current) camera.current.value = "";
    if (!file) return;
    setError("");
    setPreparing(true);
    try {
      const small = await compressPhoto(file);
      setPhoto({ file: small, url: URL.createObjectURL(small) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "That photo could not be used. Please try again.");
    } finally {
      setPreparing(false);
    }
  }

  const readText = [`${task.subject.name} ${task.type === "HOMEWORK" ? "homework" : "classwork"}.`, task.title, task.description].filter(Boolean).join(". ");

  return (
    <article
      className={`rounded-[2rem] bg-white shadow-[0_10px_30px_rgba(120,100,70,0.06)] dark:bg-[#243044] dark:shadow-[0_10px_30px_rgba(0,0,0,0.22)] ${
        child ? `border-l-[6px] p-4 sm:p-5 ${CHILD_STATUS[status].border}` : "p-5"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className={`space-y-2 ${child ? "w-full" : ""}`}>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={subjectTone(task.subject.name)}>{task.subject.name}</Badge>
            <Badge className={task.type === "HOMEWORK" ? "bg-[#d7ebff] text-[#2f6fa8] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]" : "bg-[#d5f5ea] text-[#1f7a68] dark:bg-[#1f4038] dark:text-[#7fd6b4]"}>
              {task.type === "HOMEWORK" ? "Homework" : "Classwork"}
            </Badge>
            {task.isImportant ? (
              <Badge className="bg-[#fff1c2] text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]">
                <Star className="h-3.5 w-3.5 fill-[#f6c94a] text-[#f6c94a]" /> {task.exam ? task.exam.name : "Star"}
              </Badge>
            ) : null}
            {task.timerMinutes ? (
              <Badge className="bg-[#ece4ff] text-[#6d56b0] dark:bg-[#352c52] dark:text-[#c7b8f5]">
                <Timer className="h-3.5 w-3.5" /> {task.timerMinutes} min
              </Badge>
            ) : null}
          </div>
          <h3 className="flex items-center gap-2 text-xl font-extrabold leading-snug text-slate-900 dark:text-[#f4efe6]">
            {child ? <SubjectMascot name={task.subject.name} className="h-11 w-11 shrink-0" /> : null}
            <Link href={href} className="min-w-0 break-words hover:text-sky-700 dark:hover:text-[#9ec9f5]">
              {task.title}
            </Link>
          </h3>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-500 dark:text-[#b7c0ce]"><TaskDate task={task} />
            </p>
            {child ? (
              <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-extrabold ${CHILD_STATUS[status].badge}`}>
                {status === "done" ? <CheckCircle2 className="h-5 w-5" /> : status === "doing" ? <Play className="h-5 w-5" /> : <Clock3 className="h-5 w-5" />}
                {CHILD_STATUS[status].label}
              </span>
            ) : null}
          </div>
        </div>
        {child ? null : task.completion.isCompleted ? (
          <Badge className="bg-[#d5f5ea] text-[#1f7a68] dark:bg-[#1f4038] dark:text-[#7fd6b4]">
            <CheckCircle2 className="h-4 w-4" /> Completed
          </Badge>
        ) : task.completion.pausedAt ? (
          <Badge className="bg-[#fff1c2] text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]">
            <Pause className="h-4 w-4" /> Paused
          </Badge>
        ) : task.completion.startedAt ? (
          <Badge className="bg-[#d7ebff] text-[#2f6fa8] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]">
            <Play className="h-4 w-4" /> Started
          </Badge>
        ) : (
          <Badge className="bg-[#ffe4d4] text-[#b86a45] dark:bg-[#4a2f24] dark:text-[#ffb48a]">
            <Clock3 className="h-4 w-4" /> Pending
          </Badge>
        )}
      </div>
      {task.description ? (
        <div className="mt-3 rounded-2xl bg-slate-50 px-4 py-3 text-slate-700 dark:bg-[#1e2940] dark:text-[#e6ebf2]">
          <p className={`whitespace-pre-wrap break-words ${compact && child ? "line-clamp-4" : ""}`}>{task.description}</p>
        </div>
      ) : null}
      {child ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <ReadAloud text={readText} />
          {!filesHere && task.attachments.length > 0 ? (
            <Link href={href} className="inline-flex items-center gap-2 rounded-full bg-[#d7ebff] px-4 py-3 font-extrabold text-[#1d4f86] shadow-sm dark:bg-[#1f3a5c] dark:text-[#9ec9f5]">
              <Paperclip className="h-5 w-5" /> {task.attachments.length === 1 ? "1 file" : `${task.attachments.length} files`}
            </Link>
          ) : null}
        </div>
      ) : null}
      {filesHere && task.attachments.length > 0 ? (
        <button
          type="button"
          disabled={savingFiles}
          onClick={() => {
            setSavingFiles(true);
            void downloadAttachments(task.attachments).finally(() => setSavingFiles(false));
          }}
          className="mt-4 ml-0 inline-flex items-center gap-2 rounded-full bg-[#2f6fa8] px-4 py-3 font-extrabold text-white shadow-sm disabled:opacity-60 sm:ml-2"
        >
          <Download className="h-5 w-5" />
          {savingFiles ? "Saving" : "Download all"}
        </button>
      ) : null}
      {filesHere ? (
        <div className="mt-4 space-y-4">
          <ImageGallery images={images} />
          <PdfList files={pdfs} />
        </div>
      ) : null}
      {task.completion.reviewStatus === "REDO" && !task.completion.isCompleted ? (
        <div className="mt-4 rounded-3xl border-2 border-[#ffb48a] bg-[#fff4ec] p-4 text-[#9a4e2d] dark:bg-[#3a2a24] dark:text-[#ffcfb0]">
          <p className="flex items-center gap-2 text-lg font-extrabold">
            <Undo2 className="h-5 w-5" /> {child ? "Mum asked you to do this again" : "You asked for a redo"}
          </p>
          {task.completion.reviewNote ? <p className="mt-1 text-lg font-bold">“{task.completion.reviewNote}”</p> : null}
          {child ? <ReadAloud text={`Mum says: ${task.completion.reviewNote || "please do this again"}`} label="Hear it" className="mt-3" /> : null}
        </div>
      ) : null}
      {task.completion.reviewStatus === "APPROVED" && task.completion.isCompleted ? (
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#d8f3c8] px-4 py-2 font-extrabold text-[#3d6b24] dark:bg-[#24402f] dark:text-[#9be07a]">
          <ThumbsUp className="h-5 w-5" /> {child ? "Mum says it looks good!" : "You said it looks good"}
        </p>
      ) : null}
      {child && status === "doing" && task.completion.startedAt ? (
        <TaskTimer
          startedAt={task.completion.startedAt}
          minutes={task.timerMinutes}
          pausedAt={task.completion.pausedAt}
          pausedSeconds={task.completion.pausedSeconds}
        />
      ) : null}
      {audience === "mother" && task.completion.startedAt ? (
        <p className="mt-4 text-sm font-semibold text-[#2f6fa8] dark:text-[#9ec9f5]">
          Started {formatDateTime(task.completion.startedAt)}
          {task.completion.childName ? ` by ${task.completion.childName}` : ""}
          {!task.completion.isCompleted && task.completion.pausedAt ? ` · paused since ${formatDateTime(task.completion.pausedAt)}` : ""}
        </p>
      ) : null}
      {audience === "mother" && task.completion.completedAt ? (
        <p className={`${task.completion.startedAt ? "mt-1" : "mt-4"} text-sm font-semibold text-emerald-700 dark:text-[#7fd6b4]`}>
          Finished {formatDateTime(task.completion.completedAt)}
          {task.completion.childName ? ` by ${task.completion.childName}` : ""}
          {took ? ` · took ${took}` : ""}
          {task.timerMinutes ? ` (time set: ${task.timerMinutes} min)` : ""}
        </p>
      ) : null}
      {task.proofPhotos.length > 0 ? (
        <div className="mt-4 space-y-2 rounded-3xl bg-[#d5f5ea]/60 p-3 dark:bg-[#1e2940]">
          <p className="flex items-center gap-2 text-sm font-extrabold text-[#1f7a68] dark:text-[#7fd6b4]">
            <Camera className="h-4 w-4" />
            {child ? "Your photo for Mum" : `Photo of the finished work${task.completion.childName ? ` from ${task.completion.childName}` : ""}`}
          </p>
          <ImageGallery images={task.proofPhotos} />
        </div>
      ) : null}
      {audience === "mother" && task.completion.isCompleted && task.proofPhotos.length > 0 && task.completion.reviewStatus !== "APPROVED" ? (
        <div className="mt-4 space-y-3">
          {redoOpen ? (
            <div className="space-y-2 rounded-3xl bg-[#fff4ec] p-3 dark:bg-[#3a2a24]">
              <label className="block text-sm font-extrabold text-[#9a4e2d] dark:text-[#ffcfb0]" htmlFor={`redo-${task.id}`}>
                What should be fixed?
              </label>
              <textarea
                id={`redo-${task.id}`}
                className="w-full rounded-2xl border border-[#eadfce] bg-white px-4 py-3 text-[#3c4454] dark:border-[#3a465c] dark:bg-[#1e2940] dark:text-[#f4efe6]"
                maxLength={300}
                rows={2}
                value={redoNote}
                placeholder="Line 3 is messy, please write it again."
                onChange={(event) => setRedoNote(event.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={() => void review("redo")} className="inline-flex items-center gap-2 rounded-full bg-[#e08a5c] px-4 py-3 font-extrabold text-white disabled:opacity-60">
                  <Undo2 className="h-5 w-5" /> {busy ? "Sending" : "Send back"}
                </button>
                <button type="button" disabled={busy} onClick={() => setRedoOpen(false)} className="rounded-full bg-[#f3efe8] px-4 py-3 font-extrabold text-[#243044] dark:bg-[#2c3850] dark:text-[#f4efe6]">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => void review("approve")} className="inline-flex items-center gap-2 rounded-full bg-[#2f8a6f] px-4 py-3 font-extrabold text-white disabled:opacity-60">
                <ThumbsUp className="h-5 w-5" /> Looks good
              </button>
              <button type="button" disabled={busy} onClick={() => setRedoOpen(true)} className="inline-flex items-center gap-2 rounded-full bg-[#ffe4d4] px-4 py-3 font-extrabold text-[#9a4e2d] dark:bg-[#4a2f24] dark:text-[#ffb48a]">
                <Undo2 className="h-5 w-5" /> Ask to redo
              </button>
            </div>
          )}
        </div>
      ) : null}
      <ErrorBanner message={error} />
      {child ? (
        <div className="mt-4">
          <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(event) => void takePhoto(event.target.files)} />
          {status === "todo" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void send("start")}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#2f6fa8] px-4 py-4 text-xl font-extrabold text-white shadow-sm transition hover:bg-[#245a8a] disabled:opacity-60"
            >
              <Play className="h-6 w-6" />
              {busy ? <BusyLabel label="Starting" /> : "Start"}
            </button>
          ) : status === "doing" && photo ? (
            <div className="space-y-3 rounded-3xl bg-[#fff8ee] p-3 dark:bg-[#1e2940]">
              <p className="text-lg font-extrabold text-[#3c4454] dark:text-[#f4efe6]">Is this your finished work?</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt="Your finished work" className="max-h-72 w-full rounded-2xl object-contain" />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => camera.current?.click()}
                  className="flex items-center justify-center gap-2 rounded-full bg-white px-4 py-4 text-lg font-extrabold text-[#3c4454] shadow-sm disabled:opacity-60 dark:bg-[#2c3850] dark:text-[#f4efe6]"
                >
                  <Camera className="h-6 w-6" /> Again
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void send("complete")}
                  className="flex items-center justify-center gap-2 rounded-full bg-[#2f8a6f] px-4 py-4 text-lg font-extrabold text-white shadow-sm disabled:opacity-60"
                >
                  <Send className="h-6 w-6" />
                  {busy ? <BusyLabel label="Sending" /> : "Done!"}
                </button>
              </div>
            </div>
          ) : paused ? (
            <div className="space-y-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void send("resume")}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#2f6fa8] px-4 py-4 text-xl font-extrabold text-white shadow-sm transition hover:bg-[#245a8a] disabled:opacity-60"
              >
                <Play className="h-6 w-6" />
                {busy ? <BusyLabel label="Going again" /> : "Carry on"}
              </button>
              <button
                type="button"
                disabled={busy || preparing}
                onClick={() => camera.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-3 text-lg font-extrabold text-[#3c4454] shadow-sm disabled:opacity-60 dark:bg-[#2c3850] dark:text-[#f4efe6]"
              >
                <Camera className="h-5 w-5" />
                {preparing ? <BusyLabel label="Getting photo" /> : "Done? Take a photo"}
              </button>
            </div>
          ) : status === "doing" ? (
            <div className="space-y-2">
              <button
                type="button"
                disabled={busy || preparing}
                onClick={() => camera.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#243044] px-4 py-4 text-xl font-extrabold text-white shadow-sm transition hover:bg-[#1a2433] disabled:opacity-60 dark:bg-[#2f8a6f]"
              >
                <Camera className="h-6 w-6" />
                {preparing ? <BusyLabel label="Getting photo" /> : "Done? Take a photo"}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy || preparing}
                  onClick={() => void send("pause")}
                  className="flex items-center justify-center gap-2 rounded-full bg-[#fff1c2] px-4 py-3 text-lg font-extrabold text-[#8a6a12] shadow-sm disabled:opacity-60 dark:bg-[#3d3420] dark:text-[#f6d77a]"
                >
                  <Pause className="h-5 w-5" />
                  {busy && acting === "pause" ? <BusyLabel label="Pausing" /> : "Pause"}
                </button>
                <button
                  type="button"
                  disabled={busy || preparing}
                  onClick={() => void send("stop")}
                  className="flex items-center justify-center gap-2 rounded-full bg-[#f3efe8] px-4 py-3 text-lg font-extrabold text-[#3c4454] shadow-sm disabled:opacity-60 dark:bg-[#2c3850] dark:text-[#f4efe6]"
                >
                  <X className="h-5 w-5" />
                  {busy && acting === "stop" ? <BusyLabel label="Stopping" /> : "Start later"}
                </button>
              </div>
            </div>
          ) : canUndo ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-lg font-extrabold text-[#1f7a68] dark:text-[#7fd6b4]">Yay! All done.</p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void send("reopen")}
                className="inline-flex items-center gap-2 rounded-full bg-[#fff1c2] px-4 py-3 font-extrabold text-[#8a6a12] shadow-sm disabled:opacity-60 dark:bg-[#3d3420] dark:text-[#f6d77a]"
              >
                <RotateCcw className="h-5 w-5" />
                {busy ? <BusyLabel label="Opening" /> : "Oops, not done yet"}
              </button>
            </div>
          ) : (
            <p className="text-lg font-extrabold text-[#1f7a68] dark:text-[#7fd6b4]">Yay! All done.</p>
          )}
        </div>
      ) : null}
    </article>
  );
}
