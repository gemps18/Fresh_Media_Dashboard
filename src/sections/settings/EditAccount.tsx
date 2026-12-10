import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import AccountFields from "./AccountFields";
import { draftFromAccount, parseDraft, type Draft, type DraftError } from "./accountDraft";
import { useAccountStore, useActiveAccount } from "@/store/useAccountStore";
import type { Account } from "@/types";

function EditForm({ account }: { account: Account }) {
  const { t } = useTranslation();
  const updateAccount = useAccountStore((s) => s.updateAccount);
  const [draft, setDraft] = useState<Draft>(() => draftFromAccount(account));
  const [error, setError] = useState<DraftError | null>(null);
  const [saved, setSaved] = useState(false);

  const change = (next: Draft) => {
    setDraft(next);
    setError(null);
    setSaved(false);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = parseDraft(draft);
    if (result.kind === "error") {
      setError(result.error);
      setSaved(false);
      return;
    }
    const patch = result.value;
    updateAccount(account.id, patch);
    setDraft(draftFromAccount({ ...account, ...patch }));
    setError(null);
    setSaved(true);
  };

  return (
    <Card>
      <h3 className="mb-5 text-xl font-semibold">
        {t("settings.editTitle", { name: account.name })}
      </h3>
      <form onSubmit={onSubmit} noValidate>
        <AccountFields draft={draft} onChange={change} idPrefix="edit" />
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="rounded-full bg-primary px-6 py-2 text-sm font-medium text-white hover:brightness-110"
          >
            {t("settings.save")}
          </button>
          {saved && (
            <span role="status" className="text-sm font-medium text-success">
              {t("settings.saved")}
            </span>
          )}
          {error && (
            <span role="alert" className="text-sm text-danger">
              {t(`settings.errors.${error}`)}
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}

export default function EditAccount() {
  const account = useActiveAccount();
  /* key: start with a fresh form whenever the active account changes */
  return <EditForm key={account.id} account={account} />;
}
