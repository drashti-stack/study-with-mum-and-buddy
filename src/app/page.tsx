import Link from "next/link";
import { APP_NAME } from "@/lib/brand";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6">
      <p className="text-sm font-extrabold text-[#2f6fa8]">{APP_NAME}</p>
      <h1 className="mt-2 text-4xl font-extrabold text-[#3c4454]">Homework, notes, and star work in one place.</h1>
      <Link href="/login" className="mt-6 w-fit rounded-full bg-[#243044] px-5 py-3 font-extrabold text-white shadow-sm transition hover:bg-[#1a2433]">
        Sign in
      </Link>
    </main>
  );
}
