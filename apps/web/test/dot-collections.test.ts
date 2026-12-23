import assert from "node:assert/strict";
import test from "node:test";
import type { ExecutiveChartData } from "@freshphones/contracts";
import { dotCollections } from "../lib/dot-collections";

function input(amounts: [string, string][]): ExecutiveChartData {
  return {
    dateFrom: "2026-01-01",
    dateTo: "2026-12-12",
    months: amounts.map(([verifiedAmount, pendingAmount], index) => {
      return {
        month: `2026-${String(index + 1).padStart(2, "0")}`,
        verifiedAmount,
        pendingAmount,
        verifiedPayments: 0,
        pendingPayments: 0,
        clarificationPayments: 0,
        rejectedPayments: 0,
      };
    }),
    verifiedAmount: "0",
    pendingAmount: "0",
    paymentCounts: { verified: 0, pending: 0, clarification: 0, rejected: 0 },
    batches: { total: 0, items: [] },
  };
}

test("dot timeline preserves signed Finance credits on one shared PHP scale", () => {
  const chart = dotCollections(
    input([
      ["100", "50"],
      ["-25", "0"],
    ]),
    528,
  );

  assert.ok(chart.points[0].verified < chart.zero);

  assert.ok(chart.points[1].verified > chart.zero);

  assert.equal(chart.points[1].pending, chart.zero);

  assert.ok(
    Math.abs(
      (chart.zero - chart.points[0].verified) /
        (chart.zero - chart.points[0].pending) -
        2,
    ) < 1e-10,
  );
});

test("empty periods and zero amounts do not create invented activity or invalid geometry", () => {
  for (const data of [input([]), input([["0", "0"]])]) {
    const chart = dotCollections(data, 264);

    assert.equal(chart.empty, true);

    assert.ok(Number.isFinite(chart.zero));

    assert.ok(
      chart.points.every((point) => {
        return point.verified === chart.zero && point.pending === chart.zero;
      }),
    );

    assert.doesNotMatch(chart.area, /NaN|Infinity/);
  }
});

test("supported periods keep points within their month targets and chart bounds", () => {
  for (const months of [3, 6, 12]) {
    const width = months * 44;

    const chart = dotCollections(
      input(
        Array.from({ length: months }, (_, index) => {
          return [String(index % 2 ? 100 : -25), "50"];
        }),
      ),
      width,
    );

    chart.points.forEach((point, index) => {
      assert.equal(point.x, (index + 0.5) * 44);

      assert.ok(point.verified >= 0 && point.verified <= 128);

      assert.ok(point.pending >= 0 && point.pending <= 128);
    });
  }
});

test("fractional peso values preserve the same ratio as large amounts", () => {
  const chart = dotCollections(input([["0.02", "0.01"]]), 264);

  assert.equal(chart.empty, false);

  assert.ok(
    Math.abs(
      (chart.zero - chart.points[0].verified) /
        (chart.zero - chart.points[0].pending) -
        2,
    ) < 1e-10,
  );
});
