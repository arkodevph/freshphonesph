"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RecordsOverview } from "@freshphones/contracts";
import { tsRequest } from "@/lib/ts-api";
import { useLiveRecords } from "@/lib/useLiveRecords";

export function useRecordsOverview(identity: string) {
  const [data, setData] = useState<RecordsOverview | null>(null);

  const [error, setError] = useState("");

  const [loading, setLoading] = useState(true);

  const sequence = useRef(0);

  const reload = useCallback(async () => {
    const request = ++sequence.current;

    setLoading(true);

    try {
      const result = await tsRequest<RecordsOverview>("/records/overview");

      if (request === sequence.current) {
        setData(result);

        setError("");
      }
    } catch (reason) {
      if (request === sequence.current) {
        setData(null);

        setError(
          reason instanceof Error
            ? reason.message
            : "Could not load Records reviews.",
        );
      }
    } finally {
      if (request === sequence.current) {
        setLoading(false);
      }
    }
  }, [identity]);

  useEffect(() => {
    setData(null);

    void reload();

    return () => {
      sequence.current++;
    };
  }, [reload]);

  useLiveRecords(() => {
    void reload();
  }, true);

  return { data, error, loading, reload };
}
