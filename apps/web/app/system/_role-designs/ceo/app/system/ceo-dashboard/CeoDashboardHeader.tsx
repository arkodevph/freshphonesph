"use client";

import Link from "next/link";
import styles from "@/app/system/_role-designs/ceo/app/system/ceo-portal.module.css";
import { ArrowsClockwise } from "@phosphor-icons/react";
import { CloudMark } from "../CloudMark";
export default function CeoDashboardHeader({
  pending,
  error,
  hasData,
  refresh,
}: {
  name: string;
  pending: boolean;
  error: string | null;
  hasData: boolean;
  refresh: () => void;
}) {
  return (
    <>
      <header className={styles.intro}>
        <div>
          <h2 className={styles.overviewTitle}>Business overview</h2>
        </div>
        <div className={styles.introActions}>
          <Link href="/system/assistant" className={styles.askAiButton}>
            <span className={styles.askCloudMark}>
              <CloudMark />
            </span>
            Ask Cloud
          </Link>
          <button
            type="button"
            className={`${styles.iconButton} ${styles.refreshButton}`}
            onClick={refresh}
            disabled={pending}
            aria-label={pending ? "Refreshing overview" : "Refresh overview"}
            aria-busy={pending}
          >
            <ArrowsClockwise
              aria-hidden="true"
              className={pending ? styles.spinning : undefined}
            />
            <span>{pending ? "Refreshing…" : "Refresh"}</span>
          </button>
        </div>
      </header>
      {error && (
        <div className={styles.error} role="alert">
          <strong>
            {hasData
              ? "Some figures could not be refreshed."
              : "The overview could not be loaded."}
          </strong>
          <span>
            {error}{" "}
            {hasData
              ? "Previously loaded figures may still be shown."
              : "Amounts are unavailable, not zero."}
          </span>
          <button type="button" onClick={refresh} disabled={pending}>
            Try again
          </button>
        </div>
      )}
    </>
  );
}
