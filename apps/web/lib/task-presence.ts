import type {
  TaskPresenceInput,
  TaskPresenceSnapshot,
} from "@freshphones/contracts";
import { tsRequest } from "./ts-api";

export function readTaskPresence(id: string) {
  return tsRequest<TaskPresenceSnapshot>(`/tasks/${id}/presence`);
}

export function updateTaskPresence(id: string, input: TaskPresenceInput) {
  return tsRequest<TaskPresenceSnapshot>(`/tasks/${id}/presence`, {
    method: "POST",
    body: JSON.stringify(input),
    keepalive: input.state === "left",
  });
}
