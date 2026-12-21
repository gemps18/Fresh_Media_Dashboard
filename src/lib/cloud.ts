import { supabase } from "@/lib/supabase";
import { cleanAccount, cleanEvent, cleanIdea, cleanLead, cleanTask } from "@/lib/backup";
import { capitalize } from "@/lib/tasks";
import { initialAccounts } from "@/data/accounts";
import { useAccountStore } from "@/store/useAccountStore";
import { usePlannerStore } from "@/store/usePlannerStore";
import { useEventStore } from "@/store/useEventStore";
import { useLeadStore } from "@/store/useLeadStore";
import { useTaskStore } from "@/store/useTaskStore";
import type { TeamMember } from "@/types";
import { useSyncStore } from "@/store/useSyncStore";

/* How it works
   - On sign-in the whole workspace is loaded once. The very first person creates one empty account.
   - Every change in the stores is compared with what the database last confirmed, and only the
     differences are sent, shortly after you stop typing.
   - Every 30 seconds (and when you return to the tab) a light check asks which rows changed
     on the server, and only those are downloaded.
   - Nothing is sent before the first load has finished, and an empty account list is never saved.
   - Tasks need the tables from supabase/tasks.sql, the team calendar the one from
     supabase/events.sql, and leads the one from supabase/leads.sql. Without them the rest of the app still works. */

interface Known {
  ref: unknown; // the object last synced, for a fast "unchanged" check
  json: string; // the same object as text, for a slower exact check
  at: string; // the row's updated_at on the server
}
type KnownMap = Map<string, Known>;

interface AccountRow {
  id: string;
  data: unknown;
  updated_at: string;
}
interface IdeaRow {
  id: string;
  data: unknown;
  updated_at: string;
}
type TaskRow = IdeaRow;
type EventRow = IdeaRow;
type LeadRow = IdeaRow;
interface NoteRow {
  account_id: string;
  body: string;
  updated_at: string;
}
interface Stamp {
  key: string;
  at: string;
}
interface Incoming {
  accounts: AccountRow[];
  ideas: IdeaRow[];
  notes: NoteRow[];
  tasks: TaskRow[];
  events: EventRow[];
  leads: LeadRow[];
}
interface Gone {
  accounts: string[];
  ideas: string[];
  notes: string[];
  tasks: string[];
  events: string[];
  leads: string[];
}

const PAGE = 1000;
const FLUSH_DELAY = 700;
const RETRY_DELAY = 5000;
const POLL_DELAY = 30_000;
const CHUNK = { accounts: 5, ideas: 50, notes: 50, tasks: 50, events: 50, leads: 50 } as const;

const known = {
  accounts: new Map() as KnownMap,
  ideas: new Map() as KnownMap,
  notes: new Map() as KnownMap,
  tasks: new Map() as KnownMap,
  events: new Map() as KnownMap,
  leads: new Map() as KnownMap,
};

let runId = 0; // changes on every start and stop, so late results from an old run are ignored
let flushTimer: number | null = null;
let pollTimer: number | null = null;
let inFlight = 0; // the run that is currently saving, or 0
let dirty = false; // local changes that the database hasn't confirmed yet
let applyingRemote = false; // true while server data is written into the stores
const cleanups: Array<() => void> = [];

/* ---------- Helpers ---------- */

function db() {
  if (!supabase) throw new Error("The database isn't configured.");
  return supabase;
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const pending = () => dirty || inFlight !== 0 || flushTimer !== null;

function chunks<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

async function fetchAll<T>(table: string, columns: string, orderBy: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db()
      .from(table)
      .select(columns)
      .order(orderBy)
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const page = (data ?? []) as unknown as T[];
    out.push(...page);
    if (page.length < PAGE) break;
  }
  return out;
}

async function fetchByKeys<T>(
  table: string,
  columns: string,
  keyCol: string,
  keys: string[],
): Promise<T[]> {
  const out: T[] = [];
  for (const part of chunks(keys, 50)) {
    const { data, error } = await db().from(table).select(columns).in(keyCol, part);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as unknown as T[]));
  }
  return out;
}

/* Has the table of a later feature been created? Any other problem is a real error. */
async function hasTable(table: "tasks" | "events" | "leads"): Promise<boolean> {
  const { error } = await db().from(table).select("id").limit(1);
  if (!error) return true;
  if (error.code === "PGRST205" || error.code === "42P01") return false;
  throw new Error(error.message);
}

/* ---------- Server data into the stores ---------- */

function integrate(incoming: Incoming, gone: Gone) {
  applyingRemote = true;
  try {
    const accountState = useAccountStore.getState();
    const plannerState = usePlannerStore.getState();

    const accounts = new Map(accountState.accounts.map((a) => [a.id, a] as const));
    for (const id of gone.accounts) {
      accounts.delete(id);
      known.accounts.delete(id);
    }
    for (const row of incoming.accounts) {
      const account = cleanAccount(row.data);
      if (!account || account.id !== row.id) continue;
      accounts.set(account.id, account);
      known.accounts.set(account.id, {
        ref: account,
        json: JSON.stringify(account),
        at: row.updated_at,
      });
    }
    const accountIds = new Set(accounts.keys());

    const ideas = new Map(plannerState.ideas.map((i) => [i.id, i] as const));
    for (const id of gone.ideas) {
      ideas.delete(id);
      known.ideas.delete(id);
    }
    for (const row of incoming.ideas) {
      const idea = cleanIdea(row.data, accountIds);
      if (!idea || idea.id !== row.id) continue;
      ideas.set(idea.id, idea);
      known.ideas.set(idea.id, { ref: idea, json: JSON.stringify(idea), at: row.updated_at });
    }
    for (const [id, idea] of ideas) {
      if (!accountIds.has(idea.accountId)) {
        ideas.delete(id);
        known.ideas.delete(id);
      }
    }

    const notes = { ...plannerState.notes };
    for (const id of gone.notes) {
      delete notes[id];
      known.notes.delete(id);
    }
    for (const row of incoming.notes) {
      notes[row.account_id] = row.body;
      known.notes.set(row.account_id, {
        ref: row.body,
        json: JSON.stringify(row.body),
        at: row.updated_at,
      });
    }
    for (const id of Object.keys(notes)) {
      if (!accountIds.has(id)) {
        delete notes[id];
        known.notes.delete(id);
      }
    }

    const tasks = new Map(useTaskStore.getState().tasks.map((x) => [x.id, x] as const));
    for (const id of gone.tasks) {
      tasks.delete(id);
      known.tasks.delete(id);
    }
    for (const row of incoming.tasks) {
      const task = cleanTask(row.data, accountIds);
      if (!task || task.id !== row.id) continue;
      tasks.set(task.id, task);
      known.tasks.set(task.id, { ref: task, json: JSON.stringify(task), at: row.updated_at });
    }
    for (const [id, task] of tasks) {
      if (!accountIds.has(task.accountId)) {
        tasks.delete(id);
        known.tasks.delete(id);
      }
    }

    const events = new Map(useEventStore.getState().events.map((x) => [x.id, x] as const));
    for (const id of gone.events) {
      events.delete(id);
      known.events.delete(id);
    }
    for (const row of incoming.events) {
      const event = cleanEvent(row.data, accountIds);
      if (!event || event.id !== row.id) continue;
      events.set(event.id, event);
      known.events.set(event.id, { ref: event, json: JSON.stringify(event), at: row.updated_at });
    }
    for (const [id, event] of events) {
      if (event.accountId && !accountIds.has(event.accountId)) {
        events.delete(id);
        known.events.delete(id);
      }
    }

    const leads = new Map(useLeadStore.getState().leads.map((x) => [x.id, x] as const));
    for (const id of gone.leads) {
      leads.delete(id);
      known.leads.delete(id);
    }
    for (const row of incoming.leads) {
      const lead = cleanLead(row.data);
      if (!lead || lead.id !== row.id) continue;
      leads.set(lead.id, lead);
      known.leads.set(lead.id, { ref: lead, json: JSON.stringify(lead), at: row.updated_at });
    }

    const sortedAccounts = [...accounts.values()].sort((a, b) => a.name.localeCompare(b.name));
    const sortedIdeas = [...ideas.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    useAccountStore.setState((s) => ({
      accounts: sortedAccounts,
      activeAccountId: sortedAccounts.some((a) => a.id === s.activeAccountId)
        ? s.activeAccountId
        : (sortedAccounts[0]?.id ?? ""),
    }));
    usePlannerStore.setState({ ideas: sortedIdeas, notes });
    useTaskStore.setState({ tasks: [...tasks.values()] });
    useEventStore.setState({ events: [...events.values()] });
    useLeadStore.setState({ leads: [...leads.values()] });
  } finally {
    applyingRemote = false;
  }
}

function resetWorkspace() {
  applyingRemote = true;
  try {
    useAccountStore.setState({ accounts: [] });
    usePlannerStore.setState({ ideas: [], notes: {} });
    useTaskStore.setState({ available: false, members: [], tasks: [] });
    useEventStore.setState({ available: false, events: [] });
    useLeadStore.setState({ available: false, leads: [] });
  } finally {
    applyingRemote = false;
  }
  known.accounts.clear();
  known.ideas.clear();
  known.notes.clear();
  known.tasks.clear();
  known.events.clear();
  known.leads.clear();
}

/* ---------- Saving ---------- */

function diff<T>(current: Map<string, T>, store: KnownMap) {
  const changed: string[] = [];
  for (const [id, value] of current) {
    const prev = store.get(id);
    if (prev && prev.ref === value) continue; // same object as last time
    const json = JSON.stringify(value);
    if (prev && prev.json === json) {
      prev.ref = value; // a new object with identical content
      continue;
    }
    changed.push(id);
  }
  const removed = [...store.keys()].filter((id) => !current.has(id));
  return { changed, removed };
}

async function push<T>(
  table: string,
  keyCol: string,
  items: Array<{ key: string; value: T; row: Record<string, unknown> }>,
  store: KnownMap,
  size: number,
): Promise<void> {
  for (const part of chunks(items, size)) {
    const { data, error } = await db()
      .from(table)
      .upsert(part.map((p) => p.row))
      .select(`${keyCol}, updated_at`);
    if (error) throw new Error(error.message);
    const stamps = new Map(
      ((data ?? []) as unknown as Array<Record<string, string>>).map(
        (r) => [r[keyCol], r.updated_at] as const,
      ),
    );
    for (const p of part) {
      store.set(p.key, {
        ref: p.value,
        json: JSON.stringify(p.value),
        at: stamps.get(p.key) ?? "",
      });
    }
  }
}

async function remove(table: string, keyCol: string, keys: string[], store: KnownMap) {
  for (const part of chunks(keys, 50)) {
    const { error } = await db().from(table).delete().in(keyCol, part);
    if (error) throw new Error(error.message);
    for (const key of part) store.delete(key);
  }
}

function schedule(run: number, delay: number) {
  if (flushTimer !== null) window.clearTimeout(flushTimer);
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    void flush(run);
  }, delay);
}

async function flush(run: number): Promise<void> {
  if (run !== runId) return;
  if (inFlight !== 0) {
    schedule(run, 300); // another save is running; try again right after
    return;
  }

  const accountState = useAccountStore.getState();
  const plannerState = usePlannerStore.getState();

  /* Never save an empty account list: it would wipe the whole workspace */
  if (accountState.accounts.length === 0) {
    if (flushTimer === null) dirty = false;
    return;
  }

  const accountIds = new Set(accountState.accounts.map((a) => a.id));
  const accounts = new Map(accountState.accounts.map((a) => [a.id, a] as const));
  const ideas = new Map(
    plannerState.ideas.filter((i) => accountIds.has(i.accountId)).map((i) => [i.id, i] as const),
  );
  const notes = new Map(
    Object.entries(plannerState.notes).filter(
      ([id, body]) => accountIds.has(id) && (body !== "" || known.notes.has(id)),
    ),
  );

  const taskState = useTaskStore.getState();
  const tasks = new Map(
    taskState.available
      ? taskState.tasks.filter((x) => accountIds.has(x.accountId)).map((x) => [x.id, x] as const)
      : [],
  );

  const eventState = useEventStore.getState();
  const events = new Map(
    eventState.available
      ? eventState.events
          .filter((x) => !x.accountId || accountIds.has(x.accountId))
          .map((x) => [x.id, x] as const)
      : [],
  );

  const leadState = useLeadStore.getState();
  const leads = new Map(leadState.available ? leadState.leads.map((x) => [x.id, x] as const) : []);

  const a = diff(accounts, known.accounts);
  const i = diff(ideas, known.ideas);
  const n = diff(notes, known.notes);
  const k = diff(tasks, known.tasks);
  const e = diff(events, known.events);
  const l = diff(leads, known.leads);

  if (
    a.changed.length +
      a.removed.length +
      i.changed.length +
      i.removed.length +
      n.changed.length +
      n.removed.length +
      k.changed.length +
      k.removed.length +
      e.changed.length +
      e.removed.length +
      l.changed.length +
      l.removed.length ===
    0
  ) {
    if (flushTimer === null) dirty = false;
    return;
  }

  inFlight = run;
  useSyncStore.setState({ status: "saving" });
  try {
    await push(
      "accounts",
      "id",
      a.changed.flatMap((id) => {
        const value = accounts.get(id);
        return value ? [{ key: id, value, row: { id, data: value } }] : [];
      }),
      known.accounts,
      CHUNK.accounts,
    );
    await push(
      "ideas",
      "id",
      i.changed.flatMap((id) => {
        const value = ideas.get(id);
        return value
          ? [{ key: id, value, row: { id, account_id: value.accountId, data: value } }]
          : [];
      }),
      known.ideas,
      CHUNK.ideas,
    );
    await push(
      "notes",
      "account_id",
      n.changed.flatMap((id) => {
        const value = notes.get(id);
        return value === undefined
          ? []
          : [{ key: id, value, row: { account_id: id, body: value } }];
      }),
      known.notes,
      CHUNK.notes,
    );
    await push(
      "tasks",
      "id",
      k.changed.flatMap((id) => {
        const value = tasks.get(id);
        return value
          ? [{ key: id, value, row: { id, account_id: value.accountId, data: value } }]
          : [];
      }),
      known.tasks,
      CHUNK.tasks,
    );
    await push(
      "events",
      "id",
      e.changed.flatMap((id) => {
        const value = events.get(id);
        return value
          ? [{ key: id, value, row: { id, account_id: value.accountId ?? null, data: value } }]
          : [];
      }),
      known.events,
      CHUNK.events,
    );
    await push(
      "leads",
      "id",
      l.changed.flatMap((id) => {
        const value = leads.get(id);
        return value ? [{ key: id, value, row: { id, data: value } }] : [];
      }),
      known.leads,
      CHUNK.leads,
    );
    await remove("leads", "id", l.removed, known.leads);
    await remove("events", "id", e.removed, known.events);
    await remove("tasks", "id", k.removed, known.tasks);
    await remove("ideas", "id", i.removed, known.ideas);
    await remove("notes", "account_id", n.removed, known.notes);
    await remove("accounts", "id", a.removed, known.accounts);

    if (run !== runId) return;
  } catch (error) {
    if (run === runId) {
      useSyncStore.setState({ status: "error", message: errorText(error) });
      schedule(run, RETRY_DELAY);
    }
    return;
  } finally {
    if (inFlight === run) inFlight = 0;
  }

  /* More edits arrived while saving: a new save is already scheduled */
  if (flushTimer === null) dirty = false;
  useSyncStore.setState({ status: flushTimer === null ? "saved" : "saving", message: "" });
}

function onLocalChange(run: number) {
  if (applyingRemote) return;
  dirty = true;
  schedule(run, FLUSH_DELAY);
}

/* ---------- Picking up other people's changes ---------- */

function plan(stamps: Stamp[], store: KnownMap) {
  const seen = new Set<string>();
  const changed: string[] = [];
  for (const { key, at } of stamps) {
    seen.add(key);
    if (store.get(key)?.at !== at) changed.push(key);
  }
  const removed = [...store.keys()].filter((key) => !seen.has(key));
  return { changed, removed };
}

async function poll(run: number): Promise<void> {
  if (run !== runId || document.hidden || pending()) return;
  const withTasks = useTaskStore.getState().available;
  const withEvents = useEventStore.getState().available;
  const withLeads = useLeadStore.getState().available;
  try {
    const [accountStamps, ideaStamps, noteStamps, taskStamps, eventStamps, leadStamps] =
      await Promise.all([
        fetchAll<{ id: string; updated_at: string }>("accounts", "id, updated_at", "id"),
        fetchAll<{ id: string; updated_at: string }>("ideas", "id, updated_at", "id"),
        fetchAll<{ account_id: string; updated_at: string }>(
          "notes",
          "account_id, updated_at",
          "account_id",
        ),
        withTasks
          ? fetchAll<{ id: string; updated_at: string }>("tasks", "id, updated_at", "id")
          : Promise.resolve([]),
        withEvents
          ? fetchAll<{ id: string; updated_at: string }>("events", "id, updated_at", "id")
          : Promise.resolve([]),
        withLeads
          ? fetchAll<{ id: string; updated_at: string }>("leads", "id, updated_at", "id")
          : Promise.resolve([]),
      ]);
    if (run !== runId || pending()) return;

    const pa = plan(
      accountStamps.map((r) => ({ key: r.id, at: r.updated_at })),
      known.accounts,
    );
    const pi = plan(
      ideaStamps.map((r) => ({ key: r.id, at: r.updated_at })),
      known.ideas,
    );
    const pn = plan(
      noteStamps.map((r) => ({ key: r.account_id, at: r.updated_at })),
      known.notes,
    );
    const pk = plan(
      taskStamps.map((r) => ({ key: r.id, at: r.updated_at })),
      known.tasks,
    );
    const pe = plan(
      eventStamps.map((r) => ({ key: r.id, at: r.updated_at })),
      known.events,
    );
    const pl = plan(
      leadStamps.map((r) => ({ key: r.id, at: r.updated_at })),
      known.leads,
    );

    const total =
      pa.changed.length +
      pa.removed.length +
      pi.changed.length +
      pi.removed.length +
      pn.changed.length +
      pn.removed.length +
      pk.changed.length +
      pk.removed.length +
      pe.changed.length +
      pe.removed.length +
      pl.changed.length +
      pl.removed.length;
    if (total === 0) return;

    /* Never leave the app without any account */
    const accountsAfter =
      known.accounts.size -
      pa.removed.length +
      pa.changed.filter((k) => !known.accounts.has(k)).length;
    if (accountsAfter <= 0) return;

    const [accounts, ideas, notes, tasks, events, leads] = await Promise.all([
      fetchByKeys<AccountRow>("accounts", "id, data, updated_at", "id", pa.changed),
      fetchByKeys<IdeaRow>("ideas", "id, data, updated_at", "id", pi.changed),
      fetchByKeys<NoteRow>("notes", "account_id, body, updated_at", "account_id", pn.changed),
      fetchByKeys<TaskRow>("tasks", "id, data, updated_at", "id", pk.changed),
      fetchByKeys<EventRow>("events", "id, data, updated_at", "id", pe.changed),
      fetchByKeys<LeadRow>("leads", "id, data, updated_at", "id", pl.changed),
    ]);
    if (run !== runId || pending()) return;

    integrate(
      { accounts, ideas, notes, tasks, events, leads },
      {
        accounts: pa.removed,
        ideas: pi.removed,
        notes: pn.removed,
        tasks: pk.removed,
        events: pe.removed,
        leads: pl.removed,
      },
    );
  } catch {
    /* a failed check is simply tried again on the next round */
  }
}

/* ---------- Start and stop ---------- */

function attach(run: number) {
  cleanups.push(
    useAccountStore.subscribe((state, prev) => {
      if (state.accounts !== prev.accounts) onLocalChange(run);
    }),
    usePlannerStore.subscribe((state, prev) => {
      if (state.ideas !== prev.ideas || state.notes !== prev.notes) onLocalChange(run);
    }),
    useTaskStore.subscribe((state, prev) => {
      if (state.tasks !== prev.tasks) onLocalChange(run);
    }),
    useEventStore.subscribe((state, prev) => {
      if (state.events !== prev.events) onLocalChange(run);
    }),
    useLeadStore.subscribe((state, prev) => {
      if (state.leads !== prev.leads) onLocalChange(run);
    }),
  );

  const onVisibility = () => {
    if (document.hidden) {
      /* Leaving the tab: save right away instead of waiting */
      if (dirty && flushTimer !== null) {
        window.clearTimeout(flushTimer);
        flushTimer = null;
        void flush(run);
      }
    } else {
      void poll(run);
    }
  };
  const onOnline = () => {
    if (dirty) schedule(run, 0);
  };
  const onBeforeUnload = (e: BeforeUnloadEvent) => {
    if (pending()) e.preventDefault(); // warn before closing with unsaved changes
  };

  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("online", onOnline);
  window.addEventListener("beforeunload", onBeforeUnload);
  pollTimer = window.setInterval(() => void poll(run), POLL_DELAY);

  cleanups.push(() => {
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("online", onOnline);
    window.removeEventListener("beforeunload", onBeforeUnload);
  });
}

async function load(run: number): Promise<void> {
  useSyncStore.setState({ phase: "loading", status: "saved", message: "" });
  try {
    let accounts = await fetchAll<AccountRow>("accounts", "id, data, updated_at", "id");

    /* First ever sign-in: create the starting account (safe if two people do it at once) */
    if (accounts.length === 0) {
      const { error } = await db()
        .from("accounts")
        .upsert(
          initialAccounts.map((a) => ({ id: a.id, data: a })),
          { onConflict: "id", ignoreDuplicates: true },
        );
      if (error) throw new Error(error.message);
      accounts = await fetchAll<AccountRow>("accounts", "id, data, updated_at", "id");
    }

    const ideas = await fetchAll<IdeaRow>("ideas", "id, data, updated_at", "id");
    const notes = await fetchAll<NoteRow>("notes", "account_id, body, updated_at", "account_id");
    const [available, hasEvents, hasLeads] = await Promise.all([
      hasTable("tasks"),
      hasTable("events"),
      hasTable("leads"),
    ]);
    const [tasks, members] = available
      ? await Promise.all([
          fetchAll<TaskRow>("tasks", "id, data, updated_at", "id"),
          fetchAll<TeamMember>("team_members", "id, email, name", "name"),
        ])
      : [[], []];
    const events = hasEvents
      ? await fetchAll<EventRow>("events", "id, data, updated_at", "id")
      : [];
    const leads = hasLeads ? await fetchAll<LeadRow>("leads", "id, data, updated_at", "id") : [];
    if (run !== runId) return;

    useTaskStore.setState({
      available,
      members: members.map((m) => ({ ...m, name: capitalize(m.name) })),
    });
    useEventStore.setState({ available: hasEvents });
    useLeadStore.setState({ available: hasLeads });
    integrate(
      { accounts, ideas, notes, tasks, events, leads },
      { accounts: [], ideas: [], notes: [], tasks: [], events: [], leads: [] },
    );
    if (useAccountStore.getState().accounts.length === 0) {
      throw new Error("No account could be read from the database.");
    }

    attach(run);
    useSyncStore.setState({ phase: "ready", status: "saved", message: "" });
  } catch (error) {
    if (run === runId) useSyncStore.setState({ phase: "error", message: errorText(error) });
  }
}

export function stopSync() {
  runId += 1;
  if (flushTimer !== null) window.clearTimeout(flushTimer);
  if (pollTimer !== null) window.clearInterval(pollTimer);
  flushTimer = null;
  pollTimer = null;
  inFlight = 0;
  dirty = false;
  cleanups.splice(0).forEach((fn) => fn());
  resetWorkspace();
  useSyncStore.setState({ phase: "idle", status: "saved", message: "" });
}

/* Look for other people's changes now instead of waiting for the next 30-second round
   (used when a scraper refresh has just saved new numbers on the server) */
export function syncNow() {
  void poll(runId);
}

export function startSync() {
  if (!supabase) return;
  stopSync();
  void load(runId);
}
