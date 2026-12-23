"use client";

import type { useCeoOverview } from "@/app/system/ceo-dashboard/useCeoOverview";
import CeoDashboardHeader from "@/app/system/_role-designs/ceo/app/system/ceo-dashboard/CeoDashboardHeader";
import CeoDashboardFooter from "@/app/system/_role-designs/ceo/app/system/ceo-dashboard/CeoDashboardFooter";
import CeoLedgerline from "./CeoLedgerline";
import legacy from "@/app/system/_role-designs/ceo/app/system/ceo-portal.module.css";
import styles from "./ledgerline.module.css";

export default function CeoDashboardLayout({
  name,
  overview,
}: {
  name: string;
  overview: ReturnType<typeof useCeoOverview>;
}) {
  const {
    data,
    summary,
    error,
    summaryError,
    pending,
    months,
    selectMonths,
    refreshAll,
    monitor,
    monitorError,
  } = overview;

  return (
    <div
      className={`${legacy.dashboard} ${styles.dashboard}`}
      data-ceo-overview
      aria-busy={pending}
    >
      {pending && (
        <span className="sr-only" role="status">
          {data || summary
            ? "Refreshing overview. Previously loaded figures remain visible."
            : "Loading CEO overview"}
        </span>
      )}
      <CeoDashboardHeader
        name={name}
        pending={pending}
        error={error || summaryError || monitorError}
        hasData={Boolean(data || summary || monitor)}
        refresh={refreshAll}
        data={data}
        months={months}
        selectMonths={selectMonths}
      />
      <CeoLedgerline
        key={`${months}:${data?.dateFrom ?? "loading"}:${data?.dateTo ?? "loading"}`}
        data={data}
        error={error}
        months={months}
        summary={summary}
        monitor={monitor}
        monitorError={monitorError}
      />
      <CeoDashboardFooter />
    </div>
  );
}
