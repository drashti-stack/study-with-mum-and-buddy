import { Suspense } from "react";
import { MotherShell } from "@/components/layout/MotherShell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-6 font-bold text-slate-500">Loading the parent desk...</div>}>
      <MotherShell>{children}</MotherShell>
    </Suspense>
  );
}
