-- Mum's message to the child
ALTER TABLE "app_settings" ADD COLUMN "child_message" TEXT NOT NULL DEFAULT '';
ALTER TABLE "app_settings" ADD COLUMN "child_message_at" TIMESTAMP(3);

-- Optional time limit per task
ALTER TABLE "tasks" ADD COLUMN "timer_minutes" INTEGER;

-- Photo of finished work sent by the child
ALTER TABLE "task_attachments" ADD COLUMN "is_proof" BOOLEAN NOT NULL DEFAULT false;

-- Phone notifications
CREATE TABLE "push_subscriptions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "push_subscriptions_endpoint_key" ON "push_subscriptions"("endpoint");
CREATE INDEX "push_subscriptions_user_id_idx" ON "push_subscriptions"("user_id");

ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
