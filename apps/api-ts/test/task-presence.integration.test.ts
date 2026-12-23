import "reflect-metadata";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import type { INestApplication } from "@nestjs/common";
import type { Redis } from "ioredis";
import type { Role, TaskPresenceSnapshot, User } from "@freshphones/contracts";
import { taskScope, taskViewerScope } from "../src/records/scope";
import { createApp } from "../src/app";
import { Database } from "../src/database";
import { hashPassword } from "../src/auth/password";
import { TaskPresenceService } from "../src/tasks/task-presence.service";
import { redisConnection } from "../src/redis/connection";
import type { Config } from "../src/config";
import { resetLoopbackLoginAttempts } from "./helpers/login-attempts";

const databaseUrl = process.env.TEST_DATABASE_URL;

const redisUrl = process.env.TEST_REDIS_URL;

if (
  !databaseUrl ||
  !new URL(databaseUrl).pathname.endsWith("_test") ||
  !redisUrl
) {
  throw new Error(
    "Task presence requires a migrated dedicated TEST_DATABASE_URL ending in _test and TEST_REDIS_URL.",
  );
}

const suffix = randomUUID().slice(0, 8);

const origin = "http://localhost:3100";

const password = "Synthetic-task-presence-password-123!";

const sessions = new Map<Role, { id: string; user: User; cookie: string }>();

let app: INestApplication;

let replica: INestApplication;

let db: Database;

let redis: Redis;

let base: string;

let second: string;

let config: Config;

async function request(
  role: Role | null,
  id: string,
  body?: unknown,
  target = base,
) {
  return fetch(`${target}/api/tasks/${id}/presence`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Origin: origin,
      Cookie: role ? sessions.get(role)!.cookie : "",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

async function read(id: string, role: Role = "CEO", target = base) {
  const response = await request(role, id, undefined, target);

  assert.equal(response.status, 200, await response.clone().text());

  assert.equal(response.headers.get("cache-control"), "private, no-store");

  return response.json() as Promise<TaskPresenceSnapshot>;
}

async function task() {
  return db.task.create({
    data: {
      title: `Synthetic presence ${randomUUID()}`,
      assigneeId: sessions.get("AGENT")!.id,
      creatorId: sessions.get("CEO")!.id,
      deadline: new Date(Date.now() + 86400000),
    },
  });
}

const key = (id: string) => {
  return `${config.REDIS_NAMESPACE}:task-presence:${id}`;
};

before(async () => {
  config = {
    NODE_ENV: "test",
    PORT: 4100,
    HOST: "127.0.0.1",
    DATABASE_URL: databaseUrl,
    REDIS_URL: redisUrl,
    REDIS_NAMESPACE: `task-presence-test-${suffix}`,
    WEB_ORIGIN: origin,
    JWT_SECRET: "task-presence-test-secret-at-least-32-characters",
    LOCAL_DEMO_AUTH: false,
    EMAIL_FROM: "synthetic@example.test",
    CUSTOMER_REMINDER_DAYS_BEFORE: "",
    PRIVATE_STORAGE_PROVIDER: "local",
    PRIVATE_STORAGE_S3_REGION: "ap-southeast-1",
    ABUSE_LIMITS: {
      accountRead: [[10000, 60]],
      accountWrite: [[10000, 60]],
      cooRead: [[10000, 60]],
      cooWrite: [[10000, 60]],
      auth: [[1000, 60]],
    },
  } as Config;

  app = await createApp(config);

  await app.listen(0, "127.0.0.1");

  base = await app.getUrl();

  db = app.get(Database);

  await resetLoopbackLoginAttempts(db);

  redis = redisConnection(config);

  if (redis.status !== "ready") {
    await once(redis, "ready", { signal: AbortSignal.timeout(5000) });
  }

  await redis.ping();

  const passwordHash = await hashPassword(password);

  for (const role of [
    "CEO",
    "COO",
    "AGENT",
    "FINANCE_OFFICER",
    "KPI_OFFICER",
    "CUSTOMER",
  ] as const) {
    const clientId =
      role === "CUSTOMER"
        ? (
            await db.client.create({
              data: {
                member: {
                  create: { name: "Synthetic customer", email: "", phone: "" },
                },
                name: "Synthetic customer",
                email: "",
                phone: "",
                batch: {
                  create: {
                    code: `PRESENCE-${suffix}`,
                    model: "Synthetic",
                    startDate: new Date(),
                    endDate: new Date(Date.now() + 86400000),
                  },
                },
              },
            })
          ).id
        : null;

    const person = await db.user.create({
      data: {
        name: `Synthetic ${role}`,
        email: `task-presence-${role.toLowerCase()}-${suffix}@example.test`,
        role,
        passwordHash,
        clientId,
      },
    });

    const response = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ email: person.email, password }),
    });

    assert.equal(response.status, 200, await response.clone().text());

    sessions.set(role, {
      id: person.id,
      user: (await response.json()) as User,
      cookie: response.headers
        .getSetCookie()
        .map((cookie) => {
          return cookie.split(";")[0];
        })
        .join("; "),
    });
  }

  replica = await createApp(config);

  await replica.listen(0, "127.0.0.1");

  second = await replica.getUrl();
});

after(async () => {
  await replica?.close();

  await app?.close();

  redis?.disconnect();
});

test("presence has its own account budget across verbs and replicas, leaving task writes available", async () => {
  const row = await task();
  const limits = config.ABUSE_LIMITS!;
  const previous = { ...limits };
  try {
    limits.taskPresence = [[2, 60]];
    limits.cooWrite = [[1, 60]];
    limits.accountWrite = [[1, 60]];
    const input = { sessionId: randomUUID(), state: "viewing" };
    assert.equal((await request("CEO", row.id, input)).status, 200);
    assert.equal((await request("CEO", row.id, input, second)).status, 200);
    const denied = await request("CEO", row.id);
    assert.equal(denied.status, 429);
    assert.ok(Number(denied.headers.get("Retry-After")) > 0);
    assert.equal((await request("COO", row.id)).status, 200);
    const write = () =>
      fetch(base + "/api/tasks", {
        method: "POST",
        headers: {
          Origin: origin,
          Cookie: sessions.get("CEO")!.cookie,
          "Content-Type": "application/json",
        },
        body: "{}",
      });
    // Invalid input reaches validation once. A second write hits its own quota.
    const first = await write();
    assert.ok([400, 422].includes(first.status), String(first.status));
    assert.equal((await write()).status, 429);
  } finally {
    delete limits.taskPresence;
    Object.assign(limits, previous);
  }
});

test("task presence is visible across replicas, deduplicates tabs and never writes task work", async () => {
  const row = await task();

  const agent = sessions.get("AGENT")!;

  const a = randomUUID(),
    b = randomUUID(),
    supervisor = randomUUID();

  assert.equal(
    (await request("AGENT", row.id, { sessionId: a, state: "editing" })).status,
    200,
  );

  assert.equal(
    (await request("AGENT", row.id, { sessionId: b, state: "viewing" }, second))
      .status,
    200,
  );

  assert.equal(
    (await request("CEO", row.id, { sessionId: supervisor, state: "viewing" }))
      .status,
    200,
  );

  let snapshot = await read(row.id, "CEO", second);

  assert.equal(snapshot.available, true);

  assert.equal(snapshot.participants.length, 2);

  assert.equal(
    snapshot.participants.find((person) => {
      return person.id === agent.id;
    })?.state,
    "editing",
  );

  assert.equal(
    snapshot.participants.find((person) => {
      return person.id === sessions.get("CEO")!.id;
    })?.self,
    true,
  );

  assert.deepEqual(Object.keys(snapshot.participants[0]).sort(), [
    "id",
    "image",
    "name",
    "self",
    "state",
  ]);

  // A caller cannot remove a colleague's session by guessing its UUID.
  await request("CEO", row.id, { sessionId: a, state: "left" });

  assert.equal(
    (await read(row.id)).participants.find((person) => {
      return person.id === agent.id;
    })?.state,
    "editing",
  );

  await request("AGENT", row.id, { sessionId: a, state: "left" });

  snapshot = await read(row.id);

  assert.equal(
    snapshot.participants.find((person) => {
      return person.id === agent.id;
    })?.state,
    "viewing",
  );

  await request("AGENT", row.id, { sessionId: b, state: "left" });

  assert.equal(
    (await read(row.id)).participants.some((person) => {
      return person.id === agent.id;
    }),
    false,
  );

  const saved = await db.task.findUniqueOrThrow({ where: { id: row.id } });

  assert.equal(saved.version, row.version);

  assert.equal(saved.updatedAt.toISOString(), row.updatedAt.toISOString());

  assert.equal(saved.status, "TODO");

  assert.equal(saved.progressUpdatedAt, null);

  assert.equal(await db.auditEntry.count({ where: { recordId: row.id } }), 0);
});

test("current access, private-work redaction and editor permissions precede presence storage", async () => {
  const row = await task();

  for (const role of ["CUSTOMER", "KPI_OFFICER"] as const) {
    assert.equal((await request(role, row.id)).status, 403);
  }

  assert.equal((await request(null, row.id)).status, 401);

  assert.equal((await request("FINANCE_OFFICER", row.id)).status, 404);

  assert.equal(
    (
      await request("CEO", row.id, {
        sessionId: randomUUID(),
        state: "editing",
      })
    ).status,
    403,
  );

  assert.equal(await redis.exists(key(row.id)), 0);

  assert.equal(
    (await request("AGENT", row.id, { sessionId: "wrong", state: "viewing" }))
      .status,
    400,
  );

  assert.equal(
    (
      await request("AGENT", row.id, {
        sessionId: randomUUID(),
        state: "viewing",
        userId: sessions.get("CEO")!.id,
      })
    ).status,
    400,
  );

  assert.equal(
    (
      await request("AGENT", row.id, {
        sessionId: randomUUID(),
        state: "working",
      })
    ).status,
    400,
  );

  assert.equal((await request("CEO", randomUUID())).status, 404);
});

test("editing pauses to viewing and expired sessions are pruned while another viewer stays", async () => {
  const row = await task();

  const agentId = sessions.get("AGENT")!.id;

  const sessionId = randomUUID();

  await request("AGENT", row.id, { sessionId, state: "editing" });

  const field = `${agentId}:${sessionId}`;

  const entry = JSON.parse((await redis.hget(key(row.id), field))!);

  await redis.hset(
    key(row.id),
    field,
    JSON.stringify({ ...entry, editingUntil: Date.now() - 1000 }),
  );

  assert.equal((await read(row.id)).participants[0].state, "viewing");

  await request("CEO", row.id, { sessionId: randomUUID(), state: "viewing" });

  await redis.hset(
    key(row.id),
    field,
    JSON.stringify({ ...entry, expiresAt: Date.now() - 1000 }),
  );

  assert.equal(
    (await read(row.id)).participants.some((person) => {
      return person.id === agentId;
    }),
    false,
  );

  assert.equal(await redis.hexists(key(row.id), field), 0);

  const ttl = await redis.ttl(key(row.id));

  assert.ok(ttl > 0 && ttl <= 30);
});

test("reassignment and deactivation remove existing viewers without waiting for expiry", async () => {
  const row = await task();

  const agentId = sessions.get("AGENT")!.id;

  const input = { sessionId: randomUUID(), state: "viewing" };

  await request("AGENT", row.id, input);

  await db.user.update({ where: { id: agentId }, data: { active: false } });

  try {
    assert.equal((await read(row.id)).participants.length, 0);

    assert.equal((await request("AGENT", row.id)).status, 401);
  } finally {
    await db.user.update({ where: { id: agentId }, data: { active: true } });
  }

  const relogin = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: `task-presence-agent-${suffix}@example.test`,
      password,
    }),
  });

  assert.equal(relogin.status, 200);

  sessions.get("AGENT")!.cookie = relogin.headers
    .getSetCookie()
    .map((cookie) => {
      return cookie.split(";")[0];
    })
    .join("; ");

  await db.task.update({
    where: { id: row.id },
    data: { assigneeId: sessions.get("FINANCE_OFFICER")!.id },
  });

  assert.equal((await read(row.id)).participants.length, 0);

  assert.equal((await request("AGENT", row.id, input)).status, 404);
});

test("submitted work cannot advertise editing and stored activity becomes viewing", async () => {
  const row = await task();

  const input = { sessionId: randomUUID(), state: "editing" };

  await request("AGENT", row.id, input);

  await db.task.update({
    where: { id: row.id },
    data: { status: "SUBMITTED" },
  });

  assert.equal((await request("AGENT", row.id, input)).status, 403);

  assert.equal((await read(row.id)).participants[0].state, "viewing");
});

test("presence registry is bounded and expires instead of retaining unlimited tabs", async () => {
  const row = await task();

  const agentId = sessions.get("AGENT")!.id;

  for (let i = 0; i < 64; i++) {
    await redis.hset(
      key(row.id),
      `${agentId}:${randomUUID()}`,
      JSON.stringify({
        userId: agentId,
        expiresAt: Date.now() + 10000,
        editingUntil: 0,
      }),
    );
  }

  await redis.expire(key(row.id), 30);

  const response = await request("AGENT", row.id, {
    sessionId: randomUUID(),
    state: "viewing",
  });

  assert.equal(response.status, 200);

  assert.deepEqual(await response.json(), {
    available: false,
    participants: [],
  });

  assert.equal(await redis.hlen(key(row.id)), 64);

  assert.equal((await read(row.id)).participants.length, 1);
});

test("missing or unreachable Redis reports unavailable without inventing viewers", async () => {
  const row = await task();

  for (const REDIS_URL of [undefined, "redis://127.0.0.1:1"]) {
    const service = new TaskPresenceService(db, { ...config, REDIS_URL });

    try {
      assert.deepEqual(
        await service.snapshot(sessions.get("CEO")!.user, row.id),
        { available: false, participants: [] },
      );
    } finally {
      service.onModuleDestroy();
    }
  }
});

test("batched viewers match individual task scope for supervisors, batch managers and other staff", async () => {
  const row = await task();
  const staff = await Promise.all(
    (
      [
        "OPERATIONS_COORDINATOR",
        "PIONEER_AGENT",
        "BATCH_MANAGER",
        "BATCH_MANAGER",
        "HR_PAYROLL",
        "HR_PAYROLL",
        "GENERAL_MANAGER",
        "SYSTEM_ADMIN",
        "RECORDS",
      ] as const
    ).map((role, i) =>
      db.user.create({
        data: {
          role,
          name: "Synthetic viewer",
          email: randomUUID() + "@example.test",
          passwordHash: "disabled",
          hrConfidentialAccess: i === 4,
        },
      }),
    ),
  );
  const [coordinator, pioneer, manager] = staff;
  await db.user.update({
    where: { id: pioneer.id },
    data: { supervisorId: coordinator.id },
  });
  await db.user.update({
    where: { id: row.assigneeId },
    data: { supervisorId: pioneer.id },
  });
  await db.batch.create({
    data: {
      code: randomUUID(),
      model: "Synthetic",
      startDate: new Date(),
      endDate: new Date(),
      managerId: manager.id,
      handlerId: row.assigneeId,
    },
  });
  const candidates = await db.user.findMany({
    where: {
      id: {
        in: [
          ...staff.map((p) => p.id),
          ...Array.from(sessions.values(), (s) => s.id),
        ],
      },
      role: { notIn: ["KPI_OFFICER", "CUSTOMER"] },
    },
  });
  for (const assigneeId of [
    row.assigneeId,
    staff[8].id,
    sessions.get("FINANCE_OFFICER")!.id,
    staff[7].id,
    sessions.get("CEO")!.id,
  ]) {
    const { assignee } = await db.task.update({
      where: { id: row.id },
      data: { assigneeId },
      select: { assignee: { include: { supervisor: true } } },
    });
    const visible = await db.user.findMany({
      where: {
        id: { in: candidates.map((p) => p.id) },
        AND: taskViewerScope(assignee),
      },
    });
    for (const person of candidates) {
      const allowed = await db.task.findFirst({
        where: { id: row.id, ...taskScope(person) },
        select: { id: true },
      });
      assert.equal(
        visible.some((p) => p.id === person.id),
        !!allowed,
        person.role + " viewing " + assignee.role,
      );
    }
  }
});

test(
  "a stalled Redis connection returns unavailable and presence recovers",
  {
    skip: process.env.TEST_REDIS_RESTART_CONTAINER !== "fresh-redis-test",
  },
  async () => {
    const row = await task();
    const service = app.get(TaskPresenceService);
    const snapshot = () => service.snapshot(sessions.get("CEO")!.user, row.id);
    assert.equal((await snapshot()).available, true);
    execFileSync("docker", ["pause", "fresh-redis-test"], { stdio: "ignore" });
    try {
      const start = Date.now();
      assert.deepEqual(await snapshot(), {
        available: false,
        participants: [],
      });
      assert.ok(Date.now() - start < 4500);
    } finally {
      execFileSync("docker", ["unpause", "fresh-redis-test"], {
        stdio: "ignore",
      });
    }
    assert.equal((await snapshot()).available, true);
  },
);
