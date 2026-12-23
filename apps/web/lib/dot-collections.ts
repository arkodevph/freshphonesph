import type { ExecutiveChartData } from "@freshphones/contracts";
import { collectionLines } from "./executive-overview";
import { smoothTrendPath } from "./collection-trend";

/** Shared signed PHP scale; dots texture the area, not individual payments. */
export function dotCollections(
  data: ExecutiveChartData,
  width: number,
  height = 128,
) {
  const scale = collectionLines(data);

  const minimum = scale.ticks.at(-1)?.amount ?? 0;

  const maximum = scale.ticks[0]?.amount ?? 0;

  const y = (value: number) => {
    return (
      height -
      16 -
      ((value - minimum) / (maximum - minimum || 1)) * (height - 28)
    );
  };

  const points = data.months.map((month, index) => {
    return {
      x: ((index + 0.5) / data.months.length) * width,
      verified: y(Number(month.verifiedAmount)),
      pending: y(Number(month.pendingAmount)),
    };
  });

  const line = (field: "verified" | "pending") => {
    return smoothTrendPath(
      points.map((point) => {
        return { x: point.x, y: point[field] };
      }),
    );
  };

  const verified = line("verified");

  const zero = y(0);

  return {
    points,
    verified,
    pending: line("pending"),
    zero,
    area: points.length
      ? `${verified} L ${points.at(-1)!.x} ${zero} L ${points[0].x} ${zero} Z`
      : "",
    empty: scale.empty,
    ticks: scale.ticks.map((tick) => {
      return { amount: tick.amount, y: y(tick.amount) };
    }),
  };
}
