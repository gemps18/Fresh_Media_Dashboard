-- Fresh Media Dashboard: leads
-- Run this once in the Supabase SQL Editor, after schema.sql.
-- It only adds one new table. Your accounts, ideas, notes, tasks and events are not touched.

-- Leads: one row per potential client. A lead stays here after it becomes a client,
-- and also if that client is removed later.
create table public.leads (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

create trigger leads_touch before update on public.leads
  for each row execute function public.touch_row();

-- Row-level security: signed-in users only, nobody else
alter table public.leads enable row level security;

create policy "team access" on public.leads
  for all to authenticated using (true) with check (true);

revoke all on public.leads from anon, authenticated;
grant select, insert, update, delete on public.leads to authenticated;
grant select, insert, update, delete on public.leads to service_role;
