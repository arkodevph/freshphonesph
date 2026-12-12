"use client";

import { useId, useState } from "react";
import type { ChartMonths, ExecutiveChartData } from "@freshphones/contracts";
import WorkspaceDetails from "@/components/WorkspaceDetails";
import { formatPeso } from "@/lib/currency";
import { shortMonth } from "@/lib/executive-overview";
import { useDotInspection } from "@/app/system/ceo-dashboard/useDotInspection";
import { CeoPlaceholder } from "./CeoLoading";
import styles from "./ledgerline.module.css";

const compact = new Intl.NumberFormat("en-PH", {
  notation: "compact",
  maximumSignificantDigits: 3,
});

export default function CeoDotCollections({
  data,
  months,
  error,
  selected,
  select,
}: {
  data: ExecutiveChartData | null;
  months: ChartMonths;
  error: string | null;
  selected: string | null;
  select: (month: string) => void;
}) {
  const id = useId().replaceAll(":", "");

  const [hovered, setHovered] = useState<number | null>(null);

  const selection =
    data?.months.findIndex((month) => {
      return month.month === selected;
    }) ?? -1;

  const index =
    hovered ??
    (selection >= 0 ? selection : Math.max(0, (data?.months.length ?? 1) - 1));

  const inspection = useDotInspection(
    data,
    data?.months.length || months,
    index,
  );

  const chart = inspection.chart;

  const point = chart?.points[index];

  const loading = !data && !error;

  const formatted = data ? formatPeso(data.verifiedAmount) : null;

  const parts = formatted?.split(".");

  const activeMonth = data?.months[index];

  return (
    <section
      className={`${styles.panel} ${styles.collections}`}
      aria-labelledby="collections-title"
    >
      <header className={styles.panelHead}>
        <h2 id="collections-title">
          Verified collections <span>PHP</span>
        </h2>
        <span className={styles.smallScope}>Selected period</span>
      </header>
      <div
        className={styles.collectionAmount}
        data-collection-value="verified"
        aria-label={formatted ?? undefined}
      >
        {parts ? (
          <>
            <span>{parts[0]}</span>
            <span className={styles.cents}>.{parts[1]}</span>
          </>
        ) : loading ? (
          <CeoPlaceholder width="9ch" />
        ) : (
          "—"
        )}
      </div>
      <p className={styles.collectionContext}>
        {data ? (
          <>
            <span className={styles.pendingDot} />
            {formatPeso(data.pendingAmount)} in pending claims
          </>
        ) : loading ? (
          "Loading collections…"
        ) : (
          "Collections unavailable. Use Refresh to retry."
        )}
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
            {loading && (
              <div className={styles.plotEmpty}>
                <CeoPlaceholder width="12ch" />
              </div>
            )}
          </div>
          <div
            className={styles.months}
            style={{
              gridTemplateColumns: `repeat(${Math.max(1, data?.months.length ?? months)}, minmax(44px, 1fr))`,
            }}
          >
            {data
              ? data.months.map((month, monthIndex) => {
                  return (
                    <button
                      key={month.month}
                      type="button"
                      data-chart-month
                      aria-pressed={selection === monthIndex}
                      onMouseEnter={() => {
                        return setHovered(monthIndex);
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
                })
              : Array.from({ length: months }, (_, n) => {
                  return (
                    <span key={n}>
                      <CeoPlaceholder width="3ch" />
                    </span>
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
            ? `${shortMonth(activeMonth.month)} ${activeMonth.month.slice(0, 4)} · ${formatPeso(activeMonth.verifiedAmount)}`
            : "Monthly figures"}
        </span>
      </div>
      {data && (
        <WorkspaceDetails className={styles.exactFigures}>
          <summary>Exact figures</summary>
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
      )}
    </section>
  );
}
