import { TaskBrowser } from "@/components/TaskBrowser";

export default function Page() {
  return (
    <TaskBrowser
      audience="mother"
      title="Exam preparation"
      intro="Everything marked important for exams, with notes, pictures, and PDFs."
      importantOnly
    />
  );
}
