"use client";

import { HandlerStaffAlerts } from "./HandlerStaffAlerts";
import { useMe } from "@/lib/useMe";
import { isBatchHandler } from "@/lib/handler-workspace";
import WorkspaceProgress from "@/components/WorkspaceProgress";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Select from "./Select";
import {
  Bell,
  CheckCircle,
  ClipboardText,
  CreditCard,
  ChatCircle,
  Users,
  Files,
} from "@phosphor-icons/react";
import {
  getStaffAlerts,
  readAllStaffAlerts,
  readStaffAlert,
  type StaffAlert,
  type StaffAlertPage,
  type StaffAlertScope,
} from "@/lib/api";
import { subscribeLiveRefresh } from "@/lib/live-records";
import { ApiError } from "@/lib/ts-api";
import styles from "./staff-alerts.module.css";
import WorkspacePopover from "./WorkspacePopover";

export function StaffAlerts(props: Parameters<typeof StandardStaffAlerts>[0]) {
  const me = useMe();

  return isBatchHandler(me?.role) ? (
    <HandlerStaffAlerts {...props} />
  ) : (
    <StandardStaffAlerts {...props} />
  );
}

function StandardStaffAlerts({
  open,
  onToggle,
  onClose,
  canFinance,
  canResults,
  canSupport,
  canAccounts,
  canEnrollments,
  canWorkflow,
}: {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  canFinance: boolean;
  canResults: boolean;
  canSupport: boolean;
  canAccounts: boolean;
  canEnrollments: boolean;
  canWorkflow: boolean;
}) {
  const router = useRouter();

  const panelId = useId();

  const bell = useRef<HTMLButtonElement>(null);

  const [snapshot, setSnapshot] = useState<StaffAlertPage | null>(null);

  const [snapshotView, setSnapshotView] = useState("");

  const [scope, setScope] = useState<StaffAlertScope>("all");

  const [page, setPage] = useState(1);

  const [unreadOnly, setUnreadOnly] = useState(false);

  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);

  const sequence = useRef(0);

  const pendingReads = useRef(new Set<string>());

  const load = useCallback(async () => {
    if (scope === "workflow" && !canWorkflow) {
      setScope("all");

      return;
    }

    if (scope === "finance" && !canFinance) {
      setScope("all");

      return;
    }

    if (scope === "results" && !canResults) {
      setScope("all");

      return;
    }

    if (scope === "support" && !canSupport) {
      setScope("all");

      return;
    }

    if (scope === "accounts" && !canAccounts) {
      setScope("all");

      return;
    }

    if (scope === "enrollments" && !canEnrollments) {
      setScope("all");

      return;
    }

    const request = ++sequence.current;

    setLoading(true);

    try {
      const result = await getStaffAlerts(page, unreadOnly, scope);

      if (request !== sequence.current) {
        return;
      }

      setError(null);

      const lastPage = Math.max(1, Math.ceil(result.total / result.pageSize));

      if (page > lastPage) {
        setPage(lastPage);

        return;
      }

      setSnapshot(result);

      setSnapshotView(`${scope}:${page}:${unreadOnly}`);
    } catch (error) {
      if (request !== sequence.current) {
        return;
      }

      if (error instanceof ApiError && [401, 403].includes(error.status)) {
        setSnapshot(null);
      }

      setError(
        error instanceof Error ? error.message : "Could not load staff alerts.",
      );
    } finally {
      if (request === sequence.current) {
        setLoading(false);
      }
    }
  }, [
    page,
    unreadOnly,
    scope,
    canFinance,
    canResults,
    canSupport,
    canAccounts,
    canEnrollments,
    canWorkflow,
  ]);

  const currentLoad = useRef(load);

  currentLoad.current = load;

  useEffect(() => {
    // Let stream readiness supply the initial badge, even if the panel is closed.
    const refresh = () => void currentLoad.current();
    const stop = subscribeLiveRefresh(refresh);
    const fallback = setTimeout(() => {
      if (sequence.current === 0) refresh();
    }, 750);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 30_000);
    return () => {
      stop();
      clearTimeout(fallback);
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  async function read(alert?: StaffAlert) {
    const key = alert
      ? `${alert.entity}:${alert.id}:${alert.kind}:${alert.entity === "task" ? alert.deadline : alert.version}`
      : "all";

    if (alert?.readAt) {
      return true;
    }

    if ((!alert && busy) || pendingReads.current.has(key)) {
      return false;
    }

    pendingReads.current.add(key);

    setBusy(true);

    setActionError(null);

    try {
      if (alert) {
        await readStaffAlert(alert);
      } else {
        await readAllStaffAlerts(scope);
      }

      return true;
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Could not update the alert. Please try again.",
      );

      return false;
    } finally {
      pendingReads.current.delete(key);

      setBusy(pendingReads.current.size > 0);

      void currentLoad.current();
    }
  }

  const waitingForView =
    loading && (!snapshot || snapshotView !== `${scope}:${page}:${unreadOnly}`);

  const unread = snapshot?.unreadCount ?? 0;

  const label = error
    ? "Notifications: unable to refresh staff alerts"
    : !snapshot
      ? "Notifications: loading staff alerts"
      : `Notifications: ${unread} unread staff alerts`;

  return (
    <div className="system-popover-anchor">
      <button
        ref={bell}
        type="button"
        className={`system-icon-button ${styles.bell}`}
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <Bell className="h-[19px] w-[19px]" />
        {(unread > 0 || error) && (
          <span className={styles.badge} aria-hidden="true">
            {error ? "!" : unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      <WorkspacePopover
        open={open}
        id={panelId}
        className={`system-popover system-notifications-popover ${styles.panel}`}
        aria-label="Staff alerts"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            onClose();

            bell.current?.focus();
          }
        }}
      >
        <header className={styles.heading}>
          <div>
            <h2>
              Notifications <span className={styles.unreadCount}>{unread}</span>
            </h2>
            <p>
              {snapshot
                ? `${snapshot.filteredCount} ${snapshot.filteredCount === 1 ? "update" : "updates"}`
                : "Your tasks and reminders"}
            </p>
          </div>
          <button
            type="button"
            disabled={
              busy ||
              loading ||
              Boolean(error) ||
              !snapshot?.filteredUnreadCount
            }
            onClick={() => {
              return void read();
            }}
          >
            {busy ? "Updating…" : "Mark all as read"}
          </button>
        </header>
        <div className={styles.controls}>
          <div className={styles.category}>
            <span id={`${panelId}-category-label`} className={styles.srOnly}>
              Alert category
            </span>
            <Select
              id={`${panelId}-category`}
              labelId={`${panelId}-category-label`}
              value={scope}
              fitViewport
              options={[
                { value: "all", label: "All activity" },
                { value: "tasks", label: "Tasks" },
                ...(canWorkflow
                  ? [{ value: "workflow", label: "Workflow" }]
                  : []),
                ...(canFinance ? [{ value: "finance", label: "Finance" }] : []),
                ...(canResults ? [{ value: "results", label: "Results" }] : []),
                ...(canSupport ? [{ value: "support", label: "Support" }] : []),
                ...(canAccounts
                  ? [{ value: "accounts", label: "Accounts" }]
                  : []),
                ...(canEnrollments
                  ? [{ value: "enrollments", label: "Enrollments" }]
                  : []),
              ]}
              onValueChange={(value) => {
                setScope(value as StaffAlertScope);

                setPage(1);

                setActionError(null);
              }}
            />
          </div>
          <button
            type="button"
            aria-pressed={unreadOnly}
            className={styles.unreadToggle}
            onClick={() => {
              setUnreadOnly(!unreadOnly);

              setPage(1);
            }}
          >
            Unread{unreadOnly && <CheckCircle size={14} />}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              return void load();
            }}
          >
            Refresh
          </button>
        </div>
        {actionError && (
          <p role="alert" className={styles.error}>
            {actionError}
          </p>
        )}
        {error ? (
          <p role="alert" className={styles.error}>
            {error}{" "}
            <button
              type="button"
              onClick={() => {
                return void load();
              }}
            >
              Retry alerts
            </button>
          </p>
        ) : waitingForView ? (
          <WorkspaceProgress
            className={styles.state}
            label="Loading staff alerts…"
          />
        ) : !snapshot?.items.length ? (
          <div className={styles.state}>
            <strong>
              {unreadOnly && snapshot?.filteredCount
                ? "No unread alerts in this view"
                : scope === "enrollments"
                  ? "No enrollment alerts"
                  : scope === "workflow"
                    ? "No workflow handoffs awaiting you"
                    : scope === "tasks"
                      ? "No tasks awaiting your work"
                      : scope === "finance"
                        ? "No payments awaiting verification"
                        : scope === "results"
                          ? "No Finance results yet"
                          : scope === "accounts"
                            ? "No account events yet"
                            : scope === "support"
                              ? "No Support alerts awaiting your attention"
                              : "No staff alerts"}
            </strong>
            <p>
              {unreadOnly && snapshot?.filteredCount
                ? "Read alerts stay available while their work is current. Completed or reassigned work leaves this view."
                : scope === "workflow"
                  ? "Evidence reviews, corrections and open follow-ups appear here when they need your attention."
                  : scope === "enrollments"
                    ? "Pending requests appear for their current Manager and COO. Agents receive their approval or rejection results."
                    : scope === "accounts"
                      ? "Staff account creation, role changes and sign-in access changes will appear here."
                      : scope === "results"
                        ? "Verified, rejected and clarification decisions will appear here."
                        : scope === "support"
                          ? "New concerns, assignments and customer replies will appear for their responsible staff."
                          : "New assignments, reminders, enrollments and relevant Finance or Support updates will appear here."}
            </p>
          </div>
        ) : (
          <ul className={styles.list} data-compact="true" aria-busy={loading}>
            {snapshot.items.map((alert) => {
              return (
                <li key={`${alert.entity}:${alert.id}:${alert.kind}`}>
                  <Link
                    href={alert.targetPath}
                    className={styles.item}
                    data-unread={!alert.readAt}
                    data-kind={alert.kind}
                    aria-label={`${alert.title}: ${alert.message}`}
                    onClick={(event) => {
                      if (
                        event.metaKey ||
                        event.ctrlKey ||
                        event.shiftKey ||
                        event.altKey
                      ) {
                        return;
                      }

                      event.preventDefault();

                      void read(alert).then((success) => {
                        if (success) {
                          onClose();

                          router.push(alert.targetPath);
                        }
                      });
                    }}
                  >
                    <span className={styles.activityIcon} aria-hidden="true">
                      {alert.entity === "task" ? (
                        <ClipboardText />
                      ) : alert.entity === "payment" ? (
                        <CreditCard />
                      ) : alert.entity === "support" ? (
                        <ChatCircle />
                      ) : alert.entity === "account" ? (
                        <Users />
                      ) : (
                        <Files />
                      )}
                      {!alert.readAt && <i />}
                    </span>
                    <div>
                      <strong>{alert.title}</strong>
                      <p>{alert.message}</p>
                      <small>
                        {new Date(alert.occurredAt).toLocaleString("en-PH", {
                          timeZone: "Asia/Manila",
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}{" "}
                        PHT
                      </small>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <footer className={styles.footer}>
          {snapshot && snapshot.total > snapshot.pageSize && (
            <nav aria-label="Staff alert pages">
              <button
                type="button"
                disabled={loading || page === 1}
                onClick={() => {
                  return setPage(page - 1);
                }}
              >
                Previous
              </button>
              <span>Page {page}</span>
              <button
                type="button"
                disabled={
                  loading ||
                  !snapshot ||
                  page * snapshot.pageSize >= snapshot.total
                }
                onClick={() => {
                  return setPage(page + 1);
                }}
              >
                Next
              </button>
            </nav>
          )}
          <Link href="/system/notifications" onClick={onClose}>
            View all alerts
          </Link>
        </footer>
      </WorkspacePopover>
    </div>
  );
}
