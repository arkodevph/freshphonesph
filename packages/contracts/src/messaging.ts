import { z } from "zod";

export const directConversationSchema = z
  .object({
    recipientId: z.string().uuid(),
    taskId: z.string().uuid().optional(),
  })
  .strict();

export const staffMessageSchema = z
  .object({
    clientId: z.string().uuid(),
    body: z.string().trim().min(1).max(5000),
  })
  .strict();

export const readConversationSchema = z
  .object({ messageId: z.string().uuid() })
  .strict();

export type MessagingPerson = {
  id: string;
  name: string;
  role: string;
  image: string | null;
  active: boolean;
  canStart?: boolean;
  tasks?: { id: string; title: string }[];
};

export type StaffMessage = {
  id: string;
  senderId: string;
  clientId: string;
  body: string;
  createdAt: string;
};

export type StaffConversation = {
  id: string;
  colleague: MessagingPerson;
  lastMessage: StaffMessage | null;
  unread: number;
  access: MessagingAccess;
};

export type StaffMessagePage = {
  items: StaffMessage[];
  nextBefore: string | null;
};

export const messagingRequestSchema = z
  .object({
    recipientId: z.string().uuid(),
    reason: z.string().trim().min(10).max(500),
  })
  .strict();

export const messagingDecisionSchema = z
  .object({
    action: z.enum(["accept", "decline", "block", "revoke", "unblock"]),
  })
  .strict();

export type MessagingAccess = {
  state: string;
  canSend: boolean;
  incoming: boolean;
  blockedByMe: boolean;
  reason: string;
  taskTitle: string | null;
};
