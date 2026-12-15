import { formatLongDate, todayISO } from "@/lib/dates";
import type { Task } from "@/lib/types";

/**
 * The task's own date. A task Mum moved to another day keeps its own date and
 * says where it was moved: "12-12-2026 · ↪ moved to today".
 */
export function TaskDate({ task, stacked = false }: { task: Pick<Task, "assignedDate" | "originalDate">; stacked?: boolean }) {
  if (!task.originalDate) return <>{formatLongDate(task.assignedDate)}</>;
  const to = task.assignedDate === todayISO() ? "today" : formatLongDate(task.assignedDate);
  return (
    <>
      {formatLongDate(task.originalDate)}
      <span className={`${stacked ? "block" : "ml-1"} whitespace-nowrap text-xs font-extrabold text-[#2f6fa8] dark:text-[#9ec9f5]`}>
        {stacked ? "" : "· "}↪ moved to {to}
      </span>
    </>
  );
}
