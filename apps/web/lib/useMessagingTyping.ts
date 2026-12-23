"use client";

import { useEffect, useRef, useState } from "react";
import { messagingApi } from "./messaging-api";

/** Only current input activity is advertised; restored drafts never imply typing. */
export function useMessagingTyping(id: string | null, enabled: boolean) {
  const activity = useRef(0);

  const update = useRef<(() => void) | null>(null);

  const [peer, setPeer] = useState<{ id: string; typing: boolean } | null>(
    null,
  );

  useEffect(() => {
    activity.current = 0;

    if (!id || !enabled) {
      return;
    }

    let cancelled = false;

    let pending: Promise<unknown> | null = null;

    let lastSent = 0;

    let advertised = false;

    const tick = () => {
      if (cancelled || pending || document.visibilityState !== "visible") {
        return;
      }

      const active = Date.now() - activity.current < 3000;

      const write =
        active !== advertised || (active && Date.now() - lastSent >= 2000);

      lastSent = write ? Date.now() : lastSent;

      advertised = active;

      pending = messagingApi
        .typing(id, write ? active : undefined)
        .then((result) => {
          if (!cancelled) {
            setPeer({ id, typing: result.typing });
          }
        })
        .catch(() => {
          if (!cancelled) {
            setPeer({ id, typing: false });
          }
        })
        .finally(() => {
          pending = null;
        });
    };

    update.current = tick;

    tick();

    const timer = setInterval(tick, 1500);

    const hide = () => {
      if (document.visibilityState !== "visible") {
        activity.current = 0;

        setPeer(null);

        void Promise.resolve(pending)
          .then(() => {
            return messagingApi.typing(id, false);
          })
          .catch(() => {});
      } else {
        tick();
      }
    };

    document.addEventListener("visibilitychange", hide);

    return () => {
      cancelled = true;

      update.current = null;

      clearInterval(timer);

      document.removeEventListener("visibilitychange", hide);

      void Promise.resolve(pending)
        .then(() => {
          return messagingApi.typing(id, false);
        })
        .catch(() => {});
    };
  }, [id, enabled]);

  function activityChanged(active: boolean) {
    activity.current = active ? Date.now() : 0;

    update.current?.();
  }

  return { typing: enabled && peer?.id === id && peer.typing, activityChanged };
}
