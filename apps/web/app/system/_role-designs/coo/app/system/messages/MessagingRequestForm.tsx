"use client";

import { useEffect, useRef, useState } from "react";
import type { MessagingPerson } from "@freshphones/contracts";
import styles from "./messaging-access.module.css";

export default function MessagingRequestForm({
  person,
  busy,
  error,
  onCancel,
  onRequest,
  onTask,
}: {
  person: MessagingPerson;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onRequest: (person: MessagingPerson, reason: string) => Promise<boolean>;
  onTask: (person: MessagingPerson, taskId?: string) => Promise<void>;
}) {
  const [reason, setReason] = useState("");

  const reasonField = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    reasonField.current?.focus({ preventScroll: true });
  }, []);

  return (
    <form
      className={styles.panel}
      onSubmit={async (event) => {
        event.preventDefault();

        if (await onRequest(person, reason)) {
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
        minLength={10}
        maxLength={500}
        required
        rows={3}
      />
      <span>Messages unlock after the recipient accepts.</span>
      {error && <p role="alert">{error}</p>}
      <div className={styles.actions}>
        <button type="submit" disabled={busy || reason.trim().length < 10}>
          {busy ? "Sending…" : "Send request"}
        </button>
        <button type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
