# Backlog

Ideas parked for future updates. Not started unless noted.

## Endless gets easy and samey after about floor 50–80 (from Noi, Discord, Dec 2026)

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
