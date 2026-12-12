import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canOpenWorkspace,
  workspacePermissions,
} from "../lib/workspace-access";
import { effectivePermissions, roleLabels } from "@freshphones/contracts";

test("CEO and legacy Owner match COO permissions with the same explicit HR grant", () => {
  for (const role of ["CEO", "OWNER"] as const) {
    for (const hrConfidentialAccess of [false, true]) {
      const grants = effectivePermissions({ role, hrConfidentialAccess });
      assert.deepEqual(
        grants,
        effectivePermissions({ role: "COO", hrConfidentialAccess }),
      );
      assert.equal(grants.includes("HR_CONFIDENTIAL"), hrConfidentialAccess);
      for (const permission of [
        "PAYMENT_VERIFY",
        "PAYMENT_RECORD",
        "RETENTION_MANAGE",
      ] as const) {
        assert.equal(grants.includes(permission), false, permission);
      }
    }
    assert.equal(roleLabels[role], "Owner / CEO");
  }
});

test("CEO and legacy Owner can open every COO workspace and keep their assistant", () => {
  for (const role of ["ceo", "owner"]) {
    for (const path of ["/system", ...Object.keys(workspacePermissions)]) {
      assert.equal(
        canOpenWorkspace(role, path),
        canOpenWorkspace("coo", path),
        role + path,
      );
    }
    assert.equal(canOpenWorkspace(role, "/system/assistant"), true);
    assert.equal(canOpenWorkspace(role, "/system/retention"), false);
    assert.equal(canOpenWorkspace(role, "/system/hr-actions"), false);
  }
});
