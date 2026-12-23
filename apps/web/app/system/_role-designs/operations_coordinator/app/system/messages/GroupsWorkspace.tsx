"use client";

import MessagesLoading from "@/app/system/_role-designs/operations_coordinator/components/MessagesLoading";
import { useEffect, useRef, useState } from "react";
import { useMe } from "@/lib/useMe";
import { groupMessageSchema } from "@freshphones/contracts";
import { useSpringDialog } from "@/lib/useSpringDialog";
import { useMessagingGroups } from "@/lib/useMessagingGroups";
import CreateGroupForm from "./CreateGroupForm";
import styles from "./groups.module.css";

export default function GroupsWorkspace({
  onBack,
  enabled,
}: {
  onBack: () => void;
  enabled: boolean;
}) {
  const me = useMe();

  const inbox = useMessagingGroups(enabled);

  const [creating, setCreating] = useState(false);

  const [formVersion, setFormVersion] = useState(0);

  const [formError, setFormError] = useState<string | null>(null);

  const dialog = useRef<HTMLDialogElement>(null);

  const scroll = useRef<HTMLDivElement>(null);

  const latest = useRef("");

  const group = inbox.groups.find((row) => {
    return row.id === inbox.selected;
  });

  const leader =
    !!me && ["CEO", "SYSTEM_ADMIN"].includes(me.role?.toUpperCase() ?? "");

  useSpringDialog(dialog, creating, () => {
    return setFormVersion((value) => {
      return value + 1;
    });
  });

  useEffect(() => {
    const last = inbox.messages.at(-1)?.id ?? "";

    if (latest.current !== last && scroll.current) {
      scroll.current.scrollTop = scroll.current.scrollHeight;
    }

    latest.current = last;
  }, [inbox.messages]);

  useEffect(() => {
    setFormError(null);
  }, [inbox.selected]);

  const share = inbox.draft?.share;

  return (
    <div className={styles.workspace} data-group-selected={!!inbox.selected}>
      <section className={styles.rail} aria-label="Message groups">
        <header>
          <h2>Groups</h2>
          <button type="button" onClick={onBack}>
            Team chats
          </button>
        </header>
        <p className={styles.intro}>
          Important updates, tasks and shared information.
        </p>
        {leader && (
          <button
            className={styles.newGroup}
            type="button"
            onClick={() => {
              return setCreating(true);
            }}
          >
            Create group
          </button>
        )}
        {inbox.error && (
          <p className={styles.feedback} role="alert">
            {inbox.error}{" "}
            <button
              type="button"
              onClick={() => {
                return void inbox.load();
              }}
            >
              Retry groups
            </button>
          </p>
        )}
        {inbox.loading && (
          <MessagesLoading
            label="Loading groups…"
            inline={inbox.groups.length > 0}
          />
        )}
        <div className={styles.groupList}>
          {inbox.groups.map((row) => {
            return (
              <button
                className={styles.group}
                aria-current={row.id === inbox.selected ? "true" : undefined}
                type="button"
                key={row.id}
                onClick={() => {
                  return inbox.select(row.id);
                }}
              >
                <strong>
                  {row.name}
                  {row.unread > 0 ? ` (${row.unread} unread)` : ""}
                </strong>
                <span>
                  {row.lastMessage?.important ? "Important · " : ""}
                  {row.lastMessage?.body ??
                    `${row.members.length} members · No updates yet`}
                </span>
              </button>
            );
          })}
        </div>
        {!inbox.loading && !inbox.error && !inbox.groups.length && (
          <p className={styles.feedback}>
            {leader
              ? "Create a group to share your first update."
              : "Groups you are added to will appear here."}
          </p>
        )}
      </section>
      <section className={styles.pane} aria-label="Group updates">
        {inbox.selected ? (
          <>
            <header>
              <button
                type="button"
                className={styles.mobileBack}
                onClick={() => {
                  return inbox.select(null);
                }}
              >
                Back to groups
              </button>
              <div>
                <h2>{group?.name ?? "Group"}</h2>
                <p>
                  {group?.members.length ?? "…"} members · Admin and CEO updates
                </p>
              </div>
            </header>
            {group && (
              <details className={styles.members}>
                <summary>View group members</summary>
                <p>
                  {group.members
                    .map((member) => {
                      return member.name;
                    })
                    .join(", ")}
                </p>
              </details>
            )}
            {inbox.historyError && (
              <p role="alert" className={styles.feedback}>
                {inbox.historyError}{" "}
                <button
                  type="button"
                  onClick={() => {
                    return void inbox.history(inbox.selected!);
                  }}
                >
                  Retry updates
                </button>
              </p>
            )}
            <div
              ref={scroll}
              className={styles.history}
              role="log"
              aria-label="Group message history"
              aria-busy={inbox.historyLoading}
            >
              {inbox.before && (
                <button
                  type="button"
                  disabled={inbox.historyLoading}
                  onClick={() => {
                    return void inbox.history(inbox.selected!, inbox.before!);
                  }}
                >
                  Load earlier updates
                </button>
              )}
              {inbox.historyLoading && (
                <MessagesLoading
                  label="Loading updates…"
                  inline={inbox.messages.length > 0}
                />
              )}
              {inbox.messages.map((message) => {
                return (
                  <article
                    key={message.id}
                    className={styles.message}
                    data-message-id={message.id}
                  >
                    <div className={styles.messageMeta}>
                      <strong>{message.sender.name}</strong>
                      <time dateTime={message.createdAt}>
                        {new Date(message.createdAt).toLocaleString("en-PH", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </time>
                    </div>
                    {message.important && (
                      <strong className={styles.important}>Important</strong>
                    )}
                    <p>{message.body}</p>
                    {message.share && (
                      <a
                        className={styles.share}
                        href={message.share.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {message.share.title} ↗
                      </a>
                    )}
                  </article>
                );
              })}
              {!inbox.historyLoading &&
                !inbox.historyError &&
                !inbox.messages.length && <p>No updates yet.</p>}
            </div>
            {group?.canPublish ? (
              <form
                className={styles.composer}
                onSubmit={async (event) => {
                  event.preventDefault();

                  if (!inbox.draft) {
                    setFormError("Write an update first.");

                    return;
                  }

                  const result = groupMessageSchema.safeParse(inbox.draft);

                  if (!result.success) {
                    setFormError(
                      result.error.issues[0]?.message ??
                        "Check your update and shared link.",
                    );

                    return;
                  }

                  setFormError(null);

                  await inbox.send();
                }}
              >
                <label htmlFor="group-body">Write a group update</label>
                <textarea
                  id="group-body"
                  rows={3}
                  required
                  maxLength={5000}
                  value={inbox.draft?.body ?? ""}
                  disabled={inbox.sending}
                  onChange={(event) => {
                    return inbox.edit({ body: event.target.value });
                  }}
                />
                <div className={styles.actions}>
                  <label>
                    <input
                      type="checkbox"
                      checked={inbox.draft?.important ?? false}
                      disabled={inbox.sending}
                      onChange={(event) => {
                        return inbox.edit({ important: event.target.checked });
                      }}
                    />{" "}
                    Mark as important
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={!!share}
                      disabled={inbox.sending}
                      onChange={(event) => {
                        return inbox.edit({
                          share: event.target.checked
                            ? { title: "", url: "" }
                            : undefined,
                        });
                      }}
                    />{" "}
                    Attach a task or share link
                  </label>
                </div>
                {share && (
                  <div className={styles.shareFields}>
                    <label>
                      Link title
                      <input
                        required
                        maxLength={120}
                        value={share.title}
                        disabled={inbox.sending}
                        onChange={(event) => {
                          return inbox.edit({
                            share: { ...share, title: event.target.value },
                          });
                        }}
                      />
                    </label>
                    <label>
                      Task or share URL
                      <input
                        required
                        maxLength={2000}
                        placeholder="https://… or /system/…"
                        value={share.url}
                        disabled={inbox.sending}
                        onChange={(event) => {
                          return inbox.edit({
                            share: { ...share, url: event.target.value },
                          });
                        }}
                      />
                    </label>
                  </div>
                )}
                {(formError || inbox.sendError) && (
                  <p role="alert">
                    {formError ?? inbox.sendError} Your draft is retained.
                  </p>
                )}
                <div className={styles.actions}>
                  <span>Visible to everyone in this group</span>
                  <button
                    type="submit"
                    disabled={
                      inbox.sending ||
                      inbox.historyLoading ||
                      !!inbox.historyError
                    }
                  >
                    {inbox.sending ? "Publishing…" : "Publish update"}
                  </button>
                </div>
              </form>
            ) : (
              <p className={styles.readOnly}>
                Only admins and the CEO can publish updates to this group.
              </p>
            )}
          </>
        ) : (
          <div className={styles.empty}>
            <h2>Keep the team informed</h2>
            <p>Select a group to read important updates and shared tasks.</p>
          </div>
        )}
      </section>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-label="Create a group"
        onClose={() => {
          return setCreating(false);
        }}
        onCancel={(event) => {
          event.preventDefault();

          setCreating(false);
        }}
      >
        <CreateGroupForm
          key={formVersion}
          onCancel={() => {
            return setCreating(false);
          }}
          onCreated={(id) => {
            setCreating(false);

            inbox.select(id);

            void inbox.load();
          }}
        />
      </dialog>
    </div>
  );
}
