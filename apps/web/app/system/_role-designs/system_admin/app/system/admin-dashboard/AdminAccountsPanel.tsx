import Link from "next/link";
import { ROLES } from "@/lib/api";
import WorkspaceProgress, {
  SkeletonText,
} from "@/app/system/_role-designs/system_admin/components/WorkspaceProgress";
import type { useAdminOverview } from "./useAdminOverview";
import styles from "./admin-dashboard.module.css";

type Accounts = ReturnType<typeof useAdminOverview>["accounts"];

const roleLabels = new Map(ROLES);

function count(value: number | undefined) {
  return value === undefined ? (
    <SkeletonText>000</SkeletonText>
  ) : (
    value.toLocaleString("en-PH")
  );
}

function createdDate(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

export default function AdminAccountsPanel({
  accounts,
}: {
  accounts: Accounts;
}) {
  const data = accounts.data;

  return (
    <section
      className={styles.accounts}
      aria-label="Account access"
      aria-busy={accounts.loading}
    >
      <div className={styles.summary}>
        <div className={styles.featured}>
          <span>All accounts</span>
          <strong>
            {data ? count(data.total) : accounts.error ? "—" : count(undefined)}
          </strong>
          <Link href="/system/team">Open directory</Link>
        </div>
        <div className={styles.accountStates}>
          <div>
            <span>Active</span>
            <strong>
              {data
                ? count(data.active)
                : accounts.error
                  ? "—"
                  : count(undefined)}
            </strong>
            <small>Access enabled</small>
          </div>
          <div>
            <span>Inactive</span>
            <strong>
              {data
                ? count(data.inactive)
                : accounts.error
                  ? "—"
                  : count(undefined)}
            </strong>
            <small>Access disabled</small>
          </div>
        </div>
      </div>
      <div className={styles.sectionHeading}>
        <h2>Recently created accounts</h2>
        {data && (
          <span>
            Latest {data.recent.length} of {data.total}
          </span>
        )}
      </div>
      {accounts.error && (
        <div className={styles.error} role="alert">
          <p>
            {accounts.error}
            {data ? " Showing the last loaded accounts." : ""}
          </p>
          <button
            type="button"
            className={styles.button}
            disabled={accounts.loading}
            onClick={() => {
              void accounts.reload();
            }}
          >
            Retry accounts
          </button>
        </div>
      )}
      <div className={styles.progress}>
        {accounts.loading && (
          <WorkspaceProgress
            label={data ? "Refreshing accounts…" : "Loading accounts…"}
          />
        )}
      </div>
      {data && data.recent.length === 0 && (
        <p className={styles.empty}>No accounts found.</p>
      )}
      {data && data.recent.length > 0 && (
        <ul className={styles.accountList}>
          {data.recent.map((account) => {
            return (
              <li key={account.id}>
                <Link
                  href={`/system/team?account=${encodeURIComponent(account.id)}`}
                  className={styles.accountLink}
                >
                  <span className={styles.identity}>
                    <strong>{account.full_name}</strong>
                    <span>{account.email}</span>
                  </span>
                  <span className={styles.role}>
                    {roleLabels.get(account.role) ?? account.role}
                  </span>
                  <span
                    className={styles.status}
                    data-active={account.status === "active"}
                  >
                    {account.status === "active" ? "Active" : "Inactive"}
                  </span>
                  <time dateTime={account.created_at}>
                    {createdDate(account.created_at)}
                  </time>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className={styles.footnote}>
        Account creation dates · Philippine time
      </p>
    </section>
  );
}
