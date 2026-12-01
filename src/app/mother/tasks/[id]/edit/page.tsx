import { Suspense } from "react";
import { EditTaskScreen } from "@/components/tasks/TaskForm";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<p className="font-bold text-slate-500">Loading task...</p>}>
      <div className="mx-auto max-w-3xl space-y-4">
        <h1 className="text-3xl font-extrabold">Edit task</h1>
        <EditTaskScreen />
      </div>
    </Suspense>
  );
}
