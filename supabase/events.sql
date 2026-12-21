-- Fresh Media Dashboard: team calendar
-- Run this once in the Supabase SQL Editor, after schema.sql and tasks.sql.
-- It only adds one new table. Your accounts, ideas, notes and tasks are not touched.

-- Events: one row per meeting or shoot. A weekly meeting is a single row that repeats.
-- account_id is the client it is for, or empty for the team's own meetings.
create table public.events (
  id text primary key,
  account_id text references public.accounts (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index events_account_id_idx on public.events (account_id);

create trigger events_touch before update on public.events
  for each row execute function public.touch_row();

-- Row-level security: signed-in users only, nobody else
alter table public.events enable row level security;

create policy "team access" on public.events
  for all to authenticated using (true) with check (true);

revoke all on public.events from anon, authenticated;
grant select, insert, update, delete on public.events to authenticated;
grant select, insert, update, delete on public.events to service_role;
