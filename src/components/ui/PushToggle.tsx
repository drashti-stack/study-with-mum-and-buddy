"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { api, ApiClientError } from "@/lib/client";

function keyBytes(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = window.atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

type State = "loading" | "unsupported" | "off-server" | "needs-install" | "blocked" | "off" | "on";

/**
 * Turns phone notifications on or off for this device.
 * iPhones only allow them after the app is added to the Home Screen.
 */
export function PushToggle({ onLabel, offLabel, hint }: { onLabel: string; offLabel: string; hint: string }) {
  const [state, setState] = useState<State>("loading");
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function check() {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const installed = window.matchMedia("(display-mode: standalone)").matches;
      const { publicKey: key } = await api<{ publicKey: string | null }>("/api/push").catch(() => ({ publicKey: null }));
      if (cancelled) return;
      setPublicKey(key);
      if (!key) return setState("off-server");
      if (iOS && !installed) return setState("needs-install");
      if (!supported) return setState("unsupported");
      if (Notification.permission === "denied") return setState("blocked");
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      const existing = await registration.pushManager.getSubscription();
      if (!cancelled) setState(existing ? "on" : "off");
    }
    check().catch(() => !cancelled && setState("unsupported"));
    return () => {
      cancelled = true;
    };
  }, []);

  async function turnOn() {
    if (!publicKey) return;
    setBusy(true);
    setError("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
      await api("/api/push", { method: "POST", body: JSON.stringify(subscription.toJSON()) });
      setState("on");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not turn on notifications on this phone");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setError("");
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await api("/api/push", { method: "DELETE", body: JSON.stringify({ endpoint: subscription.endpoint }) }).catch(() => undefined);
        await subscription.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading" || state === "off-server" || state === "unsupported") return null;

  return (
    <div className="rounded-[2rem] bg-white p-5 text-[#3c4454] shadow-sm dark:bg-[#243044] dark:text-[#f4efe6]">
      {state === "needs-install" ? (
        <p className="font-bold">
          🔔 To get reminders on this iPhone, tap the Share button, then <strong>Add to Home Screen</strong>, and open the app from there.
        </p>
      ) : state === "blocked" ? (
        <p className="font-bold">🔕 Notifications are blocked for this site. Turn them on in the phone&apos;s settings for this browser.</p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1 font-bold">{state === "on" ? `🔔 ${onLabel}` : hint}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void (state === "on" ? turnOff() : turnOn())}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-3 font-extrabold shadow-sm disabled:opacity-60 ${
              state === "on" ? "bg-[#f3efe8] text-[#5c6574] dark:bg-[#2c3850] dark:text-[#d5deea]" : "bg-[#2f6fa8] text-white"
            }`}
          >
            {state === "on" ? <BellOff className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
            {state === "on" ? "Turn off" : offLabel}
          </button>
        </div>
      )}
      {error ? <p className="mt-2 text-sm font-bold text-rose-600 dark:text-[#ff9fb5]">{error}</p> : null}
    </div>
  );
}
