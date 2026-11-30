"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  BookOpen,
  CalendarDays,
  Library,
  ChartColumn,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  Star,
  X,
} from "lucide-react";
import { APP_NAME } from "@/lib/brand";
import { api } from "@/lib/client";
import type { AppNotification, SessionUser } from "@/lib/types";

const links = [
  { href: "/mother", label: "Dashboard", icon: LayoutDashboard },
  { href: "/mother/tasks", label: "Tasks", icon: ClipboardList },
  { href: "/mother/tasks/new", label: "New task", icon: Plus },
  { href: "/mother/subjects", label: "Subjects", icon: Library },
  { href: "/mother/exams", label: "Exam preparation", icon: Star },
  { href: "/mother/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/mother/progress", label: "Progress", icon: ChartColumn },
  { href: "/mother/notifications", label: "Notifications", icon: Bell },
  { href: "/mother/settings", label: "Settings", icon: Settings },
];

export function MotherShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [notes, setNotes] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [showNotes, setShowNotes] = useState(false);

  useEffect(() => {
    api<{ user: SessionUser }>("/api/auth/me").then((data) => setUser(data.user)).catch(() => undefined);
    api<{ notifications: AppNotification[]; unreadCount: number }>("/api/notifications")
      .then((data) => {
        setNotes(data.notifications);
        setUnread(data.unreadCount);
      })
      .catch(() => undefined);
  }, [pathname]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function openNote(note: AppNotification) {
    if (!note.readAt) {
      await api("/api/notifications", { method: "POST", body: JSON.stringify({ id: note.id }) });
      setUnread((count) => Math.max(0, count - 1));
    }
    setShowNotes(false);
    if (note.taskId) router.push(`/mother/tasks/${note.taskId}`);
  }

  return (
    <div className="min-h-screen bg-[#f6f1e8] text-[#3c4454]">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-white text-[#3c4454] shadow-[0_12px_40px_rgba(120,100,70,0.08)] transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center gap-3 px-5 py-6">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#d7ebff] text-[#2f6fa8]">
            <BookOpen className="h-6 w-6" />
          </span>
          <div>
            <p className="text-base font-extrabold leading-tight">{APP_NAME}</p>
            <p className="text-xs font-bold text-[#8b93a1]">Parent desk</p>
          </div>
        </div>
        <nav className="space-y-1 px-3 pb-8">
          {links.map((link) => {
            const active = pathname === link.href;
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-2xl px-3 py-3 font-bold ${active ? "bg-[#d7ebff] text-[#2f6fa8]" : "text-[#5c6574] hover:bg-[#fff8ee]"}`}
              >
                <Icon className="h-5 w-5" />
                {link.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      {open ? <button className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}
      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-[#f6f1e8]/90 px-4 py-3 backdrop-blur">
          <button type="button" className="shrink-0 rounded-xl p-2 lg:hidden" onClick={() => setOpen((value) => !value)} aria-label="Menu">
            {open ? <X /> : <Menu />}
          </button>
          <p className="min-w-0 flex-1 truncate font-extrabold">{user ? `Hello, ${user.name}` : "Parent desk"}</p>
          <div className="relative flex items-center gap-2">
            <button type="button" className="relative rounded-full p-2" onClick={() => setShowNotes((value) => !value)} aria-label="Notifications">
              <Bell />
              {unread > 0 ? <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-rose-500" /> : null}
            </button>
            <button type="button" onClick={logout} className="rounded-full p-2" aria-label="Log out">
              <LogOut />
            </button>
            {showNotes ? (
              <div className="fixed inset-x-4 top-16 z-30 max-h-[70vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80">
                {notes.length === 0 ? <p className="px-2 py-4 text-sm text-slate-500">No notifications yet.</p> : null}
                {notes.slice(0, 6).map((note) => (
                  <button key={note.id} type="button" onClick={() => openNote(note)} className="block w-full rounded-xl px-2 py-2 text-left hover:bg-slate-50">
                    <p className="font-bold">{note.title}</p>
                    <p className="text-sm text-slate-500">{note.body}</p>
                  </button>
                ))}
                <Link href="/mother/notifications" className="mt-2 block text-center text-sm font-bold text-[#2f6fa8]" onClick={() => setShowNotes(false)}>
                  See all
                </Link>
              </div>
            ) : null}
          </div>
        </header>
        <main className="p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
