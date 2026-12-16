"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MonitorPage } from "@freshphones/contracts";
import { getOperationsMonitor } from "@/lib/operations-monitor";

export function useCeoOperations() {
  const [monitor, setMonitor] = useState<MonitorPage | null>(null);

  const [error, setError] = useState<string | null>(null);

  const [pending, setPending] = useState(true);

  const sequence = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++sequence.current;

    setPending(true);

    try {
      const result = await getOperationsMonitor(
        new URLSearchParams({ view: "ACTIVE", kind: "all", page: "1" }),
      );

      if (request === sequence.current) {
        setMonitor(result);

        setError(null);
      }
    } catch (reason) {
      if (request === sequence.current) {
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not load operations.",
        );
      }
    } finally {
      if (request === sequence.current) {
        setPending(false);
      }
    }
  }, []);

  useEffect(() => {
    void refresh();

    const timer = window.setInterval(refresh, 30_000);

    window.addEventListener("focus", refresh);

    return () => {
      sequence.current++;

      window.clearInterval(timer);

      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  return {
    monitor,
    monitorError: error,
    monitorPending: pending,
    refreshMonitor: refresh,
  };
}
