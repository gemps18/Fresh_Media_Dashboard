import clsx from "clsx";
import { ArrowRight, CalendarDays, Pencil, Trash2, UserCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import Badge from "@/components/ui/Badge";
import { useAccountStore } from "@/store/useAccountStore";
import { useLeadStore } from "@/store/useLeadStore";
import { useFormat } from "@/lib/format";
import { todayISO } from "@/lib/dates";
import { LEAD_STAGES, clientOf, isOpen } from "@/lib/leads";
import type { Lead, LeadStage } from "@/types";

export default function LeadCard({
  lead,
  onOpen,
  onMove,
  onDelete,
}: {
  lead: Lead;
  onOpen: () => void;
  onMove: () => void; // asks to make a signed lead a client
  onDelete: () => void; // asks before deleting
}) {
  const { t } = useTranslation();
  const { ago, date, money } = useFormat();
  const accounts = useAccountStore((s) => s.accounts);
  const updateLead = useLeadStore((s) => s.updateLead);

  const name = lead.name || t("leads.untitled");
  const today = todayISO();
  const due = lead.nextActionDate;
  const dueText = due && date(due, { day: "numeric", month: "short" }); // short, to fit the column
  const late = isOpen(lead) && !!due && due < today;
  const isToday = isOpen(lead) && due === today;

  return (
    <li className="rounded-xl bg-surface p-3">
      <button
        type="button"
        onClick={onOpen}
        className="block w-full text-left leading-snug font-medium break-words hover:text-primary"
      >
        {name}
      </button>
      {lead.value !== undefined && (
        <p className="mt-0.5 text-sm font-semibold">{money(lead.value)}</p>
      )}

      {(lead.nextAction || due) && (
        <div className="mt-2 space-y-1.5 text-sm">
          {lead.nextAction && (
            <p className="flex gap-1.5 break-words">
              <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-muted" />
              <span className="sr-only">{t("leads.fieldNextAction")}:</span>
              <span className="min-w-0">{lead.nextAction}</span>
            </p>
          )}
          {due && (
            <Badge
              className={clsx(
                late && "bg-danger-soft text-[#a31515]",
                isToday && "bg-warning-soft text-[#6b4f00]",
                !late && !isToday && "bg-canvas text-ink",
              )}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              {isToday ? t("tasks.today") : late ? t("tasks.overdue", { date: dueText }) : dueText}
            </Badge>
          )}
        </div>
      )}

      <dl className="mt-2 space-y-0.5 text-xs text-muted">
        <div className="flex flex-wrap gap-x-1">
          <dt>{t("leads.fieldFirstContact")}:</dt>
          <dd>{lead.firstContact ? date(lead.firstContact) : "–"}</dd>
        </div>
        <div className="flex flex-wrap gap-x-1">
          <dt>{t("leads.lastUpdate")}:</dt>
          <dd>{ago(lead.lastUpdate)}</dd>
        </div>
      </dl>

      <select
        value={lead.stage}
        onChange={(e) => updateLead(lead.id, { stage: e.target.value as LeadStage })}
        aria-label={t("leads.stageOf", { name })}
        className="mt-3 h-9 w-full cursor-pointer rounded-full bg-canvas px-3 text-xs text-ink outline-none focus:ring-2 focus:ring-primary/40"
      >
        {LEAD_STAGES.map((stage) => (
          <option key={stage} value={stage}>
            {t(`leads.stages.${stage}`)}
          </option>
        ))}
      </select>

      {clientOf(lead, accounts) ? (
        <Badge className="mt-2 bg-success-soft text-[#1b5e20]">
          <UserCheck className="h-3.5 w-3.5" />
          {t("leads.isClient")}
        </Badge>
      ) : (
        lead.stage === "signed" && (
          <button
            type="button"
            onClick={onMove}
            disabled={!lead.name.trim()}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full bg-primary px-3 py-2 text-xs font-medium text-white hover:brightness-110 disabled:opacity-40"
          >
            <UserCheck className="h-3.5 w-3.5" />
            {t("leads.move")}
          </button>
        )
      )}

      <div className="mt-2 flex flex-wrap justify-between gap-1 border-t border-canvas pt-2 text-xs font-medium">
        <button
          type="button"
          onClick={onOpen}
          aria-label={t("leads.editOf", { name })}
          className="flex items-center gap-1.5 rounded-full px-2 py-1.5 text-primary hover:bg-canvas"
        >
          <Pencil className="h-3.5 w-3.5" />
          {t("leads.edit")}
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={t("leads.deleteOf", { name })}
          className="flex items-center gap-1.5 rounded-full px-2 py-1.5 text-danger hover:bg-canvas"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {t("leads.deleteShort")}
        </button>
      </div>
    </li>
  );
}
