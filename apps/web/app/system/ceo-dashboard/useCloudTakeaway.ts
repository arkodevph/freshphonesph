"use client";

import { useEffect, useState } from "react";
import type { ExecutiveChartData } from "@freshphones/contracts";
import { cloudReportTip, requestCloudTakeaway } from "@/lib/cloud-takeaway";

export function useCloudTakeaway(data: ExecutiveChartData | null) {
  const snapshot = data
    ? JSON.stringify({
        dateFrom: data.dateFrom,
        dateTo: data.dateTo,
        verifiedAmount: data.verifiedAmount,
        pendingAmount: data.pendingAmount,
        paymentCounts: data.paymentCounts,
      })
    : null;

  const [answer, setAnswer] = useState<{
    snapshot: string;
    text: string | null;
  } | null>(null);

  useEffect(() => {
    if (!snapshot) {
      return;
    }

    const controller = new AbortController();

    const key = snapshot;

    let live = true;

    const timeout = window.setTimeout(() => {
      controller.abort();
    }, 25_000);

    async function generate() {
      let text: string | null = null;

      try {
        const reply = await requestCloudTakeaway(key, controller.signal);

        const paragraph = reply.paragraphs?.[0]?.trim();

        if (
          reply.kind === "knowledge" &&
          reply.policy?.providerConnected &&
          !reply.actions?.length &&
          paragraph &&
          paragraph.length <= 600
        ) {
          text = paragraph;
        }
      } catch {
        // A report-based tip stays available if Cloud cannot generate a reply.
      } finally {
        window.clearTimeout(timeout);
      }

      if (live) {
        setAnswer({ snapshot: key, text });
      }
    }

    void generate();

    return () => {
      live = false;

      controller.abort();

      window.clearTimeout(timeout);
    };
  }, [snapshot]);

  const current = answer?.snapshot === snapshot ? answer : null;

  return {
    text: current?.text ?? (data ? cloudReportTip(data) : null),
    generated: Boolean(current?.text),
    thinking: Boolean(snapshot && !current),
  };
}
