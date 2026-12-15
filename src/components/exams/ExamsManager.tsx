"use client";

import { useEffect, useState } from "react";
import { Check, GraduationCap, Pencil, Plus, Trash2, X } from "lucide-react";
import { api, ApiClientError } from "@/lib/client";
import type { Exam } from "@/lib/types";
import { buttonClass, ErrorBanner, iconButtonClass, inputClass, Spinner } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { notify } from "@/components/ui/Toast";

/** Mum's list of exams (FA1, SA1, …): add, rename or remove. Shown in Settings. */
export function ExamsManager() {
  const [exams, setExams] = useState<Exam[] | null>(null);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [removing, setRemoving] = useState<Exam | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ exams: Exam[] }>("/api/exams")
      .then((data) => setExams(data.exams))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load exams"));
  }, []);

  async function run(work: () => Promise<{ exams: Exam[] }>, message: string) {
    setBusy(true);
    setError("");
    try {
      setExams((await work()).exams);
      notify(message);
      return true;
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-3xl bg-white p-5 shadow-sm dark:bg-[#243044]">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <GraduationCap className="h-5 w-5 text-[#2f6fa8] dark:text-[#9ec9f5]" /> Exams
        </h2>
        <p className="text-sm text-slate-500 dark:text-[#b7c0ce]">Starred tasks and exam papers are grouped by these exams.</p>
      </div>
      <ErrorBanner message={error} />
      <form
        className="flex flex-col gap-3 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          void run(() => api<{ exams: Exam[] }>("/api/exams", { method: "POST", body: JSON.stringify({ name }) }), `${name.trim()} added`).then(
            (ok) => ok && setName(""),
          );
        }}
      >
        <input className={`${inputClass} flex-1`} value={name} maxLength={30} required placeholder="New exam, such as Unit test 1" onChange={(event) => setName(event.target.value)} />
        <button type="submit" disabled={busy || !name.trim()} className={buttonClass}>
          <Plus className="h-5 w-5" /> Add exam
        </button>
      </form>
      {!exams && !error ? <Spinner label="Loading exams" /> : null}
      {exams && exams.length === 0 ? <p className="font-bold text-[#7b8494] dark:text-[#b7c0ce]">No exams yet. Add one above.</p> : null}
      <ul className="space-y-2">
        {exams?.map((exam) => (
          <li key={exam.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#fff8ee] px-3 py-2 dark:bg-[#1e2940]">
            {editing?.id === exam.id ? (
              <form
                className="flex flex-1 items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void run(
                    () => api<{ exams: Exam[] }>(`/api/exams/${exam.id}`, { method: "PATCH", body: JSON.stringify({ name: editing.name }) }),
                    "Exam renamed",
                  ).then((ok) => ok && setEditing(null));
                }}
              >
                <input
                  className={`${inputClass} flex-1 py-2`}
                  value={editing.name}
                  maxLength={30}
                  autoFocus
                  aria-label={`New name for ${exam.name}`}
                  onChange={(event) => setEditing({ id: exam.id, name: event.target.value })}
                />
                <button type="submit" disabled={busy || !editing.name.trim()} className={iconButtonClass} aria-label="Save name" title="Save">
                  <Check className="h-5 w-5" />
                </button>
                <button type="button" onClick={() => setEditing(null)} className={iconButtonClass} aria-label="Cancel" title="Cancel">
                  <X className="h-5 w-5" />
                </button>
              </form>
            ) : (
              <>
                <div className="min-w-0">
                  <p className="font-extrabold text-[#243044] dark:text-[#f4efe6]">{exam.name}</p>
                  <p className="text-xs font-bold text-[#5c6574] dark:text-[#b7c0ce]">
                    {exam.taskCount === 1 ? "1 starred task" : `${exam.taskCount} starred tasks`} · {exam.fileCount === 1 ? "1 paper" : `${exam.fileCount} papers`}
                  </p>
                </div>
                <span className="flex gap-2">
                  <button type="button" onClick={() => setEditing({ id: exam.id, name: exam.name })} className={iconButtonClass} aria-label={`Rename ${exam.name}`} title="Rename">
                    <Pencil className="h-5 w-5" />
                  </button>
                  <button type="button" onClick={() => setRemoving(exam)} className={iconButtonClass} aria-label={`Remove ${exam.name}`} title="Remove">
                    <Trash2 className="h-5 w-5" />
                  </button>
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={removing != null}
        title={removing ? `Remove ${removing.name}?` : ""}
        body={
          removing
            ? `${removing.fileCount > 0 ? `Its ${removing.fileCount === 1 ? "paper" : `${removing.fileCount} papers`} will be deleted. ` : ""}${
                removing.taskCount > 0 ? `Its starred tasks stay, under “No exam yet”.` : ""
              }`.trim() || `${removing.name} will be removed.`
            : ""
        }
        confirmLabel="Remove"
        busy={busy}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          const exam = removing;
          setRemoving(null);
          if (exam) void run(() => api<{ exams: Exam[] }>(`/api/exams/${exam.id}`, { method: "DELETE" }), `${exam.name} removed`);
        }}
      />
    </section>
  );
}
