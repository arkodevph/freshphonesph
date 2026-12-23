"use client";

import { useEffect, useRef, useState } from "react";
import type { MessagingPerson } from "@freshphones/contracts";
import { messagingApi } from "@/lib/messaging-api";
import { messagingGroupsApi } from "@/lib/messaging-groups-api";
import styles from "./groups.module.css";

export default function CreateGroupForm({
  onCreated,
  onCancel,
}: {
  onCreated: (id: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");

  const [query, setQuery] = useState("");

  const [people, setPeople] = useState<MessagingPerson[]>([]);

  const [selected, setSelected] = useState<Record<string, MessagingPerson>>({});

  const [busy, setBusy] = useState(false);

  const pending = useRef(false);

  const [error, setError] = useState<string | null>(null);

  const [peopleError, setPeopleError] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);

  const title = useRef<HTMLInputElement>(null);

  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    let current = true;

    setLoading(true);

    const timer = setTimeout(() => {
      void messagingApi
        .people(query)
        .then((rows) => {
          if (current) {
            setPeople(rows);

            setPeopleError(null);
          }
        })
        .catch((error: unknown) => {
          if (current) {
            setPeopleError(
              error instanceof Error
                ? error.message
                : "Could not find colleagues.",
            );
          }
        })
        .finally(() => {
          if (current) {
            setLoading(false);
          }
        });
    }, 200);

    return () => {
      current = false;

      clearTimeout(timer);
    };
  }, [query]);

  return (
    <form
      className={styles.create}
      onSubmit={async (event) => {
        event.preventDefault();

        if (pending.current) {
          return;
        }

        if (!name.trim() || !Object.keys(selected).length) {
          setError("Name the group and choose at least one colleague.");

          return;
        }

        pending.current = true;

        setBusy(true);

        setError(null);

        try {
          const group = await messagingGroupsApi.create({
            name: name.trim(),
            memberIds: Object.keys(selected),
          });

          onCreated(group.id);
        } catch (error) {
          setError(
            error instanceof Error
              ? error.message
              : "Could not create the group. Your choices are retained.",
          );
        } finally {
          pending.current = false;

          setBusy(false);
        }
      }}
    >
      <h3>Create a group</h3>
      <p>Admins and the CEO publish updates. Selected staff can read them.</p>
      <label htmlFor="group-name">Group name</label>
      <input
        ref={title}
        id="group-name"
        value={name}
        maxLength={100}
        required
        disabled={busy}
        onChange={(event) => {
          return setName(event.target.value);
        }}
      />
      <label htmlFor="group-people">Find colleagues</label>
      <input
        id="group-people"
        value={query}
        disabled={busy}
        onChange={(event) => {
          return setQuery(event.target.value);
        }}
        placeholder="Search by name"
      />
      <p>
        {Object.keys(selected).length}/100 selected · You are included
        automatically.
      </p>
      <div className={styles.chosen}>
        {Object.values(selected).map((person) => {
          return (
            <button
              key={person.id}
              type="button"
              disabled={busy}
              onClick={() => {
                return setSelected((rows) => {
                  const next = { ...rows };

                  delete next[person.id];

                  return next;
                });
              }}
            >
              Remove {person.name} ×
            </button>
          );
        })}
      </div>
      {peopleError && <p role="alert">{peopleError}</p>}
      <div className={styles.people} aria-busy={loading}>
        {loading ? (
          <p role="status">Finding colleagues…</p>
        ) : (
          people.map((person) => {
            return (
              <label key={person.id} className={styles.person}>
                <input
                  type="checkbox"
                  aria-label={`${person.name} (${person.role.replaceAll("_", " ").toLowerCase()})`}
                  checked={!!selected[person.id]}
                  disabled={
                    busy ||
                    (!selected[person.id] &&
                      Object.keys(selected).length >= 100)
                  }
                  onChange={(event) => {
                    const checked = event.target.checked;

                    setSelected((rows) => {
                      const next = { ...rows };

                      if (checked) {
                        next[person.id] = person;
                      } else {
                        delete next[person.id];
                      }

                      return next;
                    });
                  }}
                />
                <span>
                  {person.name}
                  <small>
                    {person.role.replaceAll("_", " ").toLowerCase()}
                  </small>
                </span>
              </label>
            );
          })
        )}
        {!loading && !peopleError && !people.length && (
          <p>No colleagues found. Try another name.</p>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className={styles.actions}>
        <button type="submit" disabled={busy}>
          {busy ? "Creating…" : "Create group"}
        </button>
        <button type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
