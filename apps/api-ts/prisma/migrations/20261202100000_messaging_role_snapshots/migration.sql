-- Do not infer historic approval roles: existing grants without snapshots require renewed consent.
ALTER TABLE "StaffConversation" ADD COLUMN "aRole" "Role", ADD COLUMN "bRole" "Role";
