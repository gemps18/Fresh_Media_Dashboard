import { useState, type FormEvent } from "react";
import clsx from "clsx";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/ui/Card";
import FilterChips, { type Chip } from "@/components/ui/FilterChips";
import PageHeader from "@/components/ui/PageHeader";
import TaskPanel from "./TaskPanel";
import TaskRow from "./TaskRow";
import { useAccountStore, useActiveAccount } from "@/store/useAccountStore";
import { useAuthStore } from "@/store/useAuthStore";
import { useTaskStore } from "@/store/useTaskStore";
import { useUiStore } from "@/store/useUiStore";
import { UNASSIGNED, assigneeOf, matchesPerson, sortTasks, type TaskFilters } from "@/lib/tasks";

const input =
  "h-11 rounded-full bg-canvas px-5 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40";

function AddTask({
  person,
  client,
  onAdded,
}: {
  person: string; // the filters in use, which the form starts from
  client: string;
  onAdded: (assignee: string, client: string) => void;
}) {
  const { t } = useTranslation();
  const accounts = useAccountStore((s) => s.accounts);
  const active = useActiveAccount();
  const me = useAuthStore((s) => s.session?.user.id);
  const members = useTaskStore((s) => s.members);
  const addTask = useTaskStore((s) => s.addTask);

  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [pickedPerson, setPickedPerson] = useState<string | null>(null);
  const [pickedClient, setPickedClient] = useState<string | null>(null);

  const mine = members.some((m) => m.id === me) && me ? me : UNASSIGNED;
  const assignee = pickedPerson ?? (person === "all" ? mine : person);
  const wanted = pickedClient ?? (client === "all" ? active.id : client);
  const accountId = accounts.some((a) => a.id === wanted) ? wanted : active.id;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    addTask({
      accountId,
      title: trimmed,
      assigneeId: assignee === UNASSIGNED ? undefined : assignee,
      dueDate: dueDate || undefined,
    });
    onAdded(assignee, accountId);
    setTitle("");
    setDueDate("");
    setPickedPerson(null);
    setPickedClient(null);
  };

  const label = "mb-1.5 block px-2 text-xs font-medium text-muted";

  return (
    <Card className="mb-6">
      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-[2]">
          <label htmlFor="new-task-title" className={label}>
            {t("tasks.fieldTitle")}
          </label>
          <input
            id="new-task-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("tasks.titlePlaceholder")}
            className={clsx(input, "w-full")}
          />
        </div>
        <div className="min-w-[140px] flex-1">
          <label htmlFor="new-task-assignee" className={label}>
            {t("tasks.fieldAssignee")}
          </label>
          <select
            id="new-task-assignee"
            value={assignee}
            onChange={(e) => setPickedPerson(e.target.value)}
            className={clsx(input, "w-full cursor-pointer")}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
            <option value={UNASSIGNED}>{t("tasks.unassigned")}</option>
          </select>
        </div>
        <div className="min-w-[140px] flex-1">
          <label htmlFor="new-task-client" className={label}>
            {t("tasks.fieldClient")}
          </label>
          <select
            id="new-task-client"
            value={accountId}
            onChange={(e) => setPickedClient(e.target.value)}
            className={clsx(input, "w-full cursor-pointer")}
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[140px] flex-1">
          <label htmlFor="new-task-deadline" className={label}>
            {t("tasks.fieldDeadline")}
          </label>
          <input
            id="new-task-deadline"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className={clsx(input, "w-full")}
          />
        </div>
        <button
          type="submit"
          className="flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-white hover:brightness-110"
        >
          <Plus className="h-4 w-4" />
          {t("tasks.add")}
        </button>
      </form>
    </Card>
  );
}

/* Unlike the other pages, this one shows every client at once and ignores the account switcher */
export default function Todo() {
  const { t } = useTranslation();
  const accounts = useAccountStore((s) => s.accounts);
  const me = useAuthStore((s) => s.session?.user.id);
  const { available, members, tasks } = useTaskStore();
  const [filters, setFilters] = useState<TaskFilters>({
    person: "all",
    client: "all",
    done: false,
  });
  const openId = useUiStore((s) => s.openTaskId);
  const setOpenId = useUiStore((s) => s.setOpenTask);

  const header = <PageHeader title={t("nav.todo")} context={t("tasks.allClients")} />;

  if (!available) {
    return (
      <>
        {header}
        <Card>
          <h2 className="font-semibold">{t("tasks.setupTitle")}</h2>
          <p className="mt-1 text-sm text-muted">{t("tasks.setupHint")}</p>
        </Card>
      </>
    );
  }

  /* First by person, then by client: the client counts follow the chosen person */
  const inStatus = tasks.filter((x) => x.done === filters.done);
  const forPerson = inStatus.filter((x) => matchesPerson(x, filters.person, members));
  const client = accounts.some((a) => a.id === filters.client) ? filters.client : "all";
  const visible = sortTasks(forPerson.filter((x) => client === "all" || x.accountId === client));

  const countFor = (person: string) =>
    inStatus.filter((x) => matchesPerson(x, person, members)).length;

  const people: Chip[] = [
    { value: "all", label: t("tasks.everyone"), count: inStatus.length },
    ...members.map((m) => ({
      value: m.id,
      label: m.id === me ? t("tasks.you", { name: m.name }) : m.name,
      count: countFor(m.id),
    })),
    { value: UNASSIGNED, label: t("tasks.unassigned"), count: countFor(UNASSIGNED) },
  ];
  const clients: Chip[] = [
    { value: "all", label: t("tasks.allClients"), count: forPerson.length },
    ...accounts.map((a) => ({
      value: a.id,
      label: a.name,
      count: forPerson.filter((x) => x.accountId === a.id).length,
    })),
  ];

  return (
    <>
      {header}

      {/* A new task must be visible, so a filter that would hide it is cleared */}
      <AddTask
        person={filters.person}
        client={client}
        onAdded={(assignee, accountId) =>
          setFilters((f) => ({
            person: f.person === assignee ? f.person : "all",
            client: f.client === accountId ? f.client : "all",
            done: false,
          }))
        }
      />

      <div className="mb-6 space-y-3">
        <FilterChips
          label={t("tasks.fieldAssignee")}
          chips={people}
          value={filters.person}
          onChange={(person) => setFilters((f) => ({ ...f, person }))}
        />
        <FilterChips
          label={t("tasks.fieldClient")}
          chips={clients}
          value={client}
          onChange={(value) => setFilters((f) => ({ ...f, client: value }))}
        />
        <FilterChips
          label={t("tasks.status")}
          chips={[
            { value: "open", label: t("tasks.open"), count: tasks.filter((x) => !x.done).length },
            { value: "done", label: t("tasks.done"), count: tasks.filter((x) => x.done).length },
          ]}
          value={filters.done ? "done" : "open"}
          onChange={(value) => setFilters((f) => ({ ...f, done: value === "done" }))}
        />
      </div>

      <Card className="p-4">
        {visible.length === 0 ? (
          <p className="p-2 text-muted">
            {t(tasks.length === 0 ? "tasks.empty" : "tasks.noMatches")}
          </p>
        ) : (
          <ul>
            {visible.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                client={accounts.find((a) => a.id === task.accountId)?.name ?? "–"}
                assignee={assigneeOf(task, members)?.name ?? t("tasks.unassigned")}
                onOpen={() => setOpenId(task.id)}
              />
            ))}
          </ul>
        )}
      </Card>

      <TaskPanel
        task={tasks.find((x) => x.id === openId) ?? null}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}
