"use client";

import { Fingerprint } from "@phosphor-icons/react";
import { useEffect, useState, type FormEvent } from "react";
import {
  passkeyError,
  passkeyRequest,
  registerPasskey,
  supportsPasskeys,
} from "@/lib/passkeys";
import { tsRequest } from "@/lib/ts-api";
import styles from "./security.module.css";

type Passkey = { id: string; name: string | null; createdAt: string };

type Action = { type: "add" } | { type: "rename" | "delete"; key: Passkey };

export default function Passkeys({ busy }: { busy: boolean }) {
  const [keys, setKeys] = useState<Passkey[] | null>(null);

  const [supported, setSupported] = useState(false);

  const [action, setAction] = useState<Action | null>(null);

  const [name, setName] = useState("");

  const [pending, setPending] = useState(false);

  const [error, setError] = useState("");

  const [notice, setNotice] = useState("");

  const disabled = busy || pending;

  async function load() {
    setError("");

    try {
      setKeys(await tsRequest<Passkey[]>("/auth/passkeys"));
    } catch (caught) {
      setKeys(null);

      setError(
        caught instanceof Error ? caught.message : "Couldn’t load passkeys.",
      );
    }
  }

  useEffect(() => {
    setSupported(supportsPasskeys());

    void load();

    if (window.location.hash === "#passkeys") {
      document.getElementById("passkeys")?.scrollIntoView();
    }
  }, []);

  function edit(next: Action | null) {
    setAction(next);

    setName(next?.type === "rename" ? (next.key.name ?? "") : "");

    setError("");

    setNotice("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (!action || disabled) {
      return;
    }

    setPending(true);

    setError("");

    try {
      if (action.type === "add") {
        await registerPasskey(name.trim());

        setNotice("Passkey added.");
      } else if (action.type === "rename") {
        await passkeyRequest("rename", {
          id: action.key.id,
          name: name.trim(),
        });

        setNotice("Passkey renamed.");
      } else {
        await passkeyRequest("delete", { id: action.key.id });

        setNotice("Passkey removed from your account.");
      }

      setAction(null);

      await load();
    } catch (caught) {
      setError(passkeyError(caught, action.type === "add"));
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      id="passkeys"
      className={styles.card}
      aria-labelledby="passkeys-title"
    >
      <div className={styles.sectionIntro}>
        <div className={styles.cardHeading}>
          <span className={styles.sectionIcon}>
            <Fingerprint aria-hidden="true" />
          </span>
          <h2 id="passkeys-title">Passkeys</h2>
        </div>
        <p>
          Sign in with your fingerprint, face or device PIN. You can still use
          your password.
        </p>
      </div>
      <div className={styles.sectionBody}>
        {notice && <p role="status">{notice}</p>}
        {error && (
          <div role="alert" className={styles.error}>
            {error}{" "}
            {!keys && (
              <button
                onClick={() => {
                  return void load();
                }}
              >
                Retry
              </button>
            )}
          </div>
        )}
        {!keys && !error && <p role="status">Loading passkeys…</p>}
        {keys && !action && (
          <>
            {supported ? (
              <button
                disabled={disabled}
                onClick={() => {
                  return edit({ type: "add" });
                }}
              >
                Add passkey
              </button>
            ) : (
              <p>
                Use a browser with passkey support over HTTPS to add a passkey.
              </p>
            )}
            {keys.length > 0 && (
              <ul className={styles.sessions}>
                {keys.map((key) => {
                  return (
                    <li key={key.id} className={styles.passkeyRow}>
                      <div className={styles.sessionIdentity}>
                        <div>
                          <strong>{key.name || "Unnamed passkey"}</strong>
                          <p>
                            Added {new Date(key.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className={styles.actions}>
                        <button
                          disabled={disabled}
                          onClick={() => {
                            return edit({ type: "rename", key });
                          }}
                        >
                          Rename
                        </button>
                        <button
                          disabled={disabled}
                          className={styles.dangerButton}
                          onClick={() => {
                            return edit({ type: "delete", key });
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
        {action && (
          <form onSubmit={submit}>
            {action.type === "delete" ? (
              <p className={styles.passkeyWarning}>
                Remove “{action.key.name || "Unnamed passkey"}”? It will no
                longer work for this account. A copy may remain on your device.
              </p>
            ) : (
              <label>
                Passkey name
                <input
                  autoFocus
                  required
                  maxLength={64}
                  value={name}
                  disabled={disabled}
                  placeholder="Work laptop"
                  onChange={(event) => {
                    return setName(event.target.value);
                  }}
                />
              </label>
            )}
            <div className={styles.actions}>
              <button
                type="submit"
                className={
                  action.type === "delete"
                    ? styles.dangerButton
                    : styles.primaryButton
                }
                disabled={
                  disabled || (action.type !== "delete" && !name.trim())
                }
              >
                {pending
                  ? "Working…"
                  : action.type === "delete"
                    ? "Remove passkey"
                    : action.type === "add"
                      ? "Create passkey"
                      : "Save name"}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  return edit(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
