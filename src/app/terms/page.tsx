import Link from "next/link";
import { APP_NAME } from "@/lib/brand";

export default function TermsPage() {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-6 py-12 text-[#3c4454]">
      <p className="text-sm font-extrabold text-[#2f6fa8]">{APP_NAME}</p>
      <h1 className="mt-2 text-4xl font-extrabold">Terms & Conditions</h1>
      <div className="mt-6 space-y-4 text-lg font-semibold leading-7">
        <p>Study with Mum and Buddy is for a parent and child to keep school work in one place.</p>
        <p>Copyright © 2026 Drashti Mandaviya. All rights reserved. The lessons, pictures, and notes added in the app belong to the family that added them.</p>
        <p>Use the app for your own family’s homework. Do not try to open another family’s account.</p>
      </div>
      <Link href="/login" className="mt-8 inline-flex rounded-full bg-[#243044] px-5 py-3 font-extrabold text-white">
        Back to sign in
      </Link>
    </main>
  );
}
