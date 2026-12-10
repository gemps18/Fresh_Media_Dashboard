import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import AccountFields from "./AccountFields";
import { emptyDraft, parseDraft, type Draft, type DraftError } from "./accountDraft";
import { useAccountStore } from "@/store/useAccountStore";
import { todayISO } from "@/lib/dates";
import type { Account } from "@/types";

export default function AddAccount() {
  const { t } = useTranslation();
  const addAccount = useAccountStore((s) => s.addAccount);
  const setActive = useAccountStore((s) => s.setActiveAccount);

  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [error, setError] = useState<DraftError | null>(null);
  const [addedName, setAddedName] = useState("");

  const change = (next: Draft) => {
    setDraft(next);
    setError(null);
    setAddedName("");
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = parseDraft(draft);
    if (result.kind === "error") {
      setError(result.error);
      return;
    }
    const account: Account = {
      id: crypto.randomUUID(),
      ...result.value,
      dataAsOf: todayISO(),
      followers: {},
      posts: { tt: [], ig: [], yt: [] },
      hashtags: [],
    };
    addAccount(account);
    setActive(account.id);
    setDraft(emptyDraft());
    setError(null);
    setAddedName(account.name);
  };

  return (
    <Card>
      <h3 className="text-xl font-semibold">{t("settings.addTitle")}</h3>
      <p className="mb-5 text-sm text-muted">{t("settings.addHint")}</p>
      <form onSubmit={onSubmit} noValidate>
        <AccountFields draft={draft} onChange={change} idPrefix="add" />
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="rounded-full bg-primary px-6 py-2 text-sm font-medium text-white hover:brightness-110"
          >
            {t("settings.add")}
          </button>
          {addedName && (
            <span role="status" className="text-sm font-medium text-success">
              {t("settings.added", { name: addedName })}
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
