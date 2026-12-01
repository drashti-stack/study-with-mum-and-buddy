"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Trash2 } from "lucide-react";
import { upload } from "@vercel/blob/client";
import { api, ApiClientError } from "@/lib/client";
import { todayISO } from "@/lib/dates";
import type { Subject, Task, TaskType } from "@/lib/types";
import { MenuSelect } from "@/components/ui/MenuSelect";
import { DateField } from "@/components/ui/DateField";
import { buttonClass, ErrorBanner, Field, iconButtonClass, inputClass, PageBanner, Spinner } from "@/components/ui";
import { notify } from "@/components/ui/Toast";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

function uploadPath(name: string) {
  const clean = name.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "file";
  return `uploads/${crypto.randomUUID()}-${clean}`;
}

type Preview = { file: File; url: string };

export function NewTaskScreen() {
  const draft = useSearchParams().get("n") ?? "new";
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageBanner title="New task" body="Give it a name, a day, and any pictures or notes." />
      <TaskForm key={draft} />
    </div>
  );
}

export function EditTaskScreen() {
  const params = useParams<{ id: string }>();
  if (!params.id) return <Spinner label="Loading task" />;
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
  if (!task) return <Spinner label="Loading task" />;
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
  const [fileEpoch, setFileEpoch] = useState(0);
  const subjectsRef = useRef<Subject[]>([]);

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

  useEffect(() => {
    subjectsRef.current = subjects;
  }, [subjects]);

  useEffect(() => {
    if (task) return;
    setTitle("");
    setDescription("");
    setType("HOMEWORK");
    setSubjectId(subjectsRef.current[0]?.id ?? "");
    setAssignedDate(todayISO());
    setIsImportant(false);
    setImages((current) => {
      current.forEach((image) => URL.revokeObjectURL(image.url));
      return [];
    });
    setPdfs([]);
    setRemoved([]);
    setFields({});
    setError("");
    setFileEpoch((value) => value + 1);
  }, [task]);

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
      const imageLimit = useBlob ? 5 * 1024 * 1024 : 4 * 1024 * 1024;
      if (file.size > imageLimit) {
        problems.push(`${file.name} is larger than ${useBlob ? 5 : 4} MB`);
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
      const pdfLimit = useBlob ? 10 * 1024 * 1024 : 4 * 1024 * 1024;
      if (file.size > pdfLimit) {
        setError(`${file.name} is larger than ${useBlob ? 10 : 4} MB`);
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
        notify("Task has been created");
        setSaving(false);
        router.push(`/mother/tasks/${data.task.id}`);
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
      notify("Task has been updated");
      setSaving(false);
      router.push(`/mother/tasks/${data.task.id}`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
        setFields(err.fields ?? {});
      } else {
        setError(err instanceof Error ? err.message : "Could not save this task");
      }
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} autoComplete="off" className="space-y-5 rounded-[2rem] bg-white p-5 shadow-[0_16px_40px_rgba(90,140,190,0.1)] md:p-6">
      {saving ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#fff6ea]/80 p-6 backdrop-blur-[2px]">
          <Spinner label={task ? "Saving the changes" : "Creating the task"} />
        </div>
      ) : null}
      <ErrorBanner message={error} />
      <Field label="Task title" error={fields.title}>
        <input className={inputClass} value={title} autoComplete="off" onChange={(event) => setTitle(event.target.value)} required maxLength={160} />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Task type" error={fields.type}>
          <MenuSelect
            label="Task type"
            value={type}
            onChange={(value) => setType(value as TaskType)}
            options={[
              { value: "HOMEWORK", label: "Homework" },
              { value: "CLASSWORK", label: "Classwork" },
            ]}
          />
        </Field>
        <Field label="Subject" error={fields.subjectId}>
          <MenuSelect
            label="Subject"
            value={subjectId}
            onChange={setSubjectId}
            placeholder="Choose a subject"
            options={subjects.map((subject) => ({ value: subject.id, label: subject.name }))}
          />
        </Field>
      </div>
      <Field label="Assigned date" error={fields.assignedDate}>
        <DateField value={assignedDate} onChange={setAssignedDate} required />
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
          <input key={`images-${fileEpoch}`} className={inputClass} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple disabled={!uploadReady} onChange={(event) => addImages(event.target.files)} />
        </Field>
        <Field label="PDF documents">
          <input key={`pdfs-${fileEpoch}`} className={inputClass} type="file" accept="application/pdf" multiple disabled={!uploadReady} onChange={(event) => addPdfs(event.target.files)} />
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
                <button type="button" className={`${iconButtonClass} mt-2`} aria-label={`Remove ${item.fileName}`} title="Remove" onClick={() => setRemoved((ids) => [...ids, item.id])}>
                  <Trash2 className="h-4 w-4" />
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
                className={`${iconButtonClass} mt-2`}
                aria-label={`Remove ${image.file.name}`}
                title="Remove"
                onClick={() => {
                  URL.revokeObjectURL(image.url);
                  setImages((current) => current.filter((item) => item.url !== image.url));
                }}
              >
                <Trash2 className="h-4 w-4" />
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
              <button type="button" className={iconButtonClass} aria-label={`Remove ${pdf.name}`} title="Remove" onClick={() => setPdfs((current) => current.filter((item) => item !== pdf))}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <button type="submit" disabled={saving || !uploadReady} className={buttonClass}>
        {saving ? "Please wait" : task ? "Save changes" : "Create task"}
      </button>
    </form>
  );
}
