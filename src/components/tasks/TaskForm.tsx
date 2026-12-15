"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { BookmarkPlus, Trash2, X } from "lucide-react";
import { upload } from "@vercel/blob/client";
import { api, ApiClientError } from "@/lib/client";
import { addDays, todayISO } from "@/lib/dates";
import type { Exam, RepeatMode, Subject, Task, TaskTemplate, TaskType } from "@/lib/types";
import { MenuSelect } from "@/components/ui/MenuSelect";
import { DateField } from "@/components/ui/DateField";
import { buttonClass, ErrorBanner, Field, iconButtonClass, inputClass, PageBanner, Spinner } from "@/components/ui";
import { notify } from "@/components/ui/Toast";
import { ownDateOf } from "./TaskDate";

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

/** Where to go after saving an edit: the list Mum came from, or that day's task list. */
function afterEdit(back: string | null, task: Task) {
  if (back && back.startsWith("/mother/") && !back.startsWith("//")) return back;
  return `/mother/tasks?date=${ownDateOf(task)}`;
}

export function TaskForm({ task }: { task?: Task }) {
  const router = useRouter();
  const back = useSearchParams().get("back");
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [type, setType] = useState<TaskType>(task?.type ?? "HOMEWORK");
  const [subjectId, setSubjectId] = useState(task?.subject.id ?? "");
  const [assignedDate, setAssignedDate] = useState(task?.assignedDate ?? todayISO());
  const [isImportant, setIsImportant] = useState(task?.isImportant ?? false);
  const [examId, setExamId] = useState(task?.exam?.id ?? "");
  const [exams, setExams] = useState<Exam[]>([]);
  const [timerMinutes, setTimerMinutes] = useState(task?.timerMinutes ? String(task.timerMinutes) : "");
  const [images, setImages] = useState<Preview[]>([]);
  const [pdfs, setPdfs] = useState<File[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [useBlob, setUseBlob] = useState(false);
  const [uploadReady, setUploadReady] = useState(false);
  const [fileEpoch, setFileEpoch] = useState(0);
  const [templates, setTemplates] = useState<TaskTemplate[]>([]);
  const [templateName, setTemplateName] = useState<string | null>(null);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>("none");
  const [repeatUntil, setRepeatUntil] = useState("");
  const creating = !task;

  useEffect(() => {
    api<{ subjects: Subject[] }>("/api/subjects")
      .then((data) => {
        // No subject is picked for Mum: she has to choose one for each new task.
        setSubjects(data.subjects);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load subjects"));
    api<{ exams: Exam[] }>("/api/exams")
      .then((data) => setExams(data.exams))
      .catch(() => setExams([]));
    if (creating) {
      api<{ templates: TaskTemplate[] }>("/api/templates")
        .then((data) => setTemplates(data.templates))
        .catch(() => setTemplates([]));
    }
    api<{ blob: boolean }>("/api/uploads/config")
      .then((data) => setUseBlob(data.blob))
      .catch(() => setUseBlob(false))
      .finally(() => setUploadReady(true));
  }, [creating]);

  // Pages stay alive in the background (cacheComponents), and effects run again when
  // the New task page is shown again: start with an empty form each time.
  useEffect(() => {
    if (task) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset on re-show, see above
    setTitle("");
    setDescription("");
    setType("HOMEWORK");
    setSubjectId("");
    setAssignedDate(todayISO());
    setIsImportant(false);
    setExamId("");
    setTimerMinutes("");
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
    if (!subjectId) {
      setFields({ subjectId: "Choose a subject" });
      setError("Choose a subject for this task.");
      return;
    }
    if (isImportant && !examId) {
      setFields({ examId: "Choose the exam" });
      setError("Choose which exam this starred task is for.");
      return;
    }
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
        if (isImportant) form.set("examId", examId);
        if (timerMinutes) form.set("timerMinutes", timerMinutes);
        if (repeatMode !== "none" && repeatUntil) {
          form.set("repeatMode", repeatMode);
          form.set("repeatUntil", repeatUntil);
        }
        await putFiles(form);
        const created = await api<{ task: Task; copies: number }>("/api/tasks", { method: "POST", body: form });
        notify(
          created.copies
            ? `Task created, plus ${created.copies} more ${created.copies === 1 ? "day" : "days"}. You can add the next one.`
            : "Task has been created. You can add the next one.",
        );
        setRepeatMode("none");
        setRepeatUntil("");
        // Stay on the create screen and clear the form for the next task. Keep the
        // type, subject and date, since Mum often adds several tasks for the same day.
        setTitle("");
        setDescription("");
        setIsImportant(false);
        setImages((current) => {
          current.forEach((image) => URL.revokeObjectURL(image.url));
          return [];
        });
        setPdfs([]);
        setFileEpoch((value) => value + 1);
        setSaving(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const data = await api<{ task: Task }>(`/api/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title,
          description,
          type,
          subjectId,
          assignedDate,
          isImportant,
          examId: isImportant ? examId : null,
          timerMinutes: timerMinutes ? Number(timerMinutes) : null,
        }),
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
      router.push(afterEdit(back, data.task));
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

  function applyTemplate(template: TaskTemplate) {
    setTitle(template.title);
    setDescription(template.description);
    setType(template.type);
    if (subjects.some((subject) => subject.id === template.subjectId)) setSubjectId(template.subjectId);
    setIsImportant(template.isImportant);
    setTimerMinutes(template.timerMinutes ? String(template.timerMinutes) : "");
    notify(`Filled in from “${template.name}”`);
  }

  async function saveTemplate() {
    if (!templateName?.trim()) return;
    try {
      const data = await api<{ templates: TaskTemplate[] }>("/api/templates", {
        method: "POST",
        body: JSON.stringify({
          name: templateName,
          title,
          description,
          type,
          subjectId,
          isImportant,
          timerMinutes: timerMinutes ? Number(timerMinutes) : null,
        }),
      });
      setTemplates(data.templates);
      setTemplateName(null);
      notify("Template saved");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save the template");
    }
  }

  async function deleteTemplate(id: string) {
    await api(`/api/templates/${id}`, { method: "DELETE" }).catch(() => undefined);
    setTemplates((current) => current.filter((item) => item.id !== id));
  }

  return (
    <form onSubmit={onSubmit} autoComplete="off" className="space-y-5 rounded-[2rem] bg-white p-5 shadow-[0_16px_40px_rgba(90,140,190,0.1)] md:p-6 dark:bg-[#243044]">
      {!task && templates.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-bold text-slate-700 dark:text-[#d5deea]">Start from a template</p>
          <div className="flex flex-wrap gap-2">
            {templates.map((template) => (
              <span key={template.id} className="inline-flex items-center overflow-hidden rounded-full bg-[#ece4ff] text-[#6d56b0] dark:bg-[#352c52] dark:text-[#c7b8f5]">
                <button type="button" onClick={() => applyTemplate(template)} className="py-2 pl-4 pr-2 text-sm font-extrabold">
                  {template.name}
                  <span className="ml-1 font-bold opacity-70">· {template.subjectName}</span>
                </button>
                <button type="button" onClick={() => void deleteTemplate(template.id)} className="py-2 pl-1 pr-3" aria-label={`Delete template ${template.name}`} title="Delete template">
                  <X className="h-4 w-4" />
                </button>
              </span>
            ))}
          </div>
        </div>
      ) : null}
      {saving ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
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
            onChange={(value) => {
              setSubjectId(value);
              setFields((current) => {
                const next = { ...current };
                delete next.subjectId;
                return next;
              });
              setError("");
            }}
            placeholder="Choose a subject"
            options={subjects.map((subject) => ({ value: subject.id, label: subject.name }))}
          />
        </Field>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Assigned date" error={fields.assignedDate}>
          <DateField value={assignedDate} onChange={setAssignedDate} required />
        </Field>
        <Field label="Time limit (optional)" error={fields.timerMinutes}>
          <MenuSelect
            label="Time limit"
            value={timerMinutes}
            onChange={setTimerMinutes}
            options={[
              { value: "", label: "No timer" },
              ...[10, 15, 20, 30, 45, 60, 90].map((minutes) => ({ value: String(minutes), label: `${minutes} minutes` })),
            ]}
          />
        </Field>
      </div>
      <Field label="Notes / instructions" error={fields.description}>
        <textarea className={`${inputClass} min-h-36`} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={8000} />
      </Field>
      <div className="space-y-3 rounded-2xl bg-amber-50 px-4 py-3 dark:bg-[#3a3424]">
        <label className="flex items-center gap-3 font-bold text-amber-900 dark:text-[#fff1c2]">
          <input type="checkbox" checked={isImportant} onChange={(event) => setIsImportant(event.target.checked)} className="h-5 w-5" />
          Important for exam
        </label>
        {isImportant ? (
          <Field label="Which exam?" error={fields.examId}>
            <MenuSelect
              label="Exam"
              value={examId}
              onChange={(value) => {
                setExamId(value);
                setFields((current) => {
                  const next = { ...current };
                  delete next.examId;
                  return next;
                });
                setError("");
              }}
              placeholder={exams.length ? "Choose the exam" : "Add exams in Settings first"}
              options={exams.map((exam) => ({ value: exam.id, label: exam.name }))}
            />
          </Field>
        ) : null}
      </div>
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
          <p className="text-sm font-bold text-slate-700 dark:text-[#d5deea]">Already attached</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {existing.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 p-2 dark:border-[#3a465c]">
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
            <div key={image.url} className="rounded-2xl border border-slate-200 p-2 dark:border-[#3a465c]">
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
        <ul className="space-y-2 text-sm font-semibold text-slate-700 dark:text-[#d5deea]">
          {pdfs.map((pdf) => (
            <li key={`${pdf.name}-${pdf.size}`} className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3 py-2 dark:bg-[#1e2940]">
              <span className="min-w-0 truncate">{pdf.name}</span>
              <button type="button" className={iconButtonClass} aria-label={`Remove ${pdf.name}`} title="Remove" onClick={() => setPdfs((current) => current.filter((item) => item !== pdf))}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {!task ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Repeat">
            <MenuSelect
              label="Repeat"
              value={repeatMode}
              onChange={(value) => {
                setRepeatMode(value as RepeatMode);
                if (value !== "none" && !repeatUntil) setRepeatUntil(addDays(assignedDate || todayISO(), 6));
              }}
              options={[
                { value: "none", label: "Just this day" },
                { value: "daily", label: "Every day" },
                { value: "weekdays", label: "Weekdays (Mon–Fri)" },
                { value: "monsat", label: "Mon–Sat" },
              ]}
            />
          </Field>
          {repeatMode !== "none" ? (
            <Field label="Repeat until">
              <DateField value={repeatUntil} onChange={setRepeatUntil} />
            </Field>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving || !uploadReady} className={buttonClass}>
          {saving ? "Please wait" : task ? "Save changes" : "Create task"}
        </button>
        {!task && templateName === null ? (
          <button
            type="button"
            disabled={!title.trim() || !subjectId}
            onClick={() => setTemplateName(title.trim().slice(0, 60))}
            className="inline-flex items-center gap-2 rounded-full bg-[#ece4ff] px-5 py-3 font-extrabold text-[#6d56b0] disabled:opacity-50 dark:bg-[#352c52] dark:text-[#c7b8f5]"
          >
            <BookmarkPlus className="h-5 w-5" /> Save as template
          </button>
        ) : null}
      </div>
      {!task && templateName !== null ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#ece4ff] p-3 dark:bg-[#352c52]">
          <input
            className={`${inputClass} min-w-48 flex-1`}
            value={templateName}
            maxLength={60}
            placeholder="Template name, e.g. Maths workbook"
            onChange={(event) => setTemplateName(event.target.value)}
            aria-label="Template name"
          />
          <button type="button" onClick={() => void saveTemplate()} disabled={!templateName.trim()} className="rounded-full bg-[#6d56b0] px-5 py-3 font-extrabold text-white disabled:opacity-50">
            Save
          </button>
          <button type="button" onClick={() => setTemplateName(null)} className="rounded-full px-3 py-3 font-extrabold text-[#6d56b0] dark:text-[#c7b8f5]">
            Cancel
          </button>
        </div>
      ) : null}
      {!task ? <p className="text-xs font-bold text-slate-500 dark:text-[#b7c0ce]">Templates keep the title, notes, type, subject, star and timer (not pictures or PDFs).</p> : null}
    </form>
  );
}
