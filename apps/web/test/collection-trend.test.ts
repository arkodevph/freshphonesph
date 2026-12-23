import assert from "node:assert/strict";
import test from "node:test";
import { collectionTrend, smoothTrendPath } from "../lib/collection-trend";
import type { ExecutiveChartData } from "@freshphones/contracts";

function dataFor(amounts: string[]): ExecutiveChartData {
  return {
    dateFrom: "2026-07-01",
    dateTo: "2026-12-03",
    months: amounts.map((amount, index) => ({
      month: `2026-${String(index + 7).padStart(2, "0")}`,
      verifiedAmount: amount,
      pendingAmount: "0",
      verifiedPayments: 0,
      pendingPayments: 0,
      clarificationPayments: 0,
      rejectedPayments: 0,
    })),
    verifiedAmount: "0",
    pendingAmount: "0",
    paymentCounts: { verified: 0, pending: 0, clarification: 0, rejected: 0 },
    batches: { total: 0, items: [] },
  };
}

test("smooth curves stay within adjacent monthly amounts, including plateaus and corrections", () => {
  for (const values of [
    [0, 0, 0, 64110, 78873.45, 0],
    [50, -20, -20, 0, 200, -500],
    [1, 2, 1000, 1001, 1002, 20000],
  ]) {
    const points = values.map((y, index) => ({ x: index * 100, y }));

    const path = smoothTrendPath(points);

    const segments = [...path.matchAll(/C ([^C]+)/g)];

    for (const [index, match] of segments.entries()) {
      const [, control1, , control2, endX, endY] = match[1]
        .trim()
        .split(/[\s,]+/)
        .map(Number);

      assert.equal(endX, points[index + 1].x);

      assert.equal(endY, points[index + 1].y);

      for (let step = 0; step <= 100; step++) {
        const t = step / 100;

        const y =
          (1 - t) ** 3 * values[index] +
          3 * (1 - t) ** 2 * t * control1 +
          3 * (1 - t) * t ** 2 * control2 +
          t ** 3 * endY;

        assert.ok(y >= Math.min(values[index], endY) - 0.000001);

        assert.ok(y <= Math.max(values[index], endY) + 0.000001);
      }
    }
  }
});

test("signed collections preserve the zero baseline and align to each month's inspection target", () => {
  const chart = collectionTrend(dataFor(["-100", "200", "0"]), 600);

  assert.deepEqual(
    chart.points.map((point) => point.x),
    [100, 300, 500],
  );

  assert.ok(chart.points[0].verified > chart.zero);

  assert.ok(chart.points[1].verified < chart.zero);

  assert.equal(chart.points[2].verified, chart.zero);
});

test("empty and single-month periods have finite coordinates without an invented trend", () => {
  for (const amounts of [[], ["0"], ["0", "0", "0"]]) {
    const chart = collectionTrend(dataFor(amounts), 320);

    assert.equal(chart.empty, true);

    assert.doesNotMatch(chart.verified, /NaN|Infinity/);
  }

  assert.equal(smoothTrendPath([{ x: 100, y: 20 }]), "M 100 20");
});
