"use client";

import { useLayoutEffect, useRef } from "react";
import type { useMessaging } from "@/lib/useMessaging";
import MessagesLoading from "@/app/system/_role-designs/operations_coordinator/components/MessagesLoading";
import styles from "./messages.module.css";

export default function MessageThread({
  inbox,
}: {
  inbox: ReturnType<typeof useMessaging>;
}) {
  const scroll = useRef<HTMLDivElement>(null);

  const follow = useRef(true);

  const previous = useRef({ selected: inbox.selected, count: 0, height: 0 });

  useLayoutEffect(() => {
    const node = scroll.current;

    if (!node) {
      return;
    }

    const state = previous.current;

    const newThread = state.selected !== inbox.selected;

    const outgoing =
      inbox.messages.length > state.count &&
      inbox.messages.at(-1)?.mine &&
      inbox.messages.at(-1)?.id !== node.dataset.lastMessage;

    if (newThread || follow.current || outgoing) {
      follow.current = true;

      node.scrollTop = node.scrollHeight;
    } else if (
      inbox.messages.length > state.count &&
      inbox.messages.at(-1)?.id === node.dataset.lastMessage
    ) {
      node.scrollTop += node.scrollHeight - state.height;
    }

    const added = inbox.messages.length - state.count;

    if (
      !newThread &&
      added > 0 &&
      added <= 3 &&
      inbox.messages.at(-1)?.id !== node.dataset.lastMessage &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      Array.from(node.querySelectorAll<HTMLElement>("[data-message-id]"))
        .slice(-added)
        .forEach((message) => {
          message.animate(
            [
              { opacity: 0.25, transform: "translateY(6px)" },
              { opacity: 1, transform: "translateY(0)" },
            ],
            { duration: 200, easing: "cubic-bezier(0.2, 0.75, 0.25, 1)" },
          );
        });
    }

    node.dataset.lastMessage = inbox.messages.at(-1)?.id ?? "";

    previous.current = {
      selected: inbox.selected,
      count: inbox.messages.length,
      height: node.scrollHeight,
    };
  }, [inbox.selected, inbox.messages]);

  useLayoutEffect(() => {
    const element = scroll.current;

    if (!element) {
      return;
    }

    const observer = new ResizeObserver(() => {
      if (follow.current) {
        element.scrollTop = element.scrollHeight;
      }
    });

    observer.observe(element);

    return () => {
      return observer.disconnect();
    };
  }, []);

  return (
    <div
      ref={scroll}
      className={styles.history}
      onScroll={(event) => {
        const node = event.currentTarget;

        follow.current =
          node.scrollHeight - node.scrollTop - node.clientHeight < 80;

        previous.current.height = node.scrollHeight;
      }}
    >
      {inbox.before && (
        <button
          type="button"
          className={styles.older}
          disabled={inbox.threadLoading}
          onClick={() => {
            return void inbox.loadDetail(true);
          }}
        >
          Load earlier messages
        </button>
      )}
      {inbox.threadLoading && (
        <MessagesLoading
          label="Loading conversation…"
          inline={inbox.messages.length > 0}
        />
      )}
      {inbox.threadError && (
        <div role="alert" className={styles.feedback}>
          {inbox.threadError}{" "}
          <button
            type="button"
            onClick={() => {
              return void inbox.loadDetail();
            }}
          >
            Retry conversation
          </button>
        </div>
      )}
      {!inbox.threadLoading && !inbox.threadError && !inbox.messages.length && (
        <div className={styles.firstMessage}>
          {inbox.threads.find((thread) => {
            return thread.id === inbox.selected;
          })?.active === false
            ? "No messages yet."
            : "Say hello. Your conversation starts here."}
        </div>
      )}
      <ol
        className={styles.messages}
        style={{
          minHeight:
            inbox.threadLoading && !inbox.messages.length ? 0 : undefined,
        }}
        role="log"
        aria-label="Conversation messages"
        aria-relevant="additions"
        aria-live="polite"
      >
        {inbox.messages.map((message, index) => {
          const date = message.date ? new Date(message.date) : null;

          const day = date?.toLocaleDateString("en-PH", {
            month: "long",
            day: "numeric",
            year: "numeric",
            timeZone: "Asia/Manila",
          });

          const previousDate = inbox.messages[index - 1]?.date;

          const previousDay = previousDate
            ? new Date(previousDate).toLocaleDateString("en-PH", {
                month: "long",
                day: "numeric",
                year: "numeric",
                timeZone: "Asia/Manila",
              })
            : null;

          return (
            <li
              key={message.id}
              data-message-id={message.id}
              className={styles.messageGroup}
            >
              {day && day !== previousDay && (
                <div className={styles.day}>{day}</div>
              )}
              <div className={styles.message} data-mine={message.mine}>
                {inbox.mode === "support" && (
                  <span className={styles.author}>{message.author}</span>
                )}
                <p>{message.body}</p>
                {date && (
                  <time dateTime={message.date}>
                    {date.toLocaleTimeString("en-PH", {
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone: "Asia/Manila",
                    })}
                  </time>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
