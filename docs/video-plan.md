# Video plan

Written 2026-12-11 by the video manager. Nothing here has been rendered, committed or posted. The
main session builds the videos and changes the status column.

## Update video: Dec 12

Planned 2026-12-12 for today's update, "Levels, replays and a deadlier deep" (`src/news.ts`, entry
2026-12-12). One Short, 14.6 seconds. Nothing is rendered yet. Status: `idea`.

**Working title:** They walk through walls now

**What it shows:** Phasing elites, foes getting tougher past floor 60, Miasma, replays and levels. It
leaves out the Lantern cap, the Rage rework, thralls, the Heat 5 feat and the fixes, so every beat
has one thing to show. A caption, a post or the next update video can cover those.

### The hook (first second)

Frame 0 opens on a purple-ringed Phasing elite already halfway into a wall tile, stepping toward the
hero on the other side. The compositor zooms in to 1.25x on the wall. The small kicker
**PHASING ELITES, PAST FLOOR 60** sits over the big line **They walk through walls now**. Anyone
who has played a grid game knows a wall is supposed to stop a foe, so seeing one walk through it in
the first frame is the surprise. Players also lose a trick they use (holding a doorway), so it has
tension for them as well.

### Frame rules for every beat

- 1080x1920 at 30 fps. Everything is centred on x 540. On-screen text stays between x 120 and 960, out
  of the right-hand button column.
- **ONEMORECRYPT.COM is drawn on every frame at (540, 1440)** by the compositor's `tag()` (copied
  from `out/shorts-2026-12-11/promo.html`: 44px Silkscreen, gold #F2C14E, dark stroke). It gets
  bigger on the end card but stays at y 1440.
- Labels go at y 330 (kicker at y 250). That keeps them below TikTok's top bar and well above the
  caption area that starts around y 1530. Nothing sits below y 1500 apart from game footage.
- The game footage is centred on y 880 (same as promo.html's `place()`), between the labels and the
  tag.

### Beat sheet (14.6 s)

| # | Time | On screen (picture) | On-screen text | Sound |
|---|---|---|---|---|
| 1 | 0.0–1.8 | Floor 64. A Phasing ghoul steps into a wall tile (frame 0) and out the other side (0.7 s). The hero bumps it (1.3 s), and the hit lands in purple sparks. Zoom 1.25x, easing to 1.1x. | Kicker: PHASING ELITES, PAST FLOOR 60. Big: They walk through walls now | The game's step and hit effects. Music comes in hot. |
| 2 | 1.8–3.4 | Three 0.53 s cuts, one each on floors 61, 70 and 80. The hero bumps a foe in each, and the numbers come off it. The floor number stamps in the middle with a 1.15x zoom punch on each cut. | FLOOR 61 / FLOOR 70 / FLOOR 80 (stamp). Label: Tougher every floor past 60 | A hit effect on each cut |
| 3 | 3.4–5.0 | Floor 66, five or more foes on the board, with 4 Miasma. One bump, and green numbers and green-purple puffs come up on every other foe at once. | New rare relic: Miasma. Sub-line: Each hit splashes every other foe | Hit, then the splash effects |
| 4 | 5.0–6.6 | The Endless leaderboard (stand-in, made-up names) with level badges in their frames by the names and a title under one name. The ▶ on row 1 is tapped at 0.8 s, with a 1.2x zoom punch on the button. | Tap ▶ to watch a top run | UI tap |
| 5 | 6.6–8.2 | The replay player. The 4x button is tapped and the run speeds up. At 1.0 s the floor slider jumps ahead and the label reads "Floor N of M". | 0.5x to 4x, with a floor slider | Steps playing fast |
| 6 | 8.2–9.8 | Still in the replay, a relic offer comes up with the run's pick lit, and the player is paused on it. Push in 1.15x on the lit card. | See what they picked | Relic pick effect |
| 7 | 9.8–11.6 | The results screen. The level bar fills in gold and "Level up! 59 → 60" pops (the badge turns gold at 60). | Levels 1 to 99, from your Souls | Level-up chime (the pick or feat effect) |
| 8 | 11.6–13.0 | The Crypt Hall's Levels tab, scrolling down the road: badges, cloak and aura rows, ✅ and 🔒. | A cloak, aura or title every 5 levels. Sub-line: Just for looks | Soft UI ticks |
| 9 | 13.0–14.6 | End card over a dark, blurred still of beat 1's elite in the wall. Title "One More Crypt", the day's headline and the Daily line. The address is drawn larger, still at y 1440. | Levels, replays and a deadlier deep / The Daily joins in tomorrow, #61 / Free in your browser | Music fades out (trailer-sound.mjs fades from `marks.end`) |

A new beat every 1.4 to 1.8 seconds, with a cut or a punch every 0.5 to 0.8 seconds inside beats 1, 2,
4 and 5.

**Loop (optional):** fade the last 6 frames of the end card back into beat 1's frame 0, so the
replay starts on the elite in the wall.

### Footage: how to capture each beat

**New tools (Effort M, about 300 lines in all, mostly copied):**

1. **`scripts/tiktok/update-1212.mjs`**, the take. Copy the skeleton of
   `scripts/tiktok/update-trailer.mjs`: its stand-in server route on `test.supabase.co`, the
   localStorage seeding, `stage()`, the frame clock `tick()`, `press()`, `sure()`,
   `hookSfx()`/`keepSfx()` and `marks.json` (`total`, `fps`, `sfx`, `end`). Leave out its
   `#tt-cap`/`#tt-kick` captions (the compositor draws the words). Leave out `installTag` too, as
   with `NOTAG=1` in record.mjs: the compositor draws the address. Tall only (360x640 page at 3x).
   Record the beats **in edit order, each for exactly its length**, so frame N of the take is frame N
   of the edit and the sound effects stay in sync. Also write `marks.beats` (the start of each beat),
   `marks.floors` (the stamps for beat 2) and `marks.focus` (the y of the board or button to zoom on,
   per beat).
   Run it against the stand-in dev server:
   `VITE_SUPABASE_URL=https://test.supabase.co VITE_SUPABASE_ANON_KEY=test npx vite --port 5199`, then
   `node scripts/tiktok/update-1212.mjs out/shorts-2026-12-12/update/take`.
2. **`out/shorts-2026-12-12/update/edit.html`**, the compositor. Copy
   `out/shorts-2026-12-11/promo.html`'s `tag()`, `label()`, `text()` and `place()`, and read
   `take/frames/*.jpg` 1:1 (no speed ramps, so the sound stays in sync). Draw the zoom punches from
   `marks.focus`, the floor stamps, the labels and the end card. Write the frames with the same
   `window.frame(i)` and `toDataURL` loop that `scripts/recap/make-recap.mjs` uses, into
   `update/final/frames/%05d.jpg`, and copy `marks.json` into `update/final/`.
3. **Sound:** `node scripts/tiktok/trailer-sound.mjs out/shorts-2026-12-12/update/final out/shorts-2026-12-12/update/walls-short.mp4`
   gives the title music and every in-game effect, fading out from `marks.end` (set it to 13.0).
   Then lay the voice-over on top and duck the music under it:
   `ffmpeg -i walls-short.mp4 -i vo.wav -filter_complex "[0:a]volume=0.5[m];[m][1:a]amix=inputs=2:normalize=0[a]" -map 0:v -map "[a]" -c:v copy walls-voiced.mp4`.

**Setup before any beat (in update-1212.mjs):** seed localStorage the way update-trailer.mjs does
(tutorial done, news read, every achievement earned, all heroes). Set `wardenfall:meta.earned` to
**27,373**, one Soul under level 60 (level 60 starts at 27,374 lifetime Souls, from
`LEVEL_TABLE` in `src/progression.ts`). Seed it **after** the replay log is made (see beat 4),
because that run adds Souls too.

**Beat 1, Phasing (record 54 frames).** Start a new Endless run (`#delve` → `#endless` →
`.hero-card.selected`). A new run plays under the late rules, so Phasing exists. Then, off camera:
`g = window.cryptfall.game; g.enterFloor(64); window.cryptfall.act(0, 0)`. Give the hero
`maxHp = hp = 3000` and add record.mjs's `keepAlive()` so one blow can't end the take. Clear the
foes (`g.enemies = []`). Find a straight line hero → wall → open tile: scan the 7x7 board for `P`,
`P+d` with `g.isWall()` true, and `P+2d` free. Move the hero to `P`. Spawn
`e = g.makeEnemy('ghoul', P+2d)` and set `e.elite = 'phasing'` (a walker, so `enemyAct` sends it
through walls; the renderer rings it in `#b48aff`). Then start recording. At frame 0 press Space (a
wait turn), so it steps into the wall. At frame 21 press Space again, so it steps out, next to the
hero. At frame 39 press the arrow toward it, so the hero strikes. Set `marks.focus` to the wall
tile's screen y.

**Beat 2, floors 61, 70 and 80 (3 x 16 frames).** In the same run, for each floor:
`g.enterFloor(f); window.cryptfall.act(0, 0)`, then record.mjs's `botDir()` steps every 6 frames
so a bump lands inside each cut. Push `{ t, floor }` into `marks.floors` at each cut.

**Beat 3, Miasma (48 frames).** `g.enterFloor(66)`, then
`g.relics = { ...g.relics, miasma: 4, whetstone: 6 }` (Whetstone is +1 attack a copy, so the splash
numbers are big enough to read). If the floor has fewer than five foes, top it up with
`g.makeEnemy` on free tiles, as update-trailer.mjs's deaths beat does. Walk next to a foe off camera,
then record one bump at frame 6 and let the green numbers rise (the `miasma` hit kind and its
particles are in `src/render.ts`).

**Beat 4, the board and ▶ (48 frames).** First, off camera and before seeding `earned`, make an
honest run to watch. Start an Endless run and drive it with `window.cryptfall.act(dx, dy)` (the bot
from record.mjs) and `window.cryptfall.pickRelic(0)` on each offer, with **no keepAlive, no
`enterFloor` and no relic edits**, until it dies. A replay is rebuilt from the seed and the inputs,
so any change to the game mid-run would break it. Save `{ seed: g.seed, log: g.header() + g.log }`
and its floor, kills and turns. Then `stage()` again and serve from the stand-in route:
- `/rpc/endless_board`: 8 rows with **made-up names** (reuse update-trailer.mjs's list:
  Nightgrave, Hollowmoth, PyreQueen, Rimewalker, Ashfern, Mossbell, Tallowtom, Sablecat). Row 1
  carries the bot run's real floor, kills and turns, and the rows below get lower floors. For
  badges in every frame color, set `earned` to 31,000 (level 61, gold), 12,500 (52, silver), 6,200
  (45, silver), 4,600 (42, silver), 2,100 (34, bronze), 900 (26, bronze), 450 (20, bronze) and
  120 (10, bone). Give one row `title: 'level:60'` so a title shows under a name (today's fix).
- `/rpc/replay_run`: the saved `{ seed, log }`.
- `/rest/v1/profiles?…style`: name inks, as update-trailer.mjs does.

Open `#leaderboard`, then `[data-tab="endless"]`, and wait for `.watch-btn`. Start recording, and
`click('.watch-btn[data-watch="0"]')` at frame 24.

**Beat 5, replay speed and slider (48 frames).** The player (`showReplay` in `src/replay.ts`) opens
on the bot run. Click `[data-speed="4"]` at frame 4. At frame 30, set `#rp-scrub`'s value a few
floors on and dispatch `change` (that calls `jump()`). The label `#rp-scrub-n` then reads
"Floor N of M". Leave enough of the run after the jump for beat 6's offer.

**Beat 6, the relic pick (48 frames).** Let it play at 4x until `#rp-offer` is no longer hidden,
then click `#rp-play` to pause. While paused the offer stays up with `.selected` lit. Hold on it,
and set `marks.focus` to the lit card's y. If no offer comes up within the beat, jump the slider to
the floor before a cleared floor's offer and start the beat there.

**Beat 7, level up (54 frames).** `stage()` once more, with `earned` = 27,373 seeded. Start an
Endless run and bot-play it off camera for a few floors with keepAlive, then set
`window.__mortal = true` and let it die, as record.mjs's `death` jump does. Wait for
`#overlay[data-screen="death"]` and its `.level-bar`. Scroll the overlay so `.level-bar` sits at
the page's middle. **Start recording 3 frames after the bar mounts.** Its CSS fill runs 0.35–1.45 s
and "Level up!" pops at 1.2–1.8 s (`lv-fill` and `lv-pop` in `src/style.css`), all inside the beat.
Check the bar reads 59 → 60. A run that pays more than 2,854 Souls would jump to 61, so keep the run
short.

**Beat 8, Levels road (42 frames).** From the results screen, `click('#hall')`, then
`click('.hall-tabs [data-tab="levels"]')`, both off camera. Scroll `#overlay` so `.level-road` is at
the top, then record while easing `overlay.scrollTop` down the road to the level 60 row (✅) and
the next one, level 65 (🔒, Gravewise cloak).

**Beat 9, end card (48 frames).** Drawn by the compositor over the last frame of beat 1, darkened and
blurred. The take only has to hold 48 frames of anything. trailer-sound.mjs fades the music from
`marks.end` = 13.0.

### On-screen text (humanizer pass done)

| Beat | Text |
|---|---|
| 1 | PHASING ELITES, PAST FLOOR 60 (kicker) / They walk through walls now |
| 2 | FLOOR 61, FLOOR 70, FLOOR 80 (stamps) / Tougher every floor past 60 |
| 3 | New rare relic: Miasma / Hit one, and every other foe gets hurt too |
| 4 | Tap ▶ to watch a top run |
| 5 | 0.5x to 4x, with a floor slider |
| 6 | See what they picked |
| 7 | Levels 1 to 99, from your Souls |
| 8 | A cloak, aura or title every 5 levels / Just for looks |
| 9 | One More Crypt / Levels, replays and a deadlier deep / The Daily joins in tomorrow, #61 / Free in your browser |

Beat 9's Daily line is only true on Dec 12. If it goes out later, use "The Daily has them too, from #61".

### Voice-over (17 s)

The owner's notes on the first cut (Dec 12): the Miasma shot didn't show what it does, the levels
line sounded odd, and the end card went by too fast to read. So beat 3 was re-recorded alone
(`ONLY=miasma`: one hit of 56, an 11 on each of five other foes, all in the board's lower rows), the
levels line was re-recorded, and the end card holds 2.4 s longer (`HOLD` in edit.html; 17 s in all).

Read each line as its picture comes up. The time is when the line starts and how long you have.
Plain and a little dry. The sound effects fill the gaps.

| Starts | Time | On screen | Say |
|---|---|---|---|
| 0:00.0 | 1.8 s | Elite walks through the wall | "This one walks through walls." |
| 0:01.8 | 1.6 s | Floors 62, 71, 78 | "Past sixty, they get tougher." |
| 0:03.4 | 1.6 s | Miasma splash | "There's a new relic, Miasma." |
| 0:05.0 | 1.6 s | Board, ▶ tapped | "Watch the best runs now," |
| 0:06.6 | 1.6 s | Replay at 4x, slider | "up to four times faster," |
| 0:08.2 | 1.6 s | Relic offer, pick lit | "and see what they picked." |
| 0:09.8 | 3.2 s | Level up, then the Levels road | "And now you level up, all the way to ninety-nine." |
| 0:13.0 | 4.0 s | End card | "See you in tomorrow's Daily." |

43 words in 14.6 seconds, about 3 a second. Lines 4–6 and 7–8 are one sentence each: keep going
through the commas instead of stopping. (Rewritten Dec 12 after a second humanizer pass: the first
script was a row of slogan fragments.)

Say Miasma as "my-AZ-muh".

Whole script in one go:

> This one walks through walls.
> Past sixty, they get tougher.
> There's a new relic, Miasma.
> Watch the best runs now, up to four times faster, and see what they picked.
> And now you level up, all the way to ninety-nine.
> See you in tomorrow's Daily.

### Post (humanizer pass done)

YouTube Shorts title (80 characters):

```
Past floor 60, elites can walk through walls now #roguelike #indiegame #pixelart
```

TikTok caption:

```
Past floor 60 in Endless, some elites walk straight through walls, and every floor's foes are tougher than the last. Also new today: tap ▶ on a leaderboard to watch a top run move by move, and every Soul you've ever earned now counts toward your level, up to 99 (the rewards are just for looks). The Daily switches to the new deep rules tomorrow with #61. Free in your browser at onemorecrypt.com
```

Hashtags:

```
#roguelike #indiegame #pixelart #browsergame #gamedev
```

### Checks before posting

- Facts: every claim is in the 2026-12-12 news entry. Endless past 60, Phasing and Miasma are live
  now; the Daily gets them from #61, tomorrow. Level rewards are said to be "just for looks", and
  nothing suggests they give power.
- The board in beat 4 is a mock-up with made-up names, and the run being watched is a real game
  played by the bot. No real player appears. If the owner would rather show a real top run, use
  yesterday's real board with names exactly as they're shown in public, and keep its real floor.
- No Ko-fi or other outside links in the video. It's fine for TikTok and Shorts; don't post it to
  Game Jolt or Hacker News.

## Summary

- **Where the game is (2026-12-11):** Midwinter runs until January 6, with the Twelve Gifts and
  Act III. The last two weeks brought combos and chain reactions (Dec 3), nine languages and Endless
  Heat (Dec 4), race codes and the 1,000 and 2,000 damage feats (Dec 5), the deep rebalance with
  the Sanguine Blade and stacking in Endless (Dec 9), Brightness (Dec 10) and bigger, movable phone
  arrows (Dec 11).
- **Already made (not pitched again):** every hero's Night Shift ultimate, companions, the first
  boss, Horde, about 15 "same crypt for everyone, one try" Daily memes (out/tiktok/2026-11-14 to
  2026-12-06), POV 2am, floor 1 vs 30 and floor 1 vs 150, "never pressed attack", "only one made
  it", "just one more crypt" at 3 AM (out/shorts-2026-12-11), the reaction and "hell yeah, 1st
  place" edits (out/gs, out/hy), the knight twin, themes with their music, the deep-rebalance
  update, the Death devlog, merch promos, a player's floor-270 run (out/snipey), recaps and trailers.
- **What's missing:** a how-to-play series (none exists yet), "number go up" and chain-reaction
  edits, and the December features. The Daily-meme angle has been used almost every day for a month
  and is due a rest.
- **The slate:** 15 ideas. 2 promos, 6 how-to lessons, 3 features, 2 community, 2 formats.
  The top 5 are at the end.

## Two rule problems in the current tools (fix before making anything)

1. **The address is only on the end card.** `scripts/tiktok/record.mjs` (line 146),
   `showcase.mjs` (line 120) and `themes-tiktok.mjs` (line 95) only show ONEMORECRYPT.COM on their
   end cards. The rule is every frame, at x 540, y 1440. Either send every take through a canvas
   compositor page (like `out/shorts-2026-12-11/promo.html`, whose `tag()` draws it at 540, 1440 on
   every frame), or add a fixed tag to record.mjs's overlay. **Size: S** (about 10 lines in the
   overlay CSS and HTML). Every idea below assumes this is done.
2. **The recap's tag sits at y 1490.** `scripts/recap/recap.html` `siteBadge()` puts it at y 1490
   in the tall cut. That's inside CLAUDE.md's band (y 1330 to 1530) but not at the 1440 the brief
   asks for. A one-number change; the main session decides which rule wins.

## What the research says

Most sources are practitioner guides and tool-vendor blogs, not platform data, so read them as
direction, not proof. WebFetch couldn't reach some hosts (findclout.com and howtomarketagame.com
don't resolve from this session), so those claims come from search-result summaries.

**The first second decides it**
- TikTok's own ad guidance says to get the content's point across in the first 3 seconds, and to
  pace on-screen text at 5 to 10 words a second.
  ([TikTok creative best practices](https://ads.tiktok.com/help/article/creative-best-practices))
  Its Creative Codes deck says 90% of ad recall impact comes in the first 6 seconds.
  ([TikTok Creative Codes](https://ads.tiktok.com/business/library/Creative_Codes_ENG.pdf))
- Indie guides agree: open on the most exciting moment, not a logo or title card
  ([Ziva](https://ziva.sh/blogs/tiktok-youtube-shorts-for-game-developers)). Show the result
  first and explain after ([Strayspark](https://www.strayspark.studio/blog/devlog-marketing-build-wishlists)).
  Show gameplay a stranger understands in a second: fails, chaos, satisfying loops, scale reveals.
  Menus, dialogue, tutorials and cutscenes do worse
  ([FindClout](https://findclout.com/blog/how-to-market-an-indie-game-on-tiktok)).
- Pick one feature and show only that in a 15-second video
  ([Reisenegger, Game Developer](https://www.gamedeveloper.com/business/tiktok-guide-for-indie-game-devs),
  [Game World Observer](https://gameworldobserver.com/2021/03/09/tiktok-guide-for-indie-game-devs-top-10-tips-to-make-the-tok-tik)).
  One case study explained the hook in 3 seconds and the whole game loop in 10.

**Retention first, then rewatches and shares**
- Shorts guides rank retention first (the first 1 to 2 seconds most of all), then rewatches and
  shares. They say a weak start with a small test audience stops the push early
  ([vidIQ](https://vidiq.com/blog/post/youtube-shorts-algorithm/),
  [DEV: ClipSpeed](https://dev.to/kyle_clipspeedai/youtube-shorts-algorithm-in-2026-what-actually-determines-whether-your-clip-gets-pushed-1g3g)).
  YouTube doesn't publish its weights.
- Since March 31, 2025, every start or replay of a Short counts as a view
  ([vidIQ](https://vidiq.com/blog/post/youtube-shorts-algorithm/)).
- A loop works when the last frame matches the first, the sound runs over the seam with no gap,
  and no closing caption hangs into the replay
  ([CapCut](https://www.capcut.com/create/seamless-loop-videos-continuity-techniques),
  [vidIQ on looping](https://vidiq.com/blog/post/double-youtube-watch-time-looping-shorts)).
- Length: nothing authoritative. One sample found 11 to 20 second Shorts got the most median views
  ([Quso](https://quso.ai/research/youtube-shorts-length)). TikTok's 0 to 15 second bucket shows
  5.90% engagement ([Socialinsider](https://www.socialinsider.io/blog/how-long-are-tiktok-videos/)).
  Our 10 to 15 seconds is in line with both.

**What made games like this spread**
- Escalating feedback sells "number go up": Balatro's developer is proudest of the flame when a
  hand beats the target ([GamesRadar](https://www.gamesradar.com/games/roguelike/after-winning-big-at-the-game-awards-and-taking-hours-of-our-time-in-2024-balatro-creator-reveals-their-most-productive-night-resulted-in-one-of-the-games-most-satisfying-features)).
  Its chime rises in pitch and speed with each Joker
  ([AV Club](https://www.avclub.com/balatro-hones-the-art-of-making-numbers-go-up)). Its publisher
  bet on showing people playing over trailers
  ([Jikguard on Playstack](https://jikguard.com/news/how-balatro-publisher-playstack-delivered-a-marketing-masterclass)).
- Survivors-likes took off from creator videos: Vampire Survivors from one 30-minute SplatterCat
  video ([Vice](https://www.vice.com/en/article/how-vampire-survivors-went-from-obscurity-to-27000-people-playing-at-once)),
  and Halls of Torment from an Asmongold video of about 1.3M views
  ([Gamepressure](https://www.gamepressure.com/newsroom/halls-of-torment-gained-popularity-on-steam-thanks-to-a-streamer/zd5ac4)).
- Daily games spread through spoiler-free sharing of one puzzle that's the same for everyone.
  Wordle went from 300,000 to over 2 million players in January 2022
  ([Smithsonian](https://www.smithsonianmag.com/smart-news/heres-why-the-word-game-wordle-went-viral-180979439/?linkId=149506934),
  [TechCrunch](https://techcrunch.com/2022/05/04/wordle-new-york-times-user-growth)).
- Mortal Rite reached 126M TikTok views over 253 videos by posting about every two days. Its best
  videos had high average watch time and many full watches
  ([Game Developer](https://www.gamedeveloper.com/game-platforms/this-game-used-tiktok-to-get-120m-views-60k-steam-wishlists-),
  [GameDiscoverCo](https://newsletter.gamediscover.co/p/this-game-used-tiktok-to-get-120m)).
- Bugs, glitches and before/after clips are among the best devlog posts, and native vertical edits
  beat reposts ([presskit.gg](https://presskit.gg/field-guides/tiktok-indie-game-marketing)).
  Presskit.gg calls TikTok "high variance, potentially high reward".
- Among Us grew to nearly 3M TikTok followers with a steady personality, the first 1 to 3 seconds
  front-loaded, and the community's own in-jokes
  ([Game Developer, GDC 2022](https://www.gamedeveloper.com/marketing/how-among-us-grew-to-nearly-3-million-tiktok-followers-with-metrics-personality-and-memes)).
- TikTok's gaming guide: use the game's own assets, join gaming trends, lean on humour and the
  relatable ([TikTok for Business](https://ads.tiktok.com/business/de/blog/gaming-marketers-ultimate-guide-tiktok-content)).

**Questions, comments and trends**
- A study headline says opening on a question lowers engagement
  ([Martechcube on Vista Social](https://www.martechcube.com/vista-social-ai-study-finds-question-led-video-openings-lower-engagement/)).
  I only saw the headline. The same research found brand videos with a call to action at the end
  got 11% more engagement on YouTube
  ([Vista Social](https://vistasocial.com/research/social-media-content-performance.pdf)).
  So the ideas below open on a picture and ask their question later.
- Tutorial snippets and hidden mechanics are a known gaming-Shorts format
  ([Fluxnote](https://fluxnote.io/guides/youtube-gaming-shorts-strategy-2026)).
  I found no data on whether one-tip Shorts beat other formats.
- Sound trends peak 7 to 10 days after they break; format trends last longer. The top sound for
  December 1 to 10, 2026 was Tate McRae's "Housewife"
  ([SocialPilot](https://www.socialpilot.co/blog/tiktok-trends&)). This plan uses format trends
  and the game's own music. A trending sound can be added in the TikTok app over the `-no-music`
  cut that `daily.mjs` already writes.

## The slate

Rules for every idea: ONEMORECRYPT.COM in gold Silkscreen at (540, 1440) on every frame.
Titles, labels, pictures and the hook centred on x 540. Hooks and labels go in the y 300 to 600 band,
as in `promo.html`, clear of TikTok's top bar and well above the tag. Sound is the game's own
music and effects (`showcase-sound.mjs`, or the `music.wav` that `record.mjs` takes write) unless
the idea says otherwise. Numbers shown on screen come from the take or the database, never typed in.

---

### 1. "Floor 1 hits for 3" (Promo)

**Pitch:** one hero's hits, from a 3 on floor 1 to the biggest number the build can make, with a
counter climbing at the top.

**Hook:** a single small "3" pops off a ghoul on floor 1, with "floor 1: 3 damage" over it. The
viewer knows the number has to climb, and stays to see how far (an open loop and a scale reveal).

**Beat sheet (12 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–1.0 | Floor 1, the Knight bumps a ghoul, "3" pops, zoom punch | floor 1: **3 damage** | menu pad, hit sfx |
| 1.0–2.5 | Cut to floor 20, a counter in the top band starts: "biggest hit" | biggest hit: (real) | kick enters |
| 2.5–4.0 | Floor 50, hits in the hundreds, counter rolls | floor 50 | snare and hats |
| 4.0–5.5 | Soul Forge flash: two relics fuse | fuse your relics | forge sfx |
| 5.5–7.0 | Floor 100, Sanguine Blade card slides in over the board | Sanguine Blade: attack from your health | lead arpeggio |
| 7.0–9.0 | Floor 120+, a punch on every big number | (counter only) | Abyss double-time drums |
| 9.0–10.5 | The biggest hit, freeze, number fills the frame | **1,000+** · Cataclysm (only if real) | big hit, silence |
| 10.5–12.0 | Hard cut back to the floor-1 ghoul just before the "3" (the loop seam) | how high can you go? | music carries over the cut |

**Footage:** `record.mjs`, `scene: 'crypt'`, `hero: 'knight'`, `seconds: 12`. Use `jumps` at
1.0 (floor 20), 2.5 (floor 50), 5.5 (floor 100) and 7.0 (floor 125), with growing `relics`.
The floor-100 jump: `{ sanguine: 3, heart: 5, whetstone: 6, ember: 4 }` and `hp: 299`. The jump
default of 400 is over the new 299 cap, so pass 299 to stay honest. `fuse` at 4.0. Then cut it in
a compositor page with the counter.
**New:** (a) log each damage number and its frame into `marks.json`, so the counter shows real
numbers (S). (b) Test whether a real 1,000 hit happens. If it doesn't, the freeze shows the real
top number and the Cataclysm label is dropped.

**Post:**
- Shorts title: `Floor 1 hits for 3. Watch the number. 💀 One More Crypt` (54 characters)
- TikTok: `Every relic stacks and every floor the numbers climb. How high can your build go? Free in your browser, no download: onemorecrypt.com`
- Tags: `#roguelike #pixelart #indiegame #browsergame #numbergoup`

**Why it should work:** a scale reveal and a satisfying loop, the formats FindClout names. It's
Balatro-style escalation with rising sound, one feature only (Reisenegger), and the cut back to
the first frame earns the rewatch (vidIQ, CapCut).

**Effort:** M. **Priority:** 1.

---

### 2. "One bump. Seven gone." (Promo)

**Pitch:** the combos and chain reactions from the Dec 3 update: one hit sets off fire, lightning
and spikes, and the combo count climbs with the kill sound.

**Hook:** the hero beside one foe on a crowded floor, the words "one hit." Frame 25: the bump, and
the board erupts. Chaos a stranger gets in a second.

**Beat sheet (12 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–1.0 | Hero next to a foe, a full board | one hit. | game music low |
| 1.0–2.5 | The bump; fire leaps corpse to corpse; x2, x3, x4 over the hero | (combo count) | the kill sound climbing in pitch |
| 2.5–4.0 | Lightning chains across the board | Thunderstorm | thunder, x5, x6 |
| 4.0–5.5 | Foes lured over spikes go down | x7 | spike sfx |
| 5.5–7.0 | Zoom on the board's own note: "🔥 Fire hit 6 · 🪤 Spikes hit 3 · ☠️ 7 slain" | (the game's note) | beat drop |
| 7.0–9.0 | Next floor, a bigger chain | (real combo count) | climbing kills |
| 9.0–10.5 | Freeze on the top combo number | how big can you chain it? | sting |
| 10.5–12.0 | Back to the hero next to the foe (loop) | one hit. | music over the seam |

**Footage:** `record.mjs`, `scene: 'crypt'`, floor 25 to 40, with relics for Inferno (`ember`,
`wildfire`, `bloom`) and Thunderstorm (`storm`, `conductor`).
**New:** the crypt scene sets its starting relics to `{ ember: 2, storm: 1, fang: 1 }` (record.mjs
line 328). Let it take `idea.relics` (S). A jump at 0.5 s with the relics also works today. Pick
the take with the most foes on one floor; the bot's path decides the chain, so record a few seeds.

**Post:**
- Shorts title: `One bump. Seven gone. 🔥⚡ One More Crypt` (40 characters)
- TikTok: `Fire leaps corpse to corpse, lightning chains, spikes finish the rest. Chain kills and the combo climbs. Free at onemorecrypt.com`
- Tags: `#roguelike #satisfying #pixelart #indiegame #browsergame`

**Why it should work:** emergent chaos in the first second (FindClout). Rising-pitch feedback like
Balatro's chime (AV Club), and the loop seam back to "one hit."

**Effort:** M. **Priority:** 2.

---

### 3. How to play, lesson 1: your first floor (How to play)

**Pitch:** the first of six lessons, each teaching one thing with the real controls. This one:
move, bump to strike, clear the floor, take the stairs, claim a relic.

**Hook:** a "LESSON 1/6" badge and "How to play in 12 seconds" over a ghoul two tiles from the
hero. The ghoul moves when the hero does, in the first second. A series badge gives people a reason
to follow.

**Beat sheet (12 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–1.5 | Hero and ghoul (tutorial "Strike" floor); hero steps, ghoul steps | Lesson 1: your first floor | step sfx |
| 1.5–3.0 | A finger taps the tile next to the hero; a keycap strip shows ↑←↓→ / WASD | 📱 swipe or tap a tile · ⌨️ arrows or WASD | taps |
| 3.0–5.0 | Hero walks into the ghoul, damage number, kill | walk into a foe to strike | hit, kill |
| 5.0–7.0 | "Descend" floor: two ghouls slain, the stairs unseal and glow | slay every foe... | stairs chime |
| 7.0–8.5 | Hero steps on the stairs | ...then take the stairs | descend whoosh |
| 8.5–10.5 | Relic offer: three cards, the finger picks one | claim a relic. they stack. | card sfx |
| 10.5–12.0 | The hero's look changes with the relic | next: red tiles mean danger | music out over the tag |

**Footage:** the real tutorial floors from `src/tutorial.ts` (`TUTORIAL[0]` Strike and
`TUTORIAL[2]` Descend), filmed tall, then the relic offer (`showOffers: true`).
**New:** (a) `scene: 'stage'` in record.mjs: start a game with `Game.stage(scene)` from a tutorial
step or a hand-made floor, with a scripted list of inputs (M). (b) An input overlay: record.mjs logs
each input and its frame into `marks.json`. The compositor draws a finger ghost on the tapped
tile, or a lit keycap, using the hero positions that CLEAN marks already have (S).
These two tools also serve lessons 2 and 5 and idea 15.

**Post:**
- Shorts title: `How to play One More Crypt in 12 seconds (lesson 1)` (51 characters)
- TikTok: `Lesson 1 of 6: move, bump into foes to strike, clear the floor, take the stairs, pick a relic. That's the whole game. Free in your browser: onemorecrypt.com`
- Tags: `#howtoplay #roguelike #pixelart #indiegame #browsergame`

**Why it should work:** one feature per video (Reisenegger), the whole loop in 10 seconds, and a
tutorial-snippet format (Fluxnote). FindClout warns that tutorials do badly when they look like
menus, so this is all board and movement, no text screens.

**Effort:** M (the tools), then S for each later lesson. **Priority:** 4.

---

### 4. How to play, lesson 2: red tiles mean danger (How to play)

**Pitch:** archers and bosses aim first. Step off the red tiles before they fire.

**Hook:** a line of tiles flashes red straight through the hero: "an arrow is coming." Danger in
the first frame.

**Beat sheet (12 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–1.0 | Red line through the hero (tutorial "Dodge" floor) | red tiles = an arrow is coming | warning tone |
| 1.0–3.0 | Archer at the end of the line, drawing | archers aim first | creak |
| 3.0–4.5 | Finger swipe; the hero steps out; the arrow flies past | step out of the line | whoosh |
| 4.5–6.0 | Hero closes in and strikes | then hunt it down | hit, kill |
| 6.0–8.0 | A boss floor: the Lich's or Plague Abbot's aim tiles | bosses aim too | boss sting |
| 8.0–10.0 | The board's edge glows red; red marks on two foes; the line under the board says who and how much | red edge = they could finish you next turn | heartbeat |
| 10.0–12.0 | Hero steps back, the glow fades | next: relics stack | music |

**Footage:** `scene: 'stage'` (built for lesson 1) with `TUTORIAL[1]`. A boss beat from
`record.mjs` crypt `jumps: [{ floor: 15 }]` (the Lich). The danger glow (Dec 3) needs a staged
floor with two foes beside a low-health hero.

**Post:**
- Shorts title: `Red tiles mean danger (lesson 2) · One More Crypt` (49 characters)
- TikTok: `Lesson 2: archers and bosses aim before they fire. Red tiles show where. Step off them. And when the board's edge glows red, back off. onemorecrypt.com`
- Tags: `#howtoplay #roguelike #pixelart #indiegame #gamingtips`

**Why it should work:** one rule, a picture a stranger reads at once, and it builds the series.

**Effort:** S (after lesson 1's tools). **Priority:** 8.

---

### 5. How to play, lesson 3: relics stack, and your hero changes (How to play)

**Pitch:** a glow-up. A plain hero gains one relic a beat, and their weapon, armour, crown and
aura change each time. In the middle, the stacking rule: two Vampire Fangs heal for 2.

**Hook:** the plain Knight, big in the middle, "0 relics." The glow-up promise holds the eye.

**Beat sheet (12 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–1.0 | Plain Knight, large, centred | 0 relics | menu pad |
| 1.0–2.0 | +1 relic: flaming blade | Ember Brand | card + pop |
| 2.0–3.0 | +1: frozen blade glints | Frost Sigil | pop (higher) |
| 3.0–4.0 | +1: armour and shield | (relic name) | pop (higher) |
| 4.0–5.0 | +1: crown or horns | (relic name) | pop (higher) |
| 5.0–7.0 | Two Vampire Fang cards stack into "x2"; a heal of 2 pops | they stack: 2 Fangs heal for 2 | coin stack |
| 7.0–8.5 | +1: cloak colour and aura | (relic name) | pop |
| 8.5–10.5 | The finished hero in a real run, fighting | every relic changes your hero | kick in |
| 10.5–12.0 | Back to the plain Knight (loop) | next: the Soul Forge | music over the seam |

**Footage:** `scripts/heroes.html` (under `npm run dev`) draws every relic look from
`src/hero.ts`. Use the real relic names that go with each look.
**New:** a short Playwright script that renders the hero with a relic set per beat to PNG frames
for the compositor (S). The run beat comes from `record.mjs` crypt with the same relics.

**Post:**
- Shorts title: `Every relic changes your hero (lesson 3) · One More Crypt` (57 characters)
- TikTok: `Lesson 3: relics stack (two Vampire Fangs heal for 2) and every one changes how your hero looks. Build yours free at onemorecrypt.com`
- Tags: `#glowup #roguelike #pixelart #indiegame #howtoplay`

**Why it should work:** a satisfying build-up with a clear payoff and a loop. It's the game's own
art (TikTok's gaming guide), and one rule per video.

**Effort:** S–M. **Priority:** 7.

---

### 6. How to play, lesson 4: the Soul Forge (How to play)

**Pitch:** beat a boss, then on the next floor fuse two relics into a stronger one. From floor 21,
fuse two fused relics into an ascended one.

**Hook:** two relic icons slam together in a white flash, "two relics → one." Result first,
explanation after (Strayspark).

**Beat sheet (14 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–1.0 | The fusion flash | two relics → one | forge hit |
| 1.0–3.0 | A boss falls on floor 5 | a boss waits every 5th floor | boss music, kill |
| 3.0–5.0 | Next floor: the hero walks onto the Soul Forge | the next floor has the Soul Forge | step, ember crackle |
| 5.0–7.0 | Two relic cards chosen (finger, or F on desktop) | pick two of your relics | card sfx |
| 7.0–9.0 | The fusion plays | (fused relic's real name) | the theme's forge sound |
| 9.0–11.0 | The fused relic at work on a floor | (one line from its description) | hits |
| 11.0–13.0 | A glimpse of an ascended relic | from floor 21: fuse two fused relics | choir sting |
| 13.0–14.0 | Hero walks on | next: beating Death | music out |

**Footage:** `record.mjs` crypt with `fuse: { a, b, out, name, at }` (it already exists), and
`showcase.mjs` `ONLY=daily CLEAN=1` for the Forge walk-on. `showcase-sound.mjs` gives the forge
sound. Fused and ascended names come from `src/relics.ts`. Nothing new to build.

**Post:**
- Shorts title: `How the Soul Forge works (lesson 4) · One More Crypt` (52 characters)
- TikTok: `Lesson 4: beat a boss, and the next floor has the Soul Forge. Fuse two relics into one stronger one. From floor 21, fuse fused relics. onemorecrypt.com`
- Tags: `#howtoplay #roguelike #pixelart #indiegame #gamingtips`

**Why it should work:** a strong visual hook (the flash), then one mechanic, taught in order.

**Effort:** S. **Priority:** 9.

---

### 7. How to play, lesson 5: how to beat Death (How to play)

**Pitch:** Death waits in a corner with a countdown, then walks at you through walls, and nothing
stops his touch. The only way out: clear the floor and take the stairs. The video ends on the
escape.

**Hook:** Death in the far corner, his countdown ticking "3…", and "He walks through walls." Dread
in one frame. The escape at the end is the payoff.

**Beat sheet (12.5 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–1.0 | Death waiting, countdown | he walks through walls | toll |
| 1.0–2.5 | Wide: the floor, the foes, Death in his corner | from floor 60 in the Daily (150 in Endless) | heartbeat |
| 2.5–4.0 | Countdown hits 0, he rises and passes through a wall | nothing stops his touch | Death's rise |
| 4.0–6.0 | Hero cuts down the last foes | clear the floor... | hits |
| 6.0–8.0 | Stairs unseal; tap the stairs (or Enter) and the hero walks there on their own | ...then tap the stairs | stairs chime, steps |
| 8.0–10.0 | Hero racing, Death one tile behind | (no words) | music rising |
| 10.0–11.0 | Hero on the stairs, freeze, Death's hand inches away | made it. | silence, then descend |
| 11.0–12.5 | Endless: linger 60 turns on a floor and his warning comes early | don't linger | low drone, tag |

**Footage:** `record.mjs` crypt, `jumps: [{ at: 0, floor: 152, death: true }]`. The Daily number is
`HUNT_REAPER_FLOOR` = 60, Endless is `REAPER_FLOOR` = 150 (`src/game.ts`).
**New:** an `escape: true` option. Today, once Death is called and the floor is clear, the bot
walks straight into him (record.mjs). With `escape`, it uses the auto-walk to the stairs instead (S).
Record a few seeds and keep a take where the escape is close.

**Post:**
- Shorts title: `How to escape Death (lesson 5) · One More Crypt` (47 characters)
- TikTok: `Lesson 5: past floor 60 in the Daily (150 in Endless) Death comes for you, through walls. You can't fight him. Clear the floor and take the stairs. onemorecrypt.com`
- Tags: `#howtoplay #roguelike #pixelart #indiegame #grimreaper`

**Why it should work:** an open loop (will he make it?) paid off in the last seconds, real tension,
one rule.

**Effort:** M. **Priority:** 6.

---

### 8. How to play, lesson 6: surviving the Night Shift (How to play)

**Pitch:** the Night Shift's controls in one go. Stick (or WASD) to move, 💨 dash (Space), relics
fight on their own, the ultimate (Ult button, or E) once 140 kills fill the meter, and dawn at
20:00.

**Hook:** the graveyard packed with hundreds of the dead, "your relics do the fighting." Scale in
the first frame.

**Beat sheet (12 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–1.0 | The crowd closing in | your relics do the fighting | Night Shift music |
| 1.0–3.0 | Stick drawn under the hero (phone), keycaps (desktop) | 📱 stick to move · ⌨️ WASD | footsteps |
| 3.0–4.5 | Dash through a gap | 💨 dash · Space | dash sfx |
| 4.5–6.5 | Relics orbit and fire on their own | relics fight on their own | hits |
| 6.5–8.5 | Ultimate meter fills (boss kill jumps it) | 140 kills fill your ultimate (a boss counts 25) | meter rising |
| 8.5–10.5 | Ult: the Mage's Meteor | Ult · E | meteor, screen flash |
| 10.5–12.0 | The clock at the top heading to 20:00 | survive till dawn | music out |

**Footage:** `record.mjs` `scene: 'night'`, `hero: 'mage'`, `ultAt: 8.5`, `t: 560`. The facts are
from `src/nightshift.ts` (`ULT_KILLS` = 140, a boss counts 25, `DAWN` = 1200, i.e. 20:00) and the
on-screen hint in `src/nightshift-ui.ts` (line 221).
**New:** the stick and keycap overlay in the compositor (the same tool as lesson 1).
The ultimates have been promos already, so this one teaches and doesn't sell the Meteor.

**Post:**
- Shorts title: `How to survive the Night Shift (lesson 6) · One More Crypt` (58 characters)
- TikTok: `Lesson 6: move, dash, and let your relics fight. 140 kills charge your ultimate. Last till dawn. Free at onemorecrypt.com`
- Tags: `#survivorslike #howtoplay #pixelart #indiegame #browsergame`

**Why it should work:** survivors-likes spread on screen-filling spectacle (Vampire Survivors,
Halls of Torment), and this puts their controls in one clip.

**Effort:** S. **Priority:** 10.

---

### 9. "Your thumbs, your arrows" (Features: Dec 11 and Dec 10)

**Pitch:** the newest update. On phones the arrows come in Normal, Large or Huge, on the left,
middle or right. Plus Brightness, from Normal up to Brightest.

**Hook:** the on-screen arrows pop from Normal to Huge in one beat, "thumbs too big? not anymore."
Relatable and comic (TikTok's gaming guide: humour and the relatable).

**Beat sheet (12 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–1.0 | Arrows pop to Huge | thumbs too big? not anymore | pop |
| 1.0–3.0 | Normal → Large → Huge, one a beat | Normal · Large · Huge | three clicks |
| 3.0–5.0 | Arrows slide left → middle → right | left · middle · right | swipes |
| 5.0–6.5 | The pause menu, both settings there | in Settings, or pause mid-run | menu blip |
| 6.5–8.5 | Brightness steps up; the crypt lightens | new: Brightness | rising tone |
| 8.5–10.5 | A run played on Huge arrows, on the right | (no words) | game music |
| 10.5–12.0 | The hero clears a floor | free in your phone's browser | stairs chime |

**Footage:** `record.mjs` hides the phone controls and re-centres the board, so this needs a small
new script (S–M). Open ⚙️ Settings, step the arrow size and side (`stepPad` in `src/main.ts`) and
Brightness, then play a few floors with the arrows showing. Honest points: the Abyss stays as dark
as ever, and the arrow settings also change the arrows on your isle.

**Post:**
- Shorts title: `Big thumbs? Make the arrows Huge. 📱 One More Crypt` (50 characters)
- TikTok: `New today: on phones and tablets, make the arrows Normal, Large or Huge and put them left, middle or right. Plus a Brightness setting. onemorecrypt.com`
- Tags: `#mobilegaming #roguelike #pixelart #indiegame #gameupdate`

**Why it should work:** "here's what's new" update posts are one of Among Us's five content
types, the joke is relatable, and the update is fresh this week.

**Effort:** S–M. **Priority:** 11.

---

### 10. "12 gifts in 12 seconds" (Features, Midwinter, until January 6)

**Pitch:** the Twelve Gifts of Midwinter, one per second, on the hero. Finish a run on any day of
Midwinter, in any mode, to open the next one.

**Hook:** a gift box bursts open, "12 days. 12 gifts. 12 seconds." The video's length is the
hook, and a new beat lands every second.

**Beat sheet (13 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–1.0 | Box opens over the snowy crypt | 12 days. 12 gifts. 12 seconds. | sleigh bells (the game's Midwinter music) |
| 1.0 | Gift 1: 150 Souls | 1 · 150 Souls | coin |
| 2.0 | Gift 2: the Twelfth Night cloak on the hero | 2 · Twelfth Night | chime |
| 3.0 | Gift 3: 200 Souls | 3 | coin |
| 4.0 | Gift 4: the Gift Bow on the hero's head | 4 · Gift Bow | chime |
| 5.0 | Gift 5: 250 Souls | 5 | coin |
| 6.0 | Gift 6: the Silent Night aura | 6 · Silent Night | chime |
| 7.0 | Gift 7: 300 Souls | 7 | coin |
| 8.0 | Gift 8: the First Hearth cloak | 8 · First Hearth | chime |
| 9.0 | Gift 9: 400 Souls | 9 | coin |
| 10.0 | Gift 10: the Candle Wreath | 10 · Candle Wreath | chime |
| 11.0 | Gift 11: 500 Souls | 11 | coin |
| 12.0–13.0 | Gift 12: the Twelfth Crown, and the title Keeper of Midwinter | 12 · The Twelfth Crown · just for looks | choir sting, tag |

**Footage:** the gift list is `MIDWINTER_GIFTS` in `src/progression.ts`, with names from the same
file. Each gift already shows on the hero before it opens.
**New:** a script that seeds `meta.midwinter.opened` to each count and captures the gift track and
the hero preview (M). `AT=` from record.mjs can set a Midwinter date. Say "just for looks" on
screen: the cosmetics give no power. Post soon; it needs twelve days of play before Midwinter
ends on January 6.

**Post:**
- Shorts title: `12 gifts of Midwinter in 12 seconds 🎁 One More Crypt` (52 characters)
- TikTok: `Finish a run on any day of Midwinter to open the next gift: Souls, two cloaks, a bow, an aura, a wreath, and the Twelfth Crown on day 12. Just for looks. Until Jan 6 at onemorecrypt.com`
- Tags: `#christmas #12daysofchristmas #pixelart #indiegame #roguelike`

**Why it should work:** a beat every second keeps the eye (the 1 to 2 second rule). The countdown
gives people a reason to watch to gift 12, and the seasonal tie-in rides a format trend rather than a
short-lived sound (SocialPilot). It also gives a reason to play more than one day.

**Effort:** M. **Priority:** 3 (time-limited).

---

### 11. "It speaks your language now" (Features, Dec 4)

**Pitch:** the title and board in nine languages, one a beat.

**Hook:** "One More Crypt" with its menu in Español, swapping to Português by the next beat.
Viewers who speak one of them see their own language at once.

**Beat sheet (12 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–1.2 | Title screen, Español | Español | title music |
| 1.2–2.4 | Português | Português | beat |
| 2.4–3.6 | Français | Français | beat |
| 3.6–4.8 | Deutsch | Deutsch | beat |
| 4.8–6.0 | Italiano | Italiano | beat |
| 6.0–7.2 | Polski | Polski | beat |
| 7.2–8.4 | Türkçe | Türkçe | beat |
| 8.4–9.6 | Bahasa Indonesia | Bahasa Indonesia | beat |
| 9.6–10.8 | English, a relic offer in play | + English | beat |
| 10.8–12.0 | Gameplay | starts in your device's language | music out |

**Footage:** **new** script (S–M): set the language in ⚙️ Settings (Language), capture the title,
and a relic offer for the last beat. Honest: menus, board, relics, foes, heroes, How to play and the
results are translated. The story and Wardrobe item names are still English, so show only translated
screens and don't claim "fully translated".

**Post:**
- Shorts title: `One More Crypt now speaks 9 languages 🌍` (39 characters)
- TikTok: `Español, Português, Français, Deutsch, Italiano, Polski, Türkçe, Bahasa Indonesia and English. It starts in your device's language. Free at onemorecrypt.com`
- Tags: `#indiegame #roguelike #pixelart #juegosgratis #jogosgratis`

**Why it should work:** one beat per language holds the rhythm, and it opens the game to audiences
the English-only posts can't reach.

**Effort:** S–M. **Priority:** 12.

---

### 12. "Guess how deep #1 got" (Community and daily)

**Pitch:** last night's Daily, told as a guessing game. How many played (real count), everyone
falling, then the deepest run's floors flicking by on a counter that slows, then the reveal.

**Hook:** the real count, "Last night N of you got the same crypt", over every hero walking in
together (the recap's floor-1 shot). It's a picture first, with the question at 1.5 s, since
question openings may cost engagement (Vista Social).

**Beat sheet (12 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–1.5 | Every run together on floor 1 | last night **N** of you got the same crypt | toll |
| 1.5–3.0 | The fall past a grave for each player | guess how deep #1 got 👇 | low drone |
| 3.0–5.0 | The deepest run's replay, floors flicking, a counter rolling | floor 10… 20… | ticking |
| 5.0–8.0 | Faster, the Abyss, Death rising | (counter) | drums |
| 8.0–10.0 | The counter slows | … | heartbeat |
| 10.0–11.0 | "Floor ??" held | ?? | silence |
| 11.0–12.0 | The real floor | floor **(real)** · today's crypt is open | sting, tag |

**Footage:** `scripts/recap/fetch-data.mjs` then `build-data.mjs` give `data.json` with the runs
and `deepLog`. Replay the deepest run the way `scripts/promo/make-promo.mjs` does. Draw it in a
compositor page (M). Show no player names. The #1 name may be shown only as it appears on the public
leaderboard, but "#1" alone is safer. This is not the nightly recap, which stays exactly 10 seconds.

**Post:**
- Shorts title: `Same crypt for everyone. Guess how deep #1 got 👇` (48 characters)
- TikTok: `Everyone got the same crypt yesterday and one try. Guess the deepest floor before the end 👇 Today's crypt is open: onemorecrypt.com`
- Tags: `#dailychallenge #roguelike #pixelart #indiegame #guessinggame`

**Why it should work:** the same-for-everyone daily is what spread Wordle. An open loop paid off in
the last second earns retention and comments, and it can be remade every night from real data.

**Effort:** M. **Priority:** 13 (after the Daily memes have rested a week).

---

### 13. "Beat my ghost" (Community, Dec 5 race codes)

**Pitch:** every Endless run finished signed in has a race code. The game's own account posts one
of its runs' codes and dares viewers to race it in ⚔️ Crypt Race.

**Hook:** a ghost hero running beside yours, with the code big in the top band: "beat my ghost:
CODE". A direct, playable challenge.

**Beat sheet (12 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–1.0 | Ghost and hero side by side, the code | beat my ghost: **CODE** | race horn |
| 1.0–3.0 | Results: "More from this run" and the Copy button | every Endless run has a race code | click |
| 3.0–5.0 | ⚔️ Crypt Race, the code typed in | type it in Crypt Race | typing |
| 5.0–8.0 | The race: two runs through the same crypt | same crypt, same seed | race music |
| 8.0–10.0 | The ghost a floor ahead | (floor gap, real) | tension |
| 10.0–12.0 | Freeze, the code again | comment your floor 👇 | sting, tag |

**Footage:** `showcase.mjs` `ONLY=race CLEAN=1` (the stand-in rival "Bonepicker" is a made-up
name). **New:** capture the code box and the "More from this run" screen (S). Use a real code
only from a real run by the game's own account, never a player's, and check it works before
posting.

**Post:**
- Shorts title: `Can you beat my ghost? Race code inside 👻 One More Crypt` (56 characters)
- TikTok: `Every Endless run has a race code now. Type mine into ⚔️ Crypt Race and race my real run, move for move. Comment your floor 👇 onemorecrypt.com`
- Tags: `#challenge #roguelike #pixelart #indiegame #browsergame`

**Why it should work:** a dare people can act on in the app, and the call to action is at the end,
where it's said to help (Vista Social).

**Effort:** M. **Priority:** 14.

---

### 14. "Pick one" (Formats and memes)

**Pitch:** freeze on a real relic offer deep in a run: three cards and the build so far. "You get
ONE." Count down, show the pick, then the next floor shows whether it paid off. It could be a
weekly series.

**Hook:** a big hit for half a second, then a freeze on three cards with "floor 40. you get ONE."
Picture first, then the decision.

**Beat sheet (12 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–0.7 | A big hit on the last foe | (none) | hit |
| 0.7–1.5 | Freeze on the three-card offer | floor 40. you get **ONE.** | record scratch |
| 1.5–2.5 | Card 1 zooms, its real one-liner | 1 · (relic text) | card |
| 2.5–3.5 | Card 2 | 2 · (relic text) | card |
| 3.5–4.5 | Card 3 | 3 · (relic text) | card |
| 4.5–6.0 | The build strip | your build so far | low pad |
| 6.0–7.0 | 3, 2, 1 | comment 1, 2 or 3 👇 | ticks |
| 7.0–8.0 | The pick lights up | (the pick) | chime |
| 8.0–11.0 | Next floor: what it does | (real effect) | game music |
| 11.0–12.0 | Back to the frozen offer (loop) | would you? | seam |

**Footage:** `record.mjs` crypt with `showOffers: true` and the build set through a jump (or
`idea.relics` once that exists). Freeze and zoom in a compositor page (S). The relic text comes
from `src/relics.ts` `desc()`. Choose offers where the right pick isn't obvious.

**Post:**
- Shorts title: `Floor 40. You get ONE relic. Which? 👇 One More Crypt` (52 characters)
- TikTok: `Three relics, one pick, a whole run riding on it. Comment 1, 2 or 3 before the reveal 👇 Free at onemorecrypt.com`
- Tags: `#roguelike #wouldyourather #pixelart #indiegame #browsergame`

**Why it should work:** a real decision draws comments and replays to check the cards. It opens on
a picture rather than a question, and it can repeat cheaply.

**Effort:** S–M. **Priority:** 5.

---

### 15. "5 things the crypt never tells you" (Formats and memes)

**Pitch:** five real hidden mechanics, one every two seconds, with a big number counting down.

**Hook:** a cracked wall crumbles into a glowing vault, with "#5" in the top band. A secret in the
first frame.

**Beat sheet (12 s)**

| t (s) | On screen | Words | Sound |
| --- | --- | --- | --- |
| 0.0–2.0 | Bump a cracked wall twice, a vault opens | #5 bump cracked walls twice: a secret vault | crumble, chime |
| 2.0–4.0 | A foe follows the hero over spikes and takes the hit | #4 spikes hurt foes too | spike |
| 4.0–6.0 | Burning Depths: a foe lured into lava | #3 lure them into lava | sizzle |
| 6.0–8.0 | Floor clear, tap the stairs, the hero walks there | #2 tap the stairs, your hero walks | steps |
| 8.0–10.0 | Low health: "🔥 Rest instead" on the relic screen | #1 low? rest instead of a relic | fire crackle |
| 10.0–12.0 | Back to the cracked wall (loop) | which did you know? | seam, tag |

**Footage:** each one is real: cracked walls, spikes and Rest are in `src/howto.ts`, lava in the
Burning Depths in its zone list, and the auto-walk in the Dec 3 news. Use `scene: 'stage'` (from
lesson 1) for hand-made floors: a cracked wall, spikes between hero and foe, a lava floor. The rest
screen is `#rest` on the relic offer.

**Post:**
- Shorts title: `5 things One More Crypt never tells you 💀` (41 characters)
- TikTok: `Cracked walls hide vaults, spikes and lava hit foes too, the stairs walk you there, and resting can beat a relic. Which did you know? onemorecrypt.com`
- Tags: `#gamingtips #roguelike #pixelart #indiegame #hiddensecrets`

**Why it should work:** hidden-mechanics snippets are a known gaming-Shorts format (Fluxnote).
There's a fresh payoff every 2 seconds, and "which did you know?" invites comments.

**Effort:** M. **Priority:** 15.

---

## Make these first

1. **Floor 1 hits for 3** (idea 1): the strongest scroll-stopper. It shows Dec 5 and Dec 9's
   features and loops.
2. **One bump. Seven gone.** (idea 2): chain-reaction spectacle with rising sound, from the
   Dec 3 combos.
3. **12 gifts in 12 seconds** (idea 10): time-limited. It needs twelve days of play before
   January 6, so post it soon.
4. **How to play, lesson 1** (idea 3): starts the series. Its two tools (a staged scene and an
   input overlay) unlock lessons 2 and 5 and idea 15.
5. **Pick one** (idea 14): cheap to make, draws comments, and can repeat weekly.

Before any of them: put the address on every frame (the first rule problem above).

## All ideas

| Idea | Type | Effort | Priority | Status |
| --- | --- | --- | --- | --- |
| 1. Floor 1 hits for 3 | Promo | M | 1 | idea |
| 2. One bump. Seven gone. | Promo | M | 2 | idea |
| 3. Lesson 1: your first floor | How to play | M | 4 | idea |
| 4. Lesson 2: red tiles mean danger | How to play | S | 8 | idea |
| 5. Lesson 3: relics stack, your hero changes | How to play | S–M | 7 | idea |
| 6. Lesson 4: the Soul Forge | How to play | S | 9 | idea |
| 7. Lesson 5: how to beat Death | How to play | M | 6 | idea |
| 8. Lesson 6: surviving the Night Shift | How to play | S | 10 | idea |
| 9. Your thumbs, your arrows | Features | S–M | 11 | idea |
| 10. 12 gifts in 12 seconds | Features | M | 3 | idea |
| 11. It speaks your language now | Features | S–M | 12 | idea |
| 12. Guess how deep #1 got | Community and daily | M | 13 | idea |
| 13. Beat my ghost | Community and daily | M | 14 | idea |
| 14. Pick one | Formats and memes | S–M | 5 | idea |
| 15. 5 things the crypt never tells you | Formats and memes | M | 15 | idea |
| Update video: Dec 12, They walk through walls now | Features and updates | M | today | idea |

## New tools these ideas need

| Tool | For | Size |
| --- | --- | --- |
| The address at (540, 1440) on every frame of record.mjs, showcase.mjs and themes-tiktok.mjs takes (or route all through a compositor) | all | S |
| `idea.relics` for the crypt scene (record.mjs line 328 hard-codes them) | 1, 2, 14 | S |
| Log each damage number and its frame into marks.json | 1 | S |
| `scene: 'stage'`: a `Game.stage()` floor (tutorial or hand-made) with scripted inputs | 3, 4, 15 | M |
| Input overlay: log inputs into marks.json; draw finger, stick or keycaps in the compositor | 3, 4, 8 | S |
| `escape: true`: after Death rises, the bot takes the stairs instead of walking into him | 7 | S |
| Hero-look frames from scripts/heroes.html, one relic set per beat | 5 | S |
| Settings capture with the phone arrows showing | 9 | S–M |
| Language capture | 11 | S–M |
| Twelve Gifts capture (seed `meta.midwinter.opened`, date via `AT=`) | 10 | M |
| Race-code screen capture | 13 | S |
