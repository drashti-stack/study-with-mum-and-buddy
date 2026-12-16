-- Pause for a task's timer: the time spent leaves out the paused time.
ALTER TABLE "task_completions" ADD COLUMN "paused_at" TIMESTAMP(3);
ALTER TABLE "task_completions" ADD COLUMN "paused_seconds" INTEGER NOT NULL DEFAULT 0;
