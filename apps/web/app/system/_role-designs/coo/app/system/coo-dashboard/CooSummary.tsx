import type { DashboardCards } from "@/lib/api";
import { formatPeso } from "@/lib/currency";
import { PendingValue } from "./CooLoading";
import styles from "./coo-dashboard.module.css";

type Props = {
  summary: DashboardCards | null;
  error: string | null;
  pending: boolean;
  refresh: () => void;
};

function PaymentDots({
  verified,
  waiting,
}: {
  verified: number;
  waiting: number;
}) {
  const total = verified + waiting;
  if (!total)
    return <p className={styles.noPayments}>No verified or pending payments</p>;
  // Keep the grid bounded even when the company has thousands of payments.
  const count = Math.min(320, total);
  const split = Math.round((verified / total) * count);
  return (
    <div className={styles.dotGrid} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i key={i} className={i < split ? styles.paid : styles.waiting} />
      ))}
    </div>
  );
}

export default function CooSummary({
  summary,
  error,
  pending,
  refresh,
}: Props) {
  const data = error ? null : summary;
  const placeholder = error ? "—" : <PendingValue />;
  return (
    <section
      className={`${styles.panel} ${styles.summaryPanel}`}
      aria-label="Operations overview"
      aria-busy={pending}
    >
      <header className={styles.panelHeader}>
        <h3>Payment activity</h3>
        <span className={styles.sample}>All payment dates</span>
      </header>
      <dl className={styles.totals}>
        <div>
          <dt>Verified collections</dt>
          <dd>{data ? formatPeso(data.verified_total) : placeholder}</dd>
        </div>
        <div>
          <dt>Active batches</dt>
          <dd>{data ? data.active_batches : placeholder}</dd>
        </div>
      </dl>
      <div className={styles.breakdown}>
        <dl className={styles.counts}>
          <div>
            <dt>
              <i className={styles.paid} />
              Verified payments
            </dt>
            <dd>{data ? data.verified_payments : placeholder}</dd>
          </div>
          <div>
            <dt>
              <i className={styles.waiting} />
              Awaiting review
            </dt>
            <dd>{data ? data.pending_verification : placeholder}</dd>
          </div>
        </dl>
        {data ? (
          <PaymentDots
            verified={data.verified_payments}
            waiting={data.pending_verification}
          />
        ) : error ? (
          <div className={styles.error} role="alert">
            <p>{error}</p>
            <button type="button" onClick={refresh}>
              Try again
            </button>
          </div>
        ) : (
          <PendingValue width="100%" />
        )}
      </div>
    </section>
  );
}
