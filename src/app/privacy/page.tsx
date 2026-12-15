import Link from "next/link";
import { APP_NAME, CHILD_NAME } from "@/lib/brand";

export default function PrivacyPage() {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-6 py-12 text-[#3c4454]">
      <p className="text-sm font-extrabold text-[#2f6fa8]">{APP_NAME}</p>
      <h1 className="mt-2 text-4xl font-extrabold">Privacy Policy</h1>
      <div className="mt-6 space-y-4 text-lg font-semibold leading-7">
        <p>This app stores the family accounts, tasks, notes, pictures, and PDFs that Mum adds for {CHILD_NAME}.</p>
        <p>Those details are shown only to the signed-in parent and child. Passwords are stored in a protected form, and the sign-in cookie stays on this device.</p>
        <p>Drashti Mandaviya does not sell this information.</p>
      </div>
      <Link href="/login" className="mt-8 inline-flex rounded-full bg-[#243044] px-5 py-3 font-extrabold text-white">
        Back to sign in
      </Link>
    </main>
  );
}
