"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { BookOpen, Home, LogOut, Moon, Star, Sun, Type } from "lucide-react";
import { APP_NAME } from "@/lib/brand";
import { NavigationLoader } from "@/components/ui";
import { Buddy } from "@/components/ui/Characters";
import { Celebration } from "@/components/ui/Celebration";
import { api, logOut } from "@/lib/client";
import type { SessionUser } from "@/lib/types";

const links = [
  { href: "/child", label: "Today", icon: Home, tint: "bg-[#d7ebff] text-[#2f6fa8] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]" },
  { href: "/child/tasks", label: "My work", icon: BookOpen, tint: "bg-[#fff1c2] text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]" },
  { href: "/child/exams", label: "Stars", icon: Star, tint: "bg-[#ffe4d4] text-[#b86a45] dark:bg-[#4a2f24] dark:text-[#ffb48a]" },
];

// "Large text" lives in localStorage so it stays on for this phone.
const BIG_TEXT_KEY = "child-big-text";
const bigTextListeners = new Set<() => void>();
function subscribeBigText(listener: () => void) {
  bigTextListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    bigTextListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
// The child's light/dark choice, remembered on this device.
const THEME_KEY = "child-theme";
const themeListeners = new Set<() => void>();
function subscribeTheme(listener: () => void) {
  themeListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    themeListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
function setTheme(theme: "light" | "dark") {
  window.localStorage.setItem(THEME_KEY, theme);
  themeListeners.forEach((listener) => listener());
}

function setBigText(on: boolean) {
  window.localStorage.setItem(BIG_TEXT_KEY, on ? "1" : "0");
  bigTextListeners.forEach((listener) => listener());
}

export function ChildShell({ children }: { children: React.ReactNode }) {
  const bigText = useSyncExternalStore(
    subscribeBigText,
    () => window.localStorage.getItem(BIG_TEXT_KEY) === "1",
    () => false,
  );

  // Every size in the app is in rem, so changing the root font size scales the whole screen.
  useEffect(() => {
    document.documentElement.style.fontSize = bigText ? "118.75%" : "";
    return () => {
      document.documentElement.style.fontSize = "";
    };
  }, [bigText]);

  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  // The page a tap is moving away from; the loader shows until the path changes.
  const [movingFrom, setMovingFrom] = useState<string | null>(null);
  const moving = movingFrom === pathname;
  const setMoving = (on: boolean) => setMovingFrom(on ? pathname : null);
  const theme = useSyncExternalStore(
    subscribeTheme,
    () => (window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light"),
    () => "light" as const,
  );

  useEffect(() => {
    api<{ user: SessionUser }>("/api/auth/me").then((data) => setUser(data.user)).catch(() => undefined);
  }, [pathname]);

  async function logout() {
    await logOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className={`relative min-h-screen overflow-x-hidden bg-[#fff6ea] text-[#3c4454] dark:bg-[#172033] dark:text-[#f4efe6] ${theme === "dark" ? "dark" : ""}`}>
      <NavigationLoader active={moving} />
      <Celebration />
      <div className="pointer-events-none absolute -left-16 top-10 h-48 w-48 rounded-full bg-[#ffe08a]/70 dark:opacity-20" />
      <div className="pointer-events-none absolute right-0 top-0 h-56 w-56 rounded-full bg-[#b9e0ff]/80 dark:opacity-20" />
      <div className="pointer-events-none absolute bottom-10 right-16 h-40 w-40 rounded-full bg-[#ffd0e4]/70 dark:opacity-20" />
      <div className="pointer-events-none absolute bottom-24 left-40 h-28 w-28 rounded-full bg-[#c8f6e4]/80 dark:opacity-20" />
      <aside className="fixed inset-y-4 left-4 z-20 hidden w-28 flex-col items-center rounded-[2rem] bg-white/95 p-4 shadow-[0_12px_40px_rgba(120,100,70,0.08)] md:flex dark:bg-[#243044]/95 dark:shadow-[0_12px_40px_rgba(0,0,0,0.28)]">
        <Buddy className="h-20 w-16" />
        <p className="mb-4 mt-2 break-words text-center text-xs font-extrabold leading-tight text-[#3c4454] dark:text-[#f4efe6]">{user?.name ?? ""}</p>
        <nav className="flex flex-1 flex-col gap-3">
          {links.map((link) => {
            const active = pathname === link.href;
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => {
                  if (pathname !== link.href) setMoving(true);
                }}
                className={`flex flex-col items-center gap-1 rounded-3xl px-2 py-3 text-xs font-extrabold ${active ? link.tint : "text-[#8b93a1]"}`}
              >
                <Icon className="h-6 w-6" />
                {link.label}
              </Link>
            );
          })}
        </nav>
        <button type="button" onClick={logout} className="rounded-full bg-[#f3efe8] p-3 text-[#6b7280] dark:bg-[#2c3850] dark:text-[#d5deea]" aria-label="Log out">
          <LogOut className="h-5 w-5" />
        </button>
      </aside>
      <div className="relative z-10 md:pl-[8.75rem]">
        <header className="flex items-center justify-between gap-3 px-4 py-4">
          <p className="line-clamp-2 min-w-0 flex-1 text-sm font-extrabold leading-tight text-[#5b9bd8] sm:text-lg dark:text-[#cfe4fa]">{APP_NAME}</p>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              aria-label={bigText ? "Normal text size" : "Large text"}
              aria-pressed={bigText}
              title={bigText ? "Normal text size" : "Large text"}
              onClick={() => setBigText(!bigText)}
              className={`inline-flex items-center gap-0.5 rounded-full p-2.5 font-extrabold sm:p-3 shadow-sm ${bigText ? "bg-[#2f6fa8] text-white" : "bg-white text-[#5c6574] dark:bg-[#243044] dark:text-[#d5deea]"}`}
            >
              <Type className="h-5 w-5" />
              <span className="text-xs">{bigText ? "−" : "+"}</span>
            </button>
            <div className="flex rounded-full bg-white p-1 shadow-sm dark:bg-[#243044]" role="group" aria-label="Colour mode">
              <button
                type="button"
                aria-label="Light"
                aria-pressed={theme === "light"}
                onClick={() => setTheme("light")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-2 text-sm font-extrabold sm:px-3 ${theme === "light" ? "bg-[#fff1c2] text-[#8a6a12]" : "text-[#8b93a1]"}`}
              >
                <Sun className="h-4 w-4" />
                <span className="hidden sm:inline">Light</span>
              </button>
              <button
                type="button"
                aria-label="Dark"
                aria-pressed={theme === "dark"}
                onClick={() => setTheme("dark")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-2 text-sm font-extrabold sm:px-3 ${theme === "dark" ? "bg-[#2f6fa8] text-white" : "text-[#8b93a1]"}`}
              >
                <Moon className="h-4 w-4" />
                <span className="hidden sm:inline">Dark</span>
              </button>
            </div>
            <button type="button" onClick={logout} className="rounded-full bg-white p-2.5 shadow-sm md:hidden dark:bg-[#243044]" aria-label="Log out">
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </header>
        <main className="min-w-0 px-4 md:pb-16">{children}</main>
        <footer className="px-4 pb-36 pt-8 text-center md:fixed md:bottom-3 md:left-[8.75rem] md:right-0 md:z-10 md:pb-0 md:pt-0">
          <p className="text-[11px] font-bold leading-5 text-[#8b93a1] dark:text-[#9aa6b8]">
            Copyright © 2026 Drashti Mandaviya - All rights reserved
          </p>
        </footer>
      </div>
      <nav className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 grid grid-cols-3 gap-2 rounded-[1.75rem] bg-white p-2 shadow-[0_12px_40px_rgba(120,100,70,0.12)] md:hidden dark:bg-[#243044] dark:shadow-[0_12px_40px_rgba(0,0,0,0.28)]">
        {links.map((link) => {
          const active = pathname === link.href;
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => {
                if (pathname !== link.href) setMoving(true);
              }}
              className={`flex flex-col items-center rounded-3xl py-2.5 text-sm font-extrabold ${active ? link.tint : "text-[#8b93a1] dark:text-[#9aa6b8]"}`}
            >
              <Icon className="mb-1 h-6 w-6" />
              {link.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
