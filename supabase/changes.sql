-- Fresh Media Dashboard: change log
-- Run this once in the Supabase SQL Editor, after schema.sql, tasks.sql, events.sql and leads.sql.
-- It adds one new table and starts recording from that moment. Your existing data is not touched.

-- Changes: one row per thing someone added, edited or deleted. Names are copied in, so an
-- entry stays readable after the item, the client or the person's login is gone.
create table public.changes (
  id bigint generated always as identity primary key,
  at timestamptz not null default clock_timestamp(),
  actor_id uuid not null,
  actor_name text not null default '',
  action text not null check (action in ('created', 'updated', 'deleted')),
  item_type text not null,
  item_id text not null,
  title text not null default '',
  account_id text,
  account_name text,
  fields jsonb not null default '{}' -- what changed: {"stage": {"from": "idea", "to": "filming"}, "script": {}}
);
create index changes_at_idx on public.changes (at desc, id desc);
create index changes_item_idx on public.changes (item_type, item_id, id desc);

-- The parts of a row that people change. Automatic stamps are left out, and an account's
-- numbers count as one thing ("stats") instead of hundreds of posts.
create function public.change_content(item_type text, r jsonb) returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case item_type
    when 'notes' then jsonb_build_object('body', r -> 'body')
    when 'team_members' then jsonb_build_object('name', r -> 'name')
    when 'accounts' then
      ((r -> 'data') - array['id', 'followers', 'posts', 'dataAsOf', 'hashtags'])
      || jsonb_build_object(
        'stats', jsonb_build_array(
          r -> 'data' -> 'followers', r -> 'data' -> 'posts', r -> 'data' -> 'dataAsOf'
        ),
        'hashtags', (select jsonb_agg(h - 'posts') from jsonb_array_elements(tags) h),
        'tagResults', (select jsonb_agg(h -> 'posts') from jsonb_array_elements(tags) h)
      )
    else (r -> 'data') - array[
      'id', 'createdBy', 'createdAt', 'assignedBy', 'assignedAt', 'rescheduledAt', 'doneAt',
      'lastUpdate'
    ]
  end
  from (
    select case when jsonb_typeof(r -> 'data' -> 'hashtags') = 'array'
      then r -> 'data' -> 'hashtags' else '[]'::jsonb end as tags
  ) x;
$$;

create function public.log_change() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Fields whose old and new values are kept. For the rest (long texts, contact details, lists)
  -- the log only says that they changed.
  with_values constant text[] := array[
    'title', 'name', 'stage', 'priority', 'done', 'dueDate', 'filmDate', 'postDate',
    'assigneeId', 'accountId', 'value', 'firstContact', 'nextAction', 'nextActionDate',
    'kind', 'date', 'start', 'end', 'until', 'weekly', 'timeZone', 'location',
    'format', 'sound', 'niche', 'postsPerWeekGoal'
  ];
  me uuid := auth.uid();
  row_now jsonb;
  before jsonb := '{}';
  after jsonb := '{}';
  did text;
  key_of text;
  account text;
  label text;
  changed jsonb := '{}';
  field text;
  a jsonb;
  b jsonb;
  last_entry public.changes%rowtype;
begin
  -- No person behind it: the daily refresh, the Refresh button's results and the SQL Editor
  if me is null then
    return null;
  end if;

  begin
    row_now := to_jsonb(case when tg_op = 'DELETE' then old else new end);
    did := case tg_op when 'INSERT' then 'created' when 'UPDATE' then 'updated' else 'deleted' end;
    key_of := coalesce(row_now ->> 'id', row_now ->> 'account_id');
    account := case when tg_table_name = 'accounts' then key_of else row_now ->> 'account_id' end;
    label := left(coalesce(
      row_now -> 'data' ->> 'title', row_now -> 'data' ->> 'name', row_now ->> 'name', ''
    ), 200);

    if tg_op = 'UPDATE' then
      before := public.change_content(tg_table_name, to_jsonb(old));
      after := public.change_content(tg_table_name, to_jsonb(new));
      for field in
        select k from jsonb_object_keys(before || after) k order by k
      loop
        -- Empty, "no" and missing all mean the same
        a := before -> field;
        b := after -> field;
        if a in ('null', '""', '[]', '{}', 'false') then a := null; end if;
        if b in ('null', '""', '[]', '{}', 'false') then b := null; end if;
        if a is not distinct from b then continue; end if;
        changed := changed || jsonb_build_object(field, case
          when field = any (with_values)
            and length(coalesce(a #>> '{}', '')) <= 200 and length(coalesce(b #>> '{}', '')) <= 200
          then jsonb_build_object('from', a, 'to', b)
          else '{}'::jsonb
        end);
      end loop;
      -- Adding or removing a hashtag also adds or removes its results: that is one change
      if changed ? 'hashtags' then changed := changed - 'tagResults'; end if;
      if changed = '{}' then return null; end if;

      -- The dashboard saves while people type, so edits by the same person to the same item
      -- within 10 minutes become one entry
      select * into last_entry from public.changes c
        where c.item_type = tg_table_name and c.item_id = key_of
        order by c.id desc limit 1;
      if last_entry.action = 'updated' and last_entry.actor_id = me
        and last_entry.at > now() - interval '10 minutes'
      then
        for field in select k from jsonb_object_keys(last_entry.fields) k loop
          if not changed ? field then
            changed := changed || jsonb_build_object(field, last_entry.fields -> field);
          elsif changed -> field = '{}' or last_entry.fields -> field = '{}' then
            changed := changed || jsonb_build_object(field, '{}'::jsonb);
          elsif changed -> field -> 'to' = last_entry.fields -> field -> 'from' then
            changed := changed - field; -- back to how it was
          else
            changed := jsonb_set(changed, array[field, 'from'], last_entry.fields -> field -> 'from');
          end if;
        end loop;
        if changed = '{}' then
          delete from public.changes c where c.id = last_entry.id;
        else
          update public.changes c set
            at = clock_timestamp(),
            title = label,
            account_id = account,
            account_name = (select x.data ->> 'name' from public.accounts x where x.id = account),
            fields = changed
          where c.id = last_entry.id;
        end if;
        return null;
      end if;
    end if;

    insert into public.changes
      (actor_id, actor_name, action, item_type, item_id, title, account_id, account_name, fields)
    values (
      me,
      coalesce((select m.name from public.team_members m where m.id = me), ''),
      did,
      tg_table_name,
      key_of,
      label,
      account,
      case when tg_table_name = 'accounts' then label
        else (select x.data ->> 'name' from public.accounts x where x.id = account) end,
      changed
    );
  exception when others then
    -- A problem in the log must never stop someone's work from being saved
    raise warning 'Change log: %', sqlerrm;
  end;
  return null;
end;
$$;
revoke execute on function public.log_change() from public, anon, authenticated;
revoke execute on function public.change_content(text, jsonb) from public, anon, authenticated;

create trigger accounts_log after insert or update or delete on public.accounts
  for each row execute function public.log_change();
create trigger ideas_log after insert or update or delete on public.ideas
  for each row execute function public.log_change();
create trigger notes_log after insert or update or delete on public.notes
  for each row execute function public.log_change();
create trigger tasks_log after insert or update or delete on public.tasks
  for each row execute function public.log_change();
create trigger events_log after insert or update or delete on public.events
  for each row execute function public.log_change();
create trigger leads_log after insert or update or delete on public.leads
  for each row execute function public.log_change();
create trigger team_members_log after update on public.team_members
  for each row execute function public.log_change();

-- The team can read the log, but nobody can add, edit or delete entries from the dashboard
alter table public.changes enable row level security;
create policy "team can read changes" on public.changes
  for select to authenticated using (true);

revoke all on public.changes from anon, authenticated;
grant select on public.changes to authenticated;
grant select on public.changes to service_role;
