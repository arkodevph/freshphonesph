import type {
  TaskPresenceInput,
  TaskPresenceSnapshot,
} from "@freshphones/contracts";
import { tsRequest } from "./ts-api";

export function readTaskPresence(id: string, signal: AbortSignal) {
  return tsRequest<TaskPresenceSnapshot>(`/tasks/${id}/presence`, { signal });
}

export function updateTaskPresence(id: string, input: TaskPresenceInput) {
  return tsRequest<TaskPresenceSnapshot>(`/tasks/${id}/presence`, {
    method: "POST",
    signal: AbortSignal.timeout(5000),
    body: JSON.stringify(input),
    keepalive: input.state === "left",
  });
}
