import "reflect-metadata";
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import type { INestApplication } from "@nestjs/common";
import { createApp } from "../src/app";
import { Database } from "../src/database";
import { hashPassword, tokenHash } from "../src/auth/password";
import { LegalService } from "../src/legal/legal.service";
import sharp from "sharp";

const url = process.env.TEST_DATABASE_URL;

if (!url || !new URL(url).pathname.endsWith("_test")) {
  throw new Error(
    "Use a migrated dedicated TEST_DATABASE_URL ending in _test.",
  );
}

const origin = "http://localhost:3100",
  password = "Auth-migration-test-password123!";

let app: INestApplication,
  enforced: INestApplication,
  db: Database,
  base: string,
  enforcedBase: string;

let hash: string,
  identity: { id: string; email: string },
  enrollment: { totpURI: string; backupCodes: string[] };

function totp(uri: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567",
    secret = new URL(uri).searchParams.get("secret")!;

  const bits = [...secret.toUpperCase()]
    .map((c) => {
      return alphabet.indexOf(c).toString(2).padStart(5, "0");
    })
    .join("");

  const bytes = Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((v) => {
      return parseInt(v, 2);
    }),
  );

  const counter = Buffer.alloc(8);

  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));

  const digest = createHmac("sha1", bytes).update(counter).digest(),
    offset = digest[19] & 15;

  return String(
    (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000,
  ).padStart(6, "0");
}

class Browser {
  cookies = new Map<string, string>();
  async uploadPhoto(
    bytes?: Buffer,
    mime = "image/png",
    target = base,
    originHeader = origin,
    extraField = false,
  ) {
    const body = new FormData();

    if (bytes) {
      body.set(
        "image",
        new Blob([new Uint8Array(bytes)], { type: mime }),
        "profile.png",
      );
    }

    if (extraField) {
      body.set("id", randomUUID());
    }

    return fetch(`${target}/api/auth/profile-photo`, {
      method: "POST",
      headers: {
        Origin: originHeader,
        Cookie: [...this.cookies]
          .map(([key, value]) => {
            return `${key}=${value}`;
          })
          .join("; "),
      },
      body,
    });
  }
  async call(
    path: string,
    body?: unknown,
    target = base,
    extra: Record<string, string> = {},
  ) {
    const res = await fetch(`${target}/api${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Origin: origin,
        Cookie: [...this.cookies]
          .map(([key, value]) => {
            return `${key}=${value}`;
          })
          .join("; "),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...extra,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    for (const cookie of res.headers.getSetCookie()) {
      const first = cookie.split(";")[0],
        i = first.indexOf("=");

      this.cookies.set(first.slice(0, i), first.slice(i + 1));
    }

    return res;
  }
  async login(user = identity, target = base, secret = password) {
    const res = await this.call(
      "/auth/login",
      { email: user.email, password: secret },
      target,
    );

    assert.equal(res.status, 200, await res.clone().text());

    return res.json();
  }
}

async function person(role: "SYSTEM_ADMIN" | "RECORDS" = "SYSTEM_ADMIN") {
  return db.user.create({
    data: {
      name: "Synthetic Auth",
      email: `auth-${randomUUID()}@example.test`,
      passwordHash: hash,
      role,
    },
  });
}

before(async () => {
  const config = {
    NODE_ENV: "test" as const,
    PORT: 4100,
    HOST: "127.0.0.1",
    DATABASE_URL: url!,
    WEB_ORIGIN: origin,
    BETTER_AUTH_SECRET: "auth-migration-test-secret-at-least-32-characters",
    LOCAL_DEMO_AUTH: false,
    EMAIL_FROM: "synthetic@example.test",
    CUSTOMER_REMINDER_DAYS_BEFORE: "",
    PRIVATE_STORAGE_PROVIDER: "local" as const,
    PRIVATE_STORAGE_S3_REGION: "ap-southeast-1",
  };

  app = await createApp(config);

  enforced = await createApp({ ...config, AUTH_REQUIRE_STAFF_MFA: "true" });

  await app.listen(0, "127.0.0.1");

  await enforced.listen(0, "127.0.0.1");

  base = await app.getUrl();

  enforcedBase = await enforced.getUrl();

  db = app.get(Database);

  hash = await hashPassword(password);

  identity = await person();
});

beforeEach(async () => {
  await db.loginAttempt.deleteMany();

  await db.abuseBucket.deleteMany();
});

after(async () => {
  if (app) {
    await app.close();
  }

  if (enforced) {
    await enforced.close();
  }
});

test("passkeys require a session, staff MFA and current legal acknowledgements", async (t) => {
  const browser = new Browser();

  async function checkAccess(status: number, target = base) {
    for (const [path, body] of [
      ["/auth/passkeys", undefined],
      ["/auth/passkeys/register/options", {}],
      ["/auth/passkeys/register/verify", {}],
      ["/auth/passkeys/rename", {}],
      ["/auth/passkeys/delete", {}],
    ] as const) {
      assert.equal(
        (await browser.call(path, body, target)).status,
        status,
        path,
      );
    }
  }

  await checkAccess(401);

  await browser.login(identity, enforcedBase);

  await checkAccess(412, enforcedBase);

  await browser.login();

  t.mock.method(app.get(LegalService), "hasPending", async () => {
    return true;
  });

  await checkAccess(428);
});

test("passkey registration rejects malformed bodies before consuming the challenge", async () => {
  const browser = new Browser();

  await browser.login();

  const options = await browser.call("/auth/passkeys/register/options", {});

  assert.equal(options.status, 200);

  const { challenge } = await options.json();

  assert.ok(challenge);

  const path = "/auth/passkeys/register/verify";

  const response = {
    id: "abcd",
    rawId: "abcd",
    type: "public-key",
    response: { clientDataJSON: "abcd", attestationObject: "abcd" },
    clientExtensionResults: {},
  };

  for (const body of [
    { response: {} },
    { response: { ...response, response: {} } },
    { response, createSession: true },
    { response, userId: randomUUID() },
    { response, name: "   " },
  ]) {
    const result = await browser.call(path, body);

    assert.equal(result.status, 400);
  }

  assert.equal(
    await db.authVerification.count({
      where: { value: { contains: challenge } },
    }),
    1,
  );

  const other = new Browser();

  await other.login();

  const missing = await other.call(path, { response });

  assert.equal(missing.status, 400);

  assert.match((await missing.json()).message, /challenge/i);
});

test("passkeys list only the signed-in user's metadata, newest first", async () => {
  const owner = await person();

  const other = await person();

  const browser = new Browser();

  await browser.login(owner);

  const empty = await browser.call("/auth/passkeys");

  assert.equal(empty.status, 200);

  assert.deepEqual(await empty.json(), []);

  const older = {
    id: randomUUID(),
    name: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  };

  const newer = {
    id: randomUUID(),
    name: "Phone",
    createdAt: "2026-02-01T00:00:00.000Z",
  };

  await db.authPasskey.createMany({
    data: [
      { ...older, userId: owner.id },
      { ...newer, userId: owner.id },
      { ...newer, id: randomUUID(), userId: other.id },
    ].map((key) => {
      return {
        ...key,
        credentialID: randomUUID(),
        publicKey: "test-key",
        counter: 0,
        deviceType: "singleDevice",
        backedUp: false,
      };
    }),
  });

  const response = await browser.call(`/auth/passkeys?userId=${other.id}`);

  assert.equal(response.status, 200);

  assert.deepEqual(await response.json(), [newer, older]);
});

test("passkey changes are scoped to the session owner and audited", async () => {
  const owner = await person();

  const browser = new Browser();

  const other = new Browser();

  await browser.login(owner);

  await other.login();

  const { id } = await db.authPasskey.create({
    data: {
      userId: owner.id,
      name: "Phone",
      credentialID: randomUUID(),
      publicKey: "test",
      counter: 0,
      deviceType: "singleDevice",
      backedUp: false,
    },
  });

  const rename = "/auth/passkeys/rename";

  const remove = "/auth/passkeys/delete";

  const edit = { id, name: "  Work phone  " };

  assert.equal((await other.call(rename, edit)).status, 404);

  assert.equal((await other.call(remove, { id })).status, 404);

  assert.equal((await browser.call(rename, { id, name: "  " })).status, 400);

  assert.equal(
    (await browser.call(remove, { id, userId: owner.id })).status,
    400,
  );

  assert.equal((await browser.call(rename, edit)).status, 200);

  assert.equal(
    (await db.authPasskey.findUniqueOrThrow({ where: { id } })).name,
    "Work phone",
  );

  assert.equal((await browser.call(remove, { id })).status, 200);

  assert.equal((await browser.call(remove, { id })).status, 404);

  assert.equal(await db.authPasskey.count({ where: { id } }), 0);

  assert.equal(
    await db.auditEntry.count({
      where: {
        actorId: owner.id,
        action: { in: ["passkey.renamed", "passkey.deleted"] },
      },
    }),
    2,
  );
});

test("passkey login issues a single-use anonymous challenge without accepting an account id", async () => {
  const browser = new Browser();

  const start = "/auth/passkeys/login/options";

  const finish = "/auth/passkeys/login/verify";

  assert.equal(
    (await browser.call(start, { userId: identity.id })).status,
    400,
  );

  const options = await browser.call(start, {});

  assert.equal(options.status, 200);

  const data = await options.json();

  assert.ok(data.challenge);

  assert.equal(data.userVerification, "required");

  assert.equal(data.allowCredentials?.length ?? 0, 0);

  assert.match(options.headers.get("set-cookie")!, /HttpOnly/i);

  const response = {
    id: "abcd",
    rawId: "abcd",
    type: "public-key",
    response: {
      clientDataJSON: "abcd",
      authenticatorData: "abcd",
      signature: "abcd",
    },
  };

  assert.equal((await browser.call(finish, { response: {} })).status, 400);

  assert.equal(
    (await browser.call(finish, { response, userId: identity.id })).status,
    400,
  );

  assert.equal((await browser.call(finish, { response })).status, 401);

  assert.equal((await browser.call(finish, { response })).status, 400);

  assert.equal((await browser.call("/auth/me")).status, 401);
});

test("credentials preserve account IDs and hashes, signed HTTP-only cookies replace JWTs, and CSRF/logout are enforced", async () => {
  const credential = await db.authAccount.findFirstOrThrow({
    where: { userId: identity.id, providerId: "credential" },
  });

  assert.equal(credential.password, hash);

  assert.equal(credential.accountId, identity.id);

  const browser = new Browser();

  const user = await browser.login();

  assert.equal(user.id, identity.id);

  assert.equal(user.role, "SYSTEM_ADMIN");

  assert.equal("token" in user, false);

  assert.ok(browser.cookies.get("fp_session"));

  assert.equal((await browser.call("/auth/me")).status, 200);

  assert.equal(
    (
      await browser.call("/auth/sessions/revoke", {}, base, {
        Origin: "https://evil.example",
      })
    ).status,
    403,
  );

  assert.equal((await browser.call("/auth/refresh", {})).status, 200);

  const old = new Browser();

  old.cookies = new Map(browser.cookies);

  await browser.call("/auth/logout", {});

  assert.equal((await old.call("/auth/me")).status, 401);

  old.cookies.set("fp_session", "tampered");

  assert.equal((await old.call("/auth/me")).status, 401);

  const raw = new Browser();

  raw.cookies.set("fp_access", "legacy-jwt");

  raw.cookies.set("fp_refresh", "legacy-refresh");

  assert.equal((await raw.call("/auth/refresh", {})).status, 401);

  const response = await new Browser().call("/auth/login", {
    email: identity.email,
    password,
  });

  assert.ok(
    response.headers
      .getSetCookie()
      .filter((c) => {
        return c.startsWith("fp_session=");
      })
      .every((c) => {
        return (
          c.includes("HttpOnly") &&
          c.includes("SameSite=Lax") &&
          c.includes("Path=/api")
        );
      }),
  );
});

test("server requires staff enrollment and blocks business routes and events until MFA is active", async () => {
  const browser = new Browser();

  await browser.login(identity, enforcedBase);

  assert.equal(
    (await browser.call("/auth/me", undefined, enforcedBase)).status,
    200,
  );

  assert.equal(
    (await browser.call("/batches", undefined, enforcedBase)).status,
    412,
  );

  assert.equal(
    (await browser.call("/events", undefined, enforcedBase)).status,
    412,
  );

  const state = await (
    await browser.call("/auth/security", undefined, enforcedBase)
  ).json();

  assert.equal(state.required, true);

  assert.equal(state.enabled, false);

  assert.equal(
    (await browser.call("/auth/mfa/disable", { password }, enforcedBase))
      .status,
    403,
  );
});

test("enrollment requires password and a real TOTP, encrypts secrets/codes, and revokes pre-enrollment sessions", async () => {
  const current = new Browser(),
    other = new Browser();

  await current.login();

  await other.login();

  assert.equal(
    (await current.call("/auth/mfa/enable", { password: "wrong" })).status,
    400,
  );

  enrollment = await (
    await current.call("/auth/mfa/enable", { password })
  ).json();

  assert.ok(enrollment.totpURI?.startsWith("otpauth://"));

  assert.equal(enrollment.backupCodes.length, 10);

  assert.equal(
    (await db.user.findUniqueOrThrow({ where: { id: identity.id } }))
      .twoFactorEnabled,
    false,
  );

  const factor = await db.authTwoFactor.findUniqueOrThrow({
    where: { userId: identity.id },
  });

  assert.notEqual(
    factor.secret,
    new URL(enrollment.totpURI).searchParams.get("secret"),
  );

  assert.ok(!factor.backupCodes.includes(enrollment.backupCodes[0]));

  assert.equal(
    (await current.call("/auth/mfa/verify", { code: "wrong" })).status,
    400,
  );

  assert.equal(
    (await current.call("/auth/mfa/verify", { code: totp(enrollment.totpURI) }))
      .status,
    200,
  );

  assert.equal((await current.call("/auth/me")).status, 200);

  assert.equal((await other.call("/auth/me")).status, 401);

  const state = await (await current.call("/auth/security")).json();

  assert.equal(state.enabled, true);

  assert.ok(
    await db.auditEntry.findFirst({
      where: { actorId: identity.id, action: "mfa.verified" },
    }),
  );
});

test("password sign-in gives an expiring MFA challenge and grants no access until the second factor is verified", async () => {
  const browser = new Browser();

  assert.deepEqual(await browser.login(), { twoFactorRedirect: true });

  assert.equal((await browser.call("/auth/me")).status, 401);

  assert.equal((await browser.call("/batches")).status, 401);

  assert.equal(
    (await browser.call("/auth/mfa/verify", { code: totp(enrollment.totpURI) }))
      .status,
    200,
  );

  assert.equal((await browser.call("/auth/me")).status, 200);

  assert.equal(
    (await browser.call("/auth/mfa/disable", { password }, enforcedBase))
      .status,
    403,
  );

  assert.equal(
    (await browser.call("/auth/mfa/enable", { password })).status,
    400,
  );

  const limited = new Browser();

  await limited.login();

  const wrong = totp(enrollment.totpURI) === "000000" ? "999999" : "000000";

  for (let i = 0; i < 5; i++) {
    assert.equal(
      (await limited.call("/auth/mfa/verify", { code: wrong })).status,
      401,
    );
  }

  assert.ok(
    (await limited.call("/auth/mfa/verify", { code: totp(enrollment.totpURI) }))
      .status >= 400,
  );

  assert.ok(
    (
      await db.authTwoFactor.findUniqueOrThrow({
        where: { userId: identity.id },
      })
    ).failedVerificationCount >= 5,
  );
});

test("recovery codes and MFA challenges cannot be reused, including concurrent requests across replicas", async () => {
  const browser = new Browser();

  await browser.login();

  const duplicate = new Browser();

  duplicate.cookies = new Map(browser.cookies);

  const responses = await Promise.all([
    browser.call("/auth/mfa/backup", { code: enrollment.backupCodes[0] }),
    duplicate.call(
      "/auth/mfa/backup",
      { code: enrollment.backupCodes[0] },
      enforcedBase,
    ),
  ]);

  assert.equal(
    responses.filter((r) => {
      return r.status === 200;
    }).length,
    1,
  );

  const another = new Browser();

  await another.login();

  assert.equal(
    (
      await another.call("/auth/mfa/backup", {
        code: enrollment.backupCodes[0],
      })
    ).status,
    401,
  );

  assert.equal(
    (
      await another.call("/auth/mfa/backup", {
        code: enrollment.backupCodes[1],
      })
    ).status,
    200,
  );

  assert.equal((await another.call("/auth/security")).status, 200);
});

test("password recovery uses hashed single-use tokens, revokes sessions, and retains the second factor", async () => {
  const browser = new Browser();

  await browser.login();

  await browser.call("/auth/mfa/verify", { code: totp(enrollment.totpURI) });

  const unknown = await browser.call("/auth/forgot-password", {
    email: `missing-${randomUUID()}@example.test`,
  });

  const known = await browser.call("/auth/forgot-password", {
    email: identity.email,
  });

  assert.deepEqual(await known.json(), await unknown.json());

  let token = "";

  for (const file of await readdir(".local/mail")) {
    const text = await readFile(`.local/mail/${file}`, "utf8");

    if (text.startsWith(`To: ${identity.email}\n`)) {
      token = text.match(/reset-password#([A-Za-z0-9_-]+)/)?.[1] ?? "";
    }
  }

  assert.ok(token);

  const stored = await db.authVerification.findUniqueOrThrow({
    where: { identifier: tokenHash(`reset-password:${token}`) },
  });

  assert.equal(stored.userId, identity.id);

  assert.ok(!stored.identifier.includes(token));

  const next = "Auth-reset-test-password456!";

  assert.equal(
    (await browser.call("/auth/reset-password", { token, password: next }))
      .status,
    200,
  );

  assert.equal((await browser.call("/auth/me")).status, 401);

  assert.equal(
    (await browser.call("/auth/reset-password", { token, password })).status,
    401,
  );

  const fresh = new Browser();

  assert.deepEqual(await fresh.login(identity, base, next), {
    twoFactorRedirect: true,
  });

  assert.equal(
    (await fresh.call("/auth/mfa/backup", { code: enrollment.backupCodes[2] }))
      .status,
    200,
  );

  assert.equal(
    (
      await fresh.call("/auth/change-password", {
        currentPassword: next,
        newPassword: password,
      })
    ).status,
    200,
  );

  assert.equal((await fresh.call("/auth/me")).status, 200);
});

test("expired sessions/challenges deny access and regenerated recovery codes replace the previous set", async () => {
  const user = await person(),
    browser = new Browser();

  await browser.login(user);

  const data = await (
    await browser.call("/auth/mfa/enable", { password })
  ).json();

  await browser.call("/auth/mfa/verify", { code: totp(data.totpURI) });

  const replacement = await (
    await browser.call("/auth/mfa/recovery-codes", { password })
  ).json();

  assert.equal(replacement.backupCodes.length, 10);

  const challenge = new Browser();

  await challenge.login(user);

  assert.equal(
    (await challenge.call("/auth/mfa/backup", { code: data.backupCodes[0] }))
      .status,
    401,
  );

  assert.equal(
    (
      await challenge.call("/auth/mfa/backup", {
        code: replacement.backupCodes[0],
      })
    ).status,
    200,
  );

  await db.authSession.updateMany({
    where: { userId: user.id },
    data: { expiresAt: new Date(0) },
  });

  assert.equal((await challenge.call("/auth/me")).status, 401);

  const expired = new Browser();

  await expired.login(user);

  await db.authVerification.updateMany({
    where: { userId: user.id },
    data: { expiresAt: new Date(0) },
  });

  assert.equal(
    (await expired.call("/auth/mfa/verify", { code: totp(data.totpURI) }))
      .status,
    401,
  );

  const fresh = new Browser();

  await fresh.login(user);

  await fresh.call("/auth/mfa/backup", { code: replacement.backupCodes[1] });

  assert.equal(
    (await fresh.call("/auth/mfa/disable", { password })).status,
    200,
  );

  assert.equal(
    (await db.user.findUniqueOrThrow({ where: { id: user.id } }))
      .twoFactorEnabled,
    false,
  );

  assert.equal(await db.authTwoFactor.count({ where: { userId: user.id } }), 0);

  assert.equal((await fresh.call("/auth/me")).status, 200);
});

test("failed audit writes roll back MFA secret/code mutations in the same transaction", async () => {
  const user = await person(),
    browser = new Browser();

  await browser.login(user);

  const data = await (
    await browser.call("/auth/mfa/enable", { password })
  ).json();

  await browser.call("/auth/mfa/verify", { code: totp(data.totpURI) });

  const before = await db.authTwoFactor.findUniqueOrThrow({
    where: { userId: user.id },
  });

  await db.$executeRawUnsafe(`CREATE FUNCTION reject_auth_test_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
    IF NEW."actorId" = '${user.id}'::uuid AND NEW.action = 'mfa.recovery_codes_regenerated' THEN RAISE EXCEPTION 'Synthetic audit outage'; END IF;
    RETURN NEW; END $$`);

  await db.$executeRawUnsafe(
    'CREATE TRIGGER reject_auth_test_audit BEFORE INSERT ON "AuditEntry" FOR EACH ROW EXECUTE FUNCTION reject_auth_test_audit()',
  );

  try {
    assert.equal(
      (await browser.call("/auth/mfa/recovery-codes", { password })).status,
      500,
    );

    assert.equal(
      (await db.authTwoFactor.findUniqueOrThrow({ where: { userId: user.id } }))
        .backupCodes,
      before.backupCodes,
    );
  } finally {
    await db.$executeRawUnsafe(
      'DROP TRIGGER reject_auth_test_audit ON "AuditEntry"',
    );

    await db.$executeRawUnsafe("DROP FUNCTION reject_auth_test_audit()");
  }
});

test("session revocation, access changes, and inactive accounts invalidate sessions and pending challenges", async () => {
  const user = await person("RECORDS"),
    browser = new Browser(),
    other = new Browser();

  await browser.login(user);

  await other.login(user);

  const state = await (await browser.call("/auth/security")).json();

  const target = state.sessions.find((s: { current: boolean }) => {
    return !s.current;
  });

  assert.ok(target);

  assert.equal(
    (await browser.call("/auth/sessions/revoke", { sessionId: target.id }))
      .status,
    200,
  );

  assert.equal((await other.call("/auth/me")).status, 401);

  assert.equal(
    (await browser.call("/auth/sessions/revoke", { sessionId: randomUUID() }))
      .status,
    404,
  );

  await db.user.update({ where: { id: user.id }, data: { role: "CS_TEAM" } });

  assert.equal((await browser.call("/auth/me")).status, 401);

  await browser.login(user);

  await db.user.update({ where: { id: user.id }, data: { active: false } });

  assert.equal(
    (await browser.call("/auth/login", { email: user.email, password })).status,
    401,
  );

  const pending = new Browser();

  await pending.login();

  await db.user.update({ where: { id: identity.id }, data: { active: false } });

  assert.equal(
    await db.authVerification.count({ where: { userId: identity.id } }),
    0,
  );

  assert.ok(
    (await pending.call("/auth/mfa/verify", { code: totp(enrollment.totpURI) }))
      .status >= 400,
  );

  await assert.rejects(
    db.authSession.create({
      data: {
        userId: identity.id,
        token: randomUUID(),
        expiresAt: new Date(Date.now() + 1000),
      },
    }),
  );
});

test("personal profile validates input, audits only the caller and preserves access fields", async () => {
  const identity = await person("RECORDS");

  const browser = new Browser();

  await browser.login(identity);

  const before = await db.user.findUniqueOrThrow({
    where: { id: identity.id },
  });

  const updated = await browser.call("/auth/profile", {
    name: "  Profile Test Staff  ",
  });

  assert.equal(updated.status, 200, await updated.clone().text());

  assert.equal((await updated.json()).name, "Profile Test Staff");

  const after = await db.user.findUniqueOrThrow({ where: { id: identity.id } });

  assert.equal(after.role, before.role);

  assert.equal(after.email, before.email);

  assert.equal(after.version, before.version + 1);

  assert.ok(
    await db.auditEntry.findFirst({
      where: {
        actorId: identity.id,
        recordId: identity.id,
        action: "profile.updated",
      },
    }),
  );

  for (const body of [
    { name: " " },
    { name: "x".repeat(101) },
    { name: "Hidden\u0000Name" },
    { name: "Test", role: "OWNER" },
    { name: "Test", id: randomUUID() },
  ]) {
    assert.equal((await browser.call("/auth/profile", body)).status, 400);
  }

  assert.equal(
    (await new Browser().call("/auth/profile", { name: "Anonymous" })).status,
    401,
  );

  assert.equal(
    (
      await browser.call("/auth/profile", { name: "CSRF" }, base, {
        Origin: "https://evil.example",
      })
    ).status,
    403,
  );

  await db.user.update({
    where: { id: identity.id },
    data: { name: before.name },
  });
});

test("personal profile requires MFA when enforced and denies customer edits", async () => {
  const staff = await person();

  const browser = new Browser();

  await browser.login(staff, enforcedBase);

  assert.equal(
    (await browser.call("/auth/profile", { name: "Before MFA" }, enforcedBase))
      .status,
    412,
  );

  const member = await db.member.create({
    data: {
      name: "Synthetic Profile Customer",
      email: "profile-customer@example.test",
      phone: "09000000000",
    },
  });

  const batch = await db.batch.create({
    data: {
      code: `PROFILE-${randomUUID()}`,
      model: "Synthetic phone",
      startDate: new Date("2026-01-01"),
      endDate: new Date("2026-12-31"),
    },
  });

  const client = await db.client.create({
    data: {
      memberId: member.id,
      name: member.name,
      email: member.email,
      phone: member.phone,
      batchId: batch.id,
    },
  });

  const customer = await db.user.create({
    data: {
      name: "Synthetic Profile Customer",
      email: `profile-${randomUUID()}@example.test`,
      passwordHash: hash,
      role: "CUSTOMER",
      memberId: member.id,
      clientId: client.id,
    },
  });

  const customerBrowser = new Browser();

  await customerBrowser.login(customer);

  assert.equal(
    (await customerBrowser.call("/auth/profile", { name: "Changed" })).status,
    403,
  );

  const photo = await sharp({
    create: { width: 20, height: 30, channels: 3, background: "#90aacc" },
  })
    .png()
    .toBuffer();

  assert.equal((await customerBrowser.uploadPhoto(photo)).status, 200);

  assert.match(
    (
      await customerBrowser.call("/auth/me").then((response) => {
        return response.json();
      })
    ).image,
    /^data:image\/jpeg;base64,/,
  );
});

test("own profile photo persists, preserves account access, audits without image data and removes idempotently", async () => {
  const user = await person("RECORDS");

  const other = await person();

  const browser = new Browser();

  await browser.login(user);

  const photo = await sharp({
    create: { width: 40, height: 60, channels: 3, background: "#aa66dd" },
  })
    .png()
    .toBuffer();

  const response = await browser.uploadPhoto(photo);

  assert.equal(response.status, 200, await response.clone().text());

  const updated = await response.json();

  assert.match(updated.image, /^data:image\/jpeg;base64,/);

  const stored = await db.user.findUniqueOrThrow({ where: { id: user.id } });

  assert.equal(stored.image, updated.image);

  assert.equal(stored.name, user.name);

  assert.equal(stored.role, user.role);

  assert.equal(stored.email, user.email);

  assert.equal(
    (await db.user.findUniqueOrThrow({ where: { id: other.id } })).image,
    other.image,
  );

  const audit = await db.auditEntry.findFirstOrThrow({
    where: { actorId: user.id, action: "profile.photo_updated" },
  });

  assert.equal(audit.recordId, user.id);

  assert.deepEqual(audit.after, { hasImage: true });

  assert.ok(!JSON.stringify(audit).includes("base64"));

  await browser.call("/auth/logout", {});

  await browser.login(user);

  assert.equal(
    (await (await browser.call("/auth/me")).json()).image,
    updated.image,
  );

  assert.equal(
    (await browser.call("/auth/profile-photo/remove", {})).status,
    200,
  );

  assert.equal(
    (await db.user.findUniqueOrThrow({ where: { id: user.id } })).image,
    null,
  );

  const removed = await db.user.findUniqueOrThrow({ where: { id: user.id } });

  assert.equal(
    (await browser.call("/auth/profile-photo/remove", {})).status,
    200,
  );

  assert.equal(
    (await db.user.findUniqueOrThrow({ where: { id: user.id } })).version,
    removed.version,
  );
});

test("profile photo HTTP endpoints reject unauthorized, invalid, cross-account, cross-origin and pre-MFA requests", async () => {
  const user = await person();

  const browser = new Browser();

  await browser.login(user);

  const png = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "#abc" },
  })
    .png()
    .toBuffer();

  assert.equal((await new Browser().uploadPhoto(png)).status, 401);

  assert.equal(
    (await new Browser().call("/auth/profile-photo/remove", {})).status,
    401,
  );

  assert.equal((await browser.uploadPhoto()).status, 400);

  assert.equal((await browser.uploadPhoto(png, "image/jpeg")).status, 400);

  assert.equal(
    (await browser.uploadPhoto(Buffer.from("not a picture"))).status,
    400,
  );

  assert.equal((await browser.uploadPhoto(png, "image/svg+xml")).status, 400);

  assert.equal(
    (await browser.uploadPhoto(Buffer.alloc(5 * 1024 * 1024 + 1))).status,
    413,
  );

  assert.equal(
    (await browser.uploadPhoto(png, "image/png", base, origin, true)).status,
    400,
  );

  assert.equal(
    (await browser.uploadPhoto(png, "image/png", base, "https://evil.example"))
      .status,
    403,
  );

  assert.equal(
    (await browser.call("/auth/profile-photo/remove", { id: user.id })).status,
    400,
  );

  const enforcedBrowser = new Browser();

  await enforcedBrowser.login(user, enforcedBase);

  assert.equal(
    (await enforcedBrowser.uploadPhoto(png, "image/png", enforcedBase)).status,
    412,
  );

  assert.equal(
    (await enforcedBrowser.call("/auth/profile-photo/remove", {}, enforcedBase))
      .status,
    412,
  );

  assert.equal(
    (await db.user.findUniqueOrThrow({ where: { id: user.id } })).image,
    null,
  );
});
