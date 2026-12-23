"use client";

import type { PaymentStatus } from "@/lib/api";
import { CheckCircle, WarningCircle, XCircle } from "@phosphor-icons/react";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

export const FILTERS: { label: string; value: string }[] = [
  { label: "All", value: "" },
  { label: "Pending", value: "pending" },
  { label: "Verified", value: "verified" },
  { label: "Rejected", value: "rejected" },
  { label: "Needs clarification", value: "needs_clarification" },
];

export const STATUS_STYLES: Record<PaymentStatus, string> = {
  pending: "bg-amber-100 text-amber-700",
  verified: "bg-emerald-100 text-emerald-700",
  rejected: "bg-rose-100 text-rose-700",
  needs_clarification: "bg-violet-100 text-violet-700",
};

export type ReviewDecision = Exclude<PaymentStatus, "pending">;

export const REVIEW_ACTIONS: {
  value: ReviewDecision;
  label: string;
  Icon: typeof CheckCircle;
}[] = [
  { value: "verified", label: "Verify", Icon: CheckCircle },
  { value: "rejected", label: "Reject", Icon: XCircle },
  { value: "needs_clarification", label: "Clarify", Icon: WarningCircle },
];

export { formatTimestamp, type ClientChoice } from "@/lib/payment-utils";

export function PaymentLocationSync({
  onLocation,
}: {
  onLocation: (
    payment: string | null,
    status: string,
    missingProof: boolean,
  ) => void;
}) {
  const params = useSearchParams();

  const rawPayment = params.get("payment");

  const rawStatus = params.get("status");

  const rawProof = params.get("proof");

  useEffect(() => {
    const payment =
      rawPayment &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        rawPayment,
      )
        ? rawPayment
        : null;

    const status = FILTERS.some((item) => {
      return item.value === rawStatus;
    })
      ? rawStatus!
      : "";

    onLocation(payment, status, !payment && rawProof === "missing");
  }, [rawPayment, rawStatus, rawProof, onLocation]);

  return null;
}

export function Row({
  k,
  v,
  strong,
}: {
  k: string;
  v: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-ink-soft">{k}</dt>
      <dd className={strong ? "font-700 text-blue-ink" : "text-ink"}>{v}</dd>
    </div>
  );
}
