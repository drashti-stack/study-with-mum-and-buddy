import { Suspense } from "react";
import { TaskDetailScreen } from "@/components/tasks/TaskDetail";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<p className="font-bold text-slate-500">Loading task...</p>}>
      <TaskDetailScreen audience="mother" />
    </Suspense>
  );
}
