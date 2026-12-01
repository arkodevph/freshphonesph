"use client";

import { useEffect, useState, type FormEvent } from "react";
import { updateMyProfile } from "@/lib/api";
import { useMe } from "@/lib/useMe";
import { tsRequest } from "@/lib/ts-api";

export function useProfileSettings() {
  const me = useMe();

  const [name, setName] = useState(me?.full_name ?? "");

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [notice, setNotice] = useState("");

  const [theme, setTheme] = useState<"light" | "dark">("light");

  const [security, setSecurity] = useState<{
    enabled: boolean;
    required: boolean;
    sessions: unknown[];
  } | null>(null);

  const [securityError, setSecurityError] = useState(false);

  useEffect(() => {
    setName(me?.full_name ?? "");
  }, [me?.full_name]);

  useEffect(() => {
    const sync = () => {
      return setTheme(
        document.documentElement.dataset.systemTheme === "dark"
          ? "dark"
          : "light",
      );
    };

    sync();

    const observer = new MutationObserver(sync);

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-system-theme"],
    });

    let active = true;

    tsRequest<{ enabled: boolean; required: boolean; sessions: unknown[] }>(
      "/auth/security",
    )
      .then((value) => {
        if (active) {
          setSecurity(value);
        }
      })
      .catch(() => {
        if (active) {
          setSecurityError(true);
        }
      });

    return () => {
      active = false;

      observer.disconnect();
    };
  }, []);

  function changeTheme(value: "light" | "dark") {
    document.documentElement.dataset.systemTheme = value;

    localStorage.setItem("freshphones-system-theme", value);

    setTheme(value);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy) {
      return;
    }

    setNotice("");

    setError("");

    if (!name.trim()) {
      setError("Enter your full name.");

      return;
    }

    setBusy(true);

    try {
      const updated = await updateMyProfile(name.trim());

      setName(updated.full_name);

      window.dispatchEvent(new Event("fp-profile-updated"));

      setNotice("Profile saved.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not save your profile. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return {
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
  };
}
