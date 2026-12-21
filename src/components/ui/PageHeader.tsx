import type { ReactNode } from "react";
import { useActiveAccount } from "@/store/useAccountStore";

export default function PageHeader({
  title,
  actions,
  context,
}: {
  title: string;
  actions?: ReactNode;
  context?: string; // replaces the account name on pages that cover every account
}) {
  const account = useActiveAccount();

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold">{title}</h1>
        <p className="mt-1 text-sm text-muted">
          {context ?? account.name} <span className="mx-1">/</span>
          <span className="text-primary">{title}</span>
        </p>
      </div>
      {actions}
    </div>
  );
}
