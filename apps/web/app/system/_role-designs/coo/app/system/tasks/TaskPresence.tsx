"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTaskPresence } from "@/lib/useTaskPresence";
import WorkspacePopover from "../../../components/WorkspacePopover";
import styles from "./task-presence.module.css";

export default function TaskPresence({
  taskId,
  editable,
}: {
  taskId: string;
  editable: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);

  const button = useRef<HTMLButtonElement>(null);

  const [open, setOpen] = useState(false);

  const id = useId();

  const snapshot = useTaskPresence(taskId, host, editable);

  const people = snapshot?.participants ?? [];

  const editors = people.filter((person) => {
    return person.state === "editing";
  }).length;

  const summary = editors ? `${editors} editing` : `${people.length} viewing`;

  useEffect(() => {
    if (!open) {
      return;
    }

    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !host.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();

        event.stopPropagation();

        setOpen(false);

        button.current?.focus({ preventScroll: true });
      }
    };

    document.addEventListener("pointerdown", outside);

    document.addEventListener("keydown", escape, true);

    return () => {
      document.removeEventListener("pointerdown", outside);

      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);

  function avatar(person: (typeof people)[number]) {
    return (
      <span className={styles.avatar} aria-hidden="true">
        {person.name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((word) => {
            return word[0];
          })
          .join("")}
        {person.image && (
          <img
            src={person.image}
            alt=""
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        )}
      </span>
    );
  }

  return (
    <div ref={host} className={styles.root} data-task-presence>
      {!snapshot || !snapshot.available ? (
        <span className={styles.unavailable} role="status">
          {snapshot ? "Presence unavailable" : "Connecting…"}
        </span>
      ) : (
        <>
          <button
            ref={button}
            type="button"
            className={styles.trigger}
            aria-label={`People on this task: ${people.length}, ${summary}`}
            aria-expanded={open}
            aria-controls={id}
            title={people
              .map((person) => {
                return `${person.name}${person.self ? " (you)" : ""} · ${person.state === "editing" ? "Editing" : "Viewing"}`;
              })
              .join("\n")}
            onClick={() => {
              setOpen((value) => {
                return !value;
              });
            }}
          >
            <span className={styles.stack}>
              {people.slice(0, 3).map((person) => {
                return <span key={person.id}>{avatar(person)}</span>;
              })}
              {people.length > 3 && (
                <span className={styles.extra}>+{people.length - 3}</span>
              )}
            </span>
            <span className={styles.summary}>{summary}</span>
          </button>
          <WorkspacePopover
            open={open}
            id={id}
            className={styles.popover}
            aria-label="People on this task"
          >
            <ul className={styles.people}>
              {people.map((person) => {
                return (
                  <li key={person.id} data-presence-state={person.state}>
                    {avatar(person)}
                    <span className={styles.identity}>
                      <strong>
                        {person.name}
                        {person.self ? " (you)" : ""}
                      </strong>
                      <span>
                        {person.state === "editing" ? "Editing" : "Viewing"}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </WorkspacePopover>
        </>
      )}
    </div>
  );
}
