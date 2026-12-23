import test from "node:test";
import assert from "node:assert/strict";
import {
  manilaDueAt,
  manilaInput,
  monitorAge,
} from "../app/system/operations-monitor/monitor-view";
import { canOpenWorkspace } from "../lib/workspace-access";

test("monitor due dates round-trip Philippine wall time without browser timezone drift", () => {
  assert.equal(manilaDueAt("2026-11-10T09:30"), "2026-11-10T01:30:00.000Z");

  assert.equal(manilaInput("2026-11-10T01:30:00Z"), "2026-11-10T09:30");

  assert.equal(manilaDueAt(""), null);

  assert.equal(manilaInput(null), "");

  assert.throws(() => {
    return manilaDueAt("invalid");
  });

  assert.equal(
    monitorAge("2026-11-09T00:00:00Z", "2026-11-10T01:00:00Z"),
    "1d 1h",
  );
});

test("operations queue route is available only to authorized operational roles", () => {
  for (const role of [
    "CEO",
    "OWNER",
    "COO",
    "OPERATIONS_COORDINATOR",
    "SYSTEM_ADMIN",
  ]) {
    assert(canOpenWorkspace(role, "/system/operations-monitor"));
  }

  for (const role of [
    "RECORDS",
    "BATCH_HANDLER",
    "FINANCE_OFFICER",
    "CUSTOMER",
  ]) {
    assert(!canOpenWorkspace(role, "/system/operations-monitor"));
  }
});

test("notification targets open separately from strict queue filters", async () => {
  const { monitorLocation } = await import("../lib/monitor-location");
  const { monitorQuerySchema } = await import("@freshphones/contracts");
  const id = "08f06158-b5bd-48aa-be08-9d6aa658c78d";

  for (const source of ["PAYMENT", "STATEMENT"]) {
    const location = monitorLocation(
      `source=${source}&itemId=${id}&kind=overdue&page=2`,
    );

    assert.deepEqual(location.target, { source, id });

    assert.equal(location.error, "");

    assert.equal(
      monitorQuerySchema.safeParse(Object.fromEntries(location.filters))
        .success,
      true,
    );

    assert.equal(location.filters.get("kind"), "overdue");

    assert.equal(location.filters.get("page"), "2");
  }

  for (const query of [
    `source=PAYMENT`,
    `itemId=${id}`,
    `source=OTHER&itemId=${id}`,
    "source=PAYMENT&itemId=invalid",
  ]) {
    const location = monitorLocation(query);

    assert.equal(location.target, null);

    assert.match(location.error, /link is invalid/);

    assert.equal(
      monitorQuerySchema.safeParse(Object.fromEntries(location.filters))
        .success,
      true,
    );
  }

  assert.equal(monitorLocation("").error, "");

  assert.equal(
    monitorQuerySchema.safeParse(
      Object.fromEntries(monitorLocation("unexpected=value").filters),
    ).success,
    false,
  );
});
