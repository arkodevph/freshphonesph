"use client";

import { useEffect, useState, type RefObject } from "react";
import type { TaskPresenceSnapshot } from "@freshphones/contracts";
import { ApiError } from "./ts-api";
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

  useEffect(() => {
    const drawer = host.current?.closest("dialog");

    if (!drawer) {
      return;
    }

    return watchTaskPresence(id, drawer, editable, (value) => {
      setResult(value ? { id, value } : null);
    });
  }, [id, host, editable]);

  return result?.id === id ? result.value : null;
}

// The server charges all open tasks to one account. Reopening a drawer
// during a Retry-After window must not restart polling.
let retryAt = 0;
function recordCooldown(error: unknown) {
  if (error instanceof ApiError && error.retryAfterSeconds) {
    retryAt = Math.max(retryAt, Date.now() + error.retryAfterSeconds * 1000);
  }
}

export function watchTaskPresence(
  id: string,
  drawer: HTMLDialogElement,
  editable: boolean,
  publish: (snapshot: TaskPresenceSnapshot | null) => void,
) {
  const sessionId = crypto.randomUUID();

  let stopped = false;

  let pending: Promise<unknown> | null = null;

  let readController: AbortController | undefined;
  let resumeAt = 0;
  let lastRead = 0;

  let lastWrite = 0;

  let lastInput = 0;

  let advertised = "";

  publish(null);

  const leave = () => {
    lastInput = 0;
    if (!advertised) return;
    readController?.abort();
    advertised = "";

    lastWrite = 0;

    // Queue departure behind any heartbeat so a late request cannot resurrect a tab.
    const departure = Promise.resolve(pending)
      .then(() => {
        if (Date.now() >= retryAt)
          return updateTaskPresence(id, { sessionId, state: "left" });
      })
      .catch(recordCooldown)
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

    if (now < retryAt || now < resumeAt) return;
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

    const controller = write ? undefined : new AbortController();
    readController = controller;
    const request = (
      write
        ? updateTaskPresence(id, { sessionId, state })
        : readTaskPresence(
            id,
            AbortSignal.any([controller!.signal, AbortSignal.timeout(5000)]),
          )
    )
      .then((value) => {
        if (
          !stopped &&
          pending === request &&
          drawer.open &&
          document.visibilityState === "visible"
        ) {
          publish(value);
        }
      })
      .catch((error) => {
        recordCooldown(error);
        if (!stopped && pending === request) {
          resumeAt =
            Date.now() +
            (error instanceof ApiError && error.retryAfterSeconds ? 0 : 10000);
          publish({ available: false, participants: [] });
        }
      })
      .finally(() => {
        readController = undefined;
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
      publish(null);

      leave();
    } else {
      tick();
    }
  };

  const closed = () => {
    publish(null);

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
}
