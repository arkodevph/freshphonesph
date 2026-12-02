-- CreateTable
CREATE TABLE "StaffConversation" (
    "id" UUID NOT NULL,
    "aId" UUID NOT NULL,
    "bId" UUID NOT NULL,
    "readA" BIGINT NOT NULL DEFAULT 0,
    "readB" BIGINT NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffConversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffMessage" (
    "id" UUID NOT NULL,
    "seq" BIGSERIAL NOT NULL,
    "conversationId" UUID NOT NULL,
    "senderId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "body" VARCHAR(5000) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StaffConversation_aId_updatedAt_idx" ON "StaffConversation"("aId", "updatedAt");

-- CreateIndex
CREATE INDEX "StaffConversation_bId_updatedAt_idx" ON "StaffConversation"("bId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "StaffConversation_aId_bId_key" ON "StaffConversation"("aId", "bId");

-- CreateIndex
CREATE UNIQUE INDEX "StaffMessage_seq_key" ON "StaffMessage"("seq");

-- CreateIndex
CREATE INDEX "StaffMessage_conversationId_seq_idx" ON "StaffMessage"("conversationId", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "StaffMessage_senderId_clientId_key" ON "StaffMessage"("senderId", "clientId");

-- AddForeignKey
ALTER TABLE "StaffConversation" ADD CONSTRAINT "StaffConversation_aId_fkey" FOREIGN KEY ("aId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffConversation" ADD CONSTRAINT "StaffConversation_bId_fkey" FOREIGN KEY ("bId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffMessage" ADD CONSTRAINT "StaffMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "StaffConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffMessage" ADD CONSTRAINT "StaffMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Canonical participant order prevents self threads and duplicate pairs.
ALTER TABLE "StaffConversation" ADD CONSTRAINT "StaffConversation_ordered_pair" CHECK ("aId" < "bId");
ALTER TABLE "StaffMessage" ADD CONSTRAINT "StaffMessage_nonempty" CHECK (char_length(btrim(body)) > 0);
