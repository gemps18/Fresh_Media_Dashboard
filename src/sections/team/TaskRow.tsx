import clsx from "clsx";
import { CalendarDays, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import Badge from "@/components/ui/Badge";
import { useTaskStore } from "@/store/useTaskStore";
import { useFormat } from "@/lib/format";
import { todayISO } from "@/lib/dates";
import type { Task } from "@/types";

function Deadline({ task }: { task: Task }) {
  const { t } = useTranslation();
  const { date } = useFormat();
  const today = todayISO();
  const late = !task.done && !!task.dueDate && task.dueDate < today;
  const isToday = !task.done && task.dueDate === today;

  return (
    <Badge
      className={clsx(
        late && "bg-danger-soft text-[#a31515]",
        isToday && "bg-warning-soft text-[#6b4f00]",
        !late && !isToday && "bg-canvas text-ink",
      )}
    >
      <CalendarDays className="h-3.5 w-3.5" />
      {!task.dueDate
        ? t("tasks.noDeadline")
        : isToday
          ? t("tasks.today")
          : late
            ? t("tasks.overdue", { date: date(task.dueDate) })
            : date(task.dueDate)}
    </Badge>
  );
}

export default function TaskRow({
  task,
  client,
  assignee,
  onOpen,
}: {
  task: Task;
  client: string;
  assignee: string;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const updateTask = useTaskStore((s) => s.updateTask);
  const title = task.title || t("tasks.untitled");

  return (
    <li className="flex items-start gap-3 border-b border-canvas px-2 py-3 last:border-0">
      <input
        type="checkbox"
        checked={task.done}
        onChange={() =>
          updateTask(task.id, {
            done: !task.done,
            doneAt: task.done ? undefined : new Date().toISOString(),
          })
        }
        aria-label={t(task.done ? "tasks.markOpen" : "tasks.markDone", { title })}
        className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-primary"
      />
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 text-left hover:text-primary"
      >
        <span className="min-w-[180px] flex-1">
          <span
            className={clsx(
              "block font-medium break-words",
              task.done && "text-muted line-through",
            )}
          >
            {title}
          </span>
          {task.details && (
            <span className="block truncate text-sm text-muted">{task.details}</span>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <Badge className="bg-primary-soft text-[#0d4f92]">{client}</Badge>
          <Badge className="bg-canvas text-ink">
            <UserRound className="h-3.5 w-3.5" />
            {assignee}
          </Badge>
          <Deadline task={task} />
        </span>
      </button>
    </li>
  );
}
