"use client";

import { useEffect, useRef, useState } from "react";
import {
  messagingRequestSchema,
  type MessagingPerson,
} from "@freshphones/contracts";
import styles from "./messaging-access.module.css";

export default function MessagingRequestForm({
  person,
  busy,
  error,
  onCancel,
  onRequest,
  onTask,
  onOpenConversation,
}: {
  person: MessagingPerson;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onRequest: (person: MessagingPerson, reason: string) => Promise<boolean>;
  onTask: (person: MessagingPerson, taskId?: string) => Promise<void>;
  onOpenConversation: (id: string) => void;
}) {
  const [reason, setReason] = useState("");

  const [submitted, setSubmitted] = useState(false);

  const validation = messagingRequestSchema.shape.reason.safeParse(reason);

  const validationError =
    submitted && !validation.success
      ? "Enter a reason with at least 10 characters (excluding surrounding spaces)."
      : null;

  const reasonField = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    reasonField.current?.focus({ preventScroll: true });
  }, []);

  if (person.blockedConversation) {
    const blocked = person.blockedConversation;

    return (
      <section className={styles.panel} aria-label="Messaging blocked">
        <strong>{person.name}</strong>
        <p role="status">
          {blocked.byMe
            ? "You blocked this conversation."
            : "This colleague blocked messaging. Only they can unblock it."}
        </p>
        <div className={styles.actions}>
          <button
            className={styles.primary}
            type="button"
            onClick={() => {
              return onOpenConversation(blocked.id);
            }}
          >
            View conversation
          </button>
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </section>
    );
  }

  return (
    <form
      className={styles.panel}
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();

        if (busy) {
          return;
        }

        setSubmitted(true);

        if (!validation.success) {
          reasonField.current?.focus({ preventScroll: true });

          return;
        }

        if (await onRequest(person, validation.data)) {
          onCancel();
        }
      }}
    >
      <strong>
        {person.role === "CEO" ? "Request escalation" : "Request access"}:{" "}
        {person.name}
      </strong>
      {!!person.tasks?.length && (
        <div className={styles.tasks}>
          {person.tasks.map((task) => {
            return (
              <button
                type="button"
                key={task.id}
                disabled={busy}
                onClick={() => {
                  return void onTask(person, task.id);
                }}
              >
                Message about {task.title}
              </button>
            );
          })}
        </div>
      )}
      <label htmlFor="messaging-access-reason">Reason for contact</label>
      <textarea
        id="messaging-access-reason"
        ref={reasonField}
        value={reason}
        onChange={(event) => {
          return setReason(event.target.value);
        }}
        aria-describedby="messaging-access-guidance messaging-access-validation"
        aria-invalid={!!validationError}
        minLength={10}
        maxLength={500}
        required
        rows={3}
      />
      <span id="messaging-access-guidance">
        Use 10–500 characters. {reason.trim().length}/500 characters.
      </span>
      {validationError && (
        <p id="messaging-access-validation" role="alert">
          {validationError}
        </p>
      )}
      <span>Messages unlock after the recipient accepts.</span>
      {error && <p role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.primary} type="submit" disabled={busy}>
          {busy ? "Sending…" : "Send request"}
        </button>
        <button type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
