export type RecordsReviewKind = "payments" | "documents" | "statements";

export type RecordsReviewItem = {
  id: string;
  title: string;
  detail: string;
  submittedAt: string;
  href: string;
};

export type RecordsOverview = {
  asOf: string;
  missingReceipts: number;
  queues: Record<
    RecordsReviewKind,
    { count: number; items: RecordsReviewItem[] }
  >;
};
