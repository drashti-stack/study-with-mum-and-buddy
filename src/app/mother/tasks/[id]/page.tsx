import { Suspense } from "react";
import { TaskDetailScreen } from "@/components/tasks/TaskDetail";
import { Spinner } from "@/components/ui";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<Spinner label="Loading task" />}>
      <TaskDetailScreen audience="mother" />
    </Suspense>
  );
}
