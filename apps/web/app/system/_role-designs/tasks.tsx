"use client";

import dynamic from "next/dynamic";
import { useMe } from "@/lib/useMe";
import { workspaceDesignRole } from "@/lib/workspace-design-role";
import RoleDesignLoading from "./RoleDesignLoading";

const views = {
  ceo: dynamic(
    () => import("@/app/system/_role-designs/ceo/app/system/tasks/page"),
    { loading: RoleDesignLoading },
  ),
  system_admin: dynamic(
    () => {
      return import("@/app/system/_role-designs/system_admin/app/system/tasks/page");
    },
    { loading: RoleDesignLoading },
  ),
  coo: dynamic(
    () => import("@/app/system/_role-designs/coo/app/system/tasks/page"),
    { loading: RoleDesignLoading },
  ),
  batch_manager: dynamic(
    () => {
      return import("@/app/system/_role-designs/batch_manager/app/system/tasks/page");
    },
    { loading: RoleDesignLoading },
  ),
  hr_payroll: dynamic(
    () => {
      return import("@/app/system/_role-designs/hr_payroll/app/system/tasks/page");
    },
    { loading: RoleDesignLoading },
  ),
  finance_officer: dynamic(
    () => {
      return import("@/app/system/_role-designs/finance_officer/app/system/tasks/page");
    },
    { loading: RoleDesignLoading },
  ),
  records: dynamic(
    () => {
      return import("@/app/system/_role-designs/records/app/system/tasks/page");
    },
    { loading: RoleDesignLoading },
  ),
  kpi_officer: dynamic(
    () => {
      return import("@/app/system/_role-designs/kpi_officer/app/system/tasks/page");
    },
    { loading: RoleDesignLoading },
  ),
  operations_coordinator: dynamic(
    () => {
      return import("@/app/system/_role-designs/operations_coordinator/app/system/tasks/page");
    },
    { loading: RoleDesignLoading },
  ),
  csr: dynamic(
    () => {
      return import("@/app/system/_role-designs/csr/app/system/tasks/page");
    },
    { loading: RoleDesignLoading },
  ),
  pioneer_agent: dynamic(
    () => {
      return import("@/app/system/_role-designs/pioneer_agent/app/system/tasks/page");
    },
    { loading: RoleDesignLoading },
  ),
  agent: dynamic(
    () => {
      return import("@/app/system/_role-designs/agent/app/system/tasks/page");
    },
    { loading: RoleDesignLoading },
  ),
  batch_handler: dynamic(
    () => {
      return import("@/app/system/_role-designs/batch_handler/app/system/tasks/page");
    },
    { loading: RoleDesignLoading },
  ),
  analytics: dynamic(
    () => {
      return import("@/app/system/_role-designs/analytics/app/system/tasks/page");
    },
    { loading: RoleDesignLoading },
  ),
};

export default function RolePage(props: Record<string, never>) {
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
