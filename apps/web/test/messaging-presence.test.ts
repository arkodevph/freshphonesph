import assert from "node:assert/strict";
import { test } from "node:test";
import { presenceLabel } from "../lib/messaging-presence";

test("presence distinguishes online, last activity and unavailable observations", () => {
  const now = Date.parse("2026-12-08T06:00:00Z");
  const ago = (minutes: number) =>
    new Date(now - minutes * 60000).toISOString();

  assert.equal(
    presenceLabel({ online: true, lastActiveAt: ago(0) }, now),
    "Online",
  );
  assert.equal(
    presenceLabel({ online: false, lastActiveAt: ago(1) }, now),
    "Last active a minute ago",
  );
  assert.equal(
    presenceLabel({ online: false, lastActiveAt: ago(4) }, now),
    "Last active 4 minutes ago",
  );
  assert.equal(
    presenceLabel({ online: false, lastActiveAt: ago(60) }, now),
    "Last active an hour ago",
  );
  assert.equal(
    presenceLabel({ online: false, lastActiveAt: ago(2880) }, now),
    "Last active 2 days ago",
  );
  assert.equal(presenceLabel(null, now), "");
  assert.equal(presenceLabel({ online: null, lastActiveAt: null }, now), "");
  assert.equal(
    presenceLabel({ online: false, lastActiveAt: "invalid" }, now),
    "",
  );
});
