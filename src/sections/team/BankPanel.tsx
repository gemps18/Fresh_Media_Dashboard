import { useState } from "react";
import clsx from "clsx";
import { ArrowRight, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import IdeaBriefFields from "@/components/ui/IdeaBriefFields";
import SidePanel from "@/components/ui/SidePanel";
import { useAccountStore } from "@/store/useAccountStore";
import { usePlannerStore } from "@/store/usePlannerStore";
import { useUiStore } from "@/store/useUiStore";
import { useFormat } from "@/lib/format";
import type { Idea } from "@/types";

const field =
  "w-full rounded-xl bg-canvas px-4 py-2.5 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40";
const label = "mb-1.5 block text-xs font-medium text-muted";

function PanelBody({ idea, author, onClose }: { idea: Idea; author: string; onClose: () => void }) {
  const { t } = useTranslation();
  const { date } = useFormat();
  const accounts = useAccountStore((s) => s.accounts);
  const setActiveAccount = useAccountStore((s) => s.setActiveAccount);
  const updateIdea = usePlannerStore((s) => s.updateIdea);
  const removeIdea = usePlannerStore((s) => s.removeIdea);
  const setSelectedIdea = useUiStore((s) => s.setSelectedIdea);
  const setSection = useUiStore((s) => s.setSection);
  const [confirming, setConfirming] = useState(false);

  /* The planner shows one client at a time, so switch to this idea's client first */
  const openPlanner = () => {
    setActiveAccount(idea.accountId);
    setSelectedIdea(idea.id);
    setSection("develop");
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        {t("bank.addedOn", { name: author, date: date(Date.parse(idea.createdAt)) })}
      </p>
      <div>
        <label htmlFor="bank-title" className={label}>
          {t("planner.pickIdea")}
        </label>
        <input
          id="bank-title"
          value={idea.title}
          onChange={(e) => updateIdea(idea.id, { title: e.target.value })}
          className={field}
        />
      </div>
      <div>
        <label htmlFor="bank-client" className={label}>
          {t("tasks.fieldClient")}
        </label>
        <select
          id="bank-client"
          value={idea.accountId}
          onChange={(e) => updateIdea(idea.id, { accountId: e.target.value })}
          className={clsx(field, "cursor-pointer")}
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      <IdeaBriefFields idea={idea} />

      <button
        type="button"
        onClick={openPlanner}
        className="flex items-center gap-2 rounded-full bg-primary-soft px-4 py-2 text-sm font-semibold text-primary hover:brightness-95"
      >
        {t("bank.openPlanner")}
        <ArrowRight className="h-4 w-4" />
      </button>

      <div className="border-t border-canvas pt-5">
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="flex items-center gap-2 text-sm font-medium text-danger hover:underline"
        >
          <Trash2 className="h-4 w-4" />
          {t("planner.delete")}
        </button>
        <ConfirmDialog
          open={confirming}
          title={t("planner.delete")}
          message={t("planner.confirmDelete")}
          confirmLabel={t("planner.confirmYes")}
          onConfirm={() => {
            removeIdea(idea.id);
            onClose();
          }}
          onCancel={() => setConfirming(false)}
        />
      </div>
    </div>
  );
}

export default function BankPanel({
  idea,
  author,
  onClose,
}: {
  idea: Idea | null;
  author: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <SidePanel open={idea !== null} onClose={onClose} title={t("planner.ideaDetails")}>
      {idea && <PanelBody key={idea.id} idea={idea} author={author} onClose={onClose} />}
    </SidePanel>
  );
}
