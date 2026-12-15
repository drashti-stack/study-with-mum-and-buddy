"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export type MenuOption = { value: string; label: string };

export function MenuSelect({
  label,
  value,
  options,
  onChange,
  placeholder = "Choose",
}: {
  label: string;
  value: string;
  options: MenuOption[];
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#eadfce] bg-white px-4 py-3 text-left text-base font-bold text-[#243044] shadow-sm outline-none ring-[#d7ebff] transition hover:border-[#c9bba6] focus:border-[#8ebff0] focus:ring-4 dark:border-[#3a465c] dark:bg-[#1e2940] dark:text-[#f4efe6]"
      >
        <span className={`min-w-0 truncate ${selected ? "" : "font-semibold text-[#8b93a1]"}`}>{selected?.label ?? placeholder}</span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-[#7b8494] transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute z-30 mt-2 max-h-64 w-full overflow-auto rounded-2xl border border-[#eadfce] bg-white p-1.5 shadow-[0_18px_40px_rgba(36,48,68,0.14)] dark:border-[#3a465c] dark:bg-[#243044]"
        >
          {options.map((option) => {
            const active = option.value === value;
            return (
              <li key={option.value || "empty"} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold transition ${active ? "bg-[#d7ebff] text-[#1d4f86] dark:bg-[#1f3a5c]" : "text-[#3c4454] hover:bg-[#fff6ea] dark:text-[#f4efe6] dark:hover:bg-[#1e2940]"}`}
                >
                  <span className="min-w-0 truncate">{option.label}</span>
                  {active ? <Check className="h-4 w-4 shrink-0" /> : <span className="h-4 w-4 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
