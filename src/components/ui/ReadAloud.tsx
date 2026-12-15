"use client";

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { canSpeak, speak, stopSpeaking } from "@/lib/speech";

export function ReadAloud({ text, label = "Read to me", className = "" }: { text: string; label?: string; className?: string }) {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => () => stopSpeaking(), []);

  if (!canSpeak()) return null;

  return (
    <button
      type="button"
      onClick={() => {
        if (speaking) {
          stopSpeaking();
          setSpeaking(false);
          return;
        }
        setSpeaking(true);
        speak(text, () => setSpeaking(false));
      }}
      aria-pressed={speaking}
      className={`inline-flex items-center gap-2 rounded-full bg-[#ece4ff] px-4 py-3 whitespace-nowrap font-extrabold text-[#6d56b0] shadow-sm dark:bg-[#352c52] dark:text-[#c7b8f5] ${className}`}
    >
      {speaking ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
      {speaking ? "Stop" : label}
    </button>
  );
}
