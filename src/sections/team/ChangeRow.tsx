import {
  CalendarClock,
  Handshake,
  Lightbulb,
  ListTodo,
  NotebookPen,
  UserPen,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAccountStore } from "@/store/useAccountStore";
import { useTaskStore } from "@/store/useTaskStore";
import { useFormat } from "@/lib/format";
import { fieldLabel, hasValues, isDateField, type Change, type ChangeType } from "@/lib/changes";

const ICON: Record<ChangeType, LucideIcon> = {
  tasks: ListTodo,
  ideas: Lightbulb,
  events: CalendarClock,
  leads: Handshake,
  accounts: Users,
  notes: NotebookPen,
  team_members: UserPen,
};

const UNTITLED: Partial<Record<ChangeType, string>> = {
  tasks: "tasks.untitled",
  ideas: "planner.untitled",
  events: "events.untitled",
  leads: "leads.untitled",
};

/* Turns a stored value into what the dashboard shows for it */
function useValueText() {
  const { t } = useTranslation();
  const { date, money } = useFormat();
  const accounts = useAccountStore((s) => s.accounts);
  const members = useTaskStore((s) => s.members);

  return (type: ChangeType, field: string, value: unknown): string => {
    if (field === "done") return t(value ? "changes.done" : "changes.open");
    if (field === "weekly") return t(value ? "changes.yes" : "changes.no");
    if (value === null || value === undefined) {
      return field === "assigneeId" ? t("tasks.unassigned") : t("changes.empty");
    }
    if (typeof value === "number") return field === "value" ? money(value) : String(value);
    const text = String(value);
    if (field === "assigneeId") {
      return members.find((m) => m.id === text)?.name ?? t("changes.formerMember");
    }
    if (field === "accountId") {
      return accounts.find((a) => a.id === text)?.name ?? t("changes.formerClient");
    }
    if (isDateField(field) && /^\d{4}-\d{2}-\d{2}$/.test(text)) return date(text);
    if (field === "stage") {
      return t(`${type === "leads" ? "leads" : "planner"}.stages.${text}`, text);
    }
    if (field === "priority") return t(`planner.priorities.${text}`, text);
    if (field === "kind") return t(`events.kind.${text}`, text);
    if (field === "timeZone") return t(`events.zones.${text}`, text);
    return text;
  };
}

export default function ChangeRow({ change }: { change: Change }) {
  const { t } = useTranslation();
  const { time } = useFormat();
  const accounts = useAccountStore((s) => s.accounts);
  const members = useTaskStore((s) => s.members);
  const valueText = useValueText();

  const { item_type: type, action } = change;
  const Icon = ICON[type] ?? ListTodo;
  const name =
    members.find((m) => m.id === change.actor_id)?.name ||
    change.actor_name ||
    t("changes.formerMember");
  const kind = t(`changes.item.${type}`);
  const untitled = UNTITLED[type];
  const title = type === "notes" ? kind : change.title || (untitled ? t(untitled) : kind);
  const client =
    type === "accounts"
      ? null
      : (accounts.find((a) => a.id === change.account_id)?.name ?? change.account_name);

  const fields = Object.entries(change.fields);
  const values = fields.filter(([, f]) => hasValues(f));
  const others = type === "notes" ? [] : fields.filter(([, f]) => !hasValues(f));

  return (
    <li className="flex items-start gap-3 border-b border-canvas px-2 py-3 last:border-0">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="break-words">
          {t(`changes.did.${action}`, { name })} <span className="font-semibold">{title}</span>
        </p>
        <p className="text-sm break-words text-muted">
          {[type === "notes" ? null : kind, client].filter(Boolean).join(" · ")}
        </p>
        {fields.length > 0 && (
          <ul className="mt-1.5 space-y-0.5 text-sm break-words">
            {values.map(([field, f]) => (
              <li key={field}>
                <span className="text-muted">{t(fieldLabel(type, field))}:</span>{" "}
                {valueText(type, field, f.from)} <span aria-hidden="true">→</span>
                <span className="sr-only">{t("changes.to")}</span>{" "}
                <span className="font-medium">{valueText(type, field, f.to)}</span>
              </li>
            ))}
            {others.length > 0 && (
              <li>
                <span className="text-muted">{t("changes.alsoEdited")}:</span>{" "}
                {others.map(([field]) => t(fieldLabel(type, field))).join(", ")}
              </li>
            )}
          </ul>
        )}
      </div>
      <time dateTime={change.at} className="shrink-0 text-sm text-muted">
        {time(change.at)}
      </time>
    </li>
  );
}
