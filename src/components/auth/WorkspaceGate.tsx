import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import { startSync, stopSync } from "@/lib/cloud";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";
import { useSyncStore } from "@/store/useSyncStore";

export default function WorkspaceGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const userId = useAuthStore((s) => s.session?.user.id);
  const phase = useSyncStore((s) => s.phase);
  const message = useSyncStore((s) => s.message);

  useEffect(() => {
    if (!userId) return;
    startSync();
    return () => stopSync();
  }, [userId]);

  if (phase === "ready") return <>{children}</>;

  if (phase === "error") {
    return (
      <div className="grid min-h-screen place-items-center p-4">
        <div role="alert" className="w-full max-w-md">
          <Card>
            <h1 className="text-xl font-semibold">{t("sync.loadError")}</h1>
            <p className="mt-2 text-sm text-muted">{t("sync.loadErrorHint")}</p>
            {message && (
              <p className="mt-3 rounded-xl bg-canvas px-3 py-2 font-mono text-xs break-words">
                {message}
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={startSync}
                className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-white hover:brightness-110"
              >
                {t("sync.retry")}
              </button>
              <button
                type="button"
                onClick={() => {
                  void supabase?.auth.signOut();
                }}
                className="rounded-full bg-canvas px-5 py-2 text-sm font-medium hover:brightness-95"
              >
                {t("auth.signOut")}
              </button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <p role="status" className="text-muted">
        {t("sync.loading")}
      </p>
    </div>
  );
}
