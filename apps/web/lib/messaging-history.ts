import type { StaffMessagePage } from "@freshphones/contracts";
import { messagingApi } from "./messaging-api";

export async function loadLatestMessages(
  conversationId: string,
  latestId: string | null,
  isCurrent: () => boolean,
): Promise<StaffMessagePage | null> {
  let page = await messagingApi.messages(conversationId);

  const cursors = new Set<string>();

  while (
    isCurrent() &&
    latestId &&
    page.nextBefore &&
    !page.items.some((item) => {
      return item.id === latestId;
    })
  ) {
    const cursor = page.nextBefore;

    if (cursors.has(cursor)) {
      throw new Error("Could not load the missing message history. Try again.");
    }

    cursors.add(cursor);

    const older = await messagingApi.messages(conversationId, cursor);

    page = {
      items: [...older.items, ...page.items],
      nextBefore: older.nextBefore,
    };
  }

  return isCurrent() ? page : null;
}
