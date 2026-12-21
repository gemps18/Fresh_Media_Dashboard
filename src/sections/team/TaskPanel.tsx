import { useState, type ReactNode } from "react";
import clsx from "clsx";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import SidePanel from "@/components/ui/SidePanel";
import { useAccountStore } from "@/store/useAccountStore";
import { useTaskStore } from "@/store/useTaskStore";
import { assigneeOf } from "@/lib/tasks";
import type { Task } from "@/types";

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

function PanelBody({ task, onClose }: { task: Task; onClose: () => void }) {
  const { t } = useTranslation();
  const accounts = useAccountStore((s) => s.accounts);
  const members = useTaskStore((s) => s.members);
  const updateTask = useTaskStore((s) => s.updateTask);
  const removeTask = useTaskStore((s) => s.removeTask);
  const [confirming, setConfirming] = useState(false);
  const patch = (p: Partial<Task>) => updateTask(task.id, p);

  return (
    <div className="space-y-5">
      <Field label={t("tasks.fieldTitle")} id="task-title">
        <input
          id="task-title"
          value={task.title}
          onChange={(e) => patch({ title: e.target.value })}
          className={field}
        />
      </Field>
      <Field label={t("tasks.fieldDetails")} id="task-details">
        <textarea
          id="task-details"
          rows={4}
          value={task.details}
          onChange={(e) => patch({ details: e.target.value })}
          placeholder={t("tasks.detailsPlaceholder")}
          className={clsx(field, "resize-y")}
        />
      </Field>
      <Field label={t("tasks.fieldAssignee")} id="task-assignee">
        <select
          id="task-assignee"
          value={assigneeOf(task, members)?.id ?? ""}
          onChange={(e) => patch({ assigneeId: e.target.value || undefined })}
          className={clsx(field, "cursor-pointer")}
        >
          <option value="">{t("tasks.unassigned")}</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t("tasks.fieldClient")} id="task-client">
        <select
          id="task-client"
          value={task.accountId}
          onChange={(e) => patch({ accountId: e.target.value })}
          className={clsx(field, "cursor-pointer")}
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t("tasks.fieldDeadline")} id="task-deadline">
        <input
          id="task-deadline"
          type="date"
          value={task.dueDate ?? ""}
          onChange={(e) => patch({ dueDate: e.target.value || undefined })}
          className={field}
        />
      </Field>

      <div className="border-t border-canvas pt-5">
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="flex items-center gap-2 text-sm font-medium text-danger hover:underline"
        >
          <Trash2 className="h-4 w-4" />
          {t("tasks.delete")}
        </button>
        <ConfirmDialog
          open={confirming}
          title={t("tasks.delete")}
          message={t("tasks.confirmDelete")}
          confirmLabel={t("tasks.confirmYes")}
          onConfirm={() => {
            removeTask(task.id);
            onClose();
          }}
          onCancel={() => setConfirming(false)}
        />
      </div>
    </div>
  );
}

export default function TaskPanel({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <SidePanel open={task !== null} onClose={onClose} title={t("tasks.panelTitle")}>
      {task && <PanelBody key={task.id} task={task} onClose={onClose} />}
    </SidePanel>
  );
}
