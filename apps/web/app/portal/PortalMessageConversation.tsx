"use client";

import { useLayoutEffect, useRef } from "react";
import type { SupportCaseDetail } from "@/lib/api";
import styles from "./portal-messages.module.css";

export default function PortalMessageConversation({
  detail,
  loading,
}: {
  detail: SupportCaseDetail | null;
  loading: boolean;
}) {
  const node = useRef<HTMLDivElement>(null);

  const follow = useRef(true);

  const last = detail?.messages.at(-1)?.id;

  useLayoutEffect(() => {
    follow.current = true;
  }, [detail?.id]);

  useLayoutEffect(() => {
    if (
      node.current &&
      (follow.current || detail?.messages.at(-1)?.author_type === "customer")
    ) {
      follow.current = true;

      node.current.scrollTop = node.current.scrollHeight;
    }
  }, [detail?.id, last]);

  useLayoutEffect(() => {
    const element = node.current;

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
      ref={node}
      className={styles.history}
      onScroll={(event) => {
        const element = event.currentTarget;

        follow.current =
          element.scrollHeight - element.scrollTop - element.clientHeight < 80;
      }}
    >
      {loading && (
        <p role="status" className={styles.loading}>
          <i />
          Loading conversation…
        </p>
      )}
      {!loading && !detail && (
        <p role="alert">
          Could not load this conversation. Go back and open it again to retry.
        </p>
      )}
      {detail && (
        <ol
          role="log"
          aria-label="Support messages"
          aria-live="polite"
          aria-relevant="additions"
          className={styles.messages}
        >
          <li className={styles.messageGroup}>
            <div className={styles.message} data-mine="true">
              <span className={styles.author}>
                Your request · {detail.category}
              </span>
              <p>{detail.description}</p>
            </div>
          </li>
          {detail.messages.map((message) => {
            return (
              <li className={styles.messageGroup} key={message.id}>
                <div
                  className={styles.message}
                  data-mine={message.author_type === "customer"}
                >
                  <span className={styles.author}>
                    {message.author_type === "customer"
                      ? "You"
                      : "Customer Service"}
                  </span>
                  <p>{message.body}</p>
                  <time dateTime={message.created_at}>
                    {new Date(message.created_at).toLocaleString("en-PH", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone: "Asia/Manila",
                    })}
                  </time>
                </div>
              </li>
            );
          })}
          {detail.resolution && (
            <li className={styles.feedback}>
              <strong>Resolution</strong>
              <p>{detail.resolution}</p>
            </li>
          )}
        </ol>
      )}
    </div>
  );
}
