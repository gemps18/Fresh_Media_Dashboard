import { useState, type ReactNode } from "react";
import clsx from "clsx";
import { Trash2, UserCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import SidePanel from "@/components/ui/SidePanel";
import { useAccountStore } from "@/store/useAccountStore";
import { useLeadStore } from "@/store/useLeadStore";
import { useTaskStore } from "@/store/useTaskStore";
import { useUiStore } from "@/store/useUiStore";
import { useFormat } from "@/lib/format";
import { LEAD_STAGES, clientOf, parseValue } from "@/lib/leads";
import type { Lead, LeadStage } from "@/types";

const field =
  "w-full rounded-xl bg-canvas px-4 py-2.5 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40";

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-muted">
        {label}
      </label>
      {children}
    </div>
  );
}

function PanelBody({
  lead,
  onMove,
  onClose,
}: {
  lead: Lead;
  onMove: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { dateTime } = useFormat();
  const accounts = useAccountStore((s) => s.accounts);
  const setActive = useAccountStore((s) => s.setActiveAccount);
  const setSection = useUiStore((s) => s.setSection);
  const members = useTaskStore((s) => s.members);
  const updateLead = useLeadStore((s) => s.updateLead);
  const removeLead = useLeadStore((s) => s.removeLead);
  const [confirming, setConfirming] = useState(false);
  const patch = (p: Partial<Lead>) => updateLead(lead.id, p);

  const client = clientOf(lead, accounts);
  const author = members.find((m) => m.id === lead.createdBy)?.name;

  return (
    <div className="space-y-5">
      {client ? (
        <div className="rounded-xl bg-canvas p-4 text-sm">
          <p className="font-medium">{t("leads.clientReady", { name: client.name })}</p>
          <p className="mt-1 text-muted">{t("leads.clientHint")}</p>
          <button
            type="button"
            onClick={() => {
              setActive(client.id);
              setSection("settings");
            }}
            className="mt-2 font-medium text-primary hover:underline"
          >
            {t("leads.openSettings")}
          </button>
        </div>
      ) : (
        lead.stage === "signed" && (
          <button
            type="button"
            onClick={onMove}
            disabled={!lead.name.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-white hover:brightness-110 disabled:opacity-40"
          >
            <UserCheck className="h-4 w-4" />
            {t("leads.move")}
          </button>
        )
      )}

      <Field label={t("leads.fieldName")} id="lead-name">
        <input
          id="lead-name"
          value={lead.name}
          maxLength={60}
          onChange={(e) => patch({ name: e.target.value })}
          className={field}
        />
      </Field>
      <Field label={t("leads.fieldStage")} id="lead-stage">
        <select
          id="lead-stage"
          value={lead.stage}
          onChange={(e) => patch({ stage: e.target.value as LeadStage })}
          className={clsx(field, "cursor-pointer")}
        >
          {LEAD_STAGES.map((stage) => (
            <option key={stage} value={stage}>
              {t(`leads.stages.${stage}`)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t("leads.fieldContact")} id="lead-contact">
        <input
          id="lead-contact"
          value={lead.contact}
          onChange={(e) => patch({ contact: e.target.value })}
          placeholder={t("leads.contactPlaceholder")}
          className={field}
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("leads.fieldValue")} id="lead-value">
          <input
            id="lead-value"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={lead.value ?? ""}
            onChange={(e) => patch({ value: parseValue(e.target.value) })}
            className={field}
          />
        </Field>
        <Field label={t("leads.fieldFirstContact")} id="lead-first-contact">
          <input
            id="lead-first-contact"
            type="date"
            value={lead.firstContact ?? ""}
            onChange={(e) => patch({ firstContact: e.target.value || undefined })}
            className={field}
          />
        </Field>
      </div>
      <Field label={t("leads.fieldNextAction")} id="lead-next-action">
        <input
          id="lead-next-action"
          value={lead.nextAction}
          onChange={(e) => patch({ nextAction: e.target.value })}
          placeholder={t("leads.nextActionPlaceholder")}
          className={field}
        />
      </Field>
      <Field label={t("leads.fieldNextActionDate")} id="lead-next-date">
        <input
          id="lead-next-date"
          type="date"
          value={lead.nextActionDate ?? ""}
          onChange={(e) => patch({ nextActionDate: e.target.value || undefined })}
          className={field}
        />
      </Field>
      <Field label={t("leads.fieldNotes")} id="lead-notes">
        <textarea
          id="lead-notes"
          rows={4}
          value={lead.notes}
          onChange={(e) => patch({ notes: e.target.value })}
          className={clsx(field, "resize-y")}
        />
      </Field>

      <p className="text-xs text-muted">
        {t("leads.lastUpdate")}: {dateTime(lead.lastUpdate)}
        {author && ` · ${t("leads.addedBy", { name: author })}`}
      </p>

      <div className="border-t border-canvas pt-5">
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="flex items-center gap-2 text-sm font-medium text-danger hover:underline"
        >
          <Trash2 className="h-4 w-4" />
          {t("leads.delete")}
        </button>
        <ConfirmDialog
          open={confirming}
          title={t("leads.delete")}
          message={t("leads.confirmDelete")}
          confirmLabel={t("tasks.confirmYes")}
          onConfirm={() => {
            removeLead(lead.id);
            onClose();
          }}
          onCancel={() => setConfirming(false)}
        />
      </div>
    </div>
  );
}

export default function LeadPanel({
  lead,
  onMove,
  onClose,
}: {
  lead: Lead | null;
  onMove: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <SidePanel open={lead !== null} onClose={onClose} title={t("leads.panelTitle")}>
      {lead && <PanelBody key={lead.id} lead={lead} onMove={onMove} onClose={onClose} />}
    </SidePanel>
  );
}
