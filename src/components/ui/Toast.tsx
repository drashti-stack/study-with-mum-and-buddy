"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";

type Toast = { id: number; message: string };

let nextId = 1;
let visible: Toast[] = [];
const none: Toast[] = [];
const listeners = new Set<() => void>();

export function notify(message: string) {
  const toast = { id: nextId++, message };
  visible = [...visible, toast];
  listeners.forEach((listener) => listener());
  window.setTimeout(() => {
    visible = visible.filter((item) => item.id !== toast.id);
    listeners.forEach((listener) => listener());
  }, 4200);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function Toaster() {
  // On the server (and the first paint) there are no toasts, so nothing is portalled before the page is ready.
  const toasts = useSyncExternalStore(subscribe, () => visible, () => none);

  if (toasts.length === 0) return null;

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-5 z-[80] flex justify-center px-4">
      <div className="flex w-full max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <p
            key={toast.id}
            role="status"
            className="flex items-center justify-center gap-2 rounded-full bg-[#243044] px-5 py-3 text-center text-sm font-extrabold text-white shadow-[0_16px_40px_rgba(36,48,68,0.28)] dark:bg-[#2f6fa8]"
          >
            <Check className="h-4 w-4 shrink-0 text-[#ffe9a0]" />
            {toast.message}
          </p>
        ))}
      </div>
    </div>,
    document.body,
  );
}
