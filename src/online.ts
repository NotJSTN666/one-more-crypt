// Accounts and leaderboards, backed by Supabase. The Supabase client is loaded on
// demand so the game itself still opens instantly; with no config the game runs
// fully offline and these features stay hidden.

import { trafficSource } from './source';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Mode } from './game';
import { siteUrl } from './share';
import { dailyNumber, weekStart } from './daily';
import { hashSeed } from './rng';
import { ghostOrder, parseSplits, raceFloorGuess } from './ghost-match';
import { eraOf } from './eras';
import { rememberDailySeed } from './daily-seed';
import { omenKnown, rememberOmen } from './omens';

// Accept the project URL however it was pasted, e.g. with the /rest/v1/ suffix the
// Supabase dashboard shows on its Data API page.
const URL = (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/+$/, '');
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

export const ONLINE = Boolean(URL && KEY);
export const X_LOGIN = ONLINE && import.meta.env.VITE_AUTH_X === 'true';

export interface Account {
  id: string;
  /** Null until the player has picked a name. */
  name: string | null;
  kind: 'guest' | 'email' | 'x';
  email: string | null;
}

export interface RunSubmission {
  mode: Mode;
  daily_no: number | null;
  seed: number;
  floor: number;
  kills: number;
  turns: number;
  relics: string;
  killed_by: string;
  log: string;
  /** Seconds of active play. */
  seconds?: number;
  /** Seconds of play when each floor from 2 on began ("12,25,40"), for race ghosts. */
  splits?: string;
}

export interface BoardRow {
  user_id: string;
  name: string;
  floor: number;
  kills: number;
  turns: number;
  relics: string;
  killed_by: string;
  rank: number;
  /** Equipped title id and lifetime Souls, from the player's saved progress (may be missing). */
  title?: string | null;
  earned?: number | null;
  /** Daily boards only. */
  daily_no?: number;
  /** The hero played and the outfit the player dresses them in (may be missing). */
  hero?: string | null;
  outfit_look?: string | null;
  outfit_head?: string | null;
  /** The aura the player radiates on that hero (missing until the board SQL includes it). */
  outfit_aura?: string | null;
  /** Seconds of active play (missing for older runs). */
  seconds?: number | null;
  /** The Heat board only: the Heat level of the run. */
  heat?: number | null;
}

export interface Board {
  rows: BoardRow[];
  me: BoardRow | null;
  total: number;
}

export interface MyRun {
  mode: Mode;
  daily_no: number | null;
  floor: number;
  kills: number;
  turns: number;
  relics: string;
  killed_by: string;
}

/** Thrown with a message that is safe to show the player, and the server's error code if it gave one. */
export class OnlineError extends Error {
  code?: string;
}

let clientPromise: Promise<SupabaseClient> | null = null;

function client(): Promise<SupabaseClient> {
  if (!ONLINE) return Promise.reject(new OnlineError('Online features are not set up.'));
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }),
  );
  return clientPromise;
}

function friendly(err: { code?: string; message?: string } | null | undefined, fallback: string): OnlineError {
  const e = describe(err, fallback);
  if (err?.code) e.code = err.code;
  return e;
}

function describe(err: { code?: string; message?: string } | null | undefined, fallback: string): OnlineError {
  if (!err) return new OnlineError(fallback);
  if (err.code === '23505') return new OnlineError('That name is already taken.');
  if (err.code === '23514') return new OnlineError('Names are 3–16 letters, numbers or _.');
  if (err.code === 'email_exists' || /already been registered/i.test(err.message ?? '')) return new OnlineError('That email already has an account.');
  if (/anonymous/i.test(err.message ?? '')) return new OnlineError('Guest sign-in is disabled on the server.');
  if (/rate limit/i.test(err.message ?? '')) return new OnlineError('Too many attempts. Wait a minute and try again.');
  if (/fetch|network/i.test(err.message ?? '')) return new OnlineError('Could not reach the server. Check your connection.');
  return new OnlineError(err.message || fallback);
}

function kindOf(user: User): Account['kind'] {
  if (user.is_anonymous) return 'guest';
  const provider = user.app_metadata?.provider;
  return provider === 'twitter' || provider === 'x' ? 'x' : 'email';
}

async function toAccount(sb: SupabaseClient, user: User): Promise<Account> {
  const { data } = await sb.from('profiles').select('name').eq('id', user.id).maybeSingle();
  return { id: user.id, name: data?.name ?? null, kind: kindOf(user), email: user.email ?? null };
}

/** Restore the current session (including one returning from an email link or X login). */
export async function currentAccount(): Promise<Account | null> {
  const sb = await client();
  const { data } = await sb.auth.getSession();
  // Tidy auth tokens out of the address bar after a redirect sign-in.
  if (location.hash.includes('access_token') || location.search.includes('code=')) {
    history.replaceState(null, '', location.pathname);
  }
  const user = data.session?.user;
  return user ? toAccount(sb, user) : null;
}

/** Fires when the player signs in or out in another tab or via a redirect. */
export async function onAuthChange(cb: () => void) {
  const sb = await client();
  sb.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') cb();
  });
}

/** The placeholder name a guest's runs go on the boards under until they choose one. */
export const GUEST_NAME = /^Guest\d{5}$/;

/** `guest`: the placeholder itself, which players can't pick for themselves. */
export function validName(name: string, guest = false): string | null {
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) return 'Names are 3–16 letters, numbers or _.';
  if (!guest && GUEST_NAME.test(name)) return 'Names like that are kept for guests. Pick another.';
  return null;
}

/** One-tap account: an anonymous Supabase user plus a chosen name. Reuses the session if there is one. */
export async function playAsGuest(name: string, guest = false): Promise<Account> {
  const bad = validName(name, guest);
  if (bad) throw new OnlineError(bad);
  const sb = await client();
  let { data } = await sb.auth.getSession();
  if (!data.session) {
    const res = await sb.auth.signInAnonymously();
    if (res.error) throw friendly(res.error, 'Could not create a guest account.');
    ({ data } = await sb.auth.getSession());
  }
  await setName(name, guest);
  return toAccount(sb, data.session!.user);
}

export async function setName(name: string, guest = false): Promise<void> {
  const bad = validName(name, guest);
  if (bad) throw new OnlineError(bad);
  const sb = await client();
  const { data } = await sb.auth.getUser();
  if (!data.user) throw new OnlineError('Not signed in.');
  const { error } = await sb.from('profiles').upsert({ id: data.user.id, name });
  if (error) throw friendly(error, 'Could not save your name.');
}

export async function sendEmailLink(email: string): Promise<void> {
  const sb = await client();
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: siteUrl(), shouldCreateUser: true } });
  if (error) throw friendly(error, 'Could not send the email.');
}

/** The code as typed or pasted: digits only (a pasted "1234 5678" or "123-456" still works). */
const cleanCode = (code: string) => code.replace(/\D/g, '');

export async function verifyEmailCode(email: string, code: string): Promise<Account> {
  const sb = await client();
  const { data, error } = await sb.auth.verifyOtp({ email, token: cleanCode(code), type: 'email' });
  if (error || !data.user) throw friendly(error, 'That code did not work.');
  return toAccount(sb, data.user);
}

export async function signInWithX(): Promise<void> {
  const sb = await client();
  const { error } = await sb.auth.signInWithOAuth({ provider: 'twitter', options: { redirectTo: siteUrl() } });
  if (error) throw friendly(error, 'Could not start X sign-in.');
}

/** Turn a guest account into a permanent one. Supabase emails a confirmation link. */
export async function linkEmail(email: string): Promise<void> {
  const sb = await client();
  const { error } = await sb.auth.updateUser({ email }, { emailRedirectTo: siteUrl() });
  if (error) throw friendly(error, 'Could not link that email.');
}

/**
 * The code from the save-progress email (6 to 10 digits, however long the project sends), typed in by hand: for when the email's link
 * opens in another browser (the Reddit, X or Mail app's), which knows nothing of this guest.
 */
export async function verifyLinkCode(email: string, code: string): Promise<Account> {
  const sb = await client();
  const { data, error } = await sb.auth.verifyOtp({ email, token: cleanCode(code), type: 'email_change' });
  if (error || !data.user) throw friendly(error, 'That code did not work. Check it, or use the newest email.');
  return toAccount(sb, data.user);
}

/**
 * Undo a sign-in that made a new, empty account by mistake (say, an email typed on a second device
 * while the player's name lives on a guest account on the first). The server only lets go of an
 * account made in the last day with no name, runs or saves. Frees the email to be added to the guest.
 */
export async function forgetNewAccount(): Promise<void> {
  const sb = await client();
  const { error } = await sb.rpc('forget_new_account');
  if (error) throw friendly(error, 'Could not undo that sign-in.');
  await sb.auth.signOut();
}

export async function signOut(): Promise<void> {
  const sb = await client();
  await sb.auth.signOut();
}

/**
 * Daily `n`'s seed, from the server (from SERVER_SEED_DAILY on; see daily-seed.ts). It's only
 * given once that Daily is open. Null if it isn't, or the server can't be reached.
 */
export async function fetchDailySeed(n: number): Promise<number | null> {
  if (!ONLINE) return null;
  try {
    const sb = await client();
    const { data, error } = await sb.rpc('daily_seed', { p_no: n });
    const seed = Number(data);
    if (error || data === null || !Number.isInteger(seed)) return null;
    rememberDailySeed(n, seed);
    return seed;
  } catch {
    return null;
  }
}

// ---------- omens (omens.ts) ----------

/** Fetch which omen Daily `n` has: how the vote went. False if the server can't be reached. */
export async function fetchOmen(n: number): Promise<boolean> {
  if (omenKnown(n)) return true;
  if (!ONLINE) return false;
  try {
    const sb = await client();
    const { data, error } = await sb.rpc('daily_omen', { p_no: n });
    // (a server without the votes yet: everyone gets the first of the two)
    if (error) return error.code === 'PGRST202' ? (rememberOmen(n, { pick: 0, a: 0, b: 0 }), true) : false;
    const r = data as { pick?: unknown; a?: unknown; b?: unknown } | null;
    if (!r || (r.pick !== 0 && r.pick !== 1)) return false;
    rememberOmen(n, { pick: r.pick, a: Math.max(0, Number(r.a) || 0), b: Math.max(0, Number(r.b) || 0) });
    return true;
  } catch {
    return false;
  }
}

/** The vote on Daily `n`'s omen so far: yours (null before you've voted), and both counts once you have. */
export interface OmenTally { mine: 0 | 1 | null; a: number; b: number }
const tallyOf = (data: unknown): OmenTally => {
  const r = (data ?? {}) as { mine?: unknown; a?: unknown; b?: unknown };
  return { mine: r.mine === 0 || r.mine === 1 ? r.mine : null, a: Math.max(0, Number(r.a) || 0), b: Math.max(0, Number(r.b) || 0) };
};
export async function omenTally(n: number): Promise<OmenTally | null> {
  if (!ONLINE) return null;
  try {
    const sb = await client();
    const { data, error } = await sb.rpc('omen_tally', { p_no: n });
    return error ? null : tallyOf(data);
  } catch {
    return null;
  }
}
export async function voteOmen(n: number, pick: 0 | 1): Promise<OmenTally> {
  const sb = await client();
  const { data, error } = await sb.rpc('vote_omen', { p_no: n, p_pick: pick });
  if (error) throw friendly(error, 'Your vote could not be sent.');
  return tallyOf(data);
}

/** Send a spare Grave Goods piece ('g:captain:pearl') to a player by name. Returns their name as they write it. */
export async function sendPiece(to: string, item: string): Promise<string> {
  const sb = await client();
  const { data, error } = await sb.rpc('send_goods', { p_to: to, p_item: item });
  if (error) throw friendly(error, 'The piece could not be sent.');
  return String(data ?? to);
}

export async function submitRun(run: RunSubmission): Promise<void> {
  const sb = await client();
  const { error } = await sb.from('runs').insert(run);
  // A duplicate daily means it was already submitted (e.g. from a retry): treat as done.
  if (error && error.code !== '23505') throw friendly(error, 'Could not submit your run.');
}

// ---------- challenge links ----------

export interface Challenge {
  code: string;
  /** Who made it, and their run: the score to beat. */
  name: string;
  user_id: string;
  seed: number;
  /** The run log's header: hero, relic pool and rules, so the crypt is exactly the same. */
  head: string;
  floor: number;
  kills: number;
  turns: number;
  created_at: string;
  players: number;
}

export interface ChallengeRow {
  rank: number;
  user_id: string;
  name: string;
  floor: number;
  kills: number;
  turns: number;
  creator: boolean;
  title?: string | null;
  earned?: number | null;
}

/** The message a challenge function raised, if any (they're written for players). */
function raised(err: { message?: string } | null, fallback: string): OnlineError {
  const m = err?.message ?? '';
  return /^[A-Z][^\n]{5,120}[.!]$/.test(m) && !/function|relation|column|permission/i.test(m) ? new OnlineError(m) : friendly(err, fallback);
}

/** Turn a finished run into a challenge link code. */
export async function createChallenge(run: { seed: number; head: string; floor: number; kills: number; turns: number; log: string }): Promise<string> {
  const sb = await client();
  const { data, error } = await sb.rpc('create_challenge', { p_seed: run.seed, p_head: run.head, p_floor: run.floor, p_kills: run.kills, p_turns: run.turns, p_log: run.log });
  if (error || !data) throw raised(error, 'Could not make the challenge.');
  return String(data);
}

export async function getChallenge(code: string): Promise<Challenge | null> {
  const sb = await client();
  const { data, error } = await sb.rpc('challenge_get', { p_code: code }).maybeSingle();
  if (error) throw friendly(error, 'Could not open the challenge.');
  return (data as Challenge | null) ?? null;
}

export async function challengeBoard(code: string): Promise<ChallengeRow[]> {
  const sb = await client();
  const { data, error } = await sb.rpc('challenge_board', { p_code: code });
  if (error) throw friendly(error, 'Could not load the challenge board.');
  return (data as ChallengeRow[]) ?? [];
}

export async function submitChallengeRun(code: string, run: { floor: number; kills: number; turns: number; log: string }): Promise<void> {
  const sb = await client();
  const { error } = await sb.rpc('submit_challenge_run', { p_code: code, p_floor: run.floor, p_kills: run.kills, p_turns: run.turns, p_log: run.log });
  if (error) throw raised(error, 'Could not post to the challenge board.');
}

/** People who beat one of your challenges since a moment. */
export async function challengeNews(since: string): Promise<{ code: string; name: string; floor: number; my_floor: number; at: string }[]> {
  const sb = await client();
  const { data, error } = await sb.rpc('challenge_news', { p_since: since });
  if (error) return [];
  return (data as { code: string; name: string; floor: number; my_floor: number; at: string }[]) ?? [];
}

async function board(view: string, filter: (q: any) => any, userId: string | null, limit: number): Promise<Board> {
  const sb = await client();
  const top = filter(sb.from(view).select('*', { count: 'exact' })).order('rank').limit(limit);
  const mine = userId ? filter(sb.from(view).select('*')).eq('user_id', userId).maybeSingle() : null;
  const [a, b] = await Promise.all([top, mine]);
  if (a.error) throw friendly(a.error, 'Could not load the leaderboard.');
  return { rows: (a.data ?? []) as BoardRow[], me: (b?.data as BoardRow) ?? null, total: a.count ?? 0 };
}

export function dailyBoard(dailyNo: number, userId: string | null, limit = 50): Promise<Board> {
  return board('leaderboard_daily', (q) => q.eq('daily_no', dailyNo), userId, limit);
}

/** Where a floor would place on a daily board: players on it, and how many finished lower. */
export async function dailyStanding(dailyNo: number, floor: number): Promise<{ total: number; below: number }> {
  const sb = await client();
  const count = (q: any) => q.then((r: { count: number | null }) => r.count ?? 0);
  const [total, below] = await Promise.all([
    count(sb.from('leaderboard_daily').select('*', { count: 'exact', head: true }).eq('daily_no', dailyNo)),
    count(sb.from('leaderboard_daily').select('*', { count: 'exact', head: true }).eq('daily_no', dailyNo).lt('floor', floor)),
  ]);
  return { total, below };
}

/** How many players finished strictly below this rank in a daily crypt (ties don't count). */
export async function dailyBelow(dailyNo: number, rank: number): Promise<number> {
  const sb = await client();
  const { count } = await sb.from('leaderboard_daily').select('*', { count: 'exact', head: true }).eq('daily_no', dailyNo).gt('rank', rank);
  return count ?? 0;
}

/** 'heat' is the Heat board: everyone's best Heat run, highest Heat first. 'era4' and the like: one era's runs (see ERAS). */
export type EndlessPeriod = 'all' | 'week' | 'day' | 'heat' | `era${number}`;

/** Each player's best endless run: of all time, this week (from Monday) or today, Central Time. */
export async function endlessBoard(userId: string | null, limit = 50, period: EndlessPeriod = 'all'): Promise<Board> {
  if (period === 'all') return board('leaderboard_endless', (q) => q, userId, limit);
  if (period === 'heat') {
    // This week's Heat board (falling back to all time until the server has the weekly one).
    const week = await heatBoard(weekStart(0), userId, limit).catch((e: OnlineError) => (e.code === 'PGRST202' ? null : Promise.reject(e)));
    if (week) return week;
    try {
      return await board('leaderboard_heat', (q) => q, userId, limit);
    } catch (e) {
      if (/leaderboard_heat|relation|schema cache/i.test((e as Error).message)) throw new OnlineError('The Heat board is still being set up. Check back soon.');
      throw e;
    }
  }
  const sb = await client();
  const era = eraOf(period);
  const [fn, args] = era ? ['endless_era', { p_from: era.from, p_to: era.to }] : ['endless_board', { p_period: period }];
  const top = sb.rpc(fn, args, { count: 'exact' }).order('rank').order('name').limit(limit);
  const mine = userId ? sb.rpc(fn, args).eq('user_id', userId).maybeSingle() : null;
  const [a, b] = await Promise.all([top, mine]);
  if (a.error?.code === 'PGRST202') throw new OnlineError('This board is still being set up. Check All time for now.');
  if (a.error) throw friendly(a.error, 'Could not load the leaderboard.');
  return { rows: (a.data ?? []) as BoardRow[], me: (b?.data as BoardRow) ?? null, total: a.count ?? 0 };
}

/** One week's Heat board (the week starting on Monday `week`): each player's best Heat run, highest Heat first. */
export async function heatBoard(week: string, userId: string | null, limit = 50): Promise<Board> {
  const sb = await client();
  const top = sb.rpc('heat_board', { p_week: week }, { count: 'exact' }).order('rank').order('name').limit(limit);
  const mine = userId ? sb.rpc('heat_board', { p_week: week }).eq('user_id', userId).maybeSingle() : null;
  const [a, b] = await Promise.all([top, mine]);
  if (a.error) throw friendly(a.error, 'Could not load the Heat board.');
  return { rows: (a.data ?? []) as BoardRow[], me: (b?.data as BoardRow) ?? null, total: a.count ?? 0 };
}

/** A player's place on one week's Endless board (the week starting on Monday `week`), and how many ranked. */
export async function endlessWeekPlace(week: string, userId: string): Promise<{ place: number; total: number }> {
  const sb = await client();
  const [mine, all] = await Promise.all([
    sb.rpc('endless_week', { p_week: week }).eq('user_id', userId).maybeSingle(),
    sb.rpc('endless_week', { p_week: week }, { count: 'exact', head: true }),
  ]);
  if (mine.error) throw friendly(mine.error, 'Could not load the weekly board.');
  return { place: Number((mine.data as { rank?: number } | null)?.rank ?? 0), total: all.count ?? 0 };
}

/** The keeper's last reset of this account's progress: when, and (for a partial one) just the
 *  fields to set. `at` is '' if never, or not set up yet. */
export async function metaReset(userId: string): Promise<{ at: string; fix: Record<string, unknown> | null }> {
  const sb = await client();
  const { data, error } = await sb.from('meta_resets').select('*').eq('user_id', userId).maybeSingle();
  if (error || !data) return { at: '', fix: null };
  const row = data as { at?: string; fix?: unknown };
  const fix = row.fix && typeof row.fix === 'object' && !Array.isArray(row.fix) ? (row.fix as Record<string, unknown>) : null;
  return { at: String(row.at ?? ''), fix };
}

/** Progress saved on the account, or null if there is none (or the column isn't set up yet). */
export async function loadRemoteMeta(userId: string): Promise<Record<string, unknown> | null> {
  const sb = await client();
  const { data, error } = await sb.from('profiles').select('meta').eq('id', userId).maybeSingle();
  if (error || !data) return null;
  return (data.meta as Record<string, unknown>) ?? null;
}

/** Players' name styles (from their saved progress), by name, for the leaderboards. */
export async function nameStyles(names: string[]): Promise<Record<string, unknown>> {
  if (!names.length) return {};
  const sb = await client();
  const { data, error } = await sb.from('profiles').select('name, style:meta->nameStyle').in('name', names);
  if (error) return {};
  return Object.fromEntries(((data ?? []) as { name: string; style: unknown }[]).map((r) => [r.name, r.style]));
}

/** Players' lifetime Souls (from their saved progress), by account id or by name, for their level badges. */
export async function playersEarned(by: 'id' | 'name', keys: string[]): Promise<Record<string, unknown>> {
  if (!ONLINE || !keys.length) return {};
  const sb = await client();
  const { data, error } = await sb.from('profiles').select('id, name, earned:meta->earned').in(by, keys);
  if (error) return {};
  return Object.fromEntries(((data ?? []) as { id: string; name: string; earned: unknown }[]).map((r) => [r[by], r.earned ?? 0]));
}

/** Is this account on the patrons list (supporters, added by hand)? */
export async function isPatron(userId: string): Promise<boolean> {
  const sb = await client();
  const { data, error } = await sb.from('patrons').select('user_id').eq('user_id', userId).maybeSingle();
  return !error && Boolean(data);
}

/** Every supporter's name, the first first, for the thank-you list (null when the server can't say). */
export async function patronNames(): Promise<string[] | null> {
  if (!ONLINE) return null;
  try {
    const sb = await client();
    const { data, error } = await sb.rpc('patron_names');
    if (error || !Array.isArray(data)) return null;
    return (data as { name?: unknown }[]).map((r) => (typeof r?.name === 'string' ? r.name : '')).filter(Boolean);
  } catch {
    return null;
  }
}

/** Another player's name and saved progress, for visiting their Crypt Hall. */
export async function loadHall(name: string): Promise<{ name: string; meta: Record<string, unknown> } | null> {
  const sb = await client();
  const { data, error } = await sb.from('profiles').select('name, meta').eq('name', name).maybeSingle();
  if (error) throw friendly(error, 'Could not open that Hall.');
  return data ? { name: data.name as string, meta: (data.meta as Record<string, unknown>) ?? {} } : null;
}

/** Foes slain by everyone together since a date (YYYY-MM-DD), across every mode. */
export async function communityKills(since: string): Promise<number | null> {
  const sb = await client();
  const { data, error } = await sb.rpc('community_kills', { p_since: since });
  if (error) return null;
  return Number(data) || 0;
}

/** A run in progress, kept on the account so a wiped browser can pick it up again. */
export interface CloudRuns {
  run?: unknown;
  horde?: unknown;
}

/** Save (or with null, clear) the account's unfinished runs. Only the slots given change. */
export async function saveCloudRuns(userId: string, patch: CloudRuns): Promise<void> {
  const sb = await client();
  const { error } = await sb.from('saved_runs').upsert({ user_id: userId, ...patch, updated_at: new Date().toISOString() });
  if (error) throw friendly(error, 'Could not save your run.');
}

/** The account's unfinished runs, or null (none, or the table isn't set up yet). */
export async function loadCloudRuns(userId: string): Promise<CloudRuns | null> {
  const sb = await client();
  const { data, error } = await sb.from('saved_runs').select('run, horde').eq('user_id', userId).maybeSingle();
  if (error || !data) return null;
  return data as CloudRuns;
}

export async function saveRemoteMeta(userId: string, value: unknown): Promise<void> {
  const sb = await client();
  const { error } = await sb.from('profiles').update({ meta: value }).eq('id', userId);
  // Turned away (too big, say): say so, rather than letting the account quietly fall behind.
  if (error) throw friendly(error, 'Could not save your progress to your account.');
}

export async function myRuns(userId: string): Promise<MyRun[]> {
  const sb = await client();
  const { data, error } = await sb
    .from('runs')
    .select('mode, daily_no, floor, kills, turns, relics, killed_by')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) throw friendly(error, 'Could not load your runs.');
  return (data ?? []) as MyRun[];
}

/** Dailies the keeper has reset for this player (a removed run), so they can play them again.
 *  Empty when the table isn't there yet. */
export async function myDailyResets(userId: string): Promise<number[]> {
  const sb = await client();
  const { data, error } = await sb.from('daily_resets').select('daily_no').eq('user_id', userId);
  if (error) return [];
  return (data ?? []).map((r: { daily_no: number }) => r.daily_no).filter(Number.isFinite);
}

export interface RunLog {
  mode: Mode;
  daily_no: number | null;
  seed: number;
  floor: number;
  kills: number;
  log: string;
}

/** Every run this player has uploaded, with its input log, for rebuilding per-hero records. */
export async function myRunLogs(userId: string): Promise<RunLog[]> {
  const sb = await client();
  const { data, error } = await sb.from('runs').select('mode, daily_no, seed, floor, kills, log').eq('user_id', userId).limit(2000);
  if (error) throw friendly(error, 'Could not load your runs.');
  return (data ?? []) as RunLog[];
}

const ADJ = ['Grim', 'Pale', 'Hollow', 'Ashen', 'Cursed', 'Silent', 'Rotten', 'Bleak', 'Bone', 'Dread', 'Gloom', 'Wretched'];
const NOUN = ['Wraith', 'Ghoul', 'Knight', 'Monk', 'Reaper', 'Warden', 'Crow', 'Lich', 'Shade', 'Hound', 'Delver', 'Thief'];

export function randomName(): string {
  const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];
  return `${pick(ADJ)}${pick(NOUN)}${Math.floor(Math.random() * 90) + 10}`;
}

// ---------- live player count ----------

/** Stable per-device id, so several tabs on one device count once. */
function deviceId(): string {
  try {
    let id = localStorage.getItem('wardenfall:device');
    if (!id) {
      id = crypto.randomUUID?.() ?? String(Math.random()).slice(2);
      localStorage.setItem('wardenfall:device', id);
    }
    return id;
  } catch {
    return String(Math.random()).slice(2);
  }
}

/** Someone with the game open, as the shared presence channel has them (only players who let others see they're online carry an id and a name). */
export interface LivePlayer {
  id: string;
  name: string;
  doing: string;
}

/** Who this player is to the others online (null: not listed, so they can't be invited). */
let liveTag: () => { id: string; name: string } | null = () => null;
let liveChannel: { presenceState(): Record<string, unknown[]>; send(m: unknown): unknown } | null = null;
let liveListeners: ((msg: Record<string, unknown>) => void)[] = [];
let livePlayersChanged: (() => void)[] = [];
let liveRetrack: () => void = () => undefined;

/** Tell the others again who this player is, now (after a setting changes, say). */
export function refreshLiveTag() {
  liveRetrack();
}

/** Say who this player is to the others online: their race id and name. Read again every half minute. */
export function setLiveTag(fn: () => { id: string; name: string } | null) {
  liveTag = fn;
}

/** The players online right now who can be invited (not counting anyone who hides that they're online). */
export function livePlayers(): LivePlayer[] {
  if (!liveChannel) return [];
  const out = new Map<string, LivePlayer>();
  for (const metas of Object.values(liveChannel.presenceState())) {
    for (const m of metas as Record<string, unknown>[]) {
      if (typeof m?.id !== 'string' || typeof m.name !== 'string' || !m.id || !m.name) continue;
      out.set(m.id, { id: m.id.slice(0, 80), name: m.name.slice(0, 24), doing: typeof m.doing === 'string' ? m.doing.slice(0, 24) : '' });
    }
  }
  return [...out.values()];
}

/** Hear the race calls passed around everyone online (someone waiting to race, an invite). Returns how to stop. */
export function onLiveCall(fn: (msg: Record<string, unknown>) => void): () => void {
  liveListeners.push(fn);
  return () => (liveListeners = liveListeners.filter((f) => f !== fn));
}

/** Be told when the list of who's online changes. */
export function onLivePlayers(fn: () => void): () => void {
  livePlayersChanged.push(fn);
  return () => (livePlayersChanged = livePlayersChanged.filter((f) => f !== fn));
}

/** Pass a race call to everyone online (each one decides whether it's for them). */
export function sendLiveCall(msg: Record<string, unknown>) {
  void liveChannel?.send({ type: 'broadcast', event: 'call', payload: msg });
}

/**
 * Join the shared presence channel and report how many players have the game open
 * and visible. Uses Supabase Realtime Presence, so it needs no tables. The same channel carries
 * race calls: who is waiting to race, and invites from one player to another.
 */
export async function watchPlayerCount(onCount: (n: number) => void): Promise<void> {
  const sb = await client();
  const channel = sb.channel('wardenfall:online', { config: { presence: { key: deviceId() } } });
  const update = () => {
    onCount(Object.keys(channel.presenceState()).length);
    for (const f of livePlayersChanged) f();
  };
  channel.on('presence', { event: 'sync' }, update);
  channel.on('broadcast', { event: 'call' }, ({ payload }) => {
    if (payload && typeof payload === 'object') for (const f of liveListeners) f(payload as Record<string, unknown>);
  });
  // What the others see: when this player arrived and, if they let others see they're online,
  // who they are and what they're doing (so they can be invited to a race).
  let said = '';
  const me = () => {
    const tag = showOnline() ? liveTag() : null;
    return tag ? { since: Date.now(), id: tag.id, name: tag.name, doing: presenceNow().doing } : { since: Date.now() };
  };
  const track = () => {
    const m = me();
    said = JSON.stringify({ ...m, since: 0 });
    void channel.track(m);
  };
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED' && !document.hidden) track();
  });
  liveChannel = channel;
  liveRetrack = () => {
    if (!document.hidden) track();
  };
  // Only count people actually looking at the game.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void channel.untrack();
    else track();
  });
  window.setInterval(() => {
    if (!document.hidden && JSON.stringify({ ...me(), since: 0 }) !== said) track();
  }, 30_000);
}

// ---------- anonymous activity, for the stats dashboard ----------

export type FunnelEvent = 'start' | 'end' | 'quit' | 'tap' | 'tutorial';

/**
 * One step of the run funnel (title tapped, run started, left mid-run on some floor, run
 * ended), per device and day, with no personal data. Sent with keepalive so a step taken
 * as the page closes still arrives. Best effort: failures are ignored.
 */
export function noteRun(mode: 'daily' | 'endless' | 'title' | 'tutorial', event: FunnelEvent, floor?: number, signed?: boolean) {
  if (!ONLINE) return;
  try {
    void fetch(`${URL}/rest/v1/rpc/note_run`, {
      method: 'POST',
      keepalive: true,
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_device: deviceId(), p_mode: mode, p_event: event, p_floor: floor ?? null, p_signed: Boolean(signed) }),
    }).catch(() => undefined);
  } catch {
    // Stats are best effort.
  }
}

/** recap_shorts' row for a Daily ([] when no Short is posted yet, or offline). */
export async function recapShortRows(daily: number): Promise<unknown> {
  if (!ONLINE) return [];
  try {
    const res = await fetch(`${URL}/rest/v1/recap_shorts?daily_no=eq.${Math.trunc(daily)}&select=video_id`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
    return res.ok ? await res.json() : [];
  } catch {
    return [];
  }
}

/** Where the merch shop was opened from: the title chip, the More tile or the footer. */
export type MerchFrom = 'chip' | 'tile' | 'footer';

/**
 * The merch pop-up opened ('open') or its button tapped through to the shop ('go'), once per
 * device and day each, for the Crypt Census. Best effort, like noteRun.
 */
export function noteMerch(event: 'open' | 'go', from: MerchFrom) {
  if (!ONLINE) return;
  try {
    void fetch(`${URL}/rest/v1/rpc/note_merch`, {
      method: 'POST',
      keepalive: true,
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_device: deviceId(), p_event: event, p_from: from }),
    }).catch(() => undefined);
  } catch {
    // Stats are best effort.
  }
}

let lastPing = 0;

/** What the player is up to, for the live "who's playing" list on the stats dashboard. */
export interface Presence {
  doing: string;
  detail: string;
  hero: string;
}

let presenceNow: () => Presence = () => ({ doing: 'title', detail: '', hero: '' });

/** Tell the check-ins what the player is doing right now. */
export function setPresenceSource(fn: () => Presence) {
  presenceNow = fn;
}

/**
 * Check in: one row per device per day, with no personal data. `played` marks that a
 * run was started today. Errors are ignored; stats are best effort.
 */
export async function pingActivity(played = false): Promise<void> {
  if (!ONLINE) return;
  if (!played && Date.now() - lastPing < 50_000) return;
  lastPing = Date.now();
  try {
    const sb = await client();
    const { error } = await sb.rpc('ping', { p_device: deviceId(), p_played: played, p_app: runningAsApp(), p_android: inAndroidApp() });
    // A server without the newer columns yet: count the visit anyway.
    if (error) {
      const { error: again } = await sb.rpc('ping', { p_device: deviceId(), p_played: played, p_app: runningAsApp() });
      if (again) await sb.rpc('ping', { p_device: deviceId(), p_played: played });
    }
    // Who's playing, and what: a signed-in player's name comes from their account on the server.
    const now = presenceNow();
    const ping = { p_device: deviceId(), p_doing: now.doing, p_detail: now.detail, p_hero: now.hero };
    if (!showOnline()) {
      // Appearing offline: the server keeps the device's check-in but not whose it is. A server
      // without that option yet gets no check-in at all rather than one with the name.
      await sb.rpc('presence_ping', { ...ping, p_hidden: true });
    } else await sb.rpc('presence_ping', ping);
  } catch {
    // Offline or not set up yet: the game doesn't care.
  }
}

// ---------- gifts from the Crypt Keeper ----------

export interface Gift {
  id: number;
  item: string;
  /** Who sent it, for a gift from another player ('' for the Crypt Keeper's). */
  from: string;
}

/** Gifts waiting for this player (their account, or this device if they play as a guest). */
export async function waitingGifts(): Promise<Gift[]> {
  if (!ONLINE) return [];
  try {
    const sb = await client();
    const { data, error } = await sb.rpc('my_gifts', { p_device: deviceId() });
    if (error || !Array.isArray(data)) return [];
    return (data as { id: unknown; item: unknown; from?: unknown }[]).map((g) => ({ id: Number(g.id), item: String(g.item), from: typeof g.from === 'string' ? g.from.slice(0, 24) : '' })).filter((g) => g.id > 0 && g.item);
  } catch {
    return [];
  }
}

/** Mark a gift as received, so it isn't given again. */
export async function claimGift(id: number): Promise<void> {
  if (!ONLINE) return;
  try {
    const sb = await client();
    await sb.rpc('claim_gift', { p_id: id, p_device: deviceId() });
  } catch {
    // It stays waiting and is offered again next time; receiving it twice is harmless.
  }
}

/** Send a cosmetic to another player by name. Returns their name as the server has it; throws with the reason if it can't be sent. */
export async function sendGift(to: string, item: string): Promise<string> {
  const sb = await client();
  const { data, error } = await sb.rpc('send_gift', { p_to: to, p_item: item });
  if (error) throw friendly(/function .*send_gift|schema cache/i.test(error.message ?? '') ? null : error, 'Gifts are not open yet. Try again later.');
  return typeof data === 'string' && data ? data : to;
}

// ---------- Crypt Race ----------
// A race room is a live channel and nothing else: no tables. Whoever opens the room holds the
// crypt's seed and tells it to whoever joins; from then on each side sends its run's input log,
// and the other redraws the run from it (the game is deterministic, so inputs are enough).

export interface RaceLink {
  send(msg: Record<string, unknown>): void;
  leave(): void;
}

/** Join a race room. `onMsg` gets every message from the others; `onPeers` the ids present whenever that changes. */
export async function raceLink(code: string, id: string, onMsg: (from: string, msg: Record<string, unknown>) => void, onPeers: (ids: string[]) => void): Promise<RaceLink> {
  const sb = await client();
  // The library hands back a channel already open to this room (the title screen's watch on the
  // lobby, say) instead of a new one, and that one can't take presence any more: close it first.
  for (const c of sb.getChannels()) if (c.topic === `realtime:omc-race:${code}`) await sb.removeChannel(c);
  const channel = sb.channel(`omc-race:${code}`, { config: { broadcast: { self: false }, presence: { key: id } } });
  channel.on('broadcast', { event: 'm' }, ({ payload }) => {
    const p = payload as { from?: unknown; msg?: unknown };
    if (typeof p?.from === 'string' && p.from !== id && p.msg && typeof p.msg === 'object') onMsg(p.from, p.msg as Record<string, unknown>);
  });
  channel.on('presence', { event: 'sync' }, () => onPeers(Object.keys(channel.presenceState())));
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new OnlineError('Could not reach the race room. Check your connection.')), 10000);
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        window.clearTimeout(timer);
        void channel.track({ at: Date.now() });
        resolve();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        window.clearTimeout(timer);
        reject(new OnlineError('Could not reach the race room. Check your connection.'));
      }
    });
  });
  return {
    send: (msg) => void channel.send({ type: 'broadcast', event: 'm', payload: { from: id, msg } }),
    leave: () => void sb.removeChannel(channel),
  };
}

/**
 * Someone is alone in the open race: ask the server to buzz the phones of players who turned on
 * race alerts. The server decides (a signed-in account, and not too often, for anyone or for this
 * player); true when it sent the call out.
 */
export async function callForRacers(): Promise<boolean> {
  if (!ONLINE) return false;
  try {
    const sb = await client();
    const { data, error } = await sb.rpc('call_race');
    return !error && data === true;
  } catch {
    return false;
  }
}

export interface RaceGhost { name: string; seed: number; log: string; floor: number; kills: number; turns: number; seconds: number; /** Seconds of play when each floor from 2 on began (empty for older runs). */ splits: number[] }

/**
 * Recent Endless runs by real players to race against when nobody is waiting, those that get
 * nearest `target` in five minutes first (see `ghostOrder`), with their input logs. Any depth can
 * be a ghost: the list is read without logs, and only the shortlist's logs are fetched.
 */
export async function raceGhosts(target: number): Promise<RaceGhost[]> {
  if (!ONLINE) return [];
  try {
    const sb = await client();
    const recent = () => sb.from('runs').select('id, user_id, seed, floor, kills, turns, seconds').eq('mode', 'endless').gte('floor', 4).gt('seconds', 30);
    // The last 200 Endless runs, and the last 100 that saved their floor times (fewer of those so
    // far, so they're looked for further back): timed runs go first, as they keep each floor's pace.
    const [all, withTimes] = await Promise.all([
      recent().order('created_at', { ascending: false }).limit(200),
      recent().not('splits', 'is', null).order('created_at', { ascending: false }).limit(100),
    ]);
    if (all.error || !Array.isArray(all.data)) return [];
    const timed = new Set(((withTimes.data ?? []) as Record<string, unknown>[]).map((r) => Number(r.id)));
    const byId = new Map<number, Record<string, unknown>>();
    for (const r of [...(all.data as Record<string, unknown>[]), ...((withTimes.data ?? []) as Record<string, unknown>[])]) byId.set(Number(r.id), r);
    const picked = ghostOrder([...byId.values()].map((r) => ({ r, timed: timed.has(Number(r.id)), reach: raceFloorGuess({ floor: Number(r.floor) || 1, turns: Number(r.turns) || 0, seconds: Number(r.seconds) || 0 }) })), target)
      .slice(0, GHOST_SHORTLIST)
      .map((x) => x.r);
    if (!picked.length) return [];
    const logs = await sb.from('runs').select('id, log, splits').in('id', picked.map((r) => Number(r.id)));
    const logOf = new Map(((logs.data ?? []) as { id: number; log: unknown; splits: unknown }[]).map((l) => [Number(l.id), l]));
    const rows = picked.map((r): Record<string, unknown> => ({ ...r, log: logOf.get(Number(r.id))?.log, splits: logOf.get(Number(r.id))?.splits })).filter(raceable);
    const ids = [...new Set(rows.map((r) => String(r.user_id)))];
    const names = new Map<string, string>();
    if (ids.length) {
      const res = await sb.from('profiles').select('id, name').in('id', ids);
      for (const p of (res.data ?? []) as { id: string; name: string | null }[]) if (p.name) names.set(p.id, p.name);
    }
    return rows.map((r) => asGhost(r, names.get(String(r.user_id)) ?? 'A fallen hero'));
  } catch {
    return [];
  }
}

/** How many ghosts a race will try (each is replayed to check this version still walks it). */
export const GHOST_SHORTLIST = 12;

const GHOST_COLS = 'user_id, seed, floor, kills, turns, log, seconds, splits';
const asGhost = (r: Record<string, unknown>, name: string): RaceGhost => ({
  name, seed: Number(r.seed), log: String(r.log), floor: Number(r.floor) || 1, kills: Number(r.kills) || 0, turns: Number(r.turns) || 0, seconds: Number(r.seconds) || 0, splits: parseSplits(r.splits),
});
const raceable = (r: Record<string, unknown>) => typeof r.log === 'string' && (r.log as string).startsWith('#');

/** The Endless run with this seed (what a race code stands for), with its player's name. Null if there's none. */
export async function ghostBySeed(seed: number): Promise<RaceGhost | null> {
  if (!ONLINE || !Number.isFinite(seed)) return null;
  try {
    const sb = await client();
    const { data } = await sb.from('runs').select(GHOST_COLS).eq('mode', 'endless').eq('seed', seed).order('floor', { ascending: false }).limit(1);
    const row = (data ?? [])[0] as Record<string, unknown> | undefined;
    if (!row || !raceable(row)) return null;
    const res = await sb.from('profiles').select('name').eq('id', String(row.user_id)).limit(1);
    return asGhost(row, ((res.data ?? [])[0] as { name?: string } | undefined)?.name || 'A fallen hero');
  } catch {
    return null;
  }
}

/** A player's Endless runs that can be raced, deepest first (their rival or Hall's "Race their ghost"). */
export async function ghostsOf(name: string): Promise<RaceGhost[]> {
  if (!ONLINE || !name) return [];
  try {
    const sb = await client();
    const who = await sb.from('profiles').select('id, name').eq('name', name).limit(1);
    const p = (who.data ?? [])[0] as { id: string; name: string } | undefined;
    if (!p) return [];
    const { data } = await sb.from('runs').select(GHOST_COLS).eq('user_id', p.id).eq('mode', 'endless').gte('floor', 2).gt('seconds', 30).order('floor', { ascending: false }).limit(15);
    return ((data ?? []) as Record<string, unknown>[]).filter(raceable).map((r) => asGhost(r, p.name));
  } catch {
    return [];
  }
}

// ---------- the Soul Pyre ----------

export interface PyreState {
  total: number;
  givers: number;
  mine: number;
  top: { name: string; souls: number }[];
}

function cleanPyre(data: unknown): PyreState | null {
  if (!data || typeof data !== 'object') return null;
  const o = data as Record<string, unknown>;
  const n = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0));
  const top = Array.isArray(o.top) ? (o.top as Record<string, unknown>[]).map((t) => ({ name: String(t?.name ?? '').slice(0, 24), souls: n(t?.souls) })).slice(0, 5) : [];
  return { total: n(o.total), givers: n(o.givers), mine: n(o.mine), top };
}

/** This month's pyre: what everyone has given, and what you have. Null if the server isn't set up for it. */
export async function pyreState(event: string, player: string): Promise<PyreState | null> {
  if (!ONLINE) return null;
  try {
    const sb = await client();
    const { data, error } = await sb.rpc('pyre_state', { p_event: event, p_player: player });
    return error ? null : cleanPyre(data);
  } catch {
    return null;
  }
}

/** Pour Souls on the pyre. Returns the new state; throws with the reason if the server refuses. */
export async function pyreGive(event: string, player: string, name: string, souls: number): Promise<PyreState> {
  const sb = await client();
  const { data, error } = await sb.rpc('pyre_give', { p_event: event, p_player: player, p_name: name, p_souls: souls });
  if (error) throw friendly(/function .*pyre_give|schema cache/i.test(error.message ?? '') ? null : error, 'The pyre is not lit yet. Try again later.');
  const st = cleanPyre(data);
  if (!st) throw new OnlineError('The pyre did not answer. Try again in a moment.');
  return st;
}

/** Inside the Google Play app, whose WebView adds this to its user agent (as testers.ts checks). */
function inAndroidApp(): boolean {
  try {
    return /OneMoreCryptAndroid/.test(navigator.userAgent);
  } catch {
    return false;
  }
}

/**
 * Opened from the home screen as the installed web app, rather than in a browser tab.
 * The Google Play app is counted on its own (inAndroidApp), never as this.
 */
function runningAsApp(): boolean {
  if (inAndroidApp()) return false;
  try {
    return matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

/** The browser reports the game was installed as an app. */
export async function noteInstall(): Promise<void> {
  if (!ONLINE) return;
  try {
    const sb = await client();
    await sb.rpc('note_install', { p_device: deviceId() });
  } catch {
    // Stats are best effort.
  }
}

/** Record where this visit came from, once per browser session. */
async function noteSource(): Promise<void> {
  try {
    if (sessionStorage.getItem('omc:source')) return;
    sessionStorage.setItem('omc:source', '1');
    const { source, host } = trafficSource(location.href, document.referrer, { itch: import.meta.env.MODE === 'itch', crazygames: import.meta.env.MODE === 'crazygames', app: runningAsApp(), android: inAndroidApp() });
    // Tidy the tag out of the address bar, so shared links don't carry it on.
    const u = new globalThis.URL(location.href);
    if (u.searchParams.has('ref') || u.searchParams.has('via') || [...u.searchParams.keys()].some((k) => k.startsWith('utm_'))) {
      u.searchParams.delete('ref');
      u.searchParams.delete('via');
      for (const k of [...u.searchParams.keys()]) if (k.startsWith('utm_')) u.searchParams.delete(k);
      history.replaceState(history.state, '', u.toString());
    }
    const sb = await client();
    // the browser's own preferred language, to see which translations would reach the most players
    const lang = String(navigator.language || '').toLowerCase().slice(0, 12);
    const { error } = await sb.rpc('note_source', { p_device: deviceId(), p_source: source, p_host: host, p_lang: lang });
    // (a server not yet updated only knows the call without the language)
    if (error) await sb.rpc('note_source', { p_device: deviceId(), p_source: source, p_host: host });
  } catch {
    // Stats are best effort.
  }
}

// ---------- who's online, for the green dots on the leaderboards ----------

const HIDE_KEY = 'omc:hide-online';

/** Whether this player lets others see they're online (a green dot by their name). On unless turned off. */
export function showOnline(): boolean {
  try {
    return localStorage.getItem(HIDE_KEY) !== '1';
  } catch {
    return true;
  }
}

export function setShowOnline(on: boolean) {
  try {
    localStorage.setItem(HIDE_KEY, on ? '0' : '1');
  } catch {
    /* this visit only */
  }
  lastPing = 0;
  void pingActivity();
  refreshLiveTag();
}

/** Which of these player names have the game open right now (checked in within two minutes). */
export async function onlineNames(names: string[]): Promise<string[]> {
  if (!ONLINE || !names.length) return [];
  const sb = await client();
  const { data, error } = await sb.rpc('online_names', { p_names: names.slice(0, 200) });
  if (error || !Array.isArray(data)) return [];
  return (data as unknown[]).map(String);
}

/** Check in now and then about once a minute while the game is visible. */
export function startActivityPings() {
  if (!ONLINE) return;
  void pingActivity().then(() => noteSource());
  window.setInterval(() => {
    if (!document.hidden) void pingActivity();
  }, 60_000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void pingActivity();
  });
}

// ---------- daily reminders (web push) ----------

/** The key browsers need to sign up for reminders. Null until the reminder job first runs. */
export async function pushPublicKey(): Promise<string | null> {
  const sb = await client();
  const { data, error } = await sb.rpc('push_public_key');
  if (error) throw friendly(error, 'Reminders are not available.');
  return (data as string | null) || null;
}

export interface PushSignup {
  endpoint: string;
  p256dh: string;
  auth: string;
  tz: string;
  morning: boolean;
  evening: boolean;
  rivals: boolean;
  mentions: boolean;
  races: boolean;
}

export async function savePush(s: PushSignup): Promise<void> {
  const sb = await client();
  const args = { p_endpoint: s.endpoint, p_p256dh: s.p256dh, p_auth: s.auth, p_tz: s.tz, p_morning: s.morning, p_evening: s.evening };
  let { error } = await sb.rpc('save_push', { ...args, p_rivals: s.rivals, p_mentions: s.mentions, p_races: s.races });
  // A server without race calls, chat mentions, or rival alerts, yet: save the rest.
  if (error?.code === 'PGRST202') ({ error } = await sb.rpc('save_push', { ...args, p_rivals: s.rivals, p_mentions: s.mentions }));
  if (error?.code === 'PGRST202') ({ error } = await sb.rpc('save_push', { ...args, p_rivals: s.rivals }));
  if (error?.code === 'PGRST202') ({ error } = await sb.rpc('save_push', args));
  if (error) throw friendly(error, 'Could not turn on reminders.');
}

// ---------- feedback ----------

export type FeedbackKind = 'bug' | 'idea' | 'balance' | 'love' | 'other';

/** Send a player's feedback (a few a day per device). The hourly job emails new ones to the maker. */
export async function sendFeedback(kind: FeedbackKind, message: string, context: Record<string, unknown>): Promise<void> {
  const sb = await client();
  const { error } = await sb.rpc('send_feedback', { p_kind: kind, p_message: message, p_device: deviceId(), p_context: { ...context, app: runningAsApp(), android: inAndroidApp() } });
  if (error) throw friendly(error, 'Could not send that. Try again in a moment.');
}

/** The maker's answer to something this player sent, not read yet. */
export interface MakerReply {
  id: number;
  /** What they had written. */
  message: string;
  reply: string;
  /** When it was answered, so an answer written again is a new one. */
  at: string;
}

/** Answers waiting for this player: on their account, or on this device if they wrote as a guest. */
export async function makerReplies(): Promise<MakerReply[]> {
  if (!ONLINE) return [];
  const sb = await client();
  const { data, error } = await sb.rpc('my_feedback_replies', { p_device: deviceId() });
  if (error) throw error;
  if (!Array.isArray(data)) return [];
  return (data as Record<string, unknown>[])
    .map((r) => ({ id: Number(r.id), message: String(r.message ?? ''), reply: String(r.reply ?? ''), at: String(r.at ?? '') }))
    .filter((r) => r.id > 0 && r.reply);
}

/** They've read this answer: don't show it again, here or on another device. */
export async function replySeen(r: MakerReply): Promise<void> {
  if (!ONLINE) return;
  const sb = await client();
  const { error } = await sb.rpc('seen_feedback_reply', { p_id: r.id, p_device: deviceId(), p_at: r.at });
  if (error) throw error;
}

/** Email reminders (8 AM when a new crypt opens) for accounts with an email. Null if the server isn't set up. */
export async function getEmailReminder(): Promise<boolean | null> {
  const sb = await client();
  const { data, error } = await sb.rpc('get_email_reminder');
  return error ? null : Boolean(data);
}

export async function setEmailReminder(on: boolean, tz: string): Promise<void> {
  const sb = await client();
  const { error } = await sb.rpc('set_email_reminder', { p_on: on, p_tz: tz });
  if (error) throw friendly(error, 'Could not change email reminders.');
}

/** The unsubscribe link in a reminder email. */
export async function emailReminderOff(token: string): Promise<boolean> {
  const sb = await client();
  const { data, error } = await sb.rpc('email_reminder_off', { p_token: token });
  return !error && Boolean(data);
}

/** The unsubscribe link in an update email: no more update emails for that account. */
export async function updateEmailsOff(token: string): Promise<boolean> {
  const sb = await client();
  const { data, error } = await sb.rpc('update_emails_off', { p_token: token });
  return !error && Boolean(data);
}

export async function dropPush(endpoint: string): Promise<void> {
  const sb = await client();
  await sb.rpc('drop_push', { p_endpoint: endpoint });
}

// ---------- story: summoning other players' ghosts ----------

/** Tell the crypt you summoned this player's ghost, so they hear about it. Best effort. */
export async function noteSummon(name: string, chapter: number): Promise<void> {
  try {
    const sb = await client();
    await sb.rpc('note_summon', { p_name: name, p_chapter: chapter });
  } catch {
    // The summons still happened in the game; only the thank-you is lost.
  }
}

/** How many times your ghost was summoned since a moment (ISO time). */
export async function mySummons(since: string): Promise<number> {
  const sb = await client();
  const { data, error } = await sb.rpc('my_summons', { p_since: since || '1970-01-01T00:00:00Z' });
  if (error) throw friendly(error, 'Could not count your summons.');
  return Number(data) || 0;
}

// ---------- The Bell Tolls (world boss) ----------

export interface RaidState {
  damage: number;
  players: number;
  hp: number;
  felled: boolean;
  feed: { name: string; hero: string; damage: number }[];
  top: { name: string; damage: number }[];
}

function cleanRaidState(d: unknown): RaidState {
  const o = (d ?? {}) as Record<string, unknown>;
  const n = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0));
  const rows = (v: unknown) => (Array.isArray(v) ? v : []).map((r) => r as Record<string, unknown>);
  return {
    damage: n(o.damage),
    players: n(o.players),
    hp: Math.max(1, n(o.hp)),
    felled: o.felled === true,
    feed: rows(o.feed).map((r) => ({ name: String(r.name ?? ''), hero: String(r.hero ?? ''), damage: n(r.damage) })),
    top: rows(o.top).map((r) => ({ name: String(r.name ?? ''), damage: n(r.damage) })),
  };
}

/** The shared health bar and who's been hitting it. Null if the server isn't set up for it. */
export async function raidState(event: string): Promise<RaidState | null> {
  const sb = await client();
  const { data, error } = await sb.rpc('raid_state', { p_event: event });
  return error ? null : cleanRaidState(data);
}

/** Land a fight's damage on the shared bar. */
export async function raidHit(event: string, player: string, name: string, hero: string, damage: number): Promise<RaidState> {
  const sb = await client();
  const land = () => sb.rpc('raid_hit', { p_event: event, p_player: player, p_name: name, p_hero: hero, p_damage: damage });
  let { data, error } = await land();
  // The server takes one hit every 15 seconds: a fight over sooner than that waits its turn, so its damage still counts.
  if (/Too quick/i.test(error?.message ?? '')) {
    await new Promise((r) => setTimeout(r, 15_500));
    ({ data, error } = await land());
  }
  if (error) throw friendly(error, 'Could not reach the bell. Try again in a moment.');
  return cleanRaidState(data);
}

/** Who you are in The Bell Tolls: your account, or this device. */
export function raidPlayer(accountId: string | undefined): string {
  return accountId ?? `d:${deviceId()}`;
}

// ---------- Bring a friend ----------

/** A new player's first run counts for whoever invited them. Returns the inviter's name, or null if it can't count. */
export async function claimInvite(name: string): Promise<string | null> {
  const sb = await client();
  const { data, error } = await sb.rpc('claim_invite', { p_name: name, p_device: deviceId() });
  if (error) throw friendly(error, 'Could not reach the crypt.');
  return typeof data === 'string' && data ? data : null;
}

/** How many friends you've brought who've played. Null if the server isn't set up for it. */
export async function myInvites(): Promise<number | null> {
  const sb = await client();
  const { data, error } = await sb.rpc('my_invites');
  return error ? null : Math.max(0, Math.floor(Number(data) || 0));
}

// ---------- Giveaways ----------

/** What the server says about a giveaway for this player. Null if it can't say (not set up, offline). */
export async function giveawayState(id: string): Promise<unknown> {
  const sb = await client();
  const { data, error } = await sb.rpc('giveaway_state', { p_giveaway: id });
  return error ? null : data;
}

/** Enter a giveaway (signed in, named, box ticked). Returns the new state. */
export async function enterGiveaway(id: string, ok: boolean): Promise<unknown> {
  const sb = await client();
  const { data, error } = await sb.rpc('enter_giveaway', { p_giveaway: id, p_ok: ok });
  if (error) throw friendly(error, 'Could not reach the crypt. Try again in a moment.');
  return data;
}

// ---------- Horde ----------

export interface HordeRow {
  name: string;
  score: number;
  wave: number;
  kills: number;
  hero: string;
  /** How the player dresses that hero, their title and lifetime Souls (missing until the board SQL includes them). */
  outfit_look?: string | null;
  outfit_head?: string | null;
  outfit_aura?: string | null;
  title?: string | null;
  earned?: number | null;
}

/** Post a Horde run to today's board. Returns your place on it (your best counts), or null if it couldn't be posted. */
export async function submitHorde(run: { daily_no: number; score: number; wave: number; kills: number; hero: string; log: string }): Promise<{ rank: number; best: number } | null> {
  const sb = await client();
  const { data, error } = await sb.rpc('submit_horde', { p_daily: run.daily_no, p_score: run.score, p_wave: run.wave, p_kills: run.kills, p_hero: run.hero, p_log: run.log });
  if (error || !data) return null;
  const d = data as Record<string, unknown>;
  return { rank: Math.max(0, Math.floor(Number(d.rank) || 0)), best: Math.max(0, Math.floor(Number(d.best) || 0)) };
}

/** A day's Horde board: everyone's best run, highest score first. */
export async function hordeBoard(dailyNo: number): Promise<HordeRow[] | null> {
  const sb = await client();
  const { data, error } = await sb.rpc('horde_board', { p_daily: dailyNo });
  if (error) return null;
  return (Array.isArray(data) ? data : []).map((r: Record<string, unknown>) => ({
    name: String(r.name ?? ''),
    score: Math.floor(Number(r.score) || 0),
    wave: Math.floor(Number(r.wave) || 0),
    kills: Math.floor(Number(r.kills) || 0),
    hero: String(r.hero ?? ''),
    outfit_look: typeof r.outfit_look === 'string' ? r.outfit_look : null,
    outfit_head: typeof r.outfit_head === 'string' ? r.outfit_head : null,
    outfit_aura: typeof r.outfit_aura === 'string' ? r.outfit_aura : null,
    title: typeof r.title === 'string' ? r.title : null,
    earned: Math.max(0, Math.floor(Number(r.earned) || 0)),
  }));
}

// ---------- The Night Shift ----------

export interface NightRow {
  name: string;
  kills: number;
  seconds: number;
  level: number;
  hero: string;
  outfit_look?: string | null;
  outfit_head?: string | null;
  outfit_aura?: string | null;
  title?: string | null;
  earned?: number | null;
}

/** Post a night to the board. Returns your place (your best night counts), or null if it couldn't be posted. */
export async function submitNight(run: { kills: number; seconds: number; level: number; hero: string }): Promise<{ rank: number; best: number } | null> {
  const sb = await client();
  const { data, error } = await sb.rpc('submit_night', { p_kills: run.kills, p_seconds: run.seconds, p_level: run.level, p_hero: run.hero });
  if (error || !data) return null;
  const d = data as Record<string, unknown>;
  return { rank: Math.max(0, Math.floor(Number(d.rank) || 0)), best: Math.max(0, Math.floor(Number(d.best) || 0)) };
}

/** The Night Shift board: each player's best night by kills, all time or this week. */
export async function nightBoard(period: 'all' | 'week'): Promise<NightRow[] | null> {
  const sb = await client();
  const { data, error } = await sb.rpc('night_board', { p_period: period });
  if (error) return null;
  return (Array.isArray(data) ? data : []).map((r: Record<string, unknown>) => ({
    name: String(r.name ?? ''),
    kills: Math.max(0, Math.floor(Number(r.kills) || 0)),
    seconds: Math.max(0, Math.floor(Number(r.seconds) || 0)),
    level: Math.max(0, Math.floor(Number(r.level) || 0)),
    hero: String(r.hero ?? ''),
    outfit_look: typeof r.outfit_look === 'string' ? r.outfit_look : null,
    outfit_head: typeof r.outfit_head === 'string' ? r.outfit_head : null,
    outfit_aura: typeof r.outfit_aura === 'string' ? r.outfit_aura : null,
    title: typeof r.title === 'string' ? r.title : null,
    earned: Math.max(0, Math.floor(Number(r.earned) || 0)),
  }));
}

// ---------- live chat ----------

export interface ChatLine {
  id: number;
  user_id: string;
  name: string;
  body: string;
  created_at: string;
}

const chatLine = (r: Record<string, unknown>): ChatLine | null =>
  typeof r?.id === 'number' && typeof r.body === 'string' && typeof r.name === 'string'
    ? { id: r.id, user_id: String(r.user_id ?? ''), name: r.name, body: r.body, created_at: String(r.created_at ?? '') }
    : null;

/** The newest messages, oldest first, or null when chat isn't set up on the server. */
export async function chatRecent(limit = 60): Promise<ChatLine[] | null> {
  if (!ONLINE) return null;
  try {
    const sb = await client();
    const { data, error } = await sb.from('chat').select('id, user_id, name, body, created_at').order('id', { ascending: false }).limit(limit);
    if (error || !Array.isArray(data)) return null;
    return (data as Record<string, unknown>[]).map(chatLine).filter((l): l is ChatLine => l !== null).reverse();
  } catch {
    return null;
  }
}

/** Say something. Throws an OnlineError with the reason when the server turns it down. */
export async function sendChat(body: string): Promise<ChatLine> {
  const sb = await client();
  const { data, error } = await sb.rpc('send_chat', { p_body: body });
  if (error) throw friendly(error, 'Could not send that.');
  const line = chatLine(data as Record<string, unknown>);
  if (!line) throw new OnlineError('Could not send that.');
  return line;
}

/** Whether the signed-in account may delete chat messages (false when it can't, or the server has no moderators). */
export async function chatIsMod(): Promise<boolean> {
  if (!ONLINE) return false;
  try {
    const sb = await client();
    const { data, error } = await sb.rpc('chat_is_mod');
    return !error && data === true;
  } catch {
    return false;
  }
}

/** Delete a message for everyone (moderators only). Throws an OnlineError when the server turns it down. */
export async function deleteChat(id: number): Promise<void> {
  const sb = await client();
  const { error } = await sb.rpc('delete_chat', { p_id: id });
  if (error) throw friendly(error, 'Could not delete that.');
}

export interface ChatMention {
  id: number;
  chat_id: number;
  from_user: string;
  from_name: string;
  body: string;
  created_at: string;
}

/** Messages that @mentioned this account and it hasn't seen yet, oldest first (none when signed out, or the server has no mentions). */
export async function chatMentions(): Promise<ChatMention[]> {
  if (!ONLINE) return [];
  try {
    const sb = await client();
    const { data, error } = await sb.rpc('my_mentions');
    if (error || !Array.isArray(data)) return [];
    return (data as Record<string, unknown>[])
      .filter((m) => typeof m?.id === 'number' && typeof m.body === 'string' && typeof m.from_name === 'string')
      .map((m) => ({ id: m.id as number, chat_id: Number(m.chat_id), from_user: String(m.from_user ?? ''), from_name: m.from_name as string, body: m.body as string, created_at: String(m.created_at ?? '') }));
  } catch {
    return [];
  }
}

/** This account has seen its mentions (best effort). */
export async function seenMentions(): Promise<void> {
  try {
    const sb = await client();
    await sb.rpc('seen_mentions');
  } catch {
    // they'll show once more next time
  }
}

/** New messages as they're sent, by anyone, messages a moderator deleted, and who is typing. Returns how to say you're typing. */
export async function watchChat(onLine: (line: ChatLine) => void, onTyping: (id: string, name: string) => void, onDelete: (id: number) => void = () => {}): Promise<(id: string, name: string) => void> {
  const sb = await client();
  const channel = sb
    .channel('omc-chat', { config: { broadcast: { self: false } } })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat' }, (p) => {
      const line = chatLine(p.new as Record<string, unknown>);
      if (line) onLine(line);
    })
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chat' }, (p) => {
      const id = (p.old as Record<string, unknown> | null)?.id;
      if (typeof id === 'number') onDelete(id);
    })
    .on('broadcast', { event: 'typing' }, ({ payload }) => {
      const t = payload as { id?: unknown; name?: unknown };
      if (typeof t?.id === 'string' && typeof t.name === 'string') onTyping(t.id, t.name.slice(0, 16));
    })
    .subscribe();
  return (id, name) => void channel.send({ type: 'broadcast', event: 'typing', payload: { id, name } });
}

// ---------- replays ----------

/** A finished run to watch: its seed and full input log (header first). */
export interface ReplayRun { seed: number; log: string }

/** What picks out one leaderboard run to watch. Never the Daily or Horde that's still open: the server refuses those too. */
export type ReplayQuery =
  | { mode: 'daily'; user: string; daily: number }
  | { mode: 'endless'; user: string; floor: number; kills: number; turns: number }
  | { mode: 'horde'; name: string; daily: number; score: number };

const cleanReplay = (r: Record<string, unknown> | null | undefined): ReplayRun | null =>
  r && typeof r.log === 'string' && r.log.startsWith('#') && Number.isFinite(Number(r.seed)) ? { seed: Number(r.seed), log: r.log } : null;

/** A leaderboard run's seed and log, or null if it can't be had (gone, or still open). */
export async function replayRun(q: ReplayQuery): Promise<ReplayRun | null> {
  if (!ONLINE) return null;
  if ((q.mode === 'daily' || q.mode === 'horde') && q.daily >= dailyNumber()) return null;
  const sb = await client();
  const args = {
    p_mode: q.mode,
    p_user: q.mode === 'horde' ? null : q.user,
    p_name: q.mode === 'horde' ? q.name : null,
    p_daily: q.mode === 'endless' ? null : q.daily,
    p_floor: q.mode === 'endless' ? q.floor : null,
    p_kills: q.mode === 'endless' ? q.kills : null,
    p_turns: q.mode === 'endless' ? q.turns : null,
    p_score: q.mode === 'horde' ? q.score : null,
  };
  const { data, error } = await sb.rpc('replay_run', args);
  // (a Horde's crypt comes from its day alone)
  if (!error) return cleanReplay(q.mode === 'horde' && data ? { ...(data as Record<string, unknown>), seed: hashSeed('horde', q.daily) } : (data as Record<string, unknown> | null));
  // Before the server has replay_run: past Dailies and Endless runs can still be read straight from the runs.
  if (error.code !== 'PGRST202' || q.mode === 'horde') throw friendly(error, 'Could not load that run.');
  let sel = sb.from('runs').select('seed, log').eq('user_id', q.user).eq('mode', q.mode);
  sel = q.mode === 'daily' ? sel.eq('daily_no', q.daily) : sel.eq('floor', q.floor).eq('kills', q.kills).eq('turns', q.turns);
  const res = await sel.order('created_at', { ascending: false }).limit(1);
  if (res.error) throw friendly(res.error, 'Could not load that run.');
  return cleanReplay((res.data ?? [])[0] as Record<string, unknown> | undefined);
}
