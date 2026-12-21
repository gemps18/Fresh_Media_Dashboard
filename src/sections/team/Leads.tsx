import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import PageHeader from "@/components/ui/PageHeader";
import LeadCard from "./LeadCard";
import LeadPanel from "./LeadPanel";
import { useAccountStore } from "@/store/useAccountStore";
import { useLeadStore } from "@/store/useLeadStore";
import { useUiStore } from "@/store/useUiStore";
import { useFormat } from "@/lib/format";
import { todayISO } from "@/lib/dates";
import {
  LEAD_STAGES,
  LEAD_STAGE_COLOR,
  isOpen,
  moveToClients,
  parseValue,
  sameNameClient,
  sortLeads,
  totalValue,
} from "@/lib/leads";

const input =
  "h-11 w-full rounded-full bg-canvas px-5 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40";

function AddLead() {
  const { t } = useTranslation();
  const addLead = useLeadStore((s) => s.addLead);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [value, setValue] = useState("");
  const [firstContact, setFirstContact] = useState(todayISO);
  const [nextAction, setNextAction] = useState("");

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    addLead({
      name: trimmed,
      contact: contact.trim(),
      value: parseValue(value),
      firstContact: firstContact || undefined,
      nextAction: nextAction.trim(),
    });
    setName("");
    setContact("");
    setValue("");
    setFirstContact(todayISO());
    setNextAction("");
  };

  const label = "mb-1.5 block px-2 text-xs font-medium text-muted";

  return (
    <Card className="mb-6">
      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
        <div className="min-w-[200px] flex-[2]">
          <label htmlFor="new-lead-name" className={label}>
            {t("leads.fieldName")}
          </label>
          <input
            id="new-lead-name"
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("leads.namePlaceholder")}
            className={input}
          />
        </div>
        <div className="min-w-[200px] flex-[2]">
          <label htmlFor="new-lead-contact" className={label}>
            {t("leads.fieldContact")}
          </label>
          <input
            id="new-lead-contact"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder={t("leads.contactPlaceholder")}
            className={input}
          />
        </div>
        <div className="min-w-[140px] flex-1">
          <label htmlFor="new-lead-value" className={label}>
            {t("leads.fieldValue")}
          </label>
          <input
            id="new-lead-value"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className={input}
          />
        </div>
        <div className="min-w-[140px] flex-1">
          <label htmlFor="new-lead-first-contact" className={label}>
            {t("leads.fieldFirstContact")}
          </label>
          <input
            id="new-lead-first-contact"
            type="date"
            value={firstContact}
            onChange={(e) => setFirstContact(e.target.value)}
            className={input}
          />
        </div>
        <div className="min-w-[200px] flex-[2]">
          <label htmlFor="new-lead-next-action" className={label}>
            {t("leads.fieldNextAction")}
          </label>
          <input
            id="new-lead-next-action"
            value={nextAction}
            onChange={(e) => setNextAction(e.target.value)}
            placeholder={t("leads.nextActionPlaceholder")}
            className={input}
          />
        </div>
        <button
          type="submit"
          className="flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-white hover:brightness-110"
        >
          <Plus className="h-4 w-4" />
          {t("leads.add")}
        </button>
      </form>
    </Card>
  );
}

/* Potential clients belong to no account yet, so this page ignores the account switcher */
export default function Leads() {
  const { t } = useTranslation();
  const { money } = useFormat();
  const accounts = useAccountStore((s) => s.accounts);
  const { available, leads, removeLead } = useLeadStore();
  const openId = useUiStore((s) => s.openLeadId);
  const setOpenId = useUiStore((s) => s.setOpenLead);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const header = (
    <PageHeader
      title={t("nav.leads")}
      context={t("leads.context")}
      actions={
        available && (
          <p className="text-sm text-muted">
            {t("leads.openValue")}{" "}
            <span className="ml-1 text-xl font-semibold text-ink">
              {money(totalValue(leads.filter(isOpen)))}
            </span>
          </p>
        )
      }
    />
  );

  if (!available) {
    return (
      <>
        {header}
        <Card>
          <h2 className="font-semibold">{t("leads.setupTitle")}</h2>
          <p className="mt-1 text-sm text-muted">{t("leads.setupHint")}</p>
        </Card>
      </>
    );
  }

  const moving = leads.find((x) => x.id === movingId);
  const deleting = leads.find((x) => x.id === deletingId);
  const existing = moving && sameNameClient(moving, accounts);

  return (
    <>
      {header}
      <AddLead />

      <Card className="p-4">
        {leads.length === 0 && <p className="mb-4 px-1 text-muted">{t("leads.empty")}</p>}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {LEAD_STAGES.map((stage) => {
            const items = sortLeads(leads.filter((x) => x.stage === stage));
            return (
              <section key={stage} className="min-w-0 rounded-2xl bg-canvas p-3">
                <div className="mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: LEAD_STAGE_COLOR[stage] }}
                    />
                    <h2 className="text-sm font-semibold">{t(`leads.stages.${stage}`)}</h2>
                    <span className="ml-auto rounded-full bg-surface px-2 py-0.5 text-xs text-muted">
                      {items.length}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{money(totalValue(items))}</p>
                </div>
                {items.length === 0 ? (
                  <p className="px-1 py-3 text-xs text-muted">{t("leads.columnEmpty")}</p>
                ) : (
                  <ul className="space-y-2">
                    {items.map((lead) => (
                      <LeadCard
                        key={lead.id}
                        lead={lead}
                        onOpen={() => setOpenId(lead.id)}
                        onMove={() => setMovingId(lead.id)}
                        onDelete={() => setDeletingId(lead.id)}
                      />
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </Card>

      <LeadPanel
        lead={leads.find((x) => x.id === openId) ?? null}
        onMove={() => setMovingId(openId)}
        onClose={() => setOpenId(null)}
      />

      <ConfirmDialog
        open={moving !== undefined}
        title={t("leads.moveTitle", { name: moving?.name ?? "" })}
        message={t(existing ? "leads.moveExisting" : "leads.moveBody", {
          name: existing?.name ?? "",
        })}
        confirmLabel={t("leads.move")}
        danger={false}
        onConfirm={() => {
          if (moving) {
            moveToClients(moving);
            setOpenId(moving.id); // the panel says what to do next
          }
          setMovingId(null);
        }}
        onCancel={() => setMovingId(null)}
      />

      <ConfirmDialog
        open={deleting !== undefined}
        title={t("leads.deleteTitle", { name: deleting?.name || t("leads.untitled") })}
        message={t("leads.confirmDelete")}
        confirmLabel={t("tasks.confirmYes")}
        onConfirm={() => {
          if (deleting) removeLead(deleting.id);
          setDeletingId(null);
        }}
        onCancel={() => setDeletingId(null)}
      />
    </>
  );
}
