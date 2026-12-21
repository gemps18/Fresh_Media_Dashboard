-- Fresh Media Dashboard: daily scraper refresh
-- Run this once in the Supabase SQL Editor, AFTER:
--   1. enabling the pg_cron and pg_net extensions (Database > Extensions), and
--   2. storing two Vault secrets named 'project_url' and 'refresh_cron_secret' (see README).
-- No secret is written in this file, so it is safe to commit.
--
-- Two jobs:
--   refresh-daily-start  runs every hour, but only calls the function when it is 08:00 in
--                        Barcelona. That handles summer and winter time without depending on
--                        the time zone pg_cron itself uses.
--   refresh-check        runs every 2 minutes, but only calls the function while a refresh job
--                        is still running, so it costs nothing on a quiet day.
-- Running this file again replaces both jobs (cron.schedule upserts by name).

select cron.schedule(
  'refresh-daily-start',
  '0 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
           || '/functions/v1/refresh',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'refresh_cron_secret')
    ),
    body := '{"action": "start"}'::jsonb,
    timeout_milliseconds := 30000
  )
  where extract(hour from now() at time zone 'Europe/Madrid') = 8;
  $$
);

select cron.schedule(
  'refresh-check',
  '*/2 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
           || '/functions/v1/refresh',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'refresh_cron_secret')
    ),
    body := '{"action": "check"}'::jsonb,
    timeout_milliseconds := 30000
  )
  where exists (
    select 1 from public.refresh_jobs where status in ('running', 'ingesting')
  );
  $$
);

-- To pause the schedule later:
--   select cron.unschedule('refresh-daily-start');
--   select cron.unschedule('refresh-check');
