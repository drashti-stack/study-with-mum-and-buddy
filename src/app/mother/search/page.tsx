import { TaskBrowser } from "@/components/tasks/TaskBrowser";

export default function Page() {
  return (
    <TaskBrowser
      audience="mother"
      title="Search"
      intro="Find any task by name or notes, and filter by subject, type, status or date."
      searchPage
    />
  );
}
