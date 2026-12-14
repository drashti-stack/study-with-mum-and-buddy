import { TaskBrowser } from "@/components/tasks/TaskBrowser";

export default function Page() {
  return (
    <TaskBrowser
      audience="mother"
      title="Overdue"
      intro="Unfinished tasks from earlier days. Move them to today or delete them."
      overdueOnly
    />
  );
}
