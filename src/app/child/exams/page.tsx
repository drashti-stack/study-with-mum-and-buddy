import { TaskBrowser } from "@/components/tasks/TaskBrowser";

export default function Page() {
  return (
    <TaskBrowser
      audience="child"
      title="Stars"
      intro="Special work with a star. Open it, look, and tap All done."
      importantOnly
    />
  );
}
