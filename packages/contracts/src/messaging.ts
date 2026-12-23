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
  blockedConversation?: { id: string; byMe: boolean };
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

export const staffGroupSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    memberIds: z.array(z.string().uuid()).min(1).max(100),
  })
  .strict();

export const groupMessageSchema = staffMessageSchema
  .extend({
    important: z.boolean().default(false),
    share: z
      .object({
        title: z.string().trim().min(1).max(120),
        url: z
          .string()
          .trim()
          .max(2000)
          .refine((value) => {
            if (value.startsWith("/system/") && !value.includes("\\")) {
              return true;
            }

            try {
              return ["https:", "http:"].includes(new URL(value).protocol);
            } catch {
              return false;
            }
          }, "Use an http(s) link or a /system/ task link."),
      })
      .strict()
      .optional(),
  })
  .strict();

export type StaffGroupMessage = StaffMessage & {
  sender: { id: string; name: string; role: string };
  important: boolean;
  share: { title: string; url: string } | null;
};

export type StaffGroup = {
  id: string;
  name: string;
  canPublish: boolean;
  members: { id: string; name: string; role: string }[];
  lastMessage: StaffGroupMessage | null;
  unread: number;
};

export type StaffGroupMessagePage = {
  items: StaffGroupMessage[];
  nextBefore: string | null;
};

export type StaffGroupInput = z.infer<typeof staffGroupSchema>;

export type StaffGroupMessageInput = z.infer<typeof groupMessageSchema>;

export const messagingTypingSchema = z.object({ active: z.boolean() }).strict();
