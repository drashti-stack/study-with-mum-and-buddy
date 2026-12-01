import { Suspense } from "react";
import { ChildShell } from "@/components/layout/ChildShell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-6 font-bold text-slate-500">Getting your work ready...</div>}>
      <ChildShell>{children}</ChildShell>
    </Suspense>
  );
}
