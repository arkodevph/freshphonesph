"use client";

import { useLayoutEffect, useRef } from "react";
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

function RollingNumber({
  value,
  currency = false,
}: {
  value: string | number;
  currency?: boolean;
}) {
  const root = useRef<HTMLSpanElement>(null);
  const formatted = currency ? formatPeso(value) : String(value);
  const previous = useRef({
    value: 0,
    formatted: currency ? formatPeso(0) : "0",
  });

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = { value: Number(value), formatted };
    if (
      !root.current ||
      from.formatted === formatted ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const direction = Number(value) > from.value ? 1 : -1;
    const animations: Animation[] = [];

    // Roll the lower places through zero when a higher digit changes,
    // even if the final digit is identical (for example, 100 → 0).
    const digits = root.current.querySelectorAll<HTMLElement>("[data-place]");
    for (const digit of digits) {
      const place = Number(digit.dataset.place);
      const old = Number(from.formatted.at(-place)) || 0;
      const next = Number(digit.textContent);
      const integer = !currency || place > 3;
      const higherChanged =
        from.formatted.slice(0, -place) !== formatted.slice(0, -place);
      if (old === next && !(integer && higherChanged)) continue;

      const steps = ((next - old) * direction + 10) % 10 || 10;
      const trail = Array.from(
        { length: steps },
        (_, index) => (old + direction * index + 10) % 10,
      );
      digit.dataset.trail = (direction > 0 ? trail : trail.reverse()).join("\n");
      digit.dataset.direction = direction > 0 ? "up" : "down";
      animations.push(
        digit.animate(
          [
            { transform: `translateY(${direction * steps * 100}%)` },
            { transform: "translateY(0)" },
          ],
          {
            duration: 620 + steps * 22,
            easing: "cubic-bezier(.28,.05,.18,1)",
          },
        ),
      );
    }

    return () => animations.forEach((animation) => animation.cancel());
  }, [value, formatted]);

  return (
    <>
      <span className="sr-only">{formatted}</span>
      <span ref={root} className={styles.rollingNumber} aria-hidden="true">
        {formatted.split("").map((character, index) => {
          const place = formatted.length - index;
          return /\d/.test(character) ? (
            <span key={place} data-place={place}>
              {character}
            </span>
          ) : character;
        })}
      </span>
    </>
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
          <RollingNumber value={month.verifiedAmount} currency />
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
              <RollingNumber value={month.pendingAmount} currency />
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
            {month ? (
              <RollingNumber value={month.verifiedPayments} />
            ) : loading ? (
              <CeoPlaceholder width="2ch" />
            ) : (
              "—"
            )}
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
