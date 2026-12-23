import "reflect-metadata";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import { Client } from "pg";
import type { INestApplication } from "@nestjs/common";
import type { Role } from "@freshphones/contracts";
import { createApp } from "../src/app";
import { Database } from "../src/database";
import { hashPassword } from "../src/auth/password";
import { safeUser } from "../src/auth/auth.service";
import { describe } from "../src/retention/manifest";
import { MessagingGroupsService } from "../src/messaging/groups.service";
import { MessagingService } from "../src/messaging/messaging.service";
import { RealtimeController } from "../src/realtime/realtime.controller";
import { resetLoopbackLoginAttempts } from "./helpers/login-attempts";

const url = process.env.TEST_DATABASE_URL;

if (
  !url ||
  !["localhost", "127.0.0.1"].includes(new URL(url).hostname) ||
  !new URL(url).pathname.endsWith("_test")
) {
  throw new Error("Dedicated local TEST_DATABASE_URL ending _test required.");
}

const origin = "http://localhost:3100",
  suffix = randomUUID(),
  password = "Synthetic-messaging-password-123!";

let app: INestApplication,
  db: Database,
  base: string,
  conversation: string,
  clientId: string,
  batchId: string;

const users = new Map<string, { id: string; cookie: string }>();

const threads = new Set<string>();

async function request(actor: string | null, path: string, body?: unknown) {
  return fetch(`${base}/api${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Origin: origin,
      ...(actor ? { Cookie: users.get(actor)!.cookie } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

before(async () => {
  app = await createApp({
    NODE_ENV: "test",
    REDIS_URL: process.env.TEST_REDIS_URL,
    REDIS_NAMESPACE: `messaging-test-${suffix}`,
    HOST: "127.0.0.1",
    PORT: 4100,
    DATABASE_URL: url!,
    WEB_ORIGIN: origin,
    JWT_SECRET: "synthetic-messaging-secret-at-least-32-characters",
    LOCAL_DEMO_AUTH: false,
    EMAIL_FROM: "synthetic@example.test",
    CUSTOMER_REMINDER_DAYS_BEFORE: "",
    PRIVATE_STORAGE_PROVIDER: "local",
    PRIVATE_STORAGE_S3_REGION: "ap-southeast-1",
  });

  await app.listen(0, "127.0.0.1");

  base = await app.getUrl();

  db = app.get(Database);

  await resetLoopbackLoginAttempts(db);

  const batch = await db.batch.create({
    data: {
      code: `MSG-${suffix}`,
      model: "Synthetic",
      startDate: new Date("2026-01-01"),
      endDate: new Date("2026-12-31"),
    },
  });

  batchId = batch.id;

  const client = await db.client.create({
    data: {
      name: "Synthetic messaging customer",
      email: "",
      phone: "",
      batchId,
    },
  });

  clientId = client.id;

  const passwordHash = await hashPassword(password);

  for (const role of [
    "AGENT",
    "PIONEER_AGENT",
    "BATCH_MANAGER",
    "CEO",
    "COO",
    "CSR",
    "FINANCE_OFFICER",
    "SYSTEM_ADMIN",
    "CUSTOMER",
  ] satisfies Role[]) {
    const email = `msg-${role.toLowerCase()}-${suffix}@example.test`;

    const user = await db.user.create({
      data: {
        name: `Synthetic ${role}`,
        email,
        passwordHash,
        role,
        ...(role === "CUSTOMER" ? { clientId } : {}),
      },
    });

    users.set(role, { id: user.id, cookie: "" });

    const login = await request(null, "/auth/login", { email, password });

    assert.equal(login.status, 200, await login.clone().text());

    users.get(role)!.cookie = login.headers
      .getSetCookie()
      .map((value) => {
        return value.split(";")[0];
      })
      .join("; ");
  }

  await db.user.update({
    where: { id: users.get("CSR")!.id },
    data: { supervisorId: users.get("COO")!.id },
  });
});

after(async () => {
  try {
    if (db) {
      await db.staffGroup.deleteMany({
        where: {
          creatorId: {
            in: [...users.values()].map((user) => {
              return user.id;
            }),
          },
        },
      });

      await db.changeEvent.deleteMany({
        where: { recordId: { in: [...threads] } },
      });

      await db.staffConversation.deleteMany({
        where: {
          OR: [
            {
              aId: {
                in: [...users.values()].map((user) => {
                  return user.id;
                }),
              },
            },
            {
              bId: {
                in: [...users.values()].map((user) => {
                  return user.id;
                }),
              },
            },
          ],
        },
      });

      await db.supportMessage.deleteMany({
        where: { supportCase: { clientId } },
      });

      await db.supportCase.deleteMany({ where: { clientId } });

      await db.auditEntry.deleteMany({
        where: {
          actorId: {
            in: [...users.values()].map((u) => {
              return u.id;
            }),
          },
        },
      });

      await db.task.deleteMany({
        where: {
          creatorId: {
            in: [...users.values()].map((u) => {
              return u.id;
            }),
          },
        },
      });

      await db.user.updateMany({
        where: {
          id: {
            in: [...users.values()].map((u) => {
              return u.id;
            }),
          },
        },
        data: { supervisorId: null },
      });

      await db.user.deleteMany({
        where: {
          id: {
            in: [...users.values()].map((user) => {
              return user.id;
            }),
          },
        },
      });

      await db.client.delete({ where: { id: clientId } });

      await db.batch.delete({ where: { id: batchId } });
    }
  } finally {
    await app?.close();
  }
});

test("messaging rejects unauthenticated and customer access; directory is staff-only and minimal", async () => {
  assert.equal((await request(null, "/messaging/conversations")).status, 401);

  assert.equal((await request("CUSTOMER", "/messaging/people")).status, 403);

  const people = await (
    await request("COO", "/messaging/people?q=Synthetic")
  ).json();

  assert(
    people.some((person: { id: string }) => {
      return person.id === users.get("CSR")!.id;
    }),
  );

  assert(
    !people.some((person: { id: string }) => {
      return person.id === users.get("CUSTOMER")!.id;
    }),
  );

  assert(
    !people.some((person: { id: string }) => {
      return person.id === users.get("COO")!.id;
    }),
  );

  for (const person of people) {
    assert.deepEqual(Object.keys(person).sort(), [
      "active",
      "canStart",
      "id",
      "image",
      "name",
      "role",
      "tasks",
    ]);
  }
});

test("concurrent starts in either direction produce one conversation; invalid recipients are denied", async () => {
  const responses = await Promise.all(
    Array.from({ length: 6 }, (_, index) => {
      return request(index % 2 ? "COO" : "CSR", "/messaging/conversations", {
        recipientId: users.get(index % 2 ? "CSR" : "COO")!.id,
      });
    }),
  );

  const ids = await Promise.all(
    responses.map(async (response) => {
      assert.equal(response.status, 201, await response.clone().text());

      return (await response.json()).id;
    }),
  );

  assert.equal(new Set(ids).size, 1);

  conversation = ids[0];

  threads.add(conversation);

  assert.equal(
    (
      await request("COO", "/messaging/conversations", {
        recipientId: users.get("COO")!.id,
      })
    ).status,
    400,
  );

  assert.equal(
    (
      await request("COO", "/messaging/conversations", {
        recipientId: users.get("CUSTOMER")!.id,
      })
    ).status,
    404,
  );
});

test("typing is private, expires, validates input and respects pair-wide blocks", async () => {
  const path = `/messaging/conversations/${conversation}/typing`;

  assert.equal((await request(null, path)).status, 401);

  assert.equal((await request("SYSTEM_ADMIN", path)).status, 404);

  assert.equal((await request("CUSTOMER", path)).status, 403);

  assert.equal((await request("COO", path, { active: "yes" })).status, 400);

  assert.equal((await request("COO", path, { active: true })).status, 201);

  if (process.env.TEST_REDIS_URL) {
    // The producer intentionally rejects commands while its connection starts.
    await setTimeout(300);

    await request("COO", path, { active: true });

    assert.equal((await (await request("CSR", path)).json()).typing, true);

    assert.equal((await (await request("COO", path)).json()).typing, false);

    await request("COO", path, { active: false });

    assert.equal((await (await request("CSR", path)).json()).typing, false);

    await request("COO", path, { active: true });

    await setTimeout(6200);

    assert.equal((await (await request("CSR", path)).json()).typing, false);
  }

  await db.staffConversation.update({
    where: { id: conversation },
    data: { accessState: "BLOCKED", blockedBy: users.get("COO")!.id },
  });

  try {
    assert.equal(
      (await (await request("CSR", path, { active: true })).json()).typing,
      false,
    );

    assert.equal((await (await request("COO", path)).json()).typing, false);
  } finally {
    await db.staffConversation.update({
      where: { id: conversation },
      data: { accessState: "LEGACY", blockedBy: null },
    });
  }
});

test("messages are participant-only, including admins; retries persist once and cannot change payload", async () => {
  const eventsBeforeSend = await db.changeEvent.count({
    where: { entity: "staff-message", recordId: conversation },
  });

  const input = {
    clientId: randomUUID(),
    body: "Private synthetic conversation",
  };

  const sent = await Promise.all(
    Array.from({ length: 5 }, () => {
      return request(
        "COO",
        `/messaging/conversations/${conversation}/messages`,
        input,
      );
    }),
  );

  const ids = await Promise.all(
    sent.map(async (response) => {
      assert.equal(response.status, 201, await response.clone().text());

      return (await response.json()).id;
    }),
  );

  assert.equal(new Set(ids).size, 1);

  assert.equal(
    await db.staffMessage.count({ where: { conversationId: conversation } }),
    1,
  );

  assert.equal(
    await db.changeEvent.count({
      where: { entity: "staff-message", recordId: conversation },
    }),
    eventsBeforeSend + 1,
  );

  assert.equal(
    (
      await request(
        "COO",
        `/messaging/conversations/${conversation}/messages`,
        { ...input, body: "Changed" },
      )
    ).status,
    409,
  );

  assert.equal(
    (
      await request(
        "COO",
        `/messaging/conversations/${conversation}/messages`,
        { clientId: randomUUID(), body: " " },
      )
    ).status,
    400,
  );

  assert.equal(
    (
      await request(
        "COO",
        `/messaging/conversations/${conversation}/messages`,
        { clientId: randomUUID(), body: "x".repeat(5001) },
      )
    ).status,
    400,
  );

  assert.equal(
    (
      await request(
        "COO",
        `/messaging/conversations/${conversation}/messages`,
        { clientId: randomUUID(), body: "x", senderId: users.get("CSR")!.id },
      )
    ).status,
    400,
  );

  for (const actor of ["FINANCE_OFFICER", "SYSTEM_ADMIN"]) {
    assert.equal(
      (
        await request(
          actor,
          `/messaging/conversations/${conversation}/messages`,
        )
      ).status,
      404,
    );

    assert.equal(
      (
        await request(
          actor,
          `/messaging/conversations/${conversation}/messages`,
          { clientId: randomUUID(), body: "intrusion" },
        )
      ).status,
      404,
    );

    assert.equal(
      (
        await request(actor, `/messaging/conversations/${conversation}/read`, {
          messageId: ids[0],
        })
      ).status,
      404,
    );

    const list = await (
      await request(actor, "/messaging/conversations")
    ).json();

    assert(
      !list.some((item: { id: string }) => {
        return item.id === conversation;
      }),
    );
  }

  const events = app.get(RealtimeController);

  for (const actor of ["CEO", "COO", "CSR", "SYSTEM_ADMIN", "CUSTOMER"]) {
    const user = await db.user.findUniqueOrThrow({
      where: { id: users.get(actor)!.id },
    });

    assert.equal(
      await events["visible"](user as never, {
        entity: "staff-message",
        recordId: conversation,
      }),
      ["COO", "CSR"].includes(actor),
    );
  }
});

test("read receipts only cover displayed messages and never move backwards", async () => {
  const first = await db.staffMessage.findFirstOrThrow({
    where: { conversationId: conversation },
  });

  const second = await (
    await request("COO", `/messaging/conversations/${conversation}/messages`, {
      clientId: randomUUID(),
      body: "Newer unread message",
    })
  ).json();

  await request("CSR", `/messaging/conversations/${conversation}/read`, {
    messageId: first.id,
  });

  let list = await (await request("CSR", "/messaging/conversations")).json();

  assert.equal(
    list.find((row: { id: string }) => {
      return row.id === conversation;
    }).unread,
    1,
  );

  await request("CSR", `/messaging/conversations/${conversation}/read`, {
    messageId: second.id,
  });

  await request("CSR", `/messaging/conversations/${conversation}/read`, {
    messageId: first.id,
  });

  list = await (await request("CSR", "/messaging/conversations")).json();

  assert.equal(
    list.find((row: { id: string }) => {
      return row.id === conversation;
    }).unread,
    0,
  );

  assert.equal(
    (
      await request("CSR", `/messaging/conversations/${conversation}/read`, {
        messageId: randomUUID(),
      })
    ).status,
    400,
  );
});

test("history pages are stable and retain all messages; revoked accounts cannot send", async () => {
  await db.staffMessage.createMany({
    data: Array.from({ length: 60 }, (_, i) => {
      return {
        conversationId: conversation,
        senderId: users.get("COO")!.id,
        clientId: randomUUID(),
        body: `Synthetic history ${i}`,
      };
    }),
  });

  const first = await (
    await request("CSR", `/messaging/conversations/${conversation}/messages`)
  ).json();

  assert.equal(first.items.length, 50);

  assert(first.nextBefore);

  const older = await (
    await request(
      "CSR",
      `/messaging/conversations/${conversation}/messages?before=${first.nextBefore}`,
    )
  ).json();

  assert.equal(
    new Set(
      [...older.items, ...first.items].map((row) => {
        return row.id;
      }),
    ).size,
    62,
  );

  assert.equal(older.nextBefore, null);

  assert.equal(
    (
      await request(
        "CSR",
        `/messaging/conversations/${conversation}/messages?before=${randomUUID()}`,
      )
    ).status,
    400,
  );

  await db.user.update({
    where: { id: users.get("CSR")!.id },
    data: { active: false },
  });

  assert.equal(
    (
      await request(
        "COO",
        `/messaging/conversations/${conversation}/messages`,
        { clientId: randomUUID(), body: "Inactive recipient" },
      )
    ).status,
    403,
  );

  assert(
    [401, 403].includes(
      (
        await request(
          "CSR",
          `/messaging/conversations/${conversation}/messages`,
        )
      ).status,
    ),
  );

  await db.user.update({
    where: { id: users.get("CSR")!.id },
    data: { active: true },
  });
});

test("CEO receives the live stream while private events remain participant-only", async () => {
  const stream = await request("CEO", "/events");

  assert.equal(stream.status, 200);

  assert.match(stream.headers.get("content-type") ?? "", /text\/event-stream/);

  const reader = stream.body!.getReader();

  try {
    const first = await reader.read();

    assert.match(new TextDecoder().decode(first.value), /event: ready/);
  } finally {
    await reader.cancel();
  }

  const response = await request("CEO", "/messaging/conversations", {
    recipientId: users.get("CSR")!.id,
  });

  assert.equal(response.status, 201);

  const { id } = await response.json();

  threads.add(id);

  const events = app.get(RealtimeController);

  const actor = await db.user.findUniqueOrThrow({
    where: { id: users.get("CEO")!.id },
  });

  assert.equal(
    await events["visible"](actor as never, {
      entity: "staff-message",
      recordId: id,
    }),
    true,
  );

  assert.equal(
    await events["visible"](actor as never, {
      entity: "staff-message",
      recordId: conversation,
    }),
    false,
  );
});

test("selective messaging: old CEO threads, pending approval, recipient decisions, revocation and invitations", async () => {
  const agent = users.get("AGENT")!.id;

  const ceo = users.get("CEO")!.id;

  const [aId, bId] = [agent, ceo].sort();

  const legacy = await db.staffConversation.create({ data: { aId, bId } });

  threads.add(legacy.id);

  const send = (actor: string, id: string) => {
    return request(actor, `/messaging/conversations/${id}/messages`, {
      clientId: randomUUID(),
      body: "Permission boundary probe",
    });
  };

  assert.equal(
    (await request("AGENT", "/messaging/conversations", { recipientId: ceo }))
      .status,
    403,
  );

  assert.equal(
    (await send("AGENT", legacy.id)).status,
    403,
    "old threads cannot grant CEO access",
  );

  const reason = "Escalate a customer delivery issue";

  const responses = await Promise.all(
    Array.from({ length: 4 }, () => {
      return request("AGENT", "/messaging/requests", {
        recipientId: ceo,
        reason,
      });
    }),
  );

  for (const response of responses) {
    assert.equal(response.status, 201, await response.clone().text());
  }

  assert.equal(
    await db.auditEntry.count({
      where: { actorId: agent, action: "messaging.pending" },
    }),
    1,
  );

  assert.equal((await send("AGENT", legacy.id)).status, 403);

  assert.equal(
    (await send("CEO", legacy.id)).status,
    403,
    "recipient cannot send before accepting",
  );

  assert.equal(
    (
      await request("AGENT", `/messaging/conversations/${legacy.id}/access`, {
        action: "accept",
      })
    ).status,
    403,
  );

  assert.equal(
    (
      await request(
        "SYSTEM_ADMIN",
        `/messaging/conversations/${legacy.id}/access`,
        { action: "accept" },
      )
    ).status,
    404,
  );

  assert.equal(
    (
      await request("CEO", `/messaging/conversations/${legacy.id}/access`, {
        action: "accept",
      })
    ).status,
    201,
  );

  assert.equal((await send("AGENT", legacy.id)).status, 201);

  assert.equal(
    (
      await request("CEO", `/messaging/conversations/${legacy.id}/access`, {
        action: "revoke",
      })
    ).status,
    201,
  );

  assert.equal((await send("AGENT", legacy.id)).status, 403);

  assert.equal(
    (
      await request("AGENT", "/messaging/requests", {
        recipientId: ceo,
        reason,
      })
    ).status,
    403,
  );

  assert.equal(
    (await request("CEO", "/messaging/conversations", { recipientId: agent }))
      .status,
    403,
    "revoke is not undone by reopening",
  );

  const invited = await request("CEO", "/messaging/conversations", {
    recipientId: users.get("PIONEER_AGENT")!.id,
  });

  assert.equal(invited.status, 201);

  const { id } = await invited.json();

  threads.add(id);

  assert.equal(
    (await send("PIONEER_AGENT", id)).status,
    201,
    "CEO-initiated invitation allows replies",
  );

  await db.user.update({
    where: { id: users.get("PIONEER_AGENT")!.id },
    data: { name: "Synthetic renamed pioneer", version: { increment: 1 } },
  });

  assert.equal(
    (await send("CEO", id)).status,
    201,
    "profile edits preserve approved contact",
  );

  await db.user.update({
    where: { id: users.get("PIONEER_AGENT")!.id },
    data: { role: "AGENT", version: { increment: 1 } },
  });

  assert.equal(
    (await send("CEO", id)).status,
    403,
    "role changes expire a grant",
  );

  await db.user.update({
    where: { id: users.get("PIONEER_AGENT")!.id },
    data: { role: "PIONEER_AGENT" },
  });
});

test("supervisor reassignment, task scope and pair-wide block are enforced on every send", async () => {
  const agent = users.get("AGENT")!.id,
    manager = users.get("BATCH_MANAGER")!.id;

  await db.user.update({
    where: { id: agent },
    data: { supervisorId: manager },
  });

  const direct = await request("AGENT", "/messaging/conversations", {
    recipientId: manager,
  });

  assert.equal(direct.status, 201);

  const { id } = await direct.json();

  threads.add(id);

  const send = (thread: string) => {
    return request("AGENT", `/messaging/conversations/${thread}/messages`, {
      clientId: randomUUID(),
      body: "Scoped work message",
    });
  };

  assert.equal((await send(id)).status, 201);

  await db.user.update({ where: { id: agent }, data: { supervisorId: null } });

  assert.equal((await send(id)).status, 403);

  const task = await db.task.create({
    data: {
      title: "Synthetic scoped task",
      creatorId: manager,
      assigneeId: agent,
      deadline: new Date(Date.now() + 86400000),
    },
  });

  const context = await request("AGENT", "/messaging/conversations", {
    recipientId: manager,
    taskId: task.id,
  });

  assert.equal(context.status, 201, await context.clone().text());

  const taskId = (await context.json()).id;

  threads.add(taskId);

  assert.notEqual(taskId, id);

  assert.equal((await send(taskId)).status, 201);

  assert.equal(
    (await send(id)).status,
    403,
    "task access never grants general DMs",
  );

  await db.task.update({
    where: { id: task.id },
    data: { assigneeId: users.get("CSR")!.id },
  });

  assert.equal((await send(taskId)).status, 403);

  await db.task.update({ where: { id: task.id }, data: { assigneeId: agent } });

  assert.equal(
    (
      await request("BATCH_MANAGER", `/messaging/conversations/${id}/access`, {
        action: "block",
      })
    ).status,
    201,
  );

  assert.equal(
    (await send(taskId)).status,
    403,
    "a task cannot bypass a pair-wide block",
  );

  assert.equal(
    (
      await request("AGENT", `/messaging/conversations/${id}/access`, {
        action: "unblock",
      })
    ).status,
    403,
  );

  assert.equal(
    (
      await request("BATCH_MANAGER", `/messaging/conversations/${id}/access`, {
        action: "unblock",
      })
    ).status,
    201,
  );

  assert.equal(
    (await send(id)).status,
    403,
    "unblock does not restore a revoked grant",
  );

  await db.task.update({ where: { id: task.id }, data: { status: "DONE" } });

  assert.equal((await send(taskId)).status, 403);

  assert.equal(
    (
      await request("AGENT", "/messaging/conversations", {
        recipientId: manager,
        taskId: randomUUID(),
      })
    ).status,
    403,
  );
});

test("declined requests cannot be spammed and customer/staff request boundaries hold", async () => {
  const recipientId = users.get("FINANCE_OFFICER")!.id;

  const body = {
    recipientId,
    reason: "Need permission to discuss a reconciliation",
  };

  assert.equal(
    (await request("CUSTOMER", "/messaging/requests", body)).status,
    403,
  );

  const response = await request("AGENT", "/messaging/requests", body);

  assert.equal(response.status, 201);

  const { id } = await response.json();

  threads.add(id);

  assert.equal(
    (
      await request("AGENT", "/messaging/requests", {
        ...body,
        reason: "Another reason to send a duplicate",
      })
    ).status,
    409,
  );

  assert.equal(
    (
      await request(
        "FINANCE_OFFICER",
        `/messaging/conversations/${id}/access`,
        { action: "decline" },
      )
    ).status,
    201,
  );

  assert.equal(
    (await request("AGENT", "/messaging/requests", body)).status,
    403,
  );

  assert.equal(
    (
      await request("AGENT", "/messaging/requests", {
        ...body,
        reason: "short",
      })
    ).status,
    400,
  );

  assert.equal(
    (
      await request("AGENT", "/messaging/requests", {
        ...body,
        recipientId: users.get("CUSTOMER")!.id,
      })
    ).status,
    404,
  );
});

test("request budget is atomic across concurrent recipients", async () => {
  // The agent submitted two requests in the earlier scenarios, leaving three slots.
  const targets = ["COO", "CSR", "SYSTEM_ADMIN", "PIONEER_AGENT"];

  const responses = await Promise.all(
    targets.map((role) => {
      return request("AGENT", "/messaging/requests", {
        recipientId: users.get(role)!.id,
        reason: "Synthetic bounded access request for work",
      });
    }),
  );

  assert.deepEqual(
    responses
      .map((r) => {
        return r.status;
      })
      .sort(),
    [201, 201, 201, 403],
  );

  const requests = await db.auditEntry.count({
    where: { actorId: users.get("AGENT")!.id, action: "messaging.pending" },
  });

  assert.equal(requests, 5);
});

test("stale pending approvals require a renewed request and current account snapshots", async () => {
  const body = {
    recipientId: users.get("FINANCE_OFFICER")!.id,
    reason: "Discuss a synthetic reconciliation task",
  };

  const initial = await request("COO", "/messaging/requests", body);

  assert.equal(initial.status, 201);

  const { id } = await initial.json();

  threads.add(id);

  const finance = await db.user.update({
    where: { id: body.recipientId },
    data: { role: "RECORDS", version: { increment: 1 } },
  });

  const login = await request(null, "/auth/login", {
    email: finance.email,
    password,
  });

  assert.equal(login.status, 200);

  users.get("FINANCE_OFFICER")!.cookie = login.headers
    .getSetCookie()
    .map((value) => {
      return value.split(";")[0];
    })
    .join("; ");

  assert.equal(
    (
      await request(
        "FINANCE_OFFICER",
        `/messaging/conversations/${id}/access`,
        { action: "accept" },
      )
    ).status,
    403,
  );

  const renewed = await request("COO", "/messaging/requests", body);

  assert.equal(renewed.status, 201);

  assert.equal((await renewed.json()).id, id);

  assert.equal(
    (
      await request(
        "FINANCE_OFFICER",
        `/messaging/conversations/${id}/access`,
        { action: "accept" },
      )
    ).status,
    201,
  );

  assert.equal(
    (
      await request("COO", `/messaging/conversations/${id}/messages`, {
        clientId: randomUUID(),
        body: "Renewed permission probe",
      })
    ).status,
    201,
  );
});

test("audited messaging changes follow account-update lock order", async () => {
  const messaging = app.get(MessagingService);

  for (const action of ["start", "request", "accept"] as const) {
    const actor = await db.user.create({
      data: {
        name: `Lock-order ${action} sender`,
        email: `lock-${action}-sender-${suffix}@example.test`,
        passwordHash: "Synthetic unavailable login",
        role: action === "start" ? "CEO" : "COO",
      },
    });

    const recipient = await db.user.create({
      data: {
        name: `Lock-order ${action} recipient`,
        email: `lock-${action}-recipient-${suffix}@example.test`,
        passwordHash: "Synthetic unavailable login",
        role: "CSR",
      },
    });

    users.set(`LOCK_${action}_A`, { id: actor.id, cookie: "" });

    users.set(`LOCK_${action}_B`, { id: recipient.id, cookie: "" });

    const input = {
      recipientId: recipient.id,
      reason: "Synthetic account-update lock-order regression",
    };

    const initial =
      action === "accept"
        ? await messaging.requestAccess(safeUser(actor), input)
        : null;

    if (initial) {
      threads.add(initial.id);
    }

    const holder = new Client({ connectionString: url });

    await holder.connect();

    await holder.query("BEGIN");

    await holder.query("SET LOCAL statement_timeout = '4s'");

    await holder.query("SELECT pg_advisory_xact_lock(740015)");

    const operation =
      action === "start"
        ? messaging.start(safeUser(actor), recipient.id)
        : action === "request"
          ? messaging.requestAccess(safeUser(actor), input)
          : messaging.decide(safeUser(recipient), initial!.id, "accept");

    const pending = operation.then(
      (value) => {
        return { value };
      },
      (error: unknown) => {
        return { error };
      },
    );

    try {
      let waiting = false;

      for (let attempt = 0; attempt < 100; attempt++) {
        const result = await holder.query<{ waiting: boolean }>(
          `SELECT EXISTS (
            SELECT 1 FROM pg_locks
            WHERE locktype = 'advisory' AND objid = 740015 AND NOT granted
          ) AS waiting`,
        );

        if (result.rows[0].waiting) {
          waiting = true;

          break;
        }

        await setTimeout(20);
      }

      assert.equal(
        waiting,
        true,
        `${action} should wait for the business lock`,
      );

      // The previous order already held User FOR SHARE here and deadlocked
      // against this account update, which owns the business lock first.
      await holder.query('UPDATE "User" SET name = name WHERE id = $1', [
        actor.id,
      ]);

      await holder.query("COMMIT");

      const result = await pending;

      if ("error" in result) {
        throw result.error;
      }

      if ("id" in result.value) {
        threads.add(result.value.id);
      }
    } finally {
      await holder.query("ROLLBACK");

      await pending;

      await holder.end();
    }
  }
});

test("CEO and COO may deliberately invite any active staff; ordinary staff still wait for consent", async () => {
  const target = await db.user.create({
    data: {
      name: "Leadership invitation probe",
      email: `invitation-${suffix}@example.test`,
      role: "RECORDS",
      passwordHash: "unavailable",
    },
  });

  users.set("INVITATION_TARGET", { id: target.id, cookie: "" });

  assert.equal(
    (
      await request("AGENT", "/messaging/conversations", {
        recipientId: target.id,
      })
    ).status,
    403,
  );

  for (const role of ["CEO", "COO"]) {
    const directory = await (
      await request(role, "/messaging/people?q=Leadership invitation probe")
    ).json();

    assert.equal(
      directory.find((person: { id: string }) => {
        return person.id === target.id;
      }).canStart,
      true,
    );

    const response = await request(role, "/messaging/conversations", {
      recipientId: target.id,
    });

    assert.equal(response.status, 201);

    const { id } = await response.json();

    threads.add(id);

    assert.equal(
      (
        await request(role, `/messaging/conversations/${id}/messages`, {
          clientId: randomUUID(),
          body: "Leadership update",
        })
      ).status,
      201,
    );

    const targetUser = await db.user.findUniqueOrThrow({
      where: { id: target.id },
    });

    await app.get(MessagingService).send(safeUser(targetUser), id, {
      clientId: randomUUID(),
      body: "Staff reply after invitation",
    });

    await app.get(MessagingService).decide(safeUser(targetUser), id, "block");

    const blockedForLeader = await app.get(MessagingService).people(
      safeUser(
        await db.user.findUniqueOrThrow({
          where: { id: users.get(role)!.id },
        }),
      ),
      target.name,
    );

    assert.deepEqual(
      blockedForLeader.find((person) => {
        return person.id === target.id;
      })?.blockedConversation,
      { id, byMe: false },
    );

    const blockedForOwner = await app
      .get(MessagingService)
      .people(safeUser(targetUser), "Synthetic");

    assert.deepEqual(
      blockedForOwner.find((person) => {
        return person.id === users.get(role)!.id;
      })?.blockedConversation,
      { id, byMe: true },
    );

    assert.equal(
      (
        await request(role, "/messaging/conversations", {
          recipientId: target.id,
        })
      ).status,
      403,
    );
  }
});

test("staff groups enforce membership, leadership publishing, important shares and idempotent retries", async () => {
  const body = {
    name: "Operations important updates",
    memberIds: [users.get("AGENT")!.id, users.get("CEO")!.id],
  };

  assert.equal((await request(null, "/messaging/groups")).status, 401);

  for (const actor of ["AGENT", "COO", "CUSTOMER"]) {
    assert.equal((await request(actor, "/messaging/groups", body)).status, 403);
  }

  assert.equal(
    (
      await request("CEO", "/messaging/groups", {
        ...body,
        memberIds: [users.get("CUSTOMER")!.id],
      })
    ).status,
    400,
  );

  const created = await request("SYSTEM_ADMIN", "/messaging/groups", body);

  assert.equal(created.status, 201, await created.clone().text());

  const { id } = await created.json();

  threads.add(id);

  const retention = await describe(
    db,
    { scope: "EMPLOYEE", subjectId: users.get("SYSTEM_ADMIN")!.id },
    users.get("CEO")!.id,
  );

  assert(
    retention.blockers.some((reason) => {
      return reason.includes("created groups");
    }),
  );

  const outsider = users.get("BATCH_MANAGER")!.id;

  for (const actor of ["CUSTOMER", "BATCH_MANAGER", "COO"]) {
    assert.equal(
      (await request(actor, `/messaging/groups/${id}/messages`)).status,
      actor === "CUSTOMER" ? 403 : 404,
    );
  }

  assert.equal((await request("CUSTOMER", "/messaging/groups")).status, 403);

  const message = {
    clientId: randomUUID(),
    body: "Important task handoff",
    important: true,
    share: { title: "Review assigned tasks", url: "/system/tasks" },
  };

  assert.equal(
    (await request("AGENT", `/messaging/groups/${id}/messages`, message))
      .status,
    403,
  );

  assert.equal(
    (
      await request("CEO", `/messaging/groups/${id}/messages`, {
        ...message,
        share: { ...message.share, url: "javascript:alert(1)" },
      })
    ).status,
    400,
  );

  const responses = await Promise.all(
    Array.from({ length: 3 }, () => {
      return request("CEO", `/messaging/groups/${id}/messages`, message);
    }),
  );

  const messageIds = await Promise.all(
    responses.map(async (response) => {
      assert.equal(response.status, 201, await response.clone().text());

      return (await response.json()).id;
    }),
  );

  assert.equal(new Set(messageIds).size, 1);

  assert.equal(
    (
      await request("CEO", `/messaging/groups/${id}/messages`, {
        ...message,
        important: false,
      })
    ).status,
    409,
  );

  const history = await (
    await request("AGENT", `/messaging/groups/${id}/messages`)
  ).json();

  assert.equal(history.items.length, 1);

  assert.equal(history.items[0].important, true);

  assert.deepEqual(history.items[0].share, message.share);

  assert.deepEqual(Object.keys(history.items[0].sender).sort(), [
    "id",
    "name",
    "role",
  ]);

  const list = await (await request("AGENT", "/messaging/groups")).json();

  assert.equal(
    list.find((group: { id: string }) => {
      return group.id === id;
    }).unread,
    1,
  );

  assert.equal(
    list.find((group: { id: string }) => {
      return group.id === id;
    }).canPublish,
    false,
  );

  assert.equal(
    (
      await request("AGENT", `/messaging/groups/${id}/read`, {
        messageId: messageIds[0],
      })
    ).status,
    201,
  );

  assert.equal(
    (await (await request("AGENT", "/messaging/groups")).json()).find(
      (group: { id: string }) => {
        return group.id === id;
      },
    ).unread,
    0,
  );

  assert.equal(
    (
      await request("BATCH_MANAGER", `/messaging/groups/${id}/read`, {
        messageId: messageIds[0],
      })
    ).status,
    404,
  );

  assert.equal(
    (
      await request("AGENT", `/messaging/groups/${id}/read`, {
        messageId: randomUUID(),
      })
    ).status,
    400,
  );

  const events = app.get(RealtimeController);

  const agent = await db.user.findUniqueOrThrow({
    where: { id: users.get("AGENT")!.id },
  });

  const other = await db.user.findUniqueOrThrow({ where: { id: outsider } });

  assert.equal(
    await events["visible"](safeUser(agent), {
      entity: "staff-group",
      recordId: id,
    }),
    true,
  );

  assert.equal(
    await events["visible"](safeUser(other), {
      entity: "staff-group",
      recordId: id,
    }),
    false,
  );

  await db.staffGroupMessage.createMany({
    data: Array.from({ length: 55 }, (_, index) => {
      return {
        groupId: id,
        senderId: users.get("CEO")!.id,
        clientId: randomUUID(),
        body: `Group history ${index}`,
      };
    }),
  });

  const recent = await (
    await request("AGENT", `/messaging/groups/${id}/messages`)
  ).json();

  assert.equal(recent.items.length, 50);

  assert(recent.nextBefore);

  const older = await (
    await request(
      "AGENT",
      `/messaging/groups/${id}/messages?before=${recent.nextBefore}`,
    )
  ).json();

  assert.equal(older.items.length, 6);

  assert.equal(older.nextBefore, null);

  assert.equal(
    (
      await request(
        "AGENT",
        `/messaging/groups/${id}/messages?before=${randomUUID()}`,
      )
    ).status,
    400,
  );

  const ceo = await db.user.findUniqueOrThrow({
    where: { id: users.get("CEO")!.id },
  });

  try {
    await db.user.update({ where: { id: ceo.id }, data: { role: "AGENT" } });

    await assert.rejects(
      app
        .get(MessagingGroupsService)
        .send(safeUser(ceo), id, { ...message, clientId: randomUUID() }),
      /Only admins/,
    );

    await db.user.update({ where: { id: agent.id }, data: { active: false } });

    await assert.rejects(
      app.get(MessagingGroupsService).history(safeUser(agent), id),
      /active staff/,
    );
  } finally {
    await db.user.update({ where: { id: ceo.id }, data: { role: ceo.role } });

    await db.user.update({ where: { id: agent.id }, data: { active: true } });
  }
});
