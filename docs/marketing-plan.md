# Marketing plan: December 20, 2026 to January 2, 2027

Written by the marketing manager on Friday, December 18, 2026, about 10 PM Central (Saturday the
19th in UTC). This is the first plan, so there is nothing earlier to compare against. All dates are
Central Time. Numbers come from the Supabase project with SELECT queries only, run through
December 18, and leave out both accounts named JSTN and the devices tied to them. Nothing here has
been posted or sent.

Daily numbers in this window: #68 on Dec 20, #72 on Dec 24 (the last one that counts for the
beanie), #73 on Christmas Day, #79 on Dec 31, #80 on Jan 1 and #81 on Jan 2.

## Summary

1. Most new visitors arrive untagged (`direct`: 423 in 14 days) or from Google search (136). Google
   brings the players who stay: 84% played a run and 43% came back on a later day.
2. The first minute is where new players go. Of 678 new players who started the tutorial in the
   last 14 days, 270 finished it. From the TikTok bio link (`tt`), 0 of 44 finished, and none of
   them played a single run.
3. Daily players are sliding: 120 on #52 (Dec 4), 60 to 83 a day since #59. New devices fell from
   397 (Dec 5 to 11) to 295 (Dec 12 to 18). The Android app is one day old in the data, and so far
   it is mostly existing players moving over (6 of 7 Android visitors had played before).
4. Next: get the beanie giveaway's last five days in front of lapsed players, post the weekly
   stats video, and use Christmas Day (new phones) for a Google Play push.
5. Before sending more TikTok traffic, the main session should check why TikTok visitors stall in
   the tutorial. That is the one number to watch.

## Numbers

### Where visitors came from

Each device is counted once, under the first source it arrived from in the window. "Played" means
it finished at least one run from that day on. "Came back" means it was seen again on a later day.
The 7-day "came back" column is low for everyone because recent visitors have had less time to
return.

| Source | 7 days: visitors | played | came back | 14 days: visitors | played | came back |
|---|---|---|---|---|---|---|
| direct (untagged, includes Discord, TikTok and Instagram apps) | 197 | 103 | 67 | 423 | 217 (51%) | 114 (27%) |
| google | 52 | 41 | 13 | 136 | 114 (84%) | 58 (43%) |
| webgames | 60 | 33 | 6 | 96 | 63 (66%) | 18 (19%) |
| itch | 43 | 9 | 5 | 53 | 15 (28%) | 6 (11%) |
| tt (TikTok bio link) | 44 | 0 | 0 | 44 | 0 | 0 |
| app (home-screen web app) | 32 | 21 | 20 | 39 | 31 (79%) | 30 (77%) |
| invite (players' invite links) | 19 | 7 | 2 | 29 | 14 (48%) | 3 (10%) |
| reddit (referrer) | 5 | 4 | 2 | 21 | 15 (71%) | 5 (24%) |
| search (Bing, DuckDuckGo, Brave) | 6 | 4 | 2 | 14 | 12 | 5 |
| roguebasin | 6 | 2 | 1 | 12 | 3 | 2 |
| ss | 1 | 1 | 0 | 9 | 3 | 0 |
| instagram, ig | 4 | 2 | 0 | 5 | 2 | 0 |
| ytg, yt | 4 | 0 | 0 | 7 | 2 | 0 |
| x | 2 | 1 | 0 | 3 | 2 | 0 |
| tiktok (referrer) | 2 | 0 | 0 | 2 | 0 | 0 |
| discord (referrer) | 2 | 0 | 0 | 1 | 0 | 0 |

Notes on the table:
- `tt`: all 44 visits came on Dec 12 to 14, 42 of them in about five hours on Dec 13 (UTC), just
  after the Dec 12 update video. All 44 reached the title screen and started the tutorial; 14
  tapped through, none finished it, and none played a Daily or Endless run. That pattern (a burst
  of real devices that all stop at the same step) looks like the TikTok in-app browser, not bots,
  but I can't tell which from here.
- Google search visits have dropped from 26 devices on Dec 6 to 5 to 11 a day since Dec 8. I don't
  know why.
- `webgames` has brought 3 to 33 visitors every day since Nov 30, so it is probably a lasting post or
  listing, not a one-day spike. Its players play but rarely return.
- I don't know what `ss`, `ytg` and `jig` are. `ytg` was 4 visits within 30 seconds on Dec 15, which
  looks like a test. Worth writing down what each tag was used for.
- `android` (the Google Play app) first shows up on Dec 18: 8 devices with the Android flag in
  `activity`, 7 visits tagged `android`, 0 of them first visits, 6 seen on an earlier day. Tracking
  started this week, so treat these as a baseline, not a trend.

### Apps and reminders

| Measure | Number |
|---|---|
| Home-screen installs (`installs`), all time since Oct 17 | 95 |
| Home-screen installs, last 14 days / last 7 days | 20 / 5 |
| Android app devices (`activity.android`), Dec 18 | 8 |
| Daily reminder subscriptions (`push_subs` rows) | 27, of which 7 are from the last 14 days |
| Race alerts on | 1 |
| Named accounts (not JSTN) | 1,535, of which 371 were made in the last 14 days |
| Beanie giveaway entries | 35 |

### Daily players

| Daily | #52 | #55 | #58 | #59 | #60 | #61 | #62 | #63 | #64 | #65 | #66 (Dec 18, so far) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Players | 120 | 93 | 79 | 82 | 73 | 64 | 83 | 77 | 62 | 69 | 60 |

### New players, by the week they first showed up

| First seen | New devices | Played a run | Came back | Next day | On 3+ days |
|---|---|---|---|---|---|
| Dec 5 to 11 | 397 | 227 (57%) | 100 (25%) | 71 | 62 |
| Dec 12 to 18 | 295 | 111 (38%) | 31 so far | 24 | 17 |

Without the 44 `tt` devices, the second week is 251 new devices and 111 played (44%), still below
the week before.

### The funnel's biggest drop

`crypt_funnel()` for Dec 12 to 18 (the dashboard function, so it can include the owner's two
devices): 890 visitor-days, 646 tapped Play (73%), 536 started a Daily, 493 finished it, 366 of
those signed in. Once a Daily starts, 92% finish it.

The biggest drop for new players is the tutorial. Over 14 days, by first source:

| Source | Started the tutorial | Finished it |
|---|---|---|
| direct | 291 | 91 (31%) |
| google | 97 | 71 (73%) |
| webgames | 78 | 47 (60%) |
| itch | 48 | 14 (29%) |
| tt | 44 | 0 |
| invite | 24 | 12 |
| reddit | 16 | 12 |
| all sources | 678 | 270 (40%) |

People who search for the game finish it; people who tap a link inside another app (direct, `tt`)
or play inside itch's frame mostly don't. A player can skip the tutorial and still play, so not
finishing it isn't always leaving, but for `tt` it was.

## What the research says

I could only use search-result summaries this time. From this session the network blocked
reddit.com (so I couldn't read any subreddit's rules), play.google.com, support.google.com,
youtube.com, itch.io and gamedeveloper.com. Each claim below links where it comes from; treat
blog and vendor sources as direction, not proof.

- Daily games spread by sharing one result everyone can compare. Wordle needed no marketing
  budget, and its share button came only after players were already sharing results on their own
  ([Marketing Archive](https://marketingarchive.beehiiv.com/p/wordle-sharing-new-word-mouth)). The
  same-puzzle-for-everyone design and the once-a-day limit are credited with the spread and the
  anticipation ([MoEngage](https://www.moengage.com/blog/wordle-viral-growth-story/)). The game's
  share card and "one crypt, one try" already fit this.
- Creator videos launched small roguelikes: Vampire Survivors took off from one SplatterCat video
  ([Vice](https://www.vice.com/en/article/how-vampire-survivors-went-from-obscurity-to-27000-people-playing-at-once)).
  One developer emailed Olexa, Northernlion and Aliensrock because they focus on newly released
  roguelikes, sent emails in small batches to stay out of spam filters, and found creators by
  searching for coverage of similar games
  ([Trampoline Tales](https://blog.trampolinetales.com/how-to-email-youtubers-and-get-them-to-play-your-game/)).
- Reddit game posts: titles that describe what people will see beat "check out my game"; lead
  with a visual; put the link in the body or a comment; reply to comments quickly
  ([Game Developer](https://www.gamedeveloper.com/business/don-t-get-downvoted-some-tips-for-promoting-your-indie-game-on-reddit),
  [Medium, Tavrox](https://medium.com/@Tavrox/how-to-post-your-game-on-reddit-2049f613e1ed),
  [impress.games](https://impress.games/blog/how-to-promote-your-indie-game-on-reddit)). Many
  subreddits limit self-promotion to designated threads or a ratio such as 1 in 10 posts (same
  Medium guide).
- r/RoguelikeDev allows one introductory post per project and links in its weekly Sharing Saturday
  threads, its biggest weekly event. I read this through a mirror of its wiki rules
  ([mirror](https://axebps-redlib.hf.space/r/roguelikedev/wiki/rules)), so check the real page.
- A free browser game is easier to try than a download: one jam retrospective saw download games
  get far less traction than browser games, and another developer called a required download "an
  easy excuse" not to play
  ([itch.io retrospective](https://itch.io/devlog/1124786/accessibility-is-everything-a-dev-retrospective-on-cdawgs-byte-sized-adventure-monkey-jam-2025.amp),
  [Trout Priest postmortem](https://itch.io/devlog/1131070/trout-priest-postmortem.amp)). One
  itch game saw a day of 200+ downloads after a post in a fitting subreddit, against about 60 a day
  before ([Game Developer, Flufftopia](https://www.gamedeveloper.com/business/flufftopia-postmortem-an-itch-io-game-by-the-numbers)).
- Google Play listing: the short description is up to 80 characters and is the first text on the
  page; Google advises not repeating the same message across the short description, screenshots,
  feature graphic and video, and showing in-app moments that make the app special
  ([Play Console help](https://support.google.com/googleplay/android-developer/answer/13393723?hl=en),
  [Play Console help, listing assets](https://support.google.com/googleplay/android-developer/answer/4448378?hl=en)).
  Up to eight screenshots per device type. The Dots developer advised little text on game
  screenshots and a short description that states the core idea
  ([Android Developers Blog](https://android-developers.googleblog.com/2015/08/games-developer-dots-share-their-dos.html?m=0)).
  Store listing experiments can A/B test text and graphics (same Play Console page).
- Christmas Day: older Flurry reports found app installs on Christmas Day at about 2.2 to 2.5 times
  the early-December average, led by games and messaging, because people set up new phones
  ([TechCrunch](https://techcrunch.com/?p=1099047),
  [Adweek](https://www.adweek.com/?p=365205)). The data is from 2011 to 2015 and the effect has
  shrunk since, so expect a bump, not a flood.

## Channel by channel

| Channel | Call | Why |
|---|---|---|
| Google search | Keep | 136 visitors in 14 days, 84% played, 43% came back: the best players by far. Nothing to post; the Play listing and the guide page help here. |
| Home-screen app and reminders | Keep | 77% of `app` visitors came back. Daily reminders (27) and the install bar already do this work. |
| Discord (own server) | Grow | The cheapest way to reach lapsed players. Visits from it show as `direct`, so tag every link. |
| TikTok | Fix, then grow | 44 visitors from the bio link in one burst, 0 runs. Keep posting (the videos are made), but the tutorial problem means each visitor is mostly lost right now. |
| YouTube Shorts, Instagram Reels | Try | Few visits so far (7 from `yt`/`ytg`, 5 from Instagram). Same videos as TikTok, almost no extra work. |
| X | Keep, small | 3 visitors in 14 days, but the daily posts are automatic. Add the stats video and the giveaway. |
| Google Play listing | Grow | New. Christmas is the one time of year phones get set up in bulk. Check the listing against the draft below. |
| r/AndroidGaming | Try, if the account qualifies | Rule 7: account a month old, 50+ subreddit karma, self-promotion at most 10% of activity, one post per 30 days. I couldn't read the current rules page. |
| r/WebGames | Wait | 96 visitors, 66% played, but 19% came back. The owner posted there around Dec 12 (R-001), so another post this soon likely breaks its rules. Check them in January. |
| Other Reddit (r/roguelikes, r/RoguelikeDev) | Try one | r/RoguelikeDev Sharing Saturday on Jan 2, as a developer progress post. |
| itch.io devlog | Keep, small | itch visitors rarely play (28%) and the tutorial loses most of them in the frame, but a devlog costs ten minutes and itch followers get it. |
| Invite links | Keep | 29 visitors, 14 played. They run on their own during the giveaway. |
| RogueBasin | Keep | 12 visitors in 14 days, few play. Make sure its page mentions Android. |
| Creators (YouTube) | Try | No creator has covered the game yet that the data shows. Four emails, sent by the owner, in week 2. |
| Game Jolt, Hacker News | Never | Project rule. |
| Portals (CrazyGames) | No change | 6 visits since Oct 20. No Ko-fi or outside links in portal builds. |

## Two-week calendar

Links in posts carry a tag so the next plan can count them. TikTok and Instagram captions can't
carry links, so they rely on the bio link tags `tt` and `ig`, which stay as they are. Google Play
links can't carry `?ref=`; Android installs show up as `activity.android` and in the Play Console's
acquisition report. "Video plan" ideas are in `docs/video-plan.md`.

| Date | Channel | What | Link |
|---|---|---|---|
| Dec 19 or 20 | TikTok, Shorts, Reels | Weekly stats video, Dailies #59 to #65, with the owner's voice-over (`out/stats/one-more-crypt-week-dec-11-17-vo.mp4`) | bio `tt`, `ig`; Shorts description `?ref=yt-week1` |
| Dec 19 or 20 | Discord | Giveaway: last five days, every Daily is an entry | `?ref=discord-giveaway` |
| Dec 20 | X | Weekly stats video and numbers | `?ref=x-week1` |
| Dec 21 | r/AndroidGaming (only if the account meets rule 7) | Google Play launch, as the developer, with `out/reddit/one-more-crypt-google-play-reddit.png` | Play link |
| Dec 22 | itch.io devlog | On Google Play, plus this week's fixes (WAIT button, chat in runs) | `?ref=itch-devlog` |
| Dec 23 | Discord, X | Giveaway last call: closes Dec 24, 11:59 PM | `?ref=discord-lastcall`, `?ref=x-lastcall` |
| Dec 24 | Nightly recap only | Daily #72, the last giveaway Daily | none |
| Dec 25 | Owner | Draw the beanie (R-017, SQL in `docs/giveaway.md`) | none |
| Dec 25 | X, Discord | Merry Christmas, Daily #73, new Android phone, and the winner once drawn | Play link; `?ref=discord-xmas` |
| Dec 26 | TikTok, Shorts, Reels | Video plan idea 10, "12 gifts in 12 seconds": start today and you can still open all twelve by Jan 6 | bio `tt`, `ig`; `?ref=yt-gifts` |
| Dec 27 | TikTok, Shorts, Reels, X, Discord | Weekly stats video 2, Dailies #66 to #72 (same template as week 1) | bio; `?ref=yt-week2`, `?ref=x-week2`, `?ref=discord-week2` |
| Dec 28 | Email (owner sends) | Creator batch: Olexa, Aliensrock, Northernlion, SplatterCat | `?ref=olexa`, `?ref=aliensrock`, `?ref=nl`, `?ref=splattercat` |
| Dec 29 | Google Play | Update the listing text and screenshot order (below) | none |
| Dec 30 | TikTok, Shorts, Reels | Video plan idea 14, "Pick one" | bio; `?ref=yt-pickone` |
| Dec 31 | X, Discord | The year in the crypt: numbers since Daily #1 (rerun the SQL below that day) | `?ref=x-2026`, `?ref=discord-2026` |
| Jan 1 | X, Discord | Daily #80, the first crypt of 2027 | `?ref=x-80`, `?ref=discord-80` |
| Jan 2 | r/RoguelikeDev Sharing Saturday | Developer progress: the Android port and per-floor ghost pacing | `?ref=rldev` |
| Jan 2 | Discord | Midwinter ends Jan 6: last days for the Twelve Gifts and season items | `?ref=discord-midwinter` |

Tags used: `yt-week1`, `discord-giveaway`, `x-week1`, `itch-devlog`, `discord-lastcall`,
`x-lastcall`, `discord-xmas`, `yt-gifts`, `yt-week2`, `x-week2`, `discord-week2`, `olexa`,
`aliensrock`, `nl`, `splattercat`, `yt-pickone`, `x-2026`, `discord-2026`, `x-80`, `discord-80`,
`rldev`, `discord-midwinter`, plus the existing bio tags `tt` and `ig`.

SQL for the Dec 31 post (read-only):

```sql
select count(*) runs, count(distinct r.user_id) players, sum(kills) kills, sum(floor) floors,
       round(sum(seconds)/3600.0) hours
from runs r join profiles p on p.id = r.user_id
where lower(p.name) <> 'jstn';
```

On Dec 18 it gave 4,486 runs by 1,383 players, 1,735,814 kills, 227,206 floors and about 1,100
hours.

## Ready-to-paste posts for the first week

Every post below had a humanizer pass. Numbers were checked against the database on Dec 18.

### Weekly stats video (Dec 19 or 20)

The video's own totals (355,989 kills, 45,484 floors, 201 hours) are a little higher than what I
count for Dec 11 to 17 Central (353,733 kills, 45,211 floors, 199 hours), probably a different day
boundary. The captions round down so they're true either way. The deepest run that week, floor
267, was reached twice: by SilentHound39 (the one in the video, 46 minutes) and by GloomReaper59
(68 minutes). Worth naming both in a pinned comment so nobody feels left out.

TikTok and Instagram Reels caption:

```
A week in One More Crypt, Dailies #59 to #65. 16 players finished all seven. Stiefl's streak hit 38 days. How long can you keep yours going over Christmas? Free in your browser or on Google Play, link in bio. #roguelike #indiegame #pixelart #dailychallenge
```

YouTube Shorts title:

```
A week in One More Crypt: Dailies #59 to #65
```

YouTube Shorts description:

```
16 players finished all seven Dailies last week, and Stiefl's streak hit 38 days. A new crypt every day, the same for everyone. One crypt. One try. Free at onemorecrypt.com/?ref=yt-week1 or on Google Play.
```

### Discord: giveaway, last five days (Dec 19 or 20)

```
The beanie giveaway closes on Christmas Eve at 11:59 PM Central. Each Daily you finish until then is another entry (up to #72 on the 24th), and so is each friend who finishes a run from your invite link. If you haven't entered yet, tap Win the beanie on the title screen. I'll draw the winner on Christmas Day.

Last week's video is up too: 16 of you finished all seven Dailies from #59 to #65.
onemorecrypt.com/?ref=discord-giveaway
```

### X: weekly stats (Dec 20)

Attach the stats video.

```
📊 Last week in the crypt, Dailies #59 to #65: over 350,000 kills, over 45,000 floors and about 200 hours of play. 16 players finished all seven, and Stiefl's streak reached 38 days.

One crypt. One try. onemorecrypt.com/?ref=x-week1
```

### r/AndroidGaming (Dec 21, only if the account meets rule 7)

Read the sidebar and rules first; I couldn't open them from here. Use whatever flair the rules ask
for, attach `out/reddit/one-more-crypt-google-play-reddit.png`, and stay to answer comments for
the first couple of hours. No emojis.

Title:

```
I made a free daily roguelike: one crypt a day, the same for everyone, and one try. It's now on Google Play.
```

Body:

```
I'm the solo developer. One More Crypt started as a browser game in October, and the Android app went live on Google Play this week.

Every day there's one new crypt, the same for every player, and you get one try at it. Floors are 7x7 and turn-based: you move, then every foe moves. After each floor you pick a relic, and relics stack, so builds get strange the deeper you go. There's also Endless for practice, a story mode, and races against other players or their ghosts.

It's free with no ads, and if you've played in the browser, signing in brings your progress over.

https://play.google.com/store/apps/details?id=com.onemorecrypt.app

I'd like to hear how the phone controls feel. The arrows can be made bigger and moved left, right or to the middle in Settings.
```

### itch.io devlog (Dec 22)

No Ko-fi link. If the itch page is set up as a portal-style build, leave out the site link too and
keep only the Play link.

Title:

```
One More Crypt is on Google Play
```

Body:

```
The Android app is out on Google Play. It's the same game, still free with no ads, and your progress carries over if you sign in: https://play.google.com/store/apps/details?id=com.onemorecrypt.app

Two smaller changes this week, both from player requests. On phones, WAIT now sits beside the arrows instead of in the middle of the pad, so reaching for Up won't cost you a turn. And the chat button is in the bar at the top of a run, with a red dot when there are new messages.

Today's Daily is at onemorecrypt.com/?ref=itch-devlog
```

### Discord and X: giveaway last call (Dec 23)

Discord:

```
Last call for the beanie: entries close tomorrow, December 24, at 11:59 PM Central. Today's Daily and tomorrow's each count as another entry. The draw is on Christmas Day.
onemorecrypt.com/?ref=discord-lastcall
```

X:

```
🧢 The beanie giveaway closes tomorrow night, 11:59 PM Central. Every Daily you finish until then is one more entry, and entering is free. Tap Win the beanie on the title screen.

onemorecrypt.com/?ref=x-lastcall
```

### Christmas Day (Dec 25)

X:

```
🎄 Merry Christmas. Daily #73 is open. If there was an Android phone under the tree, One More Crypt is free on Google Play with no ads, and signing in brings your progress with you.

https://play.google.com/store/apps/details?id=com.onemorecrypt.app
```

Discord, after the draw. Swap in the winner's name, or "a player" if the name is crude.

```
Merry Christmas, everyone. The beanie goes to WINNER-NAME. Check your title screen for the claim button; you have until January 8.

Thanks to all 35 of you who entered. Daily #73 is up: onemorecrypt.com/?ref=discord-xmas
```

(35 is the entry count on Dec 18; recount on the 25th with the read-only query in
`docs/giveaway.md`.)

### Twelve Gifts video (Dec 26)

Needs video plan idea 10 made first. The math: Midwinter runs to January 6, and Dec 26 to Jan 6
is twelve days.

TikTok and Instagram Reels caption:

```
The Twelve Gifts of Midwinter: one for each day you play, ending with the Twelfth Crown. Start today, play every day to January 6, and you can still get all twelve. Free in your browser, link in bio. #roguelike #indiegame #pixelart
```

YouTube Shorts title:

```
12 gifts in 12 seconds: start today and you can still get all twelve
```

## Google Play listing

I couldn't open the live listing (play.google.com is blocked here), and the repo has no copy of
its text, so compare these drafts with what's live and keep whichever is better. No rankings, no
"best", no rating asks.

Short description (68 of 80 characters):

```
A new crypt every day, the same for everyone. One try. Free, no ads.
```

Full description:

```
One More Crypt is a turn-based roguelike with one new crypt every day. Everyone plays the same crypt, and you get one try at it. Then you see how deep you got next to everyone else.

How it plays
Each floor is a 7x7 grid. Every move you make, every foe makes one. Bump into a foe to attack, clear the floor to open the stairs, and pick one of three relics before you go down. Relics stack, so two Vampire Fangs heal twice as much, and some combine at the Soul Forge into something stronger. Your hero's look changes with what you carry.

What's in it
- The Daily: a new crypt at midnight Central Time, the same for everyone, one official try, and a leaderboard for each day.
- Endless: random crypts with no limit, for practice and for chasing depth. Past floor 60 the foes get tougher every floor, and Death comes for anyone who lingers.
- A story mode in three acts, walked through the world above the crypt.
- The Horde and the Night Shift, for something different.
- Crypt Race: race other players live, or race the ghost of any player's run.
- Eight heroes, each with a different trick: the Rogue's every third step is free, the Necromancer raises the foes he slays, the Mage casts Magic Missile on just 5 HP.
- Player levels from 1 to 99, titles, cloaks, auras and a trophy room. They change how you look, never how strong you are.
- Replays: watch the top runs move by move.

It's free, with no ads. Your progress is shared with the browser version at onemorecrypt.com when you sign in.

Made by one developer. One crypt. One try.
```

Screenshot order (up to eight): 1) a busy mid-run floor with damage numbers and the hero in late
gear, no text overlay; 2) the relic choice of three; 3) the Daily results screen with "you beat X%
of today's players"; 4) a boss floor; 5) the Soul Forge; 6) the hero select with the eight heroes;
7) Crypt Race against a ghost; 8) the Crypt Hall with level badge and cosmetics. For the listing
video, Play takes a YouTube link, so upload the Google Play TikTok
(`out/tiktok-play/one-more-crypt-google-play-v3.mp4`) to YouTube and use that.

If the Play Console offers store listing experiments, test the short description above against
the live one for two weeks.

## Creators and communities

I couldn't open YouTube from here, so I couldn't check each channel's About page. Business emails
are usually under "View email address" on the channel's About tab, behind a captcha. Send these in
one small batch on Dec 28 (the Trampoline Tales advice). Every message is from the owner as the
developer; nothing is promised in return.

| # | Who | Why they fit | Public contact |
|---|---|---|---|
| 1 | Olexa (YouTube) | Covers newly released roguelikes ([Trampoline Tales](https://blog.trampolinetales.com/how-to-email-youtubers-and-get-them-to-play-your-game/)) | YouTube About tab |
| 2 | Aliensrock (YouTube) | Same source; puzzle-leaning roguelikes, and the Daily is a puzzle a day | YouTube About tab |
| 3 | Northernlion (YouTube, Twitch) | Same source; plays new roguelikes | YouTube About tab |
| 4 | SplatterCatGaming (YouTube) | Finds small roguelikes early; his video started Vampire Survivors ([Vice](https://www.vice.com/en/article/how-vampire-survivors-went-from-obscurity-to-27000-people-playing-at-once)) | YouTube About tab |
| 5 | PC Gamer's Free Webgame Round-Up | A column that collects free browser games ([PC Gamer tag page](https://www.pcgamer.com/tag/the-free-webgame-round-up/)). Check it still runs and who writes it before sending. | Writer's byline on the latest edition |
| 6 | r/RoguelikeDev Sharing Saturday | Weekly developer progress thread; links allowed there ([wiki rules, via mirror](https://axebps-redlib.hf.space/r/roguelikedev/wiki/rules)) | Post in the thread on Jan 2 |
| 7 | RogueBasin | Already sends visitors (12 in 14 days) | Update the game's own page: add the Google Play link |
| 8 | The game's Discord | Where the regulars are; cheapest reach | Owner posts |
| 9 | r/WebGames | Already brought 96 visitors in 14 days | Read the rules in January before posting again |

Draft email for the four YouTubers. Fill in the line in brackets per creator.

Subject:

```
A free daily roguelike: one crypt a day, one try
```

Body:

```
Hi NAME,

I'm the solo developer of One More Crypt, a free turn-based roguelike. There's one new crypt every day, the same for every player, and you get one try at it. Relics stack, so deep in Endless a single hit can go past 1,000 damage.

[Olexa: You cover a lot of new roguelikes, and I think the relic stacking is your kind of thing.]
[Aliensrock: Each floor is a 7x7 puzzle where every foe moves when you do, so it might suit your channel.]
[Northernlion: The Daily has a leaderboard, so you could see how your run compares with everyone else's that day.]
[SplatterCat: You've found a lot of small roguelikes early, so I hoped this one might interest you.]

It runs in the browser at onemorecrypt.com/?ref=REF and is on Google Play. No ads, no key or download needed. Endless mode is there if you want unlimited runs instead of the one daily try.

Thanks for reading,
YOUR-NAME
```

Use the creator's tag as REF: `olexa`, `aliensrock`, `nl`, `splattercat`.

## Experiments

1. TikTok first minute. Ask the main session to open onemorecrypt.com/?ref=tt inside the TikTok and
   Instagram in-app browsers on Android and iPhone and play the tutorial to the end. Measure: for
   `tt` visitors, tutorial finished and runs played. Check Dec 27 (after any fix) and Jan 2.
   Baseline: 0 of 44 finished, 0 played.
2. Do giveaway reminders bring lapsed players back? Measure players on Dailies #68 to #72 against
   #61 to #65 (average 71 a day). Check Dec 25. If the reminders lift it, the same "every Daily
   counts" idea can run again for Daily #100 on Jan 21.
3. Christmas phones. Measure new devices with the Android flag and no earlier activity, Dec 25 to
   Jan 1 against Dec 18 to 24, plus Play Console installs. Check Jan 2.

Read-only query for experiment 3:

```sql
select a.day, count(*) filter (where not exists (
  select 1 from activity b where b.device = a.device and b.day < a.day)) new_android,
  count(*) android
from activity a where a.android and a.day >= '2026-12-18'
group by a.day order by a.day;
```

## Status

| Item | Channel | Date | Tag | Status |
|---|---|---|---|---|
| Weekly stats video, Dailies #59 to #65 | TikTok, Shorts, Reels | Dec 19 or 20 | tt, ig, yt-week1 | planned |
| Giveaway, last five days | Discord | Dec 19 or 20 | discord-giveaway | planned |
| Weekly stats post | X | Dec 20 | x-week1 | planned |
| Google Play launch post (if rule 7 is met) | r/AndroidGaming | Dec 21 | Play link | planned |
| On Google Play devlog | itch.io | Dec 22 | itch-devlog | planned |
| Giveaway last call | Discord, X | Dec 23 | discord-lastcall, x-lastcall | planned |
| Beanie draw (R-017) | Owner | Dec 25 | none | planned |
| Christmas and new phones; winner | X, Discord | Dec 25 | Play link, discord-xmas | planned |
| 12 gifts in 12 seconds (video plan idea 10) | TikTok, Shorts, Reels | Dec 26 | tt, ig, yt-gifts | planned |
| Weekly stats video 2, Dailies #66 to #72 | TikTok, Shorts, Reels, X, Discord | Dec 27 | yt-week2, x-week2, discord-week2 | planned |
| Creator emails, batch 1 | Email | Dec 28 | olexa, aliensrock, nl, splattercat | planned |
| Play listing update | Google Play | Dec 29 | none | planned |
| Pick one (video plan idea 14) | TikTok, Shorts, Reels | Dec 30 | tt, ig, yt-pickone | planned |
| The year in the crypt | X, Discord | Dec 31 | x-2026, discord-2026 | planned |
| Daily #80, first crypt of 2027 | X, Discord | Jan 1 | x-80, discord-80 | planned |
| Sharing Saturday | r/RoguelikeDev | Jan 2 | rldev | planned |
| Midwinter's last days | Discord | Jan 2 | discord-midwinter | planned |
| TikTok in-app tutorial check | Main session | Dec 20 | tt | planned |
