import { Inbox } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "./Card";
import { useActiveAccount } from "@/store/useAccountStore";
import { useUiStore } from "@/store/useUiStore";
import { activePlatforms } from "@/lib/stats";

/* Shown when an account has no stats yet. With no handles it points to the account form;
   otherwise it points to the Import stats card. */
export default function EmptyStats({ message }: { message: string }) {
  const { t } = useTranslation();
  const account = useActiveAccount();
  const setSection = useUiStore((s) => s.setSection);
  const needsHandle = activePlatforms(account).length === 0;

  const goTo = (id: string) => {
    setSection("settings");
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ block: "start" });
    }, 80);
  };

  return (
    <Card className="py-12 text-center">
      <Inbox className="mx-auto mb-4 h-10 w-10 text-muted" aria-hidden="true" />
      <p className="mx-auto max-w-md text-muted">
        {needsHandle ? t("empty.noHandles", { name: account.name }) : message}
      </p>
      <button
        type="button"
        onClick={() => goTo(needsHandle ? "edit-account" : "import-stats")}
        className="mt-6 rounded-full bg-primary px-6 py-2 text-sm font-medium text-white hover:brightness-110"
      >
        {needsHandle ? t("empty.addHandle") : t("settings.import.title")}
      </button>
    </Card>
  );
}
