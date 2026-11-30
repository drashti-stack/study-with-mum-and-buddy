import { TaskBrowser } from "@/components/TaskBrowser";

export default function Page() {
  return (
    <TaskBrowser
      audience="mother"
      title="Tasks"
      intro="Homework, classwork, exam stars, and what has been finished."
    />
  );
}
