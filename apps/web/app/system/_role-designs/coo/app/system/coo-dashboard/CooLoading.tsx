import styles from "@/app/system/_role-designs/coo/app/system/coo-dashboard/coo-dashboard.module.css";

export function PendingValue({ width = "2ch" }: { width?: string }) {
  return (
    <span
      className={styles.skeletonValue}
      style={{ width }}
      aria-hidden="true"
    />
  );
}

/** The pending chart uses the same geometry as the loaded chart. */
export { CollectionTrendPending as CollectionsPending } from "@/app/system/_role-designs/coo/components/charts/CollectionTrend";
