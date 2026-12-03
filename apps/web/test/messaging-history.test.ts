import assert from "node:assert/strict";
import { test } from "node:test";
import type { StaffMessage } from "@freshphones/contracts";
import { messagingApi } from "../lib/messaging-api";
import { loadLatestMessages } from "../lib/messaging-history";

const messages = (count: number): StaffMessage[] => {
  return Array.from({ length: count }, (_, index) => {
    return {
      id: String(index + 1),
      senderId: "colleague",
      clientId: String(index + 1),
      body: `Message ${index + 1}`,
      createdAt: new Date(index * 1000).toISOString(),
    };
  });
};

test("reconnect fills burst gaps until retained history overlaps", async () => {
  const original = messagingApi.messages;

  try {
    for (const count of [61, 171]) {
      const rows = messages(count);

      const calls: (string | undefined)[] = [];

      messagingApi.messages = async (_id, before) => {
        calls.push(before);

        const end = before
          ? rows.findIndex((row) => {
              return row.id === before;
            })
          : rows.length;

        const start = Math.max(0, end - 50);

        return {
          items: rows.slice(start, end),
          nextBefore: start ? rows[start].id : null,
        };
      };

      const result = await loadLatestMessages("thread", "1", () => {
        return true;
      });

      assert.deepEqual(
        result?.items.map((row) => {
          return row.id;
        }),
        rows.map((row) => {
          return row.id;
        }),
      );

      assert.equal(result?.nextBefore, null);

      assert.equal(calls.length, Math.ceil(count / 50));

      const overlapping = await loadLatestMessages(
        "thread",
        rows.at(-1)!.id,
        () => {
          return true;
        },
      );

      assert.equal(overlapping?.items.length, 50);

      assert.equal(calls.length, Math.ceil(count / 50) + 1);
    }
  } finally {
    messagingApi.messages = original;
  }
});

test("initial load stays paged and an obsolete selection stops gap reads", async () => {
  const original = messagingApi.messages;

  let current = true;

  let calls = 0;

  messagingApi.messages = async () => {
    calls++;

    current = false;

    return { items: messages(50), nextBefore: "1" };
  };

  try {
    const initial = await loadLatestMessages("thread", null, () => {
      return true;
    });

    assert.equal(initial?.items.length, 50);

    assert.equal(initial?.nextBefore, "1");

    assert.equal(
      await loadLatestMessages("thread", "old", () => {
        return current;
      }),
      null,
    );

    assert.equal(calls, 2);
  } finally {
    messagingApi.messages = original;
  }
});

test("failed gap reads surface an error and can be retried", async () => {
  const original = messagingApi.messages;

  let fail = true;

  messagingApi.messages = async (_id, before) => {
    if (!before) {
      return { items: messages(61).slice(11), nextBefore: "12" };
    }

    if (fail) {
      throw new Error("Synthetic offline gap fetch");
    }

    return { items: messages(11), nextBefore: null };
  };

  try {
    await assert.rejects(
      loadLatestMessages("thread", "1", () => {
        return true;
      }),
      /offline/,
    );

    fail = false;

    assert.equal(
      (
        await loadLatestMessages("thread", "1", () => {
          return true;
        })
      )?.items.length,
      61,
    );
  } finally {
    messagingApi.messages = original;
  }
});

test("a repeated history cursor fails without looping indefinitely", async () => {
  const original = messagingApi.messages;

  let calls = 0;

  messagingApi.messages = async () => {
    calls++;

    return { items: messages(50), nextBefore: "repeated-cursor" };
  };

  try {
    await assert.rejects(
      loadLatestMessages("thread", "missing-message", () => {
        return true;
      }),
      /missing message history/,
    );

    assert.equal(calls, 2);
  } finally {
    messagingApi.messages = original;
  }
});
