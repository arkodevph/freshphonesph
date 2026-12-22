"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";
import { useMe } from "@/lib/useMe";
import { workspaceDesignRole } from "@/lib/workspace-design-role";
import RoleDesignLoading from "./RoleDesignLoading";

const views = {
  ceo: dynamic(
    () =>
      import("@/app/system/_role-designs/ceo/app/system/operations-monitor/page"),
    { loading: RoleDesignLoading },
  ),
  system_admin: dynamic(
    () => {
      return import("@/app/system/_role-designs/system_admin/app/system/operations-monitor/page");
    },
    { loading: RoleDesignLoading },
  ),
  coo: dynamic(
    () =>
      import("@/app/system/_role-designs/coo/app/system/operations-monitor/page"),
    { loading: RoleDesignLoading },
  ),
  operations_coordinator: dynamic(
    () => {
      return import("@/app/system/_role-designs/operations_coordinator/app/system/operations-monitor/page");
    },
    { loading: RoleDesignLoading },
  ),
};

export default function RolePage(props: Record<string, never>) {
  return (
    <Suspense fallback={<RoleDesignLoading />}>
      <OperationsMonitorRolePage {...props} />
    </Suspense>
  );
}

function OperationsMonitorRolePage(props: Record<string, never>) {
  const me = useMe();

  if (!me) {
    return <RoleDesignLoading />;
  }

  const role = workspaceDesignRole(me.role);

  const View = role && role in views ? views[role as keyof typeof views] : null;

  if (!View) {
    return <p role="alert">No access to this workspace.</p>;
  }

  return <View key={me.id + ":" + role} {...props} />;
}
