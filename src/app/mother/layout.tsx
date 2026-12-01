import { Suspense } from "react";
import { MotherShell } from "@/components/layout/MotherShell";
import { Spinner } from "@/components/ui";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Spinner label="Opening the parent desk" />}>
      <MotherShell>{children}</MotherShell>
    </Suspense>
  );
}
