"use client";

import styles from "./ledgerline.module.css";
export default function CeoDashboardFooter() {
  return (
    <footer className={styles.pageFoot}>
      <span>
        Verified amounts include Finance credit adjustments. Pending claims are
        not collections.
      </span>
      <span>Asia/Manila · refreshes every 30 seconds</span>
    </footer>
  );
}
