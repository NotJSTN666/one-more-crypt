# The beanie giveaway (December 14 to 24, 2026)

One black embroidered beanie from the merch shop. Rules page: `public/giveaway/index.html`
(onemorecrypt.com/giveaway/). Code: `src/giveaway.ts`, the giveaway section of `src/main.ts`,
and the Giveaways block at the end of `supabase/schema.sql`.

- **Opens:** Dec 14, 12:00 AM Central. **Closes:** Dec 24, 11:59 PM Central.
- **Entries:** 1 for entering, +1 for each Daily #62 to #72 finished, +1 for each invite row
  (a new player who finished a run) made while it's open.
- **Who:** 13+ (under 18 with a parent's or guardian's permission), lives where the shop ships,
  a named account. The maker's own account can't win.
- **Draw:** Dec 25, by hand, with the SQL below. **Claim by:** Jan 8, 2027, 11:59 PM Central.

## Check the entries (any time, read-only)

```sql
select p.name, 1 + coalesce(d.n, 0) + coalesce(f.n, 0) as entries, coalesce(d.n, 0) as dailies, coalesce(f.n, 0) as friends
from giveaway_entries e
join giveaways g on g.id = e.giveaway
join profiles p on p.id = e.user_id
left join lateral (select count(distinct r.daily_no)::int n from runs r where r.user_id = e.user_id and r.mode = 'daily' and r.daily_no between g.first_daily and g.last_daily) d on true
left join lateral (select count(*)::int n from invites i where i.inviter = e.user_id and i.created_at >= g.opens and i.created_at < g.closes) f on true
where e.giveaway = 'beanie-2026'
order by entries desc;
```

Look over the friends column before drawing: a player with a pile of invites that all came in
at once, from friends who each played one run, is worth a closer look.

## The draw (Dec 25)

1. Make the giveaway link in the shop and paste it in place of `PASTE-THE-GIVEAWAY-LINK-HERE`.
2. Run it once. Each entry is one chance (a weighted random pick). It returns the winner's name.

```sql
with g as (select * from giveaways where id = 'beanie-2026'),
pool as (
  select e.user_id,
    1 + (select count(distinct r.daily_no) from runs r, g where r.user_id = e.user_id and r.mode = 'daily' and r.daily_no between g.first_daily and g.last_daily)
      + (select count(*) from invites i, g where i.inviter = e.user_id and i.created_at >= g.opens and i.created_at < g.closes) as w
  from giveaway_entries e join profiles p on p.id = e.user_id
  where e.giveaway = 'beanie-2026'
    and lower(p.name) <> 'jstn'
    and e.user_id not in (select user_id from giveaway_winners where giveaway = 'beanie-2026')
),
pick as (select user_id from pool order by -ln(1 - random()) / w limit 1)
insert into giveaway_winners (giveaway, user_id, claim_url)
select 'beanie-2026', user_id, 'PASTE-THE-GIVEAWAY-LINK-HERE' from pick
returning (select name from profiles where id = giveaway_winners.user_id) as winner;
```

The winner sees "You won the beanie!" on their title card, with the claim button. Everyone else
sees the winner's name. If the name is crude, change the card text before telling anyone.

## If it isn't claimed by Jan 8 (or the winner isn't eligible)

Mark the winner as forfeited, then run the draw again (it skips everyone already drawn):

```sql
update giveaway_winners set forfeited = true where giveaway = 'beanie-2026' and not forfeited;
```

## After it's over

The card disappears by itself after Jan 8. Once the beanie has shipped, the entries can go:

```sql
delete from giveaway_entries where giveaway = 'beanie-2026';
```
