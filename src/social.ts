import { iconsFromEmoji } from './relic-icons';
import { PORTAL } from './portal';
// Sign-in, profile and leaderboard screens, plus keeping local progress in sync
// with the server.

import { appReminders } from './app-reminders';
import { disableReminders, enableReminders, reminderPrefs, remindersAvailable, remindersNeedInstall, refreshReminders, timeZone } from './push';
import { playTime } from './share';
import { sendRuns } from './run-queue';
import { dailyNumber, weekStart } from './daily';
import {
  ONLINE,
  X_LOGIN,
  GUEST_NAME,
  currentAccount,
  dailyBelow,
  dailyStanding,
  endlessWeekPlace,
  heatBoard,
  dailyBoard,
  hordeBoard,
  replayRun,
  type ReplayQuery,
  nightBoard,
  type HordeRow,
  type NightRow,
  endlessBoard,
  type EndlessPeriod,
  linkEmail,
  verifyLinkCode,
  getEmailReminder,
  setEmailReminder,
  myRuns, myDailyResets,
  myRunLogs,
  onAuthChange,
  playAsGuest,
  randomName,
  sendEmailLink,
  setName,
  signInWithX,
  signOut,
  forgetNewAccount,
  submitRun,
  validName,
  verifyEmailCode,
  watchPlayerCount,
  isPatron,
  loadRemoteMeta,
  metaReset,
  saveRemoteMeta,
  type Account,
  type Board,
  type BoardRow,
  type RunSubmission,
  nameStyles,
  onlineNames,
  showOnline,
} from './online';
import { paintNames } from './name-style';
import { namePickerHtml, namePreviewHtml, titlePickerHtml, wireNamePicker } from './name-picker';
import { showPublicHall, titleName } from './hall';
import { patronMarkHtml } from './patron';
import { Podium, STEPS, type BoardKind } from './podium';
import { newLook } from './new-look';
import { levelBadgeHtml } from './levels-ui';
import { HEAD_BY_ID, HEAT_WEEKLY, LOOK_BY_ID, PODIUM, TOP_TENTH, WEEKLY, rankFor, titleFxClass } from './progression';
import { HERO_BY_ID, dailyHero, type HeroId } from './content';
import { auraClass } from './aura';
import { showReplay, type ReplayInfo } from './replay';
import { heroPortrait } from './hero';
import { BACKFILL_VERSION, backfillHeroes, grantHeatWeekly, grantPatron, grantPodium, grantTop, grantVault, grantWeekly, meta, mergeMeta, noteDeepest, noteStreak, onMetaChange, replaceMeta, saveMeta, type Meta } from './meta';
import { currentStreak, streakStats, writeSave, type Save } from './storage';
import { notePrize } from './unseen';
import { esc, field, formStatus, on, onSubmit, overlay, screen, showOverlay, toast } from './ui';
import { ERAS, eraOf } from './eras';

export const session: { account: Account | null; ready: boolean } = { account: null, ready: !ONLINE };

/** Players with the game open right now, or null until known (or offline). */
let playersOnline: number | null = null;

/** Markup for the live player count; empty until the first count arrives. */
export function onlineCountHtml(): string {
  return `<p class="online-count" data-online-count>${onlineCountText()}</p>`;
}

function onlineCountText(): string {
  if (playersOnline === null) return '';
  return playersOnline <= 1
    ? '<span class="live-dot"></span>Just you in the crypt right now'
    : `<span class="live-dot"></span>${playersOnline} souls in the crypt right now`;
}

function renderOnlineCount() {
  document.querySelectorAll('[data-online-count]').forEach((el) => (el.innerHTML = onlineCountText()));
}

let save: Save;
let onChange: () => void = () => undefined;

/** Name to show for the current player, online or off. */
export function playerName(): string {
  return session.account?.name ?? save.name ?? '';
}

export function signedIn(): boolean {
  return Boolean(session.account?.name);
}

/** A guest whose runs are on the boards under a placeholder (Guest12345) until they choose a name. */
export function unclaimed(): boolean {
  return GUEST_NAME.test(session.account?.name ?? '');
}

/**
 * Put a player with no account on the boards: a guest account under a placeholder name, so
 * their runs are posted (and they can see where they placed if they come back). Choosing a
 * name later renames the same account, runs and all. True once there is a named account.
 */
export async function ensureGuest(): Promise<boolean> {
  if (!ONLINE) return false;
  if (signedIn()) return true;
  // Signed in by email or X but still choosing a name: leave that to them.
  if (session.account) return false;
  for (let i = 0; i < 4; i++) {
    try {
      session.account = await playAsGuest(`Guest${10000 + Math.floor(Math.random() * 90000)}`, true);
      void afterSignIn();
      onChange();
      return true;
    } catch (e) {
      if (!/taken/i.test((e as Error).message)) return false;
    }
  }
  return false;
}

/**
 * Restore any session and sync. `changed` is called whenever the account changes
 * so the title screen can redraw.
 */
export async function initSocial(s: Save, changed: () => void) {
  save = s;
  onChange = changed;
  if (!ONLINE) return;
  try {
    session.account = await currentAccount();
  } catch {
    session.account = null;
  }
  session.ready = true;
  void onAuthChange(refreshAccount);
  void watchPlayerCount((n) => {
    playersOnline = n;
    renderOnlineCount();
  }).catch(() => undefined);
  if (signedIn()) void afterSignIn();
  onChange();
}

async function refreshAccount() {
  try {
    session.account = await currentAccount();
  } catch {
    return;
  }
  if (signedIn()) void afterSignIn();
  onChange();
}

/** Called once the account's progress has synced (main uses it to bring back unfinished runs). */
const syncedHooks: (() => void)[] = [];
export function onAccountSynced(cb: () => void) {
  syncedHooks.push(cb);
}

async function afterSignIn() {
  refreshReminders();
  await flushPending();
  await syncFromServer();
  await syncMeta();
  for (const cb of syncedHooks) cb();
  await backfill();
}

/** Once per account: rebuild per-hero records and Hall statues from past runs. */
async function backfill() {
  const acc = session.account;
  if (!acc || meta.heroBackfill >= BACKFILL_VERSION) return;
  try {
    await backfillHeroes(await myRunLogs(acc.id));
    onChange();
  } catch {
    // Try again next visit.
  }
}

/** Merge progress saved on the account with this device's, then save the result back. */
/** Accounts given every cosmetic and title (the game's maker). */
const KEEPERS = ['ad5d6ad6-bd7b-4952-a0cb-9917d15909fd'];

/** Set once this session's progress has been merged with the account's: nothing is pushed before
 *  that, so a reset account can't be overwritten by this device's old copy in the meantime. */
let metaSynced = false;
const RESET_SEEN = 'omc:meta-reset';

async function syncMeta() {
  const acc = session.account;
  if (!acc) return;
  try {
    const [remote, { at: reset, fix }] = await Promise.all([loadRemoteMeta(acc.id), metaReset(acc.id)]);
    // The keeper reset this account (its progress was cheated), once per device per reset: either
    // just the fields in `fix` are set on this device's progress (the rest is kept and merged as
    // usual), or the account's copy is taken as it is, not merged with this device's.
    let seen = '';
    try {
      seen = localStorage.getItem(RESET_SEEN) ?? '';
    } catch {
      // Storage blocked: nothing on this device to keep anyway.
    }
    if (reset && seen !== reset) {
      if (replaceMeta(fix ? { ...meta, ...fix } : remote)) {
        try {
          localStorage.setItem(RESET_SEEN, reset);
          location.reload();
        } catch {
          // Can't mark it seen: don't reload into a loop.
        }
      }
      return;
    }
    if (remote) mergeMeta(remote as Partial<Meta>);
    if (!meta.patron && (await isPatron(acc.id)) && grantPatron()) {
      toast('❤️ Thank you for keeping the crypt open! The Patron of the Crypt title is yours in the Hall.');
    }
    if (KEEPERS.includes(acc.id) && grantVault()) toast('🗝️ The vault is open: every cloak, headpiece, aura, title and Hall decoration is yours.');
    metaSynced = true;
    await saveRemoteMeta(acc.id, meta);
    onChange();
  } catch {
    // Offline or not set up yet: progress stays on this device.
    metaSynced = true;
  }
}

// Push progress to the account shortly after it changes.
let metaTimer = 0;
onMetaChange(() => {
  if (!signedIn() || !metaSynced) return;
  window.clearTimeout(metaTimer);
  metaTimer = window.setTimeout(() => {
    const acc = session.account;
    if (acc) void saveRemoteMeta(acc.id, meta).catch((e: Error) => console.warn(e.message));
  }, 2500);
});

/** Pull this account's daily results so "one attempt a day" holds across devices. */
async function syncFromServer() {
  const acc = session.account;
  if (!acc) return;
  try {
    const [runs, resets] = await Promise.all([myRuns(acc.id), myDailyResets(acc.id)]);
    let changed = false;
    // A Daily the keeper reset (its run was removed): forget it here too, so it can be played again.
    // Once a new run for it is on the account, the reset has done its job and changes nothing.
    for (const n of resets) {
      if (save.daily[n] && !runs.some((r) => r.mode === 'daily' && r.daily_no === n)) {
        delete save.daily[n];
        // and take back the day it added to the streak counter, so playing it again adds it once
        if (save.streak.last === n) {
          save.streak.last = n - 1;
          save.streak.count = Math.max(0, save.streak.count - 1);
        }
        changed = true;
      }
    }
    for (const r of runs) {
      if (r.mode === 'daily' && r.daily_no && !save.daily[r.daily_no]) {
        save.daily[r.daily_no] = { floor: r.floor, kills: r.kills, turns: r.turns, relics: r.relics, killedBy: r.killed_by };
        changed = true;
      }
      if (r.mode === 'endless' && r.floor > save.bestEndless) {
        save.bestEndless = r.floor;
        changed = true;
      }
    }
    // The account's deepest run unlocks the depth auras on every device.
    noteDeepest(Math.max(save.bestEndless, ...runs.map((r) => r.floor)));
    // Dailies played on other devices count toward the streak too.
    if (noteStreak(streakStats(save, dailyNumber()))) changed = true;
    if (changed) {
      writeSave(save);
      onChange();
    }
  } catch {
    // Offline: local data is still correct for this device.
  }
}

// ---------- run submission ----------

/** Queue a finished run and try to upload it. Resolves to true once it is on the server. */
export async function recordRun(run: RunSubmission): Promise<boolean> {
  if (!ONLINE) return false;
  save.pending.push(run);
  save.pending = save.pending.slice(-30);
  writeSave(save);
  // A player without a name still goes on the board, as a guest they can claim later.
  if (!signedIn() && !(await ensureGuest())) return false;
  await flushPending();
  return !save.pending.includes(run);
}

/** Upload any queued runs now. */
export function syncNow(): Promise<void> {
  return flushPending();
}

let flushing: Promise<void> | null = null;

/** Upload queued runs one at a time; concurrent callers share the same pass. */
// A run left waiting (offline, or a sign-in that needed refreshing) goes up as soon as the
// connection is back or the game is opened again, not only after the next run.
if (typeof window !== 'undefined') {
  const retry = () => {
    if (save?.pending.length && signedIn()) void flushPending();
  };
  window.addEventListener('online', retry);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && retry());
}

function flushPending(): Promise<void> {
  flushing ??= doFlush().finally(() => (flushing = null));
  return flushing;
}

/** Say, once for each Daily, that the board refused it: most often an old copy of the game, playing another crypt. */
function dailyRefused(n: number) {
  try {
    if (localStorage.getItem('omc:daily-refused') === String(n)) return;
    localStorage.setItem('omc:daily-refused', String(n));
  } catch {
    return;
  }
  toast(`The board didn't take your Daily #${n}. This copy of the game may be out of date: reload to get the newest one.`);
}

function doFlush(): Promise<void> {
  return sendRuns({
    queue: () => save.pending,
    drop: (run) => {
      save.pending = save.pending.filter((r) => r !== run);
      writeSave(save);
    },
    ready: signedIn,
    submit: submitRun,
    today: dailyNumber(),
    refused: dailyRefused,
  });
}

let record: { at: number; value: Promise<{ name: string; floor: number } | null> } | null = null;

/** The deepest endless run anyone has made, cached for a few minutes. Null offline or on error. */
export function endlessRecord(): Promise<{ name: string; floor: number } | null> {
  if (!ONLINE) return Promise.resolve(null);
  if (!record || Date.now() - record.at > 5 * 60_000) {
    record = {
      at: Date.now(),
      value: endlessBoard(null, 1)
        .then((b) => (b.rows[0] ? { name: b.rows[0].name, floor: b.rows[0].floor } : null))
        .catch(() => null),
    };
  }
  return record.value;
}

// ---------- daily podium ----------

export interface PodiumFinish {
  dailyNo: number;
  place: number;
  total: number;
  /** In the top 10%, but not on the podium. */
  tenth?: boolean;
}

let podiumCheck: Promise<PodiumFinish[]> | null = null;

/**
 * Once a day is over, the top 3 of its Daily Descent win rewards. Looks back over the last
 * week of finished dailies the player hasn't been checked for, pays out any podium finish
 * once, and keeps each for its reward screen (unseen.ts) until the player has seen it.
 */
export function claimPodiums(): Promise<PodiumFinish[]> {
  const acc = session.account;
  if (!ONLINE || !acc) return Promise.resolve([]);
  podiumCheck ??= (async () => {
    const last = dailyNumber() - 1;
    const won: PodiumFinish[] = [];
    try {
      for (let d = Math.max(meta.podiumChecked + 1, last - 6, 1); d <= last; d++) {
        if (meta.podiums[d] || meta.tops[d]) continue;
        const b = await dailyBoard(d, acc.id, 1);
        const place = b.me?.rank ?? 0;
        const prize = PODIUM.find((p) => p.place === place);
        if (prize && grantPodium(d, place, prize.souls, prize.head)) {
          won.push({ dailyNo: d, place, total: b.total });
          notePrize(acc.id, { kind: 'podium', won: won.slice(-1) });
        }
        // The top tenth (of a big enough crowd) counts too; the podium's prize already paid for its own.
        const tenth = place > 0 && b.total >= TOP_TENTH.min && place <= Math.ceil(b.total * TOP_TENTH.share);
        if (tenth && grantTop(d, place, prize ? 0 : TOP_TENTH.souls) && !prize) {
          won.push({ dailyNo: d, place, total: b.total, tenth: true });
          notePrize(acc.id, { kind: 'tenth', won: won.slice(-1) });
        }
      }
      meta.podiumChecked = Math.max(meta.podiumChecked, last);
      saveMeta();
    } catch {
      // Offline or the board didn't load: try again next time.
    }
    podiumCheck = null;
    return won;
  })();
  return podiumCheck;
}

export interface WeeklyFinish {
  week: string;
  place: number;
  total: number;
}

let weeklyCheck: Promise<WeeklyFinish[]> | null = null;

/** Top 3 on last week's Endless board (or the week before, for players who were away)? Pay out once. */
export function claimWeekly(): Promise<WeeklyFinish[]> {
  const acc = session.account;
  if (!ONLINE || !acc) return Promise.resolve([]);
  weeklyCheck ??= (async () => {
    const won: WeeklyFinish[] = [];
    try {
      for (const week of [weekStart(2), weekStart(1)]) {
        if (week <= meta.weeklyChecked || meta.weekly[week]) continue;
        const { place, total } = await endlessWeekPlace(week, acc.id);
        const prize = WEEKLY.find((p) => p.place === place);
        if (prize && grantWeekly(week, place, prize.souls, prize.head)) {
          won.push({ week, place, total });
          notePrize(acc.id, { kind: 'weekly', won: won.slice(-1) });
        }
      }
      meta.weeklyChecked = weekStart(1);
      saveMeta();
    } catch {
      // Not set up yet or offline: try again next time.
    }
    weeklyCheck = null;
    return won;
  })();
  return weeklyCheck;
}

let heatCheck: Promise<WeeklyFinish[]> | null = null;

/** Top 3 on last week's Heat board (or the week before)? Pay out once. Only asked of players with Heat open. */
export function claimHeatWeekly(): Promise<WeeklyFinish[]> {
  const acc = session.account;
  if (!ONLINE || !acc || meta.heat.open < 1) return Promise.resolve([]);
  heatCheck ??= (async () => {
    const won: WeeklyFinish[] = [];
    try {
      for (const week of [weekStart(2), weekStart(1)]) {
        if (week <= meta.heatWeeklyChecked || meta.heatWeekly[week]) continue;
        const b = await heatBoard(week, acc.id, 1);
        const place = b.me?.rank ?? 0;
        const prize = HEAT_WEEKLY.find((p) => p.place === place);
        if (prize && grantHeatWeekly(week, place, prize.souls, prize.head)) {
          won.push({ week, place, total: b.total });
          notePrize(acc.id, { kind: 'heat', won: won.slice(-1) });
        }
      }
      meta.heatWeeklyChecked = weekStart(1);
      saveMeta();
    } catch {
      // Not set up yet or offline: try again next time.
    }
    heatCheck = null;
    return won;
  })();
  return heatCheck;
}

const reigning = new Map<number, Promise<Set<string>>>();

/** Who won yesterday's Daily Descent (ties share it): they wear a crown on the boards today. */
function reigningChampions(): Promise<Set<string>> {
  const d = dailyNumber() - 1;
  if (d < 1) return Promise.resolve(new Set());
  if (!reigning.has(d)) {
    reigning.set(
      d,
      dailyBoard(d, null, 5)
        .then((b) => new Set(b.rows.filter((r) => r.rank === 1).map((r) => r.user_id)))
        .catch(() => new Set<string>()),
    );
  }
  return reigning.get(d)!;
}

/** One line for the results screen, e.g. "#3 of 41 today". */
/** The share of today's players the last daily run beat, once known (for the share text). */
export let lastBeat: number | null = null;

export function clearBeat() {
  lastBeat = null;
}

export async function rankLine(mode: 'daily' | 'endless', dailyNo: number, floor: number): Promise<string> {
  const acc = session.account;
  if (!acc) {
    // Not on the board, but they can still see how they compare.
    if (mode !== 'daily') return '';
    const { total, below } = await dailyStanding(dailyNo, floor);
    if (!total) return "Nobody's on today's board yet. Claim a name to take #1";
    lastBeat = Math.round((below / total) * 100);
    return `You beat ${lastBeat}% of today's ${total} delvers. Claim a name to join them`;
  }
  const board = mode === 'daily' ? await dailyBoard(dailyNo, acc.id, 1) : await endlessBoard(acc.id, 1);
  if (!board.me) return '';
  if (mode === 'daily') {
    if (board.total <= 1) return "Rank #1 of 1. You're the first to fall today";
    const below = await dailyBelow(dailyNo, board.me.rank);
    lastBeat = Math.round((below / (board.total - 1)) * 100);
    return `You beat ${lastBeat}% of today's delvers · Rank #${board.me.rank} of ${board.total}`;
  }
  return board.me.floor > floor
    ? `Your best: floor ${board.me.floor} · #${board.me.rank} of ${board.total}`
    : `Rank #${board.me.rank} of ${board.total} all-time`;
}

// ---------- sign-in screens ----------

type Step = 'start' | 'claim' | 'email' | 'code' | 'link' | 'name';

/** `home`: where Back on the email screen goes, when that isn't the name screen (the app's welcome). */
export function showLogin(back: () => void, step: Step = 'start', email = '', home?: () => void) {
  if (ONLINE) save.seenOnlineLogin = true;
  else save.seenLogin = true;
  writeSave(save);
  const done = () => {
    onChange();
    back();
  };

  if (!ONLINE) {
    showOverlay('login', `
      <h2>Who descends?</h2>
      <p class="sub">Pick a name for your runs. Progress is saved on this device.</p>
      ${nameForm(save.name || randomName(), 'Enter the crypt')}
      <button class="link-btn" id="skip">Skip for now</button>`);
    wireDice();
    onSubmit('#name-form', (form) => {
      const name = field(form, 'name');
      const bad = validName(name);
      if (bad) return formStatus(form, bad);
      save.name = name;
      writeSave(save);
      done();
    });
    on('#skip', done);
    return;
  }

  if (step === 'start' || step === 'claim') {
    // 'claim': asked after a run, when the player has just seen where they'd place.
    const claim = step === 'claim';
    showOverlay('login', `
      <h2>${claim && !unclaimed() ? 'Put your name on the board' : 'Claim your name'}</h2>
      <p class="sub">${unclaimed() ? `Your runs are on the boards as ${esc(playerName())}. Pick a name and they'll show under it, past days included.` : claim ? "Your run goes up on today's board, and your streak and gifts are kept safe." : 'Your name goes on the leaderboards. Progress is saved to your account.'}</p>
      ${nameForm(save.name || randomName(), claim ? 'Save my place' : 'Enter the crypt')}
      ${PORTAL ? '<p class="fine">Your runs go on the leaderboards under this name.</p>' : `<p class="fine">Starts a guest account on this device. Add an email later to play on other devices too.</p>
      <div class="divider"><span>or sign in</span></div>
      ${X_LOGIN ? '<button class="btn x" id="x-login">Continue with 𝕏</button>' : ''}
      <button class="btn" id="email-login">Continue with email</button>`}
      <button class="link-btn" id="skip">${claim ? 'Not now' : 'Skip, play without a leaderboard'}</button>`);
    wireDice();
    onSubmit('#name-form', async (form) => {
      formStatus(form, 'Entering…', true);
      try {
        session.account = await playAsGuest(field(form, 'name'));
        toast(`Welcome, ${session.account.name}`);
        void afterSignIn();
        done();
      } catch (e) {
        formStatus(form, (e as Error).message);
      }
    });
    on('#x-login', () => void signInWithX().catch((e) => toast((e as Error).message)));
    on('#email-login', () => showLogin(back, 'email'));
    on('#skip', done);
    return;
  }

  if (step === 'email') {
    // A guest already playing here: the email goes onto this account (name, runs and all), not a
    // new one. Only an email that already has its own account signs in to that one instead.
    const guest = session.account?.kind === 'guest';
    const name = session.account?.name;
    showOverlay('login', `
      <h2>Sign in</h2>
      <p class="sub">${guest ? `We'll email you a link and code. ${name && !GUEST_NAME.test(name) ? `Your name ${esc(name)} and your runs` : 'Your runs'} come with you. No password.` : "We'll email you a sign-in link and code. No password."}</p>
      <form id="email-form" class="form">
        <input name="email" type="email" autocomplete="email" placeholder="you@example.com" required />
        <button class="btn primary" type="submit">Send sign-in email</button>
        <p class="form-status" role="status"></p>
      </form>
      <button class="link-btn" id="back">Back</button>`);
    onSubmit('#email-form', async (form) => {
      const addr = field(form, 'email');
      formStatus(form, 'Sending…', true);
      try {
        if (guest) {
          try {
            await linkEmail(addr);
            return showLogin(back, 'link', addr, home);
          } catch (e) {
            if (!/already has an account/.test((e as Error).message)) throw e;
          }
        }
        await sendEmailLink(addr);
        showLogin(back, 'code', addr, home);
      } catch (e) {
        formStatus(form, (e as Error).message);
      }
    });
    on('#back', () => (home ? home() : showLogin(back, 'start')));
    return;
  }

  if (step === 'code') {
    showOverlay('login', `
      <h2>Check your email</h2>
      <p class="sub">Sent to ${esc(email)}. Tap the sign-in link in the email.</p>
      <p class="fine">If the email shows a code, you can type it here instead. Handy when the link opens in a different browser.</p>
      <form id="code-form" class="form">
        <input name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="12345678" maxlength="14" required />
        <button class="btn primary" type="submit">Sign in</button>
        <p class="form-status" role="status"></p>
      </form>
      <button class="link-btn" id="back">Use a different email</button>`);
    onSubmit('#code-form', async (form) => {
      formStatus(form, 'Checking…', true);
      try {
        session.account = await verifyEmailCode(email, field(form, 'code'));
        if (!session.account.name) return showLogin(back, 'name');
        toast(`Welcome back, ${session.account.name}`);
        void afterSignIn();
        done();
      } catch (e) {
        formStatus(form, (e as Error).message);
      }
    });
    on('#back', () => showLogin(back, 'email', '', home));
    return;
  }

  if (step === 'link') {
    // The guest's email is on its way: its link or code makes this same account a permanent one.
    showOverlay('login', `
      <h2>Check your email</h2>
      <p class="sub">Sent to ${esc(email)}. Tap the link in the email to keep this account.</p>
      <p class="fine">If the email shows a code, you can type it here instead. Handy when the link opens in a different browser.</p>
      <form id="link-code-form" class="form">
        <input name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="12345678" maxlength="14" required />
        <button class="btn primary" type="submit">Save</button>
        <p class="form-status" role="status"></p>
      </form>
      <button class="link-btn" id="back">Use a different email</button>`);
    onSubmit('#link-code-form', async (form) => {
      formStatus(form, 'Checking…', true);
      try {
        session.account = await verifyLinkCode(email, field(form, 'code'));
        toast('🔒 Saved! Sign in with that email on any device to pick up where you left off.');
        done();
      } catch (e) {
        formStatus(form, (e as Error).message);
      }
    });
    on('#back', () => showLogin(back, 'email', '', home));
    return;
  }

  // step === 'name': signed in but no profile yet
  showOverlay('login', `
    <h2>Choose your name</h2>
    <p class="sub">This is how you'll appear on the leaderboards.</p>
    ${nameForm(randomName(), 'Save name')}
    <div class="card fine" id="name-mine" hidden>
      <p><b>Is it yours?</b> A name picked as a guest stays in the browser you played in, so signing in here made a new, empty account.</p>
      <p>Tap below, then open the game where you played and add this email under Profile → Keep your progress. From then on this email signs you in to your name anywhere.</p>
      <button class="btn" id="name-undo">It's mine: undo this sign-in</button>
      <p class="form-status" role="status"></p>
    </div>
    <button class="link-btn" id="name-signout">Sign out</button>`);
  wireDice();
  onSubmit('#name-form', async (form) => {
    formStatus(form, 'Saving…', true);
    try {
      await setName(field(form, 'name'));
      session.account = await currentAccount();
      void afterSignIn();
      done();
    } catch (e) {
      const msg = (e as Error).message;
      formStatus(form, msg);
      const mine = document.getElementById('name-mine');
      if (mine && /taken/i.test(msg)) mine.hidden = false;
    }
  });
  const leave = () => {
    session.account = null;
    onChange();
    back();
  };
  on('#name-undo', async () => {
    const status = document.querySelector<HTMLElement>('#name-mine .form-status');
    if (status) status.textContent = 'Undoing…';
    try {
      await forgetNewAccount();
      toast('Undone. Now add the email from the game where you played.');
      leave();
    } catch (e) {
      if (status) status.textContent = (e as Error).message;
    }
  });
  on('#name-signout', async () => {
    await signOut().catch(() => undefined);
    leave();
  });
}

function nameForm(value: string, label: string): string {
  return `
    <form id="name-form" class="form">
      <div class="name-row">
        <input name="name" value="${esc(value)}" maxlength="16" autocomplete="nickname" spellcheck="false" aria-label="Name" required />
        <button type="button" class="icon-btn dice" id="dice" aria-label="Random name">🎲</button>
      </div>
      <button class="btn primary" type="submit">${label}</button>
      <p class="form-status" role="status"></p>
    </form>`;
}

function wireDice() {
  on('#dice', () => {
    const input = document.querySelector<HTMLInputElement>('#name-form [name=name]');
    if (input) input.value = randomName();
  });
}

/**
 * A name box right on the results screen, for a guest (or a player with no account yet):
 * type a name, press Save, and their runs go on the boards under it, past days included.
 */
export function claimInlineHtml(sub: string): string {
  return `
    <form class="form claim-inline" id="claim-form">
      <label for="claim-name">✍️ Put your name on the board</label>
      <small class="claim-sub">${sub}</small>
      <div class="name-row">
        <input id="claim-name" name="name" maxlength="16" placeholder="Your name" autocomplete="nickname" spellcheck="false" autocapitalize="off" enterkeyhint="done" required />
        <button type="button" class="icon-btn dice" id="claim-dice" aria-label="Random name">🎲</button>
      </div>
      <button class="btn primary" type="submit">Save my name</button>
      <p class="form-status" role="status"></p>
      ${PORTAL ? '' : '<button type="button" class="link-btn" id="claim-more">Have an account? Sign in</button>'}
    </form>`;
}

/** Wire the name box: `after` once the name is saved, `signIn` for players with an account. */
export function wireClaimInline(after: () => void, signIn: () => void) {
  on('#claim-dice', () => {
    const input = document.querySelector<HTMLInputElement>('#claim-name');
    if (input) input.value = randomName();
  });
  onSubmit('#claim-form', async (form) => {
    formStatus(form, 'Saving…', true);
    try {
      session.account = await playAsGuest(field(form, 'name'));
      if (ONLINE) save.seenOnlineLogin = true;
      writeSave(save);
      toast(`Welcome, ${session.account.name}`);
      void afterSignIn();
      onChange();
      after();
    } catch (e) {
      formStatus(form, (e as Error).message);
    }
  });
  on('#claim-more', signIn);
}

// ---------- keep your name ----------
// A guest who picked a name has it only in this browser: clear its data, switch browsers or use a
// private window, and the name is lost for good (still taken, with no way back in). Adding an email
// turns that same account into a permanent one, runs and all.

const KEEP_SENT_KEY = 'omc:keep-sent';
const KEEP_LATER_KEY = 'omc:keep-later';
/** "Not now" quiets the prompt for this long. */
const KEEP_LATER_MS = 3 * 24 * 3600 * 1000;

function keepStore(key: string, value?: string | null): string {
  try {
    if (value === null) localStorage.removeItem(key);
    else if (value !== undefined) localStorage.setItem(key, value);
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

/** A guest with a chosen name, who would lose it with this browser's data. */
export function needsKeep(): boolean {
  const a = session.account;
  return !PORTAL && ONLINE && Boolean(a && a.kind === 'guest' && a.name && !GUEST_NAME.test(a.name));
}

/** The prompt to add an email and keep the name. `nag` false respects "Not now" (the title screen). */
export function keepNameHtml(nag = true): string {
  if (!needsKeep()) return '';
  const name = esc(session.account!.name!);
  const sent = keepStore(KEEP_SENT_KEY);
  if (sent) {
    return `<div class="keep-name sent" id="keep-name">📬 Check <b>${esc(sent)}</b> and tap the link to keep <b>${name}</b> for good.
      ${linkCodeHtml('keep-code')}
      <button type="button" class="link-btn" id="keep-again">Use another email</button></div>`;
  }
  if (!nag && Date.now() - Number(keepStore(KEEP_LATER_KEY) || 0) < KEEP_LATER_MS) return '';
  return `
    <form class="form keep-name" id="keep-form">
      <label for="keep-email">🔒 Keep the name ${name}</label>
      <small class="claim-sub">It's only saved in this browser. Add an email and you can sign in anywhere, and never lose it. No password.</small>
      <div class="name-row">
        <input id="keep-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" enterkeyhint="send" required />
        <button class="btn" type="submit">Keep it</button>
      </div>
      <p class="form-status" role="status"></p>
      ${nag ? '' : '<button type="button" class="link-btn" id="keep-later">Not now</button>'}
    </form>`;
}

/** Where the email's link opens in another browser: type its code here instead. */
function linkCodeHtml(id: string): string {
  return `<form class="form link-code" id="${id}">
      <small class="claim-sub">Link opened in a different browser? Type the code from the email here instead.</small>
      <div class="name-row">
        <input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,14}" maxlength="14" placeholder="12345678" aria-label="Code from the email" required />
        <button class="btn" type="submit">Save</button>
      </div>
      <p class="form-status" role="status"></p>
    </form>`;
}

/** Wire a code form: on success the guest is now a full account, and `done` runs. */
function wireLinkCode(id: string, email: () => string, done: () => void) {
  onSubmit(`#${id}`, async (form) => {
    formStatus(form, 'Checking…', true);
    try {
      session.account = await verifyLinkCode(email(), field(form, 'code'));
      done();
    } catch (e) {
      formStatus(form, (e as Error).message);
    }
  });
}

/** Wire the prompt. It redraws itself in place (to say "check your inbox", say). */
export function wireKeepName(nag = true) {
  const redraw = () => {
    const el = document.getElementById('keep-form') ?? document.getElementById('keep-name');
    if (!el) return;
    el.outerHTML = keepNameHtml(nag);
    wireKeepName(nag);
  };
  onSubmit('#keep-form', async (form) => {
    const email = field(form, 'email');
    formStatus(form, 'Sending…', true);
    try {
      await linkEmail(email);
      keepStore(KEEP_SENT_KEY, email);
      redraw();
    } catch (e) {
      formStatus(form, (e as Error).message);
    }
  });
  wireLinkCode('keep-code', () => keepStore(KEEP_SENT_KEY), () => {
    keepStore(KEEP_SENT_KEY, null);
    toast('🔒 Saved! Sign in with that email on any device to pick up where you left off.');
    redraw();
    onChange();
  });
  on('#keep-again', () => {
    keepStore(KEEP_SENT_KEY, null);
    redraw();
  });
  on('#keep-later', () => {
    keepStore(KEEP_LATER_KEY, String(Date.now()));
    document.getElementById('keep-form')?.remove();
  });
}

/** Called when a redirect sign-in lands without a profile, so we can ask for a name. */
export function needsName(): boolean {
  return Boolean(session.account && !session.account.name);
}

// ---------- profile ----------

function remindersCard(): string {
  if (remindersNeedInstall()) {
    return `<div class="card"><div>🔔 Daily reminders</div><p class="fine">On iPhone and iPad, add the game to your home screen first (Share → Add to Home Screen), then turn reminders on from the app.</p></div>`;
  }
  if (!remindersAvailable()) return '';
  const p = reminderPrefs();
  // The Play app keeps its own, about the Daily only.
  const inApp = appReminders() !== null;
  return `<div class="card reminders">
      <div>🔔 Daily reminders</div>
      <label class="check"><input type="checkbox" id="rem-morning" ${p?.morning ? 'checked' : ''} /> 8 AM: a new crypt is open</label>
      <label class="check"><input type="checkbox" id="rem-evening" ${p?.evening ? 'checked' : ''} /> 7 PM: if you haven't descended yet</label>
      ${inApp ? '' : `<label class="check"><input type="checkbox" id="rem-rivals" ${p?.rivals ? 'checked' : ''} /> Rivals: when someone passes you on a leaderboard</label>
      <label class="check"><input type="checkbox" id="rem-mentions" ${p?.mentions ? 'checked' : ''} /> Chat: when someone @mentions you</label>
      <label class="check"><input type="checkbox" id="rem-races" ${p?.races ? 'checked' : ''} /> Races: when someone is waiting for a live race (not before 9 AM or after 10 PM)</label>`}
      <p class="fine" id="rem-status" role="status">Your local time. Skipped on days you've already played.</p>
    </div>`;
}

function wireReminders() {
  const morning = document.querySelector<HTMLInputElement>('#rem-morning');
  const evening = document.querySelector<HTMLInputElement>('#rem-evening');
  const rivals = document.querySelector<HTMLInputElement>('#rem-rivals');
  const mentions = document.querySelector<HTMLInputElement>('#rem-mentions');
  const races = document.querySelector<HTMLInputElement>('#rem-races');
  const status = document.querySelector<HTMLElement>('#rem-status');
  if (!morning || !evening || !status) return;
  const boxes = [morning, evening, rivals, mentions, races].filter((b) => b !== null);
  const change = async () => {
    boxes.forEach((b) => (b.disabled = true));
    status.textContent = 'Saving…';
    try {
      await enableReminders({ morning: morning.checked, evening: evening.checked, rivals: Boolean(rivals?.checked), mentions: Boolean(mentions?.checked), races: Boolean(races?.checked) });
      status.textContent = boxes.some((b) => b.checked) ? 'Notifications on. Your local time.' : 'Notifications off.';
    } catch (e) {
      const p = reminderPrefs();
      morning.checked = Boolean(p?.morning);
      evening.checked = Boolean(p?.evening);
      if (rivals) rivals.checked = Boolean(p?.rivals);
      if (mentions) mentions.checked = Boolean(p?.mentions);
      if (races) races.checked = Boolean(p?.races);
      status.textContent = (e as Error).message;
    }
    boxes.forEach((b) => (b.disabled = false));
  };
  boxes.forEach((b) => b.addEventListener('change', change));
}

function emailRemindersCard(): string {
  return `<div class="card">
      <div>📧 Email reminders</div>
      <label class="check"><input type="checkbox" id="rem-email" disabled /> 8 AM: email me when a new crypt opens</label>
      <p class="fine" id="rem-email-status" role="status">Sent to ${esc(session.account?.email ?? '')}. Skipped on days you've played.</p>
    </div>`;
}

function wireEmailReminders() {
  const box = document.querySelector<HTMLInputElement>('#rem-email');
  const status = document.querySelector<HTMLElement>('#rem-email-status');
  if (!box || !status) return;
  void getEmailReminder().then((on) => {
    if (on === null) return void (box.closest('.card') as HTMLElement | null)?.remove();
    box.checked = on;
    box.disabled = false;
  });
  box.addEventListener('change', async () => {
    box.disabled = true;
    try {
      await setEmailReminder(box.checked, timeZone());
      try {
        if (box.checked && session.account) localStorage.setItem('omc:email-reminders', session.account.id);
        else localStorage.removeItem('omc:email-reminders');
      } catch {
        // Private mode: nothing to remember.
      }
      status.textContent = box.checked ? 'Email reminders on. Your local time.' : 'Email reminders off.';
    } catch (e) {
      box.checked = !box.checked;
      status.textContent = (e as Error).message;
    }
    box.disabled = false;
  });
}

export function showProfile(back: () => void) {
  const acc = session.account;
  if (ONLINE && !acc?.name) return showLogin(back, acc ? 'name' : 'start');
  const today = dailyNumber();
  const kindLabel = !ONLINE
    ? 'Saved on this device'
    : acc!.kind === 'guest'
      ? 'Guest account (this device only)'
      : acc!.kind === 'x'
        ? 'Signed in with 𝕏'
        : `Signed in as ${esc(acc!.email ?? '')}`;

  showOverlay('profile', `
    <h2>${esc(playerName() || 'Nameless')}</h2>
    <p class="sub">${kindLabel}</p>
    <div class="card name-card">
      <div class="name-card-head">Your name on the boards</div>
      ${namePreviewHtml(playerName())}
      ${titlePickerHtml()}
      ${namePickerHtml()}
    </div>
    <div class="stat-grid" id="stats">${statGrid(localStats(today))}</div>
    <details class="card">
      <summary>Change name</summary>
      ${nameForm(playerName() || randomName(), 'Save name')}
    </details>
    ${
      acc?.kind === 'guest' && !PORTAL
        ? `<div class="card">
            <div>Keep your progress</div>
            <p class="fine">Add an email so you can sign in on any device. Guest progress is lost if this browser's data is cleared.</p>
            <form id="link-form" class="form">
              <input name="email" type="email" autocomplete="email" placeholder="you@example.com" required />
              <button class="btn" type="submit">Add email</button>
              <p class="form-status" role="status"></p>
            </form>
          </div>`
        : ''
    }
    ${acc || appReminders() ? remindersCard() : ''}
    ${acc?.email ? emailRemindersCard() : ''}
    <button class="btn primary" id="back">Back</button>
    ${acc ? '<button class="link-btn" id="signout">Sign out</button>' : ''}`);
  wireReminders();
  wireEmailReminders();
  // (a pick redraws the screen where it was scrolled to)
  wireNamePicker(() => {
    const top = overlay.scrollTop;
    showProfile(back);
    overlay.scrollTop = top;
  });

  wireDice();
  onSubmit('#name-form', async (form) => {
    const name = field(form, 'name');
    if (!ONLINE) {
      const bad = validName(name);
      if (bad) return formStatus(form, bad);
      save.name = name;
      writeSave(save);
      return showProfile(back);
    }
    formStatus(form, 'Saving…', true);
    try {
      await setName(name);
      session.account = { ...acc!, name };
      onChange();
      showProfile(back);
    } catch (e) {
      formStatus(form, (e as Error).message);
    }
  });
  onSubmit('#link-form', async (form) => {
    formStatus(form, 'Sending…', true);
    try {
      const email = field(form, 'email');
      await linkEmail(email);
      formStatus(form, 'Check your inbox and tap the confirmation link.');
      if (!document.getElementById('link-code')) {
        form.insertAdjacentHTML('afterend', linkCodeHtml('link-code'));
        wireLinkCode('link-code', () => email, () => {
          toast('🔒 Saved! Sign in with that email on any device to pick up where you left off.');
          onChange();
          showProfile(back);
        });
      }
    } catch (e) {
      formStatus(form, (e as Error).message);
    }
  });
  on('#back', back);
  on('#signout', async () => {
    if (acc?.kind === 'guest' && !confirm('Sign out of a guest account? You will not be able to sign back in to it.')) return;
    await disableReminders().catch(() => undefined);
    await signOut();
    session.account = null;
    onChange();
    back();
  });

  if (acc) {
    void myRuns(acc.id)
      .then((runs) => {
        if (screen !== 'profile') return;
        const daily = runs.filter((r) => r.mode === 'daily');
        const endless = runs.filter((r) => r.mode === 'endless');
        $stats(
          statGrid({
            runs: runs.length,
            kills: runs.reduce((n, r) => n + r.kills, 0),
            bestDaily: Math.max(0, ...daily.map((r) => r.floor)),
            bestEndless: Math.max(0, ...endless.map((r) => r.floor)),
            dailies: daily.length,
            streak: currentStreak(save, today),
          }),
        );
      })
      .catch(() => undefined);
  }
}

function $stats(html: string) {
  const el = document.getElementById('stats');
  if (el) el.innerHTML = html;
}

interface Stats {
  runs: number;
  kills: number;
  bestDaily: number;
  bestEndless: number;
  dailies: number;
  streak: number;
}

function localStats(today: number): Stats {
  return {
    runs: save.totals.runs,
    kills: save.totals.kills,
    bestDaily: Math.max(save.totals.bestDaily, ...Object.values(save.daily).map((d) => d.floor)),
    bestEndless: save.bestEndless,
    dailies: Object.keys(save.daily).length,
    streak: currentStreak(save, today),
  };
}

function statGrid(s: Stats): string {
  const cell = (v: number, label: string) => `<div><b>${v}</b>${label}</div>`;
  return [
    cell(s.bestDaily, 'BEST DAILY'),
    cell(s.bestEndless, 'BEST ENDLESS'),
    cell(s.streak, 'DAY STREAK'),
    cell(s.dailies, 'DAILIES'),
    cell(s.runs, 'RUNS'),
    cell(s.kills, 'KILLS'),
  ].join('');
}

// ---------- leaderboards ----------

type Tab = 'today' | 'yesterday' | 'endless' | 'horde' | 'night';

/** Rows shown at first, and after tapping Show more. */
const BOARD_FIRST = 25;
const BOARD_MORE = 100;

const PERIODS: [EndlessPeriod, string][] = [
  ['all', 'All time'],
  ['week', 'This week'],
  ['day', 'Today'],
  ['heat', '🔥 Heat'],
  [`era${ERAS[0].id}`, '📜 Eras'],
];

/** What a board's top places win when it closes, shown above it. */
function prizeStripHtml(tab: Tab, period: EndlessPeriod, today: number): string {
  const head = (id: string) => (id && HEAD_BY_ID[id] ? HEAD_BY_ID[id].name : '');
  const places = (list: { medal: string; souls: number; head: string }[]) =>
    list.map((p) => `<span>${p.medal} ${head(p.head) ? `<b>${esc(head(p.head))}</b> + ` : ''}${p.souls} Souls</span>`).join('');
  let when = '';
  let prizes = '';
  if (tab === 'today') {
    when = `When Daily #${today} ends`;
    prizes = `${places(PODIUM)}<span>⭐ Top 10%: ${TOP_TENTH.souls} Souls and the Gilded Delver title. Get there ${TOP_TENTH.heads} times: <b>${esc(head(TOP_TENTH.head))}</b></span>`;
  } else if (tab === 'endless' && period === 'week') {
    when = "When the week ends (Sunday night, Central)";
    prizes = places(WEEKLY);
  } else if (tab === 'endless' && period === 'heat') {
    when = "When the week ends (Sunday night, Central)";
    prizes = places(HEAT_WEEKLY);
  } else {
    return '';
  }
  return `<div class="prize-strip"><small>🏆 ${when}, the top places win:</small><div class="prize-list">${prizes}</div></div>`;
}

export function showLeaderboard(back: () => void, tab: Tab = 'today', limit = BOARD_FIRST, period: EndlessPeriod = 'all', hordeDay = 0) {
  const today = dailyNumber();
  const horde = hordeDay > 0 && hordeDay < today ? hordeDay : today;
  const again = () => showLeaderboard(back, tab, limit, period, horde);
  const era = eraOf(period);
  const tabs: [Tab, string][] = [
    ['today', `Daily #${today}`],
    ['yesterday', `#${today - 1}`],
    ['endless', 'Endless'],
    ['horde', '🛡️ Horde'],
    ['night', '🌙 Night'],
  ];
  showOverlay('board', `
    <button class="back-top" id="back-top" aria-label="Back">← Back</button>
    <h2>Leaderboard</h2>
    <div class="tabs" role="tablist">
      ${tabs
        .filter(([t]) => t !== 'yesterday' || today > 1)
        .map(([t, label]) => `<button role="tab" data-tab="${t}" aria-selected="${t === tab}">${label}</button>`)
        .join('')}
    </div>
    ${
      tab === 'endless' || tab === 'night'
        ? `<div class="subtabs" role="tablist" aria-label="Period">${PERIODS.filter(([p]) => tab === 'endless' || (p !== 'day' && p !== 'heat')).map(
            ([p, label]) => `<button role="tab" data-period="${p}" aria-selected="${p === period || (Boolean(era) && p.startsWith('era'))}">${label}</button>`,
          ).join('')}</div>${
            era && tab === 'endless'
              ? `<div class="subtabs eras" role="tablist" aria-label="Era">${ERAS.map((e) => `<button role="tab" data-period="era${e.id}" aria-selected="${e.id === era.id}">${e.name}</button>`).join('')}</div>`
              : ''
          }`
        : tab === 'horde' && today > 1
          ? `<div class="subtabs" role="tablist" aria-label="Day"><button role="tab" data-hday="${today}" aria-selected="${horde === today}">Today</button><button role="tab" data-hday="${today - 1}" aria-selected="${horde !== today}">#${today - 1}</button></div>`
          : ''
    }
    <p class="fine">${tab === 'horde' ? (horde === today ? `Today's Horde #${today}: everyone's best score. ` : `Horde #${horde}: everyone's best score. `) : ''}${tab === 'night' ? `The Night Shift: everyone's best night, by how many they put down${period === 'week' ? ', since Monday (Central Time)' : ''}. ` : ''}${era && tab === 'endless' ? `${esc(era.name)}, ${esc(era.when)}: each player's best Endless run under these rules. ${esc(era.about)} ` : ''}${tab === 'endless' && period === 'heat' ? 'This week\'s best Heat runs (since Monday, Central Time): highest Heat first, then deepest. ' : tab === 'endless' && period !== 'all' && !era ? `Best endless run ${period === 'week' ? 'since Monday' : 'since midnight'} (Central Time). ` : ''}Tap a name to visit their Crypt Hall.${tab === 'yesterday' || tab === 'endless' || (tab === 'horde' && horde < today) ? ' <span>Tap ▶ to watch a run.</span>' : ''}</p>
    ${prizeStripHtml(tab, period, today)}
    <div id="board-body" class="board"><p class="sub">Summoning the dead…</p></div>
    ${signedIn() && !unclaimed() ? '' : `<button class="btn" id="join">${unclaimed() ? `Claim your name<small>You're on the boards as ${esc(playerName())}</small>` : 'Claim a name to join'}</button>`}
    <button class="btn primary" id="back">Back</button>`);
  document.querySelectorAll<HTMLButtonElement>('.tabs button').forEach((b) =>
    b.addEventListener('click', () => showLeaderboard(back, b.dataset.tab as Tab)),
  );
  document.querySelectorAll<HTMLButtonElement>('.subtabs button').forEach((b) =>
    b.addEventListener('click', () =>
      b.dataset.hday ? showLeaderboard(back, 'horde', BOARD_FIRST, 'all', Number(b.dataset.hday)) : showLeaderboard(back, tab === 'night' ? 'night' : 'endless', BOARD_FIRST, b.dataset.period as EndlessPeriod),
    ),
  );
  on('#back', back);
  on('#back-top', back);
  on('#join', () => showLogin(() => showLeaderboard(back, tab, BOARD_FIRST, period)));

  const uid = session.account?.id ?? null;
  if (tab === 'night') {
    const p = period === 'week' ? 'week' : 'all';
    void nightBoard(p)
      .then((rows) => {
        const body = document.getElementById('board-body');
        if (screen !== 'board' || !body) return;
        body.innerHTML = nightBoardHtml(rows ?? [], p);
        mountPodium(body, 'night', rows ?? []);
        paintBoardNames(body);
        body.querySelectorAll<HTMLElement>('[data-hall]').forEach((li) =>
          li.addEventListener('click', () => showPublicHall(li.dataset.hall!, () => showLeaderboard(back, 'night', BOARD_FIRST, p))),
        );
      })
      .catch(() => {
        const body = document.getElementById('board-body');
        if (body) body.innerHTML = '<p class="sub">Could not reach the board. Try again in a moment.</p>';
      });
    return;
  }
  if (tab === 'horde') {
    void hordeBoard(horde)
      .then((rows) => {
        const body = document.getElementById('board-body');
        if (screen !== 'board' || !body) return;
        const list = rows ?? [];
        body.innerHTML = hordeBoardHtml(list, horde < today);
        mountPodium(body, 'horde', list);
        paintBoardNames(body);
        body.querySelectorAll<HTMLElement>('[data-hall]').forEach((li) =>
          li.addEventListener('click', () => showPublicHall(li.dataset.hall!, again)),
        );
        wireWatch(body, (i) => {
          const r = list[i];
          return r && { q: { mode: 'horde', name: r.name, daily: horde, score: r.score }, info: { mode: 'horde', dailyNo: horde, name: r.name, earned: r.earned, hero: r.hero, look: r.outfit_look, head: r.outfit_head, aura: r.outfit_aura, label: `Horde #${horde}` } };
        }, again);
      })
      .catch(() => {
        const body = document.getElementById('board-body');
        if (body) body.innerHTML = '<p class="sub">Could not reach the board. Try again in a moment.</p>';
      });
    return;
  }
  const fill = (n: number) => {
    const load: Promise<Board> =
      tab === 'endless' ? endlessBoard(uid, n, period) : dailyBoard(tab === 'today' ? today : today - 1, uid, n);
    return Promise.all([load, reigningChampions()])
      .then(([b, champs]) => {
        if (screen !== 'board') return;
        const body = document.getElementById('board-body');
        if (!body) return;
        const watchable = tab === 'endless' || tab === 'yesterday';
        body.innerHTML = boardHtml(b, uid, tab, n < BOARD_MORE, champs, period, watchable);
        mountPodium(body, tab === 'endless' ? 'endless' : 'daily', b.rows);
        paintBoardNames(body);
        const rows = b.me ? [...b.rows, b.me] : b.rows;
        const day = tab === 'today' ? today : today - 1;
        if (watchable)
          wireWatch(body, (i) => {
            const r = rows[i];
            if (!r) return null;
            const info = { name: r.name, earned: r.earned, hero: r.hero, look: r.outfit_look, head: r.outfit_head, aura: r.outfit_aura };
            return tab === 'endless'
              ? { q: { mode: 'endless', user: r.user_id, floor: r.floor, kills: r.kills, turns: r.turns }, info: { ...info, mode: 'endless', dailyNo: 0, label: r.heat ? `Endless · Heat ${r.heat}` : 'Endless' } }
              : { q: { mode: 'daily', user: r.user_id, daily: day }, info: { ...info, mode: 'daily', dailyNo: day, label: `Daily #${day}` } };
          }, () => showLeaderboard(back, tab, n, period));
        body.querySelectorAll<HTMLElement>('[data-hall]').forEach((li) =>
          li.addEventListener('click', () => showPublicHall(li.dataset.hall!, () => showLeaderboard(back, tab, n, period))),
        );
        const more = body.querySelector<HTMLButtonElement>('#board-more');
        more?.addEventListener('click', () => {
          more.disabled = true;
          more.textContent = 'Summoning more…';
          void fill(BOARD_MORE);
        });
      })
      .catch((e) => {
        const body = document.getElementById('board-body');
        if (body) body.innerHTML = `<p class="sub">${esc((e as Error).message)}</p>`;
      });
  };
  void fill(limit);
}

/** Dress the names on a board in their players' name styles. */
export function paintBoardNames(root: ParentNode) {
  paintNames(root, playerName(), ONLINE ? nameStyles : null);
  if (ONLINE) paintOnline(root);
}

/** Who was online when last asked, and when: a board opened again within the minute asks nothing. */
const onlineSeen = new Map<string, { on: boolean; at: number }>();
const ONLINE_FRESH_MS = 45_000;

/** A green dot after each name whose player has the game open right now. */
function paintOnline(root: ParentNode) {
  const els = [...root.querySelectorAll<HTMLElement>('[data-pname]')];
  if (!els.length) return;
  const me = playerName();
  const mark = () => {
    for (const el of els) {
      const name = el.dataset.pname ?? '';
      const on = name === me ? signedIn() && showOnline() : onlineSeen.get(name)?.on === true;
      const dot = el.nextElementSibling?.classList.contains('online-dot') ? el.nextElementSibling : null;
      if (on && !dot && el.isConnected) el.insertAdjacentHTML('afterend', '<i class="online-dot" title="Online now" aria-label="online now" role="img"></i>');
      else if (!on && dot) dot.remove();
    }
  };
  const now = Date.now();
  const ask = [...new Set(els.map((el) => el.dataset.pname ?? ''))].filter((n) => n && n !== me && !(now - (onlineSeen.get(n)?.at ?? 0) < ONLINE_FRESH_MS));
  mark();
  if (!ask.length) return;
  void onlineNames(ask)
    .then((found) => {
      const on = new Set(found);
      for (const name of ask) onlineSeen.set(name, { on: on.has(name), at: Date.now() });
      mark();
    })
    .catch(() => undefined);
}

const portraits = new Map<string, string>();

/** A small portrait of the hero a player ran with, in their outfit. Unknown ids are dropped. */
function boardPortrait(r: Pick<BoardRow, 'hero' | 'outfit_look' | 'outfit_head' | 'daily_no'>): string {
  const hero = (r.hero && HERO_BY_ID[r.hero as HeroId] ? r.hero : r.daily_no ? dailyHero(r.daily_no) : 'knight') as HeroId;
  const look = r.outfit_look && LOOK_BY_ID[r.outfit_look] ? r.outfit_look : '';
  const head = r.outfit_head && HEAD_BY_ID[r.outfit_head] ? r.outfit_head : '';
  const key = `${hero}:${look}:${head}`;
  let url = portraits.get(key);
  if (!url) {
    url = heroPortrait(hero, {}, [], 2, look, head);
    portraits.set(key, url);
  }
  return url;
}

// ---------- the podium (podium.ts), from December 26, 2026 ----------

let podium: Podium | null = null;

type Standing = Pick<BoardRow, 'name' | 'hero' | 'outfit_look' | 'outfit_head' | 'outfit_aura' | 'title' | 'earned'> & { daily_no?: number; rank?: number };

/** One of the first three: a plate under their step. `score` is the number they stand there for. */
function plate(r: Standing, i: number, o: { me: boolean; score: string; small: string; relics?: string; marks?: string; watch?: boolean }): string {
  const title = titleName(r.title);
  return `<li class="pod p${i + 1}${o.me ? ' me' : ''}" data-hall="${esc(r.name)}" tabindex="0" title="Visit ${esc(r.name)}'s Hall">
      <span class="pod-name"><span data-pname="${esc(r.name)}" style="color:${rankFor(Number(r.earned) || 0).color}">${esc(r.name)}</span></span>
      <span class="pod-marks">${patronMarkHtml(r)}${levelBadgeHtml(r.earned)}${o.marks ?? ''}</span>
      ${title ? `<em class="title-tag ${titleFxClass(r.title)}">${esc(title)}</em>` : ''}
      <span class="pod-score">${o.score}</span>
      <small>${o.small}</small>
      ${o.relics ? `<span class="pod-relics">${o.relics}</span>` : ''}
      ${o.watch ? watchButton(r.name, i) : ''}
    </li>`;
}

const podiumHtml = (plates: string[]) => `<div id="podium-stage"></div><ol class="pods">${plates.join('')}${'<li class="pod free" aria-hidden="true"></li>'.repeat(3 - plates.length)}</ol>`;

/** Stand the first three on their steps, dressed as they dress their heroes. */
function mountPodium(root: ParentNode, kind: BoardKind, rows: Standing[]) {
  const slot = root.querySelector('#podium-stage');
  if (!slot) return;
  if (!podium) {
    podium = new Podium();
    // (a tap on someone up there is a tap on their plate)
    podium.canvas.addEventListener('click', (e) => {
      const at = (e.offsetX / podium!.canvas.clientWidth) * podium!.W;
      const i = STEPS.reduce((a, s, j) => (Math.abs(s.x - at) < Math.abs(STEPS[a].x - at) ? j : a), 0);
      document.querySelector<HTMLElement>(`.pod.p${i + 1}`)?.click();
    });
  }
  podium.show(kind, rows.slice(0, 3).map((r, i) => {
    const hero = (r.hero && HERO_BY_ID[r.hero as HeroId] ? r.hero : r.daily_no ? dailyHero(r.daily_no) : 'knight') as HeroId;
    return { hero, look: r.outfit_look && LOOK_BY_ID[r.outfit_look] ? r.outfit_look : '', head: r.outfit_head && HEAD_BY_ID[r.outfit_head] ? r.outfit_head : '', aura: r.outfit_aura ?? '', rank: r.rank ?? i + 1 };
  }));
  podium.mount(slot);
}

/** Today's Horde: each player's best score, with the wave it reached. */
function hordeBoardHtml(rows: HordeRow[], watchable = false): string {
  if (!rows.length) return watchable ? '<p class="sub">Nobody held the crypt that day.</p>' : '<p class="sub">Nobody has held the crypt yet today. Be the first.</p>';
  const me = playerName();
  return `
    <p class="sub">${rows.length} ${rows.length === 1 ? 'defender' : 'defenders'} on the board</p>
    ${newLook() ? podiumHtml(rows.slice(0, 3).map((r, i) => plate(r, i, { me: r.name === me, score: r.score.toLocaleString(), small: `<span>wave ${r.wave}</span><i class="sep"> · </i><span>${r.kills} kills</span>`, watch: watchable }))) : ''}
    <ol>${rows
      .map((r, i) => {
        if (i < 3 && newLook()) return '';
        const hero = (HERO_BY_ID[r.hero as HeroId] ? r.hero : 'knight') as HeroId;
        const aura = auraClass(r.outfit_aura);
        const title = titleName(r.title);
        return `<li class="${r.name === me ? 'me' : ''}${watchable ? ' watchable' : ''}" data-hall="${esc(r.name)}" tabindex="0" title="Visit ${esc(r.name)}'s Hall">
          <span class="rank">${i < 3 ? ['🥇', '🥈', '🥉'][i] : `#${i + 1}`}</span>
          <img class="board-hero ${aura.cls}" style="${aura.style}" src="${boardPortrait({ hero, outfit_look: r.outfit_look, outfit_head: r.outfit_head })}" alt="" width="24" height="24" />
          <span class="who"><span class="who-line"><span data-pname="${esc(r.name)}" style="color:${rankFor(Number(r.earned) || 0).color}">${esc(r.name)}</span>${patronMarkHtml(r)}${levelBadgeHtml(r.earned)}</span>${title ? ` <em class="title-tag ${titleFxClass(r.title)}">${esc(title)}</em>` : ''}<small>${esc(HERO_BY_ID[hero].name)}</small></span>
          <span class="depth">${r.score.toLocaleString()}<small><span>wave ${r.wave}</span><i class="sep"> · </i><span>${r.kills} kills</span></small></span>
          ${watchable ? watchButton(r.name, i) : ''}
        </li>`;
      })
      .join('')}</ol>`;
}

/** The Night Shift: each player's best night, most put down first. */
function nightBoardHtml(rows: NightRow[], period: 'all' | 'week'): string {
  if (!rows.length) return `<p class="sub">Nobody has stood the Night Shift ${period === 'week' ? 'this week' : 'yet'}. Be the first.</p>`;
  const me = playerName();
  const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return `
    <p class="sub">${rows.length} ${rows.length === 1 ? 'watcher' : 'watchers'} on the board</p>
    ${newLook() ? podiumHtml(rows.slice(0, 3).map((r, i) => plate(r, i, { me: r.name === me, score: `💀 ${r.kills.toLocaleString()}`, small: `<span>${time(r.seconds)}</span><i class="sep"> · </i><span>level ${r.level}</span>` }))) : ''}
    <ol>${rows
      .map((r, i) => {
        if (i < 3 && newLook()) return '';
        const hero = (HERO_BY_ID[r.hero as HeroId] ? r.hero : 'knight') as HeroId;
        const aura = auraClass(r.outfit_aura);
        const title = titleName(r.title);
        return `<li class="${r.name === me ? 'me' : ''}" data-hall="${esc(r.name)}" tabindex="0" title="Visit ${esc(r.name)}'s Hall">
          <span class="rank">${i < 3 ? ['🥇', '🥈', '🥉'][i] : `#${i + 1}`}</span>
          <img class="board-hero ${aura.cls}" style="${aura.style}" src="${boardPortrait({ hero, outfit_look: r.outfit_look, outfit_head: r.outfit_head })}" alt="" width="24" height="24" />
          <span class="who"><span class="who-line"><span data-pname="${esc(r.name)}" style="color:${rankFor(Number(r.earned) || 0).color}">${esc(r.name)}</span>${patronMarkHtml(r)}${levelBadgeHtml(r.earned)}</span>${title ? ` <em class="title-tag ${titleFxClass(r.title)}">${esc(title)}</em>` : ''}<small>${esc(HERO_BY_ID[hero].name)}</small></span>
          <span class="depth">💀 ${r.kills.toLocaleString()}<small><span>${time(r.seconds)}</span><i class="sep"> · </i><span>level ${r.level}</span></small></span>
        </li>`;
      })
      .join('')}</ol>`;
}

/** The ▶ on a row of a board that's closed: watch that run. */
function watchButton(name: string, i: number): string {
  return `<button class="watch-btn" data-watch="${i}" aria-label="Watch ${esc(name)}'s run" title="Watch this run">▶</button>`;
}

type WatchTarget = { q: ReplayQuery; info: Omit<ReplayInfo, 'seed' | 'log'> } | null;

/** The ▶ buttons on a board open that run in the replay player (and never the row's Hall). */
function wireWatch(root: ParentNode, target: (i: number) => WatchTarget, back: () => void) {
  root.querySelectorAll<HTMLButtonElement>('[data-watch]').forEach((b) =>
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = target(Number(b.dataset.watch));
      if (!t || b.disabled) return;
      b.disabled = true;
      b.textContent = '…';
      void replayRun(t.q)
        .then((run) => {
          if (screen !== 'board') return;
          if (!run) {
            toast("That run can't be watched.");
            b.disabled = false;
            b.textContent = '▶';
            return;
          }
          showReplay({ ...t.info, ...run }, back, paintBoardNames);
        })
        .catch((err) => {
          toast((err as Error).message || 'Could not load that run.');
          b.disabled = false;
          b.textContent = '▶';
        });
    }),
  );
}

function boardHtml(b: Board, uid: string | null, tab: Tab, canShowMore: boolean, champs: Set<string>, period: EndlessPeriod = 'all', watchable = false): string {
  if (!b.rows.length) {
    const none = tab !== 'endless' ? 'Nobody has fallen yet today. Be the first.' : period === 'heat' ? 'No Heat runs yet. Reach floor 150 in Endless to open Heat 1.' : period === 'day' ? 'No endless runs yet today. Be the first.' : period === 'week' ? 'No endless runs yet this week. Be the first.' : eraOf(period) ? 'No runs from this era yet.' : 'No endless runs yet.';
    return `<p class="sub">${none}</p>`;
  }
  const row = (r: BoardRow, i: number) => `
    <li class="${r.user_id === uid ? 'me' : ''}${watchable ? ' watchable' : ''}" data-hall="${esc(r.name)}" tabindex="0" title="Visit ${esc(r.name)}'s Hall">
      <span class="rank">${r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : `#${r.rank}`}</span>
      <img class="board-hero ${auraClass(r.outfit_aura).cls}" style="${auraClass(r.outfit_aura).style}" src="${boardPortrait(r)}" alt="" width="24" height="24" />
      <span class="who"><span class="who-line"><span data-pname="${esc(r.name)}" style="color:${rankFor(Number(r.earned) || 0).color}">${esc(r.name)}</span>${patronMarkHtml(r)}${levelBadgeHtml(r.earned)}${champs.has(r.user_id) ? ' <span class="reigning" title="Reigning champion: won yesterday\'s Daily Descent">👑</span>' : ''}</span>${titleName(r.title) ? ` <em class="title-tag ${titleFxClass(r.title)}">${esc(titleName(r.title))}</em>` : ''}<small>${iconsFromEmoji(String(r.relics ?? ''))}</small></span>
      <span class="depth">${r.heat ? `<b class="heat-tag">🔥${Number(r.heat)}</b> ` : ''}F${r.floor}<small><span>${r.kills} kills</span>${r.seconds ? `<i class="sep"> · </i><span>⏱ ${playTime(r.seconds)}</span>` : ''}</small></span>
      ${watchable ? watchButton(r.name, i) : ''}
    </li>`;
  const meOutside = b.me && !b.rows.some((r) => r.user_id === b.me!.user_id);
  return `
    <p class="sub">${b.total} ${b.total === 1 ? 'soul' : 'souls'} ${tab === 'endless' ? 'ranked' : 'descended'}</p>
    ${newLook() ? podiumHtml(b.rows.slice(0, 3).map((r, i) => plate(r, i, {
      me: r.user_id === uid,
      score: `${r.heat ? `<b class="heat-tag">🔥${Number(r.heat)}</b> ` : ''}F${r.floor}`,
      small: `<span>${r.kills} kills</span>${r.seconds ? `<i class="sep"> · </i><span>⏱ ${playTime(r.seconds)}</span>` : ''}`,
      relics: iconsFromEmoji(String(r.relics ?? '')),
      marks: champs.has(r.user_id) ? ' <span class="reigning" title="Reigning champion: won yesterday\'s Daily Descent">👑</span>' : '',
      watch: watchable,
    }))) : ''}
    <ol>${b.rows.map((r, i) => (i < 3 && newLook() ? '' : row(r, i))).join('')}</ol>
    ${canShowMore && b.total > b.rows.length ? `<button class="btn" id="board-more">Show more<small>${b.total <= BOARD_MORE ? `See all ${b.total}` : `Top ${BOARD_MORE} of ${b.total}`}</small></button>` : ''}
    ${meOutside ? `<ol class="mine">${row(b.me!, b.rows.length)}</ol>` : ''}`;
}
