"use client";

import {
  Money,
  Package,
  Reports,
  Clock,
} from "@/app/system/_role-designs/ceo/components/JiggIcons";
import { formatPeso } from "@/lib/currency";
import type { DashboardCards } from "@/lib/api";
import { CeoPlaceholder } from "@/app/system/_role-designs/ceo/app/system/ceo-dashboard/CeoLoading";
import styles from "@/app/system/_role-designs/ceo/app/system/ceo-portal.module.css";

export default function CeoBalanceCard({
  summary,
  loading,
}: {
  summary: DashboardCards | null;
  loading: boolean;
}) {
  const metrics = [
    {
      label: "Verified collections",
      icon: Money,
      value: summary ? formatPeso(summary.verified_total) : null,
      detail: "All payment dates",
    },
    {
      label: "Active batches",
      icon: Package,
      value: summary?.active_batches,
      detail: "Current portfolio",
    },
    {
      label: "Verified payments",
      icon: Reports,
      value: summary?.verified_payments,
      detail: "All payment dates",
    },
    {
      label: "Awaiting Finance",
      icon: Clock,
      value: summary?.pending_verification,
      detail: "All payment dates",
    },
  ];

  return (
    <section
      className={styles.metricStrip}
      aria-label="Company headline figures"
    >
      {metrics.map(({ label, value, detail, icon: Icon }) => {
        return (
          <div key={label} className={styles.metricCard}>
            <div className={styles.metricLabel}>
              <h2>{label}</h2>
              <Icon aria-hidden="true" />
            </div>
            <p className={styles.metricValue}>
              {value ?? (loading ? <CeoPlaceholder width="5ch" /> : "—")}
            </p>
            <p className={styles.scopeLabel}>{detail}</p>
          </div>
        );
      })}
    </section>
  );
}
