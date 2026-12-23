import { z } from "zod";

export const taskPresenceInputSchema = z
  .object({
    sessionId: z.string().uuid(),
    state: z.enum(["viewing", "editing", "left"]),
  })
  .strict();

export type TaskPresenceInput = z.infer<typeof taskPresenceInputSchema>;

export type TaskPresenceSnapshot = {
  available: boolean;
  participants: {
    id: string;
    name: string;
    image: string | null;
    self: boolean;
    state: "viewing" | "editing";
  }[];
};
