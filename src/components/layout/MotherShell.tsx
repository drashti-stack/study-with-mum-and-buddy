"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  AlarmClock,
  Bell,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  FileText,
  Gift,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Star,
  Sun,
  X,
} from "lucide-react";
import { APP_NAME } from "@/lib/brand";
import { announceNotificationsChanged, api, logOut, NOTIFICATIONS_CHANGED } from "@/lib/client";
import type { AppNotification, SessionUser } from "@/lib/types";
import { NavigationLoader } from "@/components/ui";
import { Toaster } from "@/components/ui/Toast";
import { Buddy } from "@/components/ui/Characters";

const links = [
  { href: "/mother", label: "Dashboard", icon: LayoutDashboard, tint: "bg-[#d7ebff] text-[#2f6fa8] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]" },
  { href: "/mother/tasks", label: "Tasks", icon: ClipboardList, tint: "bg-[#fff1c2] text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]" },
  { href: "/mother/search", label: "Search", icon: Search, tint: "bg-[#e7f3ff] text-[#2f6fa8] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]" },
  { href: "/mother/overdue", label: "Overdue", icon: AlarmClock, tint: "bg-[#ffd6e0] text-[#9a3458] dark:bg-[#4a2433] dark:text-[#f3a0b8]" },
  { href: "/mother/exams", label: "Exam preparation", icon: Star, tint: "bg-[#ffe4d4] text-[#b86a45] dark:bg-[#4a2f24] dark:text-[#ffb48a]" },
  { href: "/mother/calendar", label: "Calendar", icon: CalendarDays, tint: "bg-[#d5f5ea] text-[#1f7a68] dark:bg-[#1f4038] dark:text-[#7fd6b4]" },
  { href: "/mother/progress", label: "Progress", icon: ChartColumn, tint: "bg-[#ece4ff] text-[#6d56b0] dark:bg-[#352c52] dark:text-[#c7b8f5]" },
  { href: "/mother/report", label: "Weekly report", icon: FileText, tint: "bg-[#d7ebff] text-[#1d4f86] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]" },
  { href: "/mother/rewards", label: "Rewards", icon: Gift, tint: "bg-[#fff1c2] text-[#8a6a12] dark:bg-[#3d3420] dark:text-[#f6d77a]" },
  { href: "/mother/notifications", label: "Notifications", icon: Bell, tint: "bg-[#ffd6e0] text-[#9a3458] dark:bg-[#4a2433] dark:text-[#f3a0b8]" },
  { href: "/mother/settings", label: "Settings", icon: Settings, tint: "bg-[#e7f3ff] text-[#2f6fa8] dark:bg-[#1f3a5c] dark:text-[#9ec9f5]" },
];

// Mum's light/dark choice, remembered on this device.
const THEME_KEY = "mother-theme";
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

export function MotherShell({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    () => (window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light"),
    () => "light" as const,
  );
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [notes, setNotes] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [showNotes, setShowNotes] = useState(false);
  // The page a tap is moving away from; the loader shows until the path changes.
  const [movingFrom, setMovingFrom] = useState<string | null>(null);
  const moving = movingFrom === pathname;
  const setMoving = (on: boolean) => setMovingFrom(on ? pathname : null);

  useEffect(() => {
    api<{ user: SessionUser }>("/api/auth/me").then((data) => setUser(data.user)).catch(() => undefined);
  }, []);

  useEffect(() => {
    function load() {
      api<{ notifications: AppNotification[]; unreadCount: number }>("/api/notifications")
        .then((data) => {
          setNotes(data.notifications);
          setUnread(data.unreadCount);
        })
        .catch(() => undefined);
    }
    function onChanged(event: Event) {
      if ((event as CustomEvent).detail !== "bell") load();
    }
    load();
    window.addEventListener(NOTIFICATIONS_CHANGED, onChanged);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, onChanged);
  }, [pathname]);

  // Scrolling the page closes the bell list, so it does not hang over the page.
  // (Scrolling inside the list itself does not reach the window, so it stays open then.)
  useEffect(() => {
    if (!showNotes) return;
    function onScroll() {
      setShowNotes(false);
      setNotes((current) => current.map((note) => ({ ...note, readAt: note.readAt ?? new Date().toISOString() })));
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [showNotes]);

  // Opening the bell marks everything as read. The list keeps its highlight
  // until the bell is closed, so Mum can still see which ones were new.
  async function toggleNotes() {
    const opening = !showNotes;
    setShowNotes(opening);
    if (!opening) {
      // Closing: drop the "new" highlight now that Mum has seen them.
      setNotes((current) => current.map((note) => ({ ...note, readAt: note.readAt ?? new Date().toISOString() })));
      return;
    }
    if (unread === 0) return;
    setUnread(0);
    await api("/api/notifications", { method: "POST", body: JSON.stringify({ all: true }) }).catch(() => undefined);
    announceNotificationsChanged("bell");
  }

  async function logout() {
    await logOut();
    router.push("/login");
    router.refresh();
  }

  async function openNote(note: AppNotification) {
    if (!note.readAt) {
      setUnread((count) => Math.max(0, count - 1));
      await api("/api/notifications", { method: "POST", body: JSON.stringify({ id: note.id }) }).catch(() => undefined);
      announceNotificationsChanged();
    }
    setShowNotes(false);
    if (note.taskId) {
      setMoving(true);
      router.push(`/mother/tasks/${note.taskId}`);
    }
  }

  return (
    <div className={`relative min-h-screen overflow-x-hidden bg-[#fff6ea] text-[#3c4454] dark:bg-[#172033] dark:text-[#f4efe6] ${theme === "dark" ? "dark" : ""}`}>
      <NavigationLoader active={moving} />
      <Toaster />
      <div className="pointer-events-none absolute -left-16 top-16 h-48 w-48 rounded-full bg-[#ffe08a]/70 dark:opacity-20" />
      <div className="pointer-events-none absolute right-0 top-0 h-56 w-56 rounded-full bg-[#b9e0ff]/80 dark:opacity-20" />
      <div className="pointer-events-none absolute bottom-8 right-10 h-40 w-40 rounded-full bg-[#ffd0e4]/70 dark:opacity-20" />
      <div className="pointer-events-none absolute bottom-24 left-80 h-28 w-28 rounded-full bg-[#c8f6e4]/80 dark:opacity-20" />
      <aside className={`fixed inset-y-3 left-3 z-40 flex w-72 max-w-[85vw] flex-col overflow-y-auto rounded-[2rem] bg-white/95 p-4 text-[#3c4454] shadow-[0_16px_40px_rgba(120,100,70,0.12)] transition-transform lg:translate-x-0 dark:bg-[#243044]/95 dark:text-[#f4efe6] ${open ? "translate-x-0" : "-translate-x-[110%]"}`}>
        <div className="flex items-center gap-3 px-2 py-3">
          <Buddy className="h-16 w-14 shrink-0" />
          <p className="min-w-0 text-sm font-extrabold leading-tight text-[#7eb6ea]">{APP_NAME}</p>
        </div>
        <nav className="mt-2 flex-1 space-y-1">
          {links.map((link) => {
            const active = link.href === "/mother" ? pathname === "/mother" : pathname === link.href || pathname.startsWith(`${link.href}/`);
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => {
                  setOpen(false);
                  if (pathname !== link.href) setMoving(true);
                }}
                className={`flex items-center gap-3 rounded-2xl px-3 py-3 font-extrabold ${active ? link.tint : "text-[#8b93a1] hover:bg-[#fff8ee] dark:hover:bg-[#2c3850]"}`}
              >
                <Icon className="h-5 w-5" />
                {link.label}
              </Link>
            );
          })}
        </nav>
        <button type="button" onClick={logout} className="mt-3 flex items-center gap-3 rounded-2xl px-3 py-3 font-extrabold text-[#8b93a1] hover:bg-[#fff8ee] dark:hover:bg-[#2c3850] dark:text-[#9aa6b8]" aria-label="Log out">
          <LogOut className="h-5 w-5" />
          Log out
        </button>
      </aside>
      {open ? <button className="fixed inset-0 z-30 bg-[#243044]/30 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}
      <div className="relative z-10 lg:pl-[19.5rem]">
        <header className="flex items-center justify-between gap-3 px-4 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" className="shrink-0 rounded-full bg-white p-3 shadow-sm lg:hidden dark:bg-[#243044]" onClick={() => setOpen((value) => !value)} aria-label="Menu">
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <p className="truncate text-lg font-extrabold">{user ? `Hello, ${user.name}` : "Hello"}</p>
          </div>
          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="rounded-full bg-white p-3 shadow-sm dark:bg-[#243044]"
              aria-label={theme === "dark" ? "Light mode" : "Dark mode"}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
            >
              {theme === "dark" ? <Sun className="h-5 w-5 text-[#f6c94a]" /> : <Moon className="h-5 w-5" />}
            </button>
            <button type="button" className="relative rounded-full bg-white p-3 shadow-sm dark:bg-[#243044]" onClick={() => void toggleNotes()} aria-label="Notifications">
              <Bell className="h-5 w-5" />
              {unread > 0 ? <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-[#e36b8a]" /> : null}
            </button>
            <button type="button" onClick={logout} className="rounded-full bg-white p-3 shadow-sm lg:hidden dark:bg-[#243044]" aria-label="Log out">
              <LogOut className="h-5 w-5" />
            </button>
            {showNotes ? (
              <div className="fixed inset-x-4 top-20 z-30 max-h-[70vh] overflow-y-auto rounded-[1.5rem] bg-white p-3 shadow-[0_18px_40px_rgba(36,48,68,0.16)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-14 sm:w-80 dark:bg-[#243044]">
                {notes.length === 0 ? <p className="px-2 py-4 text-sm font-bold text-[#8b93a1] dark:text-[#9aa6b8]">No notifications yet.</p> : null}
                {notes.slice(0, 6).map((note) => (
                  <button key={note.id} type="button" onClick={() => openNote(note)} className={`block w-full rounded-2xl px-3 py-2 text-left hover:bg-[#fff8ee] dark:hover:bg-[#2c3850] ${note.readAt ? "" : "bg-amber-50 dark:bg-[#3a3424]"}`}>
                    <p className="font-extrabold">{note.title}</p>
                    <p className="text-sm font-bold text-[#5c6574] dark:text-[#b7c0ce]">{note.body}</p>
                  </button>
                ))}
                <Link href="/mother/notifications" className="mt-2 block text-center text-sm font-extrabold text-[#2f6fa8] dark:text-[#9ec9f5]" onClick={() => setShowNotes(false)}>
                  See all
                </Link>
              </div>
            ) : null}
          </div>
        </header>
        <main className="px-4 pb-4 lg:pb-16">{children}</main>
        <footer className="px-4 pb-8 pt-8 text-center lg:fixed lg:bottom-3 lg:left-[19.5rem] lg:right-0 lg:z-10 lg:pb-0 lg:pt-0">
          <p className="text-[11px] font-bold leading-5 text-[#8b93a1] dark:text-[#9aa6b8]">Copyright © 2026 Drashti Mandaviya - All rights reserved</p>
        </footer>
      </div>
    </div>
  );
}
