# RAIL: rolling action item list

Every open job for One More Crypt, with an owner and a due date. The update manager
(`.claude/agents/update-manager.md`) reviews it, closes what's done, flags what's late and adds
what's new. Anyone can add a row by hand.

**Last reviewed:** Dec 13, 2026 (Central Time)

- **Owners:** Maker (needs your hands: posting, recording, approving, running SQL), Claude (the
  main session: code, art, tests, drafts), Update manager (checks, measurements, plans).
- **Status:** Open, In progress, Waiting, Done, Dropped. **OVERDUE** at the start of Notes means
  it's past due.
- IDs are never reused. Done and Dropped rows move to Closed after 14 days.

## Open

| ID | Action | Owner | Opened | Due | Status | Notes |
|---|---|---|---|---|---|---|
| R-001 | Reply to SecondHomeGamer on r/WebGames about auto-walk and what happens after level 99 | Maker | Dec 13 | Dec 13 | Open | Reply drafted in chat on Dec 13. |
| R-002 | Test a race alert on a phone: tick Races in the profile, close the game, then sit alone in the open race on another named account | Maker | Dec 13 | Dec 14 | Open | Phone must be between 9 AM and 10 PM. One call every 15 minutes for everyone. |
| R-003 | Post on Discord asking players to tick Races in their profile for race alerts | Maker | Dec 13 | Dec 14 | Open | Claude drafts it on request. 1 player had race alerts on as of Dec 13. |
| R-004 | Check Daily #61, the first with the late-Daily rules and Melt: runs, floors and feedback against #60 | Update manager | Dec 13 | Dec 14 | Open | Daily #60 had 73 runs. |
| R-005 | Measure live races a week after race calls shipped: calls for racers, races started, race-alert sign-ups | Update manager | Dec 13 | Dec 20 | Open | Baseline Dec 13: 3 race calls, 1 player with alerts on. |
| R-006 | Show level badges in chat, Crypt Race lobbies and the Night Shift and Horde boards | Claude | Dec 13 | Dec 20 | Open | "Left for later" in `docs/backlog.md` (Player levels). |
| R-007 | Pay level gifts at the end of Night Shift, Horde and Grave Shift runs, not only crypt runs | Claude | Dec 13 | Dec 27 | Open | "Left for later" in `docs/backlog.md` (Player levels). |
| R-008 | Plan a season for after Midwinter: Jan 6 to Oct 19 has none | Update manager | Dec 13 | Dec 27 | Open | Plan goes in `docs/update-plan.md` for the maker to pick. |
| R-009 | Wrap up Midwinter: last gift days, season items leaving the Ossuary, What's new and a post | Maker + Claude | Dec 13 | Jan 5, 2027 | Open | Midwinter ends Jan 6. |
| R-010 | Plan something for Daily #100 on Jan 21, 2027 | Update manager | Dec 13 | Jan 7, 2027 | Open | Needs to be built and tested before Jan 21. |
| R-011 | Draft the next story act (Act III shipped Nov 27) | Update manager | Dec 13 | Jan 3, 2027 | Open | Follow the shape of `docs/act-ii-plan.md`. |
| R-012 | Decide what happens after level 99: a prestige title, a badge for every extra million Souls, or a plain cap | Maker | Dec 13 | Feb 1, 2027 | Open | Top player is level 80 (201k of 1.3M Souls), so there's time. Raised by SecondHomeGamer on Reddit. |
| R-017 | Draw the beanie giveaway winner: make the shop's giveaway link, run the draw SQL in `docs/giveaway.md` | Maker | Dec 14 | Dec 25 | Open | Entries close Dec 24, 11:59 PM Central. Check the friends column for invite farming first. |
| R-018 | Beanie claim deadline: check it was claimed, redraw if not, then clear the entries | Maker + Claude | Dec 14 | Jan 9, 2027 | Open | Redraw SQL in `docs/giveaway.md`. |
| R-019 | Ship the relic paths update: push commit "Relic paths: two paths a run, and fifteen path relics" | Maker + Claude | Dec 19 | Dec 20 | Done | Pushed the evening of Dec 19 (Central). Paths open by themselves at midnight Central with Daily #68, in the Daily and Endless alike (`pathsLive()` in `src/meta.ts`), and the What's new entry dated Dec 20 shows from the same midnight. |
| R-020 | Reply to Epsonality on TikTok once relic paths are live | Maker | Dec 19 | Dec 20 | Waiting | Reply drafted in chat on Dec 19. Raised that every deep run ends in chain lightning. |
| R-021 | Check relic paths after a few days: which path pairs deep runs take, Storm's share, deep-run floors against before | Update manager | Dec 19 | Dec 24 | Open | Before (21 days to Dec 19, floor 100+): Storm Rune in 40% of deep runs, Iron Conductor 37%. Balance wasn't tested past floor 15. |

## Done (last 14 days)

| ID | Action | Owner | Opened | Done | Notes |
|---|---|---|---|---|---|
| R-013 | Ship race calls, playing while you wait, invites and race alerts | Claude | Dec 12 | Dec 12 | Commit 24ae087; race-push function deployed; SQL run by the maker. |
| R-014 | Fix the stale descriptions on six forged relics (Sabre, feedback #25) | Claude | Dec 12 | Dec 12 | Commit 441e283; no open feedback left on Dec 13. |
| R-015 | Ship Melt at the Soul Forge (Stiefl's idea) | Claude | Dec 12 | Dec 12 | Commit 9dac026. In the Daily from #61. |
| R-016 | Make the Dec 12 update Short and its post text | Maker + Claude | Dec 12 | Dec 12 | Commit a14ffab. |

## Closed

| ID | Action | Owner | Opened | Closed | Status | Notes |
|---|---|---|---|---|---|---|
