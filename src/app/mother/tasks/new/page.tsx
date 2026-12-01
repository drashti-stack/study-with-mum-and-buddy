import { Suspense } from "react";
import { NewTaskScreen } from "@/components/tasks/TaskForm";
import { Spinner } from "@/components/ui";

export default function Page() {
  return (
    <Suspense fallback={<Spinner label="Loading the form" />}>
      <NewTaskScreen />
    </Suspense>
  );
}
