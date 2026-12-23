"use client";

import Link from "next/link";
import styles from "./ledgerline.module.css";
import { ArrowUpRight } from "@phosphor-icons/react";
import { CloudMark } from "@/app/system/_role-designs/ceo/app/system/CloudMark";
import type { ExecutiveChartData } from "@freshphones/contracts";
import { useCloudTakeaway } from "@/app/system/ceo-dashboard/useCloudTakeaway";
import { reportingDate } from "@/lib/executive-overview";

export default function CeoAssistantEntry({
  data,
  error,
}: {
  data: ExecutiveChartData | null;
  error: string | null;
}) {
  const takeaway = useCloudTakeaway(data);

  return (
    <section className={styles.cloudNote} aria-labelledby="fresh-ai-title">
      <header className={styles.cloudHeading}>
        <span className={styles.cloudMark}>
          <CloudMark active={takeaway.thinking} />
        </span>
        <div>
          <h2 id="fresh-ai-title">Cloud</h2>
          <small>
            {error
              ? data
                ? "Last loaded reports"
                : "Reports unavailable"
              : !data
                ? "Loading reports…"
                : takeaway.thinking
                  ? "Thinking…"
                  : takeaway.generated
                    ? "AI takeaway"
                    : "Report tip"}
          </small>
        </div>
      </header>
      <div className={styles.cloudText}>
        <p aria-live="polite" aria-atomic="true">
          {takeaway.text ??
            (error
              ? "I can’t see your report figures right now. Try refreshing the overview."
              : "I’m waiting for your report figures. I’ll share a quick takeaway here.")}
        </p>
        {data && (
          <span className="sr-only">
            {reportingDate(data.dateFrom)} – {reportingDate(data.dateTo)}
          </span>
        )}
      </div>
      <Link href="/system/assistant" className={styles.cloudLink}>
        Open Cloud
        <ArrowUpRight aria-hidden="true" />
      </Link>
    </section>
  );
}
