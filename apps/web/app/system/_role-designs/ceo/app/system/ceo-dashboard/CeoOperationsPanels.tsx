import Link from "next/link";
import type { MonitorPage } from "@freshphones/contracts";
import {
  ArrowUpRight,
  CaretRight,
  Clock,
  Receipt,
  ArrowUUpLeft,
  ChatCircleDots,
} from "@phosphor-icons/react";
import { CeoPlaceholder } from "./CeoLoading";
import styles from "./ledgerline.module.css";

const queues = [
  { key: "missing_receipt", label: "Receipt needed", icon: Receipt },
  { key: "overdue", label: "Review overdue", icon: Clock },
  { key: "returned", label: "Returned for correction", icon: ArrowUUpLeft },
  { key: "follow_up", label: "Open follow-ups", icon: ChatCircleDots },
] as const;

export function CeoOperationsPulse({
  monitor,
  error,
}: {
  monitor: MonitorPage | null;
  error: string | null;
}) {
  const loading = !monitor && !error;

  return (
    <section
      className={`${styles.panel} ${styles.operations}`}
      aria-labelledby="operations-pulse-title"
    >
      <header className={styles.panelHead}>
        <h2 id="operations-pulse-title">Operations pulse</h2>
        <Link
          href="/system/operations-monitor"
          aria-label="Open operations monitor"
        >
          <ArrowUpRight aria-hidden="true" />
        </Link>
      </header>
      <p className={styles.operationTotal}>
        <strong data-operation-total>
          {monitor?.counts.all.toLocaleString("en-PH") ??
            (loading ? <CeoPlaceholder width="3ch" /> : "—")}
        </strong>
        <span>
          active items <small>Current company queue</small>
        </span>
      </p>
      <div className={styles.queueList}>
        {queues.map(({ key, label, icon: Icon }) => {
          return (
            <Link key={key} href={`/system/operations-monitor?kind=${key}`}>
              <span>
                <Icon aria-hidden="true" />
                {label}
              </span>
              <strong>
                {monitor?.counts[key].toLocaleString("en-PH") ??
                  (loading ? <CeoPlaceholder width="2ch" /> : "—")}
              </strong>
              <CaretRight aria-hidden="true" />
            </Link>
          );
        })}
      </div>
      <p className={styles.panelNote}>
        {error
          ? monitor
            ? "Last loaded operations. Refresh to retry."
            : "Operations unavailable. Refresh to retry."
          : "An item can appear in more than one queue."}
      </p>
    </section>
  );
}

const stageNames = {
  HANDLER: "Handler",
  RECORDS: "Records",
  MANAGER: "Batch manager",
  FINANCE: "Finance",
  COMPLETE: "Follow-up",
} as const;

export function CeoPriorityReview({
  monitor,
  error,
}: {
  monitor: MonitorPage | null;
  error: string | null;
}) {
  const loading = !monitor && !error;

  return (
    <section
      className={`${styles.panel} ${styles.priority}`}
      aria-labelledby="priority-review-title"
    >
      <header className={styles.panelHead}>
        <h2 id="priority-review-title">Priority review</h2>
        <span className={styles.smallScope}>Current queue</span>
      </header>
      <div className={styles.priorityList}>
        {monitor?.items.length ? (
          monitor.items.slice(0, 4).map((item) => {
            const age = Math.max(
              0,
              Math.floor(
                (Date.parse(monitor.asOf) - Date.parse(item.waitingSince)) /
                  3_600_000,
              ),
            );

            const reason = item.overdue
              ? "Review overdue"
              : item.missingReceipt
                ? "Receipt needed"
                : item.returned
                  ? "Returned"
                  : item.incomplete
                    ? "Incomplete details"
                    : "Awaiting review";

            const query = new URLSearchParams({
              source: item.source,
              itemId: item.id,
            });

            return (
              <Link
                key={`${item.source}:${item.id}`}
                href={`/system/operations-monitor?${query}`}
                className={styles.priorityItem}
              >
                <span
                  className={styles.priorityMark}
                  data-overdue={item.overdue}
                  aria-hidden="true"
                />
                <span>
                  <strong>{item.batchCode}</strong>
                  <small>
                    {reason} · {stageNames[item.stage]}
                  </small>
                  <small className={styles.responsible}>
                    {item.responsibleName || "Unassigned"}
                  </small>
                </span>
                <span className={styles.age}>
                  {age >= 24
                    ? `${Math.floor(age / 24)}d`
                    : age > 0
                      ? `${age}h`
                      : "Now"}
                </span>
              </Link>
            );
          })
        ) : loading ? (
          Array.from({ length: 4 }, (_, index) => {
            return (
              <div key={index} className={styles.priorityItem}>
                <span className={styles.priorityMark} />
                <span>
                  <CeoPlaceholder width="12ch" />
                  <small>
                    <CeoPlaceholder width="18ch" />
                  </small>
                </span>
              </div>
            );
          })
        ) : (
          <p className={styles.empty}>
            {monitor
              ? "No active items need review."
              : "Review queue unavailable."}
          </p>
        )}
      </div>
      <Link className={styles.panelLink} href="/system/operations-monitor">
        Open operations monitor <ArrowUpRight aria-hidden="true" />
      </Link>
    </section>
  );
}
