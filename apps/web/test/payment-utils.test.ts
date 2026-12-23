import assert from "node:assert/strict";
import test from "node:test";
import { duplicateKey, formatTimestamp } from "../lib/payment-utils";

test("payment review keys normalize references and distinguish clients", () => {
  const key = duplicateKey("GCash", "ab-123 ", "client1", []);
  assert.equal(key, duplicateKey("gcash", "AB123", "client1", []));
  assert.notEqual(key, duplicateKey("gcash", "AB123", "client2", []));
});

test("payment timestamps use Manila dates and retain invalid input", () => {
  assert.match(formatTimestamp("2026-12-21T17:00:00Z"), /Dec 22, 2026/);
  assert.equal(formatTimestamp(null), "—");
  assert.equal(formatTimestamp("invalid"), "invalid");
});
