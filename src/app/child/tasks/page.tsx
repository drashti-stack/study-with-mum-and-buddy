import { TaskBrowser } from "@/components/tasks/TaskBrowser";

export default function Page() {
  return (
    <TaskBrowser
      audience="child"
      title="My work"
      intro="Today’s work. Clear the date to see every day."
    />
  );
}
