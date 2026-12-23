"use client";

import { useState } from "react";
import styles from "./account-avatar.module.css";

export default function AccountAvatar({
  name,
  image,
  className = "",
}: {
  name: string;
  image?: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => {
        return part[0] ?? "";
      })
      .join("")
      .toUpperCase() || "?";

  return (
    <span className={`${styles.avatar} ${className}`} aria-hidden="true">
      {initials}
      {image && image !== failed && (
        <img
          src={image}
          alt=""
          className={styles.photo}
          onError={() => {
            return setFailed(image);
          }}
        />
      )}
    </span>
  );
}
