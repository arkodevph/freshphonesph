import type {
  MessagingPerson,
  StaffConversation,
  StaffMessage,
  StaffMessagePage,
} from "@freshphones/contracts";
import { tsRequest } from "./ts-api";

export const messagingApi = {
  typing: (id: string, active?: boolean) => {
    return tsRequest<{ typing: boolean }>(
      `/messaging/conversations/${id}/typing`,
      active === undefined
        ? undefined
        : {
            method: "POST",
            body: JSON.stringify({ active }),
          },
    );
  },
  people: (query: string) => {
    return tsRequest<MessagingPerson[]>(
      `/messaging/people?q=${encodeURIComponent(query)}`,
    );
  },
  conversations: () => {
    return tsRequest<StaffConversation[]>("/messaging/conversations");
  },
  start: (recipientId: string, taskId?: string) => {
    return tsRequest<{ id: string }>("/messaging/conversations", {
      method: "POST",
      body: JSON.stringify({ recipientId, taskId }),
    });
  },
  request: (recipientId: string, reason: string) => {
    return tsRequest<{ id: string }>("/messaging/requests", {
      method: "POST",
      body: JSON.stringify({ recipientId, reason }),
    });
  },
  decide: (
    id: string,
    action: "accept" | "decline" | "block" | "revoke" | "unblock",
  ) => {
    return tsRequest(`/messaging/conversations/${id}/access`, {
      method: "POST",
      body: JSON.stringify({ action }),
    });
  },
  messages: (id: string, before?: string) => {
    return tsRequest<StaffMessagePage>(
      `/messaging/conversations/${id}/messages${before ? `?before=${encodeURIComponent(before)}` : ""}`,
    );
  },
  send: (id: string, body: { body: string; clientId: string }) => {
    return tsRequest<StaffMessage>(`/messaging/conversations/${id}/messages`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  read: (id: string, messageId: string) => {
    return tsRequest(`/messaging/conversations/${id}/read`, {
      method: "POST",
      body: JSON.stringify({ messageId }),
    });
  },
};
