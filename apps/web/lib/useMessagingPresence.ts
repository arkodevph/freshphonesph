"use client";

import { useEffect, useState } from "react";
import { tsRequest } from "./ts-api";
import { presenceLabel, type MessagingPresence } from "./messaging-presence";

export function useMessagingPresence(id: string | null, enabled: boolean) {
  const [result, setResult] = useState<{
    id: string;
    presence: MessagingPresence;
  } | null>(null);

  useEffect(() => {
    if (!id || !enabled) {
      return;
    }

    let cancelled = false;

    let pending = false;

    const refresh = async () => {
      if (pending || document.visibilityState !== "visible") {
        return;
      }

      pending = true;

      try {
        const presence = await tsRequest<MessagingPresence>(
          `/messaging/conversations/${id}/presence`,
        );

        if (!cancelled) {
          setResult({ id, presence });
        }
      } catch {
        if (!cancelled) {
          setResult(null);
        }
      } finally {
        pending = false;
      }
    };

    void refresh();

    const timer = window.setInterval(refresh, 15000);

    document.addEventListener("visibilitychange", refresh);

    return () => {
      cancelled = true;

      window.clearInterval(timer);

      document.removeEventListener("visibilitychange", refresh);
    };
  }, [id, enabled]);

  return enabled && result?.id === id ? presenceLabel(result.presence) : "";
}
