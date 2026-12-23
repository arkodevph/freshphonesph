"use client";

import {
  loginWithPasskey,
  passkeyError,
  supportsPasskeys,
} from "@/lib/passkeys";
import { landingHref } from "@/lib/site-links";
import { publicSiteHref, type PublicSiteBase } from "@/lib/public-site-links";
import { fetchMe, login, MfaChallenge } from "@/lib/api";
import {
  roleLabels,
  roles,
  businessRoles,
  type Role,
} from "@freshphones/contracts";
import {
  ArrowRight,
  Eye,
  EyeSlash,
  Fingerprint,
  ShieldCheck,
  SpinnerGap,
  WarningCircle,
} from "@phosphor-icons/react";
import Image from "next/image";
import DoodleIcon from "@/components/DoodleIcon";
import Link from "@/components/PublicNavigationLink";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { safeSupportReturn, signInDestination } from "@/lib/support-entry";
import { tsRequest } from "@/lib/ts-api";
import { PRESENTATION_MODE } from "@/lib/presentation";
import LoginCharacters, { type CharacterMood } from "./LoginCharacters";
import styles from "./login.module.css";

const demoAccounts = [
  { label: "Owner", email: "demo@freshphones.test" },
  { label: "Finance", email: "demo.finance@freshphones.test" },
  { label: "Records", email: "demo.records@freshphones.test" },
  { label: "Customer", email: "demo.customer@freshphones.test" },
];

export default function LoginPage() {
  const router = useRouter();

  const [username, setUsername] = useState("");

  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);

  const [canUsePasskey, setCanUsePasskey] = useState(false);

  const [passkeyPending, setPasskeyPending] = useState(false);

  const [localDemo, setLocalDemo] = useState(false);

  const [demoLoading, setDemoLoading] = useState<string | null>(null);

  const [demoError, setDemoError] = useState<string | null>(null);

  const [challenge, setChallenge] = useState(false);

  const [recoveryCode, setRecoveryCode] = useState(false);

  const [code, setCode] = useState("");

  const [supportEntry, setSupportEntry] = useState(false);

  const [websiteBase, setWebsiteBase] = useState<PublicSiteBase>("");

  const websiteHref = publicSiteHref(landingHref, websiteBase);

  const [focusedField, setFocusedField] = useState<
    "username" | "password" | null
  >(null);

  const mood: CharacterMood = showPassword
    ? "private"
    : error || demoError
      ? "error"
      : loading || demoLoading
        ? "loading"
        : focusedField
          ? "typing"
          : "idle";

  useEffect(() => {
    setWebsiteBase(
      new URLSearchParams(window.location.search).get("site") === "v2"
        ? "/v2"
        : "",
    );

    setCanUsePasskey(supportsPasskeys());

    setSupportEntry(
      Boolean(
        safeSupportReturn(
          new URLSearchParams(window.location.search).get("next"),
        ),
      ),
    );

    setLocalDemo(
      process.env.NODE_ENV === "development" &&
        process.env.NEXT_PUBLIC_LOCAL_DEMO_AUTH === "true" &&
        ["localhost", "127.0.0.1", "::1", "[::1]"].includes(
          window.location.hostname,
        ),
    );
  }, []);

  async function navigateAfterSignIn(destination: string) {
    {
      const security = await tsRequest<{ enabled: boolean; required: boolean }>(
        "/auth/security",
      );

      if (security.required && !security.enabled) {
        router.push("/security");

        return;
      }
    }

    router.push(destination);
  }

  async function onDemoLogin(email: string) {
    setDemoError(null);

    setDemoLoading(email);

    try {
      await tsRequest("/auth/local-demo-login", {
        method: "POST",
        body: JSON.stringify({ email }),
      });

      const me = await fetchMe();

      await navigateAfterSignIn(
        signInDestination(
          me,
          new URLSearchParams(window.location.search).get("next"),
        ),
      );
    } catch (caughtError) {
      setDemoError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not open this local account.",
      );
    } finally {
      setDemoLoading(null);
    }
  }

  async function signIn(withPasskey: boolean) {
    setPasskeyPending(withPasskey);

    setError(null);

    setLoading(true);

    try {
      if (withPasskey) {
        await loginWithPasskey();
      } else {
        await login(username, password);
      }

      const requested = new URLSearchParams(window.location.search).get("next");

      let destination = signInDestination(null, requested);

      try {
        const me = await fetchMe();

        destination = signInDestination(me, requested);
      } catch {
        /* non-fatal: useMe() will retry */
      }

      await navigateAfterSignIn(destination);
    } catch (caughtError) {
      if (caughtError instanceof MfaChallenge) {
        setChallenge(true);

        setPassword("");

        setCode("");
      } else if (withPasskey) {
        setError(passkeyError(caughtError));
      } else {
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Sign-in failed. Check your details and try again.",
        );
      }
    } finally {
      setPasskeyPending(false);

      setLoading(false);
    }
  }

  async function verifyCode(event: React.FormEvent) {
    event.preventDefault();

    setError(null);

    setLoading(true);

    try {
      await tsRequest(`/auth/mfa/${recoveryCode ? "backup" : "verify"}`, {
        method: "POST",
        body: JSON.stringify({ code: code.trim() }),
      });

      setCode("");

      const me = await fetchMe();

      await navigateAfterSignIn(
        signInDestination(
          me,
          new URLSearchParams(window.location.search).get("next"),
        ),
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not verify the code.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function openDemo(role: Role) {
    setError(null);

    setLoading(true);

    try {
      const response = await fetch(
        PRESENTATION_MODE ? "/api/presentation-login" : "/api/demo-login",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message ?? "Could not open this workspace.");
      }

      const me = await fetchMe();

      await navigateAfterSignIn(signInDestination(me, null));
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not open this workspace.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <section className={styles.story} aria-label="Fresh Phones PH">
          <Link
            href={websiteHref}
            className={styles.brand}
            aria-label="Fresh Phones PH home"
          >
            <span className={styles.brandMark} data-landing-logo>
              <Image
                src="/brand/fresh-phones-logo.png"
                alt=""
                width={48}
                height={48}
                priority
              />
            </span>
            <strong>
              Fresh Phones <span>PH</span>
            </strong>
          </Link>
          <div className={styles.storyContent}>
            <div className={styles.storyCopy}>
              <h2>
                Good things.
                <br />
                Fresh beginnings.
              </h2>
              <p>
                Your plans, your progress, your people.
                <br />
                All together in your Fresh Phones workspace.
              </p>
            </div>
          </div>
        </section>

        <section className={styles.panel} aria-labelledby="login-title">
          <Link
            href={websiteHref}
            className={styles.backLink}
            aria-label="Back to website"
          >
            <DoodleIcon name="phone-heart" size={28} />
            <span>Back to website</span>
          </Link>
          <div className={styles.formWrap}>
            <LoginCharacters mood={mood} />
            <h1 id="login-title">
              {challenge
                ? "Verify your sign-in"
                : supportEntry
                  ? "Sign in for support"
                  : "Welcome back!"}
            </h1>
            <p className={styles.intro}>
              {supportEntry
                ? "Use your Fresh Phones PH account to start a request or follow an existing concern. We’ll bring you back to Support after sign-in."
                : PRESENTATION_MODE
                  ? "Choose a role to explore the system with fictional sample records. No account or password needed."
                  : "Your Fresh Phones workspace is waiting."}
            </p>

            {challenge ? (
              <form
                onSubmit={verifyCode}
                className={styles.form}
                aria-busy={loading}
              >
                <p>
                  {recoveryCode
                    ? "Enter one of your saved recovery codes. Each code can be used once."
                    : "Enter the six-digit code from your authenticator app."}
                </p>
                <div className={styles.field}>
                  <label htmlFor="mfa-code">
                    {recoveryCode ? "Recovery code" : "Verification code"}
                  </label>
                  <input
                    id="mfa-code"
                    autoFocus
                    required
                    autoComplete="one-time-code"
                    inputMode={recoveryCode ? "text" : "numeric"}
                    pattern={recoveryCode ? undefined : "[0-9]{6}"}
                    maxLength={40}
                    value={code}
                    onChange={(event) => {
                      return setCode(event.target.value);
                    }}
                    disabled={loading}
                  />
                </div>
                {error && (
                  <p role="alert" className={styles.error}>
                    {error}
                  </p>
                )}
                <button className={styles.submit} disabled={loading}>
                  {loading ? "Verifying…" : "Verify and sign in"}
                </button>
                <button
                  type="button"
                  className={styles.accessLink}
                  disabled={loading}
                  onClick={() => {
                    setRecoveryCode(!recoveryCode);

                    setCode("");

                    setError(null);
                  }}
                >
                  {recoveryCode
                    ? "Use authenticator app"
                    : "Use a recovery code"}
                </button>
                <button
                  type="button"
                  className={styles.accessLink}
                  disabled={loading}
                  onClick={() => {
                    setChallenge(false);

                    setCode("");

                    setError(null);
                  }}
                >
                  Back to sign in
                </button>
              </form>
            ) : PRESENTATION_MODE ? (
              error && (
                <p role="alert" className={styles.error}>
                  {error}
                </p>
              )
            ) : (
              <>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();

                    void signIn(false);
                  }}
                  className={styles.form}
                  aria-busy={loading}
                >
                  <div className={styles.field}>
                    <label htmlFor="login-username">Email or username</label>
                    <input
                      id="login-username"
                      type="text"
                      required
                      value={username}
                      onChange={(event) => {
                        setUsername(event.target.value);

                        setError(null);
                      }}
                      onFocus={() => {
                        return setFocusedField("username");
                      }}
                      onBlur={() => {
                        return setFocusedField(null);
                      }}
                      disabled={loading}
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? "login-error" : undefined}
                      placeholder="you@freshphones.ph"
                    />
                  </div>

                  <div className={styles.field}>
                    <label htmlFor="login-password">Password</label>
                    <span className={styles.passwordField}>
                      <input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(event) => {
                          setPassword(event.target.value);

                          setError(null);
                        }}
                        onFocus={() => {
                          return setFocusedField("password");
                        }}
                        onBlur={() => {
                          return setFocusedField(null);
                        }}
                        disabled={loading}
                        autoComplete="current-password"
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? "login-error" : undefined}
                        placeholder="Enter your password"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          return setShowPassword((visible) => {
                            return !visible;
                          });
                        }}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        aria-pressed={showPassword}
                        aria-controls="login-password"
                        disabled={loading}
                      >
                        {showPassword ? (
                          <EyeSlash aria-hidden="true" />
                        ) : (
                          <Eye aria-hidden="true" />
                        )}
                      </button>
                    </span>
                  </div>

                  <div className={styles.formOptions}>
                    <span className={styles.secureNote}>
                      <ShieldCheck aria-hidden="true" /> Secure sign-in
                    </span>
                    <Link href="/forgot-password" className={styles.recovery}>
                      Forgot password?
                    </Link>
                  </div>

                  {error && (
                    <div id="login-error" className={styles.error} role="alert">
                      <WarningCircle weight="fill" aria-hidden="true" />
                      <p>{error}</p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className={styles.submit}
                  >
                    {loading && !passkeyPending && (
                      <SpinnerGap
                        className={styles.spinner}
                        aria-hidden="true"
                      />
                    )}
                    {loading && !passkeyPending ? "Signing in…" : "Log in"}
                  </button>
                  {canUsePasskey && (
                    <button
                      type="button"
                      className={styles.accessLink}
                      disabled={loading}
                      onClick={() => {
                        return void signIn(true);
                      }}
                    >
                      <Fingerprint aria-hidden="true" />
                      {passkeyPending
                        ? "Waiting for your device…"
                        : "Log in with a passkey"}
                    </button>
                  )}
                  <Link
                    href="/account-access"
                    className={
                      canUsePasskey ? styles.accountHelp : styles.accessLink
                    }
                  >
                    Need your account details? <ArrowRight aria-hidden="true" />
                  </Link>
                </form>

                {localDemo && (
                  <section
                    className="login-demo"
                    aria-labelledby="login-demo-title"
                  >
                    <h2 id="login-demo-title">Choose a demo account</h2>
                    <p>
                      Sign in to a seeded local role. These accounts are
                      available only on this machine.
                    </p>
                    <div className="login-demo-grid">
                      {demoAccounts.map((account) => {
                        return (
                          <button
                            key={account.email}
                            type="button"
                            disabled={loading || Boolean(demoLoading)}
                            onClick={() => {
                              return onDemoLogin(account.email);
                            }}
                          >
                            <strong>
                              {demoLoading === account.email
                                ? "Opening…"
                                : account.label}
                            </strong>
                            <span>{account.email}</span>
                          </button>
                        );
                      })}
                    </div>
                    {demoError && (
                      <p className="login-demo-error" role="alert">
                        {demoError}
                      </p>
                    )}
                  </section>
                )}
              </>
            )}

            {(PRESENTATION_MODE ||
              process.env.NODE_ENV === "development" ||
              process.env.NEXT_PUBLIC_LOCAL_PREVIEW === "true") &&
              !challenge && (
                <details
                  className={styles.demo}
                  open={PRESENTATION_MODE || undefined}
                >
                  <summary>Preview a workspace</summary>
                  <p>One-click preview. No password needed.</p>
                  <div className={styles.demoRoles}>
                    {roles
                      .filter((role) => {
                        return (
                          businessRoles.includes(role) || role === "ANALYTICS"
                        );
                      })
                      .map((role) => {
                        return (
                          <button
                            key={role}
                            type="button"
                            disabled={loading}
                            onClick={() => {
                              return openDemo(role);
                            }}
                          >
                            {roleLabels[role]} <ArrowRight aria-hidden="true" />
                          </button>
                        );
                      })}
                  </div>
                </details>
              )}

            <p className={styles.helpLinks}>
              <Link href={publicSiteHref("/support#contact", websiteBase)}>
                Need help signing in?
              </Link>
            </p>
            <p className={styles.legalLinks}>
              Review the{" "}
              <Link href={publicSiteHref("/privacy/customer", websiteBase)}>
                customer privacy notice
              </Link>
              ,{" "}
              <Link href={publicSiteHref("/privacy/employee", websiteBase)}>
                employee privacy notice
              </Link>{" "}
              and{" "}
              <Link href={publicSiteHref("/terms", websiteBase)}>
                portal terms
              </Link>
              .
            </p>
          </div>
          <p className={styles.footer}>
            <strong>One login. Your own workspace.</strong>Secure access for
            customers and the Fresh Phones team.
          </p>
        </section>
      </div>
    </main>
  );
}
