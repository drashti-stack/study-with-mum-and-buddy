import { TaskBrowser } from "@/components/tasks/TaskBrowser";

export default function Page() {
  return (
    <TaskBrowser
      audience="mother"
      title="Tasks"
      intro="Today’s homework and classwork. Clear the date to see every day."
    />
  );
}
