-- CreateEnum
CREATE TYPE "RewardKind" AS ENUM ('STARS', 'STREAK');

-- AlterTable
ALTER TABLE "app_settings" ADD COLUMN     "reminder_days" TEXT NOT NULL DEFAULT '1,2,3,4,5,6',
ADD COLUMN     "reminder_hour" INTEGER NOT NULL DEFAULT 16,
ADD COLUMN     "reminders_paused" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "task_completions" ADD COLUMN     "review_note" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "review_status" TEXT,
ADD COLUMN     "reviewed_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "rewards" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" "RewardKind" NOT NULL,
    "target" INTEGER NOT NULL,
    "given_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rewards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_templates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "type" "TaskType" NOT NULL,
    "subject_id" TEXT NOT NULL,
    "is_important" BOOLEAN NOT NULL DEFAULT false,
    "timer_minutes" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_templates_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "task_templates" ADD CONSTRAINT "task_templates_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

