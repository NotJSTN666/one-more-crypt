-- Everything the Daily recap needs for one Daily, as one compact JSON row. Run it (with 48
-- replaced by the Daily number) through the Supabase connector, save the `recap` value to
-- out/recap/<n>/raw.json, then: node scripts/recap/build-data.mjs out/recap/<n>
with n as (select 48 as no),
o as (
  -- each player's dressed heroes only (empty outfits dropped, to keep this small)
  select p.id, coalesce(p.name, 'Guest') as name, coalesce(p.meta->>'hero', 'knight') as hero,
    coalesce((select jsonb_object_agg(k, v) from jsonb_each(coalesce(p.meta->'outfits', '{}')) e(k, v)
      where coalesce(v->>'look', '') <> '' or coalesce(v->>'head', '') <> '' or coalesce(v->>'aura', '') <> ''), '{}') as fits
  from profiles p
),
r as (
  select o.name, r.floor, o.hero, o.fits, left(split_part(r.log, '|', 5), 70) as head, r.log, r.created_at
  from runs r join n on r.daily_no = n.no left join o on o.id = r.user_id
  where r.mode = 'daily'
),
d as (select distinct user_id, daily_no from runs, n where mode = 'daily' and daily_no <= n.no),
g as (select user_id, daily_no, daily_no - row_number() over (partition by user_id order by daily_no) as grp from d),
s as (select user_id, count(*) as days, max(daily_no) as last from g group by user_id, grp)
select json_build_object(
  'daily', (select no from n),
  'deep', (select log from r order by floor desc, created_at limit 1),
  'runs', (select json_agg(json_build_array(name, floor, hero, fits, head) order by floor desc, created_at) from r),
  'streaks', (select json_agg(x order by (x->>1)::int desc) from (
    select json_build_array(o.name, s.days, o.hero, o.fits) as x from s, n, o
    where s.last = n.no and o.id = s.user_id order by s.days desc limit 5) t)
) as recap;
