"use client";

import Link from "next/link";
import {
  Check,
  Desktop,
  Moon,
  Sun,
  ShieldCheck,
  UserCircle,
  SlidersHorizontal,
  Key,
  Devices,
  Fingerprint,
} from "@phosphor-icons/react";
import WorkspaceProgress from "@/components/WorkspaceProgress";
import ProfilePhotoEditor from "@/components/ProfilePhotoEditor";
import { useProfileSettings } from "./useProfileSettings";
import styles from "./settings.module.css";

export default function PersonalSettingsPage() {
  const state = useProfileSettings();

  const {
    me,
    name,
    setName,
    busy,
    setBusy,
    error,
    notice,
    save,
    theme,
    changeTheme,
    security,
    securityError,
  } = state;

  if (!me) {
    return <WorkspaceProgress label="Loading your profile" />;
  }

  const role =
    me.role?.replaceAll("_", " ").replace(/\b\w/g, (letter) => {
      return letter.toUpperCase();
    }) ?? "Staff";

  return (
    <div className={styles.page}>
      <aside className={styles.navigation}>
        <p>MY ACCOUNT</p>
        <nav aria-label="Personal settings">
          <a href="#profile">
            <UserCircle /> Profile
          </a>
          <a href="#appearance">
            <SlidersHorizontal /> Appearance
          </a>
          <a href="#security">
            <ShieldCheck /> Security
          </a>
        </nav>
        <Link href="/system" className={styles.returnLink}>
          Back to workspace
        </Link>
      </aside>
      <div className={styles.content}>
        <section id="profile" className={styles.section}>
          <header>
            <h1>Profile</h1>
            <p>Your identity in Fresh Phones.</p>
          </header>
          <div className={styles.identity}>
            <div>
              <strong>{me.full_name}</strong>
              <span>{role}</span>
            </div>
            <span className={styles.staffLabel}>Staff account</span>
          </div>
          <div className={styles.photoEditor}>
            <ProfilePhotoEditor
              name={me.full_name}
              image={me.image}
              disabled={
                busy || (!!security && security.required && !security.enabled)
              }
              onBusyChange={setBusy}
            />
          </div>
          <form onSubmit={save}>
            <label htmlFor="profile-name">Full name</label>
            <input
              id="profile-name"
              name="name"
              autoComplete="name"
              required
              maxLength={100}
              value={name}
              disabled={busy}
              aria-invalid={!!error}
              aria-describedby={error ? "profile-error" : undefined}
              onChange={(event) => {
                return setName(event.target.value);
              }}
            />
            <div className={styles.detailRow}>
              <div>
                <strong>Email address</strong>
                <span>{me.email}</span>
              </div>
              <small>Managed by your administrator</small>
            </div>
            <div className={styles.detailRow}>
              <div>
                <strong>Workspace access</strong>
                <span>{role}</span>
              </div>
              <small>Managed by your administrator</small>
            </div>
            <div className={styles.saveRow}>
              <div aria-live="polite">
                {notice && (
                  <span className={styles.saved}>
                    <Check />
                    {notice}
                  </span>
                )}
              </div>
              <button
                type="submit"
                className={styles.primary}
                disabled={busy || name.trim() === me.full_name}
              >
                {busy ? "Saving…" : "Save changes"}
              </button>
            </div>
            {error && (
              <p id="profile-error" className={styles.error} role="alert">
                {error}
              </p>
            )}
          </form>
        </section>
        <section id="appearance" className={styles.section}>
          <header>
            <h2>Appearance</h2>
            <p>Choose how your workspace looks on this browser.</p>
          </header>
          <div
            className={styles.themes}
            role="group"
            aria-label="Workspace theme"
          >
            {(["light", "dark"] as const).map((value) => {
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={theme === value}
                  onClick={() => {
                    return changeTheme(value);
                  }}
                >
                  <span
                    className={styles.themePreview}
                    data-theme={value}
                    aria-hidden="true"
                  >
                    <i />
                    <span>
                      <b />
                      <b />
                      <b />
                    </span>
                  </span>
                  <span className={styles.themeLabel}>
                    {value === "dark" ? <Moon /> : <Sun />}
                    {value === "dark" ? "Dark" : "Light"}
                    {theme === value && (
                      <Check className={styles.selectedCheck} />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
        <section id="security" className={styles.section}>
          <header>
            <h2>Security</h2>
          </header>
          <div className={styles.securityRow}>
            <Key />
            <div>
              <strong>Password</strong>
              <span>Change your password and sign out other sessions.</span>
            </div>
            <Link href="/security">Change password</Link>
          </div>
          <div className={styles.securityRow}>
            <ShieldCheck />
            <div>
              <strong>Two-factor authentication</strong>
              <span>
                {security
                  ? security.enabled
                    ? "Enabled"
                    : security.required
                      ? "Setup required"
                      : "Not enabled"
                  : securityError
                    ? "Status unavailable"
                    : "Checking…"}
              </span>
            </div>
            <Link href="/security">Manage</Link>
          </div>
          <div className={styles.securityRow}>
            <Fingerprint />
            <div>
              <strong>Passkeys</strong>
              <span>Sign in with your device’s screen lock.</span>
            </div>
            <Link href="/security#passkeys">Manage passkeys</Link>
          </div>
          <div className={styles.securityRow}>
            <Devices />
            <div>
              <strong>Active sessions</strong>
              <span>
                {security
                  ? `${security.sessions.length} signed-in ${security.sessions.length === 1 ? "session" : "sessions"}`
                  : securityError
                    ? "Status unavailable"
                    : "Checking…"}
              </span>
            </div>
            <Link href="/security">Review sessions</Link>
          </div>
        </section>
        <footer className={styles.footer}>
          <Desktop />
          <span>Preferences apply to this browser.</span>
          <Link href="/privacy/employee">Employee privacy notice</Link>
        </footer>
      </div>
    </div>
  );
}
