import "reflect-metadata";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import type { RecordsOverview, Role } from "@freshphones/contracts";
import { createApp } from "../src/app";
import { Database } from "../src/database";
import { hashPassword } from "../src/auth/password";
import { safeUser } from "../src/auth/auth.service";
import { RecordsOverviewService } from "../src/records/records-overview.service";
import type { Config } from "../src/config";

const url = process.env.TEST_DATABASE_URL;

if (!url || !new URL(url).pathname.endsWith("_test")) {
  throw new Error("A dedicated migrated _test database is required.");
}

const origin = "http://localhost:3100";

const suffix = randomUUID().slice(0, 8);

const users = new Map<Role, { id: string; cookie: string }>();

let app: INestApplication;

let db: Database;

let base: string;

let batchId: string;

let clientId: string;

let paymentId: string;

let documentId: string;

let statementId: string;

let baseline: RecordsOverview;

async function request(role: Role | null, path = "/records/overview") {
  return fetch(`${base}/api${path}`, {
    headers: {
      Origin: origin,
      ...(role ? { Cookie: users.get(role)!.cookie } : {}),
    },
  });
}

async function overview(): Promise<RecordsOverview> {
  const response = await request("RECORDS");

  assert.equal(response.status, 200, await response.clone().text());

  return response.json();
}

before(async () => {
  app = await createApp({
    NODE_ENV: "test",
    PORT: 4100,
    HOST: "127.0.0.1",
    DATABASE_URL: url,
    WEB_ORIGIN: origin,
    JWT_SECRET: "synthetic-records-overview-secret-longer-than32",
    EMAIL_FROM: "test@example.test",
    CUSTOMER_REMINDER_DAYS_BEFORE: "",
    PRIVATE_STORAGE_PROVIDER: "local",
    PRIVATE_STORAGE_S3_REGION: "ap-southeast-1",
  } as Config);

  await app.listen(0, "127.0.0.1");

  base = await app.getUrl();

  db = app.get(Database);

  const password = "Synthetic-records-overview-123!";

  const passwordHash = await hashPassword(password);

  for (const role of [
    "RECORDS",
    "BATCH_HANDLER",
    "COO",
    "FINANCE_OFFICER",
    "KPI_OFFICER",
  ] as const) {
    const user = await db.user.create({
      data: {
        name: `Synthetic ${role}`,
        email: `${role.toLowerCase()}-${suffix}@example.test`,
        passwordHash,
        role,
        active: true,
        emailVerified: true,
      },
    });

    const response = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, password }),
    });

    assert.equal(response.status, 200, await response.clone().text());

    users.set(role, {
      id: user.id,
      cookie: response.headers
        .getSetCookie()
        .map((value) => {
          return value.split(";")[0];
        })
        .join("; "),
    });
  }

  baseline = await overview();

  const batch = await db.batch.create({
    data: {
      code: `RECORDS-${suffix}`,
      model: "Synthetic device",
      startDate: new Date("2026-01-01"),
      endDate: new Date("2027-01-01"),
      status: "ACTIVE",
      contractPrice: "1000",
      installmentCount: 10,
      cadence: "MONTHLY",
    },
  });

  batchId = batch.id;

  const client = await db.client.create({
    data: {
      name: "Synthetic member",
      email: "",
      phone: "",
      batchId,
      unitModel: "Synthetic device",
      joinedAt: new Date("2026-01-01"),
    },
  });

  clientId = client.id;

  for (let index = 0; index < 9; index++) {
    const file = await db.storedFile.create({
      data: {
        storageKey: randomUUID(),
        originalName: "synthetic.png",
        mimeType: "image/png",
        size: 8,
        uploadedById: users.get("BATCH_HANDLER")!.id,
      },
    });

    const payment = await db.payment.create({
      data: {
        clientId,
        batchId,
        amount: "10",
        paymentDate: new Date("2026-01-01"),
        method: "GCash",
        recordedById: users.get("BATCH_HANDLER")!.id,
        proofFileId: file.id,
        createdAt: new Date(Date.UTC(1900, 0, index + 1)),
      },
    });

    if (index === 0) {
      paymentId = payment.id;
    }
  }

  await db.payment.create({
    data: {
      clientId,
      batchId,
      amount: "10",
      paymentDate: new Date("2026-01-01"),
      method: "GCash",
      recordedById: users.get("BATCH_HANDLER")!.id,
    },
  });

  const docFile = await db.storedFile.create({
    data: {
      storageKey: randomUUID(),
      originalName: "synthetic-id.png",
      mimeType: "image/png",
      size: 8,
      uploadedById: users.get("BATCH_HANDLER")!.id,
    },
  });

  documentId = (
    await db.customerDocument.create({
      data: {
        clientId,
        requirementKey: "PHOTO_ID",
        fileId: docFile.id,
        createdAt: new Date("1900-01-01"),
      },
    })
  ).id;

  statementId = (
    await db.gcashHistory.create({
      data: {
        batchId,
        periodStart: new Date("2026-01-01"),
        periodEnd: new Date("2026-01-31"),
        updatedAt: new Date("1900-01-01"),
      },
    })
  ).id;
});

after(async () => {
  await app?.close();
});

test("Records gets whole-queue counts and oldest six exact review destinations", async () => {
  const result = await overview();

  assert.equal(
    result.queues.payments.count,
    baseline.queues.payments.count + 9,
  );

  assert.equal(result.queues.payments.items.length, 6);

  assert.equal(result.queues.payments.items[0].id, paymentId);

  assert.equal(
    result.queues.payments.items[0].href,
    `/system/payments?payment=${paymentId}`,
  );

  assert.equal(result.missingReceipts, baseline.missingReceipts + 1);

  assert.equal(
    result.queues.documents.count,
    baseline.queues.documents.count + 1,
  );

  assert.equal(result.queues.documents.items[0].id, documentId);

  assert.match(
    result.queues.documents.items[0].href,
    new RegExp(`documents=${clientId}#document-PHOTO_ID$`),
  );

  assert.equal(
    result.queues.statements.items[0].href,
    `/system/gcash-history?history=${statementId}`,
  );

  assert.doesNotMatch(
    JSON.stringify(result),
    /storageKey|proofFileId|verificationNotes|passwordHash/,
  );
});

test("current-evidence Records approval removes only that payment; correction restores it", async () => {
  await db.paymentOperationalReview.create({
    data: {
      paymentId,
      stage: "RECORDS",
      decision: "APPROVED",
      notes: "Synthetic completeness check",
      reviewerId: users.get("RECORDS")!.id,
      evidenceVersion: 1,
      paymentVersion: 1,
      batchVersion: 1,
    },
  });

  assert.equal(
    (await overview()).queues.payments.count,
    baseline.queues.payments.count + 8,
  );

  await db.payment.update({
    where: { id: paymentId },
    data: { evidenceVersion: { increment: 1 } },
  });

  assert.equal(
    (await overview()).queues.payments.count,
    baseline.queues.payments.count + 9,
  );
});

test("completed documents, archived statements and closed memberships leave the inbox", async () => {
  await db.customerDocument.update({
    where: { id: documentId },
    data: { status: "APPROVED" },
  });

  await db.gcashHistory.update({
    where: { id: statementId },
    data: { archivedAt: new Date() },
  });

  await db.client.update({
    where: { id: clientId },
    data: { replacementCompletedAt: new Date() },
  });

  const result = await overview();

  assert.equal(result.queues.documents.count, baseline.queues.documents.count);

  assert.equal(
    result.queues.statements.count,
    baseline.queues.statements.count,
  );

  assert.equal(result.queues.payments.count, baseline.queues.payments.count);

  assert.equal(result.missingReceipts, baseline.missingReceipts);
});

test("unauthenticated/other roles and unknown filters cannot acquire Records inbox data", async () => {
  assert.equal((await request(null)).status, 401);

  for (const role of [
    "BATCH_HANDLER",
    "COO",
    "FINANCE_OFFICER",
    "KPI_OFFICER",
  ] as const) {
    assert.equal((await request(role)).status, 403);
  }

  assert.equal(
    (await request("RECORDS", "/records/overview?role=RECORDS")).status,
    400,
  );
});

test("service rejects captured identity after role/active state changes", async () => {
  const id = users.get("RECORDS")!.id;

  const captured = safeUser(await db.user.findUniqueOrThrow({ where: { id } }));

  await db.user.update({ where: { id }, data: { role: "COO" } });

  await assert.rejects(
    app.get(RecordsOverviewService).get(captured),
    /access|Records/,
  );

  await db.user.update({
    where: { id },
    data: { role: "RECORDS", active: false },
  });

  await assert.rejects(app.get(RecordsOverviewService).get(captured), /access/);
});
