"use client";

import type { ChartMonths, ExecutiveChartData } from "@freshphones/contracts";
import Select from "@/app/system/_role-designs/ceo/components/Select";
import { reportingDate } from "@/lib/executive-overview";
import styles from "./ledgerline.module.css";
import { ArrowsClockwise } from "@phosphor-icons/react";
export default function CeoDashboardHeader({
  pending,
  error,
  hasData,
  refresh,
  data,
  months,
  selectMonths,
}: {
  name: string;
  pending: boolean;
  error: string | null;
  hasData: boolean;
  refresh: () => void;
  data: ExecutiveChartData | null;
  months: ChartMonths;
  selectMonths: (value: ChartMonths) => void;
}) {
  return (
    <>
      <header className={styles.toolbar}>
        <div className={styles.periodControl}>
          <span id="collection-period-label" className={styles.periodLabel}>
            Period
          </span>
          <Select
            animate
            fitViewport
            id="collection-period"
            labelId="collection-period-label"
            value={String(months)}
            onValueChange={(value) => {
              return selectMonths(Number(value) as ChartMonths);
            }}
            options={[3, 6, 12].map((value) => {
              return {
                value: String(value),
                label: `${value} months`,
              };
            })}
          />
          <span className={styles.dateRange}>
            {data
              ? `${reportingDate(data.dateFrom)} – ${reportingDate(data.dateTo)}`
              : `Last ${months} months`}
          </span>
        </div>
        <button
          type="button"
          className={styles.refreshButton}
          onClick={refresh}
          disabled={pending}
          aria-label={pending ? "Refreshing overview" : "Refresh overview"}
          aria-busy={pending}
        >
          <ArrowsClockwise
            aria-hidden="true"
            className={pending ? styles.spinning : undefined}
          />
          <span>{pending ? "Refreshing…" : "Refresh"}</span>
        </button>
      </header>
      {error && (
        <div className={styles.error} role="alert">
          <strong>
            {hasData
              ? "Some figures could not be refreshed."
              : "The overview could not be loaded."}
          </strong>
          <span>
            {error}{" "}
            {hasData
              ? "Previously loaded figures may still be shown."
              : "Amounts are unavailable, not zero."}
          </span>
          <button type="button" onClick={refresh} disabled={pending}>
            Try again
          </button>
        </div>
      )}
    </>
  );
}
