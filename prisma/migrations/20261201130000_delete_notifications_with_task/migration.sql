DELETE FROM "notifications" WHERE "task_id" IS NULL;

ALTER TABLE "notifications" DROP CONSTRAINT "notifications_task_id_fkey";

ALTER TABLE "notifications" ADD CONSTRAINT "notifications_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
