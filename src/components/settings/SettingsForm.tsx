"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiClientError } from "@/lib/client";
import { CHILD_NAME } from "@/lib/brand";
import type { ReminderSettings } from "@/lib/types";
import { REMINDER_SLOTS, slotLabel } from "@/lib/reminders";
import { buttonClass, ErrorBanner, PageBanner, Spinner } from "@/components/ui";
import { PushToggle } from "@/components/ui/PushToggle";
import { ExamsManager } from "@/components/exams/ExamsManager";

type Settings = ReminderSettings & { childCanReopenTasks: boolean };

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function SettingsForm() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<Settings>("/api/settings")
      .then(setSettings)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load settings"));
  }, []);

  async function save(change: Partial<Settings>, done: string) {
    if (!settings) return;
    setSettings({ ...settings, ...change });
    setMessage("");
    setError("");
    try {
      setSettings(await api<Settings>("/api/settings", { method: "PATCH", body: JSON.stringify(change) }));
      setMessage(done);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save");
    }
  }

  if (!settings && !error) return <Spinner label="Loading settings" />;

  return (
    <div className="max-w-2xl space-y-4">
      <PageBanner title="Settings" body={`Choose what ${CHILD_NAME} can change after a task is finished, and when Buddy sends reminders.`} />
      <ErrorBanner message={error} />
      {settings ? (
        <>
          <label className="flex items-start gap-3 rounded-3xl bg-white p-5 shadow-sm dark:bg-[#243044]">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5"
              checked={settings.childCanReopenTasks}
              onChange={(event) =>
                void save({ childCanReopenTasks: event.target.checked }, event.target.checked ? `${CHILD_NAME} can reopen a finished task.` : "Finished tasks stay finished.")
              }
            />
            <span>
              <span className="block font-extrabold">Allow completed tasks to be reopened</span>
              <span className="mt-1 block text-slate-500 dark:text-[#b7c0ce]">
                {CHILD_NAME} can always undo a task marked done by mistake on the same day. Turn this on to also let {CHILD_NAME} reopen tasks finished on earlier days.
              </span>
            </span>
          </label>

          <section className="space-y-4 rounded-3xl bg-white p-5 shadow-sm dark:bg-[#243044]">
            <div>
              <h2 className="text-lg font-extrabold">Homework reminders</h2>
              <p className="text-sm text-slate-500 dark:text-[#b7c0ce]">
                A phone notification for {CHILD_NAME} when work is still unfinished. {CHILD_NAME} turns it on with “Remind me” on the Today screen.
              </p>
            </div>
            <label className="flex items-center gap-3 font-bold">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={settings.remindersPaused}
                onChange={(event) => void save({ remindersPaused: event.target.checked }, event.target.checked ? "Reminders paused." : "Reminders are back on.")}
              />
              Pause reminders (holidays)
            </label>
            <div className={settings.remindersPaused ? "pointer-events-none space-y-4 opacity-50" : "space-y-4"}>
              <div>
                <p className="mb-2 text-sm font-bold text-slate-700 dark:text-[#d5deea]">At these times (tick as many as you like)</p>
                <div className="flex flex-wrap gap-2">
                  {REMINDER_SLOTS.map((slot) => {
                    const on = settings.reminderTimes.includes(slot.id);
                    const next = on
                      ? settings.reminderTimes.filter((item) => item !== slot.id)
                      : REMINDER_SLOTS.map((item) => item.id).filter((id) => id === slot.id || settings.reminderTimes.includes(id));
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          void save(
                            { reminderTimes: next },
                            next.length ? `Reminders at ${next.map(slotLabel).join(" and ")}.` : "No reminder times are ticked, so none will be sent.",
                          )
                        }
                        className={`rounded-full px-4 py-2 font-extrabold ${on ? "bg-[#2f6fa8] text-white" : "bg-[#f3efe8] text-[#5c6574] dark:bg-[#2c3850] dark:text-[#b7c0ce]"}`}
                      >
                        {slot.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm font-bold text-slate-700 dark:text-[#d5deea]">On these days</p>
                <div className="flex flex-wrap gap-2">
                  {DAYS.map((label, day) => {
                    const on = settings.reminderDays.includes(day);
                    return (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          void save(
                            { reminderDays: on ? settings.reminderDays.filter((item) => item !== day) : [...settings.reminderDays, day] },
                            "Reminder days saved.",
                          )
                        }
                        className={`rounded-full px-4 py-2 font-extrabold ${on ? "bg-[#2f6fa8] text-white" : "bg-[#f3efe8] text-[#5c6574] dark:bg-[#2c3850] dark:text-[#b7c0ce]"}`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </>
      ) : null}
      {message ? <p className="font-bold text-emerald-700 dark:text-[#7fd6b4]">{message}</p> : null}
      <PushToggle
        hint={`Get a phone notification when ${CHILD_NAME} finishes a task.`}
        offLabel="Turn on"
        onLabel={`You'll get a notification on this phone when ${CHILD_NAME} finishes a task.`}
      />
      <ExamsManager />
      <Link href="/mother/subjects" className={`${buttonClass} w-fit`}>
        Add or remove subjects
      </Link>
    </div>
  );
}
