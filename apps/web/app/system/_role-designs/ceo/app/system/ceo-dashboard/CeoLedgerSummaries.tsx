"use client";

import type {
  ExecutiveChartData,
  MonthlyCollectionPoint,
} from "@freshphones/contracts";
import { formatPeso } from "@/lib/currency";
import { shortMonth } from "@/lib/executive-overview";
import Select from "@/app/system/_role-designs/ceo/components/Select";
import { CeoPlaceholder } from "./CeoLoading";
import styles from "./ledgerline.module.css";

export function CeoPaymentSummary({
  data,
  loading,
}: {
  data: ExecutiveChartData | null;
  loading: boolean;
}) {
  const counts = data?.paymentCounts;

  const statuses = [
    { key: "verified", label: "Verified" },
    { key: "pending", label: "Pending" },
    { key: "clarification", label: "Clarification" },
    { key: "rejected", label: "Rejected" },
  ] as const;

  const total = counts
    ? statuses.reduce((sum, status) => {
        return sum + counts[status.key];
      }, 0)
    : 0;

  const circumference = 2 * Math.PI * 42;

  let offset = 0;

  return (
    <section
      className={`${styles.panel} ${styles.paymentSummary}`}
      aria-labelledby="payment-summary-title"
    >
      <header className={styles.panelHead}>
        <h2 id="payment-summary-title">Payment records</h2>
        <span className={styles.smallScope}>Period</span>
      </header>
      <div className={styles.paymentMix}>
        <div className={styles.statusRing}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="42" className={styles.ringTrack} />
            {total > 0 &&
              statuses.map((status) => {
                const length = (counts![status.key] / total) * circumference;

                const start = offset;

                offset += length;

                return (
                  <circle
                    key={status.key}
                    cx="50"
                    cy="50"
                    r="42"
                    data-status={status.key}
                    strokeDasharray={`${length} ${circumference - length}`}
                    strokeDashoffset={-start}
                  />
                );
              })}
          </svg>
          <div>
            <strong data-payment-total>
              {counts ? (
                total.toLocaleString("en-PH")
              ) : loading ? (
                <CeoPlaceholder width="3ch" />
              ) : (
                "—"
              )}
            </strong>
            <span>records</span>
          </div>
        </div>
        <dl className={styles.statusList}>
          {statuses.map((status) => {
            return (
              <div key={status.key}>
                <dt>
                  <i
                    data-status={status.key}
                    style={{
                      backgroundColor: `var(--ledger-${status.key === "verified" ? "ink" : status.key === "clarification" ? "accent" : status.key})`,
                    }}
                  />
                  {status.label}
                </dt>
                <dd>
                  {counts?.[status.key].toLocaleString("en-PH") ??
                    (loading ? <CeoPlaceholder width="2ch" /> : "—")}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
      <p className={styles.panelNote}>
        Record counts, not the share of money collected.
      </p>
    </section>
  );
}

export function CeoMonthSnapshot({
  data,
  month,
  loading,
  select,
}: {
  data: ExecutiveChartData | null;
  month: MonthlyCollectionPoint | null;
  loading: boolean;
  select: (value: string) => void;
}) {
  const current = !!month && month.month === data?.dateTo.slice(0, 7);

  return (
    <section
      className={`${styles.panel} ${styles.monthSnapshot}`}
      aria-labelledby="monthly-snapshot-title"
    >
      <header className={styles.panelHead}>
        <h2 id="monthly-snapshot-title">Monthly view</h2>
        <div className={styles.monthSelect}>
          <span id="ledger-month-label" className="sr-only">
            Inspect month
          </span>
          <Select
            animate
            fitViewport
            id="ledger-month"
            labelId="ledger-month-label"
            disabled={!data?.months.length}
            value={month?.month ?? ""}
            onValueChange={select}
            options={(data?.months ?? []).map((point) => {
              return {
                value: point.month,
                label: `${shortMonth(point.month)} ${point.month.slice(0, 4)}`,
              };
            })}
          />
        </div>
      </header>
      <p className={styles.monthAmount} data-month-verified>
        {month ? (
          formatPeso(month.verifiedAmount)
        ) : loading ? (
          <CeoPlaceholder width="9ch" />
        ) : (
          "—"
        )}
      </p>
      <p className={styles.monthScope}>
        {current ? "Verified · month to date" : "Verified in this month"}
      </p>
      <dl className={styles.monthFacts}>
        <div>
          <dt>Pending claims</dt>
          <dd>
            {month ? (
              formatPeso(month.pendingAmount)
            ) : loading ? (
              <CeoPlaceholder width="8ch" />
            ) : (
              "—"
            )}
          </dd>
        </div>
        <div>
          <dt>Verified payments</dt>
          <dd>
            {month?.verifiedPayments ??
              (loading ? <CeoPlaceholder width="2ch" /> : "—")}
          </dd>
        </div>
      </dl>
      <p className={styles.panelNote}>
        {current && data
          ? `Through ${Number(data.dateTo.slice(-2))} ${shortMonth(month!.month)} · Asia/Manila`
          : month
            ? "Full calendar month · Asia/Manila"
            : data
              ? "No monthly figures in this period."
              : "Monthly figures unavailable."}
      </p>
    </section>
  );
}
