"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, Home, LogOut, Star } from "lucide-react";
import { APP_NAME } from "@/lib/brand";
import { Buddy } from "@/components/ui/Characters";
import { api } from "@/lib/client";
import type { SessionUser } from "@/lib/types";

const links = [
  { href: "/child", label: "Today", icon: Home, tint: "bg-[#d7ebff] text-[#2f6fa8]" },
  { href: "/child/tasks", label: "My work", icon: BookOpen, tint: "bg-[#fff1c2] text-[#8a6a12]" },
  { href: "/child/exams", label: "Stars", icon: Star, tint: "bg-[#ffe4d4] text-[#b86a45]" },
];

export function ChildShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    api<{ user: SessionUser }>("/api/auth/me").then((data) => setUser(data.user)).catch(() => undefined);
  }, [pathname]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fff6ea] text-[#3c4454]">
      <div className="pointer-events-none absolute -left-16 top-10 h-48 w-48 rounded-full bg-[#ffe08a]/70" />
      <div className="pointer-events-none absolute right-0 top-0 h-56 w-56 rounded-full bg-[#b9e0ff]/80" />
      <div className="pointer-events-none absolute bottom-10 right-16 h-40 w-40 rounded-full bg-[#ffd0e4]/70" />
      <div className="pointer-events-none absolute bottom-24 left-40 h-28 w-28 rounded-full bg-[#c8f6e4]/80" />
      <aside className="fixed inset-y-4 left-4 z-20 hidden w-28 flex-col items-center rounded-[2rem] bg-white/95 p-4 shadow-[0_12px_40px_rgba(120,100,70,0.08)] md:flex">
        <Buddy className="h-20 w-16" />
        <p className="mb-4 mt-2 break-words text-center text-xs font-extrabold leading-tight text-[#3c4454]">{user?.name ?? ""}</p>
        <nav className="flex flex-1 flex-col gap-3">
          {links.map((link) => {
            const active = pathname === link.href;
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex flex-col items-center gap-1 rounded-3xl px-2 py-3 text-xs font-extrabold ${active ? link.tint : "text-[#8b93a1]"}`}
              >
                <Icon className="h-6 w-6" />
                {link.label}
              </Link>
            );
          })}
        </nav>
        <button type="button" onClick={logout} className="rounded-full bg-[#f3efe8] p-3 text-[#6b7280]" aria-label="Log out">
          <LogOut className="h-5 w-5" />
        </button>
      </aside>
      <div className="relative z-10 md:pl-40">
        <header className="flex items-center justify-between gap-3 px-4 py-4 md:px-8">
          <div className="min-w-0">
            <p className="text-sm font-extrabold leading-tight text-[#7eb6ea]">{APP_NAME}</p>
            <p className="truncate text-lg font-extrabold">{user ? `Hello, ${user.name}` : "Hello"}</p>
          </div>
          <button type="button" onClick={logout} className="rounded-full bg-white p-3 shadow-sm md:hidden" aria-label="Log out">
            <LogOut className="h-5 w-5" />
          </button>
        </header>
        <main className="mx-auto max-w-5xl px-4 pb-40 md:px-8 md:pb-16">{children}</main>
        <p className="pointer-events-none fixed inset-x-0 bottom-[5.6rem] z-10 text-center text-xs font-extrabold text-[#8b93a1] md:bottom-4 md:left-40">
          Created by Drashti Mandaviya
        </p>
      </div>
      <nav className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 grid grid-cols-3 gap-2 rounded-[1.75rem] bg-white p-2 shadow-[0_12px_40px_rgba(120,100,70,0.12)] md:hidden">
        {links.map((link) => {
          const active = pathname === link.href;
          const Icon = link.icon;
          return (
            <Link key={link.href} href={link.href} className={`flex flex-col items-center rounded-3xl py-3 text-sm font-extrabold ${active ? link.tint : "text-[#8b93a1]"}`}>
              <Icon className="mb-1 h-6 w-6" />
              {link.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
