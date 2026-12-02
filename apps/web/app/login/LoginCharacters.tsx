"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import styles from "./login.module.css";
import LoginPetFace from "./LoginPetFace";

export type CharacterMood = "idle" | "typing" | "private" | "error" | "loading";

type CharacterName =
  | "blue"
  | "navy"
  | "lilac"
  | "pink"
  | "cream"
  | "sky"
  | "blush"
  | "slate"
  | "lavender";

type Pet = {
  name: CharacterName;
  kind: "cat" | "dog";
  angle: number;
  fur: string;
  patch: string;
};

const pets: Pet[] = [
  {
    name: "cream",
    kind: "cat",
    angle: -12,
    fur: "#f9fbff",
    patch: "#b5c9ee",
  },
  {
    name: "blue",
    kind: "dog",
    angle: 5,
    fur: "#89aaf0",
    patch: "#557ac4",
  },
  {
    name: "pink",
    kind: "cat",
    angle: 10,
    fur: "#f3b4d2",
    patch: "#dc87b3",
  },
  {
    name: "lilac",
    kind: "dog",
    angle: -9,
    fur: "#c4b4ed",
    patch: "#9b84cc",
  },
  {
    name: "navy",
    kind: "cat",
    angle: 2,
    fur: "#303b52",
    patch: "#52617f",
  },
  {
    name: "sky",
    kind: "dog",
    angle: 10,
    fur: "#b9def4",
    patch: "#7db1d8",
  },
  {
    name: "blush",
    kind: "cat",
    angle: -10,
    fur: "#f7d7e6",
    patch: "#dca2be",
  },
  {
    name: "slate",
    kind: "dog",
    angle: -4,
    fur: "#91a2c6",
    patch: "#627596",
  },
  {
    name: "lavender",
    kind: "cat",
    angle: 9,
    fur: "#ddd3f5",
    patch: "#aa98d3",
  },
];

const petSpacing = 216;

const petRowWidth = pets.length * petSpacing;

function petCenter(index: number) {
  return petSpacing / 2 + index * petSpacing;
}

function CardPaws() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  return (
    <svg
      className={styles.characterPaws}
      viewBox={`0 0 ${petRowWidth} 60`}
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-card-paws="true"
    >
      <defs>
        {pets.map((pet) => {
          return (
            <radialGradient
              key={pet.name}
              id={`${id}-${pet.name}-paw`}
              cx="35%"
              cy="20%"
              r="85%"
            >
              <stop stopColor={pet.fur} />
              <stop offset=".6" stopColor={pet.fur} />
              <stop offset="1" stopColor={pet.patch} />
            </radialGradient>
          );
        })}
      </defs>
      {pets.map((pet, index) => {
        return (
          <g
            key={pet.name}
            fill={`url(#${id}-${pet.name}-paw)`}
            stroke={pet.patch}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            data-pet-paws={pet.name}
          >
            {[-22, 22].map((offset) => {
              return (
                <g
                  key={offset}
                  transform={`translate(${petCenter(index) + offset} 30)`}
                  data-contact-paw="true"
                >
                  <path d="M -18 8 V -4 C -18 -20 18 -20 18 -4 V 8 C 18 18 -18 18 -18 8 Z" />
                  <path
                    d="M -6 6 V 12 M 6 6 V 12"
                    fill="none"
                    strokeWidth="1.8"
                  />
                  <path
                    d="M -11 -7 Q -3 -14 8 -8"
                    stroke="white"
                    opacity=".5"
                    strokeWidth="2"
                    fill="none"
                  />
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

export default function LoginCharacters({ mood }: { mood: CharacterMood }) {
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
      "aria-label": `${name} pet: turn toward the password with eyes closed`,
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

  return (
    <>
      <div ref={stage} className={styles.characters} data-mood={mood}>
        <svg
          viewBox={`0 0 ${petRowWidth} 200`}
          fill="none"
          focusable="false"
          role="group"
          aria-label="Interactive Fresh Phones cats and dogs"
        >
          {pets.map((pet, index) => {
            return (
              <g
                key={pet.name}
                transform={`translate(${petCenter(index)} 140)`}
                data-pet={pet.name}
              >
                <g
                  className={styles.arrival}
                  style={{ animationDelay: `${index * 0.04}s` }}
                >
                  <g
                    className={`${styles.character} ${pet.name === "navy" ? styles.navyCharacter : ""}`}
                    {...characterControls(pet.name)}
                  >
                    <rect
                      x="-108"
                      y="-140"
                      width="216"
                      height="200"
                      fill="transparent"
                    />
                    <g transform={`rotate(${pet.angle})`}>
                      <LoginPetFace pet={pet} mood={mood} />
                    </g>
                  </g>
                </g>
              </g>
            );
          })}
        </svg>
      </div>
      <CardPaws />
    </>
  );
}
