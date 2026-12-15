import { TaskBrowser } from "@/components/tasks/TaskBrowser";

export default async function Page({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const { date } = await searchParams;
  return (
    <TaskBrowser
      key={typeof date === "string" ? date : "today"}
      audience="mother"
      title="Tasks"
      intro="Homework and classwork for one day. Use the arrows to change the day."
      initialDate={typeof date === "string" ? date : undefined}
    />
  );
}
