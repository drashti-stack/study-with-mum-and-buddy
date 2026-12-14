import { TaskBrowser } from "@/components/tasks/TaskBrowser";

export default function Page() {
  return (
    <TaskBrowser
      audience="mother"
      title="Tasks"
      intro="Homework and classwork for one day. Use the arrows to change the day."
    />
  );
}
