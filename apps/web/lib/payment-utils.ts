import type { ClientRecord } from "@/lib/api";
import type { PaymentDuplicateMatch } from "@freshphones/contracts";

export const formatTimestamp = (value?: string | null) => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en-PH", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Manila",
      }).format(date);
};

export type ClientChoice = Pick<
  ClientRecord,
  "id" | "batch" | "batch_number" | "full_name" | "unit_model"
>;

export const duplicateKey = (
  method: string,
  reference: string,
  client: string,
  matches: PaymentDuplicateMatch[],
) => {
  return `${method.toLowerCase()}:${reference.replace(/[^a-z0-9]/gi, "").toUpperCase()}:${client}:${matches
    .map((match) => {
      return match.id;
    })
    .sort()
    .join(",")}`;
};
