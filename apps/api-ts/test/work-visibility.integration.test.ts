import "reflect-metadata";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { type Role, type User } from "@freshphones/contracts";
import { createApp } from "../src/app";
import { Database } from "../src/database";
import { hashPassword } from "../src/auth/password";
import type { Config } from "../src/config";
import { resetLoopbackLoginAttempts } from "./helpers/login-attempts";

const databaseUrl = process.env.TEST_DATABASE_URL;

if (!databaseUrl || !new URL(databaseUrl).pathname.endsWith("_test")) {
  throw new Error(
    "CEO access tests require a dedicated TEST_DATABASE_URL ending in _test.",
  );
}

const origin = "http://localhost:3100";

const suffix = randomUUID().slice(0, 8);

const password = "Synthetic-CEO-access-test-123!";

let app: INestApplication;

let db: Database;

let base: string;

const sessions = new Map<Role, { cookie: string; id: string; user: User }>();

async function request(
  role: Role | null,
  path: string,
  method = "GET",
  body?: unknown,
) {
  return fetch(`${base}/api${path}`, {
    method,
    headers: {
      Origin: origin,
      Cookie: role ? sessions.get(role)!.cookie : "",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

before(async () => {
  app = await createApp({
    NODE_ENV: "test",
    PORT: 4100,
    HOST: "127.0.0.1",
    DATABASE_URL: databaseUrl,
    WEB_ORIGIN: origin,
    JWT_SECRET: "work-visibility-test-secret-at-least-32-characters",
    LOCAL_DEMO_AUTH: false,
    EMAIL_FROM: "synthetic@example.test",
    CUSTOMER_REMINDER_DAYS_BEFORE: "",
    PRIVATE_STORAGE_PROVIDER: "local",
    PRIVATE_STORAGE_S3_REGION: "ap-southeast-1",
    ABUSE_LIMITS: { expensive: [[1000, 60]], read: [[1000, 60]] },
  } as Config);

  await app.listen(0, "127.0.0.1");

  base = await app.getUrl();

  db = app.get(Database);

  await resetLoopbackLoginAttempts(db);

  await db.abuseBucket.deleteMany();

  const passwordHash = await hashPassword(password);

  for (const role of [
    "CEO",
    "COO",
    "FINANCE_OFFICER",
    "AGENT",
    "KPI_OFFICER",
  ] as const) {
    const user = await db.user.create({
      data: {
        name: `Synthetic ${role}`,
        email: `work-visibility-${role.toLowerCase()}-${suffix}@example.test`,
        role,
        passwordHash,
      },
    });

    const response = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, password }),
    });

    assert.equal(response.status, 200);

    sessions.set(role, {
      id: user.id,
      user: (await response.json()).user,
      cookie: response.headers
        .getSetCookie()
        .map((cookie) => {
          return cookie.split(";")[0];
        })
        .join("; "),
    });
  }
});

after(async () => {
  if (app) {
    await app.close();
  }
});

test("assignees share unfinished work with CEO/COO, with conflicts, redaction and reassignment enforced", async () => {
  const agent = sessions.get("AGENT")!;
  const row = await db.task.create({
    data: {
      title: "Synthetic unfinished task",
      assigneeId: agent.id,
      creatorId: sessions.get("CEO")!.id,
      deadline: new Date(Date.now() + 86400000),
    },
  });
  const input = {
    version: row.version,
    note: "Draft reconciliation: checked 4 of 10 receipts.",
    percent: 40,
    blocker: "Waiting for two source receipts",
    workUrl: "https://example.test/shared-draft",
  };
  const saved = await request(
    "AGENT",
    `/tasks/${row.id}/work-progress`,
    "PATCH",
    input,
  );
  assert.equal(saved.status, 200, await saved.clone().text());
  const update = await saved.json();
  assert.equal(update.status, "IN_PROGRESS");
  assert.equal(update.submittedAt, null);
  assert.equal(update.workProgress.percent, 40);
  assert.equal(update.workProgress.note, input.note);
  assert.equal(update.report, "");
  for (const role of ["CEO", "COO"] as const) {
    const detail = await request(role, `/tasks/${row.id}`);
    assert.equal(detail.status, 200);
    assert.equal((await detail.json()).workProgress.blocker, input.blocker);
    const list = await (
      await request(role, "/tasks?status=IN_PROGRESS")
    ).json();
    assert(list.results.some((item: { id: string }) => item.id === row.id));
  }
  assert.equal(
    (await request("AGENT", `/tasks/${row.id}/work-progress`, "PATCH", input))
      .status,
    409,
  );
  assert.equal(
    (
      await request("CEO", `/tasks/${row.id}/work-progress`, "PATCH", {
        ...input,
        version: update.version,
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await request("AGENT", `/tasks/${row.id}/work-progress`, "PATCH", {
        ...input,
        version: update.version,
        percent: 101,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request("AGENT", `/tasks/${row.id}/work-progress`, "PATCH", {
        ...input,
        version: update.version,
        workUrl: "javascript:alert(1)",
      })
    ).status,
    400,
  );
  const kpi = await (await request("KPI_OFFICER", `/tasks/${row.id}`)).json();
  assert.equal(kpi.workProgress, null);
  const legacy = await (await request("KPI_OFFICER", "/work/tasks")).json();
  const redacted = legacy.items.find(
    (item: { id: string }) => item.id === row.id,
  );
  assert.equal(redacted.progressNote, "");
  assert.equal(redacted.progressWorkUrl, "");
  assert.equal(
    await db.auditEntry.count({
      where: { recordId: row.id, action: "task.work_progress_shared" },
    }),
    1,
  );
  assert.equal(
    await db.changeEvent.count({ where: { recordId: row.id, entity: "task" } }),
    1,
  );
  const reassigned = await request("CEO", `/tasks/${row.id}`, "PATCH", {
    version: update.version,
    assigneeId: sessions.get("COO")!.id,
  });
  assert.equal(reassigned.status, 200, await reassigned.clone().text());
  assert.equal((await reassigned.json()).workProgress, null);
  assert.equal((await request("AGENT", `/tasks/${row.id}`)).status, 404);
  assert.equal(
    (
      await request("AGENT", `/tasks/${row.id}/work-progress`, "PATCH", {
        ...input,
        version: update.version + 1,
      })
    ).status,
    404,
  );
});

test("reported 100 percent never submits work; completed/cancelled work rejects later updates", async () => {
  const agent = sessions.get("AGENT")!;
  for (const status of ["TODO", "SUBMITTED", "DONE", "CANCELLED"] as const) {
    const row = await db.task.create({
      data: {
        title: "Synthetic task boundary",
        assigneeId: agent.id,
        creatorId: sessions.get("CEO")!.id,
        deadline: new Date(Date.now() + 86400000),
        status,
      },
    });
    const response = await request(
      "AGENT",
      `/tasks/${row.id}/work-progress`,
      "PATCH",
      {
        version: row.version,
        note: "Draft work is ready for inspection",
        percent: 100,
      },
    );
    assert.equal(response.status, status === "TODO" ? 200 : 409);
    const current = await db.task.findUniqueOrThrow({ where: { id: row.id } });
    assert.equal(current.submittedAt, null);
    assert.equal(current.status, status === "TODO" ? "IN_PROGRESS" : status);
  }
});

test("conversation presence expires, stays private to allowed participants, and rejects revoked staff", async () => {
  const agent = sessions.get("AGENT")!;
  const started = await request("CEO", "/messaging/conversations", "POST", {
    recipientId: agent.id,
  });
  assert.equal(started.status, 201, await started.clone().text());
  const { id } = await started.json();
  assert.equal(
    (await request("AGENT", "/messaging/presence", "POST")).status,
    201,
  );
  const active = await (
    await request("CEO", `/messaging/conversations/${id}/presence`)
  ).json();
  assert.equal(active.online, true);
  assert(active.lastActiveAt);
  const first = (await db.user.findUniqueOrThrow({ where: { id: agent.id } }))
    .lastActiveAt;
  await request("AGENT", "/messaging/presence", "POST");
  assert.equal(
    (
      await db.user.findUniqueOrThrow({ where: { id: agent.id } })
    ).lastActiveAt?.getTime(),
    first?.getTime(),
    "heartbeat writes are throttled",
  );
  await db.user.update({
    where: { id: agent.id },
    data: { lastActiveAt: new Date(Date.now() - 90000) },
  });
  const offline = await (
    await request("CEO", `/messaging/conversations/${id}/presence`)
  ).json();
  assert.equal(offline.online, false);
  assert(offline.lastActiveAt);
  assert.equal(
    (await request("COO", `/messaging/conversations/${id}/presence`)).status,
    404,
  );
  assert.equal(
    (await request(null, `/messaging/conversations/${id}/presence`)).status,
    401,
  );
  await request("CEO", `/messaging/conversations/${id}/access`, "POST", {
    action: "block",
  });
  assert.deepEqual(
    await (
      await request("CEO", `/messaging/conversations/${id}/presence`)
    ).json(),
    { online: null, lastActiveAt: null },
  );
  await db.user.update({ where: { id: agent.id }, data: { active: false } });
  assert.equal(
    (await request("AGENT", "/messaging/presence", "POST")).status,
    401,
  );
  await db.user.update({ where: { id: agent.id }, data: { active: true } });
});
