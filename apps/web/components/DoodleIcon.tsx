"use client";

import type { CSSProperties } from "react";
import {
  Agents,
  Calendar,
  Enrollment,
  Lock,
  Message,
  Money,
  Package,
  Personnel,
  Phone,
} from "./JiggIcons";

export type DoodleName =
  | "application"
  | "arrow-up-right"
  | "heart"
  | "package-check"
  | "phone-heart"
  | "join-heart"
  | "lock-heart"
  | "calendar-heart"
  | "chat-heart"
  | "shield-heart"
  | "id-heart"
  | "wallet-heart"
  | "gift";

// Preserve existing public-page call sites and sizing while replacing every
// former doodle with the same authored glass artwork used in navigation.
const publicIcons = {
  application: Enrollment,
  "arrow-up-right": Enrollment,
  heart: Agents,
  "package-check": Package,
  "phone-heart": Phone,
  "join-heart": Agents,
  "lock-heart": Lock,
  "calendar-heart": Calendar,
  "chat-heart": Message,
  "shield-heart": Lock,
  "id-heart": Personnel,
  "wallet-heart": Money,
  gift: Package,
} satisfies Record<DoodleName, typeof Phone>;

type Props = {
  name: DoodleName;
  size?: number;
  className?: string;
  style?: CSSProperties;
};

export default function DoodleIcon({
  name,
  size = 28,
  className,
  style,
}: Props) {
  const Icon = publicIcons[name];

  return (
    <Icon width={size} height={size} className={className} style={style} />
  );
}
