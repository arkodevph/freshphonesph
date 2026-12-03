"use client";

import { useState } from "react";
import Image from "next/image";
import { Pause, Play } from "@phosphor-icons/react";
import styles from "./release-status-card.module.css";

export default function ReleaseTruck({ animate }: { animate: boolean }) {
  const [paused, setPaused] = useState(false);

  return (
    <div className={styles.illustration}>
      <picture aria-hidden="true">
        <source
          media="(prefers-reduced-motion: reduce)"
          srcSet="/brand/release/truck-still.webp"
        />
        <Image
          src={
            animate && !paused
              ? "/brand/release/truck-loop.webp"
              : "/brand/release/truck-still.webp"
          }
          alt=""
          width={660}
          height={420}
          unoptimized
          className={styles.truckRender}
        />
      </picture>
      {animate && (
        <button
          type="button"
          className={styles.motionToggle}
          aria-label={paused ? "Play truck animation" : "Pause truck animation"}
          onClick={() => {
            setPaused((value) => {
              return !value;
            });
          }}
        >
          {paused ? <Play weight="fill" /> : <Pause weight="fill" />}
        </button>
      )}
    </div>
  );
}
