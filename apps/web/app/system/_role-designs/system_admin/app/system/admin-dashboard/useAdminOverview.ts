"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { listEmployees } from "@/lib/api";
import { retentionRequests } from "@/lib/retention";
import { ApiError } from "@/lib/ts-api";
import { useLiveRecords } from "@/lib/useLiveRecords";

async function loadAccounts() {
  const [directory, active, inactive] = await Promise.all([
    listEmployees({ page: "1" }),
    listEmployees({ page: "1", status: "active" }),
    listEmployees({ page: "1", status: "inactive" }),
  ]);

  return {
    total: directory.count,
    active: active.count,
    inactive: inactive.count,
    recent: directory.results.slice(0, 6),
  };
}

function loadRetention() {
  return retentionRequests();
}

/** Keep independent failures local and ignore responses from superseded reads. */
function useAdminResource<T>(load: () => Promise<T>, enabled: boolean) {
  const [data, setData] = useState<T | null>(null);

  const [error, setError] = useState("");

  const [loading, setLoading] = useState(enabled);

  const sequence = useRef(0);

  const reload = useCallback(async () => {
    if (!enabled) {
      return;
    }

    const request = ++sequence.current;

    setLoading(true);

    try {
      const result = await load();

      if (request === sequence.current) {
        setData(result);

        setError("");
      }
    } catch (reason) {
      if (request === sequence.current) {
        if (reason instanceof ApiError && [401, 403].includes(reason.status)) {
          setData(null);
        }

        setError(
          reason instanceof Error ? reason.message : "Could not load records.",
        );
      }
    } finally {
      if (request === sequence.current) {
        setLoading(false);
      }
    }
  }, [enabled, load]);

  useEffect(() => {
    setData(null);

    setError("");

    setLoading(enabled);

    void reload();

    return () => {
      sequence.current++;
    };
  }, [enabled, reload]);

  useLiveRecords(() => {
    void reload();
  }, enabled);

  return { data: enabled ? data : null, error, loading, reload };
}

export function useAdminOverview(retentionAccess: boolean) {
  const accounts = useAdminResource(loadAccounts, true);

  const retention = useAdminResource(loadRetention, retentionAccess);

  return { accounts, retention };
}
