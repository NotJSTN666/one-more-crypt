# Feedback report: Tuesday, December 15, 2026, 9:45 PM Central Time

Covers the one open feedback message (#33), the in-game chat since the last report (nothing new
since Dec 15, 12:24 PM), and a skim of the 32 archived messages. Database read with SELECT only.
Nothing in the game was changed. The maker's own account is left out of every count.

## 1. Summary

- **On fire:** nothing. No new bug reports in feedback or chat.
- **New:** one message from Sabre (#33): race ghosts play at one even speed, so a ghost that used
  fewer moves beats one that played fast. It's already fixed for runs played since the Dec 15 update
  (`bfbf99f`, in What's new for Dec 15). But almost no ghost in the pool has floor times yet, so
  racers will see the old even pace for about another week.
- **Shipped since the last run and matching feedback:** relic count fix and Lantern text (#27, #28),
  ghost pool past floor 150 and per-floor pacing (#26, #33), Eras tab (#32), Wraith Shroud (#29),
  server-held Daily seeds (#30), Endless insert rule (#31). All but #33 are already archived.
- **Love:** nothing new since the last report. BoneCrow420's morning Daily ritual and the new
  players' praise in chat (Dec 14) still stand.

## 2. Fix now

Nothing confirmed and unfixed.

## 3. Open feedback, one by one

### #33 · bug · Dec 15, 9:29 PM CT · Sabre (no mode or floor in context)
- **What they said:** replays and race ghosts move at a fixed rate, so to set a good ghost you want
  fewer moves, not speed. At the least, use the run's average moves per second.
- **Verdict: already fixed for new runs. Older ghosts still use the even pace for now.**
  - Old runs (no floor times) already go at the run's whole-run average: `ghostPace` =
    seconds × 1000 / inputs, clamped to 260 to 1,100 ms a move (`src/ghost-match.ts:10`). That's
    Sabre's minimum ask. Over 30 days of Endless runs (778), the median is 776 ms a move. 138 runs
    (18%) are slower than 1,100 ms and get sped up. 20 (2.6%) are faster than 260 ms and get slowed.
  - Since `bfbf99f` (Dec 15, 6:39 PM CT), each run saves the play time when each floor began
    (`runs.splits`). A ghost then spreads each floor's moves over that floor's real time, 180 ms to
    3 s a move (`ghostSchedule`, `src/ghost-match.ts:42`; used in `planGhost`, `src/race.ts:1208`).
    Under that rule, the floor a ghost reaches at 5:00 depends on the player's real floor times, not
    on how many moves they made (unless they averaged more than 5.5 moves a second). The 10 tests in
    `src/ghost-match.test.ts` pass.
  - The first run with floor times reached the server at 8:21 PM CT, about an hour before this message.
    The ghost pool is the last 200 Endless runs (`raceGhosts`, `src/online.ts:875`). Right now only
    one of them has floor times, and it ended on floor 16. None of the 296 Endless runs past floor 20
    in the last 30 days has them. So any ghost Sabre raced was almost certainly still on the even
    pace. At about 26 Endless runs a day, the pool should be all timed runs around Dec 23–24.
  - Sabre's point still stands for even-paced ghosts. Over a whole run, the average includes the slow,
    careful deep floors, so it's a poor guess for the first five minutes. In the four runs with floor
    times that lasted past five minutes (floors 104 to 167, mostly Dailies), the run's total time
    predicts a floor at 5:00 that's about 30 to 65% too deep (for example, a floor-167 run was on floor
    12 at 5:00, not 17). That's from floor counts, not a replay of each log, so treat it as a rough check.
- **Recommendation:** no code change needed. The fix is live and the pool will fill with timed runs
  within about a week. Dec 15's What's new already says ghosts from today on keep real speed. A
  short reply to Sabre in chat would help: "fixed for runs from Dec 15 on; older ghosts fade out of
  the pool over the next week." Optional, small (S, later): put timed runs first in the shortlist.
  See the backlog entry below.

## 4. Themes

- **Ghost races (4 messages, all now handled):** #15 (results judged too early), #16 (race a chosen
  run), #26 and #33 (ghost speed). Same two players as before (freakb0b and Sabre). Racing is drawing
  the most careful testers.
- **Death and the late game (2, chat and feedback):** BoneCrow420 (#29) and SCGNazza (chat, Dec 14).
  The Wraith Shroud covers the walk-through-walls half. SCGNazza's other idea, a curse that gives
  attack but brings Death sooner, isn't built or in `docs/backlog.md` yet.
- **Chat since the last report:** no new messages. The last one, from Dec 15 (a question about
  Android testers), was already covered.

## 5. Backlog entries ready to paste

### Race timed ghosts first while the pool fills (from Sabre, feedback, Dec 15 2026)
Sabre says ghosts move at one fixed rate, so the fewest moves wins over real speed. Runs from Dec 15 on
keep floor times and race at real speed. But the pool is the last 200 Endless runs, and on Dec 15
only one of them had floor times. Until about Dec 23 almost every ghost is still even-paced.
1. In `raceGhosts` (`src/online.ts`), also read whether each run has `splits` (`splits is not null`
   as a flag, or `splits` itself if the size is fine: about 700 characters for a floor-167 run).
2. In `ghostOrder` (`src/ghost-match.ts`), among runs inside the band, put timed runs first. Leave
   the order outside the band alone.
3. Test: with two runs equally near the target, the one with splits comes first. A timed run just
   outside the band doesn't jump ahead of an untimed one inside it.
4. Drop the tie-break once the pool is all timed runs, or leave it. It costs nothing.

### A curse for power: attack up, Death comes sooner (from SCGNazza, chat, Dec 14 2026)
SCGNazza asked for a relic that boosts attack but cuts Death's head start. The Wraith Shroud
answered the walk-through-walls half of the cursed-relic asks; this is the other half.
1. A cursed relic from floor 60 (next to the Wraith Shroud): +1 attack per copy, Death's head
   start (`reaperDelay`, `src/game.ts`) 3 turns shorter per copy, never below a set minimum.
2. Endless and the story first. Daily from a set number with a log-version bump, like the Shroud.
3. Bot check: median depth with and without it. It should be a real trade, not a free pick.

## 6. What players love

Nothing new since the last report. Still true: the Daily as a daily habit (BoneCrow420, noi), the
small details and first-run feel (two new players in chat, Dec 14), and moves that feel like a
puzzle (noi).

## 7. Mark as handled

```sql
update public.feedback set archived_at = now() where id in (33);
```
