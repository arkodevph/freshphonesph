import type {
  AssistantReply,
  ExecutiveChartData,
} from "@freshphones/contracts";
import { formatPeso } from "./currency";
import { tsRequest } from "./ts-api";

export function requestCloudTakeaway(snapshot: string, signal: AbortSignal) {
  return tsRequest<AssistantReply>("/assistant/questions", {
    method: "POST",
    signal,
    body: JSON.stringify({
      question:
        "You are Cloud speaking to the Fresh Phones owner in a small dashboard chat bubble. Give ONE practical business takeaway in at most two short sentences, under 45 words, plain text without a heading or Markdown. Use only the supplied selected-period figures. Distinguish pending claims from verified collections; do not infer trends, overdue payments, profit or cash available. Suggest one human review step. Do not retrieve other data, propose changes or execute actions. Figures: " +
        snapshot,
    }),
  });
}

export function cloudReportTip(data: ExecutiveChartData): string {
  const { clarification, pending, verified } = data.paymentCounts;

  if (clarification > 0) {
    return `I’d start with the ${clarification} payment ${clarification === 1 ? "claim that needs" : "claims that need"} clarification in this period. Ask the team to resolve the missing details so Finance can review them.`;
  }

  if (pending > 0) {
    return `I’d check in with Finance on the ${pending} pending payment ${pending === 1 ? "claim" : "claims"} in this period. Keep the ${formatPeso(data.pendingAmount)} separate from collected funds until verification.`;
  }

  if (verified > 0) {
    return `You have ${formatPeso(data.verifiedAmount)} in verified collections for this period. I’d compare this with upcoming batch commitments before planning new spending.`;
  }

  return "I don’t see payment activity in this period. Try a wider date range before drawing conclusions about collections.";
}
