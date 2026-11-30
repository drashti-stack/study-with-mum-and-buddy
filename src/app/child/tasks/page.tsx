import { TaskBrowser } from "@/components/TaskBrowser";

export default function Page() {
  return (
    <TaskBrowser
      audience="child"
      title="My work"
      intro="All the work Mum has given you."
    />
  );
}
