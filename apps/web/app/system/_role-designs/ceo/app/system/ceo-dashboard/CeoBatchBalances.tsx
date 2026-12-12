"use client";

import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react";
import type { ExecutiveChartData } from "@freshphones/contracts";
import { formatPeso } from "@/lib/currency";
import { CeoPlaceholder } from "./CeoLoading";
import styles from "./ledgerline.module.css";

export default function CeoBatchBalances({
  data,
  loading,
  activeBatches,
}: {
  data: ExecutiveChartData | null;
  loading: boolean;
  activeBatches?: number;
}) {
  return (
    <section className={styles.batches} aria-labelledby="batch-balances-title">
      <header className={styles.sectionHeading}>
        <h2 id="batch-balances-title">Batch balances</h2>
        <Link
          href="/system/reports?report=collections"
          aria-label="Open collection reports"
        >
          <ArrowUpRight aria-hidden="true" />
        </Link>
      </header>
      <p className={styles.batchScope}>
        Current outstanding ·{" "}
        {activeBatches === undefined
          ? "all payment dates"
          : `${activeBatches} active batches`}
      </p>
      <div className={styles.tableScroll}>
        <table className={styles.batchTable}>
          <caption className="sr-only">
            The largest current outstanding batch balances, not limited by the
            selected payment period.
          </caption>
          <thead>
            <tr>
              <th scope="col">Batch</th>
              <th scope="col">Outstanding</th>
            </tr>
          </thead>
          <tbody>
            {data?.batches.items.length ? (
              data.batches.items.map((batch, index) => {
                return (
                  <tr key={batch.code}>
                    <th scope="row">
                      <span className={styles.rank} aria-hidden="true">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {batch.code}
                    </th>
                    <td>{formatPeso(batch.remainingBalance)}</td>
                  </tr>
                );
              })
            ) : loading ? (
              Array.from({ length: 6 }, (_, index) => {
                return (
                  <tr key={index}>
                    <th>
                      <span className={styles.rank}>
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <CeoPlaceholder width="9ch" />
                    </th>
                    <td>
                      <CeoPlaceholder width="9ch" />
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={2} className={styles.empty}>
                  {data
                    ? "No outstanding balances to show."
                    : "Batch balances unavailable."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className={styles.tableNote}>
        {data
          ? `${data.batches.items.length} largest balances shown · ${data.batches.total} batches in the portfolio`
          : "Current company balances"}
      </p>
    </section>
  );
}
