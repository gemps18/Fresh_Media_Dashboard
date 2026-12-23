import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { Bell, CalendarDays, Handshake, ListTodo, UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import Badge from "@/components/ui/Badge";
import SidePanel from "@/components/ui/SidePanel";
import { useAccountStore } from "@/store/useAccountStore";
import { useAuthStore } from "@/store/useAuthStore";
import { useLeadStore } from "@/store/useLeadStore";
import { useTaskStore } from "@/store/useTaskStore";
import { useUiStore } from "@/store/useUiStore";
import { todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import {
  countUnread,
  newestMoment,
  notificationsFor,
  type Notification,
} from "@/lib/notifications";
import { supabase } from "@/lib/supabase";

/* Today's date, also when the page stays open past midnight */
function useToday() {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(todayISO()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return today;
}

/* Until when this person has seen their notifications. It is kept with their login, so it follows
   them to other devices. If saving fails, they only show as unread again after a reload. */
function useSeenAt() {
  const saved: unknown = useAuthStore((s) => s.session?.user.user_metadata.notifications_seen_at);
  const [local, setLocal] = useState("");
  const remote = typeof saved === "string" ? saved : "";
  const save = (at: string) => {
    setLocal(at);
    supabase?.auth.updateUser({ data: { notifications_seen_at: at } }).catch(() => undefined);
  };
  return [remote > local ? remote : local, save] as const;
}

function Row({
  notification: n,
  unread,
  today,
  onOpen,
}: {
  notification: Notification;
  unread: boolean;
  today: string;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const { ago, date } = useFormat();
  const accounts = useAccountStore((s) => s.accounts);
  const members = useTaskStore((s) => s.members);

  const { item, dueDate } = n;
  const title =
    item.type === "task"
      ? item.task.title || t("tasks.untitled")
      : item.lead.name || t("leads.untitled");
  const Icon = n.kind === "assigned" ? UserPlus : item.type === "task" ? ListTodo : Handshake;

  let detail: string | undefined;
  if (n.kind === "assigned" && item.type === "task") {
    const by = members.find((m) => m.id === item.task.assignedBy)?.name;
    detail = `${by ? t("notifications.assignedBy", { name: by }) : t("notifications.assigned")} · ${ago(n.at)}`;
  } else if (item.type === "task") {
    detail = accounts.find((a) => a.id === item.task.accountId)?.name;
  } else {
    detail = item.lead.nextAction || t("leads.fieldNextAction");
  }

  const late = !!dueDate && dueDate < today;
  const isToday = dueDate === today;

  return (
    <li className="border-b border-canvas last:border-0">
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-start gap-3 rounded-xl px-2 py-3 text-left hover:bg-canvas"
      >
        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className={clsx("block break-words", unread ? "font-semibold" : "font-medium")}>
            {title}
          </span>
          <span className="block text-sm break-words text-muted">{detail}</span>
          {dueDate && (
            <Badge
              className={clsx(
                "mt-1.5",
                late && "bg-danger-soft text-[#a31515]",
                isToday && "bg-warning-soft text-[#6b4f00]",
                !late && !isToday && "bg-canvas text-ink",
              )}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              {isToday
                ? t("tasks.today")
                : late
                  ? t("tasks.overdue", { date: date(dueDate) })
                  : date(dueDate)}
            </Badge>
          )}
        </span>
        {unread && (
          <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-primary">
            <span className="sr-only">{t("notifications.new")}</span>
          </span>
        )}
      </button>
    </li>
  );
}

export default function NotificationBell({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const tasks = useTaskStore((s) => s.tasks);
  const leads = useLeadStore((s) => s.leads);
  const setSection = useUiStore((s) => s.setSection);
  const setOpenTask = useUiStore((s) => s.setOpenTask);
  const setOpenLead = useUiStore((s) => s.setOpenLead);
  const today = useToday();
  const [seenAt, saveSeenAt] = useSeenAt();
  const [open, setOpen] = useState(false);
  const [seenBefore, setSeenBefore] = useState(""); // keeps the "new" dots while the panel is open

  const { assigned, deadlines } = notificationsFor(userId, tasks, leads, today, seenAt);
  const all = [...assigned, ...deadlines];
  const unread = countUnread(all, seenAt);

  const onOpen = () => {
    setSeenBefore(seenAt);
    setOpen(true);
    if (unread > 0) saveSeenAt(newestMoment(all, seenAt));
  };

  const goTo = ({ item }: Notification) => {
    setOpen(false);
    if (item.type === "task") {
      setOpenTask(item.task.id);
      setSection("todo");
    } else {
      setOpenLead(item.lead.id);
      setSection("leads");
    }
  };

  const groups = [
    { id: "assigned", list: assigned },
    { id: "deadlines", list: deadlines },
  ].filter((g) => g.list.length > 0);

  return (
    <>
      <button
        type="button"
        data-tour="notifications"
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-label={
          unread > 0 ? t("notifications.unread", { count: unread }) : t("topbar.notifications")
        }
        title={t("topbar.notifications")}
        className="relative rounded-full p-1.5 hover:bg-canvas"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] leading-none font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {/* Outside the top bar, whose own layer would leave the panel behind the sidebar */}
      {createPortal(
        <SidePanel open={open} onClose={() => setOpen(false)} title={t("topbar.notifications")}>
          {groups.length === 0 ? (
            <p className="text-muted">{t("notifications.empty")}</p>
          ) : (
            <div className="space-y-6">
              {groups.map((group) => (
                <section key={group.id}>
                  <h3 className="mb-1 px-2 text-sm font-semibold">
                    {t(`notifications.${group.id}Title`)}
                  </h3>
                  <ul>
                    {group.list.map((n) => (
                      <Row
                        key={n.id}
                        notification={n}
                        unread={n.at > seenBefore}
                        today={today}
                        onOpen={() => goTo(n)}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </SidePanel>,
        document.body,
      )}
    </>
  );
}
