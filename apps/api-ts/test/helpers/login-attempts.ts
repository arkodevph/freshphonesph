import { tokenHash } from "../../src/auth/password";
import type { Database } from "../../src/database";

// Serial HTTP suites share one loopback address even when every account is unique.
// Keep per-account limits and all attempts within each suite intact.
export async function resetLoopbackLoginAttempts(db: Database) {
  await db.loginAttempt.deleteMany({
    where: { key: tokenHash("login-ip:127.0.0.1") },
  });
}
