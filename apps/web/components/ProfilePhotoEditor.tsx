"use client";

import { useEffect, useRef, useState } from "react";
import { removeMyProfilePhoto, uploadMyProfilePhoto, type Me } from "@/lib/api";
import AccountAvatar from "./AccountAvatar";
import styles from "./profile-photo-editor.module.css";

export default function ProfilePhotoEditor({
  name,
  image,
  disabled = false,
  onBusyChange,
  onChanged,
}: {
  name: string;
  image?: string | null;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onChanged?: (profile: Me) => void;
}) {
  const input = useRef<HTMLInputElement>(null);

  const chooseButton = useRef<HTMLButtonElement>(null);

  const [file, setFile] = useState<File | null>(null);

  const [preview, setPreview] = useState<string | null>(null);

  const [savedImage, setSavedImage] = useState(image ?? null);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [notice, setNotice] = useState("");

  const pending = useRef(false);

  useEffect(() => {
    setSavedImage(image ?? null);
  }, [image]);

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  function clearSelection() {
    setFile(null);

    setPreview(null);

    if (input.current) {
      input.current.value = "";
    }
  }

  function choose(selected?: File) {
    if (!selected) {
      return;
    }

    setError("");

    setNotice("");

    if (
      !["image/jpeg", "image/png", "image/webp"].includes(selected.type) ||
      selected.size < 1 ||
      selected.size > 5 * 1024 * 1024
    ) {
      setError("Choose a JPG, PNG or WebP picture, 5 MB or smaller.");

      if (input.current) {
        input.current.value = "";
      }

      return;
    }

    setFile(selected);

    setPreview(URL.createObjectURL(selected));
  }

  async function save(remove = false) {
    if (pending.current || disabled || (!remove && !file)) {
      return;
    }

    pending.current = true;

    setBusy(true);

    onBusyChange?.(true);

    setError("");

    setNotice("");

    try {
      const updated = remove
        ? await removeMyProfilePhoto()
        : await uploadMyProfilePhoto(file!);

      setSavedImage(updated.image ?? null);

      clearSelection();

      onChanged?.(updated);

      window.dispatchEvent(new Event("fp-profile-updated"));

      setNotice(remove ? "Profile picture removed." : "Profile picture saved.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not save your picture. Try again.",
      );
    } finally {
      pending.current = false;

      setBusy(false);

      onBusyChange?.(false);

      requestAnimationFrame(() => {
        return chooseButton.current?.focus();
      });
    }
  }

  return (
    <div className={styles.editor} aria-busy={busy}>
      <AccountAvatar
        name={name}
        image={preview ?? savedImage}
        className={styles.preview}
      />
      <div className={styles.controls}>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Choose profile picture"
          hidden
          disabled={busy || disabled}
          onChange={(event) => {
            return choose(event.target.files?.[0]);
          }}
        />
        <div className={styles.actions}>
          <button
            ref={chooseButton}
            type="button"
            disabled={busy || disabled}
            onClick={() => {
              return input.current?.click();
            }}
          >
            {savedImage || file ? "Change photo" : "Choose photo"}
          </button>
          {file ? (
            <>
              <button
                type="button"
                className={styles.primary}
                disabled={busy || disabled}
                onClick={() => {
                  return void save();
                }}
              >
                {busy ? "Saving…" : "Save photo"}
              </button>
              <button
                type="button"
                disabled={busy || disabled}
                onClick={() => {
                  clearSelection();

                  setError("");

                  setNotice("");

                  chooseButton.current?.focus();
                }}
              >
                Cancel
              </button>
            </>
          ) : savedImage ? (
            <button
              type="button"
              disabled={busy || disabled}
              onClick={() => {
                return void save(true);
              }}
            >
              {busy ? "Removing…" : "Remove photo"}
            </button>
          ) : null}
        </div>
        <p className={styles.hint}>
          {file
            ? "Preview · your picture will be cropped to a square."
            : "JPG, PNG or WebP · up to 5 MB"}
        </p>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <p className={styles.notice} role="status">
          {notice}
        </p>
      </div>
    </div>
  );
}
