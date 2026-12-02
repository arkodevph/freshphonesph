"use client";

import { useState } from "react";
import Link from "next/link";
import type { Me } from "@/lib/api";
import type {
  RecordsReviewKind,
  RecordsOverview,
} from "@freshphones/contracts";
import { can } from "@/lib/useMe";
import { SkeletonText } from "@/app/system/_role-designs/records/components/WorkspaceProgress";
import ReportTabs from "@/app/system/_role-designs/records/app/system/reports/ReportTabs";
import { useRecordsOverview } from "./useRecordsOverview";
import styles from "./records-dashboard.module.css";

const queues = [
  {
    value: "payments",
    label: "Payments",
    description: "Receipt attached · awaiting completeness review",
    href: "/system/payments?status=pending",
  },
  {
    value: "documents",
    label: "Documents",
    description: "Customer uploads awaiting review",
    href: "/system/customer-work#documents",
  },
  {
    value: "statements",
    label: "GCash",
    description: "Submitted statements awaiting Records review",
    href: "/system/gcash-history",
  },
] as const;

export default function RecordsDashboard({ me }: { me: Me }) {
  if (
    me.role !== "records" ||
    ![
      "PAYMENT_COMPLETENESS_REVIEW",
      "DOCUMENT_REVIEW",
      "GCASH_HISTORY_REVIEW",
    ].every((permission) => {
      return can(me, permission);
    })
  ) {
    return (
      <section>
        <h2>No access</h2>
        <p>Records review access is required.</p>
      </section>
    );
  }

  return <ReviewInbox key={me.id} identity={String(me.id)} />;
}

function ReviewInbox({ identity }: { identity: string }) {
  const work = useRecordsOverview(identity);

  const [selected, setSelected] = useState<RecordsReviewKind | "all">("all");

  const queue = queues.find((item) => {
    return item.value === selected;
  });

  const overview = work.data;

  const visibleQueues = queues.filter((item) => {
    return selected === "all" || item.value === selected;
  });

  const total = overview
    ? queues.reduce((count, item) => {
        return count + overview.queues[item.value].count;
      }, 0)
    : null;

  const data = overview
    ? {
        count: visibleQueues.reduce((count, item) => {
          return count + overview.queues[item.value].count;
        }, 0),
        items: visibleQueues
          .flatMap((queue) => {
            return overview.queues[queue.value].items.map((item) => {
              return {
                ...item,
                kind: queue.value,
                queue: queue.label,
              };
            });
          })
          .sort((a, b) => {
            return (
              new Date(a.submittedAt).getTime() -
              new Date(b.submittedAt).getTime()
            );
          }),
      }
    : undefined;

  return (
    <main className={styles.page} data-records-dashboard>
      <header className={styles.heading}>
        <h2>Review inbox</h2>
        <button
          type="button"
          className={styles.refresh}
          disabled={work.loading}
          onClick={() => {
            void work.reload();
          }}
        >
          {work.loading && work.data ? "Refreshing…" : "Refresh inbox"}
        </button>
      </header>
      <section
        className={styles.inbox}
        aria-label="Records review inbox"
        aria-busy={work.loading}
      >
        <div className={styles.filters}>
          <ReportTabs
            label="Records review queues"
            items={[
              { value: "all", label: `All · ${total ?? "—"}` },
              ...queues.map((item) => {
                return {
                  value: item.value,
                  label: `${item.label} · ${overview?.queues[item.value].count ?? "—"}`,
                };
              }),
            ]}
            value={selected}
            disabled={false}
            sliding
            onValueChange={(value) => {
              setSelected(value as RecordsReviewKind | "all");
            }}
          />
        </div>
        <div className={styles.queueHeading}>
          <p>
            {selected === "all"
              ? "Oldest previews · up to six submissions per queue"
              : queue!.description}
          </p>
          <span>Oldest first</span>
        </div>
        <div className={styles.columns} aria-hidden="true">
          <span>Record</span>
          <span>
            {selected === "all"
              ? "Evidence"
              : selected === "payments"
                ? "Receipt / batch"
                : selected === "statements"
                  ? "Statement"
                  : "Document"}
          </span>
          <span>Queue</span>
          <span>Submitted</span>
          <span />
        </div>
        {work.error ? (
          <div className={styles.empty} role="alert">
            <strong>Inbox unavailable</strong>
            <p>{work.error}</p>
            <button
              type="button"
              className={styles.refresh}
              disabled={work.loading}
              onClick={() => {
                void work.reload();
              }}
            >
              Try again
            </button>
          </div>
        ) : !data ? (
          <ol className={styles.list} aria-label="Loading Records reviews…">
            {Array.from({ length: 4 }, (_, index) => {
              return (
                <li key={index} aria-hidden="true">
                  <div className={styles.row}>
                    <ReviewRowContents />
                  </div>
                </li>
              );
            })}
          </ol>
        ) : data.items.length ? (
          <ol className={styles.list}>
            {data.items.map((item) => {
              return (
                <li key={`${item.kind}:${item.id}`}>
                  <Link href={item.href} className={styles.row}>
                    <ReviewRowContents item={item} />
                  </Link>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className={styles.empty}>
            <span className={styles.emptyMark} aria-hidden="true">
              ✓
            </span>
            <strong>
              {selected === "all"
                ? "No submissions awaiting review"
                : `No ${selected === "statements" ? "statements" : selected} waiting`}
            </strong>
            <p>New submissions will appear here.</p>
          </div>
        )}
        <footer className={styles.footer}>
          <span>
            {data ? (
              `Showing ${data.items.length} of ${data.count}`
            ) : work.loading ? (
              <SkeletonText>Showing 4 of 4</SkeletonText>
            ) : (
              "Review totals unavailable"
            )}
          </span>
          {queue && (
            <Link href={queue.href}>
              Open{" "}
              {selected === "statements"
                ? "GCash histories"
                : selected === "documents"
                  ? "document queue"
                  : "payments"}
            </Link>
          )}
        </footer>
        {(selected === "all" || selected === "payments") &&
          work.data &&
          work.data.missingReceipts > 0 && (
            <div className={styles.missing}>
              <span>
                {work.data.missingReceipts} pending{" "}
                {work.data.missingReceipts === 1
                  ? "payment needs"
                  : "payments need"}{" "}
                receipt proof before review.
              </span>
              <Link href="/system/payments?status=pending&proof=missing">
                Check missing receipts
              </Link>
            </div>
          )}
      </section>

      {!work.data && work.loading && (
        <p className={styles.updated}>
          <SkeletonText>Updated 00:00 PM GMT+8</SkeletonText>
        </p>
      )}
      {work.data && (
        <p className={styles.updated}>
          Updated{" "}
          {new Intl.DateTimeFormat("en-PH", {
            hour: "numeric",
            minute: "2-digit",
            timeZone: "Asia/Manila",
            timeZoneName: "short",
          }).format(new Date(work.data.asOf))}
        </p>
      )}
      <p className={styles.boundary}>
        Records checks completeness. Finance verifies funds.
      </p>
    </main>
  );
}

function ReviewRowContents({
  item,
}: {
  item?: RecordsOverview["queues"]["payments"]["items"][number] & {
    queue: string;
  };
}) {
  return (
    <>
      <strong className={styles.record}>
        {item ? item.title : <SkeletonText>Customer submission</SkeletonText>}
      </strong>
      <span className={styles.evidence}>
        {item ? (
          item.detail
        ) : (
          <SkeletonText>Receipt and batch details</SkeletonText>
        )}
      </span>
      <span className={styles.queueName}>
        {item ? item.queue : <SkeletonText>Payments</SkeletonText>}
      </span>
      <time dateTime={item?.submittedAt}>
        {item ? (
          new Intl.DateTimeFormat("en-PH", {
            month: "short",
            day: "numeric",
            timeZone: "Asia/Manila",
          }).format(new Date(item.submittedAt))
        ) : (
          <SkeletonText>Nov 26</SkeletonText>
        )}
      </time>
      <span className={styles.review}>
        {item ? "Review" : <SkeletonText>Review</SkeletonText>}
      </span>
    </>
  );
}
