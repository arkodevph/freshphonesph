"use client";

import { useMe } from "@/lib/useMe";
import WorkspaceProgress from "@/app/system/_role-designs/system_admin/components/WorkspaceProgress";
import AdminDashboard from "./admin-dashboard/AdminDashboard";

export default function DashboardPage() {
  const me = useMe();

  if (!me) {
    return <WorkspaceProgress label="Loading workspace…" />;
  }

  return <AdminDashboard key={me.id} me={me} />;
}
