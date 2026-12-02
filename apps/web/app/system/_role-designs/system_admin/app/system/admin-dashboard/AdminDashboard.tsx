"use client";

import Link from "next/link";
import type { Me } from "@/lib/api";
import { can } from "@/lib/useMe";
import { useAdminOverview } from "./useAdminOverview";
import AdminAccountsPanel from "./AdminAccountsPanel";
import AdminMaintenancePanel from "./AdminMaintenancePanel";
import styles from "./admin-dashboard.module.css";

export default function AdminDashboard({ me }: { me: Me }) {
  if (me.role !== "system_admin" || !can(me, "ACCOUNT_MANAGE")) {
    return (
      <section>
        <h2>No access</h2>
        <p>System administrator account access is required.</p>
      </section>
    );
  }

  return <AdminWorkspace key={String(me.id)} me={me} />;
}

function AdminWorkspace({ me }: { me: Me }) {
  const retentionAccess = can(me, "RETENTION_MANAGE");

  const { accounts, retention } = useAdminOverview(retentionAccess);

  const refreshing = accounts.loading || retention.loading;

  return (
    <div className={styles.page} data-admin-dashboard>
      <div className={styles.toolbar}>
        <p>Account access &amp; maintenance</p>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.button}
            aria-label="Refresh administration overview"
            disabled={refreshing}
            onClick={() => {
              void accounts.reload();

              void retention.reload();
            }}
          >
            Refresh
          </button>
          <Link href="/system/team" className={styles.primary}>
            Manage accounts
          </Link>
        </div>
      </div>
      <div className={styles.grid}>
        <AdminAccountsPanel accounts={accounts} />
        <AdminMaintenancePanel
          me={me}
          retention={retention}
          retentionAccess={retentionAccess}
        />
      </div>
    </div>
  );
}
