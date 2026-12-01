"use client";

import { useMe } from "@/lib/useMe";
import WorkspaceProgress from "@/app/system/_role-designs/records/components/WorkspaceProgress";
import RecordsDashboard from "./records-dashboard/RecordsDashboard";

export default function DashboardPage() {
  const me = useMe();

  if (!me) {
    return <WorkspaceProgress label="Loading workspace…" />;
  }

  return <RecordsDashboard key={me.id} me={me} />;
}
