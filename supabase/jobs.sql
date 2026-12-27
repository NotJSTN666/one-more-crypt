-- The site's nightly and hourly jobs, started on time (Dec 22 2026).
--
-- GitHub skips most scheduled runs on this repo: the recap film's half-hourly tries ran two or
-- three times a day, and the hourly reminders one to five. So the database's own timer (pg_cron,
-- which already runs crypt-clock every minute) starts those two workflows instead. GitHub's own
-- schedules stay on as a backup: a film that's already up is skipped, and nobody gets the same
-- reminder twice in a day.
--
-- Needs a GitHub token saved in Vault as `github_jobs`: fine-grained, this repo only, with
-- Actions set to "Read and write". Until it's there, or once it has expired, nothing is started
-- and GitHub's schedules carry on alone. Safe to run again.
--
-- To see how the last start of each job went (204 or 200 is good, 401 means the token has
-- expired; answers are kept a few hours):
--   select s.job, s.at, r.status_code, r.error_msg from jobs.starts s left join net._http_response r on r.id = s.request;
-- To stop it all: select cron.unschedule('start-recap'); select cron.unschedule('start-reminders');

-- A schema of its own, which the API doesn't serve, so only the timer can start a job.
create schema if not exists jobs;
revoke all on schema jobs from public, anon, authenticated;

-- The last start of each job: for the recap, which Daily it was for and how many tries it has had.
create table if not exists jobs.starts (job text primary key, daily int, tries int not null default 1, at timestamptz not null default now(), request bigint);

-- Start one of the repo's workflows. Returns the request's id, or null without a token.
create or replace function jobs.start(p_workflow text, p_inputs jsonb default '{}') returns bigint language plpgsql set search_path = '' as $$
declare v_token text; v_id bigint;
begin
  select regexp_replace(decrypted_secret, '\s', '', 'g') into v_token from vault.decrypted_secrets where name = 'github_jobs' limit 1;
  if coalesce(v_token, '') = '' then return null; end if;
  select net.http_post(
    url := 'https://api.github.com/repos/NotJSTN666/one-more-crypt/actions/workflows/' || p_workflow || '/dispatches',
    body := jsonb_build_object('ref', 'claude/browser-roguelite-game-idea-4wj55j', 'inputs', p_inputs),
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_token, 'Accept', 'application/vnd.github+json', 'Content-Type', 'application/json', 'User-Agent', 'one-more-crypt-jobs'),
    timeout_milliseconds := 10000
  ) into v_id;
  return v_id;
end $$;

-- Yesterday's Daily film, from midnight to noon Central: started as soon as nobody has an unfinished
-- run of that Daily (from 11 AM, whoever has), then up to three more tries, an hour apart. The
-- workflow skips in seconds when the film is already up.
create or replace function jobs.recap() returns void language plpgsql set search_path = '' as $$
declare v_daily int := public.current_daily_no() - 1; v_hour int := extract(hour from now() at time zone 'America/Chicago'); v_last jobs.starts; v_id bigint;
begin
  if v_hour >= 12 then return; end if;
  select * into v_last from jobs.starts where job = 'recap';
  if v_last.daily = v_daily and (v_last.tries >= 4 or v_last.at > now() - interval '55 minutes') then return; end if;
  if v_hour < 11 and public.daily_still_playing(v_daily) > 0 then return; end if;
  v_id := jobs.start('recap.yml', '{"if_missing": "true"}');
  if v_id is null then return; end if;
  insert into jobs.starts as s (job, daily, request) values ('recap', v_daily, v_id)
    on conflict (job) do update set tries = case when s.daily = excluded.daily then s.tries + 1 else 1 end, daily = excluded.daily, at = now(), request = excluded.request;
end $$;

-- The hourly reminders (scripts/reminders.mjs decides who is due one).
create or replace function jobs.reminders() returns void language plpgsql set search_path = '' as $$
declare v_id bigint := jobs.start('reminders.yml');
begin
  if v_id is null then return; end if;
  insert into jobs.starts (job, request) values ('reminders', v_id) on conflict (job) do update set at = now(), request = excluded.request;
end $$;

revoke all on all functions in schema jobs from public, anon, authenticated;
revoke all on all tables in schema jobs from public, anon, authenticated;

select cron.schedule('start-recap', '5-59/10 * * * *', $$ select jobs.recap() $$);
select cron.schedule('start-reminders', '7 * * * *', $$ select jobs.reminders() $$);
