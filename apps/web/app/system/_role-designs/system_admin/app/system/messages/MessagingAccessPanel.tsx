"use client";

import type { MessagingAccess } from "@freshphones/contracts";
import styles from "./messaging-access.module.css";

type Action = "accept" | "decline" | "block" | "revoke" | "unblock";

export default function MessagingAccessPanel({
  access,
  busy,
  error,
  onDecide,
}: {
  access: MessagingAccess;
  busy: boolean;
  error: string | null;
  onDecide: (action: Action) => Promise<void>;
}) {
  const pending = access.state === "PENDING";

  return (
    <div
      className={styles.panel}
      aria-label="Messaging permission"
      aria-busy={busy}
    >
      <div role="status">
        {access.taskTitle
          ? `Task: ${access.taskTitle}`
          : pending
            ? access.incoming
              ? "Message request"
              : "Waiting for approval"
            : access.canSend
              ? "Messaging allowed"
              : access.state === "BLOCKED"
                ? access.blockedByMe
                  ? "You blocked this conversation."
                  : "This colleague blocked messaging. Only they can unblock it."
                : "Messaging access required"}
      </div>
      {pending && <p>{access.reason}</p>}
      <div className={styles.actions}>
        {pending && access.incoming && (
          <>
            <button
              className={styles.primary}
              disabled={busy}
              onClick={() => {
                return void onDecide("accept");
              }}
            >
              Accept
            </button>
            <button
              disabled={busy}
              onClick={() => {
                return void onDecide("decline");
              }}
            >
              Decline
            </button>
          </>
        )}
        {access.canSend && (
          <button
            disabled={busy}
            onClick={() => {
              return void onDecide("revoke");
            }}
          >
            Revoke access
          </button>
        )}
        {access.state !== "BLOCKED" && (
          <button
            disabled={busy}
            onClick={() => {
              return void onDecide("block");
            }}
          >
            Block
          </button>
        )}
        {access.blockedByMe && (
          <button
            className={styles.primary}
            disabled={busy}
            onClick={() => {
              return void onDecide("unblock");
            }}
          >
            Unblock
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
