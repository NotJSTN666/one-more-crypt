# Feedback report: Tuesday, December 15, 2026 (Central Time)

Covers the 7 open feedback messages (#26 to #32), the last two weeks of in-game chat, and a skim of
the 25 archived messages. Database read with SELECT only. Nothing in the game was changed.

## 1. Summary

- **On fire:** the #1 run on this week's and the all-time Endless boards (floor 456) is a byte-for-byte
  copy of another player's run from October 24, played under the launch rules with no Death, and
  posted on Dec 14 under a different name. The server takes any seed, any log and any rules version
  for Endless. Unless it's removed, it wins this week's Endless Champion prize (600 Souls and the
  Endless Crown) when the board closes on Sunday night.
- **Confirmed bug:** once you forge a fused relic, every later copy of one of its parts counts 3 to 6
  times over (`addRelic` adds the fusion's grant into the owned count). About half of all Daily and
  Endless runs reach a forge.
- **Smaller bugs:** the Soul Lantern text promises max HP past the 299 cap. Ghost races are almost always
  a walkover for strong players: the deep runs aren't in the ghost pool, and the ghost plays every move
  at the run's average speed.
- **New:** one player (freakb0b) is testing the anti-cheat on purpose and reporting it (#30, #31, #32).
  Their reports hold up.
- **Love:** BoneCrow420 plays every morning and races her husband on the Daily. In chat, new players
  call it "the best game" and praise "all the little details".

## 2. Fix now

### A. Copied and old-rules runs are accepted on the Endless boards (#31, also behind #32)
- **What happens:** freakb0b's floor-456 Endless run (Dec 14, 4:06 PM) has the same seed and an
  identical log (same md5) as WretchedWarden77's run from Oct 24. Its header is `#8|ranger|…`, log
  version 8, from before Death (`REAPER_LOG_VERSION = 9`, `src/game.ts:474`). It was ended by a Bone Knight, and
  it reports 723 seconds where the original took 7,443. It's #1 on `endless_board('week')` and tied
  #1 on `endless_board('all')`. Every other Endless run since Dec 13 is version 27 (one v26 run
  started before the update).
- **Who it hits:** all 152 Endless players this fortnight (the board and the weekly prize, `WEEKLY` in
  `src/progression.ts:301`), plus the Endless ghosts, which pick from recent runs.
- **Cause:** the insert policy only checks `user_id` and the Daily number (`supabase/schema.sql:91-95`).
  Any Endless seed, log version or copied log is accepted. Logs are public (`runs are public`,
  `schema.sql:1348`), and the replay viewer and race codes make them easy to find. `seconds` comes from
  the client too (`src/main.ts:500-510`).
- **Also seen:** 19 of the same player's Endless runs since Dec 14 (current version, new seeds) report
  12 to 15 turns a second. In 30 days, no other player's run is above 3.1 (1,268 runs, 99th
  percentile 2.3). Their Daily #62 run reports 7.1. I can't tell from the data whether those runs were
  automated or their times were edited. Either way, `seconds` can't be trusted.
- **Smallest safe fix (SQL, the maker runs it):** add to the Endless half of the insert policy:
  1. a minimum log version: `coalesce(substring(log from '^#(\d+)\|')::int, 0) >= 26`. Since Dec 13
     only v26 and v27 have been posted, so this won't reject a real player.
  2. no reused seed: `not exists (select 1 from public.runs o where o.mode = 'endless' and o.seed = runs.seed and o.user_id <> auth.uid())`.
     Only one seed in 1,526 Endless runs is shared between players, and it's this copy.
  3. Optionally, `turns <= seconds * 6` as a sanity line. It doesn't stop a forged time, but it stops
     the impossible ones.
  The client already treats a refused insert as an error (`src/online.ts:241-243`). Only error code 23505 counts as done.
- **Decide (the maker's call):** remove or hide the copied run before Sunday's prize. To look at it first:
  `select id, floor, seconds, created_at from public.runs where mode = 'endless' and seed = 2372290998 order by created_at;`
  The copy is the Dec 14 row. The Oct 24 row is the original and should stay.
- **Test:** in a scratch Supabase project or a SQL test, insert an Endless row with a `#8|` header
  (refused), a copy of another user's seed (refused), and a normal `#27|` run (accepted).
- **Effort and urgency:** S for steps 1 and 2. Now, before the week closes on Sunday, Dec 20.

### B. Forged relics make later copies of their parts count several times over (#28)
- **What happens:** with Eternal Flame (it counts as 3 Votive Candles and 2 Soul Lanterns), one Soul Lantern
  draft takes the Lantern from 2 to 5, and one Candle takes the Candle from 3 to 7. Ascended relics
  grant more, so the jump is bigger (Immortal Heart plus a Fang: 5 to 11). Reproduced in a scratch
  vitest, since deleted: before `{own 0, r 2}`, after one `addRelic('lantern')`, `{own 3, r 5}`.
- **Cause:** `src/game.ts:2071`, `this.relics[id] = this.r(id) + 1;`. `r()` already adds the fusion's
  grant (`boost`, `src/game.ts:775`), so the grant gets folded into the owned count and then counted
  again. It should be `this.own(id) + 1`. Every relic gain goes through here: drafts, chests, gifts,
  vaults, the Black Tome and the melt offer.
- **Who it hits:** about 51% of Daily runs (283 of 555) and 49% of Endless runs (125 of 255) this
  week have a forge key in their log, from 153 Daily and 50 Endless players. This is a rough count from
  the logs. Stacking makes it worse. It probably helps the deepest Endless runs (several hold 200+ floors).
- **Smallest safe fix:** gate it like every other rules change, or old replays break: leaderboard
  replays, ghosts (`race.ts:871` checks that a replay reaches its floor), resumed runs and Daily
  boards.
  1. Add a new log version (e.g. `GRANT_LOG_VERSION = 28`, `config.grant`), written by `header()` and read by `parseLog`.
  2. `addRelic`: `this.relics[id] = (this.config.grant ? this.own(id) : this.r(id)) + 1;`
  3. Turn it on in `runConfig` for Endless and the story now, and for the Daily from the next number
     (like `MELT_DAILY`), so everyone on a given day plays the same rules.
  4. The offer card shows `OWNED ×own` and `desc(own + 1)` (`src/main.ts:3315-3318`). With a fusion
     held, it should describe what you'll really have: `desc(game.r(id) + 1)`.
  5. What's new: say Endless runs with fused relics will run a little shorter, and thank Sabre.
- **Test:** in `src/stack.test.ts` or a new test, forge Eternal Flame, add one Lantern, and expect
  `r('lantern') === 3` under the new version. Then replay a v27 log with the old behavior and check it
  reaches the same floor.
- **Effort and urgency:** S to M. Now.

### C. The Soul Lantern promises max HP the cap won't give (#27)
- **What happens:** with 12 Lanterns (stacking has no limit, `UNCAPPED_RELICS`, `src/relics.ts:163`),
  the card says "up to +360 in the crypts", but max HP stops at 299 (`RETUNE_HP_CAP`, `src/game.ts:456`).
  Anything past that heals instead (`changeMaxHp`, `src/game.ts:2092`). From 10 copies up, the text
  is wrong. Reproduced: `desc(12)` = "…(up to +360 in the crypts)", `maxHpCap` = 299.
- **A related problem:** `lanternHp` keeps counting growth that the cap turned into healing (`src/game.ts:2177-2179`),
  so melting a Lantern at the cap takes back max HP it never actually gave (`src/game.ts:1980-1984`).
- **Fix:** add the cap to the text, e.g. "…(up to +30n in the crypts). Max HP stops at 299; past
  that, it heals you." The template is translated in all 8 languages (`i18n-strings.ts:834`,
  `i18n-de.ts:780` and so on), so add a translated second sentence rather than editing the template.
  For the melt, count only what really grew (`maxHp` after minus before), under the new log version from B.
- **Test:** a `relics` text test that `desc(12)` mentions 299, and a melt test at the cap.
- **Effort and urgency:** S. Soon (ship it with B).

## 3. Open feedback, one by one

**#31 · bug · Dec 15, 10:49 AM · freakb0b (Endless best 456)**
- **What they said:** hand out Endless seeds from the server and only accept a score for a run the server
  started. Otherwise people can repost leaderboard runs or use seeds from easier, older versions
  (from before Death).
- **What's going on:** confirmed, and already happening. See Fix now A: the reporter's own floor-456 run
  is a copy of an October pre-Death run. It was posted about 4.5 hours before this message.
- **Plan:** ship Fix now A's SQL now (S). Then plan the full version: a `start_endless()` RPC that
  issues the seed and a one-use run token, with the insert checking the token (backlog entry below, M).
- **Effort and urgency:** S now, then M later.

**#28 · bug · Dec 14, 6:33 PM · Sabre (Endless best 251)**
- **What they said:** after you upgrade an item at the forge, new drafts of its parts give +3 or +5 stacks.
- **What's going on:** confirmed (Fix now B), `src/game.ts:2071`.
- **Plan:** see Fix now B.
- **Effort and urgency:** S to M, now.

**#27 · bug · Dec 14, 6:29 PM · Sabre**
- **What they said:** the Soul Lantern says it can push max HP past 299 at high stacks in Endless,
  but HP is hard-capped at 299.
- **What's going on:** confirmed (Fix now C), `src/relics.ts:105`.
- **Plan:** see Fix now C.
- **Effort and urgency:** S, soon.

**#26 · bug · Dec 14, 3:43 PM · freakb0b (Endless best 189 at the time)**
- **What they said:** race ghosts don't move at the speed of the original run. They use a fixed delay
  between moves, so every ghost race feels the same.
- **What's going on:** mostly confirmed.
  - The pace is one fixed interval per ghost: total seconds ÷ inputs, clamped to 260 to 1,100 ms
    (`src/race.ts:896`). So a ghost never speeds through easy floors and slows down on choices. Real
    runs average 466 to 1,278 ms a move (10th to 90th percentile, 528 runs), and 18% hit the 1,100 ms clamp.
  - The bigger problem is who you race. Ghosts come from the 120 latest Endless runs with floors 4 to 150
    (`src/online.ts:851-858`). This fortnight, 163 Endless runs went past floor 100, and 159 of them
    past 150, so none of the deep runs can be a ghost. A player whose best is 189 aims for a ghost
    near floor 217 (`ghostTarget`, `src/ghost-match.ts:5`). Nobody is in that band, so the pick falls
    back to random. Of those 120 runs, 77 ended before floor 10. Strong players almost always race a
    ghost that dies on floors 4 to 9.
  - `seconds` comes from the client (see A), so a ghost's pace can be faked. That's why the clamp
    should stay.
- **Plan of action:**
  1. (S) In `raceGhosts`, raise `.lte('floor', 150)` (to about 400) and fetch the logs in a second call,
     only for the candidates picked, so a phone doesn't download 120 deep logs.
  2. (S) Rank candidates by how deep they get in the race, not by their final floor. `ghostEnd()`
     (`race.ts:1193`) already works out where a ghost stands at 5:00, so use it in `ghostOrder` and
     aim a little past the player's own best race result.
  3. (M, later) Record real timing: save floor split times with each run (a small `splits` column),
     and pace each floor's inputs over that floor's real time.
  4. Test: a `ghost-match` test that, with a best of 200 and a mix of shallow and deep candidates,
     the pick isn't a run that dies before floor 10.
- **Effort and urgency:** S for steps 1 and 2, soon. M for step 3, later.

**#30 · bug (really an anti-cheat idea) · Dec 15, 10:47 AM · freakb0b**
- **What they said:** work out Daily seeds on the server, with a hidden method, so nobody can
  work out a Daily before it opens.
- **What's going on:** confirmed that it's possible. The Daily seed is `hashSeed('cryptfall-daily', n)`
  in the public bundle (`src/main.ts:190`), so anyone can play tomorrow's crypt today as many times
  as they like, then play their one real try. The server only stops a run from being *posted*
  early (`schema.sql:87-95`). The Horde seed works the same way (`hashSeed('horde', n)`, `main.ts:5386`).
  I found no sign that anyone has done this. It can't be seen from the data.
- **Plan:** plan for later (backlog entry below). An RPC returns an HMAC seed only for a Daily that's
  already open, starting from a new Daily number. Replays are unaffected, because `runs.seed` stores
  the seed. The cost: the Daily needs a connection to start.
- **Effort and urgency:** M, later (after A).

**#32 · idea · Dec 15, 10:50 AM · freakb0b**
- **What they said:** let players filter the leaderboard by major game version (before Death, before the HP rework…).
- **What's going on:** a new idea, and the data backs it up. On the all-time Endless board, 7 of the top 10 runs are
  from before Death (log versions 6 and 8, Oct 19-24). The best run on today's rules (v27) is floor 251, so
  nobody can reach the all-time top any more. `endless_board` has no version filter (`schema.sql:404`).
  The hero is already read from the log header there, so the version can be read the same way.
- **Plan:** plan it soon (backlog entry below). Smallest version: an "era" period in `endless_board`
  for runs with log version 26 or later, shown as a tab next to Today, Week and All time, with old runs
  marked "classic".
- **Effort and urgency:** S to M, soon.

**#29 · balance · Dec 14, 10:55 PM · BoneCrow420 (Endless best 218, 10 story quests)**
- **What she said:** a cursed relic for later floors that lets you walk through walls at a cost
  (weaker, or HP per wall) would be amazing. Sometimes the generated floor and Death's countdown leave no way to
  win a floor. She loves the game, and she and her husband compare who got further on each day's Daily.
- **What's going on:** works as intended, but she's right about the feeling. Past floor 60, 172 of the
  183 Daily runs this week ended to Death. Most stopped at floors 90 to 109, where Death's head start shrinks to
  nothing (`reaperDelay`, `src/game.ts:635-637`: 25 turns at floor 60, one fewer every 2 floors, none
  from floor 110). Nothing in the game lets you through walls. Wraiths and Phasing elites already do it
  (`isPhasing`, `src/game.ts:1142-1144`; movement at `src/game.ts:3086`). The cursed group (Cursed Crown,
  Blood Moon, Glass Skull) is a natural home for it. Not in the backlog yet. SCGNazza suggested something
  similar in chat (Dec 14): a relic that gives attack but brings Death sooner.
- **Plan:** plan for later (backlog entry below). Thank her and SCGNazza in What's new when it ships.
- **Effort and urgency:** M, later.

## 4. Themes

- **Leaderboard and race integrity (4 messages, 1 player, plus data):** #30, #31 and #32 from freakb0b,
  and the copied run on the board. Earlier: the ghost result bug (#15, archived, fixed).
- **Ghost races (2):** #26, and the archived #16 (pick which ghost to race, since shipped as race codes).
  The Backlog also notes Noi "always beat the race ghosts".
- **Relic text vs. what really happens (3 from Sabre):** #27, #28, and the archived #25 (forged
  relic descriptions out of date, fixed Dec 12). Sabre reads relic text closely, so worth a full pass.
- **Death and the late game (2):** #29 (a floor you can't win), and SCGNazza's chat idea of a relic that trades
  Death's turns for attack. Earlier: #20, #22 and #23 (archived) on Death driving the endgame.
- **Chat bug reports (1):** Jomotaku asked whether the Salt Caves were bugged (Dec 15, 4:12 AM). Fixed
  and live (6b3d0ff), the maker answered in chat, and it's in What's new for Dec 15. Nothing left to do.
- **Other chat:** a question about Android testers (answered: closed test done, store review pending),
  and SCGNazza's arrow-size request (Dec 11), shipped the same day.

## 5. Backlog entries ready to paste

## Seeds and runs the server can vouch for (from freakb0b, feedback, Dec 15 2026)

**What the player said.** Give out Endless seeds from the server and only take scores for a run the
server started, so nobody can repost a leaderboard run or pick a seed from an easier, older version.
Work out Daily seeds on the server too, so a Daily can't be played before it opens.

**Why it happens.** The game is deterministic and every run's seed and log are public. The insert
policy on `runs` (`supabase/schema.sql:91`) checks only the player and the Daily number. On Dec 14 a
copy of an October pre-Death run (log version 8) was posted and went to #1. Daily seeds are
`hashSeed('cryptfall-daily', n)` in the client (`src/main.ts:190`), so any future Daily can be played early.
`runs.seconds` is reported by the client.

**Plan.**
1. (Shipped first, see the feedback report) An Endless minimum log version and no reused seeds in the insert policy.
2. `start_run(p_mode)` RPC: issues a random seed and a one-use token stored server-side with the
   rules version and start time. The run insert must match an unused token, its seed and its version.
   Guests and offline runs post as now, but stay off the boards.
3. Daily and Horde seeds from an HMAC with a server secret: `daily_seed(n)` answers only for
   `n <= current_daily_no()`, starting from a new Daily number so earlier days stay the same.
   Replays already use the stored `runs.seed`. Update the challenge check at `src/main.ts:4248`, and
   any recap or video script that rebuilds a Daily seed itself.
4. Later: replay posted logs on the server (an Edge Function running `Game.replay`) and refuse
   runs whose log doesn't reach the claimed floor.

## Leaderboards by era (from freakb0b, feedback, Dec 15 2026)

**What the player said.** Filter the boards by major game version (before Death, before the HP rework, and so on).

**Why it matters.** On the all-time Endless board, 7 of the top 10 runs were played before Death existed (log versions
6 and 8, October). The best run on today's rules is floor 251, so nobody can catch the all-time top.

**Plan.**
1. Give `endless_board` an `era` period: runs whose log version is at least the current era's first
   (26, the late rules of Dec 12), read from the header the way the hero already is.
2. Add an "This era" tab next to Today, Week and All time, and make it the default. Mark older runs on All time with a
   small "classic" tag.
3. Keep a short list of eras with names and dates (launch, Death, retune, late rules) in `src/meta.ts` for the tag's tooltip.

## Race ghosts that race like the real run (from freakb0b, feedback, Dec 14 2026)

**What the player said.** Ghosts don't move at the original run's speed. They use one fixed delay, so every race feels the same.

**Why it happens.** A ghost plays every move at the run's average pace, clamped to 260 to 1,100 ms
(`src/race.ts:896`). The ghost pool is the 120 latest Endless runs up to floor 150 (`src/online.ts:851`),
but most deep runs now end past 150, so strong players get a random ghost. Two in three of those die
before floor 10.

**Plan.**
1. Let deep runs into the pool, and load only the chosen ghost's log.
2. Pick by where a ghost stands at 5:00 (`ghostEnd`), not by its final floor.
3. Save floor split times with each run and pace each floor's moves over its real time.

## A cursed relic that walks through walls (from BoneCrow420, feedback, Dec 14 2026; and SCGNazza, chat, Dec 14 2026)

**What the players said.** BoneCrow420: some late floors feel impossible to beat before Death rises, so a cursed relic that
lets you walk through walls at a price (HP per wall, or weaker hits) would be amazing. SCGNazza: a
relic that gives attack but brings Death sooner.

**Why it happens.** In the Daily's Hunt, Death's head start shrinks by a turn every 2 floors from floor 60
and is gone by 110 (`reaperDelay`, `src/game.ts:635`). A far-off staircase on a winding floor can't be reached
in time. This week 172 of 183 Daily runs past floor 60 ended to Death.

**Plan.**
1. A cursed relic, e.g. **Wraith's Veil**: you can step into wall tiles (never the outer wall), each
   step inside a wall costs 2 HP (or 2% of max HP) and can't attack. Reuse the Phasing movement
   (`isPhasing`, `src/game.ts:1142`). Offered only past floor 60, kept to one copy.
2. Maybe a second cursed relic for SCGNazza's idea: +attack per copy, Death comes 3 turns sooner.
3. New relics go at the end of `RELICS` under a new log version (like Miasma's `late: true`), and reach the Daily from a set number.
4. Run the bot first: how often a floor past 90 is won that wasn't before, and that the deepest
   runs don't jump much.

## 6. What players love

- **The Daily as a ritual (2):** BoneCrow420 says it's part of her morning routine (chat) and that
  she and her husband compare their Daily floors every day (#29).
- **First impressions (2, chat, Dec 14):** David, a new player: "the best game". jay: "wicked site… love all the
  little details".
- **Thinking every move (1, chat, Dec 4):** noi says moves feel important, like a puzzle.
- **Racing (2):** SCGNazza and DINGfriesrdone asked others to race in chat. People want live races.

## 7. Mark as handled

Don't archive anything yet: three items are bugs still to fix, and the rest need their backlog entries pasted first.

After pasting the three backlog entries above (#29, #30, #32 then count as planned):

```sql
update public.feedback set archived_at = now() where id in (29, 30, 32);
```

After Fix now A, B and C ship and the ghost pool fix (steps 1 and 2) is in:

```sql
update public.feedback set archived_at = now() where id in (26, 27, 28, 31);
```

### What I checked and what I couldn't
- Checked: all 7 open messages against the code, `git log` since Dec 1 and `src/news.ts` (no fix
  for any of them yet). #27 and #28 were reproduced in a scratch vitest, since removed. The ghost
  pool, pace, Daily Death numbers, log versions, the copied run and run speeds come from SELECT
  queries on `runs`.
- Couldn't: replay the copied v8 log end to end, so I don't know if it reaches 456 under today's code
  for v8. It doesn't change the fix. Couldn't tell whether the fast v27 runs were automated or had
  edited times. Couldn't count exactly how many runs drafted a component after forging, because
  `runs.relics` only keeps 12 icons. The 51% and 49% are runs that reached a forge.
