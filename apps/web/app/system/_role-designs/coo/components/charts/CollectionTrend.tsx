"use client";

import { useId, useLayoutEffect, useState } from "react";
import type { ChartMonths, ExecutiveChartData } from "@freshphones/contracts";
import WorkspaceDetails from "@/app/system/_role-designs/coo/components/WorkspaceDetails";
import { formatPeso } from "@/lib/currency";
import { shortMonth } from "@/lib/executive-overview";
import { useDotInspection } from "@/app/system/ceo-dashboard/useDotInspection";

import styles from "./collection-trend.module.css";

const compact = new Intl.NumberFormat("en-PH", {
  notation: "compact",
  maximumSignificantDigits: 3,
});

export function CollectionTrendPending({ months }: { months: ChartMonths }) {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      Loading {months} months…
    </div>
  );
}

export default function CollectionTrend({
  data,
}: {
  data: ExecutiveChartData;
}) {
  const [selected, select] = useState<string | null>(null);
  const id = useId().replaceAll(":", "");

  const [hovered, setHovered] = useState<number | null>(null);

  const selection = data.months.findIndex((month) => month.month === selected);
  const active = selection < 0 ? data.months.length - 1 : selection;
  const index = hovered ?? active;
  const inspection = useDotInspection(data, data.months.length, index);
  const { chart } = inspection;
  const { viewport, width } = inspection;
  useLayoutEffect(() => {
    const node = viewport.current;
    if (node) node.scrollLeft = node.scrollWidth;
  }, [viewport, width, data.months.length]);
  const point = chart?.points[index];
  const formatted = formatPeso(data.verifiedAmount);
  const parts = formatted.split(".");
  const activeMonth = data.months[index];

  return (
    <div>
      <div className={styles.collectionAmount} aria-label={formatted}>
        {parts[0]}
        <span className={styles.cents}>.{parts[1]}</span>
      </div>
      <p className={styles.collectionContext}>
        <span className={styles.pendingDot} />
        {formatPeso(data.pendingAmount)} in pending claims
      </p>
      <div className={styles.plotViewport} ref={inspection.viewport}>
        <div
          className={styles.plotInner}
          style={{ width: inspection.width + 32 }}
        >
          <div
            className={styles.dotPlot}
            ref={inspection.plot}
            style={{ width: inspection.width }}
            onMouseMove={(event) => {
              const fraction =
                (event.clientX -
                  event.currentTarget.getBoundingClientRect().left) /
                inspection.width;
              setHovered(
                Math.max(
                  0,
                  Math.min(
                    data.months.length - 1,
                    Math.floor(fraction * data.months.length),
                  ),
                ),
              );
            }}
            onMouseLeave={() => {
              return setHovered(null);
            }}
          >
            <div className={styles.axis} aria-hidden="true">
              {chart?.ticks.map((tick) => {
                return (
                  <span key={tick.amount} style={{ top: tick.y }}>
                    {compact.format(tick.amount)}
                  </span>
                );
              })}
            </div>
            <svg viewBox={`0 0 ${inspection.width} 128`} aria-hidden="true">
              <defs>
                <pattern
                  id={`${id}-dots`}
                  patternUnits="userSpaceOnUse"
                  width="7"
                  height="7"
                >
                  <circle cx="2" cy="2" r="1.15" fill="currentColor" />
                </pattern>
              </defs>
              {chart && (
                <line
                  x1="0"
                  x2={inspection.width}
                  y1={chart.zero}
                  y2={chart.zero}
                  className={styles.zero}
                />
              )}
              {chart && !chart.empty && (
                <>
                  <path
                    d={chart.area}
                    fill={`url(#${id}-dots)`}
                    className={styles.dotArea}
                  />
                  <path d={chart.pending} className={styles.pendingLine} />
                </>
              )}
            </svg>
            {point && chart && !chart.empty && (
              <div className={styles.inspectLine} aria-hidden="true">
                <i className={styles.verifiedPoint} />
                <i className={styles.pendingPoint} />
              </div>
            )}
            {chart?.empty && (
              <div className={styles.plotEmpty}>
                No collections in this period
              </div>
            )}
          </div>
          <div
            className={styles.months}
            onMouseLeave={() => setHovered(null)}
            style={{
              gridTemplateColumns: `repeat(${Math.max(1, data.months.length)}, minmax(44px, 1fr))`,
            }}
          >
            {data.months.map((month, monthIndex) => {
              return (
                <button
                  key={month.month}
                  type="button"
                  data-chart-month
                  aria-pressed={active === monthIndex}
                  onMouseEnter={() => {
                    return setHovered(monthIndex);
                  }}
                  onKeyDown={(event) => {
                    const last = data.months.length - 1;
                    const next =
                      event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? last
                          : event.key === "ArrowLeft"
                            ? Math.max(0, monthIndex - 1)
                            : event.key === "ArrowRight"
                              ? Math.min(last, monthIndex + 1)
                              : null;
                    if (next === null) return;
                    event.preventDefault();
                    select(data.months[next].month);
                    event.currentTarget.parentElement
                      ?.querySelectorAll("button")
                      [next]?.focus();
                  }}
                  onFocus={() => {
                    return setHovered(monthIndex);
                  }}
                  onBlur={() => {
                    return setHovered(null);
                  }}
                  onClick={() => {
                    return select(month.month);
                  }}
                  aria-label={`${shortMonth(month.month)} ${month.month.slice(0, 4)}: verified ${formatPeso(month.verifiedAmount)}, pending ${formatPeso(month.pendingAmount)}`}
                >
                  {shortMonth(month.month)}
                  {month.month.endsWith("-01") && (
                    <small>{month.month.slice(0, 4)}</small>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className={styles.chartFoot}>
        <span className={styles.legend}>
          <i />
          Verified <i className={styles.legendPending} />
          Pending
        </span>
        <span aria-live="polite">
          {activeMonth
            ? `${shortMonth(activeMonth.month)} ${activeMonth.month.slice(0, 4)} · ${formatPeso(activeMonth.verifiedAmount)} verified · ${formatPeso(activeMonth.pendingAmount)} pending`
            : "Monthly figures"}
        </span>
      </div>
      <WorkspaceDetails className={styles.exactFigures}>
        <summary>View exact monthly figures</summary>
        <div className={styles.tableScroll}>
          <table>
            <caption className="sr-only">Monthly collections in PHP</caption>
            <thead>
              <tr>
                <th>Month</th>
                <th>Verified</th>
                <th>Pending</th>
              </tr>
            </thead>
            <tbody>
              {data.months.map((month) => {
                return (
                  <tr key={month.month}>
                    <th>
                      {shortMonth(month.month)} {month.month.slice(0, 4)}
                    </th>
                    <td>{formatPeso(month.verifiedAmount)}</td>
                    <td>{formatPeso(month.pendingAmount)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </WorkspaceDetails>
    </div>
  );
}
