"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { APP_NAME } from "@/lib/brand";
import { api, ApiClientError } from "@/lib/client";
import type { SessionUser } from "@/lib/types";
import { Booky, Buddy, Robot, Sprout, Starry } from "@/components/ui/Characters";
import { ErrorBanner, Field, inputClass, Spinner } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const showDemo = process.env.NODE_ENV !== "production";
  const [email, setEmail] = useState(showDemo ? "mother@learninghub.local" : "");
  const [password, setPassword] = useState(showDemo ? "Mother123!" : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api<{ user: SessionUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      router.push(data.user.role === "MOTHER" ? "/mother" : "/child");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not sign in");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-gradient-to-b from-[#d7ebff] via-[#fff8ee] to-[#ffe4d4] p-10 text-[#3c4454] lg:flex">
        <p className="text-2xl font-extrabold">{APP_NAME}</p>
        <div>
          <div className="mb-6 flex items-end gap-2">
            <Buddy className="h-40 w-32" />
            <Robot className="h-28 w-24" />
            <Starry className="h-20 w-20" />
            <Booky className="h-20 w-24" />
            <Sprout className="h-28 w-24" />
          </div>
          <h1 className="text-5xl font-extrabold leading-tight">Today’s work, ready for both of you.</h1>
          <p className="mt-4 max-w-md text-lg font-bold text-[#5c6574]">Mum assigns the work. Kiddo reads the notes, looks at the pictures, and taps All done.</p>
        </div>
        <p className="text-sm font-bold text-[#7b8494]">Soft colours. Big buttons. One small list of today’s work.</p>
      </section>
      <section className="flex items-center justify-center overflow-x-hidden bg-[#fff8ee] px-4 py-10 sm:px-6 sm:py-12 lg:bg-transparent">
        <form onSubmit={onSubmit} className="w-full max-w-md space-y-4">
          {busy ? (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#fff6ea]/80 p-6 backdrop-blur-[2px]">
              <Spinner label="Signing in" />
            </div>
          ) : null}
          <div className="flex items-end justify-center gap-1 lg:hidden">
            <Buddy className="h-16 w-14" />
            <Robot className="h-14 w-12" />
            <Starry className="h-10 w-10" />
            <Booky className="h-12 w-14" />
            <Sprout className="h-14 w-12" />
          </div>
          <p className="text-center text-sm font-extrabold text-[#7eb6ea] lg:hidden">{APP_NAME}</p>
          <h2 className="text-3xl font-extrabold text-slate-900">Sign in</h2>
          <ErrorBanner message={error} />
          <Field label="Email">
            <input className={inputClass} type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </Field>
          <Field label="Password">
            <input className={inputClass} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </Field>
          <button type="submit" disabled={busy} className="w-full rounded-full bg-[#243044] py-3 font-extrabold text-white shadow-sm transition hover:bg-[#1a2433] disabled:opacity-60">
            {busy ? "Please wait" : "Sign in"}
          </button>
          {showDemo ? (
            <div className="rounded-[1.5rem] bg-[#fff8ee] p-4 text-sm text-[#5c4a12]">
              <p className="font-extrabold">Family accounts</p>
              <button type="button" className="mt-2 block break-words text-left font-bold" onClick={() => { setEmail("mother@learninghub.local"); setPassword("Mother123!"); }}>
                Mum — mother@learninghub.local / Mother123!
              </button>
              <button type="button" className="mt-1 block break-words text-left font-bold" onClick={() => { setEmail("child@learninghub.local"); setPassword("Child123!"); }}>
                Kiddo — child@learninghub.local / Child123!
              </button>
            </div>
          ) : null}
        </form>
      </section>
    </main>
  );
}
