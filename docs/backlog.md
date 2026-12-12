# Backlog

Ideas parked for future updates. Not started unless noted.

## Endless gets easy and samey after about floor 50–80 (from Noi, Discord, Dec 2026)

**Built Dec 12 2026, shipping with the late rules (run log version 26, `config.late`).** All five directions below, for new Endless and story runs:
- Foe health grows past floor 60 (`LATE_FROM`), compounding 2.5% a floor (`LATE_GROWTH`, whole-number steps in `compound()` so every browser agrees). Damage keeps the old half-rate growth.
- Soul Lantern growth stops at +30 max HP per copy in a run (`LANTERN_CAP`).
- Phasing elites past floor 60: walkers (Ghoul, Brute, Drowned, Bone Knight, Monk) pass through walls like Wraiths; other foes that roll it become Swift.
- Barbarian's Rage: the share of health missing times attack when that beats the old flat bonus, held 3 turns after a hit (`RAGE_HOLD`).
- Heat reward: floor 100 on Heat 5 earns the Thin Blood, Thick Skull feat (1,500 Souls) and the Slag Helm.

Bot check (24 runs each, the crypts of Dailies #47–58 played as Endless): median depth of runs past floor 50 went from 223 to 190, every deep run still ending to Death. The bot still almost never gets hit (lowest health on a floor past 60 stays around 96%), because its attack one-shots most foes; tougher foes slow it down so Death catches it sooner. Watch real runs after the push: if top players still never get hurt, raise `LATE_GROWTH` or let deep foe damage compound too.

**What players said.** Noi was the Barbarian, and reached floor 220 in about 25 minutes, roughly 8 seconds a floor.

- After about floor 80, Endless becomes "super easy and samey". The right items break the game's original style of play.
- Noi ended up standing in the doorway and attacking left and right until everything died.
- The Barbarian's Rage (low-health bonus) hardly ever fired, because healing items outpaced it.
- Rewards must feel earned. Locking a small thing behind a harder Endless feels bad, and so does giving cool things away for barely playing well.
- Noi would like something to slow the player down without being annoying, while admitting that races encourage speed.
- Noi always beat the race ghosts, but agrees that shouldn't be judged while there are few players.

**What the data showed.** These are Endless runs from the week before Dec 5, 2026, grouped by the floor they ended on.

| Floor reached | Runs | Killed by Death |
|---|---|---|
| 0–50 | 140 | 0 |
| 51–150 | 5 | 0 |
| 151–300 | 39 | **39** |

Once a run passes floor 50, the foes stop ending it; only Death does.

- The top 10 runs of three days all went 232–277 floors.
- The Soul Lantern 🏮 was in all 10 of them, often stacked.

**Why it happens.**

- Foe health and damage grow by a fixed amount per floor (`makeEnemy` in `src/game.ts`).
- Kill-scaling relics grow with kills, at about 8 kills a floor:
  - Soul Lantern: +N max HP every 6 kills, uncapped.
  - Vampire Fang: heal per kill.
- The player pulls ahead around floors 50–80 and stays ahead.
- Foes walk in one at a time, so a doorway handles everything.

**A problem for Heat.** Heat's rules are mostly flat (+25% foe HP, +1 damage, more elites), which barely matters against big health pools. Only Death from floor 100 (Heat 2) and halved healing (Heat 5) really bite. Expect Heat to shorten runs rather than make floors 50–150 interesting. Check this against real Heat runs (log v22+) once they exist.

**Directions, in rough priority order.**

1. **Scale foe stats by a percentage past about floor 60 in Endless.** The Daily's Hunt already does this, with `hunted` in `makeEnemy`. This is the root-cause fix: the smallest change with the biggest effect. It makes Endless harder than players are used to, so announce it.
2. **Cap or taper the kill-scaling relics.** For example, Soul Lantern growth could stop past some total, or need more kills each time.
3. **Foes that break the doorway tactic.** For example, ones that pass through walls, ranged attackers, foes that explode on death, or ones that charge in a line. They make you move and think.
4. **Rework the Barbarian's Rage** to use the share of health missing, or to fade slowly after a hit, so it works with big health pools.
5. **A Heat reward everyone can aim for.** For example, a cosmetic for reaching floor 100 on Heat 5, alongside the weekly crown that only one player a week can win. Do this only after item 1, so the goal is really hard.

**Avoid timers to slow players down.** Death already punishes slow play past floor 150, and races reward speed. Floors are fast because nothing on them needs a decision, and items 1 and 3 fix that better.

## The late Daily: few choices, and foes that can't hurt you (from Stephoid_Creatur, feedback, Dec 10 2026)

**Built Dec 12 2026: the Daily gets the late rules from Daily #61 (`LATE_DAILY`, Dec 13).** All four parts of the plan below: stacking, Hunt foes past floor 60 hitting 4% harder a floor (`LATE_HUNT_DMG`) with health compounding 2% a floor (`LATE_HUNT_GROWTH`), thralls at 20% of attack and a tenth of max HP (`THRALL_SHARE`), and the Miasma relic (rare, 5% a copy, capped at 4 copies even when stacking). The Endless changes above (Lantern cap, Phasing elites, Rage) come with them. #61 rather than #60 because #60 opens before the push and everyone on a day plays the same rules.

Bot check, same 24 crypts: median depth past floor 50 was 94 with stacking alone and is 88 with all four parts (today's rules: about 85), so depth stays above today's. The health target was missed: the bot's lowest health on a floor past 60 is still about 92% (10th percentile), against the 60–75% aimed for. As in Endless, foes rarely live long enough to swing. Revisit with real #61+ runs.

**What the player said.** Seven Dailies (#52–58), the best three ending to Death on floors 98, 107 and 131.

- There seems to be a limit on items and on HP, and in the late game you only have about 5 items to choose from.
- The best part is building room-clearing combos, so why not let players go hard with them?
- Late foes take a lot of damage but can hardly hurt you, and Death is what ends the run.

**Why.** Endless already lets relics that grow per copy stack without limit (`config.stack`, log version 25), but `runConfig` in `src/meta.ts` only sets it for Endless. The Daily keeps the old copy limits, so late offers shrink to whatever isn't maxed. The Daily's Hunt gives foes far more health past floor 30, but their damage doesn't keep up with a 299 HP pool.

**Simulation (Dec 10 2026).** The Endless bot played 48 runs on the real crypts of Dailies #47–58 (each day's seed and hero) under #58's rules. Half had stacking turned on; everything else was the same, with the same bot seeds. Numbers are for the runs that got past floor 50 (8 without stacking, 9 with).

| | Today's Daily | With stacking |
|---|---|---|
| Median floor reached | 84.5 | 94 (best 106) |
| Different relics offered, floors 60–90 | 20 | 29 |
| Runs where relics ran out | 2 of 8, around floor 85 | none |
| Offers with a boon place, floors 70–90 | 22% | 88% |
| Turns per floor around floor 80 | 16.0 | 13.4 |
| Lowest health on a floor, past floor 60 | 94–98% | 91–97% |

The bot plays worse than strong players: two-thirds of its runs die before floor 30, and five stopped because it got stuck.

**Plan for a future update (all parts together).**

1. **Stacking in the Daily from a new Daily number**, like `RETUNE_DAILY`. In `runConfig`, set `config.stack` for the Daily from a new constant. `parseLog` needs the same rule, so replays of those Dailies stack too. Keep the deep-foe growth Endless-only (`makeEnemy` checks the mode); the Daily has the Hunt. Everyone on a given day plays the same rules, so the leaderboard stays fair, but scores will run about 10 floors deeper from that day. Say so in What's new.
2. **Late Daily foes that hit harder.** Scale foe damage with their health past about floor 60 under the Hunt, so a big health pool doesn't make you untouchable. Simulate this before shipping: it could shorten runs a lot. Aim for the bot's lowest health on a floor dropping to about 60–75% past floor 60, without the median depth falling below today's.

3. **Thralls that hit with a share of your attack** (from Snipey, Discord #suggestions, Dec 10 2026). Today a thrall hits for 1 + floor ÷ 6 with 2 + floor ÷ 4 health (`raiseThrall` in `src/game.ts`): 16 damage on floor 90, against a player attack of about 130–190 and Hunt foes with huge health. Deep down, thralls pin a far-off foe they can't kill, and Death catches the player walking over. Proposal: each thrall hits for a share of your attack (try 15–25%), or the old amount if that's bigger. This fixes the cause and keeps the Necromancer and Necrotic Touch useful late. Watch the power: three thralls at 20% is like +60% attack.
4. **A floor-wide damage relic** (also Snipey's idea, his "poison gas" or "angry aura"). A rare relic, for example **Miasma**: each hit you land deals 5% of its damage to every other foe on the floor, +5% a copy, up to 20%. It cleans up stragglers in any build and gives the room-clearing combos Stephoid asked for. Keep it capped at 4 copies even under stacking (like Frost Sigil), because it multiplies with Storm Rune chains, Echo and Ember Brand. Give it its own name and look, apart from the Plague Mask (which only hurts foes next to you).

Simulate all four parts together with the bot before shipping: depth, lowest health on a floor past 60, turns per floor, and how often a floor's last foe is left alive while Death closes in.

The simulation scripts live in the session scratchpad (`dailysim/sim/daily.ts` over the Endless bot). Rebuild them from these notes if they're gone.

## Watch replays of leaderboard runs (from Sabre, feedback, Dec 11 2026)

**Built Dec 12 2026.** A ▶ on rows of yesterday's Daily, every Endless board and yesterday's Horde (a new Today / yesterday switch on the Horde tab) opens `src/replay.ts`: the normal renderer, 0.5x–4x, pause, step, a floor slider (it replays to that floor without drawing), and each relic offer shown with the pick lit. Logs are small (the biggest in two weeks was about 5 KB). The server side is `replay_run` in `supabase/schema.sql`, which refuses the open Daily and Horde; the same SQL hides other players' open-Daily rows from the table, and the Daily board view reads them through `daily_board_rows()`, which never returns the log. Until that SQL runs, past Dailies and Endless fall back to reading `runs` directly and Horde replays say they can't be watched.

**The idea.** Let players watch the best runs from the leaderboards to learn how strong players approach a floor. Leave out the Daily that's still open, so nobody can copy today's route. Add speed controls (0.5x, 1x, 2x, 4x) so long runs can be watched in a reasonable time, and show the relic choices: what was offered and what was picked.

**What's already there.** Every run on a leaderboard is saved with its full move log (`runs.log`), and `Game.replay(mode, seed, dailyNo, log)` rebuilds a run from it. This is how runs resume after a reload. The Crypt Race rival (`src/ghosts.ts`) already plays back another player's real run move by move. A replay viewer can reuse both. Nothing new needs storing.

**Plan for a future update.**

1. **A Watch button on leaderboard rows**, for past Dailies (the #57 tab and older), Endless and Horde. Never for the open Daily: hide it while `daily_no` is today's, and make the server refuse that day's logs too, not only the button.
2. **A player screen**: the board drawn by the normal renderer, stepping through the log at the chosen speed (0.5x, 1x, 2x, 4x), with pause, step forward and a floor scrubber (jump to floor N by replaying up to it without drawing).
3. **Relic picks**: at each relic offer, show the offered cards with the pick lit up for a moment. The offers come from the seed, so the replay can rebuild them; the log already holds the choice.
4. **Who and what**: the player's name style, hero, outfit and final floor in the header, and "killed by" at the end.

Check before building: that reading other players' logs is allowed by the database rules (the race already reads one run's log, so it likely is), and how big a deep Endless log is (floor 250 means thousands of moves), since it should load in one fetch on a phone.

## Get rid of relics you don't want (from Stiefl, Discord #suggestions, Dec 12 2026)

**Shipped Dec 12, 2026** (Endless and the story at once, the Daily from #61). Stiefl was trying a 1 HP glass-cannon run in Endless. Chests and cracked walls kept handing over relics that raise max HP, which ruins the build. The ask: "a trader that spawns after a boss where you can replace relics", or some other way to drop relics you don't want. The Soul Forge already waits on the floor after every boss (floor 6, 11, 16 and on), so that is where it went.

**What's built: Melt a relic at the Soul Forge.**
- A third button at the forge, **Melt a relic**, once a forge. Pick one relic you hold (common, rare or cursed; fused and ascended ones can't be melted). A card needs a second tap before it melts, since it can't be undone.
- Melting gives up one copy and undoes what it did to max HP: an Iron Heart takes its 3 back, the Cursed Crown gives its 3 back, the Glass Skull gives back exactly what it cut (kept per copy in `glassCuts`), and a Soul Lantern takes its share of what the lanterns grew (`lanternHp` split by copies). Current HP never rises from a melt.
- Then "From the ashes": take one of up to three relics of the same rarity (seeded by floor, never the one just melted), or **Keep nothing**. The hero stays at the forge after, so you can still fuse, stoke or walk away. Melting first can open up a fusion.
- Not in the Horde (its forge is a stand-in for a relic pick).
- Run log version 27 (`MELT_LOG_VERSION`, `config.melt`). A melt logs as `n` plus the relic's place in `meltOptions()` in two base-36 digits; the pick after it as a digit, or `s` for nothing. Older runs replay as before.
- Code: `meltOptions`, `canMelt`, `melt`, `takeMelt` in `src/game.ts`; `showMeltPick` and `showMeltOffer` in `src/main.ts`. Tests: `src/melt.test.ts`. Checked by replaying a real bot run with a melt spliced in at its first forge, and in the browser at phone and desktop widths.

**How it shipped** (`MELT_LIVE = true`, `MELT_DAILY = 61`; the What's new line went in the Dec 12 entry)
1. In `src/meta.ts`, set `MELT_LIVE = true` (Endless and the story get it at once) and set `MELT_DAILY` to the first Daily number that should have it (not the one already open that day).
2. Translations for the new forge text (the three screens are English only so far).
3. Push, and add that day's What's new line (one entry per day, never dated ahead). Draft, already given a humanizer pass:
   > 🫗 The Soul Forge can now melt a relic, once a forge. Your max HP goes back to what it would be without that relic, then you take one of up to three relics of the same rarity, or nothing. A glass-cannon run no longer has to carry an Iron Heart it never wanted. Stiefl suggested this on Discord.

**Smaller extras, not built.**
- Let a secret vault ask before it hands over its relic, the way a chest does.
- On the relic offer and the forge, mark relics that raise max HP, so glass-cannon players can see them coming.

## Player levels (built Dec 11 2026, shipping Dec 12)

**Built, waiting to ship.** Every player has a level, 1 to 99, from their lifetime Souls. It uses the old-school RPG experience curve, scaled to a tenth (`LEVEL_TABLE` in `src/progression.ts`). Each level takes about a tenth more Souls than the one before. The early levels come in a run or two; level 99 takes 1,303,443 Souls, and level 92 is halfway there. Checked against the real Souls numbers on Dec 11, nobody starts near the top:

| Player | Lifetime Souls | Level |
|---|---|---|
| Bottom 25% | 365 | 18 |
| Typical (middle) | 2.3k | 35 |
| Top 25% | 8.8k | 48 |
| Top 10% | 20k | 57 |
| Top 1% | 98k | 72 |
| Top player | 201k | 80 |

The top player needs about 6.5 times their Souls to reach 99.

**What's in it**
- **Results screen:** a level bar fills with the run's Souls, with a "Level up!" pop and the next unlock.
- **Name badges:** a level badge sits by names on the Daily, Endless and Heat boards, yesterday's champion card and challenge boards. Its frame changes every 20 levels: bone, bronze, silver, gold, crimson, then an animated eternal frame at 99.
- **The reward road:** a new Levels tab in the Crypt Hall, plus a level bar at the top of the Hall. The Hall tile on the title screen reads "Lv 29 · Lich Lord".
  - Every level pays a twentieth of the Souls it took (5 at least). The gift goes to Souls to spend, not lifetime Souls, so it never feeds the level.
  - Every 5th level brings a cloak (Wickweave, Lantern Wool, Deepdelver's Coat, Gravewise Robe, Veteran's Mantle, Last Candle) or an aura (Tallow Sparks, Gravemist, Deep Wisps, Stormborn, and the Crown of Ninety-Nine at 99).
  - Every 10th level brings a title: Lamplighter, Tomb-Treader, Candle-Burner, Deepwalker, Old Bones, Gravewise, Night Owl, Crypt Veteran, The Undying, and Crypt Master at 99.
  - All of it is just for looks.
- **Players already past a level** get every gift they've passed at the end of their next run, in one note (for example "Level 35! +193 Souls for levels 2–35").
- **Tests:** `src/levels.test.ts`. The text is translated into all 8 languages; the cosmetic names stay in English, like the others.

**To ship it**
1. Run `supabase/cosmetic-rules.sql`. It adds the 11 level cosmetics, with kind `level`.
2. Run the new `cosmetic_ok` (now 11 arguments; it drops the old 10-argument one) and `sane_meta` from `supabase/schema.sql`. Then the server takes off level cloaks, auras and titles that the account's checked Souls don't reach. Either step can go first: until both run, the server just lets the level pieces through.
3. Push, and write that day's What's new entry (not before: one entry per day, never dated ahead).

**Left for later**
- Level gifts are paid at the end of a crypt run. Night Shift, Horde and Grave Shift Souls count toward the level, but their gifts wait for the next crypt run.
- No badge yet in chat, in Crypt Race lobbies or on the Night Shift and Horde boards.
