import "reflect-metadata";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import {
  effectivePermissions,
  rolePermissions,
  type Role,
  type User,
} from "@freshphones/contracts";
import { createApp } from "../src/app";
import { Database } from "../src/database";
import { hashPassword } from "../src/auth/password";
import { ReportsService } from "../src/reports/reports.service";
import { AuthService } from "../src/auth/auth.service";
import { queueTaskEmail } from "../src/staff/email-queue";
import { StaffEmailService } from "../src/staff/staff-email.service";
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

let snapshotId: string;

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
    JWT_SECRET: "ceo-access-test-secret-at-least-32-characters",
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

  for (const role of ["CEO", "COO", "FINANCE_OFFICER"] as const) {
    const user = await db.user.create({
      data: {
        name: `Synthetic ${role}`,
        email: `ceo-access-${role.toLowerCase()}-${suffix}@example.test`,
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

  const snapshot = await request("COO", "/reports/snapshots", "POST", {
    kind: "PAYMENTS",
    periodStart: "2045-02-01",
    periodEnd: "2045-02-28",
  });

  assert.equal(snapshot.status, 201);

  snapshotId = (await snapshot.json()).id;
});

after(async () => {
  if (app) {
    await app.close();
  }
});

test("CEO can read all existing report families, history and exports", async () => {
  const identity = await request("CEO", "/auth/me");

  const user = await identity.json();

  assert.equal(user.role, "CEO");

  assert.deepEqual(user.permissions, effectivePermissions({ role: "COO" }));

  for (const path of [
    "/reports/charts",
    "/reports/dashboard",
    "/reports/payments",
    "/reports/batches",
    "/reports/collections",
    "/reports/reconciliation",
    "/reports/tasks",
    "/reports/support",
    "/reports/snapshots",
    "/reports/export?kind=payments&format=csv",
    "/reports/export?kind=collections&format=xlsx",
    "/auth/security",
    "/legal/status",
  ]) {
    assert.equal((await request("CEO", path)).status, 200, path);
  }

  assert.equal((await request(null, "/reports/dashboard")).status, 401);
});

test("CEO operational reads match COO, while Finance and confidential boundaries remain enforced", async () => {
  for (const path of [
    "/batches",
    "/clients",
    "/payments",
    "/accounts",
    "/catalog/items",
    "/agents",
    "/work/tasks",
    "/support/cases",
    "/recruitment/jobs",
    "/staff-notification-settings",
    "/operations",
    "/overview",
    "/staff/alerts",
    "/operations/customer-work?kind=documents",
    "/reports/reconciliation/exceptions",
    "/agent-network",
    "/enrollment/form",
    "/gcash-history",
    "/withdrawals",
    "/operations/monitor",
  ]) {
    const coo = await request("COO", path);
    const ceo = await request("CEO", path);
    assert.equal(coo.status, 200, `COO ${path}: ${await coo.text()}`);
    assert.equal(ceo.status, 200, `CEO ${path}: ${await ceo.text()}`);
  }
  for (const path of [
    "/hr-actions",
    "/personnel/onboarding",
    "/retention/policies",
  ]) {
    assert.equal((await request("CEO", path)).status, 403, path);
  }
  assert.equal(
    (await request("CEO", `/payments/${randomUUID()}/verify`, "POST", {}))
      .status,
    403,
  );
  assert.equal(
    (
      await request("CEO", "/reports/snapshots", "POST", {
        kind: "PAYMENTS",
        periodStart: "2045-03-01",
        periodEnd: "2045-03-31",
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await request(
        "CEO",
        `/reports/snapshots/${snapshotId}/analysis`,
        "POST",
        {
          body: "CEO can now submit report analysis with COO authority.",
        },
      )
    ).status,
    201,
  );
});

test("CEO can manage business accounts with atomic retries, but cannot provision technical administrators", async () => {
  const body = {
    name: "CEO-created operations account",
    email: `ceo-created-${suffix}@example.test`,
    password,
    role: "COO",
  };
  const headers = {
    Origin: origin,
    Cookie: sessions.get("CEO")!.cookie,
    "Content-Type": "application/json",
    "Idempotency-Key": randomUUID(),
  };
  const first = await fetch(`${base}/api/accounts`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  assert.equal(first.status, 201, await first.clone().text());
  const created = await first.json();
  const retry = await fetch(`${base}/api/accounts`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  assert.equal(retry.status, 201);
  assert.equal((await retry.json()).id, created.id);
  assert.equal(await db.user.count({ where: { email: body.email } }), 1);
  assert.equal(
    (
      await request("CEO", "/accounts", "POST", {
        ...body,
        email: `ceo-tech-${suffix}@example.test`,
        role: "SYSTEM_ADMIN",
      })
    ).status,
    403,
  );
});

test("CEO review-deadline writes pass the database policy and preserve stale-write conflicts", async () => {
  const list = await (await request("CEO", "/operations/monitor")).json();
  const response = await request("CEO", "/operations/monitor/policy", "POST", {
    version: list.policy.version,
    reviewDueHours: 36,
  });
  assert.equal(response.status, 200, await response.clone().text());
  assert.equal((await response.json()).reviewDueHours, 36);
  assert.equal(
    (
      await request("CEO", "/operations/monitor/policy", "POST", {
        version: list.policy.version,
        reviewDueHours: 40,
      })
    ).status,
    409,
  );
});

test("report services recheck current access after a writer loses operational access", async () => {
  const coo = sessions.get("COO")!;

  const user = (await app.get(AuthService).authenticate(coo.cookie)).user;

  const task = await db.task.create({
    data: {
      title: "An old operational task",
      assigneeId: coo.id,
      creatorId: coo.id,
      deadline: new Date(Date.now() + 86400000),
    },
  });

  await db.$transaction(async (tx) => {
    await queueTaskEmail(tx, task, "TASK_ASSIGNED");
  });

  const queued = await db.staffEmail.findFirstOrThrow({
    where: { taskId: task.id },
  });

  await db.user.update({ where: { id: coo.id }, data: { role: "AGENT" } });

  try {
    const reports = app.get(ReportsService);

    await assert.rejects(
      reports.createSnapshot(user, {
        kind: "PAYMENTS",
        periodStart: "2045-02-01",
        periodEnd: "2045-02-28",
      }),
      /access has changed/,
    );

    await assert.rejects(
      reports.submitAnalysis(
        user,
        snapshotId,
        "A stale writer must not submit this analysis.",
      ),
      /access has changed/,
    );

    const emails = app.get(StaffEmailService);

    assert.equal(
      await db.$transaction((tx) => emails.eligibility(tx, queued, new Date())),
      null,
    );

    await db.$transaction(async (tx) => {
      await queueTaskEmail(tx, task, "TASK_DUE_SOON");
    });

    assert.equal(await db.staffEmail.count({ where: { taskId: task.id } }), 2);

    assert.equal((await request("COO", "/batches")).status, 401);

    const login = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: `ceo-access-coo-${suffix}@example.test`,
        password,
      }),
    });

    assert.equal(login.status, 200);

    coo.cookie = login.headers
      .getSetCookie()
      .map((cookie) => {
        return cookie.split(";")[0];
      })
      .join("; ");

    assert.equal((await request("COO", "/batches")).status, 403);

    assert.equal((await request("COO", "/reports/payments")).status, 403);
  } finally {
    await db.user.update({ where: { id: coo.id }, data: { role: "COO" } });
  }
});

test("only Finance retains financial verification", async () => {
  const response = await request(
    "FINANCE_OFFICER",
    `/reports/snapshots/${(await (await request("FINANCE_OFFICER", "/reports/snapshots", "POST", { kind: "PAYMENTS", periodStart: "2045-04-01", periodEnd: "2045-04-30" })).json()).id}/analysis`,
    "POST",
    {
      body: "Finance submitted this analysis while the CEO remains read-only.",
    },
  );

  assert.equal(response.status, 201);

  for (const [role, permissions] of Object.entries(rolePermissions)) {
    assert.equal(
      permissions.includes("PAYMENT_VERIFY"),
      role === "FINANCE_OFFICER",
      role,
    );
  }
});

test("CEO confidential personnel access still requires an explicit current grant", async () => {
  const actor = sessions.get("CEO")!;
  assert.equal((await request("CEO", "/personnel/onboarding")).status, 403);
  assert.equal((await request("CEO", "/recruitment/applicants")).status, 403);
  await db.user.update({
    where: { id: actor.id },
    data: { hrConfidentialAccess: true },
  });
  const login = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: `ceo-access-ceo-${suffix}@example.test`,
      password,
    }),
  });
  assert.equal(login.status, 200);
  actor.cookie = login.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
  assert.equal((await request("CEO", "/personnel/onboarding")).status, 200);
  assert.equal(
    (await request("CEO", "/personnel/onboarding/options")).status,
    200,
  );
  const evidence = await db.personnelOnboarding.create({
    data: {
      submissionId: randomUUID(),
      name: "Synthetic evidence",
      email: `hr-evidence-${suffix}@example.test`,
      role: "RECORDS",
      supervisorId: sessions.get("COO")!.id,
      orientationCompletedAt: new Date("2026-01-01"),
      trainingCompletedAt: new Date("2026-01-02"),
      confirmedBy: "Synthetic HR",
      evidenceNote: "Completed training evidence.",
      submittedById: sessions.get("COO")!.id,
    },
  });
  const rejected = await request(
    "CEO",
    `/personnel/onboarding/${evidence.id}/reject`,
    "POST",
    { version: evidence.version, reason: "Evidence needs clarification." },
  );
  assert.equal(rejected.status, 201, await rejected.clone().text());
  assert.equal((await rejected.json()).decidedBy.id, actor.id);
  await db.user.update({
    where: { id: actor.id },
    data: { hrConfidentialAccess: false },
  });
  assert.equal((await request("CEO", "/personnel/onboarding")).status, 401);
});
