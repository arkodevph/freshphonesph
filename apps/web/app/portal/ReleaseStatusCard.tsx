"use client";

import Image from "next/image";
import ReleaseTruck from "./ReleaseTruck";
import {
  Check,
  CheckCircle,
  Clock,
  Package,
  Truck,
} from "@phosphor-icons/react";
import styles from "./release-status-card.module.css";

const releaseStatuses = [
  { status: "not ready", label: "Not ready", icon: Clock },
  { status: "processing", label: "Processing", icon: Package },
  { status: "ready", label: "Ready", icon: Truck },
  { status: "released", label: "Released", icon: CheckCircle },
] as const;

const headlines: Record<string, string> = {
  "not ready": "Your release journey starts here.",
  processing: "Getting your unit ready.",
  ready: "Your unit is ready for collection.",
  released: "Your unit has been released.",
};

type Props = {
  releaseStatus: string;
  status: "loading" | "ready" | "error";
  description: string;
  unitName?: string;
  updatedAt?: string;
  onRetry: () => void;
};

export default function ReleaseStatusCard({
  releaseStatus,
  status,
  description,
  unitName,
  updatedAt,
  onRetry,
}: Props) {
  const current =
    status === "ready"
      ? releaseStatuses.findIndex((item) => {
          return item.status === releaseStatus;
        })
      : -1;

  const label =
    status === "loading"
      ? "Checking status"
      : status === "error" || current < 0
        ? "Status unavailable"
        : releaseStatuses[current].label;

  const headline =
    status === "loading"
      ? "Checking your unit’s progress…"
      : status === "error" || current < 0
        ? "Your release status is unavailable."
        : headlines[releaseStatus];

  return (
    <section
      className={styles.card}
      aria-labelledby="release-title"
      aria-busy={status === "loading"}
    >
      <div className={styles.summary}>
        <div className={styles.decorations} aria-hidden="true">
          <Image
            src="/brand/doodles/cloud-soft.png"
            alt=""
            width={1024}
            height={1024}
            sizes="(max-width: 600px) 200px, 250px"
            className={`${styles.extraCloud} ${styles.extraCloudOne}`}
          />
          <Image
            src="/brand/doodles/cloud-round.png"
            alt=""
            width={1024}
            height={1024}
            sizes="(max-width: 600px) 160px, 230px"
            className={`${styles.extraCloud} ${styles.extraCloudTwo}`}
          />
          <Image
            src="/about/glossy-heart.webp"
            alt=""
            width={1248}
            height={1248}
            sizes="(max-width: 600px) 30px, 56px"
            className={styles.decorativeHeart}
          />
          <Image
            src="/about/glass-bubble.webp"
            alt=""
            width={1248}
            height={1248}
            sizes="(max-width: 600px) 22px, 34px"
            className={styles.decorativeBubble}
          />
          <Image
            src="/brand/doodles/bird-flight.png"
            alt=""
            width={1024}
            height={1024}
            sizes="(max-width: 600px) 42px, 68px"
            className={styles.decorativeBird}
          />
        </div>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>Release &amp; fulfillment</p>
          <span className={styles.badge}>
            <span aria-hidden="true">
              {current === 3 ? (
                <CheckCircle weight="fill" />
              ) : current === 2 ? (
                <Truck weight="duotone" />
              ) : (
                <Clock weight="duotone" />
              )}
            </span>
            {label}
          </span>
          <h2 id="release-title">{headline}</h2>
          <p className={styles.description}>{description}</p>
          {status === "ready" && unitName && (
            <p className={styles.unit}>
              <Package weight="duotone" aria-hidden="true" />
              {unitName}
            </p>
          )}
          {status === "ready" && updatedAt && (
            <p className={styles.updated}>
              Last staff update{" "}
              <time dateTime={updatedAt}>
                {new Date(updatedAt).toLocaleString("en-PH")}
              </time>
            </p>
          )}
          {status === "error" && (
            <button type="button" className={styles.retry} onClick={onRetry}>
              Try again
            </button>
          )}
        </div>
        <div className={styles.artwork}>
          <Image
            src="/brand/doodles/cloud-soft.png"
            alt=""
            width={1024}
            height={1024}
            sizes="(max-width: 600px) 260px, 380px"
            className={`${styles.backgroundCloud} ${styles.cloudOne}`}
          />
          <Image
            src="/brand/doodles/cloud-round.png"
            alt=""
            width={1024}
            height={1024}
            sizes="(max-width: 600px) 230px, 300px"
            className={`${styles.backgroundCloud} ${styles.cloudTwo}`}
          />
          <ReleaseTruck animate={status === "ready" && current >= 0} />
        </div>
      </div>
      <div className={styles.progress}>
        <div className={styles.progressHeading}>
          <h3>Release stages</h3>
          {current >= 0 && (
            <span>
              Stage {current + 1} of {releaseStatuses.length}
            </span>
          )}
        </div>
        <ol className={styles.stages} aria-label="Release stages">
          {releaseStatuses.map((item, index) => {
            const Icon = item.icon;

            const completed = current >= 0 && index < current;

            const active = index === current;

            return (
              <li
                key={item.status}
                className={`${styles.stage}${completed ? ` ${styles.completed}` : ""}${active ? ` ${styles.active}` : ""}`}
                aria-current={active ? "step" : undefined}
              >
                <span className={styles.stageIcon} aria-hidden="true">
                  {completed ? (
                    <Check weight="bold" />
                  ) : (
                    <Icon weight="duotone" />
                  )}
                </span>
                <strong>{item.label}</strong>
                <span className={styles.stageCaption}>
                  {active ? "Current stage" : completed ? "Earlier stage" : ""}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
