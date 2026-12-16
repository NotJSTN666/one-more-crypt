# Endless: earn your way deeper (plan, Dec 16 2026)

The ask: unlocks you earn by playing Endless, which let you go deeper and deeper, so Endless feels endless.

## What the numbers say (last 30 days, the maker's account left out)

- 779 Endless runs by 186 players. The median player has played 2.
- 571 runs ended before floor 50, after about 3 minutes on average. Players who stop there never see the deep game.
- 196 runs got past floor 150. Every one of them was ended by Death, after 42 to 54 minutes on average.
- **Nobody got past floor 278.**

The reason is in the code (`reaperDelay`, `src/game.ts:652`):
- From floor 150, Death's head start on each floor shrinks by one turn every 4 floors. At floor 250 it's gone, so he rises the moment you arrive.
- From floor 275 he moves two steps a turn (`src/game.ts:2561`).

So floors 250 to 280 are a wall that no amount of playing moves. The deep zones are drawn up to floor 500 (`src/zones.ts`), but nobody sees the passes past 260.

The current unlocks don't help with depth:
- Souls buy heroes and relics, which add variety rather than depth.
- Heat makes runs harder.
- The isle's buildings add a little Vigor.

## The idea: the Descent

One lifetime count, **floors descended**: every floor of every Endless run adds to it, even in a run that dies on floor 6. It fills a track of ranks. Each rank opens one permanent perk, and the perks move the wall.

The ranks get further apart as you go:

| Rank | Lifetime floors | Roughly |
|---|---|---|
| 1 | 50 | a few short runs |
| 2 | 150 | |
| 3 | 300 | one deep run |
| 4 | 600 | |
| 5 | 1,000 | |
| 6 | 1,600 | |
| 7 | 2,400 | |
| 8 | 3,400 | |
| 9 | 4,600 | |
| 10 | 6,000 | about 25 deep runs |

Noi's warning from the last Endless rework holds here: rewards must feel earned. A deep player should need weeks to reach the top, not one evening.

### What the ranks open (in order)

**For new players (ranks 1–3)**, since most players never pass floor 50:
- Start each Endless run with one extra potion.
- One free reroll of the first relic offer.
- See the next floor's zone and its hazard on the stairs.

**Push back Death (ranks 4–8)**, the part that actually gets you deeper:
- **Death's Ledger:** Death's head start is 2 turns longer on every floor, per rank (+10 turns at rank 8).
  - This works like the Grave Dusk boon (`dusk`, which adds 3 turns), but it's permanent.
  - At +10 turns, the floor where he rises at once moves from 250 to about 290.
- At ranks 6 and 8: Death starts taking two steps a turn 15 floors later each time, so at 305 instead of 275.

**Start deeper (ranks 9–10): Waystones.**
- Once your best is past floor 100 (or 200), you can start an Endless run at floor 50 (or 100).
- You'd draft relics and boons on the way in, one pick for every 10 floors skipped, so you arrive with a build.
- This cuts the 40-minute climb, which is the part that makes deep play a chore.
- It's the biggest piece to build. See below.

**Past the old wall**, where the deep content should be, so it feels endless:
- **New deep-only relics.** The relic `from` field already exists (Wraith Shroud uses `from: 60`). Add 2 or 3 relics that only drop past floor 250, and one more past 300 and 350. They should change how you play down there rather than add flat numbers.
- **One new thing per deep pass.** Each 80-floor pass past 100 already has its own look. Give each from the 260 pass on one new foe variant or hazard, so the run keeps changing.
- **Depth markers.**
  - On the stairs: "Deeper than 97% of all runs".
  - A marker floor for the all-time record ("floor 278, the deepest anyone has gone"), so passing it is an event.
- **Looks only, at floors 300, 400 and 500:** a title and an aura. These are not power, like all cosmetics.

## Fairness

- **Leaderboard:** the Ledger makes deep floors easier, so open a new Endless era the day it ships (the Eras tab already does this). Old records stay on their own board.
- **Run log:** the run log must carry the perks so replays and the cheat check still work.
  - The header already carries Vigor and Heat (`#29|hero|unlocked|vigor|heat|`).
  - Add the Ledger rank, and the start floor for Waystone runs, in a new log version.
  - The server rule for Endless inserts checks log versions, so it needs the new version added.
- **Races:** leave the perks out of races. A race lasts 5 minutes, so they'd barely matter there anyway.
- **Waystone runs on the board:** either show the start floor next to the result, or keep them off the main board. My pick is to show them with a 🪨 mark. That way the board stays about how deep you got, and Waystones stay a shortcut to the fun part, not a way to climb the board.
- **Heat:** keep the Ledger on at every Heat level. Heat stays the way to make it harder again.

## Build order

1. **The Descent track, ranks 1–8 and the depth markers.** Size M.
   - Track lifetime Endless floors in meta. Backfill from each player's Endless runs on the server, and merge across devices like the other counters.
   - Show a rank bar on the Endless screen.
   - Add the potion, the reroll and the Death's Ledger turns, with a new log version.
   - Bot-test before shipping, as with the late rules: check that +10 turns moves the deep median toward 290 and not much further.
2. **Deep-only relics and the record marker.** Size M. Needs the relic art (scripts/icons).
3. **Waystones.** Size L.
   - Starting a run at floor 50 or 100 with a draft has to replay exactly the same way, so it needs its own careful tests.
   - It also needs the board mark and the race exclusion.
4. **Looks at floors 300, 400 and 500.** Size S, best once someone can actually get there.

## Open questions for you

- Should a rank perk ever be turned off? Some players may want the pure run. My lean: no switch at first, because Heat already makes it harder.
- Should Waystone runs count for the weekly Heat crown? My lean: no.
- Should rank show in chat or on the board (like the streak helms)? It's a nice flex, but more UI.
