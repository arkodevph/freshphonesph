import type { ReactNode } from "react";
import AnimatedDisclosure from "@/app/system/_role-designs/records/components/AnimatedDisclosure";

/** Keep occasional setup work available without displacing the directory. */
export default function CooActionDisclosure({
  role,
  title,
  children,
}: {
  role: string | null | undefined;
  title: string;
  children: ReactNode;
}) {
  if (role !== "coo" && role !== "records") {
    return <>{children}</>;
  }

  return (
    <AnimatedDisclosure className="coo-action-disclosure" title={title}>
      <div className="coo-action-body">{children}</div>
    </AnimatedDisclosure>
  );
}
