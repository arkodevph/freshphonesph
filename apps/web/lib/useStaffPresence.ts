"use client";

import { useEffect } from "react";
import { tsRequest } from "./ts-api";

/** A visible staff workspace renews activity; hidden tabs never declare someone offline. */
export function useStaffPresence(enabled: boolean) {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    let pending = false;

    const heartbeat = async () => {
      if (pending || document.visibilityState !== "visible") {
        return;
      }

      pending = true;

      try {
        await tsRequest("/messaging/presence", { method: "POST" });
      } catch {
        // Activity reporting must not interrupt staff work.
      } finally {
        pending = false;
      }
    };

    void heartbeat();

    const timer = window.setInterval(heartbeat, 25000);

    document.addEventListener("visibilitychange", heartbeat);

    window.addEventListener("focus", heartbeat);

    return () => {
      window.clearInterval(timer);

      document.removeEventListener("visibilitychange", heartbeat);

      window.removeEventListener("focus", heartbeat);
    };
  }, [enabled]);
}
