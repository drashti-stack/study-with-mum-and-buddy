"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { api, ApiClientError } from "@/lib/client";
import { todayISO } from "@/lib/dates";
import type { Subject, Task, TaskType } from "@/lib/types";
import { ErrorBanner, Field, inputClass } from "./ui";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

function uploadPath(name: string) {
  const clean = name.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "file";
  return `uploads/${crypto.randomUUID()}-${clean}`;
}

type Preview = { file: File; url: string };

export function EditTaskScreen() {
  const params = useParams<{ id: string }>();
  if (!params.id) return <p className="font-bold text-slate-500">Loading task...</p>;
  return <EditTask id={params.id} />;
}

export function EditTask({ id }: { id: string }) {
  const [task, setTask] = useState<Task | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<{ task: Task }>(`/api/tasks/${id}`)
      .then((data) => setTask(data.task))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Task not found"));
  }, [id]);
  if (error) return <ErrorBanner message={error} />;
  if (!task) return <p className="font-bold text-slate-500">Loading task...</p>;
  return <TaskForm task={task} />;
}

export function TaskForm({ task }: { task?: Task }) {
  const router = useRouter();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [type, setType] = useState<TaskType>(task?.type ?? "HOMEWORK");
  const [subjectId, setSubjectId] = useState(task?.subject.id ?? "");
  const [assignedDate, setAssignedDate] = useState(task?.assignedDate ?? todayISO());
  const [isImportant, setIsImportant] = useState(task?.isImportant ?? false);
  const [images, setImages] = useState<Preview[]>([]);
  const [pdfs, setPdfs] = useState<File[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [useBlob, setUseBlob] = useState(false);
  const [uploadReady, setUploadReady] = useState(false);

  useEffect(() => {
    api<{ subjects: Subject[] }>("/api/subjects")
      .then((data) => {
        setSubjects(data.subjects);
        setSubjectId((current) => current || data.subjects[0]?.id || "");
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load subjects"));
    api<{ blob: boolean }>("/api/uploads/config")
      .then((data) => setUseBlob(data.blob))
      .catch(() => setUseBlob(false))
      .finally(() => setUploadReady(true));
  }, []);

  const previews = useRef<Preview[]>([]);
  useEffect(() => {
    previews.current = images;
  }, [images]);
  useEffect(() => {
    return () => previews.current.forEach((image) => URL.revokeObjectURL(image.url));
  }, []);

  const existing = useMemo(
    () => (task?.attachments ?? []).filter((item) => !removed.includes(item.id)),
    [task, removed],
  );

  function addImages(list: FileList | null) {
    if (!list) return;
    const next = [...images];
    const problems: string[] = [];
    for (const file of Array.from(list)) {
      if (!IMAGE_TYPES.includes(file.type)) {
        problems.push(`${file.name} is not a JPG, PNG, WEBP, or GIF`);
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        problems.push(`${file.name} is larger than 5 MB`);
        continue;
      }
      next.push({ file, url: URL.createObjectURL(file) });
    }
    const keptImages = existing.filter((item) => item.kind === "IMAGE").length;
    if (keptImages + next.length > 8) {
      problems.push("You can attach up to 8 images");
      setError(problems[0] ?? "");
      return;
    }
    setImages(next);
    setError(problems[0] ?? "");
  }

  function addPdfs(list: FileList | null) {
    if (!list) return;
    const next = [...pdfs];
    for (const file of Array.from(list)) {
      if (file.type !== "application/pdf") {
        setError(`${file.name} must be a PDF`);
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setError(`${file.name} is larger than 10 MB`);
        return;
      }
      next.push(file);
    }
    const kept = existing.filter((item) => item.kind === "PDF").length;
    if (kept + next.length > 3) {
      setError("You can attach up to 3 PDFs");
      return;
    }
    setPdfs(next);
    setError("");
  }

  async function putFiles(form: FormData) {
    if (!useBlob) {
      images.forEach((image) => form.append("images", image.file));
      pdfs.forEach((pdf) => form.append("pdfs", pdf));
      return;
    }
    const stored: { pathname: string; name: string; kind: "IMAGE" | "PDF" }[] = [];
    for (const image of images) {
      const blob = await upload(uploadPath(image.file.name), image.file, {
        access: "private",
        handleUploadUrl: "/api/uploads/blob",
        contentType: image.file.type || "image/jpeg",
        multipart: image.file.size > 4 * 1024 * 1024,
      });
      stored.push({ pathname: blob.pathname, name: image.file.name, kind: "IMAGE" });
    }
    for (const pdf of pdfs) {
      const blob = await upload(uploadPath(pdf.name), pdf, {
        access: "private",
        handleUploadUrl: "/api/uploads/blob",
        contentType: "application/pdf",
        multipart: pdf.size > 4 * 1024 * 1024,
      });
      stored.push({ pathname: blob.pathname, name: pdf.name, kind: "PDF" });
    }
    if (stored.length > 0) form.set("stored", JSON.stringify(stored));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setFields({});
    try {
      if (!task) {
        const form = new FormData();
        form.set("title", title);
        form.set("description", description);
        form.set("type", type);
        form.set("subjectId", subjectId);
        form.set("assignedDate", assignedDate);
        form.set("isImportant", String(isImportant));
        await putFiles(form);
        const data = await api<{ task: Task }>("/api/tasks", { method: "POST", body: form });
        router.push(`/mother/tasks/${data.task.id}`);
        router.refresh();
        return;
      }
      const data = await api<{ task: Task }>(`/api/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ title, description, type, subjectId, assignedDate, isImportant }),
      });
      for (const id of removed) {
        await api(`/api/tasks/${task.id}/attachments/${id}`, { method: "DELETE" });
      }
      if (images.length || pdfs.length) {
        const form = new FormData();
        await putFiles(form);
        await api(`/api/tasks/${task.id}/attachments`, { method: "POST", body: form });
      }
      router.push(`/mother/tasks/${data.task.id}`);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
        setFields(err.fields ?? {});
      } else {
        setError(err instanceof Error ? err.message : "Could not save this task");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5 rounded-3xl bg-white p-5 shadow-sm md:p-6">
      <ErrorBanner message={error} />
      <Field label="Task title" error={fields.title}>
        <input className={inputClass} value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={160} />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Task type" error={fields.type}>
          <select className={inputClass} value={type} onChange={(event) => setType(event.target.value as TaskType)}>
            <option value="HOMEWORK">Homework</option>
            <option value="CLASSWORK">Classwork</option>
          </select>
        </Field>
        <Field label="Subject" error={fields.subjectId}>
          <select className={inputClass} value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Assigned date" error={fields.assignedDate}>
        <input className={inputClass} type="date" value={assignedDate} onChange={(event) => setAssignedDate(event.target.value)} required />
      </Field>
      <Field label="Notes / instructions" error={fields.description}>
        <textarea className={`${inputClass} min-h-36`} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={8000} />
      </Field>
      <label className="flex items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 font-bold text-amber-900">
        <input type="checkbox" checked={isImportant} onChange={(event) => setIsImportant(event.target.checked)} className="h-5 w-5" />
        Important for exam
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Images">
          <input className={inputClass} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={(event) => addImages(event.target.files)} />
        </Field>
        <Field label="PDF documents">
          <input className={inputClass} type="file" accept="application/pdf" multiple onChange={(event) => addPdfs(event.target.files)} />
        </Field>
      </div>
      {existing.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-bold text-slate-700">Already attached</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {existing.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 p-2">
                {item.kind === "IMAGE" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.url} alt={item.fileName} className="aspect-video w-full rounded-xl object-cover" />
                ) : (
                  <p className="truncate px-1 py-6 text-center text-sm font-bold">{item.fileName}</p>
                )}
                <button type="button" className="mt-2 w-full text-sm font-bold text-rose-600" onClick={() => setRemoved((ids) => [...ids, item.id])}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {images.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((image) => (
            <div key={image.url} className="rounded-2xl border border-slate-200 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt={image.file.name} className="aspect-video w-full rounded-xl object-cover" />
              <button
                type="button"
                className="mt-2 w-full text-sm font-bold text-rose-600"
                onClick={() => {
                  URL.revokeObjectURL(image.url);
                  setImages((current) => current.filter((item) => item.url !== image.url));
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      ) : null}
      {pdfs.length > 0 ? (
        <ul className="space-y-2 text-sm font-semibold text-slate-700">
          {pdfs.map((pdf) => (
            <li key={`${pdf.name}-${pdf.size}`} className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3 py-2">
              <span className="min-w-0 truncate">{pdf.name}</span>
              <button type="button" className="text-rose-600" onClick={() => setPdfs((current) => current.filter((item) => item !== pdf))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <button type="submit" disabled={saving || !uploadReady} className="rounded-full bg-[#7eb6ea] px-5 py-3 font-extrabold text-white disabled:opacity-60">
        {saving ? "Saving..." : task ? "Save changes" : "Create task"}
      </button>
    </form>
  );
}
