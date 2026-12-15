"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, Trash2, Upload } from "lucide-react";
import { api, ApiClientError } from "@/lib/client";
import { addFilesToForm } from "@/lib/uploads";
import type { Exam, ExamFile, Subject } from "@/lib/types";
import { Starry } from "@/components/ui/Characters";
import { Badge, buttonClass, ErrorBanner, inputClass, PageBanner, Spinner, subjectTone } from "@/components/ui";
import { MenuSelect } from "@/components/ui/MenuSelect";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { notify } from "@/components/ui/Toast";
import { AttachmentStrip } from "@/components/tasks/ImageGallery";
import { TaskBrowser } from "@/components/tasks/TaskBrowser";

const NO_EXAM = "none";

/**
 * Exam preparation (Mum) and Stars (child): a tab for each exam (FA1, SA1, …) with the
 * papers Mum uploaded for it, by subject, and the starred tasks for that exam.
 */
export function ExamBoard({ audience }: { audience: "mother" | "child" }) {
  const mother = audience === "mother";
  const [exams, setExams] = useState<Exam[] | null>(null);
  const [unassigned, setUnassigned] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ exams: Exam[]; unassigned: number }>("/api/exams")
      .then((data) => {
        setExams(data.exams);
        setUnassigned(data.unassigned);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load exams"));
  }, []);

  const tabs = [...(exams ?? []).map((exam) => ({ id: exam.id, name: exam.name, count: exam.taskCount })), ...(unassigned > 0 ? [{ id: NO_EXAM, name: "No exam yet", count: unassigned }] : [])];
  const tab = chosen && tabs.some((item) => item.id === chosen) ? chosen : tabs[0]?.id ?? null;

  return (
    <div className="space-y-5">
      {mother ? (
        <PageBanner title="Exam preparation" body="Papers for each exam, and the tasks you starred for it. Pick an exam below.">
          <Starry className="h-16 w-16 shrink-0" />
        </PageBanner>
      ) : (
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-extrabold text-slate-900 dark:text-[#f4efe6]">
            <Starry className="h-12 w-12 sm:h-14 sm:w-14" /> Stars
          </h1>
          <p className="mt-1 text-slate-500 dark:text-[#b7c0ce]">Pick your exam. Look at Mum&apos;s papers, then do the star work.</p>
        </div>
      )}
      <ErrorBanner message={error} />
      {!exams && !error ? <Spinner label="Loading exams" /> : null}
      {exams && tabs.length === 0 ? (
        <p className="rounded-3xl bg-white p-6 font-bold text-[#5c6574] shadow-sm dark:bg-[#243044] dark:text-[#d5deea]">
          {mother ? (
            <>
              No exams yet.{" "}
              <Link href="/mother/settings" className="text-[#2f6fa8] underline dark:text-[#9ec9f5]">
                Add exams in Settings
              </Link>
              .
            </>
          ) : (
            "No exams yet."
          )}
        </p>
      ) : null}

      {tab ? (
        <>
          <div className="-mx-4 overflow-x-auto px-4 pb-1">
            <div className="flex w-max gap-2" role="tablist" aria-label="Exams">
              {tabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  onClick={() => setChosen(item.id)}
                  className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-5 py-3 text-lg font-extrabold shadow-sm ${
                    tab === item.id ? "bg-[#2f6fa8] text-white" : "bg-white text-[#3c4454] dark:bg-[#243044] dark:text-[#f4efe6]"
                  }`}
                >
                  {item.name}
                  <span className={`rounded-full px-2 text-sm ${tab === item.id ? "bg-white/25" : "bg-[#fff1c2] text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]"}`}>
                    ★ {item.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {tab !== NO_EXAM ? (
            <ExamPapers
              key={tab}
              exam={tabs.find((item) => item.id === tab)!.name}
              examId={tab}
              mother={mother}
              onCountChange={(fileCount) => setExams((current) => current?.map((exam) => (exam.id === tab ? { ...exam, fileCount } : exam)) ?? null)}
            />
          ) : mother ? (
            <p className="rounded-3xl bg-[#fff1c2] p-4 font-bold text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]">
              These tasks were starred before exams were added. Edit each one and choose its exam.
            </p>
          ) : null}

          <section className="space-y-3">
            <h2 className="text-xl font-extrabold text-[#243044] dark:text-[#f4efe6]">★ Star work{tab !== NO_EXAM ? ` for ${tabs.find((item) => item.id === tab)!.name}` : ""}</h2>
            {!mother ? <p className="text-sm font-bold text-[#5c6574] dark:text-[#b7c0ce]">Pending: still to do · Done: finished</p> : null}
            <TaskBrowser key={tab} audience={audience} title="" intro="" importantOnly examId={tab} embedded />
          </section>
        </>
      ) : null}
    </div>
  );
}

/** Mum's papers for one exam, grouped by subject; Mum can upload and remove them. */
function ExamPapers({ exam, examId, mother, onCountChange }: { exam: string; examId: string; mother: boolean; onCountChange: (count: number) => void }) {
  const [files, setFiles] = useState<ExamFile[] | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [picked, setPicked] = useState<File[]>([]);
  const [inputKey, setInputKey] = useState(0);
  const [useBlob, setUseBlob] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<ExamFile | null>(null);

  useEffect(() => {
    api<{ files: ExamFile[] }>(`/api/exams/${examId}/files`)
      .then((data) => setFiles(data.files))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load the papers"));
  }, [examId]);

  useEffect(() => {
    if (!mother) return;
    api<{ subjects: Subject[] }>("/api/subjects")
      .then((data) => setSubjects(data.subjects))
      .catch(() => setSubjects([]));
    api<{ blob: boolean }>("/api/uploads/config")
      .then((data) => setUseBlob(data.blob))
      .catch(() => setUseBlob(false));
  }, [mother]);

  function show(next: ExamFile[]) {
    setFiles(next);
    onCountChange(next.length);
  }

  async function uploadPicked() {
    if (!subjectId) {
      setError("Choose the subject for these papers.");
      return;
    }
    if (picked.length === 0) {
      setError("Choose a PDF or picture to upload.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.set("subjectId", subjectId);
      await addFilesToForm(form, picked, useBlob);
      const data = await api<{ files: ExamFile[] }>(`/api/exams/${examId}/files`, { method: "POST", body: form });
      show(data.files);
      notify(`${picked.length === 1 ? "1 file" : `${picked.length} files`} added to ${exam}`);
      setPicked([]);
      setInputKey((value) => value + 1);
    } catch (err) {
      setError(err instanceof ApiClientError || err instanceof Error ? err.message : "Could not upload those files");
    } finally {
      setBusy(false);
    }
  }

  async function remove(file: ExamFile) {
    setBusy(true);
    setError("");
    try {
      const data = await api<{ files: ExamFile[] }>(`/api/exams/${examId}/files/${file.id}`, { method: "DELETE" });
      show(data.files);
      notify(`${file.fileName} removed`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not remove that file");
    } finally {
      setBusy(false);
    }
  }

  const bySubject = new Map<string, { name: string; files: ExamFile[] }>();
  for (const file of files ?? []) {
    const group = bySubject.get(file.subject.id) ?? { name: file.subject.name, files: [] };
    group.files.push(file);
    bySubject.set(file.subject.id, group);
  }

  return (
    <section className="space-y-4 rounded-3xl bg-white p-4 shadow-sm sm:p-5 dark:bg-[#243044]">
      <h2 className="flex items-center gap-2 text-xl font-extrabold text-[#243044] dark:text-[#f4efe6]">
        <FileText className="h-5 w-5 text-[#9a3458] dark:text-[#f3a0b8]" /> {exam} papers
      </h2>
      <ErrorBanner message={error} />

      {mother ? (
        <div className="grid gap-3 rounded-2xl bg-[#fff8ee] p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end dark:bg-[#1e2940]">
          <MenuSelect
            label="Subject"
            value={subjectId}
            onChange={(value) => {
              setSubjectId(value);
              setError("");
            }}
            placeholder="Choose a subject"
            options={subjects.map((subject) => ({ value: subject.id, label: subject.name }))}
          />
          <input
            key={inputKey}
            className={inputClass}
            type="file"
            multiple
            accept="application/pdf,image/jpeg,image/png,image/webp,image/gif"
            aria-label={`PDFs or pictures for ${exam}`}
            onChange={(event) => {
              setPicked(Array.from(event.target.files ?? []));
              setError("");
            }}
          />
          <button type="button" disabled={busy} onClick={() => void uploadPicked()} className={buttonClass}>
            <Upload className="h-5 w-5" /> {busy ? "Uploading" : "Upload"}
          </button>
          <p className="text-xs font-bold text-[#5c6574] sm:col-span-3 dark:text-[#b7c0ce]">PDFs up to 10 MB and pictures up to 5 MB. Up to 10 files at a time.</p>
        </div>
      ) : null}

      {!files && !error ? <Spinner label="Loading papers" /> : null}
      {files && files.length === 0 ? (
        <p className="font-bold text-[#7b8494] dark:text-[#b7c0ce]">{mother ? `No papers for ${exam} yet. Choose a subject and upload a PDF or picture.` : `No papers for ${exam} yet.`}</p>
      ) : null}
      {[...bySubject.entries()].map(([id, group]) => (
        <div key={id} className="space-y-2">
          <Badge className={subjectTone(group.name)}>{group.name}</Badge>
          <AttachmentStrip files={group.files} />
          {mother ? (
            <ul className="flex flex-wrap gap-1.5">
              {group.files.map((file) => (
                <li key={file.id} className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#f3efe8] py-1 pl-3 pr-1 text-xs font-bold text-[#5c6574] dark:bg-[#2c3850] dark:text-[#d5deea]">
                  <span className="truncate">{file.fileName}</span>
                  <button
                    type="button"
                    onClick={() => setRemoving(file)}
                    className="rounded-full p-1 hover:bg-white dark:hover:bg-[#1e2940]"
                    aria-label={`Remove ${file.fileName}`}
                    title="Remove"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ))}

      <ConfirmDialog
        open={removing != null}
        title="Remove this paper?"
        body={removing ? `“${removing.fileName}” will be removed from ${exam}.` : ""}
        confirmLabel="Remove"
        busy={busy}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          const file = removing;
          setRemoving(null);
          if (file) void remove(file);
        }}
      />
    </section>
  );
}
