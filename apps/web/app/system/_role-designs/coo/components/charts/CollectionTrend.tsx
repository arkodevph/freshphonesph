"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ExecutiveChartData } from "@freshphones/contracts";
import WorkspaceDetails from "@/app/system/_role-designs/coo/components/WorkspaceDetails";
import { collectionTrend } from "@/lib/collection-trend";
import { shortMonth } from "@/lib/executive-overview";
import { formatPeso } from "@/lib/currency";
import { createStyleSpring } from "@/lib/style-spring";
import styles from "./collection-trend.module.css";

const compact = new Intl.NumberFormat("en-PH", {
  notation: "compact",
  maximumSignificantDigits: 3,
});

export default function CollectionTrend({
  data,
}: {
  data: ExecutiveChartData;
}) {
  const id = useId().replaceAll(":", "");

  const plot = useRef<HTMLDivElement>(null);

  const targets = useRef<(HTMLButtonElement | null)[]>([]);

  const motion = useRef<ReturnType<typeof createStyleSpring> | null>(null);

  const [width, setWidth] = useState(500);

  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  const chart = collectionTrend(data, width);

  const latest = data.months.findLastIndex((month) => {
    return (
      Number(month.verifiedAmount) !== 0 || Number(month.pendingAmount) !== 0
    );
  });

  const selection = data.months.findIndex(
    (month) => month.month === selectedMonth,
  );

  const selected =
    selection >= 0
      ? selection
      : latest >= 0
        ? latest
        : Math.max(0, data.months.length - 1);

  const month = data.months[selected];

  const point = chart.points[selected];

  useLayoutEffect(() => {
    const element = plot.current;

    if (!element) {
      return;
    }

    const observer = new ResizeObserver(() => {
      setWidth(Math.max(1, element.getBoundingClientRect().width));
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const x = point?.x ?? 0;

  const verifiedY = point?.verified ?? 208;

  const pendingY = point?.pending ?? 208;

  useEffect(() => {
    if (!plot.current) {
      return;
    }

    const controller = createStyleSpring(plot.current, {
      "--inspect-x": x,
      "--verified-y": verifiedY,
      "--pending-y": pendingY,
    });

    motion.current = controller;

    return () => {
      controller.dispose();

      motion.current = null;
    };
    // Create one controller; the effect below retargets its live spring channels.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    motion.current?.to({
      "--inspect-x": x,
      "--verified-y": verifiedY,
      "--pending-y": pendingY,
    });
  }, [x, verifiedY, pendingY]);

  function inspect(index: number, focus = false) {
    setSelectedMonth(data.months[index].month);

    if (focus) {
      targets.current[index]?.focus();
    }
  }

  return (
    <div className={styles.trend} data-collection-line-chart>
      <div className={styles.readout} aria-live="polite" aria-atomic="true">
        <span className={styles.selectedMonth}>
          {month
            ? `${shortMonth(month.month)} ${month.month.slice(0, 4)}`
            : "No monthly data"}
        </span>
        <dl className={styles.series}>
          <div className={styles.verified}>
            <dt>
              <i />
              Verified collections
            </dt>
            <dd>{formatPeso(month?.verifiedAmount ?? "0")}</dd>
          </div>
          <div className={styles.pending}>
            <dt>
              <i />
              Pending claims
            </dt>
            <dd>{formatPeso(month?.pendingAmount ?? "0")}</dd>
          </div>
        </dl>
      </div>
      <div className={styles.plot} ref={plot}>
        <div className={styles.axis} aria-hidden="true">
          {chart.ticks.map(({ amount, y }) => (
            <span key={amount} style={{ top: `${(y / 232) * 100}%` }}>
              {compact.format(amount)}
            </span>
          ))}
        </div>
        <svg
          viewBox={`0 0 ${width} 232`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${id}-area`} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor="var(--trend-verified)"
                stopOpacity="0.13"
              />
              <stop
                offset="100%"
                stopColor="var(--trend-verified)"
                stopOpacity="0"
              />
            </linearGradient>
          </defs>
          {chart.ticks.map(({ amount, y }) => (
            <line
              key={amount}
              x1="0"
              x2={width}
              y1={y}
              y2={y}
              className={styles.grid}
            />
          ))}
          {!chart.empty && point && (
            <>
              <path
                d={`${chart.verified} L ${chart.points.at(-1)!.x} ${chart.zero} L ${chart.points[0].x} ${chart.zero} Z`}
                fill={`url(#${id}-area)`}
              />
              <path
                data-trend-series="verified"
                d={chart.verified}
                className={`${styles.line} ${styles.verifiedLine}`}
              />
              <path
                data-trend-series="pending"
                d={chart.pending}
                className={`${styles.line} ${styles.pendingLine}`}
              />
              <g className={styles.cursor}>
                <line y1="16" y2="212" className={styles.guide} />
              </g>
              <g className={styles.verifiedMarker}>
                <circle r="9" className={styles.halo} />
                <circle r="4" className={styles.dot} />
              </g>
              <g className={styles.pendingMarker}>
                <circle r="4" className={styles.dot} />
              </g>
            </>
          )}
        </svg>
        {!chart.empty && (
          <div
            className={styles.targets}
            role="group"
            aria-label="Monthly collections. Use arrow keys to inspect each month."
            style={{
              gridTemplateColumns: `repeat(${data.months.length}, minmax(0, 1fr))`,
            }}
          >
            {data.months.map((item, index) => (
              <button
                type="button"
                key={item.month}
                ref={(element) => {
                  targets.current[index] = element;
                }}
                data-chart-month
                aria-label={`${shortMonth(item.month)} ${item.month.slice(0, 4)}: verified ${formatPeso(item.verifiedAmount)}, pending ${formatPeso(item.pendingAmount)}`}
                aria-pressed={selected === index}
                tabIndex={selected === index ? 0 : -1}
                onPointerEnter={() => inspect(index)}
                onFocus={() => inspect(index)}
                onClick={() => inspect(index)}
                onKeyDown={(event) => {
                  const next =
                    event.key === "ArrowRight"
                      ? Math.min(index + 1, data.months.length - 1)
                      : event.key === "ArrowLeft"
                        ? Math.max(index - 1, 0)
                        : event.key === "Home"
                          ? 0
                          : event.key === "End"
                            ? data.months.length - 1
                            : null;

                  if (next !== null) {
                    event.preventDefault();

                    inspect(next, true);
                  }
                }}
              />
            ))}
          </div>
        )}
        {chart.empty && (
          <p className={styles.empty}>
            No collections recorded in this period.
          </p>
        )}
      </div>
      <div
        className={styles.months}
        style={{
          gridTemplateColumns: `repeat(${data.months.length || 1}, minmax(0, 1fr))`,
        }}
        aria-hidden="true"
      >
        {data.months.map((item, index) => (
          <span key={item.month} data-selected={selected === index}>
            {shortMonth(item.month)}
          </span>
        ))}
      </div>
      <WorkspaceDetails className={styles.details}>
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
              {data.months.map((item) => (
                <tr key={item.month}>
                  <th scope="row">
                    {shortMonth(item.month)} {item.month.slice(0, 4)}
                  </th>
                  <td>{formatPeso(item.verifiedAmount)}</td>
                  <td>{formatPeso(item.pendingAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </WorkspaceDetails>
    </div>
  );
}

export function CollectionTrendPending({ months }: { months: number }) {
  return (
    <div className={styles.trend} aria-busy="true">
      <span className="sr-only" role="status">
        Loading collections
      </span>
      <div aria-hidden="true">
        <div className={styles.readout}>
          <span className={`${styles.selectedMonth} ${styles.placeholder}`} />
          <dl className={styles.series}>
            <div className={styles.verified}>
              <dt>
                <i />
                Verified collections
              </dt>
              <dd className={styles.placeholder} />
            </div>
            <div className={styles.pending}>
              <dt>
                <i />
                Pending claims
              </dt>
              <dd className={styles.placeholder} />
            </div>
          </dl>
        </div>
        <div className={styles.plot}>
          <svg viewBox="0 0 500 232" preserveAspectRatio="none">
            {[24, 70, 116, 162, 208].map((y) => (
              <line
                key={y}
                x1="0"
                x2="500"
                y1={y}
                y2={y}
                className={styles.grid}
              />
            ))}
          </svg>
        </div>
        <div
          className={styles.months}
          style={{ gridTemplateColumns: `repeat(${months}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: months }, (_, index) => (
            <span key={index}>···</span>
          ))}
        </div>
        <div className={styles.details}>
          <span className={styles.pendingDetails}>
            View exact monthly figures
          </span>
        </div>
      </div>
    </div>
  );
}
