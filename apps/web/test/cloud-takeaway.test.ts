import assert from "node:assert/strict";
import test from "node:test";
import type { ExecutiveChartData } from "@freshphones/contracts";
import { cloudReportTip } from "../lib/cloud-takeaway";

const data: ExecutiveChartData = {
  dateFrom: "2026-06-01",
  dateTo: "2026-11-26",
  months: [],
  verifiedAmount: "141983.45",
  pendingAmount: "31023.45",
  paymentCounts: { verified: 41, pending: 47, clarification: 0, rejected: 0 },
  batches: { total: 0, items: [] },
};

test("pending claims remain separate from collected funds in the report tip", () => {
  const tip = cloudReportTip(data);

  assert.match(tip, /47 pending payment claims/);

  assert.match(tip, /31,023\.45/);

  assert.match(tip, /separate from collected funds until verification/);

  assert.doesNotMatch(tip, /overdue|profit|growth/);
});

test("clarification takes priority over pending claims without promising verification", () => {
  const tip = cloudReportTip({
    ...data,
    paymentCounts: { ...data.paymentCounts, clarification: 1 },
  });

  assert.match(tip, /1 payment claim that needs clarification/);

  assert.match(tip, /Finance can review/);

  assert.doesNotMatch(tip, /47 pending|approved/);
});

test("a quiet period is not described as a business decline", () => {
  const tip = cloudReportTip({
    ...data,
    verifiedAmount: "0",
    pendingAmount: "0",
    paymentCounts: { verified: 0, pending: 0, clarification: 0, rejected: 0 },
  });

  assert.match(tip, /don’t see payment activity in this period/);

  assert.match(tip, /wider date range/);

  assert.doesNotMatch(tip, /declin|lost|profit/);
});

test("verified collections are not labeled cash available or profit", () => {
  const tip = cloudReportTip({
    ...data,
    paymentCounts: { ...data.paymentCounts, pending: 0 },
  });

  assert.match(tip, /141,983\.45.*verified collections/);

  assert.match(tip, /compare this with upcoming batch commitments/);

  assert.doesNotMatch(tip, /cash available|profit|growth/);
});
