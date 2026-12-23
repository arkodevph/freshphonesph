CREATE TABLE "StaffGroup" (
  "id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "creatorId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StaffGroup_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StaffGroup_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "StaffGroup_creatorId_idx" ON "StaffGroup"("creatorId");
CREATE TABLE "StaffGroupMember" (
  "groupId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "readSeq" BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT "StaffGroupMember_pkey" PRIMARY KEY ("groupId", "userId"),
  CONSTRAINT "StaffGroupMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "StaffGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "StaffGroupMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "StaffGroupMember_userId_groupId_idx" ON "StaffGroupMember"("userId", "groupId");
CREATE TABLE "StaffGroupMessage" (
  "id" UUID NOT NULL,
  "seq" BIGSERIAL NOT NULL,
  "groupId" UUID NOT NULL,
  "senderId" UUID NOT NULL,
  "clientId" UUID NOT NULL,
  "body" VARCHAR(5000) NOT NULL,
  "important" BOOLEAN NOT NULL DEFAULT FALSE,
  "shareTitle" VARCHAR(120),
  "shareUrl" VARCHAR(2000),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StaffGroupMessage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StaffGroupMessage_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "StaffGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "StaffGroupMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "StaffGroupMessage_seq_key" ON "StaffGroupMessage"("seq");
CREATE UNIQUE INDEX "StaffGroupMessage_senderId_clientId_key" ON "StaffGroupMessage"("senderId", "clientId");
CREATE INDEX "StaffGroupMessage_groupId_seq_idx" ON "StaffGroupMessage"("groupId", "seq");
