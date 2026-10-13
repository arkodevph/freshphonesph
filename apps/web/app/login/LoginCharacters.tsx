"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import styles from "./login.module.css";

export type CharacterMood = "idle" | "typing" | "private" | "error" | "loading";

type CharacterName = "blue" | "navy" | "lilac" | "pink";

const bodyColors: Record<CharacterName, [string, string, string]> = {
  blue: ["#91b4ff", "#4977ed", "#2444ae"],
  navy: ["#53607d", "#222d49", "#111a30"],
  lilac: ["#d9c9ff", "#b29ae5", "#7960b3"],
  pink: ["#ffd2e4", "#eaa3c4", "#bd648f"],
};

function CharacterLighting({ id }: { id: string }) {
  return (
    <defs>
      {Object.entries(bodyColors).map(([name, colors]) => {
        return (
          <linearGradient id={`${id}-${name}`} key={name} x2="1" y2="1">
            <stop stopColor={colors[0]} />
            <stop offset=".45" stopColor={colors[1]} />
            <stop offset="1" stopColor={colors[2]} />
          </linearGradient>
        );
      })}
      <radialGradient id={`${id}-eye`} cx=".32" cy=".25" r=".8">
        <stop stopColor="#ffffff" />
        <stop offset=".65" stopColor="#f7f8ff" />
        <stop offset="1" stopColor="#b7c1db" />
      </radialGradient>
      <linearGradient id={`${id}-shine`} x2=".8" y2="1">
        <stop stopColor="#ffffff" stopOpacity=".5" />
        <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>
      <radialGradient id={`${id}-ground`}>
        <stop stopColor="#18213b" stopOpacity=".25" />
        <stop offset="1" stopColor="#18213b" stopOpacity="0" />
      </radialGradient>
      <filter id={`${id}-shadow`} x="-25%" y="-20%" width="160%" height="150%">
        <feDropShadow
          dx="4"
          dy="7"
          stdDeviation="4"
          floodColor="#18213b"
          floodOpacity=".16"
        />
      </filter>
    </defs>
  );
}

function Face({
  x,
  y,
  mood,
  id,
}: {
  x: number;
  y: number;
  mood: CharacterMood;
  id: string;
}) {
  const mouth =
    mood === "error"
      ? "M -8 25 Q 0 15 8 25"
      : mood === "private"
        ? "M -7 23 H 7"
        : "M -8 21 Q 0 31 8 21";

  return (
    <g transform={`translate(${x} ${y})`} className={styles.face}>
      <g className={styles.expression}>
        <g className={styles.cheeks}>
          <ellipse cx="-29" cy="15" rx="9" ry="5" />
          <ellipse cx="29" cy="15" rx="9" ry="5" />
        </g>
        <g className={styles.eyes}>
          <circle cx="-20" r="8" fill={`url(#${id}-eye)`} />
          <circle cx="20" r="8" fill={`url(#${id}-eye)`} />
          <g className={styles.pupils}>
            <circle cx="-20" r="4.5" />
            <circle cx="20" r="4.5" />
            <circle cx="-21.5" cy="-1.5" r="1.5" fill="white" />
            <circle cx="18.5" cy="-1.5" r="1.5" fill="white" />
          </g>
        </g>
        <g className={styles.closedEyes}>
          <path d="M -27 1 Q -20 7 -13 1 M 13 1 Q 20 7 27 1" />
        </g>
        <path className={styles.mouth} d={mouth} />
      </g>
    </g>
  );
}

export default function LoginCharacters({ mood }: { mood: CharacterMood }) {
  const id = useId();

  const stage = useRef<HTMLDivElement>(null);

  const [facingPassword, setFacingPassword] = useState<
    Partial<Record<CharacterName, boolean>>
  >({});

  const interactive = mood === "private";

  useEffect(() => {
    if (!interactive) {
      setFacingPassword({});
    }
  }, [interactive]);

  function toggleCharacter(name: CharacterName) {
    if (!interactive) {
      return;
    }
    setFacingPassword((current) => {
      return { ...current, [name]: !current[name] };
    });
  }

  function characterControls(name: CharacterName) {
    const facing = interactive && Boolean(facingPassword[name]);

    return {
      role: "button",
      tabIndex: interactive ? 0 : -1,
      "aria-label": `${name} character: turn toward the password with eyes closed`,
      "aria-disabled": !interactive,
      "aria-pressed": facing,
      "data-facing": facing,
      onClick: () => {
        return toggleCharacter(name);
      },
      onKeyDown: (event: KeyboardEvent<SVGGElement>) => {
        if (interactive && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();

          if (!event.repeat) {
            toggleCharacter(name);
          }
        }
      },
    };
  }

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let frame = 0;

    function follow(event: PointerEvent) {
      if (event.pointerType !== "mouse" || motion.matches) {
        return;
      }
      window.cancelAnimationFrame(frame);

      frame = window.requestAnimationFrame(() => {
        const element = stage.current;

        if (!element) {
          return;
        }
        const bounds = element.getBoundingClientRect();

        const x = Math.max(
          -1,
          Math.min(
            1,
            (event.clientX - bounds.left - bounds.width / 2) /
              (bounds.width / 2),
          ),
        );

        const y = Math.max(
          -1,
          Math.min(
            1,
            (event.clientY - bounds.top - bounds.height / 2) /
              (bounds.height / 2),
          ),
        );

        element.style.setProperty("--gaze-x", `${x * 3}px`);

        element.style.setProperty("--gaze-y", `${y * 3}px`);

        element.style.setProperty("--pointer-lean", `${x * 3}deg`);
      });
    }
    function reset() {
      window.cancelAnimationFrame(frame);

      stage.current?.style.setProperty("--gaze-x", "0px");

      stage.current?.style.setProperty("--gaze-y", "0px");

      stage.current?.style.setProperty("--pointer-lean", "0deg");
    }
    window.addEventListener("pointermove", follow, { passive: true });

    document.addEventListener("pointerleave", reset);

    motion.addEventListener("change", reset);

    return () => {
      window.removeEventListener("pointermove", follow);

      document.removeEventListener("pointerleave", reset);

      motion.removeEventListener("change", reset);

      window.cancelAnimationFrame(frame);
    };
  }, []);

  const caption = {
    idle: "A fresh start. A familiar face.",
    typing: "Ready when you are.",
    private: "No peeking. Your password stays yours.",
    error: "Let’s give that another try.",
    loading: "Getting your workspace ready…",
  }[mood];

  return (
    <div ref={stage} className={styles.characters} data-mood={mood}>
      <svg
        viewBox="0 0 480 450"
        fill="none"
        focusable="false"
        role="group"
        aria-label="Interactive Fresh Phones characters"
      >
        <CharacterLighting id={id} />
        <ellipse
          cx="244"
          cy="407"
          rx="213"
          ry="23"
          fill={`url(#${id}-ground)`}
        />
        <g className={`${styles.arrival} ${styles.blueArrival}`}>
          <g
            className={`${styles.character} ${styles.blueCharacter}`}
            {...characterControls("blue")}
          >
            <rect
              x="137"
              y="60"
              width="148"
              height="340"
              rx="20"
              fill={`url(#${id}-blue)`}
              stroke="#b4ccff"
              strokeWidth="1.5"
              filter={`url(#${id}-shadow)`}
            />
            <rect
              x="146"
              y="68"
              width="130"
              height="319"
              rx="15"
              fill={`url(#${id}-shine)`}
              opacity=".3"
            />
            <path
              d="M 151 375 V 87 Q 151 74 164 74 H 252"
              stroke="white"
              strokeOpacity=".35"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <rect
              x="194"
              y="74"
              width="34"
              height="5"
              rx="2.5"
              fill="white"
              opacity=".38"
            />
            <rect
              x="192"
              y="380"
              width="38"
              height="4"
              rx="2"
              fill="white"
              opacity=".28"
            />
            <Face x={211} y={115} mood={mood} id={id} />
          </g>
        </g>
        <g className={`${styles.arrival} ${styles.navyArrival}`}>
          <g
            className={`${styles.character} ${styles.navyCharacter}`}
            {...characterControls("navy")}
          >
            <rect
              x="253"
              y="157"
              width="98"
              height="243"
              rx="16"
              fill={`url(#${id}-navy)`}
              stroke="#687592"
              strokeOpacity=".5"
              filter={`url(#${id}-shadow)`}
            />
            <rect
              x="260"
              y="164"
              width="84"
              height="225"
              rx="12"
              fill={`url(#${id}-shine)`}
              opacity=".15"
            />
            <path
              d="M 261 374 V 179 Q 261 165 274 165 H 330"
              stroke="white"
              strokeOpacity=".18"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <Face x={302} y={192} mood={mood} id={id} />
          </g>
        </g>
        <g className={`${styles.arrival} ${styles.lilacArrival}`}>
          <g
            className={`${styles.character} ${styles.lilacCharacter}`}
            {...characterControls("lilac")}
          >
            <path
              d="M 326 400 V 278 A 55 55 0 0 1 436 278 V 400 Z"
              fill={`url(#${id}-lilac)`}
              stroke="#dacdff"
              strokeOpacity=".6"
              filter={`url(#${id}-shadow)`}
            />
            <path
              d="M 336 372 V 282 Q 336 245 364 236"
              stroke="white"
              strokeOpacity=".3"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <Face x={381} y={269} mood={mood} id={id} />
          </g>
        </g>
        <g className={`${styles.arrival} ${styles.pinkArrival}`}>
          <g
            className={`${styles.character} ${styles.pinkCharacter}`}
            {...characterControls("pink")}
          >
            <path
              d="M 40 400 A 121 121 0 0 1 282 400 Z"
              fill={`url(#${id}-pink)`}
              stroke="#ffdae9"
              strokeOpacity=".7"
              filter={`url(#${id}-shadow)`}
            />
            <path
              d="M 57 378 Q 72 309 126 294"
              stroke="white"
              strokeOpacity=".3"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <Face x={157} y={329} mood={mood} id={id} />
          </g>
        </g>
      </svg>
      <p className={styles.characterCaption}>{caption}</p>
    </div>
  );
}
