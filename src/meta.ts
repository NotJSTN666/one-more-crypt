// Progress that carries between runs: Souls, unlocks, achievements, the relic codex
// and discovered combos. Saved locally and, when signed in, to the player's account.

import { COMPANION_BY_ID, INVITE_COMPANIONS, SHOP_COMPANIONS } from './companions';
import { ALL_PRIZES, LAURELS, RACE_PRIZES, type RacePrize } from './race-prizes';
import { ACHIEVEMENT_BY_ID, COMBOS, DAILY_TOTALS, HEROES, HERO_BY_ID, dailyHero, type AchievementDef, type ComboDef, type HeroId } from './content';
import { Game, HEATS, HEAT_MAX, HEAT_NEXT_FLOOR, HEAT_SOULS, HEAT_UNLOCK_FLOOR, REAPER_FLOOR, TITHE_SOULS, UNDEAD, basePool, fullPool, type Mode, type RunConfig } from './game';
import { cleanGraveState, newGraveState, type GraveState } from './graveshift';
import { isLook, lookKey, lookOf, tidyIsleName, type LookKind } from './isle-looks';
import { ISLE_ITEM, LAND, cleanIsle, emptyIsle, fits, homeKey, homeOf, islePerks, itemAt, layout, owned, type IsleState } from './isle';
import { centralDate, dailyNumber } from './daily';
import { TRIAL_FEATS, TRIAL_SOULS, advanceTrial, type TrialEvent, type TrialState } from './trials';
import { ACT1_QUESTS } from './story';
import { omenFor } from './omens';
import { SPARE_SOULS, cleanGoods, dig, emptyGoods, goodsEarned, mergeGoods, receivePiece, settleSpares, type Dig, type GoodsPiece, type GoodsSet, type GoodsState } from './goods';
import { FUSIONS, RELICS, UNLOCKABLE_RELICS, type FusedId, type RelicDef, type RelicId } from './relics';
import {
  AURAS, AURA_BY_ID, DUNCE_AT, SHAME, BESTIARY_KINDS, BESTIARY_TITLES, DECOR_BY_ID, beastPlural, HEADS, HEAD_BY_ID, HERO_CLOAKS, HERO_COSTUMES, LOOKS, LOOK_BY_ID, SEASONS, SOUL_RANKS, TIER_SOULS, TITLES, TITLE_BY_ID, TITLE_TIER, WELCOME, MIDWINTER_GIFTS, STORY_ALL, RAID_REWARDS,
  betterRun, bestiaryTiers, isMarket, levelFor, levelReward, shopPrice, marketPiece, marketPieces, masteryRank, MASTERY_SOULS, soulSurge, rankIndex, seasonOf, seasonOpen, type AuraDef, type BestRuns, type SeasonId, type HeadDef, type LookDef, type Outfit, type RunGoal, type Unlock, type WelcomeReward,
} from './progression';
import type { EnemyKind } from './game';

export interface Meta {
  souls: number;
  /** Souls ever spent, so what was spent on one device stays spent when another's progress is merged. */
  spent: number;
  /** Lifetime Souls earned, for bragging rights. */
  earned: number;
  heroes: HeroId[];
  relics: RelicId[];
  /** Achievement id -> when it was earned. */
  achievements: Record<string, number>;
  /** Relic id -> times taken. */
  codex: Partial<Record<RelicId, number>>;
  /** Combo id -> when first completed. */
  combos: Record<string, number>;
  /** Fused relic id -> when first forged. */
  fusions: Record<string, number>;
  elitesSlain: number;
  /** Hero last picked for Endless. */
  hero: HeroId;
  /** Lifetime kills by kind, and how many Bestiary milestones each kind has paid out. */
  bestiary: Partial<Record<EnemyKind, number>>;
  bestiaryTier: Partial<Record<EnemyKind, number>>;
  /** Deepest run per hero: the statues in the Crypt Hall. */
  best: BestRuns;
  /** Equipped title id ('' for none) and cosmetic look ('' for the hero's own colours). */
  title: string;
  look: string;
  /** Deepest floor and Souls earned with each hero. */
  heroStats: Partial<Record<HeroId, HeroStats>>;
  /** Epitaphs read in the Hollow. */
  epitaphs: string[];
  /** Set once per-hero records have been rebuilt from the account's past runs. */
  heroBackfill: number;
  /** Looks already announced, and the highest Soul Rank announced. */
  looksSeen: string[];
  /** Each hero's costume, set in the Wardrobe. Heroes without one wear `look`. */
  outfits: Partial<Record<HeroId, Outfit>>;
  /** Headwear already announced. */
  headsSeen: string[];
  /** Hero costumes earned by a feat within one run (records like floors are checked live). */
  heroUnlocks: Partial<Record<HeroId, string[]>>;
  rankSeen: number;
  /** The highest level whose Souls gift has been paid (0: none yet, so the first check pays every level reached). */
  levelPaid: number;
  /** Daily number -> place (1-3) for each Daily Descent finished on the podium. */
  podiums: Record<string, number>;
  /** The last daily already checked for a podium finish. */
  podiumChecked: number;
  /** Cosmetics and Hall decorations bought in the Ossuary. */
  bought: string[];
  /** Daily play streak, shown in the Hall: the longest ever, and the run ending at `last`. */
  streak: { best: number; count: number; last: number };
  /** Today's bounties: which three, progress toward each, and which have paid out. */
  bounties: { day: number; ids: string[]; progress: number[]; done: boolean[] };
  /** Week start (YYYY-MM-DD) -> place (1-3) on that week's Endless board, and the last week checked. */
  weekly: Record<string, number>;
  weeklyChecked: string;
  /** Story progress: chapters finished, choices made, and floors cleared with the hound. */
  story: StoryProgress;
  /** The companion that trails your hero outside the story ('' for none). Looks only. */
  pet: string;
  /** Companions earned by bringing friends (the story's hound is separate). */
  pets: string[];
  /** When your ghost's summons were last counted. */
  summonsSeen: string;
  /** Summons your ghost has answered in all. */
  summonsTotal: number;
  /** A supporter on Ko-fi (set from the patrons table): the Patron title is theirs. */
  patron: boolean;
  /** The crypt's keeper: every cosmetic and title, granted by account in social.ts. */
  vault: boolean;
  /** Seven Nights: gifts claimed so far (0-7) and the daily number of the last claim. */
  welcome: { claimed: number; last: number };
  /**
   * The Twelve Gifts of Midwinter: the season they're from (the year it began), gifts opened
   * this season, the daily number of the last one, and the most ever opened (what stays unlocked).
   */
  midwinter: { year: number; opened: number; last: number; best: number };
  /** Your Isle: land cleared and everything built on it. */
  isle: IsleState;
  /** Seasons played in, e.g. 'halloween-2026', for their free pieces. */
  seasons: string[];
  /** The deepest floor ever reached, any mode (also fed from the account's synced records). */
  deepest: number;
  /** Deaths of Shame collected: id -> when first suffered. */
  shame: Record<string, number>;
  /** Challenges beaten (each counted once), and when we last checked who beat yours. */
  duels: string[];
  challengeSeen: string;
  /** Grave Shift: the old plot, its crops, graves and Obols (null until first visit). */
  grave: GraveState | null;
  /** The Bell Tolls: tolls fought in, world bosses felled together, and tolls that got away. */
  raid: RaidProgress;
  /** Horde: your best run of the day (its daily number), for the title screen and NEW BEST. */
  horde: { day: number; best: number; wave: number };
  /** Bring a friend: who invited you (and whether your first run counted for them), and friends you've brought. */
  invite: { from: string; claimed: boolean; friends: number };
  /** Souls given to the Soul Pyre, by month ('2026-11'). */
  pyre: Record<string, number>;
  /** Crypt Race: Laurels earned, races finished and won, the trail and finisher being worn ('' for none), and the deepest floor reached in a race. */
  race: { laurels: number; races: number; wins: number; trail: string; finisher: string; best: number };
  /** Rare items the Crypt Keeper (the developer) gifted this player by hand. */
  gifts: string[];
  /** Grave Goods: the pieces dug up and given away (goods.ts). */
  goods: GoodsState;
  /** Hall decorations you own but took down. Still yours; put them back up any time. */
  hallHidden: string[];
  /** The Night Shrine: permanent Night Shift upgrades bought with Souls. */
  /** The Night Shrine's gifts, the weapon to start with, and the companion ('' to go alone; unset until first chosen). */
  nightShrine: { vigor: number; reroll: number; banish: number; arsenal: boolean; start: string; companion?: string; blade?: number; banner?: number; bond?: number; charm?: number; oath?: number; hero?: string };
  /** Dailies played in all, in a row or not (the most any device has counted). */
  dailyTotal: number;
  /** How your name looks on the leaderboards (name-style.ts): an ink and an effect, '' for none. */
  nameStyle: { ink: string; fx: string };
  /** Runs finished today (by Daily number), for the one-more-run bonus. */
  runsToday: { day: number; n: number };
  /** This week's trial, and how many weekly trials have been completed in all. */
  trial?: TrialState;
  trialsDone: number;
  /** The player you've picked as your rival ('' for none). */
  rival: string;
  /** Months (YYYY-MM, Central Time) you finished a run in, for the community goal. */
  playedMonths: string[];
  /** Endless Heat: the level chosen (0 for none), the highest opened, and the best floor reached on each (by level). */
  heat: HeatState;
  /** Daily number -> place, for each Daily Descent finished in the top 10% (podium places too). */
  tops: Record<string, number>;
  /** Week (its Monday) -> place (1-3), for each week finished in the top 3 of the Heat board, and the last week checked. */
  heatWeekly: Record<string, number>;
  heatWeeklyChecked: string;
}

export interface HeatState {
  on: number;
  open: number;
  best: number[];
}

/** A record of places (key -> place from 1 to `max`), with anything else dropped. */
function cleanPlaces(v: unknown, max: number): Record<string, number> {
  const out: Record<string, number> = {};
  if (!v || typeof v !== 'object') return out;
  for (const [k, p] of Object.entries(v as Record<string, unknown>)) {
    const n = Math.floor(Number(p));
    if (k.length <= 12 && n >= 1 && n <= max) out[k] = n;
  }
  return out;
}

function cleanHeat(h: Partial<HeatState> | undefined): HeatState {
  const level = (v: unknown) => Math.max(0, Math.min(HEAT_MAX, Math.floor(Number(v) || 0)));
  const open = level(h?.open);
  const best = Array.from({ length: HEAT_MAX + 1 }, (_, i) => Math.max(0, Math.floor(Number(Array.isArray(h?.best) ? h!.best[i] : 0) || 0)));
  return { on: Math.min(level(h?.on), open), open, best };
}

export interface RaidProgress {
  joined: string[];
  won: string[];
  lost: string[];
}

/** Story progress: quests taken, cleared (dungeon done) and finished, choices, the hound's bond, lore read. */
export interface StoryProgress {
  /** 2: the open-world Act I. Progress from the earlier chapter version starts over. */
  v: number;
  done: number[];
  active: number[];
  cleared: number[];
  choices: Record<string, string>;
  bond: number;
  journal: string[];
}

const STORY_V = 2;
const emptyStory = (): StoryProgress => ({ v: STORY_V, done: [], active: [], cleared: [], choices: {}, bond: 0, journal: [] });

export interface HeroStats {
  floor: number;
  souls: number;
  runs: number;
}

export const RELIC_COSTS: Partial<Record<RelicId, number>> = {
  caltrops: 120,
  key: 120,
  echo: 220,
  mask: 260,
  necro: 300,
  wisp: 340,
  tome: 380,
  doom: 450,
  heretic: 500,
  moon: 600,
  leech: 400,
  headsman: 450,
  thunder: 550,
  grail: 650,
  glass: 800,
};

const KEY = 'wardenfall:meta';

function empty(): Meta {
  return {
    souls: 0, spent: 0, earned: 0, heroes: ['knight'], relics: [], achievements: {}, codex: {}, combos: {}, fusions: {}, elitesSlain: 0, hero: 'knight',
    bestiary: {}, bestiaryTier: {}, best: {}, title: '', look: '', looksSeen: [], rankSeen: 0, levelPaid: 0, heroStats: {}, heroBackfill: 0, epitaphs: [], outfits: {}, headsSeen: [], heroUnlocks: {},
    podiums: {}, podiumChecked: 0, bought: [], streak: { best: 0, count: 0, last: 0 },
    bounties: { day: 0, ids: [], progress: [], done: [] },
    weekly: {}, weeklyChecked: '',
    story: emptyStory(), pet: '', pets: [], summonsSeen: '', summonsTotal: 0, patron: false, vault: false, welcome: { claimed: 0, last: 0 }, midwinter: { year: 0, opened: 0, last: 0, best: 0 }, goods: emptyGoods(), isle: emptyIsle(), seasons: [], deepest: 0, shame: {}, duels: [], challengeSeen: '', grave: null, raid: { joined: [], won: [], lost: [] }, invite: { from: '', claimed: false, friends: 0 }, pyre: {}, race: { laurels: 0, races: 0, wins: 0, trail: '', finisher: '', best: 0 }, horde: { day: 0, best: 0, wave: 0 }, gifts: [], hallHidden: [], nightShrine: { vigor: 0, reroll: 0, banish: 0, arsenal: false, start: '' }, dailyTotal: 0, nameStyle: { ink: '', fx: '' }, runsToday: { day: 0, n: 0 }, trialsDone: 0, rival: '', playedMonths: [], heat: cleanHeat(undefined), tops: {}, heatWeekly: {}, heatWeeklyChecked: '',
  };
}

const whole = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0));
const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map(String))] : []);

/** Souls each of you gets when a friend you invited finishes their first run. */
export const INVITE_SOULS = 500;

/** The companions a counted invite can bring: one at random that you don't have yet. Looks only. */
export const INVITE_PETS = INVITE_COMPANIONS;

function cleanRaid(r: unknown): RaidProgress {
  const o = r && typeof r === 'object' ? (r as Record<string, unknown>) : {};
  return { joined: ids(o.joined).slice(-40), won: ids(o.won), lost: ids(o.lost).slice(-40) };
}

function cleanRace(v: unknown): Meta['race'] {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  const n = (x: unknown) => Math.max(0, Math.min(1_000_000, Math.floor(Number(x) || 0)));
  const worn = (x: unknown, kind: 'trail' | 'finisher') => (typeof x === 'string' && ALL_PRIZES.some((p) => p.kind === kind && p.id === x) ? x : '');
  return { laurels: n(o.laurels), races: n(o.races), wins: n(o.wins), trail: worn(o.trail, 'trail'), finisher: worn(o.finisher, 'finisher'), best: Math.min(500, n(o.best)) };
}

function cleanPyre(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (v && typeof v === 'object') for (const [k, n] of Object.entries(v as Record<string, unknown>)) if (/^\d{4}-\d{2}$/.test(k)) out[k] = Math.max(0, Math.floor(Number(n) || 0));
  return out;
}

function cleanInvite(v: unknown): Meta['invite'] {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  return { from: typeof o.from === 'string' ? o.from.slice(0, 24) : '', claimed: o.claimed === true, friends: Math.max(0, Math.min(10000, Math.floor(Number(o.friends) || 0))) };
}

function cleanWelcome(w: unknown): Meta['welcome'] {
  const o = w && typeof w === 'object' ? (w as Record<string, unknown>) : {};
  return { claimed: Math.max(0, Math.min(WELCOME.length, Math.floor(Number(o.claimed) || 0))), last: Math.max(0, Math.floor(Number(o.last) || 0)) };
}

function cleanMidwinter(w: unknown): Meta['midwinter'] {
  const o = w && typeof w === 'object' ? (w as Record<string, unknown>) : {};
  const n = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
  return { year: n(o.year, 9999), opened: n(o.opened, MIDWINTER_GIFTS.length), last: n(o.last, 1e7), best: n(o.best, MIDWINTER_GIFTS.length) };
}

function load(): Meta {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const m: Meta = { ...empty(), ...JSON.parse(raw) };
    // The story moved into the open world: earlier chapter progress starts over (the hound stays).
    m.isle = cleanIsle(m.isle);
    m.welcome = cleanWelcome(m.welcome);
    m.spent = whole(m.spent);
    m.midwinter = cleanMidwinter(m.midwinter);
    m.raid = cleanRaid(m.raid);
    m.invite = cleanInvite(m.invite);
    m.gifts = ids(m.gifts);
    m.goods = cleanGoods(m.goods);
    m.pyre = cleanPyre(m.pyre);
    m.race = cleanRace(m.race);
    m.pets = ids(m.pets).filter((p) => Boolean(COMPANION_BY_ID[p]));
    m.hallHidden = ids(m.hallHidden);
    m.nightShrine = cleanShrine(m.nightShrine);
    m.heat = cleanHeat(m.heat);
    m.tops = cleanPlaces(m.tops, 100000);
    m.heatWeekly = cleanPlaces(m.heatWeekly, 3);
    if (typeof m.heatWeeklyChecked !== 'string') m.heatWeeklyChecked = '';
    m.grave = m.grave ? cleanGraveState(m.grave, Date.now()) : null;
    m.story = m.story?.v === STORY_V ? { ...emptyStory(), ...m.story } : { ...emptyStory(), choices: m.story?.choices ?? {}, bond: m.story?.bond ?? 0 };
    return m;
  } catch {
    return empty();
  }
}

export const meta: Meta = load();

const listeners: (() => void)[] = [];

/** Called after every change, e.g. to sync to the player's account. */
export function onMetaChange(cb: () => void) {
  listeners.push(cb);
}

export function saveMeta() {
  try {
    localStorage.setItem(KEY, JSON.stringify(meta));
  } catch {
    // Storage blocked: progress lasts for this session only.
  }
  listeners.forEach((cb) => cb());
}

/** Replace this device's progress (a keeper's reset of a cheated account: the account's copy, or
 *  this device's with some fields set). The page reloads after this. False if storage is blocked. */
export function replaceMeta(remote: Record<string, unknown> | null): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(remote ?? {}));
  } catch {
    return false;
  }
  // and in memory, so anything that saves before the reload writes the new progress, not the old
  Object.assign(meta, load());
  return true;
}

/** Combine progress from another device: keep the best of both. */
export function mergeMeta(other: Partial<Meta> | null | undefined): boolean {
  if (!other) return false;
  const before = JSON.stringify(meta);
  // The purse is every Soul ever gained less every Soul ever spent. Taking the fuller purse of the
  // two would hand back what the other device had spent.
  const gained = Math.max(meta.souls + meta.spent, whole(other.souls) + whole(other.spent));
  meta.spent = Math.max(meta.spent, whole(other.spent));
  meta.souls = Math.max(0, gained - meta.spent);
  meta.earned = Math.max(meta.earned, other.earned ?? 0);
  meta.elitesSlain = Math.max(meta.elitesSlain, other.elitesSlain ?? 0);
  meta.heroes = [...new Set([...meta.heroes, ...(other.heroes ?? [])])];
  meta.relics = [...new Set([...meta.relics, ...(other.relics ?? [])])];
  meta.achievements = { ...(other.achievements ?? {}), ...meta.achievements };
  meta.combos = { ...(other.combos ?? {}), ...meta.combos };
  meta.fusions = { ...(other.fusions ?? {}), ...meta.fusions };
  for (const [id, n] of Object.entries(other.codex ?? {})) {
    meta.codex[id as RelicId] = Math.max(meta.codex[id as RelicId] ?? 0, n ?? 0);
  }
  for (const [k, n] of Object.entries(other.bestiary ?? {})) {
    meta.bestiary[k as EnemyKind] = Math.max(meta.bestiary[k as EnemyKind] ?? 0, n ?? 0);
  }
  for (const [k, n] of Object.entries(other.bestiaryTier ?? {})) {
    meta.bestiaryTier[k as EnemyKind] = Math.max(meta.bestiaryTier[k as EnemyKind] ?? 0, n ?? 0);
  }
  for (const [h, run] of Object.entries(other.best ?? {})) {
    meta.best[h as HeroId] = betterRun(meta.best[h as HeroId], run);
  }
  meta.patron ||= other.patron === true;
  meta.vault ||= other.vault === true;
  // Seven Nights: the device that got further wins.
  const ow = cleanWelcome(other.welcome);
  if (ow.claimed > meta.welcome.claimed || (ow.claimed === meta.welcome.claimed && ow.last > meta.welcome.last)) meta.welcome = ow;
  // The Twelve Gifts: the later season, then the device that opened more; the best ever is kept either way.
  const om = cleanMidwinter(other.midwinter);
  const mm = meta.midwinter;
  const best = Math.max(om.best, mm.best);
  if (om.year > mm.year || (om.year === mm.year && (om.opened > mm.opened || (om.opened === mm.opened && om.last > mm.last)))) meta.midwinter = { ...om, best };
  else meta.midwinter = { ...mm, best };
  meta.deepest = Math.max(meta.deepest, Number(other.deepest) || 0);
  const oi = cleanInvite(other.invite);
  meta.invite = { from: meta.invite.from || oi.from, claimed: meta.invite.claimed || oi.claimed, friends: Math.max(meta.invite.friends, oi.friends) };
  for (const [k, v] of Object.entries(cleanPyre(other.pyre))) meta.pyre[k] = Math.max(meta.pyre[k] ?? 0, v);
  {
    const o = cleanRace(other.race);
    meta.race = { laurels: Math.max(meta.race.laurels, o.laurels), races: Math.max(meta.race.races, o.races), wins: Math.max(meta.race.wins, o.wins), trail: meta.race.trail || o.trail, finisher: meta.race.finisher || o.finisher, best: Math.max(meta.race.best, o.best) };
  }
  const or = cleanRaid(other.raid);
  meta.raid = cleanRaid({ joined: [...meta.raid.joined, ...or.joined], won: [...meta.raid.won, ...or.won], lost: [...meta.raid.lost, ...or.lost] });
  meta.shame = { ...(other.shame ?? {}), ...meta.shame };
  meta.gifts = [...new Set([...meta.gifts, ...ids(other.gifts)])];
  meta.goods = mergeGoods(meta.goods, cleanGoods(other.goods));
  meta.pets = [...new Set([...meta.pets, ...ids(other.pets)])].filter((p) => Boolean(COMPANION_BY_ID[p]));
  // How the Hall is decorated is a choice: keep this device's, unless it hasn't made one.
  if (!meta.hallHidden.length) meta.hallHidden = ids(other.hallHidden);
  const shr = cleanShrine(other.nightShrine);
  meta.nightShrine = { vigor: Math.max(meta.nightShrine.vigor, shr.vigor), reroll: Math.max(meta.nightShrine.reroll, shr.reroll), banish: Math.max(meta.nightShrine.banish, shr.banish), arsenal: meta.nightShrine.arsenal || shr.arsenal, start: meta.nightShrine.start || shr.start, ...Object.fromEntries((['blade', 'banner', 'bond', 'charm', 'oath'] as const).map((k) => [k, Math.max(meta.nightShrine[k] ?? 0, shr[k] ?? 0)])), ...(meta.nightShrine.hero ?? shr.hero) !== undefined ? { hero: meta.nightShrine.hero ?? shr.hero } : {}, ...(meta.nightShrine.companion ?? shr.companion) !== undefined ? { companion: meta.nightShrine.companion ?? shr.companion } : {} };
  meta.dailyTotal = Math.max(meta.dailyTotal ?? 0, Math.floor(Number(other.dailyTotal) || 0));
  meta.trialsDone = Math.max(meta.trialsDone ?? 0, Math.floor(Number(other.trialsDone) || 0));
  {
    // Heat: the most opened and each level's best, from either device; the level chosen stays this device's.
    const oh = cleanHeat(other.heat);
    for (const [k, p] of Object.entries(cleanPlaces(other.tops, 100000))) meta.tops[k] = Math.min(meta.tops[k] ?? Infinity, p);
    for (const [k, p] of Object.entries(cleanPlaces(other.heatWeekly, 3))) meta.heatWeekly[k] = Math.min(meta.heatWeekly[k] ?? 9, p);
    if (typeof other.heatWeeklyChecked === 'string' && other.heatWeeklyChecked > meta.heatWeeklyChecked) meta.heatWeeklyChecked = other.heatWeeklyChecked;
    meta.heat = cleanHeat({ on: meta.heat.on, open: Math.max(meta.heat.open, oh.open), best: meta.heat.best.map((b, i) => Math.max(b, oh.best[i] ?? 0)) });
  }
  meta.rival ||= typeof other.rival === 'string' ? other.rival.slice(0, 24) : '';
  meta.playedMonths = [...new Set([...(meta.playedMonths ?? []), ...ids(other.playedMonths)])].sort().slice(-24);
  // Grave Shift is one plot: whichever device changed it last wins.
  if (other.grave && typeof other.grave === 'object' && (Number(other.grave.at) || 0) > (meta.grave?.at ?? -1)) meta.grave = cleanGraveState(other.grave, Date.now());
  meta.duels = [...new Set([...meta.duels, ...(Array.isArray(other.duels) ? other.duels.map(String) : [])])];
  if (String(other.challengeSeen ?? '') > meta.challengeSeen) meta.challengeSeen = String(other.challengeSeen);
  meta.seasons = [...new Set([...meta.seasons, ...(Array.isArray(other.seasons) ? other.seasons.map(String) : [])])];
  // The isle is one layout: whichever device changed it last wins.
  if (other.isle && (Number(other.isle.at) || 0) > meta.isle.at) meta.isle = cleanIsle(other.isle);
  meta.title ||= other.title ?? '';
  // (the device that already has a name style keeps it; a new device takes the account's)
  const ns = other.nameStyle as { ink?: unknown; fx?: unknown } | undefined;
  if (!meta.nameStyle?.ink && !meta.nameStyle?.fx && ns) meta.nameStyle = { ink: typeof ns.ink === 'string' ? ns.ink : '', fx: typeof ns.fx === 'string' ? ns.fx : '' };
  meta.look ||= other.look ?? '';
  meta.looksSeen = [...new Set([...meta.looksSeen, ...(other.looksSeen ?? [])])];
  meta.headsSeen = [...new Set([...meta.headsSeen, ...(other.headsSeen ?? [])])];
  for (const [h, ids] of Object.entries(other.heroUnlocks ?? {})) {
    if (Array.isArray(ids)) meta.heroUnlocks[h as HeroId] = [...new Set([...(meta.heroUnlocks[h as HeroId] ?? []), ...ids.map(String)])];
  }
  for (const [h, o] of Object.entries(other.outfits ?? {})) {
    if (!o || typeof o !== 'object') continue;
    const mine = meta.outfits[h as HeroId];
    if (!mine) meta.outfits[h as HeroId] = { look: String(o.look ?? ''), head: String(o.head ?? ''), aura: String(o.aura ?? '') };
    else if (!mine.aura && o.aura) mine.aura = String(o.aura);
  }
  meta.rankSeen = Math.max(meta.rankSeen, other.rankSeen ?? 0);
  meta.levelPaid = Math.max(meta.levelPaid ?? 0, Number(other.levelPaid) || 0);
  for (const [h, st] of Object.entries(other.heroStats ?? {})) mergeHeroStats(h as HeroId, st);
  meta.heroBackfill = Math.max(meta.heroBackfill, other.heroBackfill ?? 0);
  meta.epitaphs = [...new Set([...meta.epitaphs, ...(other.epitaphs ?? [])])];
  for (const [d, place] of Object.entries(other.podiums ?? {})) {
    const p = Number(place);
    if (p >= 1 && p <= 3) meta.podiums[d] = Math.min(meta.podiums[d] ?? 9, p);
  }
  meta.podiumChecked = Math.max(meta.podiumChecked, other.podiumChecked ?? 0);
  meta.bought = [...new Set([...meta.bought, ...(Array.isArray(other.bought) ? other.bought.map(String) : [])])];
  const os = other.story;
  if (os && typeof os === 'object') {
    const nums = (v: unknown) => (Array.isArray(v) ? v.map(Number).filter((n) => n > 0 && n < 100) : []);
    const union = (a: number[], b: unknown) => [...new Set([...a, ...nums(b)])].sort((x, y) => x - y);
    // Quest progress from the earlier chapter version doesn't carry over.
    if (os.v === STORY_V) {
      meta.story.done = union(meta.story.done, os.done);
      meta.story.active = union(meta.story.active, os.active);
      meta.story.cleared = union(meta.story.cleared, os.cleared);
      meta.story.journal = [...new Set([...meta.story.journal, ...(Array.isArray(os.journal) ? os.journal.map(String) : [])])];
    }
    for (const [k, v] of Object.entries(os.choices ?? {})) if (!meta.story.choices[k] && typeof v === 'string') meta.story.choices[k] = v;
    meta.story.bond = Math.max(meta.story.bond, Number(os.bond) || 0);
  }
  meta.pet ||= typeof other.pet === 'string' ? other.pet : '';
  if (typeof other.summonsSeen === 'string' && other.summonsSeen > meta.summonsSeen) meta.summonsSeen = other.summonsSeen;
  meta.summonsTotal = Math.max(meta.summonsTotal ?? 0, Math.floor(Number(other.summonsTotal) || 0));
  for (const [w, place] of Object.entries(other.weekly ?? {})) {
    const p = Number(place);
    if (p >= 1 && p <= 3) meta.weekly[w] = Math.min(meta.weekly[w] ?? 9, p);
  }
  if (typeof other.weeklyChecked === 'string' && other.weeklyChecked > meta.weeklyChecked) meta.weeklyChecked = other.weeklyChecked;
  const ob = other.bounties;
  if (ob && typeof ob === 'object' && Array.isArray(ob.ids) && ob.ids.length === 3) {
    const day = Number(ob.day) || 0;
    if (day > meta.bounties.day) {
      meta.bounties = { day, ids: ob.ids.map(String), progress: [0, 1, 2].map((i) => Number(ob.progress?.[i]) || 0), done: [0, 1, 2].map((i) => Boolean(ob.done?.[i])) };
    } else if (day === meta.bounties.day && ob.ids.join() === meta.bounties.ids.join()) {
      meta.bounties.progress = [0, 1, 2].map((i) => Math.max(meta.bounties.progress[i] ?? 0, Number(ob.progress?.[i]) || 0));
      meta.bounties.done = [0, 1, 2].map((i) => Boolean(meta.bounties.done[i] || ob.done?.[i]));
    }
  }
  const st = other.streak;
  if (st && typeof st === 'object') {
    meta.streak.best = Math.max(meta.streak.best, Number(st.best) || 0);
    const last = Number(st.last) || 0;
    if (last > meta.streak.last || (last === meta.streak.last && (Number(st.count) || 0) > meta.streak.count)) {
      meta.streak.last = last;
      meta.streak.count = Number(st.count) || 0;
    }
  }
  const changed = JSON.stringify(meta) !== before;
  if (changed) saveMeta();
  return changed;
}

// ---------- unlocks ----------

export function heroUnlocked(id: HeroId): boolean {
  // The Bell-Ringer is earned in the story, never bought.
  if (HERO_BY_ID[id]?.story) return storyDone(STORY_ALL);
  return meta.heroes.includes(id);
}

/** Take Souls from the purse. (Whoever calls it has checked they're there.) */
function pay(n: number) {
  meta.souls -= n;
  meta.spent += n;
}

export function buyHero(id: HeroId): boolean {
  const hero = HEROES.find((h) => h.id === id)!;
  if (heroUnlocked(id) || meta.souls < hero.cost) return false;
  pay(hero.cost);
  meta.heroes.push(id);
  saveMeta();
  return true;
}

// ---------- the Soul Pyre ----------

/** The Souls everyone is asked to give between them each month. */
export const PYRE_GOAL = 500_000;
/** Give at least this in a month to share in what the pyre brings when it's full. */
export const PYRE_SHARE = 1000;
/** This month's pyre (UTC), as the server names it. */
export const pyreEvent = (now = Date.now()) => new Date(now).toISOString().slice(0, 7);
/** Every Soul you've ever given it. */
export const pyreGiven = () => Object.values(meta.pyre).reduce((a, b) => a + b, 0);

/** The server's word on what you've given this month (it never goes down). */
export function notePyre(event: string, mine: number) {
  if (mine > (meta.pyre[event] ?? 0)) {
    meta.pyre[event] = mine;
    saveMeta();
  }
}

/** The month's goal is met and you fed the pyre: the Pyre Hound is yours. True the first time. */
export function claimPyreHound(total: number, mine: number): boolean {
  if (total < PYRE_GOAL || mine < PYRE_SHARE || meta.pets.includes('pyrehound')) return false;
  meta.pets.push('pyrehound');
  if (!meta.pet) meta.pet = 'pyrehound';
  saveMeta();
  return true;
}

// ---------- gifts between players ----------

export interface Giftable { item: string; kind: 'look' | 'head' | 'aura' | 'pet'; id: string; name: string; cost: number }

/** Everything that can be sent to another player: what the Ossuary sells all year for Souls. */
export function giftables(): Giftable[] {
  const sold = (u: Parameters<typeof shopPrice>[0]) => shopPrice(u) > 0 && !isMarket(u) && !seasonOf(u);
  return [
    ...SHOP_COMPANIONS.map((c) => ({ item: `p:pet:${c.id}`, kind: 'pet' as const, id: c.id, name: c.name, cost: c.cost! })),
    ...AURAS.filter((a) => 'cost' in a.unlock && !isMarket(a.unlock) && !a.unlock.season).map((a) => ({ item: `p:aura:${a.id}`, kind: 'aura' as const, id: a.id, name: a.name, cost: 'cost' in a.unlock ? a.unlock.cost : 0 })),
    ...LOOKS.filter((l) => sold(l.unlock)).map((l) => ({ item: `p:look:${l.id}`, kind: 'look' as const, id: l.id, name: l.name, cost: shopPrice(l.unlock) })),
    ...HEADS.filter((h) => sold(h.unlock)).map((h) => ({ item: `p:head:${h.id}`, kind: 'head' as const, id: h.id, name: h.name, cost: shopPrice(h.unlock) })),
  ].filter((g) => /^p:(look|head|aura|pet):[a-z0-9]{1,24}$/.test(g.item));
}

/**
 * A gift from another player arrived: it's yours as if bought. One you already own comes as half
 * its price in Souls instead. Null if this game doesn't know the item.
 */
export function acceptPlayerGift(item: string): { gift: Giftable; refund: number } | null {
  const gift = giftables().find((g) => g.item === item);
  if (!gift) return null;
  const have = gift.kind === 'pet' ? meta.pets.includes(gift.id) : meta.bought.includes(gift.id);
  let refund = 0;
  if (have) {
    refund = Math.floor(gift.cost / 2);
    meta.souls += refund;
  } else if (gift.kind === 'pet') {
    meta.pets.push(gift.id);
    if (!meta.pet) meta.pet = gift.id;
  } else {
    meta.bought.push(gift.id);
    // (it's announced by its own card, so not again after the next run)
    if (!meta.looksSeen.includes(gift.id)) meta.looksSeen.push(gift.id);
    if (!meta.headsSeen.includes(gift.id)) meta.headsSeen.push(gift.id);
    if (gift.kind === 'aura' && !meta.looksSeen.includes(`aura:${gift.id}`)) meta.looksSeen.push(`aura:${gift.id}`);
  }
  saveMeta();
  return { gift, refund };
}

/** What the next reroll of a relic offer costs in Endless: 100 Souls, doubling with each one this run. */
export const rerollCost = (used: number) => 100 * 2 ** Math.min(used, 20);

// ---------- Crypt Race prizes ----------

/** Whether a trail or finisher is yours: enough Laurels, or the Daily podium finish it asks for. */
export const racePrizeOwned = (p: RacePrize) =>
  meta.vault || (p.podium ? podiumCount(p.podium) > 0 : p.wins ? podiumCount(1) >= p.wins : meta.race.laurels >= p.at);

/**
 * A race is over: Souls and Laurels for it, and whatever those Laurels unlocked. The first trail
 * and the first finisher you win are put on at once.
 */
export function finishRace(live: boolean, won: boolean, souls: number, floor = 0): { laurels: number; unlocked: RacePrize[]; next: RacePrize | null; unlocks: UnlockNote[]; level: { before: number; after: number } } {
  const earnedBefore = meta.earned;
  const laurels = live ? (won ? LAURELS.liveWin : LAURELS.liveFinish) : won ? LAURELS.ghostWin : 0;
  const before = meta.race.laurels;
  meta.race.laurels += laurels;
  meta.race.races++;
  if (won) meta.race.wins++;
  meta.race.best = Math.max(meta.race.best, Math.min(500, Math.floor(floor) || 0));
  meta.souls += souls;
  meta.earned += souls;
  const unlocked = RACE_PRIZES.filter((p) => p.at > before && p.at <= meta.race.laurels);
  for (const p of unlocked) {
    if (p.kind === 'trail' && !meta.race.trail) meta.race.trail = p.id;
    if (p.kind === 'finisher' && !meta.race.finisher) meta.race.finisher = p.id;
  }
  const unlocks = levelUnlocks();
  return { laurels, unlocked, next: RACE_PRIZES.find((p) => p.at > meta.race.laurels) ?? null, unlocks, level: { before: earnedBefore, after: meta.earned } };
}

/** Wear a trail or finisher you've won ('' for none). */
export function wearRacePrize(kind: 'trail' | 'finisher', id: string) {
  const p = ALL_PRIZES.find((x) => x.kind === kind && x.id === id);
  if (id && (!p || !racePrizeOwned(p))) return;
  meta.race[kind] = id;
  saveMeta();
}

/** Souls won outside a run's own tally (a race). They count toward your rank like any others. */
export function grantSouls(n: number) {
  if (n <= 0) return;
  meta.souls += n;
  meta.earned += n;
  saveMeta();
}

/** Pay Souls for something that isn't kept (a reroll). False if you can't afford it. */
export function spendSouls(n: number): boolean {
  if (n <= 0 || meta.souls < n) return false;
  pay(n);
  saveMeta();
  return true;
}

/** Buy a companion in the Ossuary. The first one you own walks with you at once. */
export function buyPet(id: string): boolean {
  const def = COMPANION_BY_ID[id];
  if (!def?.cost || meta.pets.includes(id) || meta.souls < def.cost) return false;
  pay(def.cost);
  meta.pets.push(id);
  if (!meta.pet) meta.pet = id;
  saveMeta();
  return true;
}

/**
 * What the Souls can buy next, for a nudge on the results screen: a hero first (the bigger
 * change), else an Endless relic. Something affordable now if there is anything, else the
 * cheapest thing left. Null once the Ossuary's heroes and relics are all yours.
 */
export function nextUnlock(): { kind: 'hero' | 'relic'; id: string; cost: number; ready: boolean } | null {
  const heroes = HEROES.filter((h) => !h.story && h.cost > 0 && !heroUnlocked(h.id)).map((h) => ({ kind: 'hero' as const, id: h.id as string, cost: h.cost }));
  const relics = (Object.entries(RELIC_COSTS) as [RelicId, number][]).filter(([id]) => !meta.relics.includes(id)).map(([id, cost]) => ({ kind: 'relic' as const, id: id as string, cost }));
  const byCost = (a: { cost: number }, b: { cost: number }) => a.cost - b.cost;
  const ready = [...heroes.sort(byCost), ...relics.sort(byCost)].find((u) => u.cost <= meta.souls);
  if (ready) return { ...ready, ready: true };
  const next = [...heroes, ...relics].sort(byCost)[0];
  return next ? { ...next, ready: false } : null;
}

export function buyRelic(id: RelicId): boolean {
  const cost = RELIC_COSTS[id] ?? 0;
  if (meta.relics.includes(id) || meta.souls < cost) return false;
  pay(cost);
  meta.relics.push(id);
  saveMeta();
  return true;
}

export const FORGE_DAILY = 2;
/** Early-game tuning (gentler first floors) starts with Daily #4. */
export const MERCY_DAILY = 4;
/** Depth zones and secret vaults reach the daily crypt with Daily #6. */
export const DEPTHS_DAILY = 6;
/** Abyss boons join the daily from this crypt on, so everyone in a daily plays the same rules. */
export const BOONS_DAILY = 12;
/** Death comes for deep runs from this Daily (the day after it was announced), and in every new Endless run. */
export const REAPER_DAILY = 14;
/** The deep boons and boon-filled vaults reach the Daily from this one (the day after they were added). */
export const DEEP_DAILY = 15;
/** The Ranger's volley (arrows over thralls, a bow that can be lowered) joins the Daily from #17. */
export const VOLLEY_DAILY = 17;
/** The fairer rules (Faun's suggestions: stairs, Death's square, Rogue, Mage, Knight) join the Daily and Horde from #18. */
export const FAIR_DAILY = 18;
/** One boon (not two) from a deep blood shrine or vault: the Daily and Horde from #19. */
export const LEAN_DAILY = 19;
/** The Mage's Magic Missile joins the Daily and the Horde from this crypt. */
export const MISSILE_DAILY = 23;
/** The Hunt (Death from floor 60, far tougher foes past 30) is the Daily's rule from this crypt. */
export const HUNT_DAILY = 46;
/** The retuned rules (four relics, the Abyss by floor, the 299 HP cap, the Sanguine Blade) join the Daily and Horde from this crypt. */
export const RETUNE_DAILY = 58;

/** The daily crypt is identical for everyone; Endless uses your hero and unlocks. */
/** The late rules (relic stacking, harder-hitting deep Hunt foes, Phasing elites, Miasma and the rest) join the Daily from this crypt. */
export const LATE_DAILY = 61;
/**
 * Melting relics at the Soul Forge is built but held for a coming update. To ship it, set
 * MELT_LIVE (Endless and the story get it at once) and MELT_DAILY to the first Daily it joins.
 */
export const MELT_LIVE = true;
export const MELT_DAILY = 61;
/** Relic copies under a forged relic count once (GRANT_LOG_VERSION): Endless and the story now, the Daily from this crypt. */
export const GRANT_DAILY = 64;
/** The Wraith Shroud joins the Daily's pool from this Daily (#65, December 17 2026). */
export const SHROUD_DAILY = 65;
/**
 * Relic paths (two paths a run, and the fifteen path relics) open with this Daily (#68, December 20
 * 2026), in the Daily and Endless alike, at midnight Central, without a new deploy.
 */
export const PATHS_DAILY = 68;
/** Bone Dice stops turning up once hits are sure to triple (DICECAP_LOG_VERSION): Endless now, the Daily from this crypt (#69, December 21 2026). */
export const DICECAP_DAILY = 69;
/** Waiting on the stairs once they open takes them (DROP_LOG_VERSION): Endless now, the Daily from this crypt (#70, December 22 2026). */
export const DROP_DAILY = 70;
/** The Hellfire Pact burns a share of each foe's max health (SCORCH_LOG_VERSION): Endless now, the Daily from this crypt (#71, December 23 2026). */
export const SCORCH_DAILY = 71;

/**
 * The Codex's wider offers and the Leyden Jar, Stormglass and Rime Cloak (FILL_LOG_VERSION) join the
 * Daily and Endless alike at this Daily's midnight (#82, January 3 2027), without a new deploy.
 */
export const FILL_DAILY = 82;
export function fillLive(now = Date.now()): boolean {
  return dailyNumber(now) >= FILL_DAILY;
}

/** Whether relic paths are open yet (from Daily PATHS_DAILY's midnight). */
export function pathsLive(now = Date.now()): boolean {
  return dailyNumber(now) >= PATHS_DAILY;
}

/** The relics the Grimoire counts: the path relics only once paths are open. */
export function codexRelics(): RelicDef[] {
  return RELICS.filter((r) => (!r.paths || pathsLive()) && (!r.fill || fillLive()));
}

export function runConfig(mode: Mode, dailyNo: number): RunConfig {
  // Daily #1 ran with the launch relic set; new relics join from Daily #2.
  // The Soul Forge opens with Daily #2, so everyone in a daily crypt plays the same rules.
  if (mode === 'daily') {
    const config: RunConfig = { hero: dailyHero(dailyNo), pool: fullPool(dailyNo <= 1), forge: dailyNo >= FORGE_DAILY, mercy: dailyNo >= MERCY_DAILY };
    if (dailyNo >= DEPTHS_DAILY) config.depths = true;
    if (dailyNo >= BOONS_DAILY) config.boons = true;
    if (dailyNo >= REAPER_DAILY) config.reaper = true;
    if (dailyNo >= DEEP_DAILY) config.deep = true;
    // Death waiting in plain sight joins the Daily with the deep rules.
    if (dailyNo >= DEEP_DAILY) config.lurk = true;
    if (dailyNo >= VOLLEY_DAILY) config.volley = true;
    if (dailyNo >= FAIR_DAILY) config.fair = true;
    if (dailyNo >= LEAN_DAILY) config.lean = true;
    if (dailyNo >= MISSILE_DAILY) config.missile = true;
    if (dailyNo >= HUNT_DAILY) config.hunt = true;
    if (dailyNo >= RETUNE_DAILY) config.retune = true;
    if (dailyNo >= LATE_DAILY) {
      config.stack = true;
      config.late = true;
    }
    if (MELT_LIVE && dailyNo >= MELT_DAILY && config.late) config.melt = true;
    if (dailyNo >= GRANT_DAILY && config.melt) config.grant = true;
    if (dailyNo >= SHROUD_DAILY && config.grant) config.shroud = true;
    if (dailyNo >= PATHS_DAILY && config.shroud) config.paths = true;
    if (dailyNo >= DICECAP_DAILY && config.paths) config.dicecap = true;
    if (dailyNo >= DROP_DAILY && config.dicecap) config.drop = true;
    if (dailyNo >= SCORCH_DAILY && config.drop) config.scorch = true;
    if (dailyNo >= FILL_DAILY && config.scorch && config.paths) config.fill = true;
    // The day's omen, once it's known (startRun fetches it first; see omens.ts).
    const omen = omenFor(dailyNo);
    if (omen && config.scorch) config.omen = omen;
    return config;
  }
  const hero = heroUnlocked(meta.hero) ? meta.hero : 'knight';
  const heat = mode === 'endless' ? Math.min(meta.heat.on, meta.heat.open) : 0;
  const config: RunConfig = { hero, pool: basePool(meta.relics.filter((id) => UNLOCKABLE_RELICS.includes(id))), forge: true, mercy: true, depths: true, boons: true, reaper: true, deep: true, lurk: true, volley: true, fair: true, lean: true, missile: true };
  // The isle's buildings help in Endless (never the Daily).
  const { vigor } = islePerks(meta.isle);
  if (vigor) config.vigor = vigor;
  if (heat) config.heat = heat;
  if (mode === 'endless') config.linger = true;
  // Relics stack past their old limits, and deep foes grow tougher (Endless only).
  if (mode === 'endless') config.stack = true;
  config.retune = true;
  // The late rules: Endless and the story from today (the Daily from LATE_DAILY).
  config.late = true;
  if (MELT_LIVE) config.melt = true;
  if (config.melt) config.grant = true;
  if (config.grant) config.shroud = true;
  // Relic paths: Endless (and races) from Daily PATHS_DAILY's midnight, never the Horde.
  if (mode === 'endless' && config.shroud && pathsLive()) config.paths = true;
  if (config.paths) config.dicecap = true;
  if (config.dicecap) config.drop = true;
  if (config.drop) config.scorch = true;
  if (config.scorch && config.paths && fillLive()) config.fill = true;
  return config;
}

// ---------- Heat ----------

/** Open Heat 1 for a player whose Endless best already reached it (before Heat existed, or on another device). */
export function noteHeatFloor(floor: number): boolean {
  if (floor < HEAT_UNLOCK_FLOOR || meta.heat.open >= 1) return false;
  meta.heat.open = 1;
  saveMeta();
  return true;
}

/** The Heat level to play at next Endless run (0 for none), as far as it's open. */
export function setHeat(level: number) {
  meta.heat.on = Math.max(0, Math.min(meta.heat.open, Math.floor(level)));
  saveMeta();
}

/** After an Endless run: each Heat's best floor, and the next Heat opened. */
function heatUnlocks(game: Game): UnlockNote[] {
  if (game.mode !== 'endless') return [];
  const h = game.config.heat ?? 0;
  meta.heat.best[h] = Math.max(meta.heat.best[h] ?? 0, game.floor);
  const opens = h === 0 ? (game.floor >= HEAT_UNLOCK_FLOOR ? 1 : 0) : game.floor >= HEAT_NEXT_FLOOR ? Math.min(HEAT_MAX, h + 1) : 0;
  if (opens <= meta.heat.open) return [];
  meta.heat.open = opens;
  const def = HEATS[opens - 1];
  return [{ icon: '🔥', title: `Heat ${opens} is open: ${def.name}`, detail: `${def.desc} Pick it when you choose your hero. Each Heat pays ${Math.round(HEAT_SOULS * 100)}% more Souls.` }];
}

// ---------- achievements ----------

/** Unlock an achievement if new. Returns it so the caller can celebrate. */
function grant(id: string): AchievementDef | null {
  if (meta.achievements[id]) return null;
  const a = ACHIEVEMENT_BY_ID[id];
  if (!a) return null;
  meta.achievements[id] = Date.now();
  meta.souls += a.souls;
  meta.earned += a.souls;
  return a;
}

/**
 * Count something toward this week's trial. On completing it, the trial's Souls are paid
 * here only when `pay` is set (a run adds them to its own Souls line instead), and the
 * trials-completed achievements are granted.
 */
export function noteTrial(e: TrialEvent, pay = false): { completed: boolean; feats: AchievementDef[] } {
  const { state, completed } = advanceTrial(meta.trial, e);
  meta.trial = state;
  const feats: AchievementDef[] = [];
  if (completed) {
    meta.trialsDone = (meta.trialsDone ?? 0) + 1;
    if (pay) {
      meta.souls += TRIAL_SOULS;
      meta.earned += TRIAL_SOULS;
    }
    for (const [n, id] of TRIAL_FEATS) {
      const won = meta.trialsDone >= n ? grant(id) : null;
      if (won) feats.push(won);
    }
  }
  saveMeta();
  return { completed, feats };
}

/** Remember that you played this month (Central Time), for the community goal. */
export function noteMonth() {
  const month = centralDate().slice(0, 7);
  meta.playedMonths ??= [];
  if (!meta.playedMonths.includes(month)) meta.playedMonths = [...meta.playedMonths, month].slice(-24);
}

/** Pick a rival by name ('' to drop them). */
export function setRival(name: string) {
  meta.rival = name.slice(0, 24);
  saveMeta();
}

/** Grant any of these achievements not yet held, and save. Returns the new ones. */
export function grantFeats(ids: string[]): AchievementDef[] {
  const won = ids.map(grant).filter((a): a is AchievementDef => Boolean(a));
  if (won.length) saveMeta();
  return won;
}

export interface Unlocks {
  achievements: AchievementDef[];
  combos: ComboDef[];
}

/** Track relics taken this run: codex entries, and combos completed. */
export function noteRelic(game: Game, id: RelicId): Unlocks {
  meta.codex[id] = (meta.codex[id] ?? 0) + 1;
  const out: Unlocks = { achievements: [], combos: [] };
  for (const combo of COMBOS) {
    if (!combo.relics.includes(id)) continue;
    // Newly completed this run: every piece held, and this relic was the last one in.
    const complete = combo.relics.every((r) => game.r(r) > 0);
    const firstCopy = game.r(id) === 1;
    if (complete && firstCopy) {
      out.combos.push(combo);
      if (!meta.combos[combo.id]) {
        meta.combos[combo.id] = Date.now();
        meta.souls += 15;
        meta.earned += 15;
      }
    }
  }
  const counted = codexRelics();
  const discovered = counted.filter((r) => meta.codex[r.id]).length;
  const ids = [
    out.combos.length ? 'combo' : '',
    Object.keys(meta.combos).length >= COMBOS.length ? 'combos-all' : '',
    discovered >= 15 ? 'collector' : '',
    discovered >= counted.length ? 'completionist' : '',
  ];
  for (const a of ids) {
    const got = a && grant(a);
    if (got) out.achievements.push(got);
  }
  saveMeta();
  return out;
}

/** Check mid-run achievements after each turn. */
const DEPTH_FEATS = new Set(['floor5', 'floor10', 'floor15', 'floor20', 'floor30', 'floor50', 'swift', 'rogue8', 'knight10', 'necro10', 'mage10', 'bell10', 'courier', 'ascetic', 'unscathed', 'barbarian-rage', 'hoarder']);

export function checkRun(game: Game): AchievementDef[] {
  const s = game.stats;
  const conditions: [string, boolean][] = [
    ['first-blood', game.kills >= 1],
    ['floor5', game.floor >= 5],
    ['floor10', game.floor >= 10],
    ['floor15', game.floor >= 15],
    ['warden', (s.bosses.boss ?? 0) > 0],
    ['abbot', (s.bosses.abbot ?? 0) > 0],
    ['lich', (s.bosses.lich ?? 0) > 0],
    ['close-call', s.bossAtOneHp],
    ['untouchable', s.cleanFloors > 0],
    ['chain', s.maxKillsInTurn >= 3],
    ['overkill', s.maxHit >= 15],
    ['hoarder', game.relicLog.length >= 10],
    ['trapper', s.spikeKills >= 3],
    ['army', s.maxAllies >= 3],
    ['rogue8', game.hero === 'rogue' && game.floor >= 8],
    ['elite-hunter', meta.elitesSlain + s.elites >= 10],
    ['floor20', game.floor >= 20],
    ['floor30', game.floor >= 30],
    ['floor50', game.floor >= 50],
    ['deathsdoor', Boolean(game.config.reaper) && game.floor >= REAPER_FLOOR],
    ['outran', Boolean(game.config.reaper) && game.floor >= REAPER_FLOOR + 25],
    ['cheated', Boolean(game.config.reaper) && game.floor >= REAPER_FLOOR + 50],
    ['thinblood', game.mode === 'endless' && (game.config.heat ?? 0) >= HEAT_MAX && game.floor >= 100],
    ['butcher', game.kills >= 100],
    ['massacre', s.maxKillsInTurn >= 5],
    ['annihilate', s.maxHit >= 50],
    ['swift', s.turnsTo5 > 0 && s.turnsTo5 <= 60],
    ['cheat-death', s.revived],
    ['midas', game.r('crown') >= 3],
    ['elite50', meta.elitesSlain + s.elites >= 50],
    ['knight10', game.hero === 'knight' && game.floor >= 10],
    ['necro10', game.hero === 'necro' && game.floor >= 10],
    ['paladin-lich', game.hero === 'paladin' && (s.bosses.lich ?? 0) > 0],
    ['ranger-arrows', s.arrowKills >= 25],
    ['mage10', game.hero === 'mage' && game.floor >= 10],
    ['bell10', game.hero === 'bellringer' && game.floor >= 10],
    ['unscathed', s.cleanFloors >= 5],
    ['courier', s.turnsTo15 > 0 && s.turnsTo15 <= 200],
    ['ascetic', game.floor >= 10 && game.relicLog.length <= 1],
    ['giantkiller', s.maxHit >= 100],
    ['cataclysm', s.maxHit >= 1000],
    ['worldender', s.maxHit >= 2000],
    ['barbarian-rage', game.hero === 'barbarian' && game.floor >= 10],
    ['full-party', HEROES.every((h) => meta.heroes.includes(h.id))],
    ['forbidden', UNLOCKABLE_RELICS.every((id) => meta.relics.includes(id))],
    ['soulbound', meta.earned >= 2000],
    ['forge', s.fusions > 0],
    ['forge2', s.fusions >= 2],
    ['forge-all', FUSIONS.filter((f) => f.tier !== 2).every((f) => meta.fusions[f.id])],
    ['ascend', FUSIONS.some((f) => f.tier === 2 && game.own(f.id) > 0)],
    ['ascend-all', FUSIONS.filter((f) => f.tier === 2).every((f) => meta.fusions[f.id])],
  ];
  const out: AchievementDef[] = [];
  for (const [id, ok] of conditions) {
    // Story chapters start deeper with gift relics, so depth and speed feats aren't earned there.
    if (game.mode === 'story' && DEPTH_FEATS.has(id)) continue;
    const got = ok && grant(id);
    if (got) out.push(got);
  }
  if (out.length) saveMeta();
  return out;
}

export interface RunReward {
  souls: number;
  lines: [string, number][];
  achievements: AchievementDef[];
  unlocks: UnlockNote[];
  /** Lifetime Souls before and after the run, for the level bar. */
  level?: { before: number; after: number };
}

/** Keep the best of two records for a hero (from another device, or rebuilt from past runs). */
export function mergeHeroStats(hero: HeroId, st: Partial<HeroStats> | undefined) {
  if (!st || !HEROES.some((h) => h.id === hero)) return;
  const cur = meta.heroStats[hero] ?? { floor: 0, souls: 0, runs: 0 };
  meta.heroStats[hero] = {
    floor: Math.max(cur.floor, Number(st.floor) || 0),
    souls: Math.max(cur.souls, Number(st.souls) || 0),
    runs: Math.max(cur.runs, Number(st.runs) || 0),
  };
}

/** The Souls a finished run pays, line by line (achievements aside). */
export function runSouls(game: Game): [string, number][] {
  const bosses = Object.values(game.stats.bosses).reduce((a, b) => a + (b ?? 0), 0);
  const lines: [string, number][] = [
    [`Floor ${game.floor}`, game.floor * 4],
    [`${game.kills} kills`, game.kills],
  ];
  if (game.stats.elites) lines.push([`${game.stats.elites} elites`, game.stats.elites * 3]);
  if (bosses) lines.push([`${bosses} boss${bosses > 1 ? 'es' : ''}`, bosses * 20]);
  if (game.mode === 'daily') lines.push(['Daily bonus', Math.round(lines.reduce((sum, [, n]) => sum + n, 0) * 0.5)]);
  const heat = game.config.heat ?? 0;
  if (heat) lines.push([`🔥 Heat ${heat}`, Math.round(lines.reduce((sum, [, n]) => sum + n, 0) * HEAT_SOULS * heat)]);
  return lines;
}

/** Keep the Hall's streak in step with the dailies played. Returns true if it changed. */
export function noteStreak(s: { best: number; count: number; last: number; total?: number }): boolean {
  const before = JSON.stringify(meta.streak) + meta.dailyTotal;
  meta.dailyTotal = Math.max(meta.dailyTotal ?? 0, s.total ?? 0);
  meta.streak = {
    best: Math.max(meta.streak.best, s.best),
    count: s.last >= meta.streak.last ? s.count : meta.streak.count,
    last: Math.max(meta.streak.last, s.last),
  };
  if (JSON.stringify(meta.streak) + meta.dailyTotal === before) return false;
  saveMeta();
  return true;
}

/** Pay out Souls at the end of a run. */
export function finishRunMeta(game: Game, streak: number): RunReward {
  const earnedBefore = meta.earned;
  const lines = runSouls(game);
  // Soul Tithe (an Abyss boon): paid on top, outside the Soul Well's share.
  const tithe = game.boons.tithe * TITHE_SOULS;
  const bonus = game.mode === 'daily' ? 0 : islePerks(meta.isle).souls;
  if (bonus) lines.push(['Soul Well', Math.round(lines.reduce((sum, [, n]) => sum + n, 0) * bonus)]);
  if (tithe) lines.push([`Soul Tithe ×${game.boons.tithe}`, tithe]);
  noteMonth();
  // One more run: the 2nd and 3rd run of the day pay a little extra.
  const today = dailyNumber();
  const n = meta.runsToday?.day === today ? meta.runsToday.n + 1 : 1;
  meta.runsToday = { day: today, n };
  const extra = n === 2 ? 15 : n === 3 ? 30 : 0;
  if (extra) lines.push([`${n === 2 ? '2nd' : '3rd'} run today`, extra]);
  // The Weekly Trial.
  const s = game.stats;
  const trial = noteTrial({ kind: 'run', kills: game.kills, bosses: Object.values(s.bosses).reduce((a, b) => a + (b ?? 0), 0), hero: game.hero, floor: game.floor, vaults: s.vaults, fusions: s.fusions, daily: game.mode === 'daily' });
  if (trial.completed) lines.push(['Weekly Trial complete', TRIAL_SOULS]);
  // Soul Surge weekend: everything above, twice.
  if (soulSurge(centralDate())) lines.push(['Soul Surge weekend ×2', lines.reduce((sum, [, n]) => sum + n, 0)]);
  const souls = lines.reduce((sum, [, n]) => sum + n, 0);
  const st = meta.heroStats[game.hero] ?? { floor: 0, souls: 0, runs: 0 };
  meta.heroStats[game.hero] = { floor: Math.max(st.floor, game.floor), souls: st.souls + souls, runs: st.runs + 1 };
  meta.souls += souls;
  meta.earned += souls;
  meta.elitesSlain += game.stats.elites;
  const achievements = [...checkRun(game), ...trial.feats];
  const total = meta.dailyTotal ?? 0;
  for (const id of [streak >= 3 ? 'streak3' : '', streak >= 7 ? 'streak7' : '', ...DAILY_TOTALS.filter(([n]) => total >= n).map(([, id]) => id)]) {
    const got = id && grant(id);
    if (got) achievements.push(got);
  }
  noteBestRun(game);
  noteHeroCostumes(game);
  // Playing while a season is open earns its free pieces (announced with the unlocks below).
  for (const season of openSeasons()) {
    const tag = `${season}-${centralDate().slice(0, 4)}`;
    if (!meta.seasons.includes(tag)) meta.seasons.push(tag);
  }
  const shame = noteShame(game);
  const unlocks = [...shame, ...heatUnlocks(game), ...progressUnlocks(game)];
  saveMeta();
  return { souls, lines, achievements, unlocks, level: { before: earnedBefore, after: meta.earned } };
}

// ---------- titles, looks and the Bestiary ----------

export function lookUnlocked(l: LookDef): boolean {
  if (meta.vault) return true;
  return 'cost' in l.unlock ? meta.bought.includes(l.id) : unlockMet(l.unlock);
}

export function headUnlocked(h: HeadDef): boolean {
  if (meta.vault) return true;
  if (h.unlock && 'cost' in h.unlock) return meta.bought.includes(h.id);
  return h.unlock ? unlockMet(h.unlock) : costumeUnlocked(h.id);
}

/** The season an Ossuary item is sold in, if it's a seasonal piece. */
export function itemSeason(id: string): SeasonId | undefined {
  const aura = AURA_BY_ID[id]?.unlock;
  return DECOR_BY_ID[id]?.season ?? seasonOf(LOOK_BY_ID[id]?.unlock) ?? seasonOf(HEAD_BY_ID[id]?.unlock) ?? (aura && 'season' in aura ? aura.season : undefined);
}

/** Seasons open today (Central Time). */
export function openSeasons(now = Date.now()): SeasonId[] {
  const today = centralDate(now);
  return (Object.keys(SEASONS) as SeasonId[]).filter((id) => seasonOpen(id, today));
}

/** Buy a cosmetic or Hall decoration from the Ossuary. Seasonal pieces only while their season is open. */
export function buyItem(id: string, cost: number): boolean {
  if (meta.bought.includes(id) || meta.souls < cost) return false;
  const season = itemSeason(id);
  if (season && !openSeasons().includes(season)) return false;
  // A Grave Market piece sells only on its day.
  if (marketPieces().some((p) => p.id === id) && marketPiece(dailyNumber()).id !== id) return false;
  pay(cost);
  meta.bought.push(id);
  // Bought on purpose, so there's no need to announce it after the next run.
  if (!meta.looksSeen.includes(id)) meta.looksSeen.push(id);
  if (!meta.headsSeen.includes(id)) meta.headsSeen.push(id);
  if (AURA_BY_ID[id] && !meta.looksSeen.includes(`aura:${id}`)) meta.looksSeen.push(`aura:${id}`);
  saveMeta();
  return true;
}

function unlockMet(u: Unlock): boolean {
  if ('feat' in u) return Boolean(meta.achievements[u.feat]);
  if ('rank' in u) return rankIndex(meta.earned) >= u.rank;
  if ('costume' in u) return costumeUnlocked(u.costume);
  if ('podium' in u) return podiumCount(u.podium) > 0;
  if ('streak' in u) return meta.streak.best >= u.streak;
  if ('weekly' in u) return Object.values(meta.weekly).includes(u.weekly);
  if ('tops' in u) return topsCount() >= u.tops;
  if ('heatWeek' in u) return Object.values(meta.heatWeekly).includes(u.heatWeek);
  if ('story' in u) return storyDone(u.story);
  if ('cost' in u) return false;
  if ('season' in u) return meta.seasons.some((x) => x.startsWith(`${u.season}-`));
  if ('shame' in u) return Object.keys(meta.shame).length >= u.shame;
  if ('welcome' in u) return meta.welcome.claimed >= u.welcome;
  if ('midwinter' in u) return meta.midwinter.best >= u.midwinter;
  if ('raid' in u) return raidWins() >= u.raid;
  if ('level' in u) return levelFor(meta.earned) >= u.level;
  if ('invite' in u) return inviteMet(u.invite);
  if ('gift' in u) return meta.gifts.includes(u.gift);
  return (meta.bestiaryTier[u.beast] ?? 0) > u.tier;
}

/** A hero's own costume piece: earned in a run, or reached through that hero's records. */
/** Hero costumes that once shared an id with another piece, by their old id (kept in saves). */
const COSTUME_WAS: Record<string, string> = { necrocrown: 'bonecrown' };

export function costumeUnlocked(id: string): boolean {
  const c = HERO_COSTUMES.find((x) => x.id === id);
  if (!c) return false;
  const got = meta.heroUnlocks[c.hero];
  if (got?.includes(id) || (COSTUME_WAS[id] && got?.includes(COSTUME_WAS[id]))) return true;
  const st = meta.heroStats[c.hero];
  const need = c.need;
  if ('floor' in need) return Math.max(st?.floor ?? 0, meta.best[c.hero]?.floor ?? 0) >= need.floor;
  if ('souls' in need) return (st?.souls ?? 0) >= need.souls;
  if ('runs' in need) return (st?.runs ?? 0) >= need.runs;
  return false;
}

/** Whether a piece can be worn by this hero: shared pieces by anyone, the rest by their own hero. */
export function fitsHero(hero: HeroId, part: keyof Outfit, id: string): boolean {
  const owner = part === 'head' ? HEAD_BY_ID[id]?.hero : HERO_CLOAKS.find((c) => c.id === id)?.hero;
  return !owner || owner === hero;
}

/** How far one run went toward a costume goal. */
function runGoal(game: Game, goal: RunGoal): number {
  const s = game.stats;
  switch (goal) {
    case 'bosses': return Object.values(s.bosses).reduce((a, b) => a + (b ?? 0), 0);
    case 'undead': return UNDEAD.reduce((a, k) => a + (s.kinds[k] ?? 0), 0);
    case 'allies': return s.maxAllies;
    default: return s[goal];
  }
}

/** Record costumes the hero just earned with a feat in this run. */
function noteHeroCostumes(game: Game) {
  for (const c of HERO_COSTUMES) {
    if (c.hero !== game.hero || !('run' in c.need)) continue;
    if (runGoal(game, c.need.run) < c.need.n) continue;
    const got = meta.heroUnlocks[c.hero] ?? [];
    if (!got.includes(c.id)) meta.heroUnlocks[c.hero] = [...got, c.id];
  }
}

/** How many times the player has finished in this place. */
export function podiumCount(place: number): number {
  return Object.values(meta.podiums).filter((p) => p === place).length;
}

/** How many Daily Descents were finished in the top 10%. */
export function topsCount(): number {
  return Object.keys(meta.tops).length;
}

/** Record a top-10% Daily finish, paying `souls` (0 when a podium prize already paid). False if already counted. */
export function grantTop(dailyNo: number, place: number, souls: number): boolean {
  if (meta.tops[dailyNo]) return false;
  meta.tops[dailyNo] = place;
  meta.souls += souls;
  meta.earned += souls;
  saveMeta();
  return true;
}

/** Record a top-3 finish on a week's Heat board and pay its Souls. False if already counted. */
export function grantHeatWeekly(week: string, place: number, souls: number, head: string): boolean {
  if (meta.heatWeekly[week]) return false;
  meta.heatWeekly[week] = place;
  meta.souls += souls;
  meta.earned += souls;
  if (head && !meta.headsSeen.includes(head)) meta.headsSeen.push(head);
  saveMeta();
  return true;
}

/** Record a podium finish and pay its Souls. Returns false if it was already counted. */
export function grantPodium(dailyNo: number, place: number, souls: number, head: string): boolean {
  if (meta.podiums[dailyNo]) return false;
  meta.podiums[dailyNo] = place;
  meta.souls += souls;
  meta.earned += souls;
  // The podium's own effect goes on at once, if nothing of its kind is being worn.
  for (const p of ALL_PRIZES) {
    if (!(p.podium === place || (p.wins && place === 1 && podiumCount(1) === p.wins))) continue;
    if (p.kind === 'trail' && !meta.race.trail) meta.race.trail = p.id;
    if (p.kind === 'finisher' && !meta.race.finisher) meta.race.finisher = p.id;
  }
  if (!meta.headsSeen.includes(head)) meta.headsSeen.push(head);
  saveMeta();
  return true;
}

/** Take on a quest. */
export function acceptQuest(n: number) {
  if (!meta.story.active.includes(n)) meta.story.active = [...meta.story.active, n];
  saveMeta();
}

/** A quest's dungeon is cleared: the giver is waiting to hear about it. */
export function clearQuest(n: number) {
  if (!meta.story.cleared.includes(n) && !meta.story.done.includes(n)) meta.story.cleared = [...meta.story.cleared, n];
  saveMeta();
}

/** A quest is finished: record it, and pay out the first time. */
/** Open the lid before this (midnight UTC, 12 November 2026) for First Down the Lid. */
export const LID_LAUNCH_END = Date.UTC(2026, 10, 12);

export function completeQuest(n: number, souls: number): { first: boolean; souls: number; feat: AchievementDef | null } {
  const first = !meta.story.done.includes(n);
  let feat: AchievementDef | null = null;
  meta.story.active = meta.story.active.filter((q) => q !== n);
  meta.story.cleared = meta.story.cleared.filter((q) => q !== n);
  if (first) {
    meta.story.done = [...meta.story.done, n].sort((a, b) => a - b);
    meta.souls += souls;
    meta.earned += souls;
    // The hound joins in the kennel quest and trails you everywhere from then on.
    if (n === 2 && !meta.pet) meta.pet = 'hound';
    if (n === 4) feat = grant('act1');
    if (n === 13) feat = grant('regular');
    if (n === 21 && Date.now() < LID_LAUNCH_END) feat = grant('lidfirst');
  }
  saveMeta();
  return { first, souls: first ? souls : 0, feat };
}

/** Something looked at in the world, kept in the journal. True the first time. */
export function readLore(id: string): boolean {
  if (meta.story.journal.includes(id)) return false;
  meta.story.journal = [...meta.story.journal, id];
  saveMeta();
  return true;
}

/** Remember a story choice (the first answer sticks). */
export function chooseStory(key: string, value: string) {
  if (!meta.story.choices[key]) meta.story.choices[key] = value;
  saveMeta();
}

/** Floors cleared with the hound count toward its bond even when the chapter is lost. */
export function noteBond(floors: number) {
  if (floors <= 0) return;
  meta.story.bond += floors;
  saveMeta();
}

export function setPet(id: string) {
  meta.pet = id;
  saveMeta();
}

/** Record a top-3 finish on a week's Endless board and pay its Souls. False if already counted. */
export function grantWeekly(week: string, place: number, souls: number, head: string): boolean {
  if (meta.weekly[week]) return false;
  meta.weekly[week] = place;
  meta.souls += souls;
  meta.earned += souls;
  if (head && !meta.headsSeen.includes(head)) meta.headsSeen.push(head);
  saveMeta();
  return true;
}

// ---------- Grave Shift ----------

/** The player's plot, made fresh on the first visit. */
export function graveState(): GraveState {
  if (!meta.grave) {
    meta.grave = newGraveState(Date.now());
    saveMeta();
  }
  return meta.grave;
}

// ---------- challenges ----------

/** Souls for beating someone's challenge, the first time. */
export const DUEL_SOULS = 50;

/** Record beating a challenge. Pays once per challenge; five wins earn Duelist. */
export function noteDuelWin(code: string): { souls: number; feat: AchievementDef | null } {
  if (meta.duels.includes(code)) return { souls: 0, feat: null };
  meta.duels.push(code);
  meta.souls += DUEL_SOULS;
  meta.earned += DUEL_SOULS;
  const five = meta.duels.length >= 5 ? grant('duelist') : null;
  const ten = meta.duels.length >= 10 ? grant('duelist10') : null;
  const feat = ten ?? five;
  saveMeta();
  return { souls: DUEL_SOULS, feat };
}

export function noteChallengeSeen(at: string) {
  if (at > meta.challengeSeen) {
    meta.challengeSeen = at;
    saveMeta();
  }
}

// ---------- Deaths of Shame ----------

const SHAME_SOULS = 25;

/** Which Deaths of Shame a finished run counts as (from how it ended). */
export function shameFor(game: Game): string[] {
  const d = game.deathInfo;
  if (!d || game.phase !== 'dead') return [];
  const ground = d.cause === 'the spikes' || d.cause === 'the lava';
  const tests: [string, boolean][] = [
    ['victory-lap', ground && d.cleared],
    ['pincushion', d.cause === 'the spikes'],
    ['hotfoot', d.cause === 'the lava'],
    ['almost-there', d.nearStairs],
    ['bat-snack', d.kind === 'bat'],
    ['kaboom', d.cause === 'an exploding foe'],
    ['glass-jaw', d.hpBefore >= d.maxHp],
    ['colorblind', d.telegraphed],
    ['outlasted', d.lastFoe],
    ['speedrun', game.turns <= 15],
    ['floor-one', game.floor === 1],
    ['borrowed-time', d.revivedHere],
  ];
  return tests.filter(([, ok]) => ok).map(([id]) => id);
}

/** Record the run's Deaths of Shame. New ones pay Souls and unlock their title. */
function noteShame(game: Game): UnlockNote[] {
  if (game.mode === 'story') return [];
  const notes: UnlockNote[] = [];
  for (const id of shameFor(game)) {
    if (meta.shame[id]) continue;
    const def = SHAME.find((x) => x.id === id);
    if (!def) continue;
    meta.shame[id] = Date.now();
    meta.souls += SHAME_SOULS;
    meta.earned += SHAME_SOULS;
    notes.push({ icon: def.emoji, title: `Death of Shame: ${def.title}`, detail: `+${SHAME_SOULS} Souls · new title "${def.title}"` });
  }
  const n = Object.keys(meta.shame).length;
  if (notes.length && n < DUNCE_AT) notes.push({ icon: '🪦', title: `Deaths of Shame: ${n}/${SHAME.length}`, detail: `${DUNCE_AT - n} more for the Dunce Cap` });
  return notes;
}

// ---------- your isle ----------

export type BuildResult = 'ok' | 'souls' | 'blocked' | 'max';

/** Set a thing down (outside, or in a house's `room`): from storage if there's one waiting, otherwise bought with Souls. */
export function placeIsleItem(id: string, x: number, y: number, room?: string): BuildResult {
  const it = ISLE_ITEM[id];
  if (!it || (room && !homeOf(meta.isle, room)) || !fits(meta.isle, id, x, y, room)) return 'blocked';
  const stored = meta.isle.stored[id] ?? 0;
  if (!stored) {
    if (it.max && owned(meta.isle, id) >= it.max) return 'max';
    if (meta.souls < it.cost) return 'souls';
    pay(it.cost);
  } else if (stored > 1) meta.isle.stored[id] = stored - 1;
  else delete meta.isle.stored[id];
  layout(meta.isle, room).push([id, x, y]);
  meta.isle.at = Date.now();
  saveMeta();
  return 'ok';
}

/** Pick up whatever is on this tile and keep it in storage. Returns its id. A house takes its furniture with it. */
export function pickUpIsleItem(x: number, y: number, room?: string): string | null {
  const i = itemAt(meta.isle, x, y, room);
  if (i < 0) return null;
  const taken = layout(meta.isle, room).splice(i, 1)[0];
  const store = (id: string) => (meta.isle.stored[id] = (meta.isle.stored[id] ?? 0) + 1);
  const [id] = taken;
  store(id);
  if (!room && ISLE_ITEM[id].home) {
    for (const [f] of meta.isle.rooms[homeKey(taken)] ?? []) store(f);
    delete meta.isle.rooms[homeKey(taken)];
    delete meta.isle.homes[homeKey(taken)];
  }
  meta.isle.at = Date.now();
  saveMeta();
  return id;
}

/**
 * Put a look on: the isle's ground, or a house's wallpaper, floor or roof (`room` is the house).
 * Bought the first time with Souls, free after that. 'bought' the first time, 'ok' after.
 */
export function useIsleLook(kind: LookKind, id: string, room?: string): 'ok' | 'bought' | 'souls' | 'blocked' {
  if (!isLook(kind, id) || (kind !== 'ground' && (!room || !homeOf(meta.isle, room)))) return 'blocked';
  const key = lookKey(kind, id);
  const cost = lookOf(kind, id).cost;
  let bought = false;
  if (id && cost > 0 && !meta.isle.looks.includes(key)) {
    if (meta.souls < cost) return 'souls';
    pay(cost);
    meta.isle.looks.push(key);
    bought = true;
  }
  if (kind === 'ground') meta.isle.ground = id;
  else {
    const look = { ...(meta.isle.homes[room!] ?? {}) };
    if (id) look[kind] = id;
    else delete look[kind];
    if (Object.keys(look).length) meta.isle.homes[room!] = look;
    else delete meta.isle.homes[room!];
  }
  meta.isle.at = Date.now();
  saveMeta();
  return bought ? 'bought' : 'ok';
}

/** Name the isle ('' takes the name down). Returns the name as kept. */
export function nameIsle(name: string): string {
  meta.isle.name = tidyIsleName(name);
  meta.isle.at = Date.now();
  saveMeta();
  return meta.isle.name;
}

/** Clear the next stretch of land. */
export function buyLand(): boolean {
  const next = LAND[meta.isle.land];
  if (!next || meta.souls < next.cost) return false;
  pay(next.cost);
  meta.isle.land++;
  meta.isle.at = Date.now();
  saveMeta();
  return true;
}

/** Total runs finished, every hero counted. */
export function runsPlayed(): number {
  return Object.values(meta.heroStats).reduce((n, s) => n + (s?.runs ?? 0), 0);
}

/** Mark this player a supporter. True the first time. */
export function grantPatron(): boolean {
  if (meta.patron) return false;
  meta.patron = true;
  saveMeta();
  return true;
}

/** Open every cosmetic, title and Hall decoration (never relics or heroes). True the first time. */
export function grantVault(): boolean {
  if (meta.vault) return false;
  meta.vault = true;
  const sold = [...LOOKS, ...HERO_CLOAKS, ...HEADS, ...AURAS].filter((x) => x.unlock && 'cost' in x.unlock).map((x) => x.id);
  for (const id of [...sold, ...Object.keys(DECOR_BY_ID)]) if (!meta.bought.includes(id)) meta.bought.push(id);
  // Mark it all seen, so the next run doesn't announce fifty unlocks.
  for (const id of [...LOOKS, ...HERO_CLOAKS].map((x) => x.id)) if (!meta.looksSeen.includes(id)) meta.looksSeen.push(id);
  for (const a of AURAS) if (!meta.looksSeen.includes(`aura:${a.id}`)) meta.looksSeen.push(`aura:${a.id}`);
  for (const h of HEADS) if (!meta.headsSeen.includes(h.id)) meta.headsSeen.push(h.id);
  saveMeta();
  return true;
}

export function titleUnlocked(id: string): boolean {
  if (meta.vault && TITLE_BY_ID[id]) return true;
  const [kind, key] = id.split(':');
  if (kind === 'podium') return podiumCount(Number(key)) > 0;
  if (kind === 'tops') return topsCount() >= Number(key);
  if (kind === 'heatweek') return Object.values(meta.heatWeekly).includes(Number(key));
  if (kind === 'patron') return meta.patron;
  if (kind === 'welcome') return meta.welcome.claimed >= Number(key);
  if (kind === 'midwinter') return meta.midwinter.best >= Number(key);
  if (kind === 'invite') return inviteMet(Number(key));
  if (kind === 'pyre') return pyreGiven() >= Number(key);
  if (kind === 'race') return meta.race.laurels >= Number(key);
  if (kind === 'story') return storyDone(key === 'all' || key === 'bell' ? STORY_ALL : Number(key));
  if (kind === 'shame') return Boolean(meta.shame[key]);
  if (kind === 'feat') return Boolean(meta.achievements[key]);
  if (kind === 'gift') return meta.gifts.includes(key);
  if (kind === 'beast') return (meta.bestiaryTier[key as EnemyKind] ?? 0) > TITLE_TIER;
  if (kind === 'rank') return meta.earned >= (SOUL_RANKS.find((r) => r.name === key)?.souls ?? Infinity);
  if (kind === 'level') return levelFor(meta.earned) >= Number(key);
  if (kind === 'mastery') return masteryRank(meta.heroStats[key as HeroId]?.souls ?? 0) >= MASTERY_SOULS.length;
  return false;
}

export function unlockedTitles() {
  return TITLES.filter((t) => titleUnlocked(t.id));
}

export function equipTitle(id: string) {
  meta.title = id && titleUnlocked(id) ? id : '';
  saveMeta();
}

export function equipLook(id: string) {
  const look = LOOKS.find((l) => l.id === id);
  meta.look = look && lookUnlocked(look) ? id : '';
  saveMeta();
}

/** What a hero wears: their Wardrobe outfit, or the default look and no headwear. */
export function outfitFor(hero: HeroId): Outfit {
  const o = meta.outfits[hero];
  const look = o ? o.look : meta.look;
  const head = o?.head ?? '';
  const aura = o?.aura ?? '';
  return {
    look: LOOK_BY_ID[look] && fitsHero(hero, 'look', look) && lookUnlocked(LOOK_BY_ID[look]) ? look : '',
    head: HEAD_BY_ID[head] && fitsHero(hero, 'head', head) && headUnlocked(HEAD_BY_ID[head]) ? head : '',
    aura: AURA_BY_ID[aura] && auraUnlocked(AURA_BY_ID[aura]) ? aura : '',
  };
}

/** The deepest floor this player has reached, in any mode and on any device. */
export function deepestFloor(): number {
  const best = Object.values(meta.best).map((r) => r?.floor ?? 0);
  const stats = Object.values(meta.heroStats).map((st) => st?.floor ?? 0);
  return Math.max(meta.deepest, 0, ...best, ...stats);
}

/** Record a floor reached (e.g. the account's best Endless run, synced from the server). */
export function noteDeepest(floor: number) {
  if (floor > meta.deepest) {
    meta.deepest = floor;
    saveMeta();
  }
}

export function auraUnlocked(a: AuraDef): boolean {
  if (meta.vault) return true;
  const u = a.unlock;
  if ('floor' in u) return deepestFloor() >= u.floor;
  if ('wins' in u) return podiumCount(1) >= u.wins;
  if ('streak' in u) return meta.streak.best >= u.streak;
  if ('rank' in u) return rankIndex(meta.earned) >= u.rank;
  if ('patron' in u) return meta.patron;
  if ('welcome' in u) return meta.welcome.claimed >= u.welcome;
  if ('midwinter' in u) return meta.midwinter.best >= u.midwinter;
  if ('story' in u) return storyDone(u.story);
  if ('raid' in u) return raidWins() >= u.raid;
  if ('invite' in u) return inviteMet(u.invite);
  if ('feat' in u) return Boolean(meta.achievements[u.feat]);
  if ('gift' in u) return meta.gifts.includes(u.gift);
  if ('level' in u) return levelFor(meta.earned) >= u.level;
  return meta.bought.includes(a.id);
}

/** Dress a hero in the Wardrobe; locked pieces are ignored. */
export function equipOutfit(hero: HeroId, part: keyof Outfit, id: string) {
  const cur = outfitFor(hero);
  const ok =
    !id ||
    (part === 'aura'
      ? AURA_BY_ID[id] && auraUnlocked(AURA_BY_ID[id])
      : fitsHero(hero, part, id) && (part === 'look' ? LOOK_BY_ID[id] && lookUnlocked(LOOK_BY_ID[id]) : HEAD_BY_ID[id] && headUnlocked(HEAD_BY_ID[id])));
  if (!ok) return;
  meta.outfits[hero] = { ...cur, [part]: id };
  saveMeta();
}

/** A line for the unlock banner: icon, headline, detail. */
export interface UnlockNote {
  icon: string;
  title: string;
  detail: string;
}

/**
 * Pay the Souls gift of every level reached since the last one paid, and say so. The gift goes to
 * Souls to spend, not lifetime Souls, so it never counts toward the next level.
 */
export function payLevels(): UnlockNote[] {
  const level = levelFor(meta.earned);
  const paid = meta.levelPaid ?? 0;
  if (level <= paid) return [];
  let gift = 0;
  const titles: string[] = [];
  for (let l = Math.max(2, paid + 1); l <= level; l++) {
    const r = levelReward(l);
    gift += r.souls;
    if (r.title && TITLE_BY_ID[r.title]) titles.push(TITLE_BY_ID[r.title].name);
  }
  meta.levelPaid = level;
  meta.souls += gift;
  if (level < 2) return [];
  const first = Math.max(2, paid + 1);
  const notes: UnlockNote[] = [{ icon: '⬆️', title: `Level ${level}!`, detail: first < level ? `+${gift.toLocaleString()} Souls for levels ${first}–${level}` : `+${gift.toLocaleString()} Souls` }];
  for (const t of titles) notes.push({ icon: '📜', title: t, detail: 'New title! Wear it from the Titles tab in your Hall.' });
  return notes;
}

/**
 * A run outside the crypt that paid Souls (the Night Shift, the Horde, a Crypt Race) is over: pay
 * the levels it reached, and say which cloaks and auras they opened. Pieces won some other way
 * are left to whatever announces them.
 */
export function levelUnlocks(): UnlockNote[] {
  const notes = payLevels();
  const fresh = (seen: string) => {
    if (meta.looksSeen.includes(seen)) return false;
    meta.looksSeen.push(seen);
    return !meta.vault;
  };
  for (const look of LOOKS) if ('level' in look.unlock && lookUnlocked(look) && fresh(look.id)) notes.push({ icon: '🎨', title: `New cloak: ${look.name}`, detail: 'Dress your heroes in the Wardrobe' });
  for (const a of AURAS) if ('level' in a.unlock && auraUnlocked(a) && fresh(`aura:${a.id}`)) notes.push({ icon: '✨', title: `New aura: ${a.name}`, detail: 'Radiate it in the Wardrobe' });
  saveMeta();
  return notes;
}

/** After a run: Bestiary milestones, new looks and Soul Rank-ups to announce. */
function progressUnlocks(game: Game): UnlockNote[] {
  const notes: UnlockNote[] = [];
  for (const kind of BESTIARY_KINDS) {
    const add = game.stats.kinds[kind] ?? 0;
    if (!add) continue;
    const total = (meta.bestiary[kind] ?? 0) + add;
    meta.bestiary[kind] = total;
    const tiers = bestiaryTiers(kind);
    let paid = meta.bestiaryTier[kind] ?? 0;
    while (paid < tiers.length && total >= tiers[paid]) {
      const souls = TIER_SOULS[paid];
      meta.souls += souls;
      meta.earned += souls;
      const title = paid === TITLE_TIER ? ` · title: ${BESTIARY_TITLES[kind]}` : '';
      notes.push({ icon: '📜', title: `Bestiary: ${tiers[paid]} ${beastPlural(kind)}`, detail: `+${souls} Souls${title}` });
      paid++;
    }
    meta.bestiaryTier[kind] = paid;
  }
  // Master foes: every milestone in the Bestiary.
  const mastered = BESTIARY_KINDS.filter((k) => (meta.bestiaryTier[k] ?? 0) >= bestiaryTiers(k).length).length;
  for (const id of [mastered >= 6 ? 'hunterhalf' : '', mastered >= BESTIARY_KINDS.length ? 'hunterall' : '']) {
    const won = id && grant(id);
    if (won) notes.push({ icon: '🏅', title: won.name, detail: `${won.desc} +${won.souls} Souls` });
  }
  const rank = rankIndex(meta.earned);
  if (rank > meta.rankSeen) {
    meta.rankSeen = rank;
    notes.push({ icon: '👑', title: `Soul Rank: ${SOUL_RANKS[rank].name}`, detail: 'New title unlocked in your Hall' });
  }
  notes.push(...payLevels());
  // A keeper's vault already holds every cosmetic, so pieces added later join it quietly
  // instead of each arriving as a new unlock.
  const wardrobe = (note: UnlockNote) => {
    if (!meta.vault) notes.push(note);
  };
  for (const look of LOOKS) {
    if (!meta.looksSeen.includes(look.id) && lookUnlocked(look)) {
      meta.looksSeen.push(look.id);
      wardrobe({ icon: '🎨', title: `New cloak: ${look.name}`, detail: 'Dress your heroes in the Wardrobe' });
    }
  }
  for (const head of HEADS) {
    if (!meta.headsSeen.includes(head.id) && headUnlocked(head)) {
      meta.headsSeen.push(head.id);
      wardrobe({ icon: '🎩', title: `New costume: ${head.name}`, detail: head.hero ? `For the ${HERO_BY_ID[head.hero].name}, in the Wardrobe` : 'For any hero, in the Wardrobe' });
    }
  }
  for (const a of AURAS) {
    const seen = `aura:${a.id}`;
    if (!meta.looksSeen.includes(seen) && auraUnlocked(a)) {
      meta.looksSeen.push(seen);
      wardrobe({ icon: '✨', title: `New aura: ${a.name}`, detail: 'Radiate it in the Wardrobe' });
    }
  }
  for (const c of HERO_CLOAKS) {
    if (!meta.looksSeen.includes(c.id) && lookUnlocked(c)) {
      meta.looksSeen.push(c.id);
      wardrobe({ icon: '🎨', title: `New cloak: ${c.name}`, detail: `For the ${HERO_BY_ID[c.hero].name}, in the Wardrobe` });
    }
  }
  return notes;
}

/** Keep the deepest run for each hero, for their statue in the Hall. */
function noteBestRun(game: Game) {
  // Hall statues remember real runs, not story chapters.
  if (game.mode === 'story') return;
  const run = {
    floor: game.floor,
    kills: game.kills,
    mode: game.mode === 'daily' ? ('daily' as const) : ('endless' as const),
    relics: { ...game.relics } as Record<string, number>,
    log: [...game.relicLog],
    ...outfitFor(game.hero),
    at: Date.now(),
  };
  meta.best[game.hero] = betterRun(meta.best[game.hero], run);
}

/** Record a fusion made at the Soul Forge. True the first time it's ever made. */
export function noteFusion(id: FusedId): boolean {
  meta.codex[id] = (meta.codex[id] ?? 0) + 1;
  const first = !meta.fusions[id];
  if (first) meta.fusions[id] = Date.now();
  saveMeta();
  return first;
}

/** Read an epitaph in the Hollow. Reading them all earns the Gravekeeper achievement. */
export function readEpitaph(id: string, total: number): AchievementDef | null {
  if (meta.epitaphs.includes(id)) return null;
  meta.epitaphs.push(id);
  const got = meta.epitaphs.length >= total ? grant('gravekeeper') : null;
  saveMeta();
  return got;
}

export function relicDiscovered(id: RelicId): boolean {
  return (meta.codex[id] ?? 0) > 0;
}

/** A past run as stored on the account: enough to replay it. */
export interface PastRun {
  mode: Mode;
  daily_no: number | null;
  seed: number;
  floor: number;
  kills: number;
  log: string;
}

/**
 * Rebuild each hero's deepest floor, Souls earned and Hall statue from the account's
 * past runs, by replaying them. Runs once per account; yields between runs so the
 * page stays smooth.
 */
/** Bumped when rebuilding gets better, so every account rebuilds once more. */
export const BACKFILL_VERSION = 2;

export async function backfillHeroes(runs: PastRun[]): Promise<void> {
  const totals: Partial<Record<HeroId, HeroStats>> = {};
  for (const run of runs) {
    let hero: HeroId;
    let floor = run.floor;
    let souls: number;
    if (run.log.startsWith('#')) {
      let g: Game;
      try {
        g = Game.replay(run.mode, Number(run.seed), run.daily_no ?? 0, run.log);
      } catch {
        continue;
      }
      hero = g.hero;
      // Runs recorded under older rules can replay differently; trust the recorded result then.
      const exact = g.floor === run.floor && g.kills === run.kills;
      floor = run.floor;
      souls = exact ? runSouls(g).reduce((sum, [, n]) => sum + n, 0) : Math.round(run.floor * 4 + run.kills + Math.floor(run.floor / 5) * 20);
      if (exact) meta.best[hero] = betterRun(meta.best[hero], {
        floor: g.floor, kills: g.kills, mode: g.mode === 'daily' ? 'daily' : 'endless', relics: { ...g.relics } as Record<string, number>, log: [...g.relicLog], look: '', at: 0,
      });
    } else {
      // The earliest daily runs were logged without a header: estimate from the result.
      if (run.mode !== 'daily') continue;
      hero = dailyHero(run.daily_no ?? 1);
      souls = Math.round((run.floor * 4 + run.kills + Math.floor(run.floor / 5) * 20) * 1.5);
    }
    const t = totals[hero] ?? { floor: 0, souls: 0, runs: 0 };
    totals[hero] = { floor: Math.max(t.floor, floor), souls: t.souls + souls, runs: t.runs + 1 };
    await new Promise((r) => setTimeout(r, 0));
  }
  for (const [h, st] of Object.entries(totals)) mergeHeroStats(h as HeroId, st);
  meta.heroBackfill = BACKFILL_VERSION;
  saveMeta();
}

// ---------- story rewards ----------

/** A quest of the story finished (or, for STORY_ALL, every one in Act I). */
export function storyDone(n: number): boolean {
  if (n === STORY_ALL) return ACT1_QUESTS.every((q) => meta.story.done.includes(q.n));
  return meta.story.done.includes(n);
}

// ---------- Seven Nights ----------

/** Today's Seven Nights gift, if one is waiting to be claimed (by finishing a run). */
export function welcomeWaiting(today: number): { day: number; reward: WelcomeReward } | null {
  const w = meta.welcome;
  if (w.claimed >= WELCOME.length || w.last === today) return null;
  return { day: w.claimed + 1, reward: WELCOME[w.claimed] };
}

/** The next gift after today's, for "come back tomorrow". */
export function welcomeNext(): { day: number; reward: WelcomeReward } | null {
  const w = meta.welcome;
  return w.claimed < WELCOME.length ? { day: w.claimed + 1, reward: WELCOME[w.claimed] } : null;
}

/** Claim today's gift. Returns what was given, or null if there's nothing today. */
export function claimWelcome(today: number): { day: number; reward: WelcomeReward } | null {
  const gift = welcomeWaiting(today);
  if (!gift) return null;
  const r = gift.reward;
  if ('souls' in r) {
    meta.souls += r.souls;
    meta.earned += r.souls;
  }
  meta.welcome = { claimed: gift.day, last: today };
  // Announced by Seven Nights itself, not again as a new unlock after the next run.
  if ('look' in r && !meta.looksSeen.includes(r.look)) meta.looksSeen.push(r.look);
  if ('aura' in r && !meta.looksSeen.includes(`aura:${r.aura}`)) meta.looksSeen.push(`aura:${r.aura}`);
  if ('head' in r && !meta.headsSeen.includes(r.head)) meta.headsSeen.push(r.head);
  saveMeta();
  return gift;
}

// ---------- The Twelve Gifts of Midwinter ----------

/** The Midwinter season a Central date belongs to, by the year it began (it runs over New Year). */
export function midwinterYear(date: string): number {
  const y = Number(date.slice(0, 4));
  return Number(date.slice(5, 7)) >= 11 ? y : y - 1;
}

/** This season's gifts opened so far (a new season starts again from the first). */
export function midwinterOpened(date = centralDate()): number {
  return meta.midwinter.year === midwinterYear(date) ? meta.midwinter.opened : 0;
}

/** Today's gift, if Midwinter is open and one is waiting (claimed by finishing a run). */
export function midwinterWaiting(today: number, date = centralDate()): { n: number; reward: WelcomeReward } | null {
  if (!seasonOpen('midwinter', date)) return null;
  const opened = midwinterOpened(date);
  if (opened >= MIDWINTER_GIFTS.length || (meta.midwinter.year === midwinterYear(date) && meta.midwinter.last === today)) return null;
  return { n: opened + 1, reward: MIDWINTER_GIFTS[opened] };
}

/** Open today's gift. Returns what was given, or null if there's nothing today. */
export function claimMidwinter(today: number, date = centralDate()): { n: number; reward: WelcomeReward } | null {
  const gift = midwinterWaiting(today, date);
  if (!gift) return null;
  const r = gift.reward;
  if ('souls' in r) {
    meta.souls += r.souls;
    meta.earned += r.souls;
  }
  meta.midwinter = { year: midwinterYear(date), opened: gift.n, last: today, best: Math.max(meta.midwinter.best, gift.n) };
  // Announced by the gift itself, not again as a new unlock after the next run.
  if ('look' in r && !meta.looksSeen.includes(r.look)) meta.looksSeen.push(r.look);
  if ('aura' in r && !meta.looksSeen.includes(`aura:${r.aura}`)) meta.looksSeen.push(`aura:${r.aura}`);
  if ('head' in r && !meta.headsSeen.includes(r.head)) meta.headsSeen.push(r.head);
  saveMeta();
  return gift;
}

// ---------- Grave Goods ----------

/** Hand over what the pieces have earned (cloaks and headwear), and say which are new. */
function earnGoods(): string[] {
  const fresh = goodsEarned(meta.goods).filter((id) => !meta.gifts.includes(id));
  meta.gifts.push(...fresh);
  for (const id of fresh) {
    // Announced by Grave Goods itself, not again as a new unlock after the next run.
    const won = (u: object | undefined) => Boolean(u && 'gift' in u && (u as { gift: string }).gift === id);
    for (const l of LOOKS) if (won(l.unlock) && !meta.looksSeen.includes(l.id)) meta.looksSeen.push(l.id);
    for (const x of HEADS) if (won(x.unlock) && !meta.headsSeen.includes(x.id)) meta.headsSeen.push(x.id);
  }
  return fresh;
}

/** Last week's spares become Souls once a new set begins. Returns the Souls, or 0. */
export function settleGoods(today: number): number {
  const souls = settleSpares(meta.goods, today) * SPARE_SOULS;
  if (!souls) return 0;
  meta.souls += souls;
  meta.earned += souls;
  saveMeta();
  return souls;
}

/** A finished run digs up a piece of this week's set. `won`: the cosmetics it earned ('goods:captain:3'). */
export function digGoods(today: number, floor: number): (Dig & { won: string[] }) | null {
  const d = dig(meta.goods, today, floor);
  if (!d) return null;
  const won = earnGoods();
  saveMeta();
  return { ...d, won };
}

/** A piece another player sent. Null if this game doesn't know it. */
export function acceptPiece(item: string): { set: GoodsSet; piece: GoodsPiece; fresh: boolean; won: string[] } | null {
  const got = receivePiece(meta.goods, item);
  if (!got) return null;
  const won = earnGoods();
  saveMeta();
  return { ...got, won };
}

/** After giving or trading a spare (goods.ts changes meta.goods): keep it, and hand over what it earned. */
export function keepGoods(): string[] {
  const won = earnGoods();
  saveMeta();
  return won;
}

// ---------- The Bell Tolls ----------

/** World bosses felled together. */
export function raidWins(): number {
  return meta.raid.won.length;
}

/** Fought in this toll: its outcome is checked once it's over. */
export function noteRaidJoin(id: string) {
  if (meta.raid.joined.includes(id)) return;
  meta.raid.joined = [...meta.raid.joined, id].slice(-40);
  saveMeta();
}

/** A toll you fought in is decided. Returns the reward number earned (1-based), or 0. */
export function settleRaid(id: string, felled: boolean): number {
  if (!meta.raid.joined.includes(id) || meta.raid.won.includes(id) || meta.raid.lost.includes(id)) return 0;
  if (felled) {
    meta.raid.won.push(id);
    // Shown on its own reward screen, so the next run needn't announce it again.
    const r = RAID_REWARDS[meta.raid.won.length - 1];
    if (r?.kind === 'look' && !meta.looksSeen.includes(r.id)) meta.looksSeen.push(r.id);
    if (r?.kind === 'aura' && !meta.looksSeen.includes(`aura:${r.id}`)) meta.looksSeen.push(`aura:${r.id}`);
    if (r?.kind === 'head' && !meta.headsSeen.includes(r.id)) meta.headsSeen.push(r.id);
  } else meta.raid.lost = [...meta.raid.lost, id].slice(-40);
  saveMeta();
  return felled ? meta.raid.won.length : 0;
}

/** Tolls fought in whose outcome isn't known yet. */
export function unsettledRaids(): string[] {
  return meta.raid.joined.filter((id) => !meta.raid.won.includes(id) && !meta.raid.lost.includes(id));
}

// ---------- Bring a friend ----------

/** The nth Bring-a-friend reward: n friends brought (the first is also the invited friend's own). */
export function inviteMet(n: number): boolean {
  return meta.invite.friends >= n || (n === 1 && meta.invite.claimed);
}

/** Arrived from a friend's invite link: remember who, once. */
export function noteInvitedBy(name: string) {
  if (meta.invite.from || meta.invite.claimed) return;
  meta.invite.from = name;
  saveMeta();
}

/** A random companion you don't own yet (null once you have them all); the first one walks with you at once. */
function grantPet(): (typeof INVITE_PETS)[number] | null {
  const left = INVITE_PETS.filter((p) => !meta.pets.includes(p.id));
  if (!left.length) return null;
  const pet = left[Math.floor(Math.random() * left.length)];
  meta.pets.push(pet.id);
  if (!meta.pet) meta.pet = pet.id;
  return pet;
}

/** What one counted invite paid out. */
export interface InviteGain { souls: number; pets: (typeof INVITE_PETS)[number][] }

/** The invite was settled: it counted (claimed: Souls and a companion for you too), or it can't (cleared). */
export function settleInvite(counted: boolean): InviteGain {
  const gain: InviteGain = { souls: 0, pets: [] };
  if (counted && !meta.invite.claimed) {
    meta.invite.claimed = true;
    meta.souls += INVITE_SOULS;
    meta.earned += INVITE_SOULS;
    gain.souls = INVITE_SOULS;
    const pet = grantPet();
    if (pet) gain.pets.push(pet);
  } else if (!counted) meta.invite.from = '';
  saveMeta();
  return gain;
}

/** The server's count of friends you've brought: each new one pays Souls and a companion. Returns how many are new, and what they brought. */
export function noteFriends(n: number): { fresh: number; gain: InviteGain } {
  const fresh = Math.max(0, n - meta.invite.friends);
  const gain: InviteGain = { souls: 0, pets: [] };
  if (fresh) {
    meta.invite.friends = n;
    // (capped, so a wrong count from anywhere can't mint a fortune)
    gain.souls = Math.min(fresh, 10) * INVITE_SOULS;
    meta.souls += gain.souls;
    meta.earned += gain.souls;
    for (let i = 0; i < fresh; i++) {
      const pet = grantPet();
      if (pet) gain.pets.push(pet);
    }
    saveMeta();
  }
  return { fresh, gain };
}

// ---------- Horde ----------

/** A Horde run is over: Souls for how long you held, the wave feats, and whether it's today's best. */
/** A gift from the Crypt Keeper arrived: keep it. */
export function receiveGift(item: string) {
  if (!meta.gifts.includes(item)) meta.gifts.push(item);
  saveMeta();
}

export function finishHordeMeta(dailyNo: number, score: number, wave: number, kills: number, earned: string[] = []): { souls: number; best: boolean; feats: AchievementDef[]; unlocks: UnlockNote[]; level: { before: number; after: number } } {
  const earnedBefore = meta.earned;
  noteMonth();
  const souls = Math.min(500, wave * 10 + Math.floor(kills / 2)) * (soulSurge(centralDate()) ? 2 : 1);
  meta.souls += souls;
  meta.earned += souls;
  const feats: AchievementDef[] = [];
  const ids = [...(['horde10', 'horde20', 'horde30'] as const).filter((_, i) => wave >= (i + 1) * 10), ...earned];
  for (const id of ids) {
    const def = ACHIEVEMENT_BY_ID[id];
    if (def && !meta.achievements[id]) {
      meta.achievements[id] = Date.now();
      meta.souls += def.souls;
      meta.earned += def.souls;
      feats.push(def);
    }
  }
  const trial = noteTrial({ kind: 'horde', wave }, true);
  feats.push(...trial.feats);
  const h = meta.horde.day === dailyNo ? meta.horde : { day: dailyNo, best: 0, wave: 0 };
  const best = score > h.best;
  meta.horde = best ? { day: dailyNo, best: score, wave } : h;
  const unlocks = levelUnlocks();
  return { souls, best, feats, unlocks, level: { before: earnedBefore, after: meta.earned } };
}

/** Take a Hall decoration down, or put it back up. */
// ---------- the Night Shrine ----------

/** What each Night Shrine gift costs at each level, and how many levels it has. */
export type ShrineKey = 'vigor' | 'reroll' | 'banish' | 'arsenal' | 'blade' | 'banner' | 'bond' | 'oath' | 'charm';
/** The Night Shrine's gifts: some open only at a Night Rank. */
export const SHRINE: Record<ShrineKey, { name: string; emoji: string; text: string; costs: number[]; rank?: number }> = {
  vigor: { name: 'Vigor', emoji: '❤️', text: '+4 max health in every night.', costs: [300, 600, 900, 1200, 1500] },
  reroll: { name: 'Second Thoughts', emoji: '🎲', text: 'Reroll a level-up\'s choices once more each night.', costs: [500, 1000, 1500] },
  banish: { name: 'Banishment', emoji: '🚫', text: 'Banish a relic you never want, once more each night.', costs: [400, 800, 1200] },
  arsenal: { name: 'Arsenal', emoji: '⚔️', text: 'Choose a weapon to start every night with.', costs: [1500] },
  blade: { name: "Companion's Blade", emoji: '🗡️', text: 'Your companion hits 20% harder.', costs: [600, 1200, 1800], rank: 4 },
  banner: { name: 'War Banner', emoji: '🚩', text: 'Your companion acts 8% sooner.', costs: [700, 1400, 2100], rank: 7 },
  bond: { name: 'Old Bond', emoji: '🤝', text: 'Your companion starts the night a level higher.', costs: [1000, 2000], rank: 10 },
  charm: { name: "Helper's Charm", emoji: '🧿', text: 'Hounds, spectral knights and thralls hit 15% harder and thralls last longer.', costs: [800, 1600, 2400], rank: 12 },
  oath: { name: 'Oathstone', emoji: '🪨', text: 'Your companion can grow two levels higher.', costs: [1500, 3000], rank: 14 },
};
export type ShrineGift = keyof typeof SHRINE;

function cleanShrine(v: unknown): Meta['nightShrine'] {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const lvl = (k: string, max: number) => Math.max(0, Math.min(max, Math.floor(Number(o[k]) || 0)));
  return { vigor: lvl('vigor', 5), reroll: lvl('reroll', 3), banish: lvl('banish', 3), arsenal: o.arsenal === true, start: typeof o.start === 'string' ? o.start.slice(0, 16) : '', ...(typeof o.companion === 'string' ? { companion: o.companion.slice(0, 16) } : {}), ...(typeof o.hero === 'string' ? { hero: o.hero.slice(0, 16) } : {}), blade: lvl('blade', 3), banner: lvl('banner', 3), bond: lvl('bond', 2), charm: lvl('charm', 3), oath: lvl('oath', 2) };
}

/** The level a Night Shrine gift is at (Arsenal is 0 or 1). */
export function shrineLevel(g: ShrineGift): number {
  const s = meta.nightShrine;
  return g === 'arsenal' ? (s.arsenal ? 1 : 0) : s[g] ?? 0;
}

/** Buy the next level of a Night Shrine gift. */
export function buyShrine(g: ShrineGift): boolean {
  const at = shrineLevel(g);
  const cost = SHRINE[g].costs[at];
  if (cost === undefined || meta.souls < cost) return false;
  pay(cost);
  if (g === 'arsenal') meta.nightShrine.arsenal = true;
  else meta.nightShrine[g] = at + 1;
  saveMeta();
  return true;
}

/** Choose the Night Shift hero. */
export function setNightHero(id: string) {
  meta.nightShrine.hero = id;
  saveMeta();
}

/** Choose the Night Shift companion ('' to go alone). */
export function setCompanion(id: string) {
  meta.nightShrine.companion = id;
  saveMeta();
}

export function setShrineStart(id: string) {
  meta.nightShrine.start = id;
  saveMeta();
}

export function setHallShown(id: string, shown: boolean) {
  meta.hallHidden = shown ? meta.hallHidden.filter((x) => x !== id) : [...new Set([...meta.hallHidden, id])];
  saveMeta();
}

/** Put every decoration up, or take every one down. */
export function setAllHallShown(shown: boolean, owned: string[]) {
  meta.hallHidden = shown ? [] : [...owned];
  saveMeta();
}
