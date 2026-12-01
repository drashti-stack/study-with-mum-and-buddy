"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiClientError } from "@/lib/client";
import { buttonClass, ErrorBanner, PageBanner, Spinner } from "@/components/ui";

export function SettingsForm() {
  const [allowed, setAllowed] = useState(false);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ childCanReopenTasks: boolean }>("/api/settings")
      .then((data) => {
        setAllowed(data.childCanReopenTasks);
        setReady(true);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load settings"));
  }, []);

  async function save(next: boolean) {
    setAllowed(next);
    setMessage("");
    setError("");
    try {
      await api("/api/settings", { method: "PATCH", body: JSON.stringify({ childCanReopenTasks: next }) });
      setMessage(next ? "Kiddo can reopen a finished task." : "Finished tasks stay finished.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save");
    }
  }

  if (!ready && !error) return <Spinner label="Loading settings" />;

  return (
    <div className="max-w-2xl space-y-4">
      <PageBanner title="Settings" body="Choose what Kahaan can change after a task is finished." />
      <ErrorBanner message={error} />
      <label className="flex items-start gap-3 rounded-3xl bg-white p-5 shadow-sm">
        <input type="checkbox" className="mt-1 h-5 w-5" checked={allowed} disabled={!ready} onChange={(event) => save(event.target.checked)} />
        <span>
          <span className="block font-extrabold">Allow completed tasks to be reopened</span>
          <span className="mt-1 block text-slate-500">Off by default. Kiddo can mark work complete, and can only undo that when this is on.</span>
        </span>
      </label>
      {message ? <p className="font-bold text-emerald-700">{message}</p> : null}
      <Link href="/mother/subjects" className={`${buttonClass} w-fit`}>
        Add or remove subjects
      </Link>
    </div>
  );
}
