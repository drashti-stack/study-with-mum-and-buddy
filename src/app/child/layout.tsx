import { Suspense } from "react";
import { ChildShell } from "@/components/layout/ChildShell";
import { Spinner } from "@/components/ui";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Spinner label="Getting your work ready" />}>
      <ChildShell>{children}</ChildShell>
    </Suspense>
  );
}
