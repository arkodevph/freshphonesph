"use client";

import { useState } from "react";
import type {
  ChartMonths,
  ExecutiveChartData,
  MonitorPage,
} from "@freshphones/contracts";
import type { DashboardCards } from "@/lib/api";
import CeoDotCollections from "./CeoDotCollections";
import { CeoOperationsPulse, CeoPriorityReview } from "./CeoOperationsPanels";
import { CeoPaymentSummary, CeoMonthSnapshot } from "./CeoLedgerSummaries";
import CeoBatchBalances from "./CeoBatchBalances";
import CeoAssistantEntry from "./CeoAssistantEntry";
import styles from "./ledgerline.module.css";

export default function CeoLedgerline({
  data,
  error,
  months,
  summary,
  monitor,
  monitorError,
}: {
  data: ExecutiveChartData | null;
  error: string | null;
  months: ChartMonths;
  summary: DashboardCards | null;
  monitor: MonitorPage | null;
  monitorError: string | null;
}) {
  const [selected, setSelected] = useState<string | null>(null);

  const month =
    data?.months.find((point) => {
      return point.month === selected;
    }) ??
    data?.months.at(-1) ??
    null;

  const loading = !data && !error;

  return (
    <div className={styles.workspaceGrid}>
      <CeoDotCollections
        data={data}
        months={months}
        error={error}
        selected={month?.month ?? null}
        select={setSelected}
      />
      <CeoOperationsPulse monitor={monitor} error={monitorError} />
      <CeoPaymentSummary data={data} loading={loading} />
      <CeoMonthSnapshot
        data={data}
        month={month}
        loading={loading}
        select={setSelected}
      />
      <CeoAssistantEntry data={data} error={error} />
      <CeoBatchBalances
        data={data}
        loading={loading}
        activeBatches={summary?.active_batches}
      />
      <CeoPriorityReview monitor={monitor} error={monitorError} />
    </div>
  );
}
