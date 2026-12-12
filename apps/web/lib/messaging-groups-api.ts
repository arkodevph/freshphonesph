import type {
  StaffGroup,
  StaffGroupInput,
  StaffGroupMessage,
  StaffGroupMessageInput,
  StaffGroupMessagePage,
} from "@freshphones/contracts";
import { tsRequest } from "./ts-api";

export const messagingGroupsApi = {
  list: () => {
    return tsRequest<StaffGroup[]>("/messaging/groups");
  },
  create: (input: StaffGroupInput) => {
    return tsRequest<{ id: string }>("/messaging/groups", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  history: (id: string, before?: string) => {
    return tsRequest<StaffGroupMessagePage>(
      `/messaging/groups/${id}/messages${before ? `?before=${encodeURIComponent(before)}` : ""}`,
    );
  },
  send: (id: string, input: StaffGroupMessageInput) => {
    return tsRequest<StaffGroupMessage>(`/messaging/groups/${id}/messages`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  read: (id: string, messageId: string) => {
    return tsRequest(`/messaging/groups/${id}/read`, {
      method: "POST",
      body: JSON.stringify({ messageId }),
    });
  },
};
