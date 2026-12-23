import type { ExecutiveChartData } from "@freshphones/contracts";
import { collectionLines } from "./executive-overview";

export type TrendPoint = { x: number; y: number };

/** Shape-preserving cubic interpolation: curves never invent peaks between months. */
export function smoothTrendPath(points: TrendPoint[]) {
  if (!points.length) {
    return "";
  }

  const slopes = points.slice(1).map((point, index) => {
    return (point.y - points[index].y) / (point.x - points[index].x);
  });

  const tangents = points.map((_, index) => {
    if (index === 0) {
      return slopes[0] ?? 0;
    }

    if (index === points.length - 1) {
      return slopes[index - 1];
    }

    const before = slopes[index - 1];

    const after = slopes[index];

    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });

  return points.reduce((path, point, index) => {
    if (!index) {
      return `M ${point.x} ${point.y}`;
    }

    const previous = points[index - 1];

    const third = (point.x - previous.x) / 3;

    return `${path} C ${previous.x + third} ${previous.y + third * tangents[index - 1]}, ${point.x - third} ${point.y - third * tangents[index]}, ${point.x} ${point.y}`;
  }, "");
}

export function collectionTrend(data: ExecutiveChartData, width: number) {
  const scale = collectionLines(data);

  const minimum = scale.ticks.at(-1)?.amount ?? 0;

  const maximum = scale.ticks[0]?.amount ?? 0;

  const y = (amount: number) => {
    return 208 - ((amount - minimum) / (maximum - minimum || 1)) * 184;
  };

  const points = data.months.map((month, index) => {
    return {
      x: ((index + 0.5) / data.months.length) * width,
      verified: y(Number(month.verifiedAmount)),
      pending: y(Number(month.pendingAmount)),
    };
  });

  const series = (field: "verified" | "pending") => {
    return smoothTrendPath(
      points.map((point) => ({ x: point.x, y: point[field] })),
    );
  };

  return {
    points,
    verified: series("verified"),
    pending: series("pending"),
    zero: y(0),
    ticks: scale.ticks.map(({ amount }) => ({ amount, y: y(amount) })),
    empty: scale.empty,
  };
}
