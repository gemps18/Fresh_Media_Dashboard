-- Fresh Media Dashboard: to-do list
-- Run this once in the Supabase SQL Editor, after schema.sql.
-- It only adds new tables. Your accounts, ideas and notes are not touched.

-- Team members: one row per login, so tasks can be assigned to a person by name
create table public.team_members (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  name text not null check (length(trim(name)) between 1 and 60)
);

-- Everyone who already has a login. Names start as the part of the email before the @
-- and can be changed in the dashboard, under Settings.
insert into public.team_members (id, email, name)
select
  id,
  coalesce(email, ''),
  coalesce(nullif(trim(left(split_part(email, '@', 1), 60)), ''), 'Teammate')
from auth.users;

-- Everyone who gets a login later
create function public.add_team_member() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.team_members (id, email, name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(trim(left(split_part(new.email, '@', 1), 60)), ''), 'Teammate')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke execute on function public.add_team_member() from public, anon, authenticated;

create trigger add_team_member after insert on auth.users
  for each row execute function public.add_team_member();

-- Tasks: one row per task, linked to the account (client) it is for
create table public.tasks (
  id text primary key,
  account_id text not null references public.accounts (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index tasks_account_id_idx on public.tasks (account_id);

create trigger tasks_touch before update on public.tasks
  for each row execute function public.touch_row();

-- Row-level security: signed-in users only, nobody else
alter table public.team_members enable row level security;
alter table public.tasks enable row level security;

create policy "team can read members" on public.team_members
  for select to authenticated using (true);
create policy "team can rename members" on public.team_members
  for update to authenticated using (true) with check (true);
create policy "team access" on public.tasks
  for all to authenticated using (true) with check (true);

-- Explicit permissions: in team_members, only the name can be changed from the dashboard
revoke all on public.team_members, public.tasks from anon, authenticated;
grant select on public.team_members to authenticated;
grant update (name) on public.team_members to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.team_members, public.tasks to service_role;
