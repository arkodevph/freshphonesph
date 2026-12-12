import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import {
  messagingRequestSchema,
  groupMessageSchema,
  staffGroupSchema,
} from "@freshphones/contracts";

test("contact reasons trim surrounding spaces and explain the ten-character boundary", () => {
  const reason = messagingRequestSchema.shape.reason;

  for (const text of [
    "",
    "fsds",
    "         ",
    "123456789",
    " 123456789 ",
    "x".repeat(501),
  ]) {
    assert.equal(reason.safeParse(text).success, false);
  }

  assert.equal(reason.parse("  Need help with task  "), "Need help with task");

  assert.equal(reason.safeParse("x".repeat(500)).success, true);
});

test("shared group links permit task routes and web links, rejecting executable protocols", () => {
  const base = {
    clientId: randomUUID(),
    body: "A team update",
    important: true,
  };

  for (const url of [
    "/system/tasks?task=example",
    "https://example.test/task",
    "http://example.test/info",
  ]) {
    assert.equal(
      groupMessageSchema.safeParse({
        ...base,
        share: { title: "Shared task", url },
      }).success,
      true,
    );
  }

  for (const url of [
    "javascript:alert(1)",
    "data:text/html,hello",
    "//external.test/path",
    "/system/\\external.test",
    "ftp://example.test",
    "",
  ]) {
    assert.equal(
      groupMessageSchema.safeParse({
        ...base,
        share: { title: "Shared task", url },
      }).success,
      false,
    );
  }

  assert.equal(
    groupMessageSchema.safeParse({
      ...base,
      share: { title: "", url: "https://example.test" },
    }).success,
    false,
  );
});

test("group creation needs a name and an explicit bounded staff selection", () => {
  for (const input of [
    { name: "", memberIds: [randomUUID()] },
    { name: "Team", memberIds: [] },
    { name: "Team", memberIds: ["invalid"] },
    { name: "Team", memberIds: Array.from({ length: 101 }, randomUUID) },
  ]) {
    assert.equal(staffGroupSchema.safeParse(input).success, false);
  }

  assert.equal(
    staffGroupSchema.parse({ name: " Operations ", memberIds: [randomUUID()] })
      .name,
    "Operations",
  );
});
