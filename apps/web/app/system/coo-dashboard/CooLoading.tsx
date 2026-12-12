import styles from "./coo-dashboard.module.css";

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
export { CollectionTrendPending as CollectionsPending } from "@/components/charts/CollectionTrend";
