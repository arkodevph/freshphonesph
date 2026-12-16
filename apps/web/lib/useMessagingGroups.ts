"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  StaffGroup,
  StaffGroupMessage,
  StaffGroupMessageInput,
} from "@freshphones/contracts";
import { messagingGroupsApi as api } from "./messaging-groups-api";
import { ApiError } from "./ts-api";
import { useLiveRecords } from "./useLiveRecords";

const errorText = (error: unknown) => {
  return error instanceof Error ? error.message : "Could not load groups.";
};

export function useMessagingGroups(enabled = true) {
  const [groups, setGroups] = useState<StaffGroup[]>([]);

  const [selected, setSelected] = useState<string | null>(null);

  const [messages, setMessages] = useState<StaffGroupMessage[]>([]);

  const [before, setBefore] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);

  const [historyLoading, setHistoryLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [historyError, setHistoryError] = useState<string | null>(null);

  const [sendError, setSendError] = useState<string | null>(null);

  const [sending, setSending] = useState(false);

  const [drafts, setDrafts] = useState<Record<string, StaffGroupMessageInput>>(
    {},
  );

  const active = useRef(selected);

  active.current = selected;

  const detailVersion = useRef(0);

  const listVersion = useRef(0);

  const retained = useRef<StaffGroupMessage[]>([]);

  const pending = useRef(false);

  const load = useCallback(async () => {
    if (!enabled) {
      return;
    }

    const version = ++listVersion.current;

    try {
      const rows = await api.list();

      if (version === listVersion.current) {
        setGroups(rows);

        setError(null);
      }
    } catch (error) {
      if (version === listVersion.current) {
        if (error instanceof ApiError && [401, 403].includes(error.status)) {
          setGroups([]);
        }

        setError(errorText(error));
      }
    } finally {
      if (version === listVersion.current) {
        setLoading(false);
      }
    }
  }, [enabled]);

  const history = useCallback(
    async (id: string, cursor?: string) => {
      if (!enabled) {
        return;
      }

      const version = ++detailVersion.current;

      setHistoryLoading(true);

      try {
        const known = retained.current;

        const latest = known.at(-1)?.id;

        let result = await api.history(id, cursor);

        const nextBefore = result.nextBefore;

        const added = [...result.items];

        const cursors = new Set<string>();

        while (
          !cursor &&
          latest &&
          result.nextBefore &&
          !added.some((row) => {
            return row.id === latest;
          })
        ) {
          if (version !== detailVersion.current || active.current !== id) {
            return;
          }

          if (cursors.has(result.nextBefore)) {
            throw new Error(
              "Could not load the remaining group history. Retry.",
            );
          }

          cursors.add(result.nextBefore);

          result = await api.history(id, result.nextBefore);

          added.unshift(...result.items);
        }

        if (version !== detailVersion.current || active.current !== id) {
          return;
        }

        const latestIndex = latest
          ? added.findIndex((row) => {
              return row.id === latest;
            })
          : -1;

        const merged = cursor
          ? [...added, ...known]
          : known.length
            ? [...known, ...added.slice(latestIndex + 1)]
            : added;

        const unique = [
          ...new Map(
            merged.map((row) => {
              return [row.id, row];
            }),
          ).values(),
        ];

        retained.current = unique;

        setMessages(unique);

        if (cursor || !known.length) {
          setBefore(nextBefore);
        }

        setHistoryError(null);

        if (unique.length) {
          void api
            .read(id, unique.at(-1)!.id)
            .then(() => {
              setGroups((rows) => {
                return rows.map((row) => {
                  return row.id === id ? { ...row, unread: 0 } : row;
                });
              });
            })
            .catch(() => {});
        }
      } catch (error) {
        if (version === detailVersion.current && active.current === id) {
          if (
            error instanceof ApiError &&
            [401, 403, 404].includes(error.status)
          ) {
            retained.current = [];

            setMessages([]);
          }

          setHistoryError(errorText(error));
        }
      } finally {
        if (version === detailVersion.current) {
          setHistoryLoading(false);
        }
      }
    },
    [enabled],
  );

  useEffect(() => {
    void load();

    return () => {
      ++listVersion.current;

      ++detailVersion.current;
    };
  }, [load]);

  useEffect(() => {
    ++detailVersion.current;

    retained.current = [];

    setMessages([]);

    setBefore(null);

    setHistoryError(null);

    setSendError(null);

    if (selected) {
      void history(selected);
    }
  }, [selected, history]);

  useLiveRecords(() => {
    void load();

    if (selected) {
      void history(selected);
    }
  }, enabled);

  const draft = selected ? drafts[selected] : undefined;

  function edit(change: Partial<StaffGroupMessageInput>) {
    if (!selected) {
      return;
    }

    setDrafts((rows) => {
      return {
        ...rows,
        [selected]: {
          ...(rows[selected] ?? { body: "", important: false }),
          ...change,
          clientId: crypto.randomUUID(),
        },
      };
    });

    setSendError(null);
  }

  async function send() {
    if (!selected || !draft || pending.current || !draft.body.trim()) {
      return;
    }

    const id = selected;

    pending.current = true;

    setSending(true);

    setSendError(null);

    try {
      await api.send(id, { ...draft, body: draft.body.trim() });

      setDrafts((rows) => {
        const next = { ...rows };

        delete next[id];

        return next;
      });

      if (active.current === id) {
        await history(id);
      }

      await load();
    } catch (error) {
      if (active.current === id) {
        setSendError(errorText(error));
      }
    } finally {
      pending.current = false;

      setSending(false);
    }
  }

  return {
    groups,
    selected,
    select: setSelected,
    messages,
    before,
    loading,
    historyLoading,
    error,
    historyError,
    sendError,
    sending,
    draft,
    edit,
    send,
    load,
    history,
  };
}
