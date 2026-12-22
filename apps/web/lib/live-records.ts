import { API_URL } from "./backend";
import { PRESENTATION_MODE } from "./presentation";
import { ApiError, tsRequest } from "./ts-api";
import { membershipHeaders } from "./membership-selection";
import {
  parseLiveRecordChange,
  type LiveRecordChange,
} from "./navigation-updates";

const listeners = new Set<(change?: LiveRecordChange) => void>();

let source: EventSource | undefined;

let timer: ReturnType<typeof setTimeout> | undefined;

let failures = 0;

let generation = 0;

function notify(change?: LiveRecordChange) {
  for (const listener of listeners) {
    listener(change);
  }
}

function retry(minimumSeconds = 0) {
  if (!listeners.size) {
    return;
  }

  const currentGeneration = generation;

  const backoff = Math.min(60_000, 2000 * 2 ** Math.min(failures++, 5));

  timer = setTimeout(
    () => {
      timer = undefined;

      void tsRequest("/auth/me")
        .then(() => {
          if (listeners.size && generation === currentGeneration) {
            connect();
          }
        })
        .catch((error: unknown) => {
          if (generation !== currentGeneration) {
            return;
          }

          if (error instanceof ApiError && error.status === 401) {
            return;
          }

          retry(
            error instanceof ApiError ? error.retryAfterSeconds : undefined,
          );
        });
    },
    Math.max(minimumSeconds * 1000, backoff) + Math.random() * 1000,
  );
}

function connect() {
  const membership = membershipHeaders("/events")["X-Membership-Id"];

  const connection = new EventSource(
    `${API_URL}/api/events${membership ? `?membership=${encodeURIComponent(membership)}` : ""}`,
    {
      withCredentials: true,
    },
  );

  source = connection;

  connection.addEventListener("ready", () => {
    if (source !== connection) {
      return;
    }

    failures = 0;

    notify();
  });

  connection.addEventListener("change", (event) => {
    if (source === connection) {
      notify(parseLiveRecordChange(event.data) ?? undefined);
    }
  });

  connection.onerror = () => {
    if (source !== connection) {
      return;
    }

    connection.close();

    source = undefined;

    retry();
  };
}

/** Share the browser connection; each consumer still reloads its authorized snapshot. */
export function subscribeLiveRecords(
  listener: (change?: LiveRecordChange) => void,
) {
  if (PRESENTATION_MODE) {
    return () => {};
  }

  listeners.add(listener);

  if (listeners.size === 1) {
    generation++;

    failures = 0;

    connect();
  }

  return () => {
    listeners.delete(listener);

    if (!listeners.size) {
      generation++;

      source?.close();

      source = undefined;

      clearTimeout(timer);

      timer = undefined;
    }
  };
}

// Batch bursts without delaying the refresh indefinitely on a busy stream.
export function subscribeLiveRefresh(
  reload: () => void,
  ignoredEntities: readonly string[] = [],
) {
  let pending: ReturnType<typeof setTimeout> | undefined;
  const stop = subscribeLiveRecords((change) => {
    if (
      pending !== undefined ||
      (change && ignoredEntities.includes(change.entity))
    ) {
      return;
    }
    pending = setTimeout(() => {
      pending = undefined;
      reload();
    }, 100);
  });
  return () => {
    stop();
    clearTimeout(pending);
  };
}
