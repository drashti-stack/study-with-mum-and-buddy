import { Suspense } from "react";
import { NewTaskScreen } from "@/components/tasks/TaskForm";

export default function Page() {
  return (
    <Suspense fallback={<p className="font-bold text-slate-500">Loading form...</p>}>
      <NewTaskScreen />
    </Suspense>
  );
}
