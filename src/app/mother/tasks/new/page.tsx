import { TaskForm } from "@/components/TaskForm";

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-3xl font-extrabold">New task</h1>
      <TaskForm />
    </div>
  );
}
