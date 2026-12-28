-- One More Crypt backend schema for Supabase.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: it only creates what is missing and replaces views/policies.

-- ---------- tables ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null unique check (name ~ '^[A-Za-z0-9_]{3,16}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.runs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mode text not null check (mode in ('daily', 'endless')),
  daily_no int,
  seed bigint not null,
  floor int not null check (floor between 1 and 500),
  kills int not null check (kills between 0 and 20000),
  turns int not null check (turns between 0 and 200000),
  relics text not null default '' check (length(relics) <= 200),
  killed_by text not null default '' check (length(killed_by) <= 60),
  -- Full input log. The game is deterministic, so this lets runs be replayed and verified.
  log text not null default '' check (length(log) <= 200000),
  created_at timestamptz not null default now(),
  check ((mode = 'daily') = (daily_no is not null))
);

-- Progress that carries between runs (Souls, unlocks, achievements), synced across devices.
alter table public.profiles add column if not exists meta jsonb not null default '{}'::jsonb;
-- The cap is on the uncompressed size (a check sees the value before it's compressed for storage).
-- It was 32,000 bytes until Dec 2026, when the busiest players' progress outgrew it and their
-- saves were quietly turned away; 256,000 leaves years of room while still stopping junk.
alter table public.profiles drop constraint if exists profiles_meta_size;
alter table public.profiles add constraint profiles_meta_size check (pg_column_size(meta) < 256000);

-- One official daily attempt per player.
create unique index if not exists runs_one_daily_per_user on public.runs (user_id, daily_no) where mode = 'daily';
create index if not exists runs_daily_rank on public.runs (daily_no, floor desc, kills desc, turns) where mode = 'daily';
create index if not exists runs_endless_rank on public.runs (user_id, floor desc, kills desc, turns) where mode = 'endless';

-- Daily #1 is 2026-10-14 (Central Time). Must match src/daily.ts.
-- A new daily opens at midnight Central Time (America/Chicago: CST in winter, CDT in summer).
create or replace function public.current_daily_no() returns int
language sql stable as $$
  select ((now() at time zone 'America/Chicago')::date - date '2026-10-14') + 1
$$;

-- ---------- row level security ----------

alter table public.profiles enable row level security;
alter table public.runs enable row level security;

drop policy if exists "profiles are public" on public.profiles;
create policy "profiles are public" on public.profiles for select using (true);

drop policy if exists "create own profile" on public.profiles;
create policy "create own profile" on public.profiles for insert to authenticated
  with check (id = auth.uid());

drop policy if exists "rename own profile" on public.profiles;
create policy "rename own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Names are unique ignoring capitals: "Jstn" can't be claimed once "JSTN" exists.
-- A trigger rather than a unique index, so names that already clash keep working.
create or replace function public.profile_name_free() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.name is distinct from old.name then
    if exists (select 1 from public.profiles p where lower(p.name) = lower(new.name) and p.id <> new.id) then
      raise exception 'That name is already taken.' using errcode = 'unique_violation';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists profile_name_free on public.profiles;
create trigger profile_name_free before insert or update of name on public.profiles
  for each row execute function public.profile_name_free();

create index if not exists profiles_lower_name on public.profiles (lower(name));

drop policy if exists "runs are public" on public.runs;
create policy "runs are public" on public.runs for select using (true);

-- The Daily's seed, from Daily #65 on: made from a secret only the database can read, and handed
-- out only once that Daily is open, so nobody can play tomorrow's crypt today (before #65 it came
-- from a formula in the game). The secret is made here, once, and never leaves the database.
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.daily_secret (id int primary key default 1 check (id = 1), secret text not null);
alter table private.daily_secret enable row level security;
insert into private.daily_secret (secret) values (encode(extensions.gen_random_bytes(32), 'hex')) on conflict (id) do nothing;
create or replace function public.daily_seed(p_no int) returns bigint
language sql stable security definer set search_path = '' as $$
  select ('x' || left(encode(extensions.hmac(p_no::text, s.secret, 'sha256'), 'hex'), 8))::bit(32)::bigint
  from private.daily_secret s
  where p_no >= 65 and p_no <= public.current_daily_no()
$$;
revoke all on function public.daily_seed(int) from public;
grant execute on function public.daily_seed(int) to anon, authenticated;

-- Players can only submit their own runs, and dailies only for today's crypt or yesterday's
-- (for runs that cross midnight). Never tomorrow's: a forged run once sat waiting on a board
-- before it opened. From Daily #65 a Daily must also be played on the seed the server gave.
--
-- An Endless run must also come from a current build (log version 26 or later), on a seed
-- nobody else has posted (Endless seeds are random, so a shared one is a copied run), at no
-- more than 6 turns a second.
create index if not exists runs_endless_seed on public.runs (seed) where mode = 'endless';
drop policy if exists "submit own runs" on public.runs;
create policy "submit own runs" on public.runs for insert to authenticated
  with check (
    user_id = auth.uid()
    and (
      (mode = 'daily' and daily_no between public.current_daily_no() - 1 and public.current_daily_no()
        and (daily_no < 65 or seed = public.daily_seed(daily_no)))
      or (mode = 'endless'
        and coalesce(substring(log from '^#(\d+)\|')::int, 0) >= 26
        and not exists (
          select 1 from public.runs o
          where o.mode = 'endless' and o.seed = runs.seed and o.user_id <> auth.uid()
        )
        and (seconds is null or turns <= seconds * 6))
    )
  );

-- A run can't go deeper than its turns allow: real runs take 11 or more turns a floor.
do $$ begin
  alter table public.runs add constraint runs_turns_per_floor check (floor <= 1 or turns >= 5 * (floor - 1)) not valid;
exception when duplicate_object then null; end $$;

-- How long the run took, in seconds of active play (idle gaps are capped by the game).
-- Older runs have none.
alter table public.runs add column if not exists seconds int;
-- A Daily is open for a day (two at most, for runs that cross midnight), and no real run has
-- taken more than a few hours, so two days of play is the ceiling.
alter table public.runs drop constraint if exists runs_seconds_range;
alter table public.runs add constraint runs_seconds_range check (seconds is null or seconds between 0 and 172800) not valid;

-- Seconds of play when each floor from 2 on began ("12,25,40"), so a race ghost can take each
-- floor at its real speed. Whole numbers, commas between, at most 500 floors. Older runs have none.
alter table public.runs add column if not exists splits text;
alter table public.runs drop constraint if exists runs_splits_shape;
alter table public.runs add constraint runs_splits_shape check (splits is null or (length(splits) <= 4000 and splits ~ '^[0-9]{1,6}(,[0-9]{1,6})*$')) not valid;

-- A real run's input log grows with every floor (13 or more characters a floor in every real
-- run so far), and its relics are emoji. A forged run once posted floor 419 with a 21-character
-- log and relics typed as "=*".
do $$ begin
  alter table public.runs add constraint runs_log_per_floor check (length(log) >= 8 * floor) not valid;
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.runs add constraint runs_relics_emoji check (relics is null or relics !~ '[ -~]') not valid;
exception when duplicate_object then null; end $$;

-- ---------- leaderboards ----------

create or replace view public.leaderboard_daily with (security_invoker = on) as
select
  r.daily_no,
  r.user_id,
  p.name,
  r.floor,
  r.kills,
  r.turns,
  r.relics,
  r.killed_by,
  rank() over (partition by r.daily_no order by r.floor desc, r.kills desc, r.turns asc) as rank,
  -- The player's equipped title id and lifetime Souls, for their Soul Rank. Players
  -- write their own meta, so the title is capped and the game only shows known ids.
  left(p.meta->>'title', 40) as title,
  case when jsonb_typeof(p.meta->'earned') = 'number' then least(greatest((p.meta->>'earned')::numeric, 0), 1000000000)::bigint else 0 end as earned,
  -- The hero played (from the run log's header) and the outfit the player dresses them in.
  h.hero,
  left(coalesce(p.meta->'outfits'->h.hero->>'look', p.meta->>'look'), 24) as outfit_look,
  left(p.meta->'outfits'->h.hero->>'head', 24) as outfit_head,
  r.seconds
from public.runs r
join public.profiles p on p.id = r.user_id
cross join lateral (select substring(r.log from '^#[0-9]+\|([a-z]+)\|') as hero) h
where r.mode = 'daily';

-- Each player's single best endless run.
create or replace view public.leaderboard_endless with (security_invoker = on) as
select b.*, rank() over (order by b.floor desc, b.kills desc, b.turns asc) as rank,
  left(p2.meta->>'title', 40) as title,
  case when jsonb_typeof(p2.meta->'earned') = 'number' then least(greatest((p2.meta->>'earned')::numeric, 0), 1000000000)::bigint else 0 end as earned,
  h.hero,
  left(coalesce(p2.meta->'outfits'->h.hero->>'look', p2.meta->>'look'), 24) as outfit_look,
  left(p2.meta->'outfits'->h.hero->>'head', 24) as outfit_head,
  h.seconds
from (
  select distinct on (r.user_id)
    r.user_id, p.name, r.floor, r.kills, r.turns, r.relics, r.killed_by, r.created_at
  from public.runs r
  join public.profiles p on p.id = r.user_id
  where r.mode = 'endless'
  order by r.user_id, r.floor desc, r.kills desc, r.turns asc
) b
join public.profiles p2 on p2.id = b.user_id
cross join lateral (
  select substring(r2.log from '^#[0-9]+\|([a-z]+)\|') as hero, r2.seconds
  from public.runs r2
  where r2.user_id = b.user_id and r2.mode = 'endless' and r2.floor = b.floor and r2.kills = b.kills and r2.turns = b.turns
  limit 1
) h;

grant select on public.leaderboard_daily, public.leaderboard_endless to anon, authenticated;
grant select on public.profiles, public.runs to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant insert on public.runs to authenticated;

-- Tell the API to pick up any new columns straight away.
notify pgrst, 'reload schema';

-- ---------- player activity (for the stats dashboard) ----------
-- One row per browser per day (Central Time, matching the daily crypt). The device id is a random string the game keeps in
-- local storage: no names, emails or IPs. `played` marks that a run was started that day.

create table if not exists public.activity (
  device text not null check (length(device) between 8 and 64),
  day date not null default ((now() at time zone 'America/Chicago')::date),
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  played boolean not null default false,
  primary key (device, day)
);
-- No policies: nobody reads or writes the table directly, only through the functions below.
alter table public.activity enable row level security;
alter table public.activity alter column day set default ((now() at time zone 'America/Chicago')::date);
create index if not exists activity_last_seen on public.activity (last_seen);
create index if not exists activity_day on public.activity (day);

-- The game calls this when it loads, about once a minute while open, and when a run starts.
create or replace function public.ping(p_device text, p_played boolean default false)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.activity (device, played)
  values (p_device, coalesce(p_played, false))
  on conflict (device, day) do update
    set last_seen = now(), played = public.activity.played or excluded.played;
$$;
revoke all on function public.ping(text, boolean) from public;
grant execute on function public.ping(text, boolean) to anon, authenticated;

-- Everything the dashboard shows, in one call. Only the project owner can run it.
create or replace function public.crypt_stats()
returns json
language sql
stable
security definer
set search_path = public
as $$
  with today as (select (now() at time zone 'America/Chicago')::date as d)
  select json_build_object(
    'online_now', (select count(*) from activity where last_seen > now() - interval '2 minutes'),
    'visitors_today', (select count(*) from activity, today where day = today.d),
    'players_today', (select count(*) from activity, today where day = today.d and played),
    'players_all', (select count(distinct device) from activity where played),
    'visitors_all', (select count(distinct device) from activity),
    'runs_today', (select count(*) from runs, today where created_at >= (today.d::timestamp at time zone 'America/Chicago')),
    'runs_all', (select count(*) from runs),
    'accounts', (select count(*) from profiles),
    'tracking_since', (select min(first_seen) from activity),
    'daily', coalesce((
      select json_agg(json_build_object('day', day, 'players', players, 'visitors', visitors) order by day)
      from (
        select day, count(*) filter (where played) as players, count(*) as visitors
        from activity, today
        where day > today.d - 14
        group by day
      ) s
    ), '[]'::json),
    'as_of', now()
  );
$$;
revoke all on function public.crypt_stats() from public, anon, authenticated;

notify pgrst, 'reload schema';

-- ---------- daily reminders (web push) ----------
-- Sent hourly by .github/workflows/reminders.yml. Players only reach these through the
-- functions below; the tables themselves are private.

-- The notification keys. The reminder job makes them on its first run.
create table if not exists public.push_config (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_key text not null,
  created_at timestamptz not null default now()
);
alter table public.push_config enable row level security;

-- One row per device that asked for reminders.
create table if not exists public.push_subs (
  endpoint text primary key check (length(endpoint) <= 1000),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  tz text not null default 'America/Chicago' check (length(tz) <= 64),
  morning boolean not null default true,
  evening boolean not null default true,
  last_morning date,
  last_evening date,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
create index if not exists push_subs_user on public.push_subs (user_id);

revoke all on public.push_config, public.push_subs from anon, authenticated;

create or replace function public.push_public_key() returns text
language sql stable security definer set search_path = public as $$
  select public_key from public.push_config where id = 1
$$;

-- Sign this device up (or change its choices). The endpoint is secret to the browser that
-- made it, so whoever sends it owns it.
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text, p_tz text, p_morning boolean, p_evening boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in.'; end if;
  if p_endpoint !~ '^https://' then raise exception 'Not a push address.'; end if;
  insert into public.push_subs (endpoint, user_id, p256dh, auth, tz, morning, evening)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, coalesce(nullif(left(p_tz, 64), ''), 'America/Chicago'), p_morning, p_evening)
  on conflict (endpoint) do update set
    user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
    tz = excluded.tz, morning = excluded.morning, evening = excluded.evening;
  -- At most 10 devices per player.
  delete from public.push_subs where endpoint in (
    select endpoint from public.push_subs where user_id = auth.uid() order by created_at desc offset 10
  );
end $$;

create or replace function public.drop_push(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from public.push_subs where endpoint = p_endpoint
$$;

revoke execute on function public.push_public_key(), public.save_push(text, text, text, text, boolean, boolean), public.drop_push(text) from public;
grant execute on function public.push_public_key() to anon, authenticated;
grant execute on function public.save_push(text, text, text, text, boolean, boolean), public.drop_push(text) to authenticated;

notify pgrst, 'reload schema';

-- ---------- installed app (for the stats dashboard) ----------
-- `app` marks a day the device opened the game as the installed app. `installs` records the
-- browser's own "app installed" event, once per device. Same random device id, no personal data.

alter table public.activity add column if not exists app boolean not null default false;

create table if not exists public.installs (
  device text primary key check (length(device) between 8 and 64),
  at timestamptz not null default now()
);
alter table public.installs enable row level security;

-- ping gains p_app. Replaced rather than overloaded, so older copies of the game still work.
drop function if exists public.ping(text, boolean);
create or replace function public.ping(p_device text, p_played boolean default false, p_app boolean default false)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.activity (device, played, app)
  values (p_device, coalesce(p_played, false), coalesce(p_app, false))
  on conflict (device, day) do update
    set last_seen = now(),
        played = public.activity.played or excluded.played,
        app = public.activity.app or excluded.app;
$$;
revoke all on function public.ping(text, boolean, boolean) from public;
grant execute on function public.ping(text, boolean, boolean) to anon, authenticated;

create or replace function public.note_install(p_device text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.installs (device) values (p_device) on conflict (device) do nothing;
$$;
revoke all on function public.note_install(text) from public;
grant execute on function public.note_install(text) to anon, authenticated;

-- The dashboard's numbers, now with the installed app.
create or replace function public.crypt_stats()
returns json
language sql
stable
security definer
set search_path = public
as $$
  with today as (select (now() at time zone 'America/Chicago')::date as d)
  select json_build_object(
    'online_now', (select count(*) from activity where last_seen > now() - interval '2 minutes'),
    'visitors_today', (select count(*) from activity, today where day = today.d),
    'players_today', (select count(*) from activity, today where day = today.d and played),
    'players_all', (select count(distinct device) from activity where played),
    'visitors_all', (select count(distinct device) from activity),
    'runs_today', (select count(*) from runs, today where created_at >= (today.d::timestamp at time zone 'America/Chicago')),
    'runs_all', (select count(*) from runs),
    'accounts', (select count(*) from profiles),
    'tracking_since', (select min(first_seen) from activity),
    'app', json_build_object(
      'installs', (select count(*) from installs),
      'installs_today', (select count(*) from installs, today where at >= (today.d::timestamp at time zone 'America/Chicago')),
      'devices', (select count(distinct device) from activity where app),
      'today', (select count(*) from activity, today where day = today.d and app),
      'reminders', (select count(*) from push_subs),
      'reminder_players', (select count(distinct user_id) from push_subs),
      'since', (select min(at) from installs)
    ),
    'daily', coalesce((
      select json_agg(json_build_object('day', day, 'players', players, 'visitors', visitors) order by day)
      from (
        select day, count(*) filter (where played) as players, count(*) as visitors
        from activity, today
        where day > today.d - 14
        group by day
      ) s
    ), '[]'::json),
    'as_of', now()
  );
$$;
revoke all on function public.crypt_stats() from public, anon, authenticated;

notify pgrst, 'reload schema';

-- ---------- endless leaderboard by period ----------
-- Each player's best endless run today or this week (Central Time: days start at midnight,
-- weeks on Monday), ranked like leaderboard_endless. 'all' covers every run.
create index if not exists runs_endless_recent on public.runs (created_at) where mode = 'endless';

create or replace function public.endless_board(p_period text)
returns table (
  user_id uuid, name text, floor int, kills int, turns int, relics text, killed_by text, created_at timestamptz,
  rank bigint, title text, earned bigint, hero text, outfit_look text, outfit_head text, seconds int
)
language sql
stable
security invoker
set search_path = public
as $$
  with bounds as (
    select case p_period
      when 'day' then date_trunc('day', now() at time zone 'America/Chicago') at time zone 'America/Chicago'
      when 'week' then date_trunc('week', now() at time zone 'America/Chicago') at time zone 'America/Chicago'
      else '-infinity'::timestamptz
    end as since
  ),
  best as (
    select distinct on (r.user_id)
      r.user_id, r.floor, r.kills, r.turns, r.relics, r.killed_by, r.created_at, r.seconds, r.log
    from public.runs r, bounds b
    where r.mode = 'endless' and r.created_at >= b.since
    order by r.user_id, r.floor desc, r.kills desc, r.turns asc
  )
  select
    b.user_id, p.name, b.floor, b.kills, b.turns, b.relics, b.killed_by, b.created_at,
    rank() over (order by b.floor desc, b.kills desc, b.turns asc),
    left(p.meta->>'title', 40),
    case when jsonb_typeof(p.meta->'earned') = 'number' then least(greatest((p.meta->>'earned')::numeric, 0), 1000000000)::bigint else 0 end,
    h.hero,
    left(coalesce(p.meta->'outfits'->h.hero->>'look', p.meta->>'look'), 24),
    left(p.meta->'outfits'->h.hero->>'head', 24),
    b.seconds
  from best b
  join public.profiles p on p.id = b.user_id
  cross join lateral (select substring(b.log from '^#[0-9]+\|([a-z]+)\|') as hero) h
$$;
grant execute on function public.endless_board(text) to anon, authenticated;

notify pgrst, 'reload schema';

-- ---------- rival alerts and weekly Endless prizes ----------

-- Rival alerts: on unless turned off, and what the reminder job last saw (ranks, alerts sent today).
alter table public.push_subs add column if not exists rivals boolean not null default true;
alter table public.push_subs add column if not exists rival jsonb not null default '{}'::jsonb;

-- save_push gains p_rivals. Replaced rather than overloaded, so the call stays unambiguous.
drop function if exists public.save_push(text, text, text, text, boolean, boolean);
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text, p_tz text, p_morning boolean, p_evening boolean, p_rivals boolean default true)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in.'; end if;
  if p_endpoint !~ '^https://' then raise exception 'Not a push address.'; end if;
  insert into public.push_subs (endpoint, user_id, p256dh, auth, tz, morning, evening, rivals)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, coalesce(nullif(left(p_tz, 64), ''), 'America/Chicago'), p_morning, p_evening, coalesce(p_rivals, true))
  on conflict (endpoint) do update set
    user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
    tz = excluded.tz, morning = excluded.morning, evening = excluded.evening, rivals = excluded.rivals;
  -- At most 10 devices per player.
  delete from public.push_subs where endpoint in (
    select endpoint from public.push_subs where user_id = auth.uid() order by created_at desc offset 10
  );
end $$;
revoke execute on function public.save_push(text, text, text, text, boolean, boolean, boolean) from public;
grant execute on function public.save_push(text, text, text, text, boolean, boolean, boolean) to authenticated;

-- One finished week of the Endless board (Monday to Sunday, Central Time), for the weekly prizes.
create or replace function public.endless_week(p_week date)
returns table (user_id uuid, name text, floor int, rank bigint)
language sql
stable
security invoker
set search_path = public
as $$
  with best as (
    select distinct on (r.user_id) r.user_id, r.floor, r.kills, r.turns
    from public.runs r
    where r.mode = 'endless'
      and r.created_at >= (p_week::timestamp at time zone 'America/Chicago')
      and r.created_at < ((p_week + 7)::timestamp at time zone 'America/Chicago')
    order by r.user_id, r.floor desc, r.kills desc, r.turns asc
  )
  select b.user_id, p.name, b.floor, rank() over (order by b.floor desc, b.kills desc, b.turns asc)
  from best b
  join public.profiles p on p.id = b.user_id
$$;
grant execute on function public.endless_week(date) to anon, authenticated;

notify pgrst, 'reload schema';

-- ---------- story: summoned ghosts ----------
-- One row each time a player summons another player's ghost; the summoned player is thanked in Souls.
create table if not exists public.summons (
  id bigint generated always as identity primary key,
  summoned uuid not null references auth.users (id) on delete cascade,
  by_user uuid not null references auth.users (id) on delete cascade,
  chapter int not null check (chapter between 1 and 100),
  at timestamptz not null default now()
);
alter table public.summons enable row level security;
create index if not exists summons_summoned on public.summons (summoned, at);
revoke all on public.summons from anon, authenticated;

create or replace function public.note_summon(p_name text, p_chapter int)
returns void language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  if auth.uid() is null then return; end if;
  select id into target from public.profiles where name = p_name;
  if target is null or target = auth.uid() then return; end if;
  if exists (select 1 from public.summons where by_user = auth.uid() and summoned = target and at > now() - interval '10 minutes') then return; end if;
  insert into public.summons (summoned, by_user, chapter) values (target, auth.uid(), least(greatest(p_chapter, 1), 100));
end $$;
revoke execute on function public.note_summon(text, int) from public;
grant execute on function public.note_summon(text, int) to authenticated;

create or replace function public.my_summons(p_since timestamptz)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.summons where summoned = auth.uid() and at > p_since
$$;
revoke execute on function public.my_summons(timestamptz) from public;
grant execute on function public.my_summons(timestamptz) to authenticated;

notify pgrst, 'reload schema';

-- ---------- run funnel (anonymous, per device) ----------
-- Where players drop off: who taps the title screen, who starts a run, the floor they
-- were on when they left mid-run, and who finished without an account (so their run
-- never reached a leaderboard). One row per device, day and mode; no names.
create table if not exists public.run_funnel (
  device text not null check (length(device) between 8 and 64),
  day date not null default ((now() at time zone 'America/Chicago')::date),
  mode text not null check (mode in ('daily', 'endless', 'title')),
  started boolean not null default false,
  ended boolean not null default false,
  signed boolean not null default false,
  quit_floor int,
  end_floor int,
  tapped boolean not null default false,
  tutorial boolean not null default false,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (device, day, mode)
);
alter table public.run_funnel enable row level security;
create index if not exists run_funnel_day on public.run_funnel (day);

create or replace function public.note_run(p_device text, p_mode text, p_event text, p_floor int default null, p_signed boolean default false)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.run_funnel (device, mode, started, ended, signed, quit_floor, end_floor, tapped, tutorial)
  select p_device, p_mode, p_event = 'start', p_event = 'end', p_event = 'end' and coalesce(p_signed, false),
    case when p_event = 'quit' then least(greatest(p_floor, 0), 100000) end,
    case when p_event = 'end' then least(greatest(p_floor, 0), 100000) end,
    p_event = 'tap', p_event = 'tutorial'
  where p_event in ('start', 'end', 'quit', 'tap', 'tutorial')
  on conflict (device, day, mode) do update set
    last_seen = now(),
    started = public.run_funnel.started or excluded.started,
    ended = public.run_funnel.ended or excluded.ended,
    signed = public.run_funnel.signed or excluded.signed,
    quit_floor = coalesce(excluded.quit_floor, public.run_funnel.quit_floor),
    end_floor = greatest(public.run_funnel.end_floor, excluded.end_floor),
    tapped = public.run_funnel.tapped or excluded.tapped,
    tutorial = public.run_funnel.tutorial or excluded.tutorial;
$$;
revoke all on function public.note_run(text, text, text, int, boolean) from public;
grant execute on function public.note_run(text, text, text, int, boolean) to anon, authenticated;

-- The funnel for the dashboard: the last 7 days, and where unfinished runs stopped.
create or replace function public.crypt_funnel()
returns json
language sql
stable
security definer
set search_path = public
as $$
  with t as (select (now() at time zone 'America/Chicago')::date as d),
  days as (select (t.d - g)::date as day from t, generate_series(0, 6) g),
  f as (select * from public.run_funnel, t where day > t.d - 7)
  select json_build_object(
    'days', (select json_agg(json_build_object(
      'day', days.day,
      'visitors', (select count(*) from public.activity a where a.day = days.day),
      'tapped', (select count(*) from f where f.day = days.day and f.mode = 'title' and f.tapped),
      'tutorial', (select count(*) from f where f.day = days.day and f.mode = 'title' and f.tutorial),
      'daily_started', (select count(*) from f where f.day = days.day and f.mode = 'daily' and f.started),
      'daily_ended', (select count(*) from f where f.day = days.day and f.mode = 'daily' and f.started and f.ended),
      'daily_signed', (select count(*) from f where f.day = days.day and f.mode = 'daily' and f.started and f.ended and f.signed),
      'endless_started', (select count(*) from f where f.day = days.day and f.mode = 'endless' and f.started),
      'endless_ended', (select count(*) from f where f.day = days.day and f.mode = 'endless' and f.started and f.ended)
    ) order by days.day desc) from days),
    'quit_floors', (select json_object_agg(mode, b) from (
      select mode, json_build_object(
        '1-2', count(*) filter (where quit_floor between 0 and 2),
        '3-5', count(*) filter (where quit_floor between 3 and 5),
        '6-10', count(*) filter (where quit_floor between 6 and 10),
        '11-20', count(*) filter (where quit_floor between 11 and 20),
        '21+', count(*) filter (where quit_floor > 20),
        'unknown', count(*) filter (where quit_floor is null)
      ) as b
      from f where mode in ('daily', 'endless') and started and not ended group by mode
    ) s),
    'since', (select min(first_seen) from public.run_funnel)
  );
$$;
revoke all on function public.crypt_funnel() from public, anon, authenticated;

notify pgrst, 'reload schema';

-- ---------- patrons ----------
-- Supporters on Ko-fi, added by hand. Each player can only see their own row; signing in
-- with a row here unlocks the "Patron of the Crypt" title.
-- To add one: insert into public.patrons (user_id) select id from public.profiles where name = 'TheirName';
create table if not exists public.patrons (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.patrons enable row level security;
drop policy if exists "patrons read own" on public.patrons;
create policy "patrons read own" on public.patrons for select using (auth.uid() = user_id);
-- Everyone's names, for the thank-you list on the support screen: only named accounts (not guests),
-- the first supporters first. Nothing else about them leaves the table.
create or replace function public.patron_names() returns table (name text) language sql stable security definer set search_path = public as $$
  select p.name from patrons x join profiles p on p.id = x.user_id
  where p.name is not null and p.name !~ '^Guest[0-9]{5}$'
  order by x.added_at
$$;
revoke all on function public.patron_names() from public;
grant execute on function public.patron_names() to anon, authenticated;

-- ---------- traffic sources (for the stats dashboard) ----------
-- Where visits come from: a tagged link (?ref=reddit), the referring site's name, itch,
-- the installed app, or direct. One row per device per day per source; `first_visit`
-- marks the source a device first arrived from. Same random device id, no personal data.
create table if not exists public.visit_sources (
  device text not null check (length(device) between 8 and 64),
  day date not null default ((now() at time zone 'America/Chicago')::date),
  source text not null check (source ~ '^[a-z0-9._-]{1,40}$'),
  host text not null default '',
  first_visit boolean not null default false,
  at timestamptz not null default now(),
  primary key (device, day, source)
);
alter table public.visit_sources enable row level security;

create or replace function public.note_source(p_device text, p_source text, p_host text default '')
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.visit_sources (device, source, host, first_visit)
  select p_device,
    case when lower(p_source) ~ '^[a-z0-9._-]{1,40}$' then lower(p_source) else 'other' end,
    left(regexp_replace(lower(coalesce(p_host, '')), '[^a-z0-9._-]', '', 'g'), 60),
    not exists (select 1 from public.visit_sources v where v.device = p_device)
  where length(p_device) between 8 and 64
  on conflict (device, day, source) do nothing;
$$;
revoke all on function public.note_source(text, text, text) from public;
grant execute on function public.note_source(text, text, text) to anon, authenticated;

-- For the dashboard: visitors and players by source today and this week, where new
-- players first came from (and how many came back another day), and the top referring sites.
create or replace function public.crypt_sources()
returns json
language sql
stable
security definer
set search_path = public
as $$
  with t as (select (now() at time zone 'America/Chicago')::date as d),
  v as (
    select s.*, coalesce(a.played, false) as played
    from public.visit_sources s left join public.activity a on a.device = s.device and a.day = s.day
  )
  select json_build_object(
    'today', (select json_agg(r order by r.visitors desc) from (
      select source, count(*) as visitors, count(*) filter (where played) as players
      from v, t where v.day = t.d group by source) r),
    'week', (select json_agg(r order by r.visitors desc) from (
      select source, count(distinct device) as visitors, count(distinct device) filter (where played) as players
      from v, t where v.day > t.d - 7 group by source) r),
    'first', (select json_agg(r order by r.visitors desc) from (
      select f.source, count(*) as visitors,
        count(*) filter (where exists (select 1 from public.activity a where a.device = f.device and a.played)) as players,
        count(*) filter (where (select count(distinct a.day) from public.activity a where a.device = f.device) > 1) as returned
      from public.visit_sources f where f.first_visit group by f.source) r),
    'hosts', (select json_agg(r order by r.visits desc) from (
      select host, count(*) as visits from v, t where v.day > t.d - 7 and host <> '' group by host order by count(*) desc limit 12) r),
    'since', (select min(at) from public.visit_sources)
  );
$$;
revoke all on function public.crypt_sources() from public, anon, authenticated;

-- ---------- visitors' languages ----------
-- Each visit also notes the browser's preferred language ("de", "pt-br"), to see which
-- translations would reach the most players. A language code only, nothing personal.
alter table public.visit_sources add column if not exists lang text not null default '';
drop function if exists public.note_source(text, text, text);
create or replace function public.note_source(p_device text, p_source text, p_host text default '', p_lang text default '')
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.visit_sources (device, source, host, first_visit, lang)
  select p_device,
    case when lower(p_source) ~ '^[a-z0-9._-]{1,40}$' then lower(p_source) else 'other' end,
    left(regexp_replace(lower(coalesce(p_host, '')), '[^a-z0-9._-]', '', 'g'), 60),
    not exists (select 1 from public.visit_sources v where v.device = p_device),
    case when lower(coalesce(p_lang, '')) ~ '^[a-z]{2,3}(-[a-z0-9]{2,8})?$' then lower(p_lang) else '' end
  where length(p_device) between 8 and 64
  on conflict (device, day, source) do nothing;
$$;
revoke all on function public.note_source(text, text, text, text) from public;
grant execute on function public.note_source(text, text, text, text) to anon, authenticated;

-- For the dashboard: this week's visitors and players by the language their browser prefers.
create or replace function public.crypt_languages()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(json_agg(r order by r.visitors desc), '[]'::json) from (
    select split_part(s.lang, '-', 1) as lang, count(distinct s.device) as visitors,
      count(distinct s.device) filter (where a.played) as players
    from public.visit_sources s left join public.activity a on a.device = s.device and a.day = s.day
    where s.day > (now() at time zone 'America/Chicago')::date - 7 and s.lang <> ''
    group by 1) r;
$$;
revoke all on function public.crypt_languages() from public, anon, authenticated;

notify pgrst, 'reload schema';

-- ---------- auras on the leaderboards ----------
-- Each board row also carries the aura the player radiates on that hero (outfit_aura, added last).
create or replace view public.leaderboard_daily with (security_invoker = on) as select r.daily_no, r.user_id, p.name, r.floor, r.kills, r.turns, r.relics, r.killed_by, rank() over (partition by r.daily_no order by r.floor desc, r.kills desc, r.turns asc) as rank, left(p.meta->>'title', 40) as title, case when jsonb_typeof(p.meta->'earned') = 'number' then least(greatest((p.meta->>'earned')::numeric, 0), 1000000000)::bigint else 0 end as earned, h.hero, left(coalesce(p.meta->'outfits'->h.hero->>'look', p.meta->>'look'), 24) as outfit_look, left(p.meta->'outfits'->h.hero->>'head', 24) as outfit_head, r.seconds, left(p.meta->'outfits'->h.hero->>'aura', 24) as outfit_aura from public.runs r join public.profiles p on p.id = r.user_id cross join lateral (select substring(r.log from '^#[0-9]+\|([a-z]+)\|') as hero) h where r.mode = 'daily';
create or replace view public.leaderboard_endless with (security_invoker = on) as select b.*, rank() over (order by b.floor desc, b.kills desc, b.turns asc) as rank, left(p2.meta->>'title', 40) as title, case when jsonb_typeof(p2.meta->'earned') = 'number' then least(greatest((p2.meta->>'earned')::numeric, 0), 1000000000)::bigint else 0 end as earned, h.hero, left(coalesce(p2.meta->'outfits'->h.hero->>'look', p2.meta->>'look'), 24) as outfit_look, left(p2.meta->'outfits'->h.hero->>'head', 24) as outfit_head, h.seconds, left(p2.meta->'outfits'->h.hero->>'aura', 24) as outfit_aura from (select distinct on (r.user_id) r.user_id, p.name, r.floor, r.kills, r.turns, r.relics, r.killed_by, r.created_at from public.runs r join public.profiles p on p.id = r.user_id where r.mode = 'endless' order by r.user_id, r.floor desc, r.kills desc, r.turns asc) b join public.profiles p2 on p2.id = b.user_id cross join lateral (select substring(r2.log from '^#[0-9]+\|([a-z]+)\|') as hero, r2.seconds from public.runs r2 where r2.user_id = b.user_id and r2.mode = 'endless' and r2.floor = b.floor and r2.kills = b.kills and r2.turns = b.turns limit 1) h;
drop function if exists public.endless_board(text);
create function public.endless_board(p_period text) returns table (user_id uuid, name text, floor int, kills int, turns int, relics text, killed_by text, created_at timestamptz, rank bigint, title text, earned bigint, hero text, outfit_look text, outfit_head text, seconds int, outfit_aura text) language sql stable security invoker set search_path = public as $$ with bounds as (select case p_period when 'day' then date_trunc('day', now() at time zone 'America/Chicago') at time zone 'America/Chicago' when 'week' then date_trunc('week', now() at time zone 'America/Chicago') at time zone 'America/Chicago' else '-infinity'::timestamptz end as since), best as (select distinct on (r.user_id) r.user_id, r.floor, r.kills, r.turns, r.relics, r.killed_by, r.created_at, r.seconds, r.log from public.runs r, bounds b where r.mode = 'endless' and r.created_at >= b.since order by r.user_id, r.floor desc, r.kills desc, r.turns asc) select b.user_id, p.name, b.floor, b.kills, b.turns, b.relics, b.killed_by, b.created_at, rank() over (order by b.floor desc, b.kills desc, b.turns asc), left(p.meta->>'title', 40), case when jsonb_typeof(p.meta->'earned') = 'number' then least(greatest((p.meta->>'earned')::numeric, 0), 1000000000)::bigint else 0 end, h.hero, left(coalesce(p.meta->'outfits'->h.hero->>'look', p.meta->>'look'), 24), left(p.meta->'outfits'->h.hero->>'head', 24), b.seconds, left(p.meta->'outfits'->h.hero->>'aura', 24) from best b join public.profiles p on p.id = b.user_id cross join lateral (select substring(b.log from '^#[0-9]+\|([a-z]+)\|') as hero) h $$;
grant execute on function public.endless_board(text) to anon, authenticated;

-- One era's Endless board (src/eras.ts): each player's best run whose log version is between
-- p_from and p_to, so runs are ranked against others played under the same rules.
create or replace function public.endless_era(p_from int, p_to int) returns table (user_id uuid, name text, floor int, kills int, turns int, relics text, killed_by text, created_at timestamptz, rank bigint, title text, earned bigint, hero text, outfit_look text, outfit_head text, seconds int, outfit_aura text) language sql stable security invoker set search_path = public as $$
  with best as (
    select distinct on (r.user_id) r.user_id, r.floor, r.kills, r.turns, r.relics, r.killed_by, r.created_at, r.seconds, r.log
    from public.runs r
    where r.mode = 'endless' and coalesce(substring(r.log from '^#(\d+)\|')::int, 0) between p_from and p_to
    order by r.user_id, r.floor desc, r.kills desc, r.turns asc
  )
  select b.user_id, p.name, b.floor, b.kills, b.turns, b.relics, b.killed_by, b.created_at,
    rank() over (order by b.floor desc, b.kills desc, b.turns asc),
    left(p.meta->>'title', 40),
    case when jsonb_typeof(p.meta->'earned') = 'number' then least(greatest((p.meta->>'earned')::numeric, 0), 1000000000)::bigint else 0 end,
    h.hero, left(coalesce(p.meta->'outfits'->h.hero->>'look', p.meta->>'look'), 24), left(p.meta->'outfits'->h.hero->>'head', 24), b.seconds, left(p.meta->'outfits'->h.hero->>'aura', 24)
  from best b
  join public.profiles p on p.id = b.user_id
  cross join lateral (select substring(b.log from '^#[0-9]+\|([a-z]+)\|') as hero) h
$$;
grant execute on function public.endless_era(int, int) to anon, authenticated;
grant select on public.leaderboard_daily, public.leaderboard_endless to anon, authenticated;
notify pgrst, 'reload schema';

-- ---------- challenge links ----------
-- A player turns an Endless run into a link; friends play the same crypt and hero and race
-- its board. Written only through the functions below; boards are read through them too.
create table if not exists public.challenges (code text primary key check (code ~ '^[A-HJ-NP-Z2-9]{6}$'), user_id uuid not null references auth.users (id) on delete cascade, seed bigint not null, head text not null check (length(head) <= 300), floor int not null check (floor between 1 and 500), kills int not null check (kills between 0 and 20000), turns int not null check (turns between 0 and 200000), log text not null default '' check (length(log) <= 200000), created_at timestamptz not null default now());
create table if not exists public.challenge_runs (code text not null references public.challenges (code) on delete cascade, user_id uuid not null references auth.users (id) on delete cascade, floor int not null check (floor between 1 and 500), kills int not null check (kills between 0 and 20000), turns int not null check (turns between 0 and 200000), log text not null default '' check (length(log) <= 200000), created_at timestamptz not null default now(), primary key (code, user_id));
alter table public.challenges enable row level security;
alter table public.challenge_runs enable row level security;
create or replace function public.create_challenge(p_seed bigint, p_head text, p_floor int, p_kills int, p_turns int, p_log text) returns text language plpgsql security definer set search_path = public as $$ declare v_code text; v_alpha text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; begin if auth.uid() is null then raise exception 'Sign in to make a challenge.'; end if; if (select count(*) from public.challenges where user_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then raise exception 'That''s plenty of challenges for today. Try again tomorrow.'; end if; if p_head !~ '^#[0-9]+\|[a-z]+\|[a-z,]*\|' then raise exception 'Not a run.'; end if; loop v_code := ''; for i in 1..6 loop v_code := v_code || substr(v_alpha, 1 + floor(random() * 32)::int, 1); end loop; exit when not exists (select 1 from public.challenges where code = v_code); end loop; insert into public.challenges (code, user_id, seed, head, floor, kills, turns, log) values (v_code, auth.uid(), p_seed, left(p_head, 300), p_floor, p_kills, p_turns, coalesce(p_log, '')); return v_code; end; $$;
revoke all on function public.create_challenge(bigint, text, int, int, int, text) from public;
grant execute on function public.create_challenge(bigint, text, int, int, int, text) to authenticated;
create or replace function public.submit_challenge_run(p_code text, p_floor int, p_kills int, p_turns int, p_log text) returns void language plpgsql security definer set search_path = public as $$ begin if auth.uid() is null then raise exception 'Sign in to post to the challenge board.'; end if; if not exists (select 1 from public.challenges where code = upper(p_code)) then raise exception 'That challenge doesn''t exist.'; end if; insert into public.challenge_runs (code, user_id, floor, kills, turns, log) values (upper(p_code), auth.uid(), p_floor, p_kills, p_turns, coalesce(p_log, '')) on conflict (code, user_id) do update set floor = excluded.floor, kills = excluded.kills, turns = excluded.turns, log = excluded.log, created_at = now() where (excluded.floor, excluded.kills, -excluded.turns) > (public.challenge_runs.floor, public.challenge_runs.kills, -public.challenge_runs.turns); end; $$;
revoke all on function public.submit_challenge_run(text, int, int, int, text) from public;
grant execute on function public.submit_challenge_run(text, int, int, int, text) to authenticated;
create or replace function public.challenge_get(p_code text) returns table (code text, name text, user_id uuid, seed bigint, head text, floor int, kills int, turns int, created_at timestamptz, players bigint) language sql stable security definer set search_path = public as $$ select c.code, p.name, c.user_id, c.seed, c.head, c.floor, c.kills, c.turns, c.created_at, (select count(*) from public.challenge_runs r where r.code = c.code) from public.challenges c join public.profiles p on p.id = c.user_id where c.code = upper(p_code) $$;
grant execute on function public.challenge_get(text) to anon, authenticated;
create or replace function public.challenge_board(p_code text) returns table (rank bigint, user_id uuid, name text, floor int, kills int, turns int, creator boolean, title text, earned bigint) language sql stable security definer set search_path = public as $$ with entries as (select c.user_id, c.floor, c.kills, c.turns, true as creator from public.challenges c where c.code = upper(p_code) union all select r.user_id, r.floor, r.kills, r.turns, false from public.challenge_runs r join public.challenges c on c.code = r.code where r.code = upper(p_code) and r.user_id <> c.user_id) select rank() over (order by e.floor desc, e.kills desc, e.turns asc), e.user_id, p.name, e.floor, e.kills, e.turns, e.creator, left(p.meta->>'title', 40), case when jsonb_typeof(p.meta->'earned') = 'number' then least(greatest((p.meta->>'earned')::numeric, 0), 1000000000)::bigint else 0 end from entries e join public.profiles p on p.id = e.user_id order by 1, 3 limit 50 $$;
grant execute on function public.challenge_board(text) to anon, authenticated;
create or replace function public.challenge_news(p_since timestamptz) returns table (code text, name text, floor int, my_floor int, at timestamptz) language sql stable security definer set search_path = public as $$ select c.code, p.name, r.floor, c.floor, r.created_at from public.challenge_runs r join public.challenges c on c.code = r.code join public.profiles p on p.id = r.user_id where c.user_id = auth.uid() and r.user_id <> auth.uid() and r.created_at > p_since and (r.floor, r.kills, -r.turns) > (c.floor, c.kills, -c.turns) order by r.created_at desc limit 20 $$;
grant execute on function public.challenge_news(timestamptz) to authenticated;
notify pgrst, 'reload schema';

-- Who's playing right now, for the stats dashboard: one row per device, refreshed by each
-- check-in. The name comes from the signed-in account, never from the client.
create table if not exists public.presence (device text primary key check (length(device) between 8 and 64), user_id uuid, doing text not null default '', detail text not null default '', hero text not null default '', updated_at timestamptz not null default now());
alter table public.presence enable row level security;
create or replace function public.presence_ping(p_device text, p_doing text, p_detail text, p_hero text) returns void language sql security definer set search_path = public as $$ insert into public.presence (device, user_id, doing, detail, hero, updated_at) values (p_device, auth.uid(), left(coalesce(p_doing, ''), 24), left(coalesce(p_detail, ''), 40), left(coalesce(p_hero, ''), 16), now()) on conflict (device) do update set user_id = excluded.user_id, doing = excluded.doing, detail = excluded.detail, hero = excluded.hero, updated_at = now(); $$;
revoke all on function public.presence_ping(text, text, text, text) from public;
grant execute on function public.presence_ping(text, text, text, text) to anon, authenticated;
-- Appear offline: the same check-in, without whose device it is, so no green dot shows by their name.
create or replace function public.presence_ping(p_device text, p_doing text, p_detail text, p_hero text, p_hidden boolean) returns void language sql security definer set search_path = public as $$ insert into public.presence (device, user_id, doing, detail, hero, updated_at) values (p_device, case when p_hidden then null else auth.uid() end, left(coalesce(p_doing, ''), 24), left(coalesce(p_detail, ''), 40), left(coalesce(p_hero, ''), 16), now()) on conflict (device) do update set user_id = excluded.user_id, doing = excluded.doing, detail = excluded.detail, hero = excluded.hero, updated_at = now(); $$;
revoke all on function public.presence_ping(text, text, text, text, boolean) from public;
grant execute on function public.presence_ping(text, text, text, text, boolean) to anon, authenticated;
-- The green dots on the leaderboards: which of these names have the game open (checked in within two minutes).
create or replace function public.online_names(p_names text[]) returns text[] language sql stable security definer set search_path = public as $$ select coalesce(array_agg(distinct p.name), '{}') from public.presence pr join public.profiles p on p.id = pr.user_id where pr.updated_at > now() - interval '2 minutes' and p.name = any(p_names[1:200]) $$;
revoke all on function public.online_names(text[]) from public;
grant execute on function public.online_names(text[]) to anon, authenticated;

-- Gifts from the Crypt Keeper: rare items given by hand from the stats dashboard. A gift
-- goes to an account (so it follows the player) or, for a guest, to their device.
create table if not exists public.gifts (id bigserial primary key, user_id uuid, device text, item text not null, created_at timestamptz not null default now(), claimed_at timestamptz);
alter table public.gifts enable row level security;
create or replace function public.my_gifts(p_device text) returns json language sql stable security definer set search_path = public as $$ select coalesce(json_agg(json_build_object('id', g.id, 'item', g.item) order by g.id), '[]'::json) from public.gifts g where g.claimed_at is null and ((auth.uid() is not null and g.user_id = auth.uid()) or (g.user_id is null and g.device = p_device)) $$;
create or replace function public.claim_gift(p_id bigint, p_device text) returns void language sql security definer set search_path = public as $$ update public.gifts set claimed_at = now() where id = p_id and claimed_at is null and ((auth.uid() is not null and user_id = auth.uid()) or (user_id is null and device = p_device)) $$;
revoke all on function public.my_gifts(text) from public;
revoke all on function public.claim_gift(bigint, text) from public;
grant execute on function public.my_gifts(text) to anon, authenticated;
grant execute on function public.claim_gift(bigint, text) to anon, authenticated;

-- ---------- Horde ----------
-- One arena a day; each player's best score goes on the board.
create table if not exists public.horde_runs (id bigserial primary key, user_id uuid not null references public.profiles(id) on delete cascade, daily_no int not null, score int not null, wave int not null, kills int not null, hero text not null, log text not null, created_at timestamptz not null default now());
create index if not exists horde_runs_day on public.horde_runs (daily_no, score desc);
alter table public.horde_runs enable row level security;
create or replace function public.submit_horde(p_daily int, p_score int, p_wave int, p_kills int, p_hero text, p_log text) returns json language plpgsql security definer set search_path = public as $$ declare v_best int; v_rank int; begin if auth.uid() is null or not exists(select 1 from profiles where id = auth.uid() and name is not null) then raise exception 'Sign in first.'; end if; if p_daily not in (current_daily_no(), current_daily_no() - 1) then raise exception 'That Horde is over.'; end if; if p_score < 0 or p_score > 10000000 or p_wave < 0 or p_wave > 1000 or length(coalesce(p_log, '')) > 300000 then raise exception 'Bad run.'; end if; insert into horde_runs (user_id, daily_no, score, wave, kills, hero, log) values (auth.uid(), p_daily, p_score, p_wave, greatest(0, coalesce(p_kills, 0)), left(coalesce(p_hero, ''), 16), coalesce(p_log, '')); select max(score) into v_best from horde_runs where daily_no = p_daily and user_id = auth.uid(); select 1 + count(*) into v_rank from (select user_id, max(score) as s from horde_runs where daily_no = p_daily group by user_id) b where b.s > v_best; return json_build_object('rank', v_rank, 'best', v_best); end $$;
-- The board shows each player's hero dressed as they dress it, their title and Soul rank.
create or replace function public.horde_board(p_daily int) returns json language sql stable security definer set search_path = public as $$ select coalesce(json_agg(row_to_json(t)), '[]'::json) from (select * from (select distinct on (r.user_id) p.name, r.score, r.wave, r.kills, r.hero, left(coalesce(p.meta->'outfits'->r.hero->>'look', p.meta->>'look'), 24) as outfit_look, left(p.meta->'outfits'->r.hero->>'head', 24) as outfit_head, left(p.meta->'outfits'->r.hero->>'aura', 24) as outfit_aura, left(p.meta->>'title', 40) as title, case when jsonb_typeof(p.meta->'earned') = 'number' then least(greatest((p.meta->>'earned')::numeric, 0), 1000000000)::bigint else 0 end as earned from horde_runs r join profiles p on p.id = r.user_id where r.daily_no = p_daily order by r.user_id, r.score desc, r.created_at) b order by b.score desc limit 20) t $$;
revoke all on function public.submit_horde(int, int, int, int, text, text) from public;
revoke all on function public.horde_board(int) from public;
grant execute on function public.submit_horde(int, int, int, int, text, text) to authenticated;
grant execute on function public.horde_board(int) to anon, authenticated;

-- ---------- The Night Shift ----------
-- A survival mode: each run's kills, how long it lasted and the level reached. The board is
-- each player's best night by kills, all time or since Monday (Central Time).
create table if not exists public.night_runs (id bigserial primary key, user_id uuid not null references public.profiles(id) on delete cascade, kills int not null, seconds int not null, level int not null, hero text not null, created_at timestamptz not null default now());
create index if not exists night_runs_kills on public.night_runs (kills desc);
alter table public.night_runs enable row level security;
create or replace function public.submit_night(p_kills int, p_seconds int, p_level int, p_hero text) returns json language plpgsql security definer set search_path = public as $$ declare v_best int; v_rank int; begin if auth.uid() is null or not exists(select 1 from profiles where id = auth.uid() and name is not null) then raise exception 'Sign in first.'; end if; if p_kills < 0 or p_kills > 100000 or p_seconds < 0 or p_seconds > 36000 or p_level < 1 or p_level > 1000 or p_kills > (p_seconds + 1) * 40 then raise exception 'Bad run.'; end if; insert into night_runs (user_id, kills, seconds, level, hero) values (auth.uid(), p_kills, p_seconds, p_level, left(coalesce(p_hero, ''), 16)); select max(kills) into v_best from night_runs where user_id = auth.uid(); select 1 + count(*) into v_rank from (select user_id, max(kills) as k from night_runs group by user_id) b where b.k > v_best; return json_build_object('rank', v_rank, 'best', v_best); end $$;
create or replace function public.night_board(p_period text) returns json language sql stable security definer set search_path = public as $$ select coalesce(json_agg(row_to_json(t)), '[]'::json) from (select * from (select distinct on (r.user_id) p.name, r.kills, r.seconds, r.level, r.hero, left(coalesce(p.meta->'outfits'->r.hero->>'look', p.meta->>'look'), 24) as outfit_look, left(p.meta->'outfits'->r.hero->>'head', 24) as outfit_head, left(p.meta->'outfits'->r.hero->>'aura', 24) as outfit_aura, left(p.meta->>'title', 40) as title, case when jsonb_typeof(p.meta->'earned') = 'number' then least(greatest((p.meta->>'earned')::numeric, 0), 1000000000)::bigint else 0 end as earned from night_runs r join profiles p on p.id = r.user_id where r.created_at >= case when p_period = 'week' then date_trunc('week', now() at time zone 'America/Chicago') at time zone 'America/Chicago' else '-infinity'::timestamptz end order by r.user_id, r.kills desc, r.created_at) b order by b.kills desc limit 50) t $$;
revoke all on function public.submit_night(int, int, int, text) from public;
revoke all on function public.night_board(text) from public;
grant execute on function public.submit_night(int, int, int, text) to authenticated;
grant execute on function public.night_board(text) to anon, authenticated;

-- Unfinished runs kept on the account, so a wiped browser (or another device) can continue them.
create table if not exists public.saved_runs (user_id uuid primary key references auth.users (id) on delete cascade, run jsonb, horde jsonb, updated_at timestamptz not null default now(), check (octet_length(coalesce(run::text, '')) + octet_length(coalesce(horde::text, '')) <= 600000));
alter table public.saved_runs enable row level security;
create policy "own saved runs" on public.saved_runs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- Gifts between players, and the Soul Pyre ----------
-- A signed-in player sends a cosmetic (item 'p:<look|head|aura|pet>:<id>') to another by name. It
-- waits in public.gifts (the Crypt Keeper's own gifts live there too) until they next open the game.
alter table public.gifts add column if not exists from_name text;
alter table public.gifts add column if not exists from_user uuid;
create or replace function public.my_gifts(p_device text) returns json language sql stable security definer set search_path = public as $$ select coalesce(json_agg(json_build_object('id', g.id, 'item', g.item, 'from', g.from_name) order by g.id), '[]'::json) from public.gifts g where g.claimed_at is null and ((auth.uid() is not null and g.user_id = auth.uid()) or (g.user_id is null and g.device = p_device)) $$;
create or replace function public.send_gift(p_to text, p_item text) returns text language plpgsql security definer set search_path = public as $$ declare target uuid; target_name text; me text; begin if auth.uid() is null then raise exception 'Sign in to send a gift.'; end if; if p_item !~ '^p:(look|head|aura|pet):[a-z0-9]{1,24}$' then raise exception 'That cannot be sent as a gift.'; end if; select name into me from public.profiles where id = auth.uid(); if me is null then raise exception 'Pick a name before sending gifts.'; end if; select id, name into target, target_name from public.profiles where lower(name) = lower(trim(p_to)); if target is null then raise exception 'No player goes by that name.'; end if; if target = auth.uid() then raise exception 'You cannot send a gift to yourself.'; end if; if (select count(*) from public.gifts where from_user = auth.uid() and created_at > now() - interval '1 day') >= 5 then raise exception 'Five gifts a day is the limit. Try again tomorrow.'; end if; if exists (select 1 from public.gifts where user_id = target and item = p_item) then raise exception 'They have already been sent that one.'; end if; insert into public.gifts (user_id, item, from_name, from_user) values (target, p_item, me, auth.uid()); return target_name; end $$;
revoke all on function public.send_gift(text, text) from public;
grant execute on function public.send_gift(text, text) to authenticated;

-- ---------- Grave Goods (src/goods.ts) ----------
-- A player gives another a spare piece (item 'g:<set>:<piece>'). It waits in public.gifts like any
-- gift, and shares the five a day; the same piece can be sent more than once.
create or replace function public.send_goods(p_to text, p_item text) returns text
language plpgsql security definer set search_path = public as $$
declare target uuid; target_name text; me text;
begin
  if auth.uid() is null then raise exception 'Sign in to give a piece.'; end if;
  if p_item is null or p_item !~ '^g:[a-z]{1,24}:[a-z]{1,24}$' then raise exception 'That cannot be given.'; end if;
  select name into me from public.profiles where id = auth.uid();
  if me is null then raise exception 'Pick a name before giving a piece.'; end if;
  select id, name into target, target_name from public.profiles where lower(name) = lower(trim(p_to));
  if target is null then raise exception 'No player goes by that name.'; end if;
  if target = auth.uid() then raise exception 'That is you.'; end if;
  if (select count(*) from public.gifts where from_user = auth.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Five gifts a day is the limit. Try again tomorrow.';
  end if;
  insert into public.gifts (user_id, item, from_name, from_user) values (target, p_item, me, auth.uid());
  return target_name;
end $$;
revoke all on function public.send_goods(text, text) from public, anon;
grant execute on function public.send_goods(text, text) to authenticated;

-- ---------- Omens (src/omens.ts) ----------
-- From Daily #75 on, the players choose each Daily's omen the day before, out of two (0 or 1; the
-- game knows which two). A day's result is fixed the first time anyone asks for it, so a late vote
-- or a deleted account can never change the omen of a Daily people are playing.
create table if not exists public.omen_votes (
  daily_no int not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  pick smallint not null check (pick in (0, 1)),
  voted_at timestamptz not null default now(),
  primary key (daily_no, user_id)
);
alter table public.omen_votes enable row level security;
create table if not exists public.omen_days (daily_no int primary key, pick smallint not null, a int not null, b int not null);
alter table public.omen_days enable row level security;

-- Which of its two omens a Daily has, and the votes. Nothing for a Daily that hasn't opened.
create or replace function public.daily_omen(p_no int) returns json
language plpgsql security definer set search_path = public as $$
declare v_a int; v_b int;
begin
  if p_no is null or p_no < 74 or p_no > public.current_daily_no() then return null; end if;
  if not exists (select 1 from omen_days where daily_no = p_no) then
    select count(*) filter (where pick = 0), count(*) filter (where pick = 1) into v_a, v_b from omen_votes where daily_no = p_no;
    insert into omen_days values (p_no, case when v_b > v_a then 1 else 0 end, v_a, v_b) on conflict (daily_no) do nothing;
  end if;
  return (select json_build_object('pick', d.pick, 'a', d.a, 'b', d.b) from omen_days d where d.daily_no = p_no);
end $$;

-- Your vote on a Daily's omen, and the count so far once you've cast it.
create or replace function public.omen_tally(p_no int) returns json
language sql stable security definer set search_path = public as $$
  select case when m.pick is null then json_build_object('mine', null)
    else json_build_object('mine', m.pick,
      'a', (select count(*) from omen_votes where daily_no = p_no and pick = 0),
      'b', (select count(*) from omen_votes where daily_no = p_no and pick = 1)) end
  from (select (select pick from omen_votes where daily_no = p_no and user_id = auth.uid()) as pick) m
$$;

-- Vote on tomorrow's omen, for players who have finished today's Daily (or yesterday's, for a run
-- that crossed midnight). A vote can be changed until midnight Central.
create or replace function public.vote_omen(p_no int, p_pick int) returns json
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in to vote.'; end if;
  if p_pick is null or p_pick not in (0, 1) then raise exception 'That is not one of the two.'; end if;
  if p_no is distinct from public.current_daily_no() + 1 or p_no < 75 then raise exception 'That vote has closed.'; end if;
  if not exists (select 1 from runs where user_id = auth.uid() and mode = 'daily' and daily_no between p_no - 2 and p_no - 1) then
    raise exception 'Finish the Daily to vote.';
  end if;
  insert into omen_votes (daily_no, user_id, pick) values (p_no, auth.uid(), p_pick)
    on conflict (daily_no, user_id) do update set pick = excluded.pick, voted_at = now();
  return public.omen_tally(p_no);
end $$;
revoke all on function public.daily_omen(int) from public;
revoke all on function public.omen_tally(int) from public;
revoke all on function public.vote_omen(int, int) from public;
grant execute on function public.daily_omen(int) to anon, authenticated;
grant execute on function public.omen_tally(int) to anon, authenticated;
grant execute on function public.vote_omen(int, int) to anon, authenticated;

-- The Soul Pyre: everyone pours Souls toward one shared goal each month (event 'YYYY-MM').
-- player is the account id, or 'd:<device>' for a guest (as in The Bell Tolls).
create table if not exists public.soul_pyre (event text not null, player text not null, name text not null default '', souls bigint not null default 0, updated_at timestamptz not null default now(), primary key (event, player));
alter table public.soul_pyre enable row level security;
create or replace function public.pyre_state(p_event text, p_player text) returns json language sql stable security definer set search_path = public as $$ select json_build_object('total', coalesce((select sum(souls) from public.soul_pyre where event = p_event), 0), 'givers', (select count(*) from public.soul_pyre where event = p_event), 'mine', coalesce((select souls from public.soul_pyre where event = p_event and player = coalesce(auth.uid()::text, p_player)), 0), 'top', coalesce((select json_agg(json_build_object('name', t.name, 'souls', t.souls) order by t.souls desc) from (select name, souls from public.soul_pyre where event = p_event order by souls desc limit 5) t), '[]'::json)) $$;
create or replace function public.pyre_give(p_event text, p_player text, p_name text, p_souls int) returns json language plpgsql security definer set search_path = public as $$ declare who text; begin if p_event <> to_char(now() at time zone 'utc', 'YYYY-MM') then raise exception 'That pyre has burned out.'; end if; if p_souls < 100 or p_souls > 100000 then raise exception 'Give between 100 and 100,000 Souls at a time.'; end if; who := coalesce(auth.uid()::text, p_player); if who is null or (auth.uid() is null and who !~ '^d:[A-Za-z0-9_-]{6,64}$') then raise exception 'The pyre does not know you.'; end if; insert into public.soul_pyre (event, player, name, souls) values (p_event, who, left(coalesce(p_name, ''), 24), p_souls) on conflict (event, player) do update set souls = public.soul_pyre.souls + excluded.souls, name = excluded.name, updated_at = now(); return public.pyre_state(p_event, who); end $$;
revoke all on function public.pyre_state(text, text) from public;
revoke all on function public.pyre_give(text, text, text, int) from public;
grant execute on function public.pyre_state(text, text) to anon, authenticated;
grant execute on function public.pyre_give(text, text, text, int) to anon, authenticated;

-- Live chat: one room for everyone, kept going (the newest messages load when it opens, and new
-- ones arrive over Realtime). Anyone can read it; only send_chat writes, for a named player who
-- has finished a run, and it blocks rude words, links, repeats and flooding. Keep its word lists
-- the same as src/chat-filter.ts. To silence a player: insert into public.chat_bans (user_id) values ('<id>');
create table if not exists public.chat (id bigserial primary key, user_id uuid not null references public.profiles(id) on delete cascade, name text not null, body text not null check (length(body) between 1 and 200), created_at timestamptz not null default now());
create index if not exists chat_by_user on public.chat (user_id, created_at desc);
create table if not exists public.chat_bans (user_id uuid primary key, created_at timestamptz not null default now());
alter table public.chat enable row level security;
alter table public.chat_bans enable row level security;
create policy chat_read on public.chat for select using (true);
create or replace function public.send_chat(p_body text) returns json language plpgsql security definer set search_path = public as $$ declare v_name text; v_body text; v_plain text; v_sq text; v_row public.chat; begin if auth.uid() is null then raise exception 'Sign in to chat.'; end if; select name into v_name from profiles where id = auth.uid(); if v_name is null or v_name ~ '^Guest[0-9]{5}$' then raise exception 'Pick a name to chat.'; end if; if exists (select 1 from chat_bans where user_id = auth.uid()) then raise exception 'You can''t chat right now.'; end if; if not exists (select 1 from runs where user_id = auth.uid()) then raise exception 'Finish a run to unlock chat.'; end if; v_body := regexp_replace(btrim(regexp_replace(regexp_replace(coalesce(p_body, ''), '[[:cntrl:]]', '', 'g'), '\s+', ' ', 'g')), '(.)\1{3,}', '\1\1\1', 'g'); if length(v_body) < 1 or length(v_body) > 200 then raise exception 'Messages are 1 to 200 characters.'; end if; if v_body ~* '(https?://|www\.|discord\.gg|\m[a-z0-9-]+\.(com|net|org|gg|io|xyz|ly|co|me|tv|app)\M)' then raise exception 'No links in chat.'; end if; v_plain := btrim(regexp_replace(translate(lower(v_body), '013457@$!|', 'oieastasii'), '[^a-z]+', ' ', 'g')); v_plain := regexp_replace(v_plain, '(?<=\m[a-z]) (?=[a-z]\M)', '', 'g'); v_sq := regexp_replace(v_plain, '([a-z])\1+', '\1', 'g'); if (' ' || replace(v_plain, ' ', '  ') || ' ') ~ ' (ass|asses|dick|dicks|cock|cocks|fag|fags|piss|pissed|tit|tits|rape|raped|kys|stfu|cum|hoe|hoes|thot|nazi) ' or (' ' || v_sq) ~ ' (fuck|fuk|fck|shit|bitch|cunt|ashole|niger(?!ia)|niga|fagot|retard|twat|wank|whor|slut|motherf|pusy|bastard|porn|dildo|cuck|jackof|jerkof)' then raise exception 'Keep it clean. That word isn''t allowed.'; end if; if exists (select 1 from chat where user_id = auth.uid() and created_at > now() - interval '3 seconds') or (select count(*) from chat where user_id = auth.uid() and created_at > now() - interval '1 minute') >= 8 then raise exception 'Slow down a little.'; end if; if exists (select 1 from chat where user_id = auth.uid() and lower(body) = lower(v_body) and created_at > now() - interval '2 minutes') then raise exception 'You just said that.'; end if; if (select count(*) from chat where created_at > now() - interval '1 minute') >= 120 then raise exception 'Chat is busy. Try again in a moment.'; end if; insert into chat (user_id, name, body) values (auth.uid(), v_name, v_body) returning * into v_row; return json_build_object('id', v_row.id, 'name', v_row.name, 'body', v_row.body, 'created_at', v_row.created_at, 'user_id', v_row.user_id); end $$;
revoke all on function public.send_chat(text) from public;
grant execute on function public.send_chat(text) to authenticated;
alter publication supabase_realtime add table public.chat;

-- Chat moderators can delete any message (for everyone; the deletion reaches open chats over
-- Realtime). Nobody can read or change this list from the game; add yourself from the SQL editor:
-- insert into public.chat_mods (user_id) select id from auth.users where email = '<your email>';
create table if not exists public.chat_mods (user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz not null default now());
alter table public.chat_mods enable row level security;
create or replace function public.chat_is_mod() returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from chat_mods where user_id = auth.uid()) $$;
create or replace function public.delete_chat(p_id bigint) returns void language plpgsql security definer set search_path = public as $$ begin if not exists (select 1 from chat_mods where user_id = auth.uid()) then raise exception 'Only moderators can delete messages.'; end if; delete from chat where id = p_id; end $$;
revoke all on function public.chat_is_mod() from public;
revoke all on function public.delete_chat(bigint) from public;
grant execute on function public.chat_is_mod() to authenticated;
grant execute on function public.delete_chat(bigint) to authenticated;

-- @mentions in chat: "@Rowley" in a message is noted for that player (up to 5 names a message,
-- never yourself), so their game can say so when it's next opened, or straight away if it's open.
-- Only the player mentioned can read theirs, through my_mentions(); deleting the message deletes them.
create table if not exists public.chat_mentions (id bigserial primary key, user_id uuid not null references public.profiles(id) on delete cascade, chat_id bigint not null references public.chat(id) on delete cascade, from_user uuid not null, from_name text not null, body text not null, created_at timestamptz not null default now(), seen boolean not null default false);
create index if not exists chat_mentions_unseen on public.chat_mentions (user_id, id) where not seen;
alter table public.chat_mentions enable row level security;
create or replace function public.note_chat_mentions() returns trigger language plpgsql security definer set search_path = public as $$ begin insert into chat_mentions (user_id, chat_id, from_user, from_name, body) select distinct p.id, new.id, new.user_id, new.name, new.body from (select (regexp_matches(new.body, '@([A-Za-z0-9_]{3,16})(?![A-Za-z0-9_])', 'g'))[1] as n limit 5) m join profiles p on lower(p.name) = lower(m.n) where p.id <> new.user_id; return new; end $$;
drop trigger if exists chat_mentions_note on public.chat;
create trigger chat_mentions_note after insert on public.chat for each row execute function public.note_chat_mentions();
create or replace function public.my_mentions() returns json language sql stable security definer set search_path = public as $$ select coalesce(json_agg(json_build_object('id', m.id, 'chat_id', m.chat_id, 'from_user', m.from_user, 'from_name', m.from_name, 'body', m.body, 'created_at', m.created_at) order by m.id), '[]'::json) from (select * from chat_mentions where user_id = auth.uid() and not seen and created_at > now() - interval '14 days' order by id desc limit 20) m $$;
create or replace function public.seen_mentions() returns void language sql security definer set search_path = public as $$ update chat_mentions set seen = true where user_id = auth.uid() and not seen $$;
revoke all on function public.note_chat_mentions() from public;
revoke all on function public.my_mentions() from public;
revoke all on function public.seen_mentions() from public;
grant execute on function public.my_mentions() to authenticated;
grant execute on function public.seen_mentions() to authenticated;

-- Mentions as phone notifications, for players with reminders on (and "Chat" left ticked).
-- The moment one is noted, the trigger asks the mention-push Edge Function to send it (it waits a
-- few seconds first, and skips it if the game was open and showed it); the hourly reminders job
-- sends any that didn't go. Each is sent at most once (pushed_at). The function's address is kept
-- in push_config.mention_url: update public.push_config set mention_url = 'https://<project>.supabase.co/functions/v1/mention-push' where id = 1;
alter table public.chat_mentions add column if not exists pushed_at timestamptz;
alter table public.push_subs add column if not exists mentions boolean not null default true;
alter table public.push_config add column if not exists mention_url text;
create extension if not exists pg_net;
create or replace function public.push_chat_mention() returns trigger language plpgsql security definer set search_path = public as $$ declare v_url text; begin select mention_url into v_url from push_config where id = 1; if v_url like 'https://%' then perform net.http_post(url := v_url, body := jsonb_build_object('id', new.id), headers := '{"Content-Type": "application/json"}'::jsonb); end if; return new; exception when others then return new; end $$;
revoke all on function public.push_chat_mention() from public;
drop trigger if exists chat_mentions_push on public.chat_mentions;
create trigger chat_mentions_push after insert on public.chat_mentions for each row execute function public.push_chat_mention();
-- save_push gains p_mentions (replaced rather than overloaded, as before).
drop function if exists public.save_push(text, text, text, text, boolean, boolean, boolean);
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text, p_tz text, p_morning boolean, p_evening boolean, p_rivals boolean default true, p_mentions boolean default true)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in.'; end if;
  if p_endpoint !~ '^https://' then raise exception 'Not a push address.'; end if;
  insert into public.push_subs (endpoint, user_id, p256dh, auth, tz, morning, evening, rivals, mentions)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, coalesce(nullif(left(p_tz, 64), ''), 'America/Chicago'), p_morning, p_evening, coalesce(p_rivals, true), coalesce(p_mentions, true))
  on conflict (endpoint) do update set
    user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
    tz = excluded.tz, morning = excluded.morning, evening = excluded.evening, rivals = excluded.rivals, mentions = excluded.mentions;
  delete from public.push_subs where endpoint in (
    select endpoint from public.push_subs where user_id = auth.uid() order by created_at desc offset 10
  );
end $$;
revoke all on function public.save_push(text, text, text, text, boolean, boolean, boolean, boolean) from public;
grant execute on function public.save_push(text, text, text, text, boolean, boolean, boolean, boolean) to authenticated;

-- How many are in the crypt right now, for a phone widget or any outside display: counts only,
-- from the Census's presence rows (a game checks in about once a minute while it's open).
-- GET <project>/rest/v1/rpc/players_now?apikey=<publishable key> answers {"online", "playing", "at"}.
create or replace function public.players_now() returns json language sql stable security definer set search_path = public as $$ select json_build_object('online', count(*) filter (where updated_at > now() - interval '2 minutes'), 'playing', count(*) filter (where updated_at > now() - interval '2 minutes' and doing not in ('', 'title')), 'at', now()) from public.presence $$;
-- How many of Daily n's runs aren't finished: games in it right now (their presence says
-- "Floor 12 · #68"), or runs put down to finish later (saved_runs), whichever is more. The nightly
-- recap film waits for them (.github/workflows/recap.yml). The maker's own run is left out, as in
-- the film. Only a count, so it says nothing about who.
create or replace function public.daily_still_playing(n int) returns int language sql stable security definer set search_path = public as $$
  select greatest(
    (select count(*) from presence where doing = 'daily' and detail like '% · #' || n and updated_at > now() - interval '3 minutes'),
    (select count(*) from saved_runs s where s.run->>'mode' = 'daily' and s.run->>'dailyNo' = n::text
      and not exists (select 1 from runs r where r.user_id = s.user_id and r.mode = 'daily' and r.daily_no = n)
      and not exists (select 1 from profiles p where p.id = s.user_id and lower(trim(p.name)) = 'jstn'))
  )::int $$;
revoke all on function public.daily_still_playing(int) from public;
grant execute on function public.daily_still_playing(int) to anon, authenticated;
revoke all on function public.players_now() from public;
grant execute on function public.players_now() to anon, authenticated;

-- Feedback the maker has dealt with: the Crypt Census moves it to an Archived tab (and can restore it).
alter table public.feedback add column if not exists archived_at timestamptz;

-- The maker's answers to feedback, written in the Crypt Census. The player who sent the message
-- (their account, or the device it came from if they were a guest) gets the answer on the title
-- screen until they've read it. The table stays closed: these two functions are the only way in,
-- and each only touches the caller's own messages.
alter table public.feedback add column if not exists reply text;
alter table public.feedback add column if not exists replied_at timestamptz;
alter table public.feedback add column if not exists reply_seen_at timestamptz;
create or replace function public.my_feedback_replies(p_device text) returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', f.id, 'message', f.message, 'reply', f.reply, 'at', f.replied_at) order by f.replied_at), '[]'::json)
  from feedback f
  where f.reply is not null and f.reply_seen_at is null
    and ((auth.uid() is not null and f.user_id = auth.uid()) or (f.user_id is null and f.device <> '' and f.device = p_device)) $$;
create or replace function public.seen_feedback_reply(p_id bigint, p_device text, p_at timestamptz) returns void language sql security definer set search_path = public as $$
  update feedback set reply_seen_at = now()
  where id = p_id and replied_at = p_at and reply_seen_at is null
    and ((auth.uid() is not null and user_id = auth.uid()) or (user_id is null and device <> '' and device = p_device)) $$;
revoke all on function public.my_feedback_replies(text), public.seen_feedback_reply(bigint, text, timestamptz) from public;
grant execute on function public.my_feedback_replies(text), public.seen_feedback_reply(bigint, text, timestamptz) to anon, authenticated;

-- The Daily recap film (scripts/recap): one Daily's runs, deepest first, each with the player's
-- name, floor, main hero and dressed outfits, plus the five longest streaks still going that day.
-- Only what the leaderboards already show. The nightly GitHub workflow calls it with the
-- publishable key: POST <project>/rest/v1/rpc/daily_recap {"n": 48}.
create or replace function public.daily_recap(n int) returns json language sql stable security definer set search_path = public as $$
  with o as (
    select p.id, coalesce(p.name, 'Guest') as name, coalesce(p.meta->>'hero', 'knight') as hero,
      coalesce((select jsonb_object_agg(k, v) from jsonb_each(case when jsonb_typeof(p.meta->'outfits') = 'object' then p.meta->'outfits' else '{}'::jsonb end) e(k, v)
        where coalesce(v->>'look', '') <> '' or coalesce(v->>'head', '') <> '' or coalesce(v->>'aura', '') <> ''), '{}') as fits
    from profiles p
  ),
  r as (
    select o.name, r.floor, o.hero, o.fits, split_part(r.log, '|', 2) as played, r.created_at
    from runs r left join o on o.id = r.user_id
    where r.mode = 'daily' and r.daily_no = n
  ),
  d as (select distinct user_id, daily_no from runs where mode = 'daily' and daily_no <= n),
  g as (select user_id, daily_no, daily_no - row_number() over (partition by user_id order by daily_no) as grp from d),
  s as (select user_id, count(*) as days from g group by user_id, grp having max(daily_no) = n),
  -- The streak candle the player sees is counted on their device and saved in their profile, so it
  -- also counts days whose run never reached the leaderboard; but that copy can be stale. Take
  -- whichever is longer. (A profile that has already played today's Daily counts one day less.)
  -- The profile is written by the player's own device, so its count is only believed when their
  -- runs back it up: a run on every day it claims, bar a couple whose run went missing (two, or a
  -- tenth of a long streak). A made-up streak (freakbob's 365 on Daily #55, with two runs ever)
  -- falls back to the one counted from runs.
  m0 as (
    select id as user_id, case when (meta->'streak'->>'last')::int = n then (meta->'streak'->>'count')::int
      when (meta->'streak'->>'last')::int = n + 1 then (meta->'streak'->>'count')::int - 1 end as days
    from profiles where jsonb_typeof(meta->'streak') = 'object' and meta->'streak'->>'last' ~ '^[0-9]{1,6}$' and meta->'streak'->>'count' ~ '^[0-9]{1,6}$'
      and (meta->'streak'->>'last')::int in (n, n + 1)
  ),
  m as (
    select m0.user_id, m0.days from m0
    where m0.days between 1 and n
      and (select count(distinct r.daily_no) from runs r where r.user_id = m0.user_id and r.mode = 'daily' and r.daily_no between n - m0.days + 1 and n) >= m0.days - greatest(2, m0.days / 10)
  ),
  st as (select user_id, max(days) as days from (select * from s union all select * from m) b where days > 0 group by user_id)
  select json_build_object(
    'daily', n,
    'hero', (select played from r order by floor desc, created_at limit 1),
    'runs', coalesce((select json_agg(json_build_array(coalesce(name, 'Guest'), floor, coalesce(hero, 'knight'), coalesce(fits, '{}'::jsonb)) order by floor desc, created_at) from r), '[]'),
    'streaks', coalesce((select json_agg(x order by (x->>1)::int desc) from (
      select json_build_array(o.name, st.days, o.hero, o.fits) as x from st join o on o.id = st.user_id
      order by st.days desc limit 5) t), '[]')
  )
$$;
revoke all on function public.daily_recap(int) from public;
grant execute on function public.daily_recap(int) to anon, authenticated;

-- ---------- undo an accidental new account ----------
-- A player whose name lives on a guest account in one browser who signs in with email somewhere
-- else gets a new, empty account, and their name shows as taken. This lets that empty account go
-- (only one made in the last day with no name, runs, saves or patronage), so the email is free to
-- be added to the guest from the browser they played in.
create or replace function public.forget_new_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Not signed in.'; end if;
  if exists (select 1 from public.profiles where id = me)
     or exists (select 1 from public.runs where user_id = me)
     or exists (select 1 from public.saved_runs where user_id = me)
     or exists (select 1 from public.patrons where user_id = me)
     or (select created_at from auth.users where id = me) < now() - interval '1 day'
  then raise exception 'This account is in use, so it stays.'; end if;
  delete from public.presence where user_id = me;
  delete from auth.users where id = me;
end $$;
revoke all on function public.forget_new_account() from public, anon;
grant execute on function public.forget_new_account() to authenticated;

-- ---------- Endless Heat board ----------
-- Endless runs on Heat (log version 22 and later carry the Heat level after the isle's max HP:
-- #22|hero|relics|vigor|heat|...). Each player's best: highest Heat first, then deepest. Heat runs
-- also count on the plain Endless boards, where they're simply harder.
create or replace view public.leaderboard_heat with (security_invoker = on) as
select b.*,
  rank() over (order by b.heat desc, b.floor desc, b.kills desc, b.turns asc) as rank,
  left(p2.meta->>'title', 40) as title,
  case when jsonb_typeof(p2.meta->'earned') = 'number' then least(greatest((p2.meta->>'earned')::numeric, 0), 1000000000)::bigint else 0 end as earned,
  left(coalesce(p2.meta->'outfits'->b.hero->>'look', p2.meta->>'look'), 24) as outfit_look,
  left(p2.meta->'outfits'->b.hero->>'head', 24) as outfit_head,
  left(p2.meta->'outfits'->b.hero->>'aura', 24) as outfit_aura
from (
  select distinct on (h.user_id) h.user_id, p.name, h.heat, h.floor, h.kills, h.turns, h.relics, h.killed_by, h.created_at, h.hero, h.seconds
  from (
    select r.*,
      least(5, (substring(r.log from '^#[0-9]+\|[a-z]+\|[a-z,]*\|[0-9]+\|([0-9]+)\|'))::int) as heat,
      substring(r.log from '^#[0-9]+\|([a-z]+)\|') as hero
    from public.runs r
    where r.mode = 'endless' and r.log ~ '^#(2[2-9]|[3-9][0-9]|[1-9][0-9]{2,})\|'
  ) h
  join public.profiles p on p.id = h.user_id
  where h.heat > 0
  order by h.user_id, h.heat desc, h.floor desc, h.kills desc, h.turns asc
) b
join public.profiles p2 on p2.id = b.user_id;
grant select on public.leaderboard_heat to anon, authenticated;

-- ---------- Heat board by week ----------
-- Each player's best Heat run in the week starting Monday p_week (Central), highest Heat
-- first, then deepest. The Heat tab shows this week's; the top 3 of a finished week win prizes.
create or replace function public.heat_board(p_week date)
returns table (user_id uuid, name text, heat int, floor int, kills int, turns int, relics text, killed_by text, created_at timestamptz, hero text, seconds int, rank bigint, title text, earned bigint, outfit_look text, outfit_head text, outfit_aura text)
language sql
stable
security invoker
set search_path = public
as $$
  with best as (
    select distinct on (h.user_id) h.*
    from (
      select r.user_id, r.floor, r.kills, r.turns, r.relics, r.killed_by, r.created_at, r.seconds,
        least(5, (substring(r.log from '^#[0-9]+\|[a-z]+\|[a-z,]*\|[0-9]+\|([0-9]+)\|'))::int) as heat,
        substring(r.log from '^#[0-9]+\|([a-z]+)\|') as hero
      from public.runs r
      where r.mode = 'endless'
        and r.log ~ '^#(2[2-9]|[3-9][0-9]|[1-9][0-9]{2,})\|'
        and r.created_at >= (p_week::timestamp at time zone 'America/Chicago')
        and r.created_at < ((p_week + 7)::timestamp at time zone 'America/Chicago')
    ) h
    where h.heat > 0
    order by h.user_id, h.heat desc, h.floor desc, h.kills desc, h.turns asc
  )
  select b.user_id, p.name, b.heat, b.floor, b.kills, b.turns, b.relics, b.killed_by, b.created_at, b.hero, b.seconds,
    rank() over (order by b.heat desc, b.floor desc, b.kills desc, b.turns asc),
    left(p.meta->>'title', 40),
    case when jsonb_typeof(p.meta->'earned') = 'number' then least(greatest((p.meta->>'earned')::numeric, 0), 1000000000)::bigint else 0 end,
    left(coalesce(p.meta->'outfits'->b.hero->>'look', p.meta->>'look'), 24),
    left(p.meta->'outfits'->b.hero->>'head', 24),
    left(p.meta->'outfits'->b.hero->>'aura', 24)
  from best b
  join public.profiles p on p.id = b.user_id
$$;
grant execute on function public.heat_board(date) to anon, authenticated;

-- The recap film's YouTube Short for each Daily. The Crypt Census saves a pasted link here;
-- the game's "Daily results" plays it in place of the site's copy. Anyone may read it.
create table if not exists public.recap_shorts (
  daily_no int primary key,
  video_id text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  added_at timestamptz not null default now()
);
alter table public.recap_shorts enable row level security;
drop policy if exists "recap shorts are public" on public.recap_shorts;
create policy "recap shorts are public" on public.recap_shorts for select to anon, authenticated using (true);

-- Taps toward the merch shop, once per device and day, with no personal data: the game's merch
-- pop-up opened ('open') or its button tapped ('go'), from the title chip, the More tile or the
-- footer; and clicks on the tracked post link onemorecrypt.com/merch?ref=… ('go', from the post's
-- site). The Crypt Census reads it. Orders themselves are in the shop's own dashboard.
create table if not exists public.merch_taps (
  device text not null check (length(device) between 8 and 64),
  day date not null default ((now() at time zone 'America/Chicago')::date),
  source text not null,
  opened boolean not null default false,
  went boolean not null default false,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (device, day, source)
);
alter table public.merch_taps enable row level security;

create or replace function public.note_merch(p_device text, p_event text, p_from text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.merch_taps (device, source, opened, went)
  select p_device, p_from, p_event = 'open', p_event = 'go'
  where p_event in ('open', 'go')
    and p_from in ('chip', 'tile', 'footer', 'tiktok', 'discord', 'x', 'youtube', 'instagram', 'reddit', 'kofi', 'bio', 'other')
    and length(coalesce(p_device, '')) between 8 and 64
  on conflict (device, day, source) do update set
    last_seen = now(),
    opened = public.merch_taps.opened or excluded.opened,
    went = public.merch_taps.went or excluded.went;
$$;
revoke all on function public.note_merch(text, text, text) from public;
grant execute on function public.note_merch(text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';

-- Dailies the keeper has reset for a player, after removing a run (a forged one, say): the game
-- forgets that Daily on the player's devices at their next sign-in sync, so they can play it again.
-- Rows are added by hand in SQL; a reset changes nothing once a new run for that Daily is posted.
create table if not exists public.daily_resets (user_id uuid not null references auth.users (id) on delete cascade, daily_no int not null, created_at timestamptz not null default now(), primary key (user_id, daily_no));
alter table public.daily_resets enable row level security;
drop policy if exists "own daily resets" on public.daily_resets;
create policy "own daily resets" on public.daily_resets for select to authenticated using (user_id = auth.uid());
grant select on public.daily_resets to authenticated;

-- The server's check on saved progress. Progress lives on the player's device and is merged into the
-- account, so a browser edit can put anything there. sane_meta() takes a player's progress and
-- returns it with every part the server can check held to what their recorded play supports:
--
--   Souls earned   at most 150 a recorded floor + 3,000 a day since sign-up + 15,000
--                  (honest players earn 36 to 87 a floor); Souls held at most Souls earned.
--   Deepest floor  at most 10 past the deepest recorded run (floor 30 at least: the story goes to 20),
--                  or as deep as a hero's Souls vouch for (25 a floor; honest runs earn 36 to 87),
--                  while the heroes' Souls add up to no more than Souls earned. Runs played before
--                  signing in aren't recorded, so that's how they count.
--   Streak, Dailies  at most 3 more than the Dailies recorded on the account.
--   Podiums        only places the Daily board shows (or better).
--   Vault, Patron  only the keeper has the vault; Patron only for real patrons.
--   Bought         emptied when it costs more Souls than were earned.
--   Worn           outfits, look, title and name style that the checked progress doesn't unlock
--                  are taken off. Unlocks only the device can know are left alone.
--
-- profiles_sane_meta runs it on every save, so boards, Halls and the recap only ever see checked
-- progress. public.cosmetic_rules is filled by supabase/cosmetic-rules.sql (scripts/cosmetic-rules.ts).
create table if not exists public.cosmetic_rules (id text not null, slot text not null, kind text not null, n int not null default 0, primary key (slot, id));
alter table public.cosmetic_rules enable row level security;

-- (lvl, the player level, joined the arguments with player levels: the old 10-argument form goes.)
drop function if exists public.cosmetic_ok(text, text, jsonb, int, int, int, boolean, int, int[], int);
create or replace function public.cosmetic_ok(s text, i text, bought jsonb, deep int, best int, rnk int, patron boolean, wins int, places int[], dailies int, lvl int)
returns boolean language sql stable set search_path = public as $$
  select coalesce((select case r.kind
      when 'cost' then bought ? i
      when 'floor' then deep >= r.n
      when 'streak' then best >= r.n
      when 'rank' then rnk >= r.n
      when 'patron' then patron
      when 'wins' then wins >= r.n
      when 'podium' then r.n = any(places)
      when 'dailies' then dailies >= r.n
      when 'level' then lvl >= r.n
      else true end
    from public.cosmetic_rules r where r.slot = s and r.id = i), true)
$$;

create or replace function public.sane_meta(uid uuid, m jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  ranks constant numeric[] := array[0, 200, 600, 1500, 4000, 10000, 25000, 50000, 100000];
  rank_names constant text[] := array['Grave Digger', 'Bone Collector', 'Crypt Keeper', 'Death Knight', 'Lich Lord', 'Lord of the Abyss', 'Soulreaver', 'Crypt Sovereign', 'The Eternal'];
  levels constant numeric[] := array[0, 8, 17, 27, 38, 51, 65, 80, 96, 115, 135, 158, 183, 210, 241, 274, 311, 352, 397, 447, 501, 562, 629, 702, 784, 874, 973, 1082, 1203, 1336, 1483, 1645, 1824, 2022, 2240, 2481, 2747, 3040, 3364, 3722, 4117, 4552, 5033, 5564, 6151, 6798, 7512, 8301, 9172, 10133, 11194, 12366, 13659, 15087, 16663, 18404, 20325, 22446, 24788, 27374, 30228, 33380, 36859, 40701, 44942, 49625, 54795, 60503, 66805, 73762, 81444, 89925, 99289, 109627, 121042, 133644, 147558, 162920, 179880, 198606, 219281, 242108, 267311, 295137, 325859, 359779, 397229, 438577, 484229, 534633, 590283, 651725, 719562, 794461, 877155, 968457, 1069262, 1180560, 1303443];
  joined date; floors numeric; top int; days int; cap numeric; deep_cap int;
  earned numeric; souls numeric; deep int; best int; total int; rnk int; lvl int; is_patron boolean;
  pods jsonb := '{}'; places int[] := '{}'; wins int := 0; spent numeric;
  k text; v jsonb; place int; h text; o jsonb; t text; n int;
  bought jsonb; vouch boolean;
begin
  -- The keeper's own account holds every unlock on purpose.
  if uid = 'ad5d6ad6-bd7b-4952-a0cb-9917d15909fd' or jsonb_typeof(m) is distinct from 'object' then return m; end if;

  select created_at::date into joined from public.profiles where id = uid;
  select coalesce(sum(floor), 0), coalesce(max(floor), 0) into floors, top from public.runs where user_id = uid;
  select greatest(top, coalesce(max(floor), 0)) into top from public.challenge_runs where user_id = uid;
  select count(distinct daily_no) into days from public.runs where user_id = uid and mode = 'daily';

  -- Souls
  cap := 150 * floors + 3000 * (current_date - coalesce(joined, current_date) + 1) + 15000;
  earned := least(greatest(case when jsonb_typeof(m->'earned') = 'number' then (m->>'earned')::numeric else 0 end, 0), cap);
  souls := least(greatest(case when jsonb_typeof(m->'souls') = 'number' then (m->>'souls')::numeric else 0 end, 0), earned);
  m := m || jsonb_build_object('earned', earned, 'souls', souls);
  rnk := (select count(*) from unnest(ranks) r where r <= earned) - 1;
  -- Player level, 1 to 99: the lifetime Souls each level takes (LEVEL_TABLE in src/progression.ts).
  lvl := (select count(*) from unnest(levels) x where x <= earned);

  -- Depth
  top := greatest(top + 10, 30);
  vouch := false;
  if jsonb_typeof(m->'heroStats') = 'object' then
    select coalesce(sum((hs.value->>'souls')::numeric), 0) <= earned into vouch from jsonb_each(m->'heroStats') hs
      where jsonb_typeof(hs.value->'souls') = 'number';
  end if;
  deep_cap := top;
  if jsonb_typeof(m->'heroStats') = 'object' then
    for k, v in select * from jsonb_each(m->'heroStats') loop
      if jsonb_typeof(v->'floor') = 'number' then
        n := greatest(top, case when vouch and jsonb_typeof(v->'souls') = 'number' then floor((v->>'souls')::numeric / 25) else 0 end)::int;
        if (v->>'floor')::numeric > n then m := jsonb_set(m, array['heroStats', k, 'floor'], to_jsonb(n)); end if;
        deep_cap := greatest(deep_cap, least((m->'heroStats'->k->>'floor')::numeric, n)::int);
      end if;
    end loop;
  end if;
  deep := least(case when jsonb_typeof(m->'deepest') = 'number' then (m->>'deepest')::numeric else 0 end, deep_cap)::int;
  m := jsonb_set(m, '{deepest}', to_jsonb(deep));
  if jsonb_typeof(m->'best') = 'object' then
    for k in select jsonb_object_keys(m->'best') loop
      if jsonb_typeof(m->'best'->k->'floor') = 'number' and (m->'best'->k->>'floor')::numeric > deep_cap then
        m := jsonb_set(m, array['best', k, 'floor'], to_jsonb(deep_cap));
      end if;
    end loop;
  end if;

  -- Streak and Dailies
  best := 0;
  if jsonb_typeof(m->'streak') = 'object' then
    best := least(case when jsonb_typeof(m->'streak'->'best') = 'number' then (m->'streak'->>'best')::numeric else 0 end, days + 3)::int;
    n := least(case when jsonb_typeof(m->'streak'->'count') = 'number' then (m->'streak'->>'count')::numeric else 0 end, best)::int;
    m := jsonb_set(jsonb_set(m, '{streak,best}', to_jsonb(best)), '{streak,count}', to_jsonb(n));
  end if;
  total := least(case when jsonb_typeof(m->'dailyTotal') = 'number' then (m->>'dailyTotal')::numeric else 0 end, days + 3)::int;
  m := jsonb_set(m, '{dailyTotal}', to_jsonb(total));

  -- Podiums: a claimed place stands when the Daily board ranks the player there or better.
  if jsonb_typeof(m->'podiums') = 'object' then
    for k, v in select * from jsonb_each(m->'podiums') loop
      if k ~ '^[0-9]{1,6}$' and jsonb_typeof(v) = 'number' and (v::text)::numeric in (1, 2, 3) then
        place := (v::text)::int;
        if exists (select 1 from public.runs r where r.user_id = uid and r.mode = 'daily' and r.daily_no = k::int
            and 1 + (select count(*) from public.runs b where b.mode = 'daily' and b.daily_no = r.daily_no
              and (b.floor, b.kills, -b.turns) > (r.floor, r.kills, -r.turns)) <= place) then
          pods := pods || jsonb_build_object(k, place);
          places := places || place;
          if place = 1 then wins := wins + 1; end if;
        end if;
      end if;
    end loop;
  end if;
  m := jsonb_set(m, '{podiums}', pods);

  -- Vault and Patron
  is_patron := exists (select 1 from public.patrons where user_id = uid);
  m := m || jsonb_build_object('vault', false, 'patron', is_patron);

  -- Bought: what was bought has to fit in what was earned.
  bought := case when jsonb_typeof(m->'bought') = 'array' then m->'bought' else '[]' end;
  select coalesce(sum(c), 0) into spent from (select max(r.n) c from public.cosmetic_rules r
    where r.kind = 'cost' and r.id in (select jsonb_array_elements_text(bought)) group by r.id) x;
  if spent > earned then bought := '[]'; end if;
  m := jsonb_set(m, '{bought}', bought);

  -- Worn
  if jsonb_typeof(m->'outfits') = 'object' then
    for h, o in select * from jsonb_each(m->'outfits') loop
      if jsonb_typeof(o) = 'object' then
        if not cosmetic_ok('look', coalesce(o->>'look', ''), bought, deep, best, rnk, is_patron, wins, places, total, lvl) then m := jsonb_set(m, array['outfits', h, 'look'], '""'); end if;
        if not cosmetic_ok('head', coalesce(o->>'head', ''), bought, deep, best, rnk, is_patron, wins, places, total, lvl) then m := jsonb_set(m, array['outfits', h, 'head'], '""'); end if;
        if not cosmetic_ok('aura', coalesce(o->>'aura', ''), bought, deep, best, rnk, is_patron, wins, places, total, lvl) then m := jsonb_set(m, array['outfits', h, 'aura'], '""'); end if;
      end if;
    end loop;
  end if;
  if not cosmetic_ok('look', coalesce(m->>'look', ''), bought, deep, best, rnk, is_patron, wins, places, total, lvl) then m := jsonb_set(m, '{look}', '""'); end if;
  if jsonb_typeof(m->'nameStyle') = 'object' then
    if not cosmetic_ok('ink', coalesce(m->'nameStyle'->>'ink', ''), bought, deep, best, rnk, is_patron, wins, places, total, lvl) then m := jsonb_set(m, '{nameStyle,ink}', '""'); end if;
    if not cosmetic_ok('fx', coalesce(m->'nameStyle'->>'fx', ''), bought, deep, best, rnk, is_patron, wins, places, total, lvl) then m := jsonb_set(m, '{nameStyle,fx}', '""'); end if;
  end if;
  t := coalesce(m->>'title', '');
  if (t ~ '^podium:[1-3]$' and not (split_part(t, ':', 2)::int = any(places)))
    or (t = 'patron:1' and not is_patron)
    or (t like 'rank:%' and coalesce(array_position(rank_names, substr(t, 6)) - 1, 99) > rnk)
    or (t ~ '^level:[0-9]{1,4}$' and substr(t, 7)::int > lvl) then
    m := jsonb_set(m, '{title}', '""');
  end if;
  return m;
end $$;
revoke all on function public.sane_meta(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.cosmetic_ok(text, text, jsonb, int, int, int, boolean, int, int[], int, int) from public, anon, authenticated;

create or replace function public.profiles_sane_meta() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.meta := public.sane_meta(new.id, new.meta);
  return new;
end $$;
drop trigger if exists profiles_sane_meta on public.profiles;
create trigger profiles_sane_meta before insert or update of meta on public.profiles for each row execute function public.profiles_sane_meta();

-- A keeper's reset of a cheated account, applied at the player's next sign-in on each device, once
-- per device per reset. With `fix` (an object of progress fields): just those fields are set on the
-- device's progress, and the rest is kept; put the same fields on the account too
-- (meta = meta || fix). Without it: set the account's progress in SQL, and each device takes that
-- copy as it is instead of merging its own back in. Re-arm with at = now().
create table if not exists public.meta_resets (user_id uuid primary key references auth.users (id) on delete cascade, at timestamptz not null default now());
alter table public.meta_resets add column if not exists fix jsonb;
alter table public.meta_resets enable row level security;
drop policy if exists "own meta reset" on public.meta_resets;
create policy "own meta reset" on public.meta_resets for select to authenticated using (user_id = auth.uid());
grant select on public.meta_resets to authenticated;

-- The desk clock (Ulanzi TC001 with AWTRIX 3): every minute, the crypt-clock edge function
-- counts who's online and today's Daily runs and sends them to the clock (see its source). Run
-- once, with <CLOCK_PREFIX> replaced by the value of the function's CLOCK_PREFIX secret.
-- create extension if not exists pg_cron;
-- select cron.schedule('crypt-clock', '* * * * *', $$ select net.http_post(url := 'https://uxhxvfcdpmolznjwydcy.supabase.co/functions/v1/crypt-clock', headers := '{"Content-Type": "application/json", "x-clock-key": "<CLOCK_PREFIX>"}'::jsonb, body := '{}'::jsonb) $$);

-- ---------- replays (Dec 12 2026) ----------
-- Watching a leaderboard run from its seed and input log. The Daily and Horde still open are
-- refused, so nobody can copy today's route; the table itself hides other players' runs of the
-- open Daily too. The Daily board still lists them through daily_board_rows(), which hands over
-- every column the board shows and never the log (the view itself keeps the caller's rights).
create or replace function public.replay_run(p_mode text, p_user uuid default null, p_name text default null, p_daily int default null, p_floor int default null, p_kills int default null, p_turns int default null, p_score int default null)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_seed bigint; v_log text;
begin
  if p_mode in ('daily', 'horde') and (p_daily is null or p_daily >= current_daily_no()) then return null; end if;
  if p_mode = 'daily' then
    select r.seed, r.log into v_seed, v_log from runs r where r.mode = 'daily' and r.user_id = p_user and r.daily_no = p_daily order by r.created_at desc limit 1;
  elsif p_mode = 'endless' then
    select r.seed, r.log into v_seed, v_log from runs r where r.mode = 'endless' and r.user_id = p_user and r.floor = p_floor and r.kills = p_kills and r.turns = p_turns order by r.created_at desc limit 1;
  elsif p_mode = 'horde' then
    select h.log into v_log from horde_runs h join profiles p on p.id = h.user_id where p.name = p_name and h.daily_no = p_daily and h.score = p_score order by h.created_at limit 1;
  else
    return null;
  end if;
  if v_log is null then return null; end if;
  return json_build_object('seed', v_seed, 'log', v_log);
end $$;
grant execute on function public.replay_run(text, uuid, text, int, int, int, int, int) to anon, authenticated;

drop policy if exists "runs are public" on public.runs;
create policy "runs are public" on public.runs for select using (mode <> 'daily' or daily_no < public.current_daily_no() or user_id = auth.uid());
create or replace function public.daily_board_rows()
returns table (daily_no int, user_id uuid, floor int, kills int, turns int, relics text, killed_by text, seconds int, hero text)
language sql stable security definer set search_path = public as $$
  select r.daily_no, r.user_id, r.floor, r.kills, r.turns, r.relics, r.killed_by, r.seconds, substring(r.log from '^#[0-9]+\|([a-z]+)\|')
  from public.runs r where r.mode = 'daily'
$$;
revoke all on function public.daily_board_rows() from public;
grant execute on function public.daily_board_rows() to anon, authenticated;
create or replace view public.leaderboard_daily with (security_invoker = on) as select r.daily_no, r.user_id, p.name, r.floor, r.kills, r.turns, r.relics, r.killed_by, rank() over (partition by r.daily_no order by r.floor desc, r.kills desc, r.turns asc) as rank, left(p.meta->>'title', 40) as title, case when jsonb_typeof(p.meta->'earned') = 'number' then least(greatest((p.meta->>'earned')::numeric, 0), 1000000000)::bigint else 0 end as earned, r.hero, left(coalesce(p.meta->'outfits'->r.hero->>'look', p.meta->>'look'), 24) as outfit_look, left(p.meta->'outfits'->r.hero->>'head', 24) as outfit_head, r.seconds, left(p.meta->'outfits'->r.hero->>'aura', 24) as outfit_aura from public.daily_board_rows() r join public.profiles p on p.id = r.user_id;
grant select on public.leaderboard_daily to anon, authenticated;

-- Race alerts (Dec 12, 2026). A named player alone in the open Crypt Race can buzz the phones of
-- players who turned race alerts on (off unless they tick it). call_race() decides: one call every
-- 15 minutes for everyone, one every 30 for each player, and only once the function is set up.
-- The race-push Edge Function sends it: not to anyone with the game open (they get the in-game
-- pop-up), 9 AM to 10 PM their time, at most one race alert every 2 hours each. Its address is kept
-- in push_config.race_url: update public.push_config set race_url = 'https://<project>.supabase.co/functions/v1/race-push' where id = 1;
alter table public.push_subs add column if not exists races boolean not null default false;
alter table public.push_subs add column if not exists race_at timestamptz;
alter table public.push_config add column if not exists race_url text;
create table if not exists public.race_calls (id bigserial primary key, user_id uuid not null references public.profiles(id) on delete cascade, name text not null, created_at timestamptz not null default now(), pushed_at timestamptz);
create index if not exists race_calls_at on public.race_calls (created_at);
alter table public.race_calls enable row level security;
revoke all on public.race_calls from anon, authenticated;
create or replace function public.call_race() returns boolean language plpgsql security definer set search_path = public as $$
declare v_name text; v_url text; v_id bigint;
begin
  if auth.uid() is null then return false; end if;
  select name into v_name from profiles where id = auth.uid();
  if coalesce(v_name, '') = '' or v_name ~ '^Guest[0-9]{5}$' then return false; end if;
  select race_url into v_url from push_config where id = 1;
  if coalesce(v_url, '') not like 'https://%' then return false; end if;
  -- one caller at a time, so two players alone at once can't both get through
  perform pg_advisory_xact_lock(hashtext('call_race'));
  if exists (select 1 from race_calls where created_at > now() - interval '15 minutes') then return false; end if;
  if exists (select 1 from race_calls where user_id = auth.uid() and created_at > now() - interval '30 minutes') then return false; end if;
  insert into race_calls (user_id, name) values (auth.uid(), v_name) returning id into v_id;
  perform net.http_post(url := v_url, body := jsonb_build_object('id', v_id), headers := '{"Content-Type": "application/json"}'::jsonb);
  return true;
end $$;
revoke all on function public.call_race() from public;
grant execute on function public.call_race() to authenticated;
-- save_push gains p_races (replaced rather than overloaded, as before; off unless sent).
drop function if exists public.save_push(text, text, text, text, boolean, boolean, boolean, boolean);
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text, p_tz text, p_morning boolean, p_evening boolean, p_rivals boolean default true, p_mentions boolean default true, p_races boolean default false)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in.'; end if;
  if p_endpoint !~ '^https://' then raise exception 'Not a push address.'; end if;
  insert into public.push_subs (endpoint, user_id, p256dh, auth, tz, morning, evening, rivals, mentions, races)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, coalesce(nullif(left(p_tz, 64), ''), 'America/Chicago'), p_morning, p_evening, coalesce(p_rivals, true), coalesce(p_mentions, true), coalesce(p_races, false))
  on conflict (endpoint) do update set
    user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
    tz = excluded.tz, morning = excluded.morning, evening = excluded.evening, rivals = excluded.rivals, mentions = excluded.mentions, races = excluded.races;
  delete from public.push_subs where endpoint in (
    select endpoint from public.push_subs where user_id = auth.uid() order by created_at desc offset 10
  );
end $$;
revoke all on function public.save_push(text, text, text, text, boolean, boolean, boolean, boolean, boolean) from public;
grant execute on function public.save_push(text, text, text, text, boolean, boolean, boolean, boolean, boolean) to authenticated;

-- ---------- Giveaways (the black beanie, December 14 to 24, 2026) ----------
-- One entry for entering, one for each Daily finished while it's open (one a day), one for each
-- new player brought with your invite link while it's open (they count once they finish a run).
-- Named accounts only (no Guest12345 names). The winner is drawn by hand with the draw SQL in
-- docs/giveaway.md; their claim link is only ever sent back to them.
create table if not exists public.giveaways (
  id text primary key,
  opens timestamptz not null,
  closes timestamptz not null,
  first_daily int not null,
  last_daily int not null
);
create table if not exists public.giveaway_entries (
  giveaway text not null references public.giveaways (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  entered_at timestamptz not null default now(),
  primary key (giveaway, user_id)
);
create table if not exists public.giveaway_winners (
  giveaway text not null references public.giveaways (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  claim_url text,
  drawn_at timestamptz not null default now(),
  forfeited boolean not null default false,
  primary key (giveaway, user_id)
);
alter table public.giveaways enable row level security;
alter table public.giveaway_entries enable row level security;
alter table public.giveaway_winners enable row level security;
insert into public.giveaways (id, opens, closes, first_daily, last_daily)
values ('beanie-2026', '2026-12-14 00:00 America/Chicago', '2026-12-25 00:00 America/Chicago', 62, 72)
on conflict (id) do nothing;

-- Everything the game shows about a giveaway, for whoever asks (signed in or not).
create or replace function public.giveaway_state(p_giveaway text) returns json
language sql stable security definer set search_path = public as $$
  with g as (select * from giveaways where id = p_giveaway),
  me as (select auth.uid() as uid),
  d as (
    select count(distinct r.daily_no)::int as n from runs r, g, me
    where r.user_id = me.uid and r.mode = 'daily' and r.daily_no between g.first_daily and g.last_daily
  ),
  f as (
    select count(*)::int as n from invites i, g, me
    where i.inviter = me.uid and i.created_at >= g.opens and i.created_at < g.closes
  ),
  e as (select exists (select 1 from giveaway_entries x, me where x.giveaway = p_giveaway and x.user_id = me.uid) as yes),
  w as (
    select w.user_id, w.claim_url, p.name from giveaway_winners w left join profiles p on p.id = w.user_id
    where w.giveaway = p_giveaway and not w.forfeited order by w.drawn_at desc limit 1
  )
  select case when not exists (select 1 from g) then null else json_build_object(
    'entered', (select yes from e),
    'dailies', (select n from d),
    'friends', (select n from f),
    'entries', case when (select yes from e) then 1 + (select n from d) + (select n from f) else 0 end,
    'winner', (select name from w),
    'won', coalesce((select w.user_id = me.uid from w, me), false),
    'claim', (select w.claim_url from w, me where w.user_id = me.uid)
  ) end
$$;
revoke all on function public.giveaway_state(text) from public;
grant execute on function public.giveaway_state(text) to anon, authenticated;

-- Enter: signed in under a chosen name, with the age, permission and country box ticked.
create or replace function public.enter_giveaway(p_giveaway text, p_ok boolean) returns json
language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select name into v_name from profiles where id = auth.uid();
  if v_name is null or v_name ~ '^Guest[0-9]{5}$' then raise exception 'Pick a name first.'; end if;
  if p_ok is not true then raise exception 'Tick the box first.'; end if;
  if not exists (select 1 from giveaways where id = p_giveaway and now() >= opens and now() < closes) then
    raise exception 'The giveaway is closed.';
  end if;
  insert into giveaway_entries (giveaway, user_id) values (p_giveaway, auth.uid()) on conflict do nothing;
  return giveaway_state(p_giveaway);
end $$;
revoke all on function public.enter_giveaway(text, boolean) from public;
grant execute on function public.enter_giveaway(text, boolean) to authenticated;

-- Chat watchers: players who get a push for every chat message, not only their @mentions (the
-- keeper, so nothing said in the crypt chat goes unseen). Each message from someone else adds a
-- chat_mentions row marked `watch` for each watcher, unless it already mentions them; the
-- mention-push Edge Function sends those as "Rowley in Crypt chat", one buzz a message. Watched
-- rows stay out of the in-game mention pop-up. Add yourself with:
--   insert into public.chat_watchers (user_id) select id from public.profiles where name = '<your name>';
create table if not exists public.chat_watchers (user_id uuid primary key references auth.users (id) on delete cascade, created_at timestamptz not null default now());
alter table public.chat_watchers enable row level security;
alter table public.chat_mentions add column if not exists watch boolean not null default false;
-- (runs after chat_mentions_note, triggers firing in name order, so a mention is already noted)
create or replace function public.note_chat_watchers() returns trigger language plpgsql security definer set search_path = public as $$ begin insert into chat_mentions (user_id, chat_id, from_user, from_name, body, watch) select w.user_id, new.id, new.user_id, new.name, new.body, true from chat_watchers w where w.user_id <> new.user_id and not exists (select 1 from chat_mentions m where m.chat_id = new.id and m.user_id = w.user_id); return new; exception when others then return new; end $$;
revoke all on function public.note_chat_watchers() from public;
drop trigger if exists chat_watchers_note on public.chat;
create trigger chat_watchers_note after insert on public.chat for each row execute function public.note_chat_watchers();
create or replace function public.my_mentions() returns json language sql stable security definer set search_path = public as $$ select coalesce(json_agg(json_build_object('id', m.id, 'chat_id', m.chat_id, 'from_user', m.from_user, 'from_name', m.from_name, 'body', m.body, 'created_at', m.created_at) order by m.id), '[]'::json) from (select * from chat_mentions where user_id = auth.uid() and not seen and not watch and created_at > now() - interval '14 days' order by id desc limit 20) m $$;

-- ---------- the Google Play app, counted apart from the home-screen web app ----------
-- The game marks visits from inside the Android app (its own user agent) with p_android, and
-- no longer counts them as the home-screen app. Older copies of the game still call the
-- three-argument form by name, which this one answers.
alter table public.activity add column if not exists android boolean not null default false;

drop function if exists public.ping(text, boolean, boolean);
create or replace function public.ping(p_device text, p_played boolean default false, p_app boolean default false, p_android boolean default false)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.activity (device, played, app, android)
  values (p_device, coalesce(p_played, false), coalesce(p_app, false), coalesce(p_android, false))
  on conflict (device, day) do update
    set last_seen = now(),
        played = public.activity.played or excluded.played,
        app = public.activity.app or excluded.app,
        android = public.activity.android or excluded.android;
$$;
revoke all on function public.ping(text, boolean, boolean, boolean) from public;
grant execute on function public.ping(text, boolean, boolean, boolean) to anon, authenticated;

create or replace function public.crypt_stats()
returns json
language sql
stable
security definer
set search_path = public
as $$
  with today as (select (now() at time zone 'America/Chicago')::date as d)
  select json_build_object(
    'online_now', (select count(*) from activity where last_seen > now() - interval '2 minutes'),
    'visitors_today', (select count(*) from activity, today where day = today.d),
    'players_today', (select count(*) from activity, today where day = today.d and played),
    'players_all', (select count(distinct device) from activity where played),
    'visitors_all', (select count(distinct device) from activity),
    'runs_today', (select count(*) from runs, today where created_at >= (today.d::timestamp at time zone 'America/Chicago')),
    'runs_all', (select count(*) from runs),
    'accounts', (select count(*) from profiles),
    'tracking_since', (select min(first_seen) from activity),
    'app', json_build_object(
      'installs', (select count(*) from installs),
      'installs_today', (select count(*) from installs, today where at >= (today.d::timestamp at time zone 'America/Chicago')),
      'devices', (select count(distinct device) from activity where app and not android),
      'today', (select count(*) from activity, today where day = today.d and app and not android),
      'android_devices', (select count(distinct device) from activity where android),
      'android_today', (select count(*) from activity, today where day = today.d and android),
      'android_online', (select count(*) from activity where android and last_seen > now() - interval '2 minutes'),
      'android_since', (select min(first_seen) from activity where android),
      'reminders', (select count(*) from push_subs),
      'reminder_players', (select count(distinct user_id) from push_subs),
      'since', (select min(at) from installs)
    ),
    'daily', coalesce((
      select json_agg(json_build_object('day', day, 'players', players, 'visitors', visitors) order by day)
      from (
        select day, count(*) filter (where played) as players, count(*) as visitors
        from activity, today
        where day > today.d - 14
        group by day
      ) s
    ), '[]'::json),
    'as_of', now()
  );
$$;
revoke all on function public.crypt_stats() from public, anon, authenticated;

notify pgrst, 'reload schema';

-- ---------- the December 22 review ----------
-- These replace the earlier versions above of the same functions and board. Safe to run again.

-- 1. The join date and a run's date are the server's to set, never the player's.
create or replace function public.keep_profile_date() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then new.created_at := now(); else new.created_at := old.created_at; end if;
  return new;
end $$;
drop trigger if exists aa_keep_profile_date on public.profiles;
create trigger aa_keep_profile_date before insert or update on public.profiles for each row execute function public.keep_profile_date();

create or replace function public.stamp_run_date() returns trigger language plpgsql set search_path = public as $$
begin
  new.created_at := now();
  return new;
end $$;
drop trigger if exists aa_stamp_run_date on public.runs;
create trigger aa_stamp_run_date before insert on public.runs for each row execute function public.stamp_run_date();

-- 2. The Daily board reads only the day it shows, not every Daily ever played. Recordings of
-- today's runs stay hidden: this view never hands out the log.
create or replace view public.daily_board_view with (security_invoker = off, security_barrier = on) as
  select r.daily_no, r.user_id, r.floor, r.kills, r.turns, r.relics, r.killed_by, r.seconds,
         substring(r.log from '^#[0-9]+\|([a-z]+)\|') as hero
  from public.runs r where r.mode = 'daily';
revoke all on public.daily_board_view from anon, authenticated;
grant select on public.daily_board_view to anon, authenticated;
create or replace view public.leaderboard_daily with (security_invoker = on) as select r.daily_no, r.user_id, p.name, r.floor, r.kills, r.turns, r.relics, r.killed_by, rank() over (partition by r.daily_no order by r.floor desc, r.kills desc, r.turns asc) as rank, left(p.meta->>'title', 40) as title, case when jsonb_typeof(p.meta->'earned') = 'number' then least(greatest((p.meta->>'earned')::numeric, 0), 1000000000)::bigint else 0 end as earned, r.hero, left(coalesce(p.meta->'outfits'->r.hero->>'look', p.meta->>'look'), 24) as outfit_look, left(p.meta->'outfits'->r.hero->>'head', 24) as outfit_head, r.seconds, left(p.meta->'outfits'->r.hero->>'aura', 24) as outfit_aura from public.daily_board_view r join public.profiles p on p.id = r.user_id;

-- 3. The World Boss and the Pyre use the name on your account. Someone not signed in goes by the
-- name they send, unless it belongs to a player.
create or replace function public.shown_name(p_name text) returns text language sql stable security definer set search_path = public as $$
  select case when auth.uid() is not null then coalesce((select name from profiles where id = auth.uid()), 'A wanderer')
    when exists (select 1 from profiles where lower(name) = lower(trim(p_name))) then 'A wanderer'
    else left(coalesce(nullif(trim(p_name), ''), 'A wanderer'), 24) end
$$;
revoke all on function public.shown_name(text) from public, anon, authenticated;

create or replace function public.raid_hit(p_event text, p_player text, p_name text, p_hero text, p_damage integer) returns json language plpgsql security definer set search_path = public as $$
declare v_now timestamp := now() at time zone 'America/Chicago'; v_daily boolean := length(p_event) = 10; v_hp int; v_dmg int; v_players int; who text := coalesce(auth.uid()::text, p_player);
begin
  if v_daily then
    if p_event <> to_char(v_now, 'YYYY-MM-DD') and p_event <> to_char(v_now - interval '15 minutes', 'YYYY-MM-DD') then raise exception 'That boss has gone. A new one has risen.'; end if;
  elsif p_event <> to_char(v_now, 'YYYY-MM-DD-HH24') or extract(hour from v_now)::int not in (12, 18, 21) or extract(minute from v_now) >= 25 then raise exception 'The bell is silent: this fight is over.'; end if;
  if who is null or (auth.uid() is null and who !~ '^d:[A-Za-z0-9_-]{6,64}$') then raise exception 'Sign in again to land your hits.'; end if;
  if exists(select 1 from raid_hits where event_id = p_event and player = who and created_at > now() - interval '15 seconds') then raise exception 'Too quick. Try again in a moment.'; end if;
  insert into raid_hits (event_id, player, name, hero, damage) values (p_event, who, shown_name(p_name), left(coalesce(p_hero, ''), 16), greatest(0, least(coalesce(p_damage, 0), 400)));
  if not exists(select 1 from raid_kills where event_id = p_event) then
    select coalesce(sum(damage), 0), count(distinct player) into v_dmg, v_players from raid_hits where event_id = p_event;
    v_hp := case when v_daily then 150 * greatest(3, v_players) else 70 * greatest(2, v_players) end;
    if v_dmg >= v_hp then insert into raid_kills (event_id, hp, players) values (p_event, v_hp, v_players) on conflict do nothing; end if;
  end if;
  return raid_state(p_event);
end $$;

create or replace function public.pyre_give(p_event text, p_player text, p_name text, p_souls int) returns json language plpgsql security definer set search_path = public as $$
declare who text; shown text;
begin
  if p_event <> to_char(now() at time zone 'utc', 'YYYY-MM') then raise exception 'That pyre has burned out.'; end if;
  if p_souls < 100 or p_souls > 100000 then raise exception 'Give between 100 and 100,000 Souls at a time.'; end if;
  who := coalesce(auth.uid()::text, p_player);
  if who is null or (auth.uid() is null and who !~ '^d:[A-Za-z0-9_-]{6,64}$') then raise exception 'The pyre does not know you.'; end if;
  shown := shown_name(p_name);
  insert into public.soul_pyre (event, player, name, souls) values (p_event, who, shown, p_souls)
    on conflict (event, player) do update set souls = public.soul_pyre.souls + excluded.souls, name = excluded.name, updated_at = now();
  return public.pyre_state(p_event, who);
end $$;

-- 4. Night Shift and Horde scores have to be possible. Each limit is well above the best real run
-- so far (all 254 nights and 800 Horde runs pass).
create or replace function public.submit_night(p_kills int, p_seconds int, p_level int, p_hero text) returns json language plpgsql security definer set search_path = public as $$
declare v_best int; v_rank int;
begin
  if auth.uid() is null or not exists(select 1 from profiles where id = auth.uid() and name is not null) then raise exception 'Sign in first.'; end if;
  if p_kills is null or p_seconds is null or p_level is null or p_kills < 0 or p_kills > 200000 or p_seconds < 0 or p_seconds > 36000 or p_level < 1 or p_level > 5 + p_seconds / 2.0
    or p_kills > 30 + p_seconds * least(40, 6 + p_seconds / 40.0) then raise exception 'Bad run.'; end if;
  insert into night_runs (user_id, kills, seconds, level, hero) values (auth.uid(), p_kills, p_seconds, p_level, left(coalesce(p_hero, ''), 16));
  select max(kills) into v_best from night_runs where user_id = auth.uid();
  select 1 + count(*) into v_rank from (select user_id, max(kills) as k from night_runs group by user_id) b where b.k > v_best;
  return json_build_object('rank', v_rank, 'best', v_best);
end $$;

create or replace function public.submit_horde(p_daily int, p_score int, p_wave int, p_kills int, p_hero text, p_log text) returns json language plpgsql security definer set search_path = public as $$
declare v_best int; v_rank int;
begin
  if auth.uid() is null or not exists(select 1 from profiles where id = auth.uid() and name is not null) then raise exception 'Sign in first.'; end if;
  if p_daily not in (current_daily_no(), current_daily_no() - 1) then raise exception 'That Horde is over.'; end if;
  if p_score is null or p_wave is null or p_kills is null or p_log is null or p_score < 0 or p_wave < 0 or p_wave > 1000 or p_kills < 0 or length(p_log) > 300000
    or p_log !~ '^#[0-9]+\|[a-z]+\|' or length(p_log) < 4 * p_wave
    or p_kills > 40 + 20 * p_wave or p_score > 5000 + p_kills::numeric * (300 + 8 * p_wave) then raise exception 'Bad run.'; end if;
  insert into horde_runs (user_id, daily_no, score, wave, kills, hero, log) values (auth.uid(), p_daily, p_score, p_wave, p_kills, left(coalesce(p_hero, ''), 16), p_log);
  select max(score) into v_best from horde_runs where daily_no = p_daily and user_id = auth.uid();
  select 1 + count(*) into v_rank from (select user_id, max(score) as s from horde_runs where daily_no = p_daily group by user_id) b where b.s > v_best;
  return json_build_object('rank', v_rank, 'best', v_best);
end $$;

notify pgrst, 'reload schema';
