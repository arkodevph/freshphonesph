"use client";

import { useEffect, useRef, useState } from "react";
import { mountCloudMascot } from "@/lib/cloud-mascot";
import styles from "./cloud-mark.module.css";

/** A live 3D character, with one shared GPU renderer and reduced-motion support. */
export function CloudMark({
  active = false,
  interactive = false,
}: {
  active?: boolean;
  interactive?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  const button = useRef<HTMLButtonElement>(null);
  const waveTimer = useRef<number | undefined>(undefined);
  const [waving, setWaving] = useState(false);

  function wave() {
    window.clearTimeout(waveTimer.current);
    setWaving(true);
    waveTimer.current = window.setTimeout(() => setWaving(false), 1100);
  }

  const activity = useRef(active);

  activity.current = active;

  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!canvas.current) {
      return;
    }

    const dispose = mountCloudMascot(
      canvas.current,
      () => {
        return activity.current;
      },
      button.current,
    );

    setReady(Boolean(dispose));

    return () => {
      window.clearTimeout(waveTimer.current);
      dispose?.();
    };
  }, [interactive]);

  const mark = (
    <span
      className={styles.mark}
      data-active={active}
      data-rendered={ready}
      aria-hidden="true"
    >
      <canvas ref={canvas} />
      <span className={styles.fallback}>
        <i />
        <i />
      </span>
    </span>
  );

  return interactive ? (
    <button
      ref={button}
      type="button"
      className={styles.companion}
      onClick={wave}
      data-waving={waving}
      aria-label="Wave to Cloud"
      title="Wave to Cloud"
    >
      {mark}
      <span className="sr-only" role="status">
        {waving ? "Cloud waves back!" : ""}
      </span>
    </button>
  ) : (
    mark
  );
}
