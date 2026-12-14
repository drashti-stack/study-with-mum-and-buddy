"use client";

import { useEffect } from "react";
import { Trash2 } from "lucide-react";
import { BusyLabel } from "@/components/ui";

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  busy = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#243044]/40 p-4 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="w-full max-w-md rounded-[2rem] bg-white p-6 shadow-xl dark:bg-[#243044]"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-title" className="text-2xl font-extrabold text-[#243044] dark:text-[#f4efe6]">
          {title}
        </h2>
        <p className="mt-2 font-semibold text-[#5c6574] dark:text-[#b7c0ce]">{body}</p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-full bg-[#f3efe8] px-5 py-3 font-extrabold text-[#243044] dark:bg-[#2c3850] dark:text-[#f4efe6]">
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-3 font-extrabold text-white disabled:opacity-60"
          >
            <Trash2 className="h-5 w-5" />
            {busy ? <BusyLabel label="Deleting" /> : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
