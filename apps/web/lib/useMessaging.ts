"use client";

import { useMessagingPresence } from "./useMessagingPresence";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MessagingPerson, MessagingAccess } from "@freshphones/contracts";
import {
  getSupportCaseDetail,
  listSupportCases,
  replySupportCase,
  type Me,
} from "./api";
import { messagingApi } from "./messaging-api";
import { loadLatestMessages } from "./messaging-history";
import { ApiError } from "./ts-api";
import { useMessagingTyping } from "./useMessagingTyping";
import { useLiveRecords } from "./useLiveRecords";

export type InboxMode = "staff" | "support";

export type InboxThread = {
  id: string;
  name: string;
  subtitle: string;
  image: string | null;
  preview: string;
  date: string | null;
  unread: number;
  needsReply: boolean;
  active: boolean;
  access?: MessagingAccess;
};

export type InboxMessage = {
  id: string;
  body: string;
  mine: boolean;
  author: string;
  date: string;
};

type Draft = { text: string; clientId: string };

const errorText = (error: unknown) => {
  return error instanceof Error ? error.message : "Could not load messages.";
};

const denied = (error: unknown) => {
  return error instanceof ApiError && [401, 403].includes(error.status);
};

export function useMessaging(
  me: Me | null,
  initialMode: InboxMode = "staff",
  enabled = true,
) {
  const [mode, setModeState] = useState<InboxMode>(initialMode);

  const [threads, setThreads] = useState<InboxThread[]>([]);

  const [selected, setSelected] = useState<string | null>(null);

  const [messages, setMessages] = useState<InboxMessage[]>([]);

  const [before, setBefore] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);

  const [threadLoading, setThreadLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [sendError, setSendError] = useState<string | null>(null);

  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  const [sending, setSending] = useState(false);

  const [people, setPeople] = useState<MessagingPerson[]>([]);

  const [peopleQuery, setPeopleQuery] = useState("");

  const [compose, setCompose] = useState(false);

  const [peopleLoading, setPeopleLoading] = useState(false);

  const [peopleError, setPeopleError] = useState<string | null>(null);

  const [supportPage, setSupportPage] = useState(1);

  const [supportTotal, setSupportTotal] = useState(0);

  const version = useRef(0);

  const detailVersion = useRef(0);

  const historyLoaded = useRef(false);

  const latestStaffMessage = useRef<string | null>(null);

  const mutation = useRef(false);

  const [threadError, setThreadError] = useState<string | null>(null);

  const key = `${mode}:${selected}`;

  const draft = drafts[key]?.text ?? "";

  const presence = useMessagingTyping(
    mode === "staff" ? selected : null,
    enabled &&
      !!me &&
      !sending &&
      !threadError &&
      threads.some((thread) => {
        return thread.id === selected && thread.active;
      }),
  );

  const onlineLabel = useMessagingPresence(
    mode === "staff" ? selected : null,
    enabled &&
      !!me &&
      threads.some((thread) => thread.id === selected && thread.active),
  );

  const selection = useRef(key);

  selection.current = key;

  const load = useCallback(async () => {
    if (!me || !enabled) {
      return;
    }

    const request = ++version.current;

    setLoading(true);

    try {
      let rows: InboxThread[];

      if (mode === "staff") {
        rows = (await messagingApi.conversations()).map((row) => {
          return {
            id: row.id,
            name: row.colleague.name,
            subtitle: row.colleague.role.replaceAll("_", " ").toLowerCase(),
            image: row.colleague.image,
            preview:
              row.access.state === "PENDING"
                ? `${row.access.incoming ? "Message request" : "Request pending"}: ${row.access.reason}`
                : (row.lastMessage?.body ?? "No messages yet"),
            date: row.lastMessage?.createdAt ?? null,
            unread: row.unread,
            needsReply: false,
            active: row.access.canSend,
            access: row.access,
          };
        });
      } else {
        const result = await listSupportCases({ page: String(supportPage) });

        if (request === version.current) {
          setSupportTotal(result.count);
        }

        rows = result.results.map((row) => {
          return {
            id: String(row.id),
            name: row.client_name,
            subtitle: `${row.category} · ${row.status.replaceAll("_", " ")}`,
            image: null,
            preview: row.description,
            date: row.last_message?.created_at ?? null,
            unread: 0,
            needsReply: !!row.last_message?.by_customer,
            active: !["resolved", "closed"].includes(row.status),
          };
        });
      }

      if (request === version.current) {
        setThreads(rows);

        setError(null);
      }
    } catch (caught) {
      if (request !== version.current) {
        return;
      }

      if (denied(caught)) {
        setThreads([]);

        setMessages([]);

        setSelected(null);

        setDrafts({});
      }

      setError(errorText(caught));
    } finally {
      if (request === version.current) {
        setLoading(false);
      }
    }
  }, [me?.id, mode, supportPage, enabled]);

  const loadDetail = useCallback(
    async (older = false) => {
      if (!selected || !me || !enabled) {
        setThreadLoading(false);

        return;
      }

      const request = ++detailVersion.current;

      setThreadLoading(true);

      try {
        let items: InboxMessage[];

        let next: string | null = null;

        if (mode === "staff") {
          const result = older
            ? await messagingApi.messages(selected, before ?? undefined)
            : await loadLatestMessages(
                selected,
                latestStaffMessage.current,
                () => {
                  return request === detailVersion.current;
                },
              );

          if (!result || request !== detailVersion.current) {
            return;
          }

          if (!older) {
            latestStaffMessage.current = result.items.at(-1)?.id ?? null;
          }

          next = result.nextBefore;

          items = result.items.map((item) => {
            return {
              id: item.id,
              body: item.body,
              mine: item.senderId === me.id,
              author: item.senderId === me.id ? "You" : "Colleague",
              date: item.createdAt,
            };
          });
        } else {
          const result = await getSupportCaseDetail(selected, true);

          items = [
            {
              id: `case-${result.id}`,
              body: result.description,
              mine: false,
              author: result.client_name,
              date: "",
            },
            ...result.messages.map((item) => {
              return {
                id: String(item.id),
                body: item.body,
                mine: item.author_type !== "customer",
                author:
                  item.author_type === "customer"
                    ? result.client_name
                    : "Customer Service",
                date: item.created_at,
              };
            }),
          ];

          if (request === detailVersion.current) {
            setThreads((current) => {
              return current.map((row) => {
                return row.id === selected
                  ? {
                      ...row,
                      active: !["resolved", "closed"].includes(result.status),
                      subtitle: `${result.category} · ${result.status.replaceAll("_", " ")}`,
                    }
                  : row;
              });
            });
          }
        }

        if (request !== detailVersion.current) {
          return;
        }

        setMessages((current) => {
          return older
            ? [
                ...items,
                ...current.filter((item) => {
                  return !items.some((previous) => {
                    return previous.id === item.id;
                  });
                }),
              ]
            : mode === "staff"
              ? [
                  ...current,
                  ...items.filter((item) => {
                    return !current.some((previous) => {
                      return previous.id === item.id;
                    });
                  }),
                ]
              : items;
        });

        // Refreshing the latest page must not rewind an older-history cursor.
        if (older || !historyLoaded.current) {
          setBefore(next);
        }

        historyLoaded.current = true;

        setThreadError(null);
      } catch (caught) {
        if (request !== detailVersion.current) {
          return;
        }

        if (
          denied(caught) ||
          (caught instanceof ApiError && caught.status === 404)
        ) {
          setMessages([]);
        }

        setThreadError(errorText(caught));
      } finally {
        if (request === detailVersion.current) {
          setThreadLoading(false);
        }
      }
    },
    [me?.id, mode, selected, before, enabled],
  );

  const refreshDetail = useRef(loadDetail);

  refreshDetail.current = loadDetail;

  const refresh = useCallback(() => {
    void load();

    void refreshDetail.current();
  }, [load]);

  useEffect(() => {
    void load();

    return () => {
      version.current++;
    };
  }, [load]);

  useEffect(() => {
    setMessages([]);

    setBefore(null);

    historyLoaded.current = false;

    latestStaffMessage.current = null;

    setThreadError(null);

    setSendError(null);

    void refreshDetail.current();

    return () => {
      detailVersion.current++;
    };
  }, [mode, selected, enabled]);

  useLiveRecords(refresh, !!me && enabled);

  const latest = messages.at(-1)?.id;

  useEffect(() => {
    if (!enabled || mode !== "staff" || !selected || !latest || threadError) {
      return;
    }

    let cancelled = false;

    const mark = () => {
      if (document.visibilityState !== "visible" || cancelled) {
        return;
      }

      void messagingApi
        .read(selected, latest)
        .then(() => {
          if (!cancelled) {
            setThreads((current) => {
              return current.map((row) => {
                return row.id === selected ? { ...row, unread: 0 } : row;
              });
            });
          }
        })
        .catch(() => {});
    };

    mark();

    document.addEventListener("visibilitychange", mark);

    return () => {
      cancelled = true;

      document.removeEventListener("visibilitychange", mark);
    };
  }, [mode, selected, latest, threadError, enabled]);

  useEffect(() => {
    if (!compose || !enabled) {
      return;
    }

    let cancelled = false;

    setPeopleLoading(true);

    setPeopleError(null);

    const timer = setTimeout(() => {
      void messagingApi
        .people(peopleQuery)
        .then((result) => {
          if (!cancelled) {
            setPeople(result);
          }
        })
        .catch((caught) => {
          if (!cancelled) {
            setPeople([]);

            setPeopleError(errorText(caught));
          }
        })
        .finally(() => {
          if (!cancelled) {
            setPeopleLoading(false);
          }
        });
    }, 180);

    return () => {
      cancelled = true;

      clearTimeout(timer);
    };
  }, [compose, peopleQuery, enabled]);

  async function start(person: MessagingPerson, taskId?: string) {
    if (mutation.current) {
      return;
    }

    mutation.current = true;

    try {
      const result = await messagingApi.start(person.id, taskId);

      setModeState("staff");

      setSelected(result.id);

      setCompose(false);

      setPeopleQuery("");

      await load();
    } catch (caught) {
      setPeopleError(errorText(caught));
    } finally {
      mutation.current = false;
    }
  }

  const [accessBusy, setAccessBusy] = useState(false);

  const [accessError, setAccessError] = useState<string | null>(null);

  async function requestAccess(person: MessagingPerson, reason: string) {
    if (mutation.current) {
      return false;
    }

    mutation.current = true;

    setAccessBusy(true);

    setAccessError(null);

    try {
      const result = await messagingApi.request(person.id, reason);

      setModeState("staff");

      setSelected(result.id);

      setCompose(false);

      await load();

      return true;
    } catch (caught) {
      setAccessError(errorText(caught));

      return false;
    } finally {
      mutation.current = false;

      setAccessBusy(false);
    }
  }

  async function decide(
    action: "accept" | "decline" | "block" | "revoke" | "unblock",
  ) {
    if (!selected || mutation.current) {
      return;
    }

    mutation.current = true;

    setAccessBusy(true);

    setAccessError(null);

    try {
      await messagingApi.decide(selected, action);

      await load();
    } catch (caught) {
      setAccessError(errorText(caught));
    } finally {
      mutation.current = false;

      setAccessBusy(false);
    }
  }

  async function send() {
    const text = draft.trim();

    if (!selected || !text || mutation.current) {
      return;
    }

    const targetKey = key,
      target = selected,
      targetMode = mode;

    const clientId = drafts[targetKey]?.clientId ?? crypto.randomUUID();

    mutation.current = true;

    setSending(true);

    setSendError(null);

    try {
      if (targetMode === "staff") {
        await messagingApi.send(target, { body: text, clientId });
      } else {
        await replySupportCase(target, text, true);
      }

      setDrafts((current) => {
        return current[targetKey]?.text.trim() === text
          ? {
              ...current,
              [targetKey]: { text: "", clientId: crypto.randomUUID() },
            }
          : current;
      });

      if (selection.current === targetKey) {
        await refreshDetail.current();

        await load();
      }
    } catch (caught) {
      if (selection.current === targetKey) {
        setSendError(errorText(caught));
      }
    } finally {
      mutation.current = false;

      setSending(false);
    }
  }

  function select(id: string | null) {
    detailVersion.current++;

    setSelected(id);

    setMessages([]);

    setBefore(null);

    setThreadError(null);

    setSendError(null);
  }

  function setMode(value: InboxMode) {
    version.current++;

    detailVersion.current++;

    setModeState(value);

    setSelected(null);

    setThreads([]);

    setMessages([]);

    setError(null);
  }

  function setDraft(text: string) {
    presence.activityChanged(!!text.trim());

    setDrafts((current) => {
      return {
        ...current,
        [key]: { text, clientId: crypto.randomUUID() },
      };
    });
  }

  return {
    typing: presence.typing,
    presenceLabel: onlineLabel,
    stopTyping: () => {
      return presence.activityChanged(false);
    },
    accessBusy,
    accessError,
    requestAccess,
    decide,
    mode,
    setMode,
    threads,
    selected,
    select,
    messages,
    before,
    loading,
    threadLoading,
    error,
    threadError,
    sendError,
    draft,
    setDraft,
    sending,
    send,
    load,
    loadDetail,
    compose,
    setCompose,
    people,
    peopleQuery,
    setPeopleQuery,
    peopleLoading,
    peopleError,
    start,
    supportPage,
    setSupportPage,
    supportTotal,
  };
}
