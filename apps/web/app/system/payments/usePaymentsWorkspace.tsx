"use client";

import { useSpringDialog } from "@/lib/useSpringDialog";
import { useToastNotice } from "@/lib/useToastNotice";
import {
  createPayment,
  decidePayment,
  reviewPaymentOperations,
  findDuplicatePayments,
  getBalance,
  getProofUrl,
  listPayments,
  scanPaymentReceipt,
  updatePayment,
  uploadProof,
  type Balance,
  type Payment,
} from "@/lib/api";
import { subscribeLiveRefresh } from "@/lib/live-records";
import { can, useMe } from "@/lib/useMe";
import type {
  PaymentDuplicateMatch,
  ReceiptScan,
  ReceiptType,
  PaymentSortField,
  FinancePaymentQueue,
} from "@freshphones/contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import { isBatchHandler } from "@/lib/handler-workspace";
import {
  newestHandlerSort,
  nextHandlerSort,
  type HandlerTableSort,
} from "@/lib/handler-table";
import { today } from "@/lib/date";
import { ApiError } from "@/lib/ts-api";
import { safeFinanceReturn } from "@/lib/finance-navigation";
import type { FinancePaymentLocation } from "@/lib/finance-workspace";
import { type ClientChoice, duplicateKey } from "@/lib/payment-utils";
import type { ReviewDecision } from "./payment-view";
import { useHandlerReceiptFlow } from "./useHandlerReceiptFlow";

export function usePaymentsWorkspace({
  financeQueues = false,
}: { financeQueues?: boolean } = {}) {
  const [financeQueue, setFinanceQueue] = useState<FinancePaymentQueue | "all">(
    financeQueues ? "ready" : "all",
  );

  const [financeBatchScope, setFinanceBatchScope] = useState({
    batchId: "",
    membershipBatchId: "",
  });

  const [financeReturnTo, setFinanceReturnTo] = useState<string | null>(null);

  const [locationReady, setLocationReady] = useState(!financeQueues);

  const [loadedListKey, setLoadedListKey] = useState<string | null>(null);

  const loadedListKeyRef = useRef<string | null>(null);

  const me = useMe();

  const handler = isBatchHandler(me?.role);

  const [sort, setSort] =
    useState<HandlerTableSort<PaymentSortField>>(newestHandlerSort);

  const [listError, setListError] = useState<string | null>(null);

  const canRecord = can(me, "PAYMENT_RECORD");

  const canVerify = can(me, "PAYMENT_VERIFY");

  const canRead = can(me, "PAYMENT_READ");

  const reviewStage: "RECORDS" | "MANAGER" | "FINANCE" = can(
    me,
    "PAYMENT_COMPLETENESS_REVIEW",
  )
    ? "RECORDS"
    : can(me, "PAYMENT_MANAGER_REVIEW")
      ? "MANAGER"
      : "FINANCE";

  const [payments, setPayments] = useState<Payment[]>([]);

  const [filter, setFilter] = useState("");

  const [proofFilter, setProofFilter] = useState(false);

  const [focusedPayment, setFocusedPayment] = useState<string | null>(null);

  const [paymentQuery, setPaymentQuery] = useState("");

  const [appliedPaymentQuery, setAppliedPaymentQuery] = useState("");

  const [dateFrom, setDateFrom] = useState("");

  const [dateTo, setDateTo] = useState("");

  const [paymentPage, setPaymentPage] = useState(1);

  const [paymentCount, setPaymentCount] = useState(0);

  const [paymentPageSize, setPaymentPageSize] = useState(20);

  const [paymentHasNext, setPaymentHasNext] = useState(false);

  const paymentLoadVersion = useRef(0);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useToastNotice(null, "error");

  const [notice, setNotice] = useToastNotice(null);

  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [form, setForm] = useState({
    client: "",
    amount: "",
    payment_date: today(),
    method: "gcash",
    reference_no: "",
    receipt_time: "",
    receipt_name: "",
    receipt_phone: "",
  });

  const [saving, setSaving] = useState(false);

  const recording = useRef(false);

  const [proof, setProof] = useState<File | null>(null);

  const [editing, setEditing] = useState<Payment | null>(null);

  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const [reviewPayment, setReviewPayment] = useState<Payment | null>(null);

  const [reviewDecision, setReviewDecision] = useState<ReviewDecision | null>(
    null,
  );

  const [reviewError, setReviewError] = useState<string | null>(null);

  const [reviewSaving, setReviewSaving] = useState(false);

  const reviewSubmitting = useRef(false);

  const [reviewConflict, setReviewConflict] = useState(false);

  const [reviewClosing, setReviewClosing] = useState(false);

  const [detailsPayment, setDetailsPayment] = useState<Payment | null>(null);

  const [adjustmentPayment, setAdjustmentPayment] = useState<Payment | null>(
    null,
  );

  const [receiptType, setReceiptType] = useState<ReceiptType>("gcash");

  const [receiptImage, setReceiptImage] = useState<File | null>(null);

  const [receiptError, setReceiptError] = useState<string | null>(null);

  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);

  const [receiptDragging, setReceiptDragging] = useState(false);

  const [scanResult, setScanResult] = useState<ReceiptScan | null>(null);

  const [scanning, setScanning] = useState(false);

  const [duplicateMatches, setDuplicateMatches] = useState<
    PaymentDuplicateMatch[]
  >([]);

  const [duplicateChecking, setDuplicateChecking] = useState(false);

  const [duplicateCheckError, setDuplicateCheckError] = useState(false);

  const [reviewedDuplicates, setReviewedDuplicates] = useState<string | null>(
    null,
  );

  const scanVersion = useRef(0);

  const receiptInput = useRef<HTMLInputElement>(null);

  const receiptDialog = useRef<HTMLDialogElement>(null);

  const financeDialog = useRef<HTMLDialogElement>(null);

  const detailsDialog = useRef<HTMLDialogElement>(null);

  const financeNoteInput = useRef<HTMLTextAreaElement>(null);

  useSpringDialog(
    financeDialog,
    Boolean(reviewPayment) && !reviewClosing,
    finishReview,
  );

  function finishReview() {
    if (!financeDialog.current?.open) {
      setReviewPayment(null);

      setReviewDecision(null);

      setReviewError(null);

      setReviewClosing(false);
    }
  }

  function closeReview() {
    if (!reviewSaving) {
      setReviewClosing(true);
    }
  }

  const [recordClient, setRecordClient] = useState<ClientChoice | null>(null);

  const [balanceClient, setBalanceClient] = useState("");

  const [balanceClientChoice, setBalanceClientChoice] =
    useState<ClientChoice | null>(null);

  const [balance, setBalance] = useState<Balance | null>(null);

  const listKey = JSON.stringify([
    focusedPayment,
    filter,
    proofFilter,
    appliedPaymentQuery,
    dateFrom,
    dateTo,
    paymentPage,
    sort,
    financeQueue,
    financeBatchScope,
  ]);

  useEffect(() => {
    if (!financeQueues || !locationReady) {
      return;
    }

    const url = new URL(window.location.href);

    for (const key of [
      "payment",
      "status",
      "proof",
      "queue",
      "q",
      "dateFrom",
      "dateTo",
      "page",
      "sortBy",
      "sortDirection",
      "batchId",
      "membershipBatchId",
      "returnTo",
    ]) {
      url.searchParams.delete(key);
    }

    if (focusedPayment) {
      url.searchParams.set("payment", focusedPayment);
    } else {
      url.searchParams.set("queue", financeQueue);
    }

    if (financeReturnTo) {
      url.searchParams.set("returnTo", financeReturnTo);
    }

    if (!focusedPayment) {
      for (const [key, value] of Object.entries(financeBatchScope)) {
        if (value) {
          url.searchParams.set(key, value);
        }
      }
    }

    if (filter) {
      url.searchParams.set("status", filter);
    }

    if (proofFilter) {
      url.searchParams.set("proof", "missing");
    }

    if (appliedPaymentQuery) {
      url.searchParams.set("q", appliedPaymentQuery);
    }

    if (dateFrom) {
      url.searchParams.set("dateFrom", dateFrom);
    }

    if (dateTo) {
      url.searchParams.set("dateTo", dateTo);
    }

    if (paymentPage > 1) {
      url.searchParams.set("page", String(paymentPage));
    }

    if (sort.key !== "createdAt" || sort.direction !== "desc") {
      url.searchParams.set("sortBy", sort.key);

      url.searchParams.set("sortDirection", sort.direction);
    }

    if (url.href !== window.location.href) {
      window.history.replaceState(null, "", url);
    }
  }, [
    financeQueues,
    locationReady,
    listKey,
    focusedPayment,
    filter,
    proofFilter,
    appliedPaymentQuery,
    dateFrom,
    dateTo,
    paymentPage,
    financeQueue,
    financeBatchScope,
    financeReturnTo,
  ]);

  const load = useCallback(
    async (preserveError = false) => {
      if (financeQueues && !locationReady) {
        return;
      }

      const requestVersion = ++paymentLoadVersion.current;

      if (!canRead) {
        setPayments([]);

        setPaymentCount(0);

        setPaymentHasNext(false);

        setLoading(false);

        return;
      }

      setListError(null);

      setLoading(true);

      if (!preserveError) {
        setError(null);
      }

      try {
        const data = await listPayments({
          ...(focusedPayment ? { id: focusedPayment } : {}),
          ...(financeQueues && financeQueue !== "all" && !focusedPayment
            ? { financeQueue }
            : {}),
          ...(financeQueues && !focusedPayment
            ? {
                ...(financeBatchScope.batchId
                  ? { batchId: financeBatchScope.batchId }
                  : {}),
                ...(financeBatchScope.membershipBatchId
                  ? { membershipBatchId: financeBatchScope.membershipBatchId }
                  : {}),
              }
            : {}),
          ...(filter ? { status: filter } : {}),
          ...(proofFilter ? { proof: "missing" } : {}),
          ...(appliedPaymentQuery ? { q: appliedPaymentQuery } : {}),
          ...(dateFrom ? { dateFrom } : {}),
          ...(dateTo ? { dateTo } : {}),
          page: String(paymentPage),
          ...(handler || financeQueues
            ? { sortBy: sort.key, sortDirection: sort.direction }
            : {}),
        });

        if (requestVersion !== paymentLoadVersion.current) {
          return;
        }

        loadedListKeyRef.current = listKey;

        setLoadedListKey(listKey);

        setPayments(data.results);

        setPaymentCount(data.count);

        setPaymentPageSize(data.page_size ?? 20);

        setPaymentHasNext(Boolean(data.next));
      } catch (e) {
        if (requestVersion !== paymentLoadVersion.current) {
          return;
        }

        if (
          !financeQueues ||
          loadedListKeyRef.current !== listKey ||
          (e instanceof ApiError && [401, 403].includes(e.status))
        ) {
          setPayments([]);

          setPaymentCount(0);

          setPaymentHasNext(false);

          loadedListKeyRef.current = null;

          setLoadedListKey(null);
        }

        setListError(
          e instanceof Error ? e.message : "Failed to load payments.",
        );

        setError(e instanceof Error ? e.message : "Failed to load payments.");
      } finally {
        if (requestVersion === paymentLoadVersion.current) {
          setLoading(false);
        }
      }
    },
    [
      canRead,
      financeQueues,
      financeQueue,
      locationReady,
      listKey,
      appliedPaymentQuery,
      dateFrom,
      dateTo,
      filter,
      proofFilter,
      focusedPayment,
      paymentPage,
      handler,
      sort,
    ],
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (canRead) {
      return subscribeLiveRefresh(load, [
        "task",
        "staff-message",
        "staff-group",
      ]);
    }
  }, [canRead, load]);

  useEffect(() => {
    if (!canVerify) {
      setAdjustmentPayment(null);

      if (financeQueues) {
        setReviewPayment(null);

        setReviewDecision(null);

        setReviewNotes({});
      }
    }
  }, [canVerify, financeQueues]);

  const openLocation = useCallback(
    (
      payment: string | null,
      status: string,
      missingProof = false,
      financeLocation?: FinancePaymentLocation,
    ) => {
      if (financeQueues) {
        setFocusedPayment(payment);

        setFinanceQueue(
          payment
            ? "all"
            : (financeLocation?.queue ??
                (status || missingProof ? "all" : "ready")),
        );

        setFilter(payment ? "" : status);

        setProofFilter(!payment && missingProof);

        setPaymentQuery(financeLocation?.q ?? "");

        setAppliedPaymentQuery(financeLocation?.q ?? "");

        setDateFrom(financeLocation?.dateFrom ?? "");

        setDateTo(financeLocation?.dateTo ?? "");

        setPaymentPage(financeLocation?.page ?? 1);

        setSort(financeLocation?.sort ?? newestHandlerSort);

        setFinanceBatchScope({
          batchId: financeLocation?.batchId ?? "",
          membershipBatchId: financeLocation?.membershipBatchId ?? "",
        });

        setFinanceReturnTo(safeFinanceReturn(financeLocation?.returnTo));

        setLocationReady(true);

        return;
      }

      setFocusedPayment(payment);

      setProofFilter(missingProof);

      // Clearing a URL from the search/filter controls keeps their local choices.
      // An alert target starts a clean search so old filters cannot hide the payment.
      if (payment || status || missingProof) {
        paymentLoadVersion.current++;

        setFilter(payment ? "" : status);

        setPaymentQuery("");

        setAppliedPaymentQuery("");

        setDateFrom("");

        setDateTo("");

        setPaymentPage(1);
      }
    },
    [financeQueues],
  );

  useEffect(() => {
    return () => {
      if (noticeTimer.current) {
        clearTimeout(noticeTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!receiptImage) {
      setReceiptPreview(null);

      return;
    }

    const url = URL.createObjectURL(receiptImage);

    setReceiptPreview(url);

    return () => {
      return URL.revokeObjectURL(url);
    };
  }, [receiptImage]);

  useEffect(() => {
    if (!reviewPayment || !financeDialog.current) {
      return;
    }

    if (!financeQueues) {
      financeNoteInput.current?.focus();
    }
  }, [reviewPayment]);

  useEffect(() => {
    const reference = form.reference_no.trim();

    setReviewedDuplicates(null);

    setDuplicateMatches([]);

    setDuplicateCheckError(false);

    if (reference.replace(/[^a-z0-9]/gi, "").length < 3) {
      setDuplicateChecking(false);

      return;
    }

    let current = true;

    setDuplicateChecking(true);

    const timer = setTimeout(() => {
      findDuplicatePayments(form.method, reference, editing?.id)
        .then((matches) => {
          if (current) {
            setDuplicateMatches(matches);
          }
        })
        .catch(() => {
          if (current) {
            setDuplicateCheckError(true);
          }
        })
        .finally(() => {
          if (current) {
            setDuplicateChecking(false);
          }
        });
    }, 350);

    return () => {
      current = false;

      clearTimeout(timer);
    };
  }, [form.method, form.reference_no, editing?.id]);

  const duplicateReviewKey = duplicateKey(
    form.method,
    form.reference_no,
    form.client,
    duplicateMatches,
  );

  function flash(msg: string) {
    if (noticeTimer.current) {
      clearTimeout(noticeTimer.current);
    }

    setNotice(msg);

    noticeTimer.current = setTimeout(() => {
      return setNotice(null);
    }, 3000);
  }

  const receiptFlow = useHandlerReceiptFlow({
    scope: handler && canRecord && canRead ? String(me?.id ?? "") : "",
    onSaved: (payment) => {
      setPayments((rows) => {
        return rows.map((row) => {
          return row.id === payment.id ? payment : row;
        });
      });

      setDetailsPayment((current) => {
        return current?.id === payment.id ? payment : current;
      });

      flash(
        payment.status === "needs_clarification"
          ? "Receipt attached. Correct and resubmit the claim to continue review."
          : payment.status === "pending"
            ? "Receipt attached. The payment remains pending review."
            : "This payment already has receipt proof.",
      );

      void load();
    },
  });

  function attachReceipt(payment: Payment) {
    detailsDialog.current?.close();

    setDetailsPayment(null);

    receiptFlow.attach(payment);
  }

  function removeReceipt() {
    scanVersion.current++;

    setScanning(false);

    setReceiptImage(null);

    setReceiptError(null);

    setScanResult(null);

    receiptDialog.current?.close();

    if (receiptInput.current) {
      receiptInput.current.value = "";
    }
  }

  function clearExtractedCandidates(nextMethod?: ReceiptType) {
    if (scanResult) {
      setForm((current) => {
        return {
          ...current,
          amount: current.amount === scanResult.amount ? "" : current.amount,
          payment_date:
            current.payment_date === scanResult.paymentDate
              ? ""
              : current.payment_date,
          reference_no:
            current.reference_no === scanResult.referenceNumber
              ? ""
              : current.reference_no,
          receipt_time:
            current.receipt_time === scanResult.receiptTime
              ? ""
              : current.receipt_time,
          receipt_name:
            current.receipt_name === scanResult.receiptName
              ? ""
              : current.receipt_name,
          receipt_phone:
            current.receipt_phone === scanResult.receiptPhone
              ? ""
              : current.receipt_phone,
          ...(nextMethod ? { method: nextMethod } : {}),
        };
      });
    } else if (nextMethod) {
      setForm((current) => {
        return { ...current, method: nextMethod };
      });
    }
  }

  function selectReceipt(file: File | null) {
    if (!file) {
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setReceiptError(
        "Image not selected. Use a JPG, PNG, or WebP receipt image.",
      );

      if (receiptInput.current) {
        receiptInput.current.value = "";
      }

      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setReceiptError(
        `Image not selected. This file is ${(file.size / (1024 * 1024)).toFixed(1)} MB; the maximum is 5 MB. Choose a smaller image.`,
      );

      if (receiptInput.current) {
        receiptInput.current.value = "";
      }

      return;
    }

    if (file.size === 0) {
      setReceiptError(
        "Image not selected. This file is empty. Choose another receipt image.",
      );

      if (receiptInput.current) {
        receiptInput.current.value = "";
      }

      return;
    }

    scanVersion.current += 1;

    setScanning(false);

    setError(null);

    setReceiptError(null);

    clearExtractedCandidates();

    receiptDialog.current?.close();

    setReceiptImage(file);

    setScanResult(null);
  }

  async function onRecord(e: React.FormEvent) {
    e.preventDefault();

    if (recording.current) {
      return;
    }

    if (!form.client) {
      setError("Search for and select a client before recording the payment.");

      return;
    }

    if (handler && receiptError) {
      setError("Replace or remove the receipt image before recording.");

      return;
    }

    recording.current = true;

    setSaving(true);

    setError(null);

    try {
      if (form.reference_no.trim()) {
        const matches = await findDuplicatePayments(
          form.method,
          form.reference_no.trim(),
          editing?.id,
        );

        setDuplicateMatches(matches);

        setDuplicateCheckError(false);

        if (
          matches.length &&
          reviewedDuplicates !==
            duplicateKey(form.method, form.reference_no, form.client, matches)
        ) {
          setError(
            "This reference matches an existing payment. Review the match below before recording.",
          );

          return;
        }
      }

      if (handler && !receiptImage && !editing?.proof_file) {
        const confirmed = await receiptFlow.confirm({
          client: recordClient?.full_name || "Selected client",
          amount: form.amount,
          date: form.payment_date,
          method: form.method,
          reference: form.reference_no,
          editing: Boolean(editing),
        });

        if (!confirmed) {
          return;
        }
      }

      const record = {
        client: form.client,
        batch: recordClient?.batch,
        amount: form.amount,
        payment_date: form.payment_date,
        method: form.method,
        reference_no: form.reference_no,
        ...{
          receipt_time: form.receipt_time,
          receipt_name: form.receipt_name,
          receipt_phone: form.receipt_phone,
        },
      };

      let created = editing
        ? await updatePayment(editing.id, editing.version ?? 1, record)
        : await createPayment(record);

      const proofToUpload = receiptImage;

      let proofAttached = false;

      let proofError: string | null = null;

      if (proofToUpload) {
        try {
          created = await uploadProof(created.id, proofToUpload);

          proofAttached = true;
        } catch (uploadError) {
          proofError =
            uploadError instanceof Error
              ? uploadError.message
              : "Upload failed.";

          if (!handler) {
            setError(
              `Payment was recorded, but its proof was not attached: ${proofError}`,
            );
          }
        }
      }

      if (handler) {
        receiptFlow.recorded(
          created,
          proofError ? proofToUpload : null,
          proofError,
        );
      }

      if (!proofToUpload || proofAttached) {
        flash(
          editing
            ? "Payment corrected and returned to pending review."
            : proofAttached
              ? "Payment recorded with private proof (pending verification)."
              : handler
                ? "Payment recorded without a receipt. Attach proof later to continue review."
                : "Payment recorded (pending verification).",
        );
      }

      setForm((f) => {
        return {
          ...f,
          amount: "",
          reference_no: "",
          receipt_time: "",
          receipt_name: "",
          receipt_phone: "",
        };
      });

      setEditing(null);

      setProof(null);

      receiptDialog.current?.close();

      setReceiptImage(null);

      setReceiptError(null);

      if (receiptInput.current) {
        receiptInput.current.value = "";
      }

      setScanResult(null);

      setDuplicateMatches([]);

      setReviewedDuplicates(null);

      load(Boolean(proofToUpload && !proofAttached));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not record payment.");
    } finally {
      recording.current = false;

      setSaving(false);
    }
  }

  function edit(payment: Payment) {
    setEditing(payment);

    setRecordClient({
      id: payment.client,
      batch: payment.batch,
      batch_number: "",
      full_name: payment.client_name ?? "Selected client",
      unit_model: "",
    });

    setForm({
      client: String(payment.client),
      amount: payment.amount,
      payment_date: payment.payment_date,
      method: payment.method,
      reference_no: payment.reference_no,
      receipt_time: payment.receipt_time ?? "",
      receipt_name: payment.receipt_name ?? "",
      receipt_phone: payment.receipt_phone ?? "",
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function scanReceipt() {
    if (!receiptImage) {
      setReceiptError("Choose a receipt image first.");

      return;
    }

    const requestVersion = ++scanVersion.current;

    const image = receiptImage;

    const template = receiptType;

    setScanning(true);

    setError(null);

    setReceiptError(null);

    setScanResult(null);

    try {
      const result = await scanPaymentReceipt(image, template);

      if (requestVersion !== scanVersion.current) {
        return;
      }

      setScanResult(result);

      setForm((current) => {
        return {
          ...current,
          amount: result.amount ?? current.amount,
          payment_date: result.paymentDate ?? "",
          method: result.template,
          reference_no: result.referenceNumber ?? current.reference_no,
          receipt_time: result.receiptTime ?? "",
          receipt_name: result.receiptName ?? "",
          receipt_phone: result.receiptPhone ?? "",
        };
      });
    } catch (e) {
      if (requestVersion !== scanVersion.current) {
        return;
      }

      setReceiptError(
        e instanceof Error ? e.message : "Receipt could not be scanned.",
      );
    } finally {
      if (requestVersion === scanVersion.current) {
        setScanning(false);
      }
    }
  }

  async function viewProof(id: string | number) {
    setError(null);

    try {
      const { url } = await getProofUrl(id);

      window.open(url, "_blank", "noopener");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open proof.");
    }
  }

  function openFinanceReview(
    payment: Payment,
    decision: ReviewDecision | null = null,
  ) {
    setError(null);

    setReviewError(null);

    setReviewDecision(decision);

    setReviewConflict(false);

    setReviewClosing(false);

    setReviewPayment(payment);
  }

  async function decide() {
    if (
      !reviewPayment ||
      !reviewDecision ||
      reviewSaving ||
      reviewSubmitting.current ||
      (financeQueues && reviewConflict)
    ) {
      return;
    }

    const paymentId = String(reviewPayment.id);

    const reviewNote = reviewNotes[paymentId]?.trim() ?? "";

    if (reviewNote.length < 2) {
      setReviewError("Add a review note before deciding.");

      financeNoteInput.current?.focus();

      return;
    }

    setReviewError(null);

    reviewSubmitting.current = true;

    setReviewSaving(true);

    try {
      if (reviewStage === "FINANCE") {
        await decidePayment(
          reviewPayment.id,
          reviewDecision,
          reviewPayment.version,
          reviewNote,
        );
      } else {
        await reviewPaymentOperations(reviewPayment.id, {
          stage: reviewStage,
          decision: reviewDecision === "verified" ? "APPROVED" : "RETURNED",
          notes: reviewNote,
          version: reviewPayment.version!,
        });
      }

      flash(
        reviewStage === "FINANCE"
          ? `Payment ${reviewDecision.replace("_", " ")}.`
          : "Operational review saved.",
      );

      setReviewNotes((current) => {
        const next = { ...current };

        delete next[paymentId];

        return next;
      });

      setReviewClosing(true);

      load();
    } catch (e) {
      if (
        financeQueues &&
        e instanceof ApiError &&
        [401, 403].includes(e.status)
      ) {
        setReviewPayment(null);

        setReviewDecision(null);

        setReviewNotes({});

        setError(e.message);
      } else {
        setReviewError(e instanceof Error ? e.message : "Action failed.");

        if (financeQueues && e instanceof ApiError && e.status === 409) {
          setReviewConflict(true);
        }
      }
    } finally {
      reviewSubmitting.current = false;

      setReviewSaving(false);
    }
  }

  async function lookupBalance() {
    if (!balanceClient) {
      setError("Search for and select a client first.");

      return;
    }

    setError(null);

    setBalance(null);

    try {
      setBalance(await getBalance(balanceClient));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Balance lookup failed.");
    }
  }

  function resetPaymentPage() {
    paymentLoadVersion.current += 1;

    setPaymentPage(1);
  }

  function changePaymentPage(next: number) {
    paymentLoadVersion.current += 1;

    setPaymentPage(next);
  }

  const paymentExportFilters = {
    ...(financeQueues && financeBatchScope.batchId
      ? { batchId: financeBatchScope.batchId }
      : {}),
    ...(filter ? { status: filter } : {}),
    ...(appliedPaymentQuery ? { q: appliedPaymentQuery } : {}),
    ...(dateFrom ? { dateFrom } : {}),
    ...(dateTo ? { dateTo } : {}),
  };

  return {
    recordPaymentFormProps: {
      handler,
      removeReceipt,
      onRecord,
      editing,
      scanning,
      receiptType,
      scanVersion,
      setScanning,
      clearExtractedCandidates,
      setScanResult,
      setReceiptType,
      setReceiptDragging,
      selectReceipt,
      receiptDragging,
      receiptInput,
      receiptPreview,
      receiptDialog,
      receiptImage,
      receiptError,
      scanReceipt,
      scanResult,
      recordClient,
      setRecordClient,
      setForm,
      form,
      duplicateChecking,
      duplicateCheckError,
      duplicateMatches,
      reviewedDuplicates,
      duplicateReviewKey,
      setReviewedDuplicates,
      saving,
      setEditing,
    },
    receiptViewerDialogProps: {
      receiptDialog,
      receiptImage,
      receiptPreview,
      recordClient,
      form,
    },
    financeReviewDialogProps: {
      reviewAllowed: canVerify,
      reviewConflict,
      denyReview: () => {
        setReviewPayment(null);

        setReviewDecision(null);

        setReviewNotes({});

        setPayments([]);

        setPaymentCount(0);

        setPaymentHasNext(false);

        loadedListKeyRef.current = null;

        setLoadedListKey(null);

        setListError(
          "Finance access changed. Reload the workspace before continuing.",
        );

        setError(
          "Finance access changed. Reload the workspace before continuing.",
        );
      },
      reloadReview: (payment: Payment) => {
        setReviewPayment(payment);

        setReviewDecision(null);

        setReviewError(null);

        setReviewConflict(false);
      },
      closeReview,
      finishReview,
      reviewStage,
      financeDialog,
      setReviewPayment,
      setReviewDecision,
      setReviewError,
      reviewSaving,
      reviewPayment,
      decide,
      financeNoteInput,
      reviewNotes,
      setReviewNotes,
      reviewDecision,
      reviewError,
    },
    paymentDetailsDialogProps: {
      onAttachProof: handler && canRecord ? attachReceipt : undefined,
      detailsDialog,
      setDetailsPayment,
      detailsPayment,
      viewProof,
    },
    paymentListPanelProps: {
      financeBatchScope,
      financeReturnTo,
      clearFinanceBatchScope: () => {
        setFinanceBatchScope({ batchId: "", membershipBatchId: "" });

        setPaymentPage(1);
      },
      financeQueue,
      setFinanceQueue,
      hasListSnapshot: financeQueues ? loadedListKey === listKey : true,
      attachReceipt,
      listError,
      sort,
      onSort: (key: PaymentSortField) => {
        setSort((current) => {
          return nextHandlerSort(current, key);
        });

        setPaymentPage(1);
      },
      onResetSort: () => {
        setSort(newestHandlerSort);

        setPaymentPage(1);
      },
      reviewStage,
      focusedPayment,
      setFocusedPayment,
      setFilter,
      proofFilter,
      setProofFilter,
      resetPaymentPage,
      paymentQuery,
      appliedPaymentQuery,
      paymentPage,
      load,
      setAppliedPaymentQuery,
      setPaymentQuery,
      dateFrom,
      dateTo,
      setDateFrom,
      setDateTo,
      filter,
      me,
      paymentExportFilters,
      setError,
      loading,
      paymentCount,
      payments,
      setDetailsPayment,
      canVerify,
      setAdjustmentPayment,
      viewProof,
      openFinanceReview,
      canRecord,
      edit,
      changePaymentPage,
      paymentPageSize,
      paymentHasNext,
    },
    me,
    receiptFlow,
    canRead,
    openLocation,
    canRecord,
    canVerify,
    adjustmentPayment,
    setAdjustmentPayment,
    load,
    setDetailsPayment,
    setBalance,
    setPayments,
    flash,
    error,
    notice,
    setError,
    setNotice,
    balanceClientChoice,
    setBalanceClientChoice,
    setBalanceClient,
    lookupBalance,
    balanceClient,
    balance,
  };
}
