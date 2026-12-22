import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import NewPassword from "./NewPassword";
import SignIn from "./SignIn";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";
import WorkspaceGate from "./WorkspaceGate";

function Centered({ children }: { children: ReactNode }) {
  return <div className="grid min-h-screen place-items-center p-4">{children}</div>;
}

export default function AuthGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const ready = useAuthStore((s) => s.ready);
  const session = useAuthStore((s) => s.session);
  const recovering = useAuthStore((s) => s.recovering);

  if (!supabase) {
    return (
      <Centered>
        <Card className="max-w-md">
          <h1 className="text-xl font-semibold">{t("auth.notConfigured")}</h1>
          <p className="mt-2 text-sm text-muted">{t("auth.notConfiguredHint")}</p>
        </Card>
      </Centered>
    );
  }

  if (!ready) {
    return (
      <Centered>
        <p role="status" className="text-muted">
          {t("auth.loading")}
        </p>
      </Centered>
    );
  }

  if (!session) return <SignIn />;
  if (recovering) return <NewPassword email={session.user.email ?? ""} />;
  return <WorkspaceGate>{children}</WorkspaceGate>;
}
