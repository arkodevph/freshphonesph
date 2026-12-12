"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { TaskPresenceSnapshot } from "@freshphones/contracts";
import { readTaskPresence, updateTaskPresence } from "./task-presence";

/** Presence describes this open drawer; unsaved content never leaves the editor. */
export function useTaskPresence(
  id: string,
  host: RefObject<HTMLElement | null>,
  editable: boolean,
) {
  const [result, setResult] = useState<{
    id: string;
    value: TaskPresenceSnapshot;
  } | null>(null);

  const generation = useRef(0);

  useEffect(() => {
    const drawer = host.current?.closest("dialog");

    if (!drawer) {
      return;
    }

    const token = ++generation.current;

    const sessionId = crypto.randomUUID();

    let stopped = false;

    let pending: Promise<unknown> | null = null;

    let lastRead = 0;

    let lastWrite = 0;

    let lastInput = 0;

    let advertised = "";

    setResult(null);

    const leave = () => {
      lastInput = 0;

      advertised = "";

      lastWrite = 0;

      // Queue departure behind any heartbeat so a late request cannot resurrect a tab.
      const departure = Promise.resolve(pending)
        .then(() => {
          return updateTaskPresence(id, { sessionId, state: "left" });
        })
        .catch(() => {})
        .finally(() => {
          if (pending === departure) {
            pending = null;
          }
        });

      pending = departure;
    };

    const tick = () => {
      if (stopped || pending) {
        return;
      }

      if (!drawer.open || document.visibilityState !== "visible") {
        return;
      }

      const now = Date.now();

      const state = editable && now - lastInput < 4000 ? "editing" : "viewing";

      const write =
        now - lastWrite >= 10000 ||
        (state !== advertised && now - lastWrite >= 2000) ||
        (state === "editing" && now - lastWrite >= 3000);

      if (!write && now - lastRead < 3000) {
        return;
      }

      lastRead = now;

      if (write) {
        lastWrite = now;

        advertised = state;
      }

      const request = (
        write
          ? updateTaskPresence(id, { sessionId, state })
          : readTaskPresence(id)
      )
        .then((value) => {
          if (
            !stopped &&
            generation.current === token &&
            drawer.open &&
            document.visibilityState === "visible"
          ) {
            setResult({ id, value });
          }
        })
        .catch(() => {
          lastRead = Date.now() + 7000;

          if (!stopped && generation.current === token) {
            setResult({ id, value: { available: false, participants: [] } });
          }
        })
        .finally(() => {
          if (pending === request) {
            pending = null;
          }
        });

      pending = request;
    };

    const input = (event: Event) => {
      if (
        editable &&
        event.target instanceof Element &&
        event.target.matches("input:not([type=file]), textarea, select") &&
        !event.target.matches(":disabled")
      ) {
        lastInput = Date.now();

        tick();
      }
    };

    const submitted = () => {
      lastInput = 0;

      tick();
    };

    const visibility = () => {
      if (document.visibilityState !== "visible") {
        setResult(null);

        leave();
      } else {
        tick();
      }
    };

    const closed = () => {
      setResult(null);

      leave();
    };

    tick();

    const timer = window.setInterval(tick, 1000);

    drawer.addEventListener("input", input);

    drawer.addEventListener("change", input);

    drawer.addEventListener("submit", submitted);

    drawer.addEventListener("close", closed);

    document.addEventListener("visibilitychange", visibility);

    window.addEventListener("pagehide", closed);

    return () => {
      stopped = true;

      clearInterval(timer);

      drawer.removeEventListener("input", input);

      drawer.removeEventListener("change", input);

      drawer.removeEventListener("submit", submitted);

      drawer.removeEventListener("close", closed);

      document.removeEventListener("visibilitychange", visibility);

      window.removeEventListener("pagehide", closed);

      leave();
    };
  }, [id, host, editable]);

  return result?.id === id ? result.value : null;
}
