"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  PaperPlaneRight,
  ChatCircleDots,
  MagnifyingGlass,
  NotePencil,
  Plus,
  X,
  ArrowsClockwise,
} from "@phosphor-icons/react";
import { can, useMe } from "@/lib/useMe";
import type { MessagingPerson } from "@freshphones/contracts";
import MessagingAccessPanel from "./MessagingAccessPanel";
import MessagingRequestForm from "./MessagingRequestForm";
import { useMessaging } from "@/lib/useMessaging";
import { createStyleSpring } from "@/lib/style-spring";
import MessageThread from "./MessageThread";
import GroupsWorkspace from "./GroupsWorkspace";
import MessagesLoading from "@/app/system/_role-designs/operations_coordinator/components/MessagesLoading";
import WorkspaceProgress from "@/app/system/_role-designs/operations_coordinator/components/WorkspaceProgress";
import styles from "./messages.module.css";

export const initials = (name: string) => {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => {
      return part[0];
    })
    .join("")
    .toUpperCase();
};

export const shortDate = (date: string | null) => {
  return date
    ? new Date(date).toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        timeZone: "Asia/Manila",
      })
    : "";
};

export default function MessagesWorkspace() {
  const [showGroups, setShowGroups] = useState(false);

  return (
    <>
      <DirectMessagesWorkspace
        enabled={!showGroups}
        onGroups={() => {
          return setShowGroups(true);
        }}
      />
      <div
        className={styles.workspace}
        style={{ display: showGroups ? undefined : "none" }}
        inert={!showGroups}
      >
        <GroupsWorkspace
          enabled={showGroups}
          onBack={() => {
            return setShowGroups(false);
          }}
        />
      </div>
    </>
  );
}

function DirectMessagesWorkspace({
  onGroups,
  enabled,
}: {
  onGroups: () => void;
  enabled: boolean;
}) {
  const me = useMe();

  const search = useSearchParams();

  const support = can(me, "SUPPORT_MANAGE");

  const inbox = useMessaging(
    me,
    search.get("view") === "support" && support ? "support" : "staff",
    enabled,
  );

  const [query, setQuery] = useState("");

  const [requestPerson, setRequestPerson] = useState<MessagingPerson | null>(
    null,
  );

  const dialog = useRef<HTMLDialogElement>(null);

  const composer = useRef<HTMLTextAreaElement>(null);

  const currentConversation = useRef("");

  currentConversation.current = `${inbox.mode}:${inbox.selected}`;

  async function sendMessage() {
    const field = composer.current;

    const conversation = currentConversation.current;

    const focused = document.activeElement;

    await inbox.send();

    requestAnimationFrame(() => {
      if (
        composer.current === field &&
        conversation === currentConversation.current &&
        (document.activeElement === document.body ||
          document.activeElement === focused)
      ) {
        field?.focus({ preventScroll: true });
      }
    });
  }

  const pane = useRef<HTMLElement>(null);

  const spring = useRef<ReturnType<typeof createStyleSpring> | null>(null);

  const active = inbox.threads.find((thread) => {
    return thread.id === inbox.selected;
  });

  useEffect(() => {
    if (!pane.current) {
      return;
    }

    spring.current = createStyleSpring(pane.current, {
      "--conversation-progress": 0,
    });

    return () => {
      spring.current?.dispose();
    };
  }, []);

  useEffect(() => {
    spring.current?.to({ "--conversation-progress": inbox.selected ? 1 : 0 });
  }, [inbox.selected]);

  useEffect(() => {
    if (inbox.compose && !dialog.current?.open) {
      dialog.current?.showModal();

      dialog.current
        ?.querySelector<HTMLInputElement>("input")
        ?.focus({ preventScroll: true });
    } else if (!inbox.compose && dialog.current?.open) {
      dialog.current?.close();
    }
  }, [inbox.compose]);

  if (!me || me.account_type === "customer") {
    return enabled ? <MessagesLoading page /> : null;
  }

  return (
    <div
      className={styles.workspace}
      data-messages-workspace
      style={{ display: enabled ? undefined : "none" }}
      inert={!enabled}
    >
      <section
        className={styles.rail}
        aria-label="Messages inbox"
        data-mobile-hidden={!!inbox.selected}
      >
        <header className={styles.railHeader}>
          <div>
            <h2>Chats</h2>
          </div>
          <button type="button" className={styles.caseLink} onClick={onGroups}>
            Groups
          </button>
          <button
            type="button"
            aria-label="New staff message"
            className={`${styles.iconButton} ${styles.newMessage}`}
            onClick={() => {
              setRequestPerson(null);

              return inbox.setCompose(true);
            }}
          >
            <Plus size={21} />
          </button>
        </header>
        {support && (
          <div className={styles.tabs} aria-label="Message inboxes">
            {(
              [
                ["staff", "Team"],
                ["support", "Customers"],
              ] as const
            ).map(([mode, label]) => {
              return (
                <button
                  type="button"
                  key={mode}
                  aria-pressed={inbox.mode === mode}
                  onClick={() => {
                    inbox.setMode(mode);

                    setQuery("");
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
        <label className={styles.search}>
          <MagnifyingGlass size={17} aria-hidden="true" />
          <input
            aria-label="Search conversations"
            placeholder="Search conversations"
            value={query}
            onChange={(event) => {
              return setQuery(event.target.value);
            }}
          />
        </label>
        <div className={styles.listHeading}>
          <span>
            {inbox.mode === "staff" ? "Conversations" : "Customer requests"}
          </span>
          <button
            className={styles.iconButton}
            type="button"
            onClick={() => {
              return void inbox.load();
            }}
            aria-label="Refresh messages"
          >
            {inbox.loading && inbox.threads.length > 0 ? (
              <WorkspaceProgress label="Refreshing messages…" />
            ) : (
              <ArrowsClockwise size={17} />
            )}
          </button>
        </div>
        {inbox.error && (
          <div className={styles.feedback} role="alert">
            {inbox.error}{" "}
            <button
              type="button"
              onClick={() => {
                return void inbox.load();
              }}
            >
              Retry inbox
            </button>
          </div>
        )}
        <div className={styles.conversations}>
          {inbox.loading && !inbox.threads.length && <MessagesLoading />}
          {inbox.threads
            .filter((thread) => {
              return `${thread.name} ${thread.subtitle} ${thread.preview}`
                .toLowerCase()
                .includes(query.toLowerCase());
            })
            .map((thread) => {
              return (
                <button
                  key={thread.id}
                  type="button"
                  className={styles.row}
                  aria-current={
                    inbox.selected === thread.id ? "true" : undefined
                  }
                  onClick={() => {
                    return inbox.select(thread.id);
                  }}
                >
                  <span className={styles.avatar}>
                    {initials(thread.name)}
                    {thread.image && (
                      <img
                        src={thread.image}
                        alt=""
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    )}
                  </span>
                  <span className={styles.rowText}>
                    <span className={styles.rowTitle}>
                      <strong>{thread.name}</strong>
                      <time>{shortDate(thread.date)}</time>
                    </span>
                    <span className={styles.preview}>{thread.preview}</span>
                    {inbox.mode === "support" && (
                      <span className={styles.rowMeta}>
                        {thread.subtitle}
                        {thread.needsReply && <span>Reply needed</span>}
                      </span>
                    )}
                  </span>
                  {thread.unread > 0 && (
                    <span
                      className={styles.unread}
                      aria-label={`${thread.unread} unread messages`}
                    >
                      {thread.unread > 99 ? "99+" : thread.unread}
                    </span>
                  )}
                </button>
              );
            })}
          {!inbox.loading && !inbox.error && !inbox.threads.length && (
            <div className={styles.emptyList}>
              <ChatCircleDots size={30} />
              <strong>
                {inbox.mode === "staff"
                  ? "No conversations yet"
                  : "No customer requests yet"}
              </strong>
              {inbox.mode === "staff" && (
                <button
                  type="button"
                  onClick={() => {
                    setRequestPerson(null);

                    return inbox.setCompose(true);
                  }}
                >
                  Message a colleague
                </button>
              )}
            </div>
          )}
          {query &&
            inbox.threads.length > 0 &&
            !inbox.threads.some((thread) => {
              return `${thread.name} ${thread.subtitle} ${thread.preview}`
                .toLowerCase()
                .includes(query.toLowerCase());
            }) && <p className={styles.feedback}>No matching conversations.</p>}
        </div>
        {inbox.mode === "support" && (
          <footer className={styles.pagination}>
            <button
              disabled={inbox.supportPage <= 1}
              onClick={() => {
                return inbox.setSupportPage(inbox.supportPage - 1);
              }}
            >
              Previous
            </button>
            <span>Page {inbox.supportPage}</span>
            <button
              disabled={inbox.supportPage * 20 >= inbox.supportTotal}
              onClick={() => {
                return inbox.setSupportPage(inbox.supportPage + 1);
              }}
            >
              Next
            </button>
          </footer>
        )}
        <footer className={styles.railFooter}>
          {inbox.mode === "staff" ? (
            "Private between participants"
          ) : (
            <Link href="/system/support">Manage customer cases</Link>
          )}
        </footer>
      </section>
      <section
        ref={pane}
        className={styles.pane}
        data-open={!!inbox.selected}
        aria-label="Conversation"
        aria-hidden={!inbox.selected ? undefined : false}
      >
        {inbox.selected ? (
          <>
            <header className={styles.threadHeader}>
              <button
                type="button"
                className={`${styles.iconButton} ${styles.back}`}
                aria-label="Back to messages"
                onClick={() => {
                  return inbox.select(null);
                }}
              >
                <ArrowLeft size={20} />
              </button>
              <span className={styles.avatar}>
                {initials(active?.name ?? "Conversation")}
              </span>
              <div className={styles.identity}>
                <h2>{active?.name ?? "Conversation"}</h2>
                {inbox.mode === "staff" && inbox.presenceLabel && (
                  <span role="status">{inbox.presenceLabel}</span>
                )}
                <span>
                  {active?.access?.taskTitle ??
                    active?.subtitle ??
                    "Loading conversation…"}
                </span>
              </div>
              {inbox.mode === "support" && (
                <Link
                  className={styles.caseLink}
                  href={`/system/support?case=${inbox.selected}`}
                >
                  Case details
                </Link>
              )}
            </header>
            {inbox.mode === "staff" && active?.access && (
              <MessagingAccessPanel
                access={active.access}
                busy={inbox.accessBusy}
                error={inbox.accessError}
                onDecide={inbox.decide}
              />
            )}
            <MessageThread inbox={inbox} />
            <div className={styles.activity} role="status" aria-live="polite">
              {inbox.typing ? `${active?.name ?? "Colleague"} is typing…` : ""}
            </div>
            <form
              className={styles.composer}
              onSubmit={(event) => {
                event.preventDefault();

                void sendMessage();
              }}
            >
              {inbox.sendError && (
                <p role="alert" className={styles.sendError}>
                  {inbox.sendError} Your draft is retained.
                </p>
              )}
              {active?.active === false ? (
                <p className={styles.feedback}>
                  {inbox.mode === "staff"
                    ? "Messaging access is required or has expired."
                    : "This case is resolved or closed. Reopen it in Customer Service to reply."}
                </p>
              ) : (
                <>
                  <label htmlFor="message-body" className={styles.srOnly}>
                    {inbox.mode === "support"
                      ? "Reply to customer"
                      : "Write a message"}
                  </label>
                  <div className={styles.composerBox}>
                    <textarea
                      ref={composer}
                      onBlur={inbox.stopTyping}
                      id="message-body"
                      placeholder={
                        inbox.mode === "support"
                          ? "Reply to customer…"
                          : "Write a message…"
                      }
                      rows={1}
                      maxLength={5000}
                      value={inbox.draft}
                      onChange={(event) => {
                        return inbox.setDraft(event.target.value);
                      }}
                      disabled={
                        inbox.sending ||
                        inbox.threadLoading ||
                        !!inbox.threadError
                      }
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          !event.shiftKey &&
                          !event.nativeEvent.isComposing
                        ) {
                          event.preventDefault();

                          void sendMessage();
                        }
                      }}
                    />
                    <button
                      type="submit"
                      className={styles.send}
                      disabled={
                        inbox.sending ||
                        !inbox.draft.trim() ||
                        inbox.threadLoading ||
                        !!inbox.threadError
                      }
                      aria-label={
                        inbox.mode === "support"
                          ? "Send customer reply"
                          : "Send message"
                      }
                    >
                      {inbox.sending ? (
                        <i className={styles.spinner} />
                      ) : (
                        <PaperPlaneRight size={20} weight="fill" />
                      )}
                    </button>
                  </div>
                  <div className={styles.composerMeta}>
                    <span role="status">
                      {inbox.sending
                        ? "Sending…"
                        : inbox.mode === "support"
                          ? "Visible to the customer"
                          : "Only you and this colleague"}
                    </span>
                    <span>Enter to send · Shift+Enter for a new line</span>
                  </div>
                </>
              )}
            </form>
          </>
        ) : (
          <div className={styles.welcome}>
            <span className={styles.welcomeIcon}>
              <ChatCircleDots size={38} weight="light" />
            </span>
            <h2>
              {inbox.mode === "staff"
                ? "No conversation selected"
                : "Customer requests"}
            </h2>
            <button
              type="button"
              className={styles.primary}
              onClick={() => {
                setRequestPerson(null);

                return inbox.setCompose(true);
              }}
            >
              New message <NotePencil size={18} />
            </button>
          </div>
        )}
      </section>
      <dialog
        ref={dialog}
        data-message-compose
        className={styles.dialog}
        aria-labelledby="new-message-title"
        onClose={() => {
          return inbox.setCompose(false);
        }}
        onCancel={(event) => {
          event.preventDefault();

          inbox.setCompose(false);
        }}
      >
        <header>
          <h2 id="new-message-title">New message</h2>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Close new message"
            onClick={() => {
              return inbox.setCompose(false);
            }}
          >
            <X size={21} />
          </button>
        </header>
        <label className={styles.search}>
          <MagnifyingGlass size={18} />
          <input
            autoFocus
            aria-label="Find a colleague"
            placeholder="Find a colleague"
            value={inbox.peopleQuery}
            onChange={(event) => {
              return inbox.setPeopleQuery(event.target.value);
            }}
          />
        </label>
        {inbox.peopleError && (
          <p className={styles.feedback} role="alert">
            {inbox.peopleError}
          </p>
        )}
        {requestPerson && (
          <MessagingRequestForm
            key={requestPerson.id}
            person={requestPerson}
            busy={inbox.accessBusy}
            error={inbox.accessError}
            onCancel={() => {
              return setRequestPerson(null);
            }}
            onRequest={inbox.requestAccess}
            onTask={inbox.start}
            onOpenConversation={(id) => {
              if (inbox.mode !== "staff") {
                inbox.setMode("staff");
              }

              inbox.select(id);

              inbox.setCompose(false);

              setRequestPerson(null);
            }}
          />
        )}
        <div className={styles.people} hidden={!!requestPerson}>
          {inbox.peopleLoading ? (
            <p role="status">Loading colleagues…</p>
          ) : (
            inbox.people.map((person) => {
              return (
                <button
                  type="button"
                  key={person.id}
                  className={styles.row}
                  onClick={() => {
                    if (person.canStart) {
                      return void inbox.start(person);
                    }

                    setRequestPerson(person);
                  }}
                >
                  <span className={styles.avatar}>{initials(person.name)}</span>
                  <span className={styles.rowText}>
                    <strong>{person.name}</strong>
                    <span className={styles.rowMeta}>
                      {person.role.replaceAll("_", " ").toLowerCase()} ·{" "}
                      {person.blockedConversation
                        ? person.blockedConversation.byMe
                          ? "Blocked by you"
                          : "Messaging blocked"
                        : person.canStart
                          ? "Message"
                          : person.role === "CEO"
                            ? "Request escalation"
                            : "Request access"}
                    </span>
                  </span>
                </button>
              );
            })
          )}
          {!inbox.peopleLoading &&
            !inbox.people.length &&
            !inbox.peopleError && (
              <p className={styles.feedback}>No colleagues found.</p>
            )}
        </div>
      </dialog>
    </div>
  );
}
