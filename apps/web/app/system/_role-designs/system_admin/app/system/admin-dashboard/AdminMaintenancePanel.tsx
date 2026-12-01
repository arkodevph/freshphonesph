import Link from "next/link";
import { retentionScopeLabels } from "@freshphones/contracts";
import type { Me } from "@/lib/api";
import { canOpenWorkspace } from "@/lib/workspace-access";
import WorkspaceProgress from "@/app/system/_role-designs/system_admin/components/WorkspaceProgress";
import type { useAdminOverview } from "./useAdminOverview";
import styles from "./admin-dashboard.module.css";

const tools = [
  {
    href: "/system/notification-settings",
    label: "Notification settings",
    description: "Templates, reminders and staff email",
  },
  {
    href: "/system/retention",
    label: "Data retention",
    description: "Policies, requests and legal holds",
  },
  {
    href: "/system/operations-monitor",
    label: "Operations monitor",
    description: "Review handoffs and follow-ups",
  },
  {
    href: "/system/tasks",
    label: "Assigned tasks",
    description: "Work, evidence and review results",
  },
];

const requestLabels = {
  PENDING: "Awaiting decision",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  FILES_PENDING: "File cleanup pending",
  COMPLETED: "Completed",
};

type Retention = ReturnType<typeof useAdminOverview>["retention"];

export default function AdminMaintenancePanel({
  me,
  retention,
  retentionAccess,
}: {
  me: Me;
  retention: Retention;
  retentionAccess: boolean;
}) {
  return (
    <aside className={styles.maintenance}>
      <section className={styles.panel} aria-label="Maintenance tools">
        <div className={styles.sectionHeading}>
          <h2>Maintenance</h2>
        </div>
        <ul className={styles.tools}>
          {tools
            .filter((tool) => {
              return canOpenWorkspace(me.role, tool.href, me.permissions);
            })
            .map((tool) => {
              return (
                <li key={tool.href}>
                  <Link href={tool.href}>
                    <strong>{tool.label}</strong>
                    <span>{tool.description}</span>
                  </Link>
                </li>
              );
            })}
        </ul>
      </section>
      {retentionAccess && (
        <section
          className={styles.panel}
          aria-label="Recent retention requests"
          aria-busy={retention.loading}
        >
          <div className={styles.sectionHeading}>
            <h2>Retention requests</h2>
            <Link href="/system/retention">View all</Link>
          </div>
          {retention.error && (
            <div className={styles.error} role="alert">
              <p>
                {retention.error}
                {retention.data ? " Showing the last loaded requests." : ""}
              </p>
              <button
                type="button"
                className={styles.button}
                disabled={retention.loading}
                onClick={() => {
                  void retention.reload();
                }}
              >
                Retry retention
              </button>
            </div>
          )}
          <div className={styles.progress}>
            {retention.loading && (
              <WorkspaceProgress
                label={
                  retention.data
                    ? "Refreshing retention requests…"
                    : "Loading retention requests…"
                }
              />
            )}
          </div>
          {retention.data && retention.data.items.length === 0 && (
            <p className={styles.empty}>No retention requests recorded.</p>
          )}
          {retention.data && retention.data.items.length > 0 && (
            <>
              <ul className={styles.requests}>
                {retention.data.items.slice(0, 4).map((request) => {
                  return (
                    <li key={request.id}>
                      <strong>{retentionScopeLabels[request.scope]}</strong>
                      <span>{requestLabels[request.status]}</span>
                      <small>Requested by {request.requestedBy.name}</small>
                    </li>
                  );
                })}
              </ul>
              <p className={styles.footnote}>
                Latest {Math.min(retention.data.items.length, 4)} of{" "}
                {retention.data.total} requests
              </p>
            </>
          )}
        </section>
      )}
    </aside>
  );
}
