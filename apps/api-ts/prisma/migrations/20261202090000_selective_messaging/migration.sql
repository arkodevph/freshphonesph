ALTER TABLE "StaffConversation"
  ADD COLUMN "scope" VARCHAR(40) NOT NULL DEFAULT 'direct',
  ADD COLUMN "taskId" UUID,
  ADD COLUMN "accessState" VARCHAR(20) NOT NULL DEFAULT 'LEGACY',
  ADD COLUMN "requestedBy" UUID,
  ADD COLUMN "blockedBy" UUID,
  ADD COLUMN "reason" VARCHAR(500) NOT NULL DEFAULT '',
  ADD COLUMN "accessUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "aVersion" INTEGER,
  ADD COLUMN "bVersion" INTEGER;
DROP INDEX "StaffConversation_aId_bId_key";
CREATE UNIQUE INDEX "StaffConversation_aId_bId_scope_key" ON "StaffConversation"("aId", "bId", "scope");
ALTER TABLE "StaffConversation" ADD CONSTRAINT "StaffConversation_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StaffConversation" ADD CONSTRAINT "StaffConversation_scope_check" CHECK (("scope" = 'direct' AND "taskId" IS NULL) OR ("taskId" IS NOT NULL AND "scope" = "taskId"::text));
ALTER TABLE "StaffConversation" ADD CONSTRAINT "StaffConversation_access_check" CHECK ("accessState" IN ('LEGACY','RELATIONSHIP','INVITED','PENDING','ACCEPTED','DECLINED','BLOCKED','REVOKED'));
CREATE INDEX "StaffConversation_requestedBy_accessUpdatedAt_idx" ON "StaffConversation"("requestedBy", "accessUpdatedAt");
ALTER TABLE "StaffConversation" ADD CONSTRAINT "StaffConversation_requester_check" CHECK ("requestedBy" IS NULL OR "requestedBy" IN ("aId", "bId"));
ALTER TABLE "StaffConversation" ADD CONSTRAINT "StaffConversation_blocker_check" CHECK ("blockedBy" IS NULL OR "blockedBy" IN ("aId", "bId"));
