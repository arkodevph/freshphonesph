"use client";

import dynamic from "next/dynamic";
import { useMe } from "@/lib/useMe";
import { workspaceDesignRole } from "@/lib/workspace-design-role";
import RoleDesignLoading from "./RoleDesignLoading";

const views = {
  ceo: dynamic(
    () => import("@/app/system/_role-designs/ceo/app/system/clients/page"),
    { loading: RoleDesignLoading },
  ),
  system_admin: dynamic(
    () => {
      return import("@/app/system/_role-designs/system_admin/app/system/clients/page");
    },
    { loading: RoleDesignLoading },
  ),
  coo: dynamic(
    () => import("@/app/system/_role-designs/coo/app/system/clients/page"),
    { loading: RoleDesignLoading },
  ),
  batch_manager: dynamic(
    () => {
      return import("@/app/system/_role-designs/batch_manager/app/system/clients/page");
    },
    { loading: RoleDesignLoading },
  ),
  finance_officer: dynamic(
    () => {
      return import("@/app/system/_role-designs/finance_officer/app/system/clients/page");
    },
    { loading: RoleDesignLoading },
  ),
  records: dynamic(
    () => {
      return import("@/app/system/_role-designs/records/app/system/clients/page");
    },
    { loading: RoleDesignLoading },
  ),
  batch_handler: dynamic(
    () => {
      return import("@/app/system/_role-designs/batch_handler/app/system/clients/page");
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
