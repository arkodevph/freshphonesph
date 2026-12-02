"use client";

import { useId } from "react";
import type { CharacterMood } from "./LoginCharacters";
import styles from "./login.module.css";

type Pet = {
  name: string;
  kind: "cat" | "dog";
  fur: string;
  patch: string;
};

// Original Fresh Phones animal artwork with separate expression layers.
// Independent character references and resource licences: docs/172-login-pets.md.
export default function LoginPetFace({
  pet,
  mood,
}: {
  pet: Pet;
  mood: CharacterMood;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const dog = pet.kind === "dog";

  const dark = pet.name === "navy";

  const ink = dark ? "#e0eaff" : "#35415f";

  const paint = (name: string) => {
    return `url(#${id}-${name})`;
  };

  return (
    <g data-pet-artwork="detailed">
      <defs>
        <radialGradient id={`${id}-fur`} cx="32%" cy="24%" r="82%">
          <stop stopColor={dark ? "#8192b5" : "#ffffff"} />
          <stop offset=".36" stopColor={pet.fur} />
          <stop offset="1" stopColor={pet.patch} />
        </radialGradient>
        <linearGradient id={`${id}-ear`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={pet.fur} />
          <stop offset=".5" stopColor={pet.patch} />
          <stop offset="1" stopColor="#445578" />
        </linearGradient>
        <radialGradient id={`${id}-inner`} cx="35%" cy="20%" r="90%">
          <stop stopColor="#ffe5ef" />
          <stop offset=".6" stopColor={dark ? "#9f84ad" : "#e6a6c6"} />
          <stop offset="1" stopColor={pet.patch} />
        </radialGradient>
        <radialGradient id={`${id}-muzzle`} cx="40%" cy="20%" r="85%">
          <stop stopColor="#ffffff" />
          <stop offset=".65" stopColor={dark ? "#a9bbd9" : "#f3f0fb"} />
          <stop offset="1" stopColor={pet.patch} />
        </radialGradient>
        <radialGradient id={`${id}-iris`} cx="35%" cy="25%" r="80%">
          <stop stopColor={dog ? "#b5cef5" : "#b6ddea"} />
          <stop offset=".5" stopColor={dog ? "#5d7aa8" : "#598aa6"} />
          <stop offset="1" stopColor="#27334f" />
        </radialGradient>
        <linearGradient id={`${id}-nose`} x1="0" y1="0" x2=".5" y2="1">
          <stop stopColor={dog ? "#71829d" : "#ffd8e8"} />
          <stop offset=".4" stopColor={dog ? "#35415d" : "#de88af"} />
          <stop offset="1" stopColor={dog ? "#1c2741" : "#b66490"} />
        </linearGradient>
      </defs>
      {dog ? (
        <>
          <path
            d="M-45-39C-67-67-86-49-94-20C-103 8-94 39-77 36C-66 34-58 14-48-1M45-39C67-67 86-49 94-20C103 8 94 39 77 36C66 34 58 14 48-1"
            fill={paint("ear")}
            stroke={pet.patch}
            strokeWidth="2"
          />
          <path
            d="M-76-40C-91-21-94 13-81 23M76-40C91-21 94 13 81 23"
            stroke={pet.fur}
            strokeWidth="6"
            opacity=".4"
            strokeLinecap="round"
          />
          <path
            d="M-62-25C-60-43-45-55-19-57L-8-65L-9-56L8-63L10-55C40-58 60-44 62-25L66 20C68 49 40 65 0 65S-68 49-66 20Z"
            fill={paint("fur")}
            stroke={pet.patch}
            strokeWidth="2"
          />
          <path
            d="M-9-53C-18-29-12-16-19 0L0 22L19 0C10-19 16-33 7-54Z"
            fill={paint("muzzle")}
            opacity=".6"
          />
          <path
            d="M22-28C43-37 55-22 53-2C52 16 34 22 19 12C8 5 10-19 22-28Z"
            fill={pet.patch}
            opacity=".55"
          />
          <path
            d="M-53-29Q-46-43-30-45"
            stroke="#fff"
            strokeWidth="4"
            opacity=".3"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <path
            d="M-63-13C-71-40-68-67-55-86C-41-82-26-66-18-48L-6-52L-11-60L5-53L15-56L20-48C32-64 46-83 58-86C71-66 74-40 65-12L80 2L72 7L84 19L73 24L80 34C63 58 35 65 0 65S-63 58-80 34L-73 24L-84 19L-72 7L-80 2Z"
            fill={paint("fur")}
            stroke={pet.patch}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M-54-71Q-45-65-34-44L-58-32Q-63-53-54-71ZM54-71Q45-65 34-44L58-32Q63-53 54-71Z"
            fill={paint("inner")}
          />
          <path
            d="M-55-65L-50-48M55-65L50-48"
            stroke="#fff1f7"
            strokeWidth="3"
            opacity=".65"
            strokeLinecap="round"
          />
          <g fill={pet.patch} opacity=".75">
            <path d="M-23-42Q-10-44-10-23Q-22-28-23-42ZM-6-47Q2-51 8-45L3-21Q-5-29-6-47ZM19-43L28-40Q24-27 13-24Z" />
            <path d="M-69 0L-52 8L-70 12ZM70 0L52 8L70 12ZM-70 20L-53 23L-64 30ZM70 20L53 23L64 30Z" />
          </g>
          <path
            d="M-53-26Q-45-38-34-39"
            stroke="#fff"
            strokeWidth="4"
            opacity=".3"
            strokeLinecap="round"
          />
        </>
      )}
      <ellipse
        cx="-46"
        cy="29"
        rx="14"
        ry="8"
        fill="#e9a6c4"
        opacity={dark ? ".35" : ".4"}
      />
      <ellipse
        cx="46"
        cy="29"
        rx="14"
        ry="8"
        fill="#e9a6c4"
        opacity={dark ? ".35" : ".4"}
      />
      <g className={styles.expression}>
        <path
          d={
            dog
              ? "M-34 30C-35 9-9 10 0 20C9 10 35 9 34 30C37 52 14 61 0 54C-14 61-37 52-34 30Z"
              : "M-29 34C-29 18-9 16 0 25C9 16 29 18 29 34C29 49 11 53 0 47C-11 53-29 49-29 34Z"
          }
          fill={paint("muzzle")}
        />
        <g className={styles.eyes}>
          {[-28, 28].map((x) => {
            return (
              <g key={x}>
                <ellipse
                  cx={x}
                  cy="7"
                  rx="18"
                  ry="22"
                  fill="#26334b"
                  opacity=".12"
                  transform="translate(0 2)"
                />
                <ellipse
                  cx={x}
                  cy="6"
                  rx="17"
                  ry="21"
                  fill="#f9fcff"
                  stroke={pet.patch}
                  strokeWidth="1.5"
                />
                <g className={styles.pupils}>
                  <ellipse
                    cx={x}
                    cy="8"
                    rx="11.5"
                    ry="16.5"
                    fill={paint("iris")}
                  />
                  <ellipse
                    cx={x}
                    cy="8"
                    rx={dog ? 6.5 : 5}
                    ry="12.5"
                    fill="#17243e"
                  />
                  <ellipse cx={x - 3} cy="1" rx="4" ry="5" fill="white" />
                  <circle cx={x + 4} cy="13" r="2" fill="#dcecff" />
                </g>
                <path
                  d={`M${x - 13} -7Q${x} -20 ${x + 13} -7`}
                  stroke={ink}
                  strokeWidth="2.5"
                  fill="none"
                  strokeLinecap="round"
                  opacity=".8"
                />
              </g>
            );
          })}
        </g>
        <g
          className={styles.closedEyes}
          stroke={ink}
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        >
          <path d="M-43 7Q-28 20-13 7M13 7Q28 20 43 7" />
        </g>
        <path d="M-9 25Q0 20 9 25Q9 30 0 34Q-9 30-9 25Z" fill={paint("nose")} />
        <ellipse cx="-2" cy="25" rx="3" ry="1.5" fill="white" opacity=".6" />
        <path
          d={
            mood === "error"
              ? "M0 34V39M-10 46Q0 37 10 46"
              : "M0 34V40M-12 37Q-9 46 0 40Q9 46 12 37"
          }
          stroke={dog ? "#35415f" : ink}
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        {dog && mood !== "error" && (
          <path
            d="M-6 43Q0 47 6 43V49C6 58-6 58-6 49Z"
            fill="#e9a2c3"
            stroke="#cd87ad"
            strokeWidth="1"
          />
        )}
        <g fill={dog ? "#566383" : ink} opacity=".45">
          <circle cx="-16" cy="30" r="1.4" />
          <circle cx="-20" cy="34" r="1.2" />
          <circle cx="16" cy="30" r="1.4" />
          <circle cx="20" cy="34" r="1.2" />
        </g>
      </g>
      {!dog && (
        <g stroke={ink} strokeWidth="1.5" strokeLinecap="round" opacity=".7">
          <path d="M-46 30L-88 23M-48 36L-91 38M-45 42L-83 53M46 30L88 23M48 36L91 38M45 42L83 53" />
        </g>
      )}
      <path
        d="M-37 60Q0 72 37 60L34 70Q0 82-34 70Z"
        fill={dog ? "#e6a1c6" : "#789ee0"}
        stroke={pet.patch}
        strokeWidth="2"
      />
      <path
        d="M-28 66Q0 74 28 66"
        stroke="white"
        opacity=".4"
        strokeWidth="2"
        fill="none"
      />
      <circle cy="74" r="6" fill="#ffecb9" stroke="#d2a975" strokeWidth="1.5" />
      <circle cy="73" r="2" fill="#fff9e9" />
    </g>
  );
}
