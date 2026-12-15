// What's new: patch notes players can read from the title screen, one entry per day,
// newest first.
//
// Each day gets a headline, a list of what's different and, if any, the bugs fixed, written
// for players (what they'll notice, not how it was built), each line starting with an emoji.
// A day only shows from its `date` (Central Time), so something that switches on later, like a
// season, can be written ahead and stays hidden until its day. One entry per date.

export type NewsGo = 'horde' | 'story' | 'howto' | 'settings' | 'wardrobe' | 'endless' | 'daily';

export interface NewsDay {
  /** The day it went live (YYYY-MM-DD, Central Time); hidden before then. Unique. */
  date: string;
  /** The day's headline. */
  title: string;
  /** What's different, a line each, each starting with an emoji. */
  notes: string[];
  /** Bugs fixed that players would notice, shown as a quieter line underneath. */
  fixes?: string[];
  /** Places to go and try it, shown under the notes. */
  go?: NewsGo[];
}

export const NEWS: NewsDay[] = [
  {
    date: '2026-12-15',
    title: 'The Salt Caves open',
    notes: [
      "🧂 The Salt Caves on the Frozen Mere now let you in. Walking into the door did nothing, so Pip's Rime-Salt quest couldn't be finished. If you've taken it, head back to the west shore. Thanks to Jomotaku for asking about it in chat.",
      "🏮 Picking up a relic you already had through a forged one used to count the forged copies twice, so the stack jumped by more than one. Now it goes up by one. This is live in Endless and the story, and in the Daily from #64. The Soul Lantern's card also says now that max HP stops at 299, and it only counts the HP you actually got. Thanks to Sabre for spotting both.",
    ],
    go: ['story'],
  },
  {
    date: '2026-12-14',
    title: 'Win the beanie',
    notes: [
      "🧢 A giveaway: one black embroidered One More Crypt beanie from the merch shop, sent free to the winner. Tap Win the beanie near the top of the title screen to enter. Entering is 1 entry, each Daily you finish from today to December 24 is another, and so is each new player you bring with your invite link once they finish a run. It's free, buying merch adds nothing, and you need a chosen name (no email needed). You have to be 13 or older (under 18 with a parent's or guardian's OK) and live somewhere the shop ships to. The winner is drawn on December 25 and shown in the game. Full rules are linked from the giveaway screen.",
      "📲 On a phone, a small bar at the top of the title now offers to install the game, so it opens from your home screen like an app. Tap ✕ and it stays away for two weeks.",
    ],
    go: ['daily'],
  },
  {
    date: '2026-12-12',
    title: 'Levels, replays and a deadlier deep',
    notes: [
      "⭐ Player levels, 1 to 99, from all the Souls you've ever earned. A bar fills on the results screen, your level shows by your name on the boards, and the new Levels tab in your Crypt Hall shows the road: Souls at every level, a cloak or aura at 5, 15, 25 and on up, a title every 10th and a new badge frame every 20th. Level 99 takes over a million Souls.",
      "▶️ Watch the best runs: tap ▶ on a row of yesterday's Daily, any Endless board or yesterday's Horde to watch that run move by move, at 0.5x to 4x, with pause, step and a floor slider. Each relic offer shows what was picked. Today's Daily can't be watched until it's over.",
      "♾️ Endless gets tough sooner: past floor 60 (not 100) foes grow tougher every floor, and it compounds, so no build outruns them for good. Expect your deepest runs to end a few dozen floors earlier, to foes as well as Death. New Endless runs only.",
      "👻 Past floor 60, elites can be Phasing: they walk straight through walls, so a doorway won't hold them back.",
      "🏮 The Soul Lantern now stops growing at +30 max HP per copy in a run (it still heals you every 6 kills).",
      "🪓 The Barbarian's Rage now counts the share of your health that's missing, so it works with a big health pool, and it holds at its height for 3 turns after you're hit instead of fading as soon as you heal.",
      "🧟 Thralls hit for a fifth of your attack (or their old amount, if more) with a tenth of your max HP, so the Necromancer's army still counts deep down.",
      "☁️ New rare relic, Miasma: each hit you land also deals 5% of its damage to every other foe on the floor, up to 20% with 4 copies.",
      "🔥 Reach floor 100 on Heat 5 for the Thin Blood, Thick Skull feat, 1,500 Souls and the Slag Helm.",
      "🎵 One More Crypt is on TikTok: short clips of runs and what's new. Tap TikTok at the bottom of the title screen.",
      "🫗 The Soul Forge can now melt a relic, once a forge. Your max HP goes back to what it would be without that relic, then you take one of up to three relics of the same rarity, or nothing. A glass-cannon run no longer has to carry an Iron Heart it never wanted. Stiefl suggested this on Discord. It's in Endless and the story now, and the Daily from #61.",
      "⚔️ Live races are easier to get into. When someone waits in the open Crypt Race, everyone online gets a small pop-up to join, even mid-run (a Daily or Endless run stays saved for after). In the lobby you can invite anyone online by name, or tap Play while you wait: your place is kept and you're called the moment someone joins. Turn the pop-ups off in Settings. With reminders on, tick Races in your profile to get a phone alert when someone is waiting.",
      "📅 The Daily joins in from tomorrow's crypt, #61: relics that grow with every copy stack without limit, past floor 60 Hunt foes grow tougher every floor and hit harder, and the thrall, Rage, Lantern and Miasma changes apply. Expect scores a little different from before. Today's Daily keeps the old rules.",
    ],
    fixes: [
      "⚒️ Six forged relics still described their old effects after the recent relic changes: Dragonheart, Dracolich, Berserker's Oath, Death's Wager, Eternal Flame and Immortal Heart. Their cards now say what they really do. They already worked the new way, so no run played differently. Thanks to Sabre for the report.",
      "🔮 The Mage can now cast Magic Missile at the Bell Tolls boss. The arena had left it out, so the Mage could only hit up close.",
      "🧱 Opening a secret wall or breaking a bone pile no longer reshuffles the floor around it or moves the wall candles.",
      "🏷️ On the leaderboards a player's title now sits under their name, so it isn't cut off beside it.",
      "📏 On phones, long names on the leaderboards no longer end in \"...\" and hide the level badge: the kills and time take two short lines, so names get more room, and the badge always shows.",
      "📱 The first time you open the Android app, it now asks whether you've played before, so you can sign in before your first run instead of starting as a guest.",
    ],
    go: ['endless'],
  },
  {
    date: '2026-12-11',
    title: 'Arrows your way',
    notes: [
      "🎮 On phones and tablets you can now make the on-screen arrows bigger (Normal, Large or Huge) and put them on the left, in the middle or on the right. Find both in Settings, or in the pause menu mid-run. They change the arrows on your isle too.",
    ],
    go: ['settings'],
  },
  {
    date: '2026-12-10',
    title: 'Turn up the light',
    notes: [
      "☀️ New Brightness setting, in Settings and the pause menu: Normal, Bright, Brighter or Brightest. Each step thins the dark over the board and lights up the whole crypt, for screens where it looks too dark. The Abyss stays as dark as ever.",
    ],
    fixes: [
      "❄️ Breaking a bone pile no longer makes the Midwinter snow, holly and other floor decorations jump around across the board.",
    ],
    go: ['settings'],
  },
  {
    date: '2026-12-09',
    title: 'The deep, rebalanced',
    notes: [
      "🕳️ The Abyss no longer hits harder the more max HP you have. Past floor 30 each foe hit deals 1 more for every floor deeper (2 in the Daily), so a big health pool keeps you alive instead of making every blow bigger.",
      "❤️ Max HP now goes up to 299, not 99. Any max HP past that heals you instead of going to waste.",
      "🗡️ New rare relic, the Sanguine Blade: +1 attack for every 5 max HP you have, per copy, but each attack costs you 2 HP (never below 1). Made for tank builds.",
      "🐉 Wyrm Scale now takes 10% off each hit per copy when that's more than its 1 per copy, so it still counts when foes hit for dozens.",
      "🩸 Blood Pact now wakes at a quarter of your max HP (4 HP at least), not only at 4 HP, so it can switch on when foes hit hard.",
      "📜 Heretic's Codex is only ever yours by choice: chests, vaults and the Black Tome no longer hand it over. While you hold it, offers can still show the commons your rares need: Frost Sigil for Glacial Shatter, Ember Brand for Wildfire, Storm Rune for Iron Conductor.",
      "🕯️ The Votive Candle now heals after the Hellfire Pact's sting when you enter a floor, so it can make it good.",
      "📅 All of this applies to new runs in Endless, the story and Crypt Race from today, and to the Daily and the Horde from tomorrow's crypt. Runs already started keep the old rules.",
      "♾️ Endless relics stack: the ones that grow with every copy (Whetstone, Storm Rune, Ember Brand, Vampire Fang, the Wisp Lantern, the Sanguine Blade and more) have no limit any more, so the deep keeps offering real choices instead of only Abyssal Edge or Soul Tithe. Relics that would break past their limit, like Frost Sigil, Mirror Shield and Bone Dice, keep it. Once you hold as many relics as the old limits allowed (usually around floor 60–75), each offer's last place is an Abyss boon, so Soul Tithe is still there.",
      "👹 Endless foes past floor 100 grow 5% tougher every floor, and hit a little harder too, so a stronger build clears faster and gets deeper before Death. Bosses don't change. New Endless runs only.",
      "👕 The merch launch code is back: FIRSTFLOOR takes 15% off for the first 10 orders, until the end of the year. Tap the 👕 at the top of the title and the button puts the code in for you.",
    ],
    go: ['endless'],
  },
  {
    date: '2026-12-05',
    title: 'Death grows impatient',
    notes: [
      "☠️ Endless: linger on a floor far longer than any fight needs (60 turns, 80 on a boss floor) and Death comes for you early, with a warning 10 turns out. The Leech Ring now only heals while foes remain, so pacing a cleared floor no longer refills your health.",
      "👕 One More Crypt merch is here: embroidered tees, hoodies, hats and beanies, and a pixel skull sticker. Every order helps keep the crypt open, free and with no ads. Tap the 👕 at the top of the title, or visit shop.onemorecrypt.com.",
      "💥 Two new feats for the giant numbers late in Endless: Cataclysm for 1,000 damage in one hit (500 Souls) and World Ender for 2,000 (1,000 Souls). Each is a title to wear too.",
      "👻 Race the ghost you want: every Endless run you finish signed in now has a race code, shown under More from this run with a Copy button. Type a code into ⚔️ Crypt Race to race that exact run. If you've set a rival, Crypt Race has a button to race their deepest run, and every player's Crypt Hall (open one from a leaderboard) has a Race their ghost button.",
    ],
    fixes: [
      '🔊 On iPhone, the "Tap anywhere for music" note now goes away after your first tap, so it no longer sits over the move arrows, and the music starts more reliably.',
      "👑 The Necromancer's crown for raising 10 dead in one run (now called the Raiser's Crown) can be worn once earned. It shared a name tag with the Night Shift's Bone Crown, so the Wardrobe wouldn't put it on. The Barbarian's War Paint had the same clash with the Horde's Warpaint Band and is fixed too.",
      "😇 The Paladin's Halo now floats above your head as a glowing ring of light, with a glint running round it, in the crypt, the story and the Wardrobe. It used to sit flat on top of the hood.",
      '🗺️ In the story, on a short phone screen (or with the first-visit tip showing), the map now shrinks to fit so the down arrow is never cut off the bottom, and the arrows are a little smaller on short screens.',
      "⚡ Smoother late floors, especially on slower computers: the faded boards behind the page now hold still while you play (they were running whole games of their own behind yours), the lighting costs half as much to draw, and a chain reaction can't bury the board any more. Old damage numbers clear away as soon as you move, and there's a cap on how much text and sparks show at once. Effects also keep their real speed when the frame rate dips, instead of dragging on in slow motion.",
      '🚶 Walking in the story is smoother: hold a key and the hero walks at an even pace from the first step (no pause, no stutter), glides between squares instead of lurching, and no longer shimmers as they move. Walking into a sign or a person while holding a key stops there, and no longer closes what just opened.',
      '👻 Racing a ghost: fall early and choose See the result now, and the ghost is now judged on how far its whole run would have gone in the race, not on the floor it had reached at that moment.',
      "💀 The Halo of Skulls now looks the same in the Wardrobe and the Ossuary as in the crypt: its three skulls circle your head in the Wardrobe preview, and the shop picture shows them too.",
    ],
    go: ['endless'],
  },
  {
    date: '2026-12-04',
    title: 'The crypt speaks eight new languages',
    notes: [
      "🌍 One More Crypt now comes in Español, Português, Français, Deutsch, Italiano, Polski, Türkçe and Bahasa Indonesia. It starts in your device's language when it's one of these, and you can switch any time in ⚙️ Settings, under Language. The menus, the board, relics, foes, heroes, How to play and the results are translated. The story, the Wardrobe's item names and a few deeper menus are still in English for now.",
      "💬 Call someone in the crypt chat with @ and their name: names pop up as you type, or tap a name and pick @ Mention. If they're playing, a note pops up at the top of their screen; if not, they're told the next time they open the game, and with reminders on their phone gets a notification too (untick Chat in your profile's reminders to stop those). Messages that mention you are marked in gold.",
      "🔥 Endless Heat, for players who've outgrown Endless: reach floor 150 and Heat 1 opens on the hero screen. Each level adds a rule on top of the last (tougher foes, Death from floor 100, more elites, harder hits, then halved healing), pays 20% more Souls, and goes on its own 🔥 Heat leaderboard under Endless. Reach floor 100 on a Heat to open the next.",
      "🏆 The leaderboards now show what the top places win when a board closes. New: finish in the top 10% of a Daily (with at least 20 players) for 60 Souls and the Gilded Delver title, and after 10 of those, the Gilded Diadem to wear. Each week's 🔥 Heat board pays its top 3 too, with the Cinder Crown and the Heatbearer title for first.",
      "🔔 After a good run in your first few days, the results screen asks whether you'd like a reminder when tomorrow's crypt opens. Not now puts it away.",
      '🔤 The pixel lettering no longer drops letters from "fi": "first" was showing as "Arst".',
      "🔒 Playing as a guest and choosing Continue with email now adds the email to the account you're playing on, so your name and runs stay yours. Signed in with email somewhere new and found your guest name taken? The name screen now explains how to get it back.",
    ],
    go: ['endless', 'settings'],
  },
  {
    date: '2026-12-03',
    title: 'Quicker floors, combos, and a dressed-up isle',
    notes: [
      '👣 Once a floor is clear, tap the stairs (or press Enter) and your hero walks there on their own, the safe way round. Touch anything to stop.',
      '⚡ The relic screen opens and settles faster, so picking your next relic keeps the run moving.',
      '💥 Combos: kill foes close together and a growing x2, x3, x4 pops over your hero, with a kill sound that climbs higher the longer the chain.',
      '🔊 Hits, steps and kills now sound a little different each time, so a long run never gets samey.',
      "🪦 The title has a new look: the heroes now fight in a moonlit graveyard, in front of the crypt's door, and on a computer the whole graveyard stands around the menu.",
      '🧯 Big chain-reaction turns are easier to follow: fewer sparks and rings, one damage number per foe, one combo count, and a short note on the board says what went off ("🔥 Fire hit 6 · 🪤 Spikes hit 3 · ☠️ 7 slain").',
      "☠️ No more mystery deaths: when the foes beside you could finish you next turn, the board's edge glows red, they get red marks, and the line under the board says who and for how much.",
      '🔦 When you fall, whatever struck the last blow is picked out in the light with its name, and the death screen shows how you fell: your last few turns, your health dropping, and why (a Swift foe striking twice, two foes at once, an explosive one bursting).',
      '🔓 Enough Souls for a new hero? After your Daily, the hero you can free steps forward: one tap frees them, and one more takes them straight into Endless. The Souls line on the results now says what each hero does, too.',
      "🟢 A green dot by a player's name on the leaderboards means they're playing right now. Rather not show? Turn off \"Show when I'm online\" in Settings.",
      '🎨 Your isle has a new 🎨 Looks tab: lay the whole isle in Autumn Hollow, Midwinter Snow, Ashfields, Moonlit Meadow, Bloodbloom or Glowmoss. Try one on before you buy, and switch back and forth for free once it\'s yours.',
      '🪧 Name your isle: the name goes up on a sign by the jetty, for you and anyone who visits.',
      '🏠 Inside each house, the new 🎨 Room tab changes its wallpaper (seven, from Birchwood to a Night Sky), its floor (flagstones, chequers, red carpet, moss and more) and the paint on its roof outside.',
      "🗡️ Already played today's Daily? The Daily results film now has a Delve deeper button: one tap opens Endless, Horde, the Night Shift or a Crypt Race.",
      '🌳 New things to build: a Weeping Willow, Grave Crystals, String Lights, a Raven Perch, an Old Well and a Hay Cart outside, and a Telescope and a Writing Desk for inside.',
    ],
    go: ['daily', 'endless'],
  },
  {
    date: '2026-12-01',
    title: "Yesterday's results, as a film",
    notes: [
      "🎬 New near the top of the title: Yesterday's results. Watch the day before's Daily as a short film: everyone walking into the crypt in their own look, where each of you fell, the deepest five and the longest streaks. A new one every night when the crypt resets, upright on a phone and widescreen on a computer.",
      '🔒 The box for the code in your save-progress email now takes the whole code, however many digits it has. Thanks for the report!',
    ],
    fixes: [
      '💾 Players with lots of progress had stopped saving it to their account, so another device (or a cleared browser) would have brought back an older save. It saves again: just open the game once and it catches up.',
      "📤 A finished Daily could miss the leaderboard if the upload hit a snag (a sign-in that needed refreshing, say). It now waits and tries again when you're back online or open the game, while that Daily can still be posted.",
      '✨ Opening the game no longer flashes the run screen or makes the title jump as it loads: it appears whole, in one go.',
    ],
  },
  {
    date: '2026-11-29',
    title: 'A smoother relic screen',
    notes: [
      '✨ The relic screen after a cleared floor now opens smoothly: its heading settles into place instead of stretching onto two lines and shoving the cards up and down.',
    ],
  },
  {
    date: '2026-11-28',
    title: 'The Daily turns into a hunt',
    notes: [
      '☠️ Death now comes for you from floor 60 in the Daily, not 150, and his countdown shrinks faster the deeper you go. A great run is a tense chase to the finish, over in about twenty minutes instead of an hour.',
      '⚔️ Past floor 30 in the Daily, the crypt fights back: foes grow much tougher with every floor, hit harder, and more and more of them are elites. A strong build can no longer just wait for a floor to clear itself.',
      '♾️ Endless is unchanged: Death still waits until floor 150 for anyone who wants the long haul.',
    ],
    go: ['daily'],
  },
  {
    date: '2026-11-27',
    title: 'Midwinter, and Act III: The Long Night',
    notes: [
      '❄️ Midwinter is here until January 6. Snow is falling on Gravesend for the first time in four hundred years, and over the menus too.',
      '📖 Act III of the story, The Long Night: something under everything is knocking, three times a night, very politely. Four quests and two side quests take you to the Frozen Mere, a new place south of the village, deeper than ever (floors 11 to 20), with the Midwinter Guest waiting at the bottom and a choice to make at the end of the longest night. Its biggest moments play out as short animated scenes. Finish Act II to begin.',
      '🎁 The Twelve Gifts of Midwinter: finish a run on any day of Midwinter, in any mode, to open the next of twelve gifts. Souls, two cloaks, a gift bow, a candle wreath, the Silent Night aura, and on the twelfth day the Twelfth Crown and the title Keeper of Midwinter.',
      '🎄 Every crypt is dressed for the season: snow on the walls, icicles, holly, and red candles in holly wreaths.',
      '🎶 Sleigh bells in the crypt\'s music while Midwinter lasts.',
      '👀 Each of the Twelve Gifts shows how it looks on your hero before you open it.',
      '✨ The Crypt Keeper now gives every player the Keeper\'s Favour aura after their first run. Played before? It\'s waiting for you on the title screen.',
      '🎨 Most of the emoji left in the menus are now the game\'s own pixel icons: gifts, medals, crowns, coins, flames, ghosts, potions, dice and more, so every screen matches the crypt.',
      '💬 Chat messages older than today now show their date (or "Yesterday") next to the time.',
      '🔒 Saving your progress with an email now works even when the email\'s button opens a different browser: the email has a 6-digit code, and the game has a box to type it in.',
      '📱 Added to an iPhone home screen, the menus now stay clear of the notch and status bar, so the top buttons can be tapped again.',
      '💡 The first time you open the Ossuary, Wardrobe, Hall, Grimoire, leaderboards, the Hollow and other screens, a short tip says what each one is for.',
      '🔓 After a run, under the Souls you earned, the results now show what they can buy next in the Ossuary (a new hero or an Endless relic), or how many more you need. Tap it to go straight there.',
      '🏆 A trophy button at the top of the title screen opens the leaderboards in one tap.',
      '🏛️ Winter cloaks, headwear, auras and Hall pieces are in the Ossuary, this season only. The Midwinter Mantle is yours just for playing a run.',
      '✨ Act III\'s own rewards, never sold: the Rimewalker, the Hearthkeeper and Harold\'s Scarf cloaks, the Crown of Rime, Pip\'s Earmuffs, the Beacon Fire and Long Night auras, and six titles.',
    ],
    fixes: [
      '🔙 On phones with a notch or status bar, the Back button no longer sits on top of each screen\'s title.',
      '💡 A screen\'s first-visit tip no longer flashes on screens that keep refreshing, like a Crypt Race lobby.',
    ],
    go: ['story', 'daily'],
  },
  {
    date: '2026-11-25',
    title: 'A Guide, and Android testers can join again',
    notes: [
      '📚 A new Guide at onemorecrypt.com/guide: how to play, every mode and hero, all 52 relics, every Soul Forge fusion and combo, in one page you can read anywhere. Tap Guide at the bottom of the title screen.',
      '🤖 The link to join the Android app test now opens a page with a Join button. Before, it showed a "no permission" page to anyone not already in the group. If that stopped you, the "testers needed" link on the title screen will get you in now.',
    ],
  },
  {
    date: '2026-11-24',
    title: 'No moving blind',
    notes: [
      '⛏️ When you cross into a new zone and the depth map plays, your hero now waits for it to finish instead of moving unseen underneath. Thanks to the player in the Discord who spotted it.',
    ],
  },
  {
    date: '2026-11-22',
    title: 'Every theme has its own music, and a streak flame',
    notes: [
      '👻 Racing a ghost now picks a recorded run near your own level, a little past your best Endless floor, so the race is close instead of a blowout either way.',
      '💬 On your phone, a new Message button beside Copy result opens your texts with your result and a link ready to send, so you can dare a friend in two taps.',
      '🕯️ Your Daily streak now burns as a little candle in the top-left corner of the title screen. It grows taller and changes colour the longer your streak runs, and glows red while today\'s Daily is still waiting. Tap it to see your Grave Wards and the next streak reward.',
      '🎼 Each theme now plays the crypt\'s music in its own style: a slow drone and a distant bell in Ashen, a music box in Frostbound, a harpsichord and organ in Crimson Court, an oud and frame drums in the Gilded Tomb, bubbles and a whale\'s call in Sunken Ruins, anvils in the Infernal Forge, an eerie flute in Witchwood, a soft choir in the Astral Observatory and synthwave in the Neon Tomb. It still builds as you go deeper.',
      '🔥 The Soul Forge fuses relics in each theme\'s voice too, from shattering ice to an anvil blow to a laser drop. Turn Theme music off in Settings to keep the classic sound with any theme.',
      '🎨 Opening the theme list in Settings no longer switches you back to Classic.',
      '🪦 The lament that plays when you fall is in your theme\'s style too.',
      '✨ When a floor is cleared, the Reroll and Rest buttons now arrive with the relic cards instead of popping in after them.',
      '🔤 A newly fused relic\'s name now appears in your theme\'s lettering from the start, instead of switching over when its card comes up.',
    ],
    go: ['settings'],
  },
  {
    date: '2026-11-21',
    title: 'Five more themes',
    notes: [
      '🎨 Five new themes, each its own crypt: Sunken Ruins (wet stone, kelp and rising bubbles), Infernal Forge (black iron split by seams of lava, with embers), Witchwood (roots, toadstools and fireflies), Astral Observatory (navy marble, brass star charts and twinkling stars) and Neon Tomb (glowing grid lines, tube-lit walls and neon rain).',
      '⚙️ Themes now pick from a dropdown in Settings that shows each one in its own colours and lettering, and the title screen points you to them until you\'ve had a look.',
      '🃏 Relic cards now flip up all together, so with the Ferryman\'s Coin you see all four choices at once.',
    ],
    go: ['settings'],
  },
  {
    date: '2026-11-20',
    title: 'Deaths, light and a deeper descent',
    notes: [
      '💀 Every foe now dies its own way: skeletons collapse into a heap of bones, wraiths and other spirits drift apart upward, bats spiral down, ghouls and the drowned melt into a puddle, imps burst into flame, and brutes, hounds and monks topple over with a thud.',
      '🕯️ Foes and your hero now cast longer shadows away from wall candles and your own light, and walls beside lava glow with its heat.',
      '🧍 Your hero breathes while waiting, their cloak stirs, and the light they carry flickers.',
      '⛏️ Crossing into a new zone now cuts to the depth map: your hero drops down the shaft to the new zone and its name rises underneath.',
      '📷 Copy result and Share image now sit right under your run on the results screen.',
    ],
  },
  {
    date: '2026-11-19',
    title: 'Themes, depths, name styles and a daily world boss',
    notes: [
      '🎨 Reskin the whole game in Settings with one of five new themes, each its own crypt: Ashen (rubble, ash and falling cinders), Verdigris (mossy cobbles, hanging vines and spores), Frostbound (ice walls, icicles and snow), Crimson Court (marble floors, velvet walls and rose petals) and Gilded Tomb (sandstone, carved walls and gold dust).',
      '🕯️ Each theme also brings its own candle flames, lettering, logo, button frames and board border, and the menus get their own drifting particles. Classic is still there if you want it back.',
      '🔔 The Bell Tolls is now a daily world boss: a new boss rises at midnight Central and stays up all day, so you can fight it whenever you play. Every hit lands on one shared health bar, and when it falls everyone who fought it that day earns the next Bell-Breaker reward, even if they join after it has fallen.',
      '⛏️ After a run, see how deep you went: a cross-section of the crypt with your hero where they fell, your best and today\'s deepest run beside it. The crypt now has five named depths: The Shallows, The Deep, The Underdeep, Death\'s Reach and The Bottomless. Tap Share image to post it.',
      '🖋️ Style your name on the leaderboards: 12 inks earned by playing Dailies and reaching each depth, and 9 effects (Drip, Glow, Flame, Frost, Embers, Haunted, Shadow, Starfall and Gilded) earned by streaks, world bosses, depth and winning a Daily. Tap your name at the top of the title screen to pick your ink, effect and title. You start with everything your past runs have earned.',
      '🗺️ The title screen now shows how deep you went: your deepest descent before today\'s Daily, then today\'s run in the Daily card, with Copy result and Share image right under it.',
      '👑 Yesterday\'s Daily champion now stands on the title screen for everyone: their hero in their own cloak, headwear and aura, their name in its style, their title and how deep they went. Tap them to visit their Hall.',
      '💬 Chat now plays a small ping when someone else posts, so you know without opening it. Mute sound in Settings to silence it.',
      '🧹 The More menu is tidier: the day\'s bounties, the Weekly Trial, Seven Nights and the rest now fold away under one Challenges bar, which shows what\'s left at a glance. Crypt Race has its own crossed-swords icon.',
      '👗 The Wardrobe is tidier: headwear, cloaks, auras, companions, trails and finishers each fold into their own dropdown that shows what you\'re wearing, with the pieces you own listed first.',
    ],
    fixes: ['🪦 The results now say you were slain by "an" Ember Imp, not "a".'],
    go: ['settings'],
  },
  {
    date: '2026-11-17',
    title: 'Pixel icons and relics you can see',
    notes: [
      '🎨 The menus and the bar above the crypt now use hand-drawn pixel icons instead of emoji, so they match the rest of the game.',
      '🔥 Foes set ablaze by Ember Brand and the other fire relics now visibly burn: flames lick up from their feet, taller the longer they have left to burn, with embers and smoke.',
      '🛡️ More relics now show when they work: the Plague Mask hangs a green haze round you and puffs it onto foes, Thorned Mail spikes back at whoever hits you, frozen foes shatter into shards, Vampire Fang draws a red stream from the slain, and the Echo Bell and Twin Blade cut a second, violet slash.',
      '🎲 A lucky Bone Dice hit throws a little die off the foe, the Mirror Shield shows a small shield over your head for each block left, and Blood Pact pulses red when it wakes.',
      '💀 Cursed relics now mark you: dark wisps rise off the Cursed Crown, the Blood Moon washes you red, and the Glass Skull leaves hairline cracks.',
    ],
    fixes: ['🕯️ The Vespers Candles aura now shows its green haze and the candles circling behind your hero.', '🚪 In a private window or on a first visit, going back to the title after a run no longer closes the game.'],
  },
  {
    date: '2026-11-16',
    title: 'The story: Act II ends',
    go: ['story'],
    notes: [
      '🔔 Act II of the story now has its ending. Three new quests from Brother Ambrose take you down the Bell Shaft: find who has been ringing the bells, hold the Ringing Chamber while the lost hymn is rung, and face the Plague Abbot in his garden. One choice along the way is yours to make.',
      '⚒️ A new side quest from Pip, Bell Metal, once the Bell Shaft is open: he wants to cast Gravesend a bell that only tells the time.',
      '🎁 New story-only rewards: three cloaks (the Bell-Rope Cloak, the Abbot\'s Cope, the Founder\'s Apron), two auras (Three Notes, The Silent Bell) and four titles.',
      '🧑‍🌾 Villagers are out in the lanes of Gravesend. Walk into one to hear what they think. More of them come out once the bells are quiet.',
      '🕯️ Homes look lived in: rugs, candles on the walls, moonlight through the window and cobwebs in the corners.',
      '🗺️ The quest log has a map showing where you are and where a quest is waiting.',
      '🎬 Each quest opens with a title card, and ends with its rewards laid out.',
      '🚪 Going in and out of buildings in the world is no longer an instant cut: the view closes in on your hero at the door and opens again on the other side. Roads to the next place dip through black.',
      '🎭 Conversations in the story now play out over the scene they happen in, with bigger portraits, each speaker in their own colour, and lines that spell themselves out. Tap once to finish a line, again to move on.',
      '👻 The runs playing behind the menus are calmer: slower, softer in colour and without the white hit flashes, so they are easier on the eyes. With reduced motion turned on they now hold still.',
    ],
  },
  {
    date: '2026-11-15',
    title: 'Live chat, race prizes and a random hero',
    go: ['wardrobe'],
    notes: [
      '🌿 Crypt Race has prizes: racing earns Laurels (3 for a win against players, 1 for finishing a race, 1 for beating a ghost), and Laurels unlock two new kinds of cosmetic found nowhere else.',
      '💨 Trails follow your hero as they walk: Dust Kick, Ember Step, Lightning Stride and Starfall. Finishers change how the foes you slay burst apart: Gold Burst, Bat Swarm, Soul-Fire and Victory Lap. Wear them from the Wardrobe; they show in every mode.',
      '📜 Two race titles to earn: Quickfoot at 10 Laurels and The Unoutrun at 100. The full prize ladder is on the Crypt Race screen.',
      '⚒️ In the Soul Forge, a fused relic\'s name now glides up onto its card along with the relic, instead of fading out and popping back in.',
      '🥇 New prizes for the Daily Descent podium, worn from the Wardrobe and only ever won there: 1st gets Crowning Blow, where every foe you slay leaves a little gold crown. 2nd gets Quicksilver, silver afterimages of your hero. 3rd gets Bronze Bell, a ripple of bronze with every step. Win three Dailies for the Royal Procession: a red carpet under your feet.',
      '👑 Yesterday\'s Daily champion is named on everyone\'s title screen, and heralded as each player enters today\'s crypt.',
      '🎲 Every Crypt Race now deals a random hero, the same for every racer, with every relic in play, so no one\'s own unlocks decide the race. The countdown tells you who you\'re playing.',
      '💬 Live chat: tap 💬 at the top of the title screen, or in the corner of the Crypt Race lobby, the results and the other menus, to talk with everyone in the crypt. On a computer it can stay open while you play. The 💬 button bobs while someone is typing, and the chat shows who. Choose a name and finish a run to post; swearing, links and spam are blocked, and tapping a name mutes that player for you.',
    ],
    fixes: ['⚔️ Joining the open Crypt Race no longer fails with an error.', '🏁 Rival boards in a race no longer cut names short or cover the list of foes.'],
  },
  {
    date: '2026-11-14',
    title: 'Crypt Race: live races against other players',
    go: ['daily'],
    notes: [
      '⚔️ Crypt Race: live races against other players. Tap Crypt Race on the title screen, then Join a race, and you land in the open lobby with whoever else is waiting. The button shows how many are waiting. Ready up when you want to go: the race starts when everyone there is ready, or straight away once four are in. Up to four of you race the same crypt, each watching the others\' runs on small boards. Deepest floor in five minutes wins.',
      '👻 Nobody around? Race a ghost: a real player\'s recorded run, played back beside you. You can also open a private room for a friend. Races are their own runs: not saved, not on the leaderboards, and they pay Souls at the end.',
      '🧹 The results screen is much shorter: your run, what it earned, tomorrow\'s Daily and your streak, and where to go next all fit on one screen. The rest is folded under "More from this run".',
      '🏅 Feats and unlocks from a run are listed on the results instead of popping up over them.',
      '✨ Your hero now has a thin pale rim, so they are easier to pick out on dark stone, and the Harvest leaves on the floor are quieter.',
      '🔤 Tips, sub-headings and the captions under buttons use the easier-to-read lettering.',
      '🎨 Every death now takes the whole screen with it: black and white when Death claims you, blood red for a blade, burning orange in lava, sick green in the plague, a white-out for a blast, a trap snapping shut on spikes, the dark closing round an arrow, and a red throb for a boss.',
      '📺 The title screen shows the game being played: the runs behind it are brighter, and a Live line says which hero you are watching and how deep they are.',
      '👆 The tutorial\'s first ghoul stands closer, and if you wait, your hero takes the first step for you.',
    ],
  },
  {
    date: '2026-11-13',
    title: 'Heavier hits, companions, gifts and the Soul Pyre',
    go: ['endless', 'wardrobe'],
    notes: [
      '💥 Hits land harder in the crypt: struck foes are knocked back, every kill holds the world still for a blink, and so does a blow that hurts you.',
      '🔢 Damage numbers are bigger than words like BLOCK and RISE, and pop-ups that used to land on top of each other now stack in a tidy column.',
      '🪜 Your hero walks down into the stairs when you descend.',
      '❤️ The health bar jolts when you are hurt and shows what the hit took before it drains. Floor, attack and kills are larger and jump when they change.',
      '🖥️ On a computer, a new panel under your health lists the foes left on the floor, with their health and how hard they hit.',
      '💀 Death looms on floor 150 and below: he is larger, a pool of shadow follows him and swallows the candlelight, and the dark closes in with a heartbeat as he nears.',
      '⏳ A countdown at the top of the board shows how long until Death rises, and the open stairs blaze gold while he walks.',
      '🌑 The floors where Death walks are darker and colder, so the deep feels deep.',
      '⚰️ If Death catches you, his scythe sweeps, the colour drains from the crypt, and the board holds a moment before your results.',
      '⚒️ The Soul Forge finishes better: the new relic glides out of the light onto its card, which now arrives whole, glows in the relic\'s own colour and shows the relic twice as large.',
      '🏷️ A fused relic\'s name is easier to read in the burst, and what it counts as is shown as tidy chips. Feat banners wait until you close the card.',
      '👥 Bring a friend pays more: when a friend you invite finishes their first run, you both get 500 Souls, a random companion and the Kindred Cloak. Every friend pays again.',
      '🦇 Four new companions to find by bringing friends: the Belfry Bat, Cinder Imp, Lost Wisp and Watchful Eye. Choose who follows you in the Wardrobe.',
      '☠️ Every way to die now has its own ending on the board: run through, shot, burned in lava, impaled on spikes, blown apart, taken by the plague, or broken by a boss.',
      '🛒 Companions are for sale in the Ossuary, under Cosmetics: eight to collect for Souls, from the Tame Ghoul to the Pocket Lich. Pick who follows you in the Wardrobe.',
      '🎲 In Endless you can now pay Souls to reroll the relics on offer: 100 Souls the first time, doubling with each reroll in that run.',
      '🎁 Send a friend a gift: in the Ossuary\'s new Gifts tab, pick any cloak, headwear, aura or companion it sells and send it to another player by name. If they already own it, they get half its price in Souls.',
      '🔥 The Soul Pyre is lit: everyone feeds one fire in the Ossuary. Fill it with 500,000 Souls before the month ends and everyone who gave 1,000 or more gets the Pyre Hound. New titles for giving: Kindler, Pyre-Keeper and Soulburner.',
      '🥇 The reward screen for finishing 1st in a Daily now mentions the gold glow your Crypt Champion title gets. Thanks to Seabastin for the report!',
    ],
  },
  {
    date: '2026-11-11',
    title: 'One More Crypt is coming to Android',
    notes: [
      '📱 One More Crypt is coming to the Google Play Store. Got an Android phone? Help test the app for 14 days: tap Android testers needed at the bottom of the title screen. Same game, and your progress carries over.',
    ],
  },
  {
    date: '2026-11-09',
    title: 'A quicker start for new players, and more life on screen',
    notes: [
      '👆 The tutorial is now three short steps, and a pointer shows your very first move.',
      '🎁 After your first run, tomorrow\'s gift is the first thing you see.',
      '✨ More life on screen: every hero takes a turn fighting off the dead under the title, each with their own attack, relics fly to your relic row when you claim them, heroes and foes lean into every strike, your hero blinks, and your results count up as the floors drop in.',
      '🌀 Soul Forge fusions look grander: each relic sweeps its own colour across the whole screen as the pair spin together.',
    ],
    fixes: ['🎬 The heroes under the title now keep taking turns on computers set to reduce motion, instead of standing still.'],
  },
  {
    date: '2026-11-07',
    title: 'Night Shift: choose your hero, ultimates, Night Ranks, and a tighter night',
    notes: [
      '🌙 Before each night, choose your hero and your companion. Your picks are remembered, so Start is still one tap.',
      '⚔️ Every hero now brings their own weapon to the night: the Knight\'s Bulwark, the Rogue\'s Shadow Knives, the Necromancer\'s Bone Legion, the Paladin\'s Holy Nova, the Ranger\'s Arrow Rain, the Mage\'s Arcane Orb, the Barbarian\'s Ground Slam and the Bell-Ringer\'s Great Toll. Each has its own Soul Forge fusion.',
      '🏅 Night Ranks: everything you put down counts toward the next rank, and ranks open new companions, the helper relics and new gear. Your past nights already count.',
      '🎬 Finish your first daily and a short clip shows what else waits in the crypt: Endless, Horde, the Night Shift and Story.',
      '📋 Copy your result is back where you can see it: right under your numbers when a run ends, and on the title screen for today\'s finished daily.',
      '⚡ Every hero has an ultimate in the Night Shift: fill the meter by putting down the dead, then unleash it with the gold button or E. Last Stand, Shadow Dance, Army of the Dead, Divine Light, Hail of Arrows, Meteor, Berserk and Doom Toll, each with its own big moment on screen and its own sound.',
      '🌙 A tighter Night Shift: bosses rise every minute and a half, two at a time from the tenth minute, the new dead arrive sooner, the Night Mother rises at 15 minutes and dawn breaks at 20.',
      '🎨 Every relic, fusion, boon, blessing and pact has a new hand-made pixel-art icon instead of an emoji.',
      '🗡️ Companion gear at the Night Shrine: Companion\'s Blade, War Banner, Old Bond, Helper\'s Charm and Oathstone, each opening at a Night Rank.',
      '🤝 Night Shift companions, hounds, spectral knights and thralls now roam the ground around you and fight there, instead of crowding at your side.',
      '👤 Spectral Knights are now pale ghosts, so you can always tell them from yourself.',
    ],
    fixes: ['🔍 The Night Shift no longer zooms out when your row of relics grows onto a new line.', '📏 The Night Shift\'s field stays full size however many relics you carry: they sit in one row you can swipe.', '⚡ No more lightning buzzing on and on while you choose a relic in the Night Shift.'],
  },
  {
    date: '2026-11-06',
    title: 'Companions in the Night Shift, a calmer title screen, and links straight into a mode',
    notes: [
      '🤝 Night Shift companions: choose another hero to walk the night with you. The Ranger shoots, the Mage casts, the Knight holds the dead off you, the Necromancer raises thralls, and more. Level-ups now and then make them stronger. Change who it is at the Night Shrine.',
      '🗿 Three new Night Shift relics that fight beside you: the Thrall Totem, the Crypt Hound and the Spectral Knight, each with its own fusion.',
      '🕯️ The title screen is now just today\'s crypt, Delve deeper (Endless, Horde and the Night Shift) and Story. Everything else is under More.',
      '🔗 Share a link that opens one mode directly, each with its own preview: onemorecrypt.com/daily, /endless, /horde or /night.',
      '🔥 On the relic screen, Rest now sits apart from the relics and asks for a second tap, so a slip no longer costs you a relic. When your health is low it still takes one tap.',
      '❤ Rest now says when you are already at full health.',
      '🔒 A privacy policy is now linked from Settings and the title screen.',
    ],
    fixes: ['💨 The Night Shift\'s dash button now lights back up when the dash is ready.'],
  },
  {
    date: '2026-11-05',
    title: 'The Night Shift\'s biggest night, and light in the dark',
    notes: [
      '🌅 Dawn: survive 30 minutes and the night is won. Greet the sun for half again the Souls, or walk on into the Nightmare.',
      '💀 New dead join as the night goes on: Bone Archers, walls of Shieldbearers, Drowned Chargers and Plague Monks who raise the fallen.',
      '👁️ The Void Eye joins the bosses, and at 25 minutes the Night Mother rises.',
      '🕯️ The Night Shrine: spend Souls on gifts for every night. More health, rerolls, banishing relics you never want, and a weapon to start with.',
      '🎲 Level-ups can be rerolled or skipped, and relics banished for the night.',
      '🦸 Every hero brings a perk to the night.',
      '🌙 Night events: every two minutes, a minute after each boss, the night turns. A Blood Moon, a Swarm closing in from every side, a Grave Fog, or a Treasure Ghoul fleeing with a chest worth two levels.',
      '✴️ Elites from level 55: glowing dead with gifts of their own. Armored ones shrug off harm until a dash cracks them; others split, explode or blink to your side.',
      '🕯️ Night Pacts: when a boss falls, take a curse on the night for a boon, or refuse. Every pact raises what the night can pay in Souls.',
      '✦ Ascension: from level 40, bosses leave a shard that ascends a fused relic into something far stronger, struck in gold.',
      '🏅 New achievements: Dawnbringer, Mother of Night, Into the Nightmare, Ascendant, Pactbound and Gold Digger.',
      '🕯️ The crypt is lit by its lights now: candles, lava, the open stairs, potions, burning and frozen foes and bosses each throw their own light, and your relics tint your lantern.',
      '🌙 The Night Shift: the night deepens and turns as the hours pass, every flame and strike lights the graveyard, and a moon by the clock shows the hour.',
      '☠️ Bosses in the Night Shift make an entrance, and the dead fall each their own way, leaving bones and ichor behind.',
      '🔢 Damage numbers for the Night Shift, if you like them, in Settings.',
      '☁️ Signed in? An unfinished run is kept on your account, so clearing your browser or switching device won\'t lose it.',
    ],
    fixes: ['✨ The choice you\'re on now lights up on every Night Shift card.'],
    go: ['settings'],
  },
  {
    date: '2026-11-04',
    title: 'The Mage casts Magic Missile',
    notes: [
      '✨ The Mage: wait a turn to cast a Magic Missile at the nearest foe in sight, every other turn. It hits like his attack, relics and all. In Endless and the story now; in the Daily and Horde from Daily #23.',
      '🎩 The Arcane Circlet: slay 25 foes with Magic Missiles in one run as the Mage.',
      '⏳ Relics that go off every few turns, kills or hits show a countdown on their icon, and the Rogue, Bell-Ringer and Mage get one for their own perk.',
      '👤 The Rogue: HIDING shows over your hero when your next step will go unseen.',
      '🚪 After the Daily, jump straight into Endless, the Horde or the Night Shift from right under your results.',
      '🔒 Picked a name as a guest? Add an email to keep it, so clearing your browser never loses it.',
    ],
    go: ['endless', 'wardrobe'],
  },
  {
    date: '2026-11-03',
    title: 'Weekly Trials, hero mastery and a pile of new goals',
    notes: [
      '🎯 The Weekly Trial: one goal a week, the same for everyone, met over your ordinary runs in any mode. Complete it for 300 Souls, and trials completed add up to a cloak and an aura.',
      '⭐ Hero mastery: every hero has five ranks, earned with the Souls you win as them. Rank 3 brings their mastery cloak, rank 5 the title Master.',
      '🛒 The Grave Market: one rare cloak, hat or aura on sale each day at the top of the Ossuary, the same for everyone. Each is sold only on its day.',
      '🛡️ Grave Wards: every 7 Dailies in a row earn a ward that keeps your streak through one missed day. Daily totals (10, 30, 100 and 365, in a row or not) bring Souls, titles and rewards.',
      '🌙 Night Shift achievements: survive 5, 15 and 25 minutes, put down thousands, take down all three bosses and more, with cloaks, hats, auras and Hall pieces.',
      '🏆 New achievements: Unscathed, Courier, Ascetic and Giant Killer for skilled runs; boss hats for slaying each boss 25 times; the Monster Hunter set from the Bestiary; and rewards for answering friends\' summons and winning challenges.',
      '🏰 Four new Hall decorations in the Ossuary: a Crypt Library, a Hound\'s Bed, a Trophy Pedestal and a Grave Hearth with a live fire.',
      '⚔️ Rivals: make anyone your rival from their Hall, and the title screen compares your Daily and your deepest descents.',
      '🤝 Everyone together: a monthly count of foes slain by all players. Reach 1,000,000 and everyone who played that month earns a Hall banner.',
      '💰 Soul Surge: double Souls from every run on the second Saturday of each month and the Sunday after.',
      '📈 The results screen names your next goal, and your 2nd and 3rd runs of the day pay extra Souls.',
      '🔁 A Retry button on every results screen but the Daily\'s, to jump straight back in.',
      '❤️ The support button is now a heart.',
      '🌫️ Act II\'s plague mist is now easy to see, even away from your light.',
    ],
    fixes: [
      '🔢 Small numbers are easier to read: a 2 no longer looks like an 8.',
      '✨ Menus no longer blink when you switch tabs or buy something, and the relic screen no longer flashes after it opens.',
    ],
    go: ['wardrobe', 'endless'],
  },
  {
    date: '2026-11-01',
    title: 'The Harvest Feast, and longer nights',
    notes: [
      '🍂 The Harvest Feast runs from today to Thanksgiving. Leaves fall over the Hollow, pumpkins sit on every lit doorstep, and down in every crypt leaves drift over the floor and gourds lean on the walls. The Night Shift\'s graveyard turns too.',
      '🧥 Play any run during the Feast for the Harvest Mantle.',
      '🛍️ The Ossuary sells autumn cloaks, hats and auras until Thanksgiving, and the Hall has harvest decorations to buy.',
      '🏰 A Decorate tab in your Hall: choose which decorations go up. Hidden pieces stay yours.',
      '🦇 Night Shift: the Shade Cloak, a new charm that brings your dash back sooner.',
      '🧪 Night Shift: healing potions now drop, and every boss leaves an ember from the Soul Forge to forge or sharpen a weapon for free.',
      '✨ Night Shift: once your relics are all maxed, blessings keep the level-ups coming.',
      '↩️ Every screen has a Back button in the top corner, and your phone\'s Back goes back a screen or pauses instead of closing the game.',
    ],
    go: ['wardrobe'],
  },
  {
    date: '2026-10-31',
    title: 'New mode: the Night Shift',
    notes: [
      '🌙 The Night Shift: survive as long as you can while the dead pour in. Your relics fight for you, a boss rises every two minutes, and kills are your score on its own leaderboard. Find it under Horde with the NEW button.',
      '💨 Dash through the dead to knock them aside (Space on a computer, the dash button on phones).',
      '🔥 Max a weapon and hold its charm to forge them together at the Soul Forge.',
      '🌾 Grave Shift has closed; what you bought from Mortimer stays yours.',
      '🖥️ On a computer the game fills the window, with your stats on one side and your relics on the other.',
      '🌀 The Soul Forge\'s fusion now plays on every computer. A new Calm motion setting skips it and softens movement.',
      '⚖️ On the deep floors, a blood shrine or a hidden vault gives one Abyss boon, the same as a chest. In Endless and the story now; in the Daily and Horde from Daily #19.',
    ],
    go: ['horde', 'settings'],
  },
  {
    date: '2026-10-30',
    title: 'Act II opens, Grave Shift, a new forge and fairer rules',
    notes: [
      '⛪ Act II, Part 1: The Sunken Cloister. Under the lid lies a drowned monastery: meet Brother Ambrose, fight through plague mist, hold the Chapter House and creep past the sleepers. 2 quests, 3 side quests and story-only rewards.',
      '🏅 Open the lid before 12 November for First Down the Lid.',
      '🌾 Grave Shift is open to everyone: Mortimer\'s old plot behind Gravesend. Grow crops, put restless graves back to rest, and trade with Mortimer for Obols, then spend them on cloaks, headwear and an aura only he sells.',
      '🔥 Fusing relics at the Soul Forge draws a magic circle in the colours of the two relics. They spiral in and meet in a burst, and the new relic gets its own reveal.',
      '✍️ Guests go straight onto the leaderboards. Type a name on the results screen to make it yours, and every run you have posted moves over to it.',
      '📖 A new How to play, with live demos of every rule and picture cards for every hero, foe and mode.',
      '⚙️ A Settings button on the title screen: sound, music, screen shake and a high contrast mode.',
      '📰 This What\'s new list.',
      '⚖️ No chest can be cut off behind the stairs, and Death\'s waiting square is safe to cross until he rises.',
      '🗡️ Death still walks on the Rogue\'s free steps. The Mage gains 1 attack for every 4, and the Knight heals a tenth of max HP each floor. In Endless and the story now; in the Daily and Horde from Daily #18.',
      '🗝️ A Skeleton Key\'s two relics (or two boons) now both show their names.',
      '⌨️ Every choice can be made from the keyboard.',
    ],
    fixes: [
      '🪣 On phones, walking into the well, the obelisk or a ghost no longer presses its buttons with the same tap.',
      '🎨 A page opened in the moment an update goes live now fixes itself instead of showing up without its styling.',
    ],
    go: ['story', 'howto', 'settings'],
  },
  {
    date: '2026-10-29',
    title: 'The Ranger\'s volley and a redrawn Hollow',
    notes: [
      '🏹 The Ranger\'s arrows fly over your thralls, and you can lower the bow (B, or the bow button) to step toward foes instead of shooting.',
      '🏚️ The Hollow, redrawn: textured ground, trees, graves, buildings and night light.',
      '🛡️ The Horde board shows each player\'s dressed-up hero, title and Soul Rank.',
      '🔤 Relic choices are in alphabetical order, and you can look at the relics you hold before you pick.',
      '💾 Horde runs save, so you can continue one later.',
    ],
    fixes: ['🚪 The chapel\'s and the tavern\'s doors are drawn where they really are, so walking up to them goes in.'],
    go: ['story'],
  },
  {
    date: '2026-10-28',
    title: 'A fresh coat of paint',
    notes: [
      '📜 Tap the scroll in the relic row for your whole build and the last few turns.',
      '🎁 Gifts from the Crypt Keeper: rare sets given by hand to players who help, like the Bug Exterminator for reporting bugs.',
      '💀 Death\'s Shadow, an aura for the Horde\'s Last One Standing.',
      '✨ A stone board, carved menus, punchier combat, and screens that slide in and out.',
    ],
    fixes: [
      '❄️ World bosses and story bosses shake off frost for a few turns, so they can\'t be frozen on every shot.',
      '📱 The relic row scrolls sideways on phones, so a long run\'s relics no longer push the controls down.',
    ],
  },
  {
    date: '2026-10-27',
    title: 'New mode: Horde',
    notes: [
      '🛡️ Horde: one arena a day, the same for everyone. Hold it against waves and chain kills for up to ×5.',
      '⚡ Kills fill a surge bar that brings relics, boons or the Soul Forge. A boss every 5th wave, and Death joins at wave 25.',
      '🧲 Horde-only relics: the Grave Magnet, War Drum, Gravedigger\'s Spade, Reaper\'s Invitation, Whirling Skulls and the Bone Quiver.',
      '🟣 Abyss boons: once every relic is yours deep in Endless, offers, vaults and the forge give boons instead.',
      '👆 Swipe to walk in the Hollow.',
      '☠️ Death waits in plain sight from a floor\'s first turn, with his countdown over him.',
    ],
    go: ['horde'],
  },
  {
    date: '2026-10-26',
    title: 'Death walks, and bring a friend',
    notes: [
      '☠️ From floor 150 in Endless, Death waits in a corner, then walks straight at you through walls. Take the stairs first.',
      '🤝 Bring a friend: after a run, tap 👥 Bring a friend to share your link. You both get the Kindred Cloak, and more as more friends join.',
    ],
    go: ['endless'],
  },
];

/** The days live on a Central date, newest first. */
export function liveNews(today: string, all: NewsDay[] = NEWS): NewsDay[] {
  return all.filter((n) => n.date <= today).sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));
}

/** How many live days are newer than the last one read. */
export function unreadNews(today: string, lastRead: string | null, all: NewsDay[] = NEWS): number {
  const live = liveNews(today, all);
  if (!lastRead) return live.length;
  return live.filter((n) => n.date > lastRead).length;
}
