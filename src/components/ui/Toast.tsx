"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";

type Toast = { id: number; message: string };

let nextId = 1;
const visible: Toast[] = [];
const listeners = new Set<() => void>();

export function notify(message: string) {
  const toast = { id: nextId++, message };
  visible.push(toast);
  listeners.forEach((listener) => listener());
  window.setTimeout(() => {
    const index = visible.findIndex((item) => item.id === toast.id);
    if (index >= 0) visible.splice(index, 1);
    listeners.forEach((listener) => listener());
  }, 4200);
}

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>(() => [...visible]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    function refresh() {
      setToasts([...visible]);
    }
    listeners.add(refresh);
    refresh();
    setReady(true);
    return () => {
      listeners.delete(refresh);
    };
  }, []);

  if (!ready || toasts.length === 0) return null;

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-5 z-[80] flex justify-center px-4">
      <div className="flex w-full max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <p
            key={toast.id}
            role="status"
            className="flex items-center justify-center gap-2 rounded-full bg-[#243044] px-5 py-3 text-center text-sm font-extrabold text-white shadow-[0_16px_40px_rgba(36,48,68,0.28)]"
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
