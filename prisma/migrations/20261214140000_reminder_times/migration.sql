-- Reminders can now go out at several times a day (e.g. 2:45 pm and 3:00 pm) instead of one hour.
ALTER TABLE "app_settings" ADD COLUMN "reminder_times" TEXT NOT NULL DEFAULT '1445,1500';
ALTER TABLE "app_settings" DROP COLUMN "reminder_hour";
