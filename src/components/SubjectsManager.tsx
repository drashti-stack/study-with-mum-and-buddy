"use client";

import { useEffect, useState } from "react";
import { api, ApiClientError } from "@/lib/client";
import type { Subject } from "@/lib/types";
import { Badge, EmptyState, ErrorBanner, inputClass, Spinner, subjectTone } from "./ui";

export function SubjectsManager() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<Subject | null>(null);

  useEffect(() => {
    api<{ subjects: Subject[] }>("/api/subjects")
      .then((data) => setSubjects(data.subjects))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load subjects"))
      .finally(() => setLoading(false));
  }, []);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await api<{ subject: Subject }>("/api/subjects", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setSubjects((current) => [...current, data.subject]);
      setName("");
      setMessage(`${data.subject.name} is ready to use.`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not add that subject");
    } finally {
      setBusy(false);
    }
  }

  async function remove(subject: Subject) {
    setBusy(true);
    setError("");
    setMessage("");
    const withTasks = (subject.taskCount ?? 0) > 0;
    try {
      await api(`/api/subjects/${subject.id}${withTasks ? "?withTasks=1" : ""}`, { method: "DELETE" });
      setSubjects((current) => current.filter((item) => item.id !== subject.id));
      setPending(null);
      setMessage(
        withTasks
          ? `${subject.name} and its tasks are gone.`
          : `${subject.name} has been removed.`,
      );
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not remove that subject");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900">Subjects</h1>
        <p className="mt-1 text-slate-500">Add a subject, or remove one you no longer need.</p>
      </div>
      <ErrorBanner message={error} />
      {message ? <p className="font-bold text-emerald-700">{message}</p> : null}
      <form onSubmit={add} className="flex flex-col gap-3 rounded-3xl bg-white p-4 shadow-sm sm:flex-row">
        <label className="flex-1">
          <span className="sr-only">New subject</span>
          <input
            className={inputClass}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="New subject, such as Drawing"
            maxLength={60}
            required
          />
        </label>
        <button type="submit" disabled={busy} className="rounded-full bg-[#7eb6ea] px-5 py-3 font-extrabold text-white disabled:opacity-60">
          Add subject
        </button>
      </form>
      {loading ? <Spinner label="Loading subjects" /> : null}
      {!loading && subjects.length === 0 ? (
        <EmptyState title="No data available" body="Add a subject when you are ready to assign work." />
      ) : null}
      {subjects.length > 0 ? (
      <ul className="space-y-3">
        {subjects.map((subject) => {
          const count = subject.taskCount ?? 0;
          const confirming = pending?.id === subject.id;
          return (
            <li key={subject.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <Badge className={subjectTone(subject.name)}>{subject.name}</Badge>
                <span className="text-sm font-bold text-slate-500">{count === 0 ? "No tasks" : count === 1 ? "1 task" : `${count} tasks`}</span>
              </div>
              {confirming ? (
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => remove(subject)} className="rounded-full bg-rose-600 px-4 py-2 font-extrabold text-white disabled:opacity-60">
                    {count > 0 ? `Remove subject and ${count === 1 ? "its task" : `${count} tasks`}` : "Remove subject"}
                  </button>
                  <button type="button" onClick={() => setPending(null)} className="rounded-full bg-[#f6f1e8] px-4 py-2 font-bold">
                    Cancel
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => setPending(subject)} className="rounded-full bg-[#fff1f2] px-4 py-2 font-extrabold text-rose-600">
                  Remove
                </button>
              )}
            </li>
          );
        })}
      </ul>
      ) : null}
    </div>
  );
}
