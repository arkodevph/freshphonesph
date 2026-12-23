ALTER TABLE "User" ADD COLUMN "lastActiveAt" TIMESTAMP(3);
ALTER TABLE "Task"
  ADD COLUMN "progressNote" VARCHAR(5000) NOT NULL DEFAULT '',
  ADD COLUMN "progressPercent" INTEGER,
  ADD COLUMN "progressBlocker" VARCHAR(1000) NOT NULL DEFAULT '',
  ADD COLUMN "progressWorkUrl" VARCHAR(2000) NOT NULL DEFAULT '',
  ADD COLUMN "progressUpdatedAt" TIMESTAMP(3),
  ADD CONSTRAINT "Task_progress_percent_range" CHECK ("progressPercent" BETWEEN 0 AND 100);
