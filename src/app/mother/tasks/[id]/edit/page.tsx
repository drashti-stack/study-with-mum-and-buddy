import { Suspense } from "react";
import { EditTaskScreen } from "@/components/tasks/TaskForm";
import { Spinner } from "@/components/ui";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<Spinner label="Loading task" />}>
      <div className="mx-auto max-w-3xl space-y-4">
        <h1 className="text-3xl font-extrabold">Edit task</h1>
        <EditTaskScreen />
      </div>
    </Suspense>
  );
}
