import {
  monitorSourceSchema,
  type MonitorSource,
} from "@freshphones/contracts";

/** Notification targets select a detail drawer; they are not queue filters. */
export function monitorLocation(query: string) {
  const filters = new URLSearchParams(query);
  const source = filters.get("source");
  const itemId = filters.get("itemId");

  filters.delete("source");

  filters.delete("itemId");

  const parsedSource = monitorSourceSchema.safeParse(source);
  const validId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(
    itemId ?? "",
  );
  const target: { source: MonitorSource; id: string } | null =
    parsedSource.success && validId
      ? { source: parsedSource.data, id: itemId! }
      : null;

  return {
    filters,
    target,
    error:
      (source !== null || itemId !== null) && !target
        ? "This monitoring link is invalid. You can still browse the queue."
        : "",
  };
}
