-- Fresh Media Dashboard: database setup
-- Run this once in the Supabase SQL Editor of a new project.
--
-- Before running it: switch off public sign-ups (Authentication) and create
-- a login for each teammate. The policies below let ANY signed-in user read
-- and change everything, which is only safe while sign-ups are off.

-- Accounts: one row per brand or client (the whole account object is stored as JSON)
create table public.accounts (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

-- Ideas: one row per idea, linked to an account
create table public.ideas (
  id text primary key,
  account_id text not null references public.accounts (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index ideas_account_id_idx on public.ideas (account_id);

-- Weekly notes: one per account
create table public.notes (
  account_id text primary key references public.accounts (id) on delete cascade,
  body text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

-- Stamp who changed a row and when
create function public.touch_row() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  new.updated_by = auth.uid();
  return new;
end;
$$;

create trigger accounts_touch before update on public.accounts
  for each row execute function public.touch_row();
create trigger ideas_touch before update on public.ideas
  for each row execute function public.touch_row();
create trigger notes_touch before update on public.notes
  for each row execute function public.touch_row();

-- Row-level security: signed-in users only, nobody else
alter table public.accounts enable row level security;
alter table public.ideas enable row level security;
alter table public.notes enable row level security;

create policy "team access" on public.accounts
  for all to authenticated using (true) with check (true);
create policy "team access" on public.ideas
  for all to authenticated using (true) with check (true);
create policy "team access" on public.notes
  for all to authenticated using (true) with check (true);

-- Explicit permissions: signed-in users yes, anonymous visitors no
revoke all on public.accounts, public.ideas, public.notes from anon;
grant select, insert, update, delete
  on public.accounts, public.ideas, public.notes to authenticated;