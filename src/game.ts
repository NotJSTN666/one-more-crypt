// Pure game logic: no DOM, no rendering. The renderer reads state and consumes
// `events` to play effects. Everything random is seeded, so a run can be replayed
// exactly from its input log.

import { ELITE_MODS, HERO_BY_ID, type EliteMod, type FeatureKind, type HeroId } from './content';
import {
  ASCEND_FLOOR, ENDLESS_RELICS, FUSIONS, LEGACY_RELICS, RELICS, RELIC_BY_ID, RARITY_WEIGHT, UNCAPPED_RELICS, UNLOCKABLE_RELICS, type FusedId, type FusionDef, type RelicDef, type RelicId, withFusions,
  magnetRange, SHROUD_TOLL, SCHOOL_OF, MAX_SCHOOLS, MAUL_EVERY, BANNER_THRALLS, sigilEvery, jarCap, type School,
} from './relics';
import { isOmen, type OmenId } from './omens';
import { hashSeed, mulberry32, randInt, weightedPick, type Rng } from './rng';
import { ZONES, zoneAt, type ZoneAt, type ZoneId } from './zones';

export const W = 7;
export const H = 7;

export interface Pos {
  x: number;
  y: number;
}

export type EnemyKind =
  | 'ghoul' | 'bat' | 'archer' | 'brute' | 'wraith' | 'boss' | 'abbot' | 'lich' | 'thrall' | 'hound'
  // Depth-zone residents (log version 6 and later).
  | 'drowned' | 'boneknight' | 'imp' | 'voideye'
  // Act II of the story.
  | 'monk'
  // Act III: the Midwinter Guest.
  | 'guest';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  dmg: number;
  burn: number;
  burnDmg: number;
  frozen: number;
  marked: boolean;
  /** Stormglass: lightning has struck it, and your next hit on it deals more. */
  charged?: boolean;
  /** Hex Doll: damage it takes at the end of every turn (0 for none). */
  hex: number;
  aim: Pos | null;
  /** Turns left before a slow enemy can act again. */
  rest: number;
  turns: number;
  dead: boolean;
  /** Thralls fight for the player. */
  ally: boolean;
  elite: EliteMod | null;
  /** Hits an elite can still block. */
  shield: number;
  /** Story mode: another player's hero, summoned to fight alongside. */
  ghost?: GhostInfo;
  /** Story bosses: frost can't take hold again until they have acted this many times. */
  thaw?: number;
  /** Act II: asleep until you end a turn beside it, or strike it. */
  asleep?: boolean;
}

/** Who a summoned ghost is, and how they're dressed. */
export interface GhostInfo {
  name: string;
  hero: HeroId;
  look: string;
  head: string;
}

export const ENEMY_INFO: Record<EnemyKind, { name: string; hp: number; dmg: number }> = {
  ghoul: { name: 'Ghoul', hp: 2, dmg: 1 },
  bat: { name: 'Blood Bat', hp: 1, dmg: 1 },
  archer: { name: 'Skeleton Archer', hp: 1, dmg: 2 },
  brute: { name: 'Grave Brute', hp: 4, dmg: 3 },
  wraith: { name: 'Wraith', hp: 2, dmg: 1 },
  boss: { name: 'The Bone Warden', hp: 10, dmg: 2 },
  abbot: { name: 'The Plague Abbot', hp: 16, dmg: 2 },
  lich: { name: 'The Lich King', hp: 22, dmg: 3 },
  thrall: { name: 'Thrall', hp: 2, dmg: 1 },
  hound: { name: 'Crypt Hound', hp: 4, dmg: 1 },
  drowned: { name: 'The Drowned', hp: 3, dmg: 1 },
  boneknight: { name: 'Bone Knight', hp: 3, dmg: 2 },
  imp: { name: 'Ember Imp', hp: 2, dmg: 1 },
  voideye: { name: 'Void Eye', hp: 2, dmg: 2 },
  monk: { name: 'Plague Monk', hp: 3, dmg: 1 },
  guest: { name: 'The Midwinter Guest', hp: 16, dmg: 2 },
};

export const BOSS_KINDS: EnemyKind[] = ['boss', 'abbot', 'lich'];
/** The risen dead: the Paladin and the Saint's Rosary hit them harder. */
export const UNDEAD: EnemyKind[] = ['ghoul', 'archer', 'brute', 'wraith', 'boss', 'lich', 'drowned', 'boneknight'];
export const FLYING: EnemyKind[] = ['bat', 'wraith', 'imp', 'voideye'];

export function isBoss(e: { kind: EnemyKind }): boolean {
  // (the Midwinter Guest is a boss of the story alone: never in the boss rotation or the world boss draw)
  return BOSS_KINDS.includes(e.kind) || e.kind === 'guest';
}

export type HitKind =
  | 'melee' | 'burn' | 'thorns' | 'bolt' | 'burst' | 'pierce' | 'whirl' | 'hellfire'
  | 'spike' | 'mask' | 'ally' | 'claw' | 'orbit' | 'dart' | 'miasma';

export type GameEvent =
  | { t: 'pattack'; dir: Pos }
  | { t: 'eattack'; id: number; dir: Pos }
  | { t: 'hit'; id: number; x: number; y: number; amount: number; kind: HitKind; crit?: boolean }
  | { t: 'eblock'; id: number; x: number; y: number }
  | { t: 'kill'; id: number; x: number; y: number; kind: EnemyKind; ally?: boolean; elite?: EliteMod | null }
  /** You took damage; `src` names what did it, for the turn report. */
  /** `cost`: HP you spend yourself (the Sanguine Blade, a chest, the Hellfire Pact, the walls), not a blow: it goes past every shield. */
  | { t: 'hurt'; amount: number; src?: string; id?: number; elite?: EliteMod | null; before?: number; cost?: true }
  | { t: 'heal'; amount: number }
  | { t: 'maxhp'; amount: number }
  | { t: 'dodge'; src?: string }
  | { t: 'boon'; id: BoonId }
  | { t: 'block'; src?: string }
  | { t: 'revive' }
  /** Relic moments with nothing else to show them: ice shattered, a hit rung again, a lucky roll, life drunk from the slain. */
  | { t: 'shatter'; x: number; y: number }
  | { t: 'echo'; x: number; y: number }
  | { t: 'dice'; x: number; y: number }
  | { t: 'drain'; x: number; y: number; amount: number }
  | { t: 'bolt'; from: Pos; to: Pos }
  | { t: 'dart'; from: Pos; to: Pos; hit: boolean }
  | { t: 'burst'; x: number; y: number }
  | { t: 'shot'; from: Pos; to: Pos; hit: boolean }
  | { t: 'missile'; from: Pos; to: Pos }
  | { t: 'summon'; x: number; y: number }
  | { t: 'raise'; x: number; y: number }
  | { t: 'teleport'; id: number; from: Pos; to: Pos }
  | { t: 'warn' }
  | { t: 'spike'; x: number; y: number }
  | { t: 'shadow' }
  | { t: 'event'; kind: FeatureKind }
  | { t: 'stairs' }
  | { t: 'potion' }
  | { t: 'floor'; floor: number }
  | { t: 'death' }
  | { t: 'timestop' }
  /** Death draws near (`turns` until he rises), rises, or takes a step. */
  | { t: 'reaper'; turns: number }
  /** Endless, before Death walks: you've lingered, and he rises in `turns` unless you go. */
  | { t: 'stir'; turns: number }
  | { t: 'reaperrise'; x: number; y: number }
  | { t: 'reaperstep'; x: number; y: number }
  /** Horde: a wave pours in through the gates, or the last of one falls. */
  | { t: 'wave'; wave: number; boss: boolean; of?: number }
  /** Act II: a sleeping foe wakes; `alarm` when another's waking did it. */
  | { t: 'wake'; id: number; x: number; y: number; alarm?: boolean }
  | { t: 'wavecleared'; wave: number; bonus: number }
  /** Horde: the kill bar is full, and a relic (or the Soul Forge) is on offer. */
  | { t: 'surge' }
  | { t: 'spark'; x: number; y: number }
  | { t: 'drop'; kind: FeatureKind }
  | { t: 'magnet'; from: MagnetPull[]; x: number; y: number }
  | { t: 'toll' }
  | { t: 'ring'; x: number; y: number }
  | { t: 'fuse'; id: FusedId; from: [RelicId, RelicId] }
  /** A relic melted down at the Soul Forge. */
  | { t: 'melt'; id: RelicId }
  | { t: 'relic'; id: RelicId }
  /** A path relic went off here (for its look only: it changes nothing, and replays ignore it). */
  | { t: 'pathfx'; id: RelicId; x: number; y: number; from?: Pos; n?: number }
  /** A bone pile smashed, or a cracked wall struck (`open` once it gives way). */
  | { t: 'crumble'; x: number; y: number; what: 'bones' | 'crack'; open?: boolean }
  /** The hidden vault behind a cracked wall, emptied. */
  | { t: 'vault'; x: number; y: number }
  | { t: 'lava'; x: number; y: number };

export type Mode = 'daily' | 'endless' | 'story' | 'horde';
/** `won` ends a story chapter: its last floor is cleared. */
export type Phase = 'play' | 'choose' | 'event' | 'dead' | 'won';

export interface Offer {
  relics: RelicDef[];
  /** Story levelling: which relics on offer come as two copies (by index; missing means none). */
  doubles?: boolean[];
  /** Abyss boons, after the relics (their choice index follows on from the relics'). */
  boons: BoonId[];
  restHeal: number;
}

// ---------- Abyss boons ----------
// Deep in Endless every relic runs out. From then on the offer fills its empty places
// with boons: small upgrades that can be taken again and again (some up to a limit).

export type BoonId = 'edge' | 'ward' | 'veil' | 'candle' | 'tithe' | 'vigor' | 'mend' | 'dusk';

export interface BoonDef {
  id: BoonId;
  name: string;
  emoji: string;
  /** How many times it can be taken; 0 for no limit. */
  max: number;
  desc: string;
  /** Only in runs with the deep boons (log version 10 and later). */
  deep?: boolean;
}

export const BOONS: BoonDef[] = [
  { id: 'edge', name: 'Abyssal Edge', emoji: '⚔️', max: 0, desc: '+1 attack.' },
  { id: 'ward', name: 'Bone Ward', emoji: '🪞', max: 3, desc: 'Start each floor with one more shield: it blocks a hit.' },
  { id: 'veil', name: 'Shade Step', emoji: '🌫️', max: 5, desc: '+5% chance to dodge attacks (up to 60% in all).' },
  { id: 'candle', name: 'Grave Candle', emoji: '🕯️', max: 2, desc: 'Survive one more killing blow this run, at 1 HP.' },
  { id: 'tithe', name: 'Soul Tithe', emoji: '💀', max: 0, desc: '+25 Souls when this run ends.' },
  // The deep boons: more to choose between once the relics are long gone.
  { id: 'vigor', name: 'Grave Vigor', emoji: '❤️', max: 10, desc: '+2 max HP, and heal 2.', deep: true },
  { id: 'mend', name: 'Bloodmend', emoji: '🩸', max: 2, desc: 'Heal 1 HP for every foe you slay.', deep: true },
  { id: 'dusk', name: 'Grave Dusk', emoji: '🌘', max: 3, desc: 'Death rises 3 turns later on every floor.', deep: true },
];

export const BOON_BY_ID = Object.fromEntries(BOONS.map((b) => [b.id, b])) as Record<BoonId, BoonDef>;

/** Souls a Soul Tithe pays at the end of the run. */
export const TITHE_SOULS = 25;

export interface Feature extends Pos {
  kind: FeatureKind;
  used: boolean;
  /** A Soul Forge where a relic has been melted down already (once a forge). */
  melted?: boolean;
}

/** A tile that will be struck at the start of the foes' next turn. */
export interface Warning extends Pos {
  dmg: number;
  kind: 'plague' | 'bolt' | 'frost';
  src: string;
}

export interface RunConfig {
  hero: HeroId;
  /** Relics that can be offered this run. */
  pool: RelicId[];
  /** A Soul Forge on the floor after each boss (run log version 4 and later). */
  forge?: boolean;
  /** Early-game tuning: a heal on clearing floors 1-5, gentler early Brutes and first boss (log version 5 and later). */
  mercy?: boolean;
  /** A story chapter: which floors it spans, relics granted at the start, and who comes along. */
  story?: StoryConfig;
  /** Depth zones and secret vaults (log version 6 and later). */
  depths?: boolean;
  /** Extra max HP from buildings on the player's isle (Endless and story only; log version 7). */
  vigor?: number;
  /** Abyss boons once the relics run out (log version 8 and later). */
  boons?: boolean;
  /** Death comes for you from REAPER_FLOOR on (log version 9 and later). */
  reaper?: boolean;
  /**
   * Endless, before Death walks: linger on a floor long past what any fight needs and he rises
   * anyway; and the Leech Ring only mends while foes remain (log version 23 and later).
   */
  linger?: boolean;
  /** The deep boons, and vaults that hold boons once the relics run out (log version 10 and later). */
  deep?: boolean;
  /** Death stands in his corner from a floor's first turn, waiting, rather than appearing later (log version 11 and later). */
  lurk?: boolean;
  /** Horde: kills fill a bar, and a full bar brings a relic or the Soul Forge (log version 12 and later). */
  surge?: boolean;
  /** Horde: each wave counts as a new floor for relics, floor drops, and no Skeleton Key (log version 13 and later). */
  waves?: boolean;
  /** Horde: the Grave Magnet can turn up (log version 14 and later). */
  magnet?: boolean;
  /** Horde: the War Drum, Gravedigger's Spade and Reaper's Invitation can turn up (log version 15 and later). */
  armory?: boolean;
  /** Horde: the Whirling Skulls and Bone Quiver can turn up (log version 16 and later). */
  arsenal?: boolean;
  /** The Ranger's arrows fly over your thralls, and the bow can be lowered to step instead (log version 17 and later). */
  volley?: boolean;
  /**
   * Fairer rules (log version 18 and later): every floor can be crossed without the stairs,
   * Death's waiting square is safe to cross, Death walks on the Rogue's unseen steps, the
   * Mage's bonus grows with their attack, and the Knight's Second Wind heals a tenth of max HP.
   */
  fair?: boolean;
  /** Once the relics run out, a blood shrine or a hidden vault gives one Abyss boon instead of two (log version 19 and later). */
  lean?: boolean;
  /** The Mage's Magic Missile: waiting a turn casts one at the nearest foe in sight (log version 20 and later). */
  missile?: boolean;
  /**
   * The Hunt (log version 21, the Daily from #46): Death comes from HUNT_REAPER_FLOOR with a
   * countdown that shrinks twice as fast, and past HUNT_FROM foes grow much tougher, hit harder
   * and are more often elites, so a strong build still meets real danger and a run ends in
   * minutes, not an hour.
   */
  hunt?: boolean;
  /**
   * Endless Heat, 1 to HEAT_MAX (log version 22 and later, where the header carries it): each
   * level adds one more rule on top of the ones below it. See HEATS.
   */
  heat?: number;
  /** Retuned relics (log version 24 and later): see RETUNE_LOG_VERSION. */
  retune?: boolean;
  /** Endless relics stack past their old limits, and deep foes grow tougher (log version 25 and later): see STACK_LOG_VERSION. */
  stack?: boolean;
  /** The late-game rules (log version 26 and later; the Daily from LATE_DAILY): see LATE_LOG_VERSION. */
  late?: boolean;
  /** Relics can be melted down at the Soul Forge (log version 27 and later): see MELT_LOG_VERSION. */
  melt?: boolean;
  /** A new copy of a relic a forged one grants counts once (log version 28 and later): see GRANT_LOG_VERSION. */
  grant?: boolean;
  /** The Wraith Shroud is in the pool (log version 29 and later): see SHROUD_LOG_VERSION. */
  shroud?: boolean;
  /** Relic paths, and the path relics (log version 30 and later; Daily and Endless): see PATHS_LOG_VERSION. */
  paths?: boolean;
  /** Bone Dice stops turning up once hits are sure to triple (log version 31 and later; Daily and Endless): see DICECAP_LOG_VERSION. */
  dicecap?: boolean;
  /** Waiting on the stairs once they open takes them (log version 32 and later; Daily, Endless and the story): see DROP_LOG_VERSION. */
  drop?: boolean;
  /** The Hellfire Pact also burns a share of each foe's max health (log version 33 and later; Daily, Endless and the story): see SCORCH_LOG_VERSION. */
  scorch?: boolean;
  /** The Daily's omen: one twist for everyone (log version 34 and later, the Daily from #74): see omens.ts. */
  omen?: OmenId;
  /** The Codex shows more, and three more path relics (log version 35 and later; Daily and Endless): see FILL_LOG_VERSION. */
  fill?: boolean;
}

// ---------- Heat ----------
// Opt-in Endless difficulty for players who've outgrown it: each level stacks one more rule on
// the ones below, pays more Souls, and has its own leaderboard. Heat 1 opens at floor
// HEAT_UNLOCK_FLOOR in Endless; each next level by reaching HEAT_NEXT_FLOOR on the one before.

export interface HeatDef {
  level: number;
  name: string;
  emoji: string;
  desc: string;
}

export const HEATS: HeatDef[] = [
  { level: 1, name: 'Thick Hides', emoji: '🛡️', desc: 'Foes have a quarter more health.' },
  { level: 2, name: 'Restless Death', emoji: '💀', desc: 'Death walks from floor 100, not 150.' },
  { level: 3, name: 'Gilded Dead', emoji: '👑', desc: 'Far more foes are elites.' },
  { level: 4, name: 'Sharp Teeth', emoji: '🦷', desc: 'Foes hit 1 harder.' },
  { level: 5, name: 'Thin Blood', emoji: '🩸', desc: 'All healing is halved.' },
];
export const HEAT_MAX = HEATS.length;
/** Reaching this floor in Endless opens Heat 1. */
export const HEAT_UNLOCK_FLOOR = 150;
/** Reaching this floor on a Heat opens the next one. */
export const HEAT_NEXT_FLOOR = 100;
/** Extra Souls a run pays, per Heat level (a fifth more each). */
export const HEAT_SOULS = 0.2;
/** Where Death walks from at Heat 2 and up. */
export const HEAT_REAPER_FLOOR = 100;

/** Something the Grave Magnet pulled, and where from. */
export interface MagnetPull extends Pos {
  kind: 'potion' | 'spark' | FeatureKind;
}

export interface StoryConfig {
  start: number;
  end: number;
  gifts: number;
  /** The Crypt Hound, back on its feet at the start of every floor. */
  pet?: { hp: number; dmg: number };
  /** A friend's hero, summoned once at the start of the chapter. */
  ghost?: GhostInfo;
  /** The one boss floor in this story dungeon, and who waits there. Without it there are none.
   *  A world boss sets its own health and hit. */
  boss?: { floor: number; kind: EnemyKind; hp?: number; dmg?: number };
  /** The place this dungeon is: its look, and ground such as water or bone piles. */
  look?: ZoneId;
  /** Act II: patches of plague mist on each floor. */
  mist?: number;
  /** Act II: plague monks join the floors' foes. */
  monks?: boolean;
  /** Act II: the last floor is a hold-out, with this many waves in all before the stairs open. */
  holdout?: number;
  /** Act II: the foes are asleep and the stairs open from the start. Sneak through, or wake them. */
  sleepers?: boolean;
  /** Story levelling: what the hero has grown into over the main quests done (see storyLevel in
   *  story.ts). Extra attack and max HP, and the chance each relic on offer comes as two copies.
   *  BoneCrow420's idea, Dec 20 2026. Story runs aren't saved or replayed, so it needs no version. */
  level?: StoryLevel;
}

/** See StoryConfig.level. */
export interface StoryLevel {
  atk: number;
  hp: number;
  /** 0 to 1: the chance each relic on offer is a double. */
  double: number;
}

/** Daily runs use every relic; Endless only the unlocked ones. */
/** Every relic. `legacy` limits it to the launch set, for older runs and Daily #1. */
export function fullPool(legacy = false): RelicId[] {
  return RELICS.filter((r) => !r.endless && !r.horde && (!legacy || LEGACY_RELICS.includes(r.id))).map((r) => r.id);
}

/** An Endless pool: the base relics plus the forbidden ones the player has unlocked. */
export function basePool(unlocked: RelicId[] = [], legacy = false): RelicId[] {
  const base = fullPool(legacy).filter((id) => !UNLOCKABLE_RELICS.includes(id) || unlocked.includes(id));
  // Endless-only relics join at the end, and only once bought, so older runs replay unchanged.
  return [...base, ...ENDLESS_RELICS.filter((id) => unlocked.includes(id))];
}

/** A snapshot of the blow that ended a run, for the Deaths of Shame. */
export interface DeathInfo {
  /** What the game names as the killer ('the spikes', 'Blood Bat' and so on). */
  cause: string;
  /** The foe that struck the blow, if one did. */
  kind: EnemyKind | null;
  hpBefore: number;
  maxHp: number;
  /** Every foe on the floor was already dead. */
  cleared: boolean;
  /** The stairs were open and one step away. */
  nearStairs: boolean;
  /** Struck down by the only foe left on the floor. */
  lastFoe: boolean;
  /** A shot or spell aimed in advance, with the danger tiles shown. */
  telegraphed: boolean;
  /** The Phylactery had already saved the hero on this floor. */
  revivedHere: boolean;
  /** The foe that struck the last blow, to point it out on the board. */
  by?: number;
}

/** Something that can hurt you after your next move, if you stay where you are and it lives. */
export interface Danger {
  /** What it is, as the turn report names it ("Ghoul", "the plague mist"). */
  src: string;
  /** The foe, when it is one. */
  id?: number;
  elite?: EliteMod | null;
  /** How many times it can hit, and the damage of each after your relics. */
  hits: number;
  each: number;
}

/** What next turn can do to you: a worst case (no dodges), after shields. */
export interface DangerReport {
  dangers: Danger[];
  total: number;
  /** It could end the run: the total reaches your health and no second life is left. */
  lethal: boolean;
  /** An explosive elite beside you: slaying it costs this much, and that alone would kill you. */
  blast?: { id: number; dmg: number };
}

export interface RunStats {
  elites: number;
  bosses: Partial<Record<EnemyKind, number>>;
  spikeKills: number;
  maxKillsInTurn: number;
  maxHit: number;
  cleanFloors: number;
  maxAllies: number;
  bossAtOneHp: boolean;
  arrowKills: number;
  /** Foes the Mage's Magic Missile slew. */
  missileKills: number;
  revived: boolean;
  /** Foes slain this run, by kind (for the Bestiary). */
  kinds: Partial<Record<EnemyKind, number>>;
  /** Turns taken to reach floor 5 and floor 15 (0 until then). */
  turnsTo5: number;
  turnsTo15: number;
  /** Relics fused at the Soul Forge this run. */
  fusions: number;
  /** For hero costumes: unseen Rogue steps, attacks dodged, thralls raised, kills at 3 HP or less. */
  shadowSteps: number;
  dodges: number;
  raised: number;
  lowHpKills: number;
  /** Secret vaults found behind cracked walls. */
  vaults: number;
}

/** Under Heretic's Codex (retuned): the common relic each rare needs to work, offered once you hold the rare. */
const CODEX_FEEDS: Partial<Record<RelicId, RelicId>> = { shatter: 'frost', wildfire: 'ember', conductor: 'storm' };

const DIRS: Pos[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];
const DIRS8: Pos[] = [...DIRS, { x: 1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: -1, y: -1 }];

export const START: Pos = { x: 3, y: 6 };
const POTION_HEAL = 3;
const REST_HEAL = 4;
const MAX_ENEMIES = 9;
const MAX_THRALLS = 3;
const MAX_HP_CAP = 99;
/** The max HP cap with the retuned rules. */
const RETUNE_HP_CAP = 299;
/**
 * Below this floor, every enemy hit also deals extra damage: a growing share of your max HP, or
 * (retuned) a set amount a floor, so a big health pool is worth having.
 */
const ABYSS_FLOOR = 30;
const LOG_VERSION = 3;
/** Runs with the Soul Forge. */
const FORGE_LOG_VERSION = 4;
/** Runs with the early-game tuning. */
const MERCY_LOG_VERSION = 5;
/** Runs with depth zones and secret vaults. */
const DEPTHS_LOG_VERSION = 6;
/** Runs with isle perks: the header carries the extra max HP. */
const ISLE_LOG_VERSION = 7;
/** Runs with Abyss boons; the header always carries the isle's extra max HP (maybe 0). */
const BOONS_LOG_VERSION = 8;
/** Adds Death: from REAPER_FLOOR he rises on every floor and hunts you through the walls. */
const REAPER_LOG_VERSION = 9;
/** Adds the deep boons, and vaults that hold boons once there are no relics left. */
const DEEP_LOG_VERSION = 10;
/** Adds Death waiting in plain sight from a floor's first turn. */
const LURK_LOG_VERSION = 11;
/** Adds the Horde's kill-charged relic bar. */
const SURGE_LOG_VERSION = 12;
/** Adds the Horde's per-wave relic effects and floor drops. */
const WAVES_LOG_VERSION = 13;
/** Adds the Horde-only Grave Magnet. */
const MAGNET_LOG_VERSION = 14;
/** Adds the Horde-only War Drum, Gravedigger's Spade and Reaper's Invitation. */
const ARMORY_LOG_VERSION = 15;
/** Adds the Horde-only Whirling Skulls and Bone Quiver. */
const ARSENAL_LOG_VERSION = 16;
/**
 * Adds the Ranger's volley: arrows fly over your own thralls, and the bow can be lowered.
 * From here the version no longer implies the Horde's rules; those follow the run's mode.
 */
const VOLLEY_LOG_VERSION = 17;
/** Adds the fairer rules: see RunConfig.fair. */
const FAIR_LOG_VERSION = 18;
/** Adds the leaner deep gifts: see RunConfig.lean. */
const LEAN_LOG_VERSION = 19;
/** Adds the Mage's Magic Missile: see RunConfig.missile. */
const MISSILE_LOG_VERSION = 20;
/**
 * Adds the Hunt: see RunConfig.hunt. Only the Daily sets it; Endless runs stay at version 20,
 * so a later version must keep this rule for every run logged with it.
 */
const HUNT_LOG_VERSION = 21;
/**
 * Adds Endless Heat: the header carries one more field, the Heat level. From here the Hunt
 * follows the run's mode (the Daily's) rather than the version.
 */
const HEAT_LOG_VERSION = 22;
/**
 * Lingering (Endless): Death rises on any floor you stay on too long, and the Leech Ring stops on
 * a cleared floor. Logged with the Heat field (0 for none), so it reads like version 22.
 */
const LINGER_LOG_VERSION = 23;
/**
 * The retuned rules (log version 24, every mode; the Daily from RETUNE_DAILY): Wyrm Scale takes a
 * share of each hit, Blood Pact wakes at a quarter of max HP, chests and gifts never hand you
 * Heretic's Codex (and under it the commons your rares need can still be offered), and the
 * Votive Candle heals after the Hellfire Pact's sting. The Abyss adds a set amount a floor instead
 * of a share of max HP, max HP goes up to 299 (any more heals you), and the Sanguine Blade joins
 * the pool. Logged with the Heat field, like 23.
 */
const RETUNE_LOG_VERSION = 24;
/**
 * Endless stacking (log version 25, Endless only): relics whose effect grows with each copy have no
 * limit (see UNCAPPED_RELICS), so late offers stay real choices instead of +1 attack or Souls. Once
 * the run holds as many relics as the old limits add up to, each offer's last place is an Abyss boon. Past
 * DEEP_FOES_FROM, foes gain DEEP_FOES_HP% health and half that in damage for every floor further
 * down, so a stronger build clears faster and reaches deeper before Death. Logged like 24.
 */
const STACK_LOG_VERSION = 25;
export const DEEP_FOES_FROM = 100;
export const DEEP_FOES_HP = 5;
/**
 * The late game (log version 26: Endless, and the Daily from LATE_DAILY). Past LATE_FROM:
 * - Endless foes grow by DEEP_FOES_HP% a floor from LATE_FROM instead of DEEP_FOES_FROM;
 * - in the Daily's Hunt, foe damage grows LATE_HUNT_DMG% a floor too, so a big health pool still gets hurt;
 * - elites can be Phasing (they walk through walls, so a doorway is no fortress).
 * Everywhere: the Soul Lantern's max HP stops at LANTERN_CAP a copy (it still heals), the
 * Barbarian's Rage counts the share of health missing and holds RAGE_HOLD turns after a hit,
 * thralls hit for THRALL_SHARE% of your attack (with a tenth of your max HP as health), and
 * Miasma joins the pool. The Daily also stacks relics like Endless. Logged like 25.
 */
const LATE_LOG_VERSION = 26;
/**
 * Adds melting at the Soul Forge, once a forge (not the Horde's): give up a common, rare or
 * cursed relic you hold, and take back the max HP it gave or cost you (a Heart's 3, the Crown's 3,
 * the Glass Cannon's cut, a Soul Lantern's share of what it grew). Then pick one of up to three
 * relics of the same rarity, or keep nothing. Logged as `n` and the relic's place among
 * meltOptions() in two base-36 digits; the pick after it as a digit, or `s` to keep nothing.
 * Always comes with the late rules (version 26).
 */
const MELT_LOG_VERSION = 27;
/**
 * Fixes relic gains under a forged relic: a new copy of something a fused relic grants adds one
 * copy, where before it also added the grant again (with Eternal Flame, one Soul Lantern went
 * from 2 to 5). And a Soul Lantern only counts the max HP it really added, so melting one at the
 * cap takes back nothing it didn't give. Always comes with melting (version 27). Logged like 27.
 */
const GRANT_LOG_VERSION = 28;
/**
 * Adds the Wraith Shroud, a cursed relic offered from floor 60 (never in the Horde): walk through
 * walls, at SHROUD_TOLL% of max HP for every turn ended inside one. Always comes with version 28.
 * Logged like 28.
 */
const SHROUD_LOG_VERSION = 29;
/**
 * Relic paths (Daily and Endless, never the Horde or the story): the relics that build on each
 * other are split into five paths (SCHOOL_OF). The first relic you choose from a path puts you on
 * it; once you're on MAX_SCHOOLS of them the rest close for the run, and chests, gifts and the
 * Black Tome only ever hand out relics from no path or yours. Adds fifteen path relics (three
 * a path, the last one deep and only for its own path). Always comes with version 29.
 */
export const PATHS_LOG_VERSION = 30;
/**
 * Bone Dice (15% a copy, fused relics' copies included) stops turning up in offers, chests, gifts
 * and the Black Tome once hits are sure to deal triple damage, since another copy would add
 * nothing (BoneCrow420's idea, Dec 20 2026). Daily and Endless; always comes with version 30.
 */
export const DICECAP_LOG_VERSION = 31;
/**
 * Standing on the stairs when they open, waiting takes them, so you no longer step off and back on
 * (Spartanblues' idea, Dec 18 2026). Waiting anywhere else, or on stairs still shut, passes a turn
 * as before. Daily and Endless; always comes with version 31. The story has it too (story runs
 * aren't saved or replayed).
 */
export const DROP_LOG_VERSION = 32;
/**
 * The Hellfire Pact keeps up with deep foes: on top of 2 damage a copy, each copy also takes 1% of
 * every foe's max health as you enter a floor (bosses take half), up to SCORCH_CAP% (BoneCrow420's
 * report, Dec 21 2026: by floor 140 a flat 40 no longer dented anything). Daily and Endless; always
 * comes with version 32. The story has it too.
 */
export const SCORCH_LOG_VERSION = 33;
/** The most of a foe's max health the Hellfire Pact's sting can take (in percent). */
export const SCORCH_CAP = 25;
/**
 * Omens: the Daily's one twist, named in the log after the Heat level, so a run replays under the
 * omen it was played with (see omens.ts). Only the Daily; always comes with version 33.
 */
export const OMEN_LOG_VERSION = 34;
/** How long First Frost holds a floor's foes. */
const FROST_TURNS = 2;
/**
 * Heretic's Codex never runs an offer dry, and the Storm and Frost paths fill out (Frikaleet's
 * feedback, Jan 2 2027: with both, the Codex had 5 relics left to show by floor 27). The Codex now
 * always shows the commons of your own paths, and once it has fewer than CODEX_ROOM different
 * relics to show, every other common comes back too, no likelier than a rare. Adds the Leyden Jar,
 * Stormglass and Rime Cloak. Daily and Endless; always comes with version 33, and the log carries
 * the omen's place (empty when there is none).
 */
export const FILL_LOG_VERSION = 35;
export const CODEX_ROOM = 10;
/** Each Bone Dice adds this much to the chance of a triple hit. */
export const DICE_CHANCE = 0.15;
export const LATE_FROM = 60;
export const LATE_HUNT_DMG = 4;
/** Late rules: past LATE_FROM foe health compounds, in thousandths a floor (Endless; the Daily's Hunt). */
export const LATE_GROWTH = 25;
export const LATE_HUNT_GROWTH = 20;

const compounded = new Map<number, number>();
/** (1 + perMille/1000)^n, in thousandths, built up a whole number at a time so every browser gets the same answer. */
export function compound(perMille: number, n: number): number {
  const key = perMille * 100000 + n;
  let m = compounded.get(key);
  if (m === undefined) {
    m = 1000;
    for (let i = 0; i < n; i++) m += Math.floor((m * perMille) / 1000);
    compounded.set(key, m);
  }
  return m;
}
export const LANTERN_CAP = 30;
export const RAGE_HOLD = 3;
export const THRALL_SHARE = 20;
/** Miasma: each hit you land splashes this share (per copy) of its damage on every other foe. */
export const MIASMA_SHARE = 5;
/** Foes that walk to you on foot, and so can be Phasing. */
const WALKERS: EnemyKind[] = ['ghoul', 'brute', 'drowned', 'boneknight', 'monk'];
/** Turns on a floor before Death comes for a lingerer, before his own floors (99.9% of floors take fewer). */
export const LINGER_TURNS = 60;
export const LINGER_BOSS_TURNS = 80;
/** The countdown shows this many turns before he rises. */
export const LINGER_WARN = 10;
/** The Hunt: Death walks from this floor, and foes grow much tougher past HUNT_FROM. */
export const HUNT_REAPER_FLOOR = 60;
export const HUNT_FROM = 30;
/** The Magic Missile: how far it reaches, and how many turns between casts. */
export const MISSILE_RANGE = 4;
export const MISSILE_GAP = 2;
export const REAPER_FLOOR = 150;

// ---------- Horde ----------
// One arena, the same for everyone each day. Waves pour in through its edges, faster
// when you clear them quickly; kills on turn after turn build a multiplier for the score.

/** Turns between waves (a cleared arena brings the next one sooner). */
export const HORDE_GAP = 10;
/** Every so many waves, a relic (or boon) to choose. */
export const HORDE_GIFT_EVERY = 2;
/** Death joins from this wave, and stays. */
export const HORDE_DEATH_WAVE = 25;
/** Act II: the plague mist bites on every this-many-th turn in a row you end in it. */
export const MIST_BITE = 3;
/** How far the Bell-Ringer's toll blows the mist back. */
const MIST_TOLL_REACH = 2;
/** Story and world bosses act this many times after a freeze before frost works on them again. */
const BOSS_THAW = 3;
/** With the Reaper's Invitation, Death comes this much sooner, and points are worth this much more. */
export const INVITATION_DEATH_WAVE = 15;
const INVITATION_RATE = 1.5;
/** The highest score multiplier. */
export const HORDE_MAX_MULT = 5;
/** Kills to fill the bar the first time; each fill asks for a few more (up to the cap). */
export const SURGE_FIRST = 4;
export const SURGE_STEP = 2;
export const SURGE_MAX = 30;
/** Whirling Skulls: the ring two steps out, clockwise from the top left, and how hard and fast they sweep it. */
export const ORBIT_RING: Pos[] = [
  ...[-2, -1, 0, 1, 2].map((x) => ({ x, y: -2 })),
  ...[-1, 0, 1, 2].map((y) => ({ x: 2, y })),
  ...[1, 0, -1, -2].map((x) => ({ x, y: 2 })),
  ...[1, 0, -1].map((y) => ({ x: -2, y })),
];
const ORBIT_SPEED = 2;
const ORBIT_DMG = 2;
/** Bone Quiver: every direction a dart can fly, its reach and its bite. */
const ALL_DIRS: Pos[] = [{ x: 0, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 1 }, { x: -1, y: 0 }, { x: -1, y: -1 }];
const DART_RANGE = 5;
const DART_DMG = 2;
/** Surge charge from a spark an elite or boss leaves behind. */
export const HORDE_SPARK = 3;
/** The chance a held wave leaves a chest, shrine or fountain in the arena. */
const HORDE_DROP_CHANCE = 0.4;
/** Turns on a floor before Death rises: plenty at first, one fewer every 4 floors, none from floor 250. */
export function reaperDelay(floor: number, hunt = false, from = REAPER_FLOOR): number {
  // In the Hunt he comes from floor 60, and one turn sooner every 2 floors (none left by floor 110).
  if (hunt) return Math.max(0, 25 - Math.floor((floor - HUNT_REAPER_FLOOR) / 2));
  return Math.max(0, 25 - Math.floor((floor - from) / 4));
}
/** One input character per Soul Forge option. */
const FORGE_KEYS = 'bcdefghijklm';
const BOW_RANGE = 3;

export class Game {
  readonly mode: Mode;
  readonly seed: number;
  readonly dailyNo: number;
  readonly config: RunConfig;

  floor = 0;
  walls: boolean[] = [];
  spikes: boolean[] = [];
  /** Depth-zone ground: shallow water, lava, and bone piles (which block like walls). */
  water: boolean[] = [];
  lava: boolean[] = [];
  bones: boolean[] = [];
  /** Act II: plague mist. Hides foes inside it, and hurts you if you linger. */
  mist: boolean[] = [];
  /** Turns in a row you have ended in the mist. */
  private mistTurns = 0;
  /** Act II: a hold-out floor's progress, the wave under way and how many in all. */
  holdout: { wave: number; of: number } | null = null;
  /** A cracked wall with a vault behind it, and how many more blows it takes. */
  secret: (Pos & { hp: number }) | null = null;
  /** The opened vault's treasure, waiting to be picked up. */
  vault: Pos | null = null;
  /** Bumped whenever the ground changes mid-floor, so the board is redrawn. */
  terrain = 0;
  stairs: Pos = { x: 3, y: 0 };
  stairsOpen = false;
  potion: Pos | null = null;
  /** Horde: sparks dropped by elites and bosses; each one tops up the surge bar. */
  sparks: Pos[] = [];
  feature: Feature | null = null;
  /** Horde: a chest or fountain on the arena floor, set aside while the Soul Forge is open. */
  private stashedFeature: Feature | null = null;
  warnings: Warning[] = [];
  enemies: Enemy[] = [];
  player = { x: START.x, y: START.y, hp: 10, maxHp: 10 };
  relics: Partial<Record<RelicId, number>> = {};
  /** Relics in the order taken, for the share card. */
  relicLog: RelicId[] = [];
  /** Abyss boons taken, by kind. */
  boons: Record<BoonId, number> = { edge: 0, ward: 0, veil: 0, candle: 0, tithe: 0, vigor: 0, mend: 0, dusk: 0 };
  /** Grave Candles already burnt. */
  private candlesUsed = 0;
  phase: Phase = 'play';
  offer: Offer | null = null;
  kills = 0;
  turns = 0;
  killedBy = '';
  /** Horde: the wave under way, turns until the next, the score, and the run of turns with a kill. */
  horde = { wave: 0, next: 2, score: 0, chain: 0, idle: 0, bestMult: 1, cleared: true, charge: 0, need: SURGE_FIRST, level: 0, untouched: false, deathWaves: 0 };
  /** Death, once he has risen on this floor (he can't be hurt), and the turns until he rises. */
  reaper: { x: number; y: number; frozen: number; waiting?: boolean } | null = null;
  reaperIn = 0;
  /** How the run ended (null while it goes on). */
  deathInfo: DeathInfo | null = null;
  /** Set while an aimed shot or spell lands, for the Deaths of Shame. */
  private telegraphed = false;
  /** The floor the Phylactery last brought the hero back on. */
  private revivedOn = 0;
  /** Relic paths: the paths this run follows, in the order it took them. */
  schools: School[] = [];
  /** Phoenix Feather: spent until the next boss floor. */
  private phoenixUsed = false;
  /** The Phoenix Feather is held and hasn't burned yet this stretch (for its look). */
  get phoenixReady(): boolean {
    return this.r('phoenix') > 0 && !this.phoenixUsed;
  }
  /** The next blow brings the Thunder Maul down (for its look). */
  /** Attacks made toward the next Thunder Maul strike (0 when the maul isn't held). */
  get maulCharge(): number {
    return this.r('maul') ? this.attacks % MAUL_EVERY : 0;
  }
  get maulReady(): boolean {
    return this.r('maul') > 0 && (this.attacks + 1) % MAUL_EVERY === 0;
  }
  /** Crimson Rose: HP of blood shield that soaks hits before your HP. */
  bloodShield = 0;
  /** Spite: damage your next attack adds. */
  spiteCharge = 0;
  /** Leyden Jar: charges stored by walking, let out by your next attack. */
  jarCharge = 0;
  stats: RunStats = {
    elites: 0, bosses: {}, spikeKills: 0, maxKillsInTurn: 0, maxHit: 0, cleanFloors: 0, maxAllies: 0, bossAtOneHp: false,
    arrowKills: 0, missileKills: 0, revived: false, turnsTo5: 0, turnsTo15: 0, kinds: {}, fusions: 0, shadowSteps: 0, dodges: 0, raised: 0, lowHpKills: 0, vaults: 0,
  };
  /**
   * Every input, in order: U/D/L/R moves, W waits, 0-3 relic picks, r rests,
   * a/x accept or leave a floor event. With `header()` it replays the run exactly.
   */
  log = '';
  /** Relic offers rerolled this run (each costs more Souls than the last), and how often the offer on screen has been. */
  rerolls = 0;
  private offerRolls = 0;
  /** The Ranger's bow is lowered: moving toward a foe steps instead of shooting. */
  bowDown = false;
  events: GameEvent[] = [];

  private harvestBonus = 0;
  private shieldCharges = 0;
  /** Hits the Mirror Shield (and its kin) will still block this floor. */
  get wards(): number {
    return this.shieldCharges;
  }
  private phylacteryUsed = false;
  /** Late rules: max HP the Soul Lantern has added so far (it stops at LANTERN_CAP a copy). */
  private lanternHp = 0;
  /** Max HP each Glass Cannon took when it was picked up, so melting one gives it back. */
  private glassCuts: number[] = [];
  /** The relics on offer after a melt, while one is being chosen. */
  meltOffer: RelicDef[] | null = null;
  /** The base-36 digits of a melt read so far from the log (after its `n`). */
  private meltDigits: string | null = null;
  /** Late rules: the Barbarian's Rage held after a hit (the share of health missing, and turns left). */
  private rageHold = { share: 0, turns: 0 };
  private nextId = 1;
  private steps = 0;
  /** The turn the Mage last cast a Magic Missile. */
  private lastMissile = -99;
  private attacks = 0;
  private killsThisTurn = 0;
  private hurtThisFloor = false;
  private combat: Rng;
  /** Base relic counts granted by fused relics. */
  private boost: Partial<Record<RelicId, number>> = {};

  constructor(mode: Mode, seed: number, dailyNo = 0, config: RunConfig = { hero: 'knight', pool: fullPool() }) {
    this.mode = mode;
    this.seed = seed;
    this.dailyNo = dailyNo;
    // Relics that came with the retune (the Sanguine Blade) only exist under its rules, so older runs keep their offers.
    const pool = config.pool.filter((id) => (!RELIC_BY_ID[id]?.retune || config.retune) && (!RELIC_BY_ID[id]?.late || config.late) && (!RELIC_BY_ID[id]?.shroud || config.shroud) && (!RELIC_BY_ID[id]?.paths || config.paths) && (!RELIC_BY_ID[id]?.fill || config.fill));
    this.config = pool.length === config.pool.length ? config : { ...config, pool };
    this.combat = mulberry32(hashSeed(seed, 'combat'));
    const hp = HERO_BY_ID[config.hero].hp + (config.vigor ?? 0) + (config.story?.level?.hp ?? 0) + (config.omen === 'cursedbargains' ? 5 : 0);
    this.player.hp = this.player.maxHp = hp;
    const story = config.story;
    if (story) {
      // Mentors send you off with a few relics, so later chapters can start deeper.
      for (let i = 0; i < story.gifts; i++) {
        const giftable = (r: RelicDef) => r.rarity === 'common' || r.rarity === 'rare';
        let gift = this.randomRelic(mulberry32(hashSeed(seed, 'gift', i)), giftable);
        // The Sanguine Blade bleeds you 2 HP a swing, and a story chapter deals the same gifts on
        // every try, so Vespers handed it out every time and players couldn't put it down
        // (Blodskaal, Dec 20 2026). A mentor wouldn't give it: draw again. (Only the story deals
        // gifts, and story runs aren't saved or replayed, so this changes no kept run.)
        if (gift?.id === 'sanguine') gift = this.randomRelic(mulberry32(hashSeed(seed, 'gift', i, 'again')), (r) => giftable(r) && r.id !== 'sanguine');
        if (gift) this.addRelic(gift.id);
      }
      this.enterFloor(story.start);
      if (story.ghost) this.summonGhost(story.ghost);
    } else {
      this.enterFloor(1);
      if (mode === 'horde') this.openArena();
    }
  }

  // ---------- queries ----------

  /** How many of a relic the player effectively holds, counting what fused relics grant. */
  r(id: RelicId): number {
    return (this.relics[id] ?? 0) + (this.boost[id] ?? 0);
  }

  /** What the Hellfire Pact's copies deal to a foe as you enter a floor (SCORCH_LOG_VERSION adds a share of its max health). */
  hellfireSting(e: { kind: EnemyKind; maxHp: number }, copies: number): number {
    if (!this.config.scorch) return copies * 2;
    const pct = Math.min(copies, SCORCH_CAP);
    return copies * 2 + Math.floor((e.maxHp * pct) / (isBoss(e) ? 200 : 100));
  }

  /** Whether Bone Dice (its copies, and fused relics') already make every hit triple. */
  diceSure(): boolean {
    return DICE_CHANCE * this.r('dice') >= 1 - 1e-9;
  }

  /** How many copies of a relic the player actually holds. */
  own(id: RelicId): number {
    return this.relics[id] ?? 0;
  }

  get hero(): HeroId {
    return this.config.hero;
  }

  get atk(): number {
    let atk = 1 + (this.config.story?.level?.atk ?? 0) + (this.config.omen === 'bloodmoon' ? 1 : 0) + this.r('whetstone') + 2 * this.r('crown') + 4 * this.r('glass') + this.harvestBonus + this.boons.edge;
    const missing = this.player.maxHp - this.player.hp;
    if (this.hero === 'barbarian') atk += this.rage(atk, missing);
    if (this.hero === 'mage') atk += 2;
    if (this.r('idol') && this.player.hp * 2 <= this.player.maxHp) atk += this.r('idol');
    atk += this.sanguineEdge();
    // With the fairer rules the Glass Cannon grows: one more for every 4 attack.
    if (this.hero === 'mage' && this.config.fair) atk += Math.floor(atk / 4);
    return atk;
  }

  /**
   * The Barbarian's Rage: a third of the health missing, or (late rules) the attack times the share
   * of health missing when that's more, held at its height for RAGE_HOLD turns after a hit.
   */
  private rage(atk: number, missing: number): number {
    const flat = Math.floor(missing / 3);
    if (!this.config.late) return flat;
    const share = Math.max(missing / this.player.maxHp, this.rageHold.turns > 0 ? this.rageHold.share : 0);
    return Math.max(flat, Math.floor(atk * share));
  }

  /** The Knight's Second Wind: 1 HP, or with the fairer rules a tenth of max HP (at least 1). */
  private secondWind(): number {
    return this.config.fair ? Math.max(1, Math.floor(this.player.maxHp / 10)) : 1;
  }

  get shield(): number {
    return this.shieldCharges;
  }

  /** Rogue only: the next step will be taken unseen. */
  get shadowReady(): boolean {
    return this.hero === 'rogue' && (this.steps + 1) % 3 === 0;
  }

  isWall(x: number, y: number): boolean {
    return this.walls[y * W + x] || this.bones[y * W + x] === true;
  }

  isWater(x: number, y: number): boolean {
    return this.water[y * W + x] === true;
  }

  isLava(x: number, y: number): boolean {
    return this.lava[y * W + x] === true;
  }

  /** The depth zone this floor belongs to (always, for the look; its rules need `config.depths`). */
  get zone(): ZoneAt {
    const look = this.config.story?.look;
    if (look) return { def: ZONES[look], tier: 1, start: this.config.story!.start, title: ZONES[look].name };
    return zoneAt(this.lookFloor);
  }

  /** The floor the arena looks like. The Horde stays in one room while its foes grow tougher. */
  get lookFloor(): number {
    return this.mode === 'horde' ? 1 : this.floor;
  }

  isSpike(x: number, y: number): boolean {
    return this.spikes[y * W + x];
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < W && y < H;
  }

  /** A living foe (not a thrall) on this tile. */
  enemyAt(x: number, y: number): Enemy | undefined {
    return this.enemies.find((e) => !e.dead && !e.ally && e.x === x && e.y === y);
  }

  /** Any living unit, friend or foe, on this tile. */
  unitAt(x: number, y: number): Enemy | undefined {
    return this.enemies.find((e) => !e.dead && e.x === x && e.y === y);
  }

  /** Living foes. */
  get alive(): Enemy[] {
    return this.enemies.filter((e) => !e.dead && !e.ally);
  }

  get allies(): Enemy[] {
    return this.enemies.filter((e) => !e.dead && e.ally);
  }

  /** True once the player has died. (A method so checks after side effects aren't narrowed away.) */
  isOver(): boolean {
    return this.phase === 'dead';
  }

  isBossFloor(f = this.floor): boolean {
    // The Horde's depth only sets how tough its waves are; bosses come with every fifth wave.
    if (this.mode === 'horde') return false;
    const story = this.config.story;
    if (story) return story.boss?.floor === f;
    return f % 5 === 0;
  }

  /** Prefix for the input log that records how the run was set up. */
  header(): string {
    const unlocked = UNLOCKABLE_RELICS.filter((id) => this.config.pool.includes(id));
    // Pools without any post-launch relic are logged as version 2 so they replay with the launch set.
    if (this.config.fill && this.config.scorch) return `#${FILL_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|${this.config.heat ?? 0}|${this.config.omen ?? ''}|`;
    if (this.config.omen && this.config.scorch) return `#${OMEN_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|${this.config.heat ?? 0}|${this.config.omen}|`;
    if (this.config.scorch && this.config.drop && this.config.dicecap) return `#${SCORCH_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|${this.config.heat ?? 0}|`;
    if (this.config.drop && this.config.dicecap) return `#${DROP_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|${this.config.heat ?? 0}|`;
    if (this.config.dicecap) return `#${DICECAP_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|${this.config.heat ?? 0}|`;
    if (this.config.paths) return `#${PATHS_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|${this.config.heat ?? 0}|`;
    if (this.config.shroud) return `#${SHROUD_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|${this.config.heat ?? 0}|`;
    if (this.config.grant) return `#${GRANT_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|${this.config.heat ?? 0}|`;
    if (this.config.melt) return `#${MELT_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|${this.config.heat ?? 0}|`;
    if (this.config.late) return `#${LATE_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|${this.config.heat ?? 0}|`;
    if (this.config.stack) return `#${STACK_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|${this.config.heat ?? 0}|`;
    if (this.config.retune) return `#${RETUNE_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|${this.config.heat ?? 0}|`;
    if (this.config.linger) return `#${LINGER_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|${this.config.heat ?? 0}|`;
    if (this.config.heat) return `#${HEAT_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|${this.config.heat}|`;
    if (this.config.hunt) return `#${HUNT_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|`;
    if (this.config.missile) return `#${MISSILE_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|`;
    if (this.config.lean) return `#${LEAN_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|`;
    if (this.config.fair) return `#${FAIR_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|`;
    if (this.config.volley) return `#${VOLLEY_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|`;
    if (this.config.arsenal) return `#${ARSENAL_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|`;
    if (this.config.armory) return `#${ARMORY_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|`;
    if (this.config.magnet) return `#${MAGNET_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|`;
    if (this.config.waves) return `#${WAVES_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|`;
    if (this.config.surge) return `#${SURGE_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|`;
    if (this.config.lurk) return `#${LURK_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|`;
    if (this.config.deep) return `#${DEEP_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|`;
    if (this.config.reaper) return `#${REAPER_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|`;
    if (this.config.boons) return `#${BOONS_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor ?? 0}|`;
    if (this.config.vigor) return `#${ISLE_LOG_VERSION}|${this.config.hero}|${unlocked.join(',')}|${this.config.vigor}|`;
    const version = this.config.depths ? DEPTHS_LOG_VERSION : this.config.mercy ? MERCY_LOG_VERSION : this.config.forge ? FORGE_LOG_VERSION : this.config.pool.some((id) => !LEGACY_RELICS.includes(id)) ? LOG_VERSION : 2;
    return `#${version}|${this.config.hero}|${unlocked.join(',')}|`;
  }

  // ---------- floor generation ----------

  private enterFloor(floor: number) {
    this.floor = floor;
    this.reaper = null;
    const lingering = this.lingerFloor();
    this.reaperIn = this.reaperDue() ? (lingering ? (this.isBossFloor() ? LINGER_BOSS_TURNS : LINGER_TURNS) : reaperDelay(floor, this.config.hunt, this.reaperFloor())) + 3 * this.boons.dusk : 0;
    if (this.reaperDue() && !lingering) this.events.push({ t: 'reaper', turns: this.reaperIn });
    // He's there from the start, waiting in the corner farthest from where you arrive (on his own floors).
    if (this.reaperDue() && !lingering && this.config.lurk) this.reaper = { ...this.farCorner(), frozen: 0, waiting: this.reaperIn > 0 };
    const rng = mulberry32(hashSeed(this.seed, 'floor', floor));
    this.generateLayout(rng);
    const thralls = this.allies;
    this.enemies = [];
    this.spikes = new Array(W * H).fill(false);
    this.potion = null;
    this.feature = null;
    this.warnings = [];
    this.water = [];
    this.lava = [];
    this.bones = [];
    this.mist = new Array(W * H).fill(false);
    this.mistTurns = 0;
    this.holdout = null;
    this.secret = null;
    this.vault = null;
    this.spawnEnemies(rng);
    this.placeTraps(rng);
    if (!this.isBossFloor() && floor > 1 && rng() < 0.4 && this.config.omen !== 'drywells') {
      const spot = this.randomFreeTile(rng, 2);
      if (spot) this.potion = spot;
    }
    // (Dry Wells: more floors have something on them, and it's a chest twice as often)
    const dry = this.config.omen === 'drywells';
    if (!this.isBossFloor() && floor > 1 && rng() < (dry ? 0.5 : 0.35)) {
      const kind = weightedPick(rng, ['shrine', 'chest', 'fountain'] as FeatureKind[], (k) => (k === 'fountain' ? 2 : k === 'chest' && dry ? 8 : 4));
      const spot = this.randomFreeTile(rng, 2);
      if (spot) this.feature = { ...spot, kind, used: false };
    }
    // The Soul Forge waits on the floor after each boss, in place of any other feature.
    // (Hot Forge: and again two floors later, from floor 3)
    if (this.config.forge && ((floor > 5 && floor % 5 === 1) || (this.config.omen === 'hotforge' && floor % 5 === 3))) {
      this.feature = null;
      const spot = this.randomFreeTile(mulberry32(hashSeed(this.seed, 'forge', floor)), 2);
      if (spot) this.feature = { ...spot, kind: 'forge', used: false };
    }
    // Zone ground and secret vaults draw on their own seeds, so the rest of the floor is as it was.
    if (this.config.depths || this.config.story?.look) this.placeZoneGround();
    if (this.config.depths) this.placeSecret();
    const story = this.config.story;
    if (story?.mist) this.placeMist(story.mist);
    this.player.x = START.x;
    this.player.y = START.y;
    this.placeThralls(thralls);
    if (this.config.story?.pet && !thralls.some((t) => t.kind === 'hound')) this.callHound();
    this.stairsOpen = false;
    // Act II's dormitory: everyone is asleep, and the way down is open if you can reach it.
    if (story?.sleepers && !this.isBossFloor()) {
      for (const e of this.enemies) if (!e.ally) e.asleep = true;
      this.stairsOpen = true;
    }
    if (this.config.omen === 'firstfrost') for (const e of this.alive) e.frozen = Math.max(e.frozen, FROST_TURNS);
    this.harvestBonus = 0;
    this.hurtThisFloor = false;
    this.shieldCharges = this.r('mirror') + this.boons.ward;
    this.events.push({ t: 'floor', floor });
    // Act II's Vespers: the last floor's foes are the first wave of several.
    if (story?.holdout && floor === story.end) {
      this.holdout = { wave: 1, of: story.holdout };
      this.events.push({ t: 'wave', wave: 1, boss: false, of: story.holdout });
    }
    if (floor === 5 && !this.stats.turnsTo5) this.stats.turnsTo5 = this.turns;
    if (floor === 15 && !this.stats.turnsTo15) this.stats.turnsTo15 = this.turns;

    if (this.r('vheart') && this.isBossFloor()) this.phylacteryUsed = false;
    if (this.isBossFloor()) this.phoenixUsed = false;
    if (this.hero === 'knight' && floor > 1) this.heal(this.secondWind());
    const candle = this.r('candle');
    // Retuned: the candle heals after the Hellfire Pact's sting (below), so it makes it good.
    if (candle && !this.config.retune) this.heal(candle * 2);
    if (this.r('tome') && floor % 3 === 0) {
      const gift = this.randomRelic(mulberry32(hashSeed(this.seed, 'tome', floor)), () => true);
      if (gift) this.addRelic(gift.id);
    }
    const hell = this.r('hellfire');
    if (hell) {
      for (const e of this.alive) this.damageEnemy(e, this.hellfireSting(e, hell), 'hellfire');
      if (this.player.hp > 1) {
        this.player.hp -= 1;
        this.events.push({ t: 'hurt', amount: 1, src: 'your Hellfire Pact', cost: true });
      }
      this.checkCleared();
    }
    if (candle && this.config.retune) this.heal(candle * 2);
  }

  /** Replace the floor with a hand-made scene. Used by the How to play demos. */
  stage(scene: {
    player: Pos;
    enemies: { kind: EnemyKind; x: number; y: number; elite?: EliteMod; hp?: number }[];
    walls?: Pos[];
    stairs?: Pos;
    potion?: Pos;
    hp?: number;
    feature?: Pos & { kind: FeatureKind };
  }) {
    this.floor = 1;
    this.walls = new Array(W * H).fill(false);
    for (const w of scene.walls ?? []) this.walls[w.y * W + w.x] = true;
    this.spikes = new Array(W * H).fill(false);
    this.water = [];
    this.lava = [];
    this.bones = [];
    this.secret = null;
    this.vault = null;
    this.potion = scene.potion ?? null;
    this.feature = scene.feature ? { ...scene.feature, used: false } : null;
    this.warnings = [];
    this.enemies = [];
    for (const e of scene.enemies) {
      const made = this.makeEnemy(e.kind, e.x, e.y);
      if (e.elite) this.makeElite(made, e.elite);
      if (e.hp) made.hp = made.maxHp = e.hp;
    }
    this.stairs = scene.stairs ?? { x: 3, y: 0 };
    this.stairsOpen = false;
    this.player.x = scene.player.x;
    this.player.y = scene.player.y;
    if (scene.hp) this.player.hp = this.player.maxHp = scene.hp;
    this.phase = 'play';
    this.events = [];
  }

  private generateLayout(rng: Rng) {
    for (let attempt = 0; attempt < 200; attempt++) {
      this.walls = new Array(W * H).fill(false);
      this.stairs = { x: randInt(rng, 1, W - 2), y: randInt(rng, 0, 1) };
      const count = randInt(rng, 4, 9);
      const mirror = rng() < 0.5;
      for (let i = 0; i < count; i++) {
        const x = randInt(rng, 0, W - 1);
        const y = randInt(rng, 1, H - 2);
        this.walls[y * W + x] = true;
        if (mirror) this.walls[y * W + (W - 1 - x)] = true;
      }
      this.walls[START.y * W + START.x] = false;
      this.walls[this.stairs.y * W + this.stairs.x] = false;
      if (this.allFloorConnected()) return;
    }
    this.walls = new Array(W * H).fill(false);
  }

  private allFloorConnected(): boolean {
    // With the fairer rules no tile may be reachable only across the stairs, which end the floor once open.
    const s = this.stairs.y * W + this.stairs.x;
    const blockStairs = Boolean(this.config.fair) && !this.walls[s];
    if (blockStairs) this.walls[s] = true;
    const dist = this.distanceMap(START, false);
    if (blockStairs) this.walls[s] = false;
    for (let i = 0; i < W * H; i++) {
      if (i === s && blockStairs) continue;
      if (!this.walls[i] && !this.bones[i] && dist[i] < 0) return false;
    }
    // The stairs themselves must still be reachable from a tile beside them.
    if (blockStairs && !DIRS.some((d) => this.inBounds(this.stairs.x + d.x, this.stairs.y + d.y) && dist[(this.stairs.y + d.y) * W + this.stairs.x + d.x] >= 0)) return false;
    return true;
  }

  private spawnEnemies(rng: Rng) {
    const f = this.floor;
    if (this.isBossFloor()) {
      const story = this.config.story;
      // Story bosses can wait on any floor; they grow a little tougher the deeper it is.
      const tier = story ? Math.max(1, Math.round(f / 5)) : f / 5;
      const kind: EnemyKind = story?.boss?.kind ?? (['boss', 'abbot', 'lich'] as EnemyKind[])[(tier - 1) % 3];
      const cycle = story ? 0 : Math.floor((tier - 1) / 3);
      const spot = { x: 3, y: 1 };
      this.walls[spot.y * W + spot.x] = false;
      const boss = this.makeEnemy(kind, spot.x, spot.y);
      boss.maxHp = boss.hp = ENEMY_INFO[kind].hp + 12 * cycle + 4 * cycle * cycle + (story ? 2 * Math.max(0, f - 5) : 0);
      boss.dmg = ENEMY_INFO[kind].dmg + cycle + (story ? Math.floor(Math.max(0, f - 5) / 3) : 0);
      if (story?.boss?.hp) boss.maxHp = boss.hp = story.boss.hp;
      if (story?.boss?.dmg) boss.dmg = story.boss.dmg;
      // Heat 1 and 4 reach the bosses too.
      if (this.heatAt(1) || this.config.omen === 'firstfrost') boss.maxHp = boss.hp += Math.floor(boss.hp / 4);
      if (this.heatAt(4) || this.config.omen === 'bloodmoon') boss.dmg += 1;
      for (let i = 0; i < Math.min(tier, 4); i++) {
        const s = this.randomFreeTile(rng, 3);
        if (s) this.makeEnemy(i % 2 ? 'archer' : 'ghoul', s.x, s.y);
      }
      return;
    }
    const roster: { kind: EnemyKind; from: number; w: number }[] = [
      { kind: 'ghoul', from: 1, w: 10 },
      { kind: 'bat', from: 1, w: 7 },
      { kind: 'archer', from: 2, w: 6 },
      { kind: 'brute', from: this.config.mercy ? 4 : 3, w: 4 },
      { kind: 'wraith', from: 4, w: 5 },
    ];
    // Each deep zone has a resident.
    if (this.config.depths) {
      const resident: Partial<Record<string, EnemyKind>> = { flooded: 'drowned', ossuary: 'boneknight', burning: 'imp', abyss: 'voideye' };
      const kind = resident[this.zone.def.id];
      if (kind) roster.push({ kind, from: 1, w: 8 });
    }
    if (this.config.story?.monks) roster.push({ kind: 'monk', from: 1, w: 14 });
    const pool = roster.filter((p) => f >= p.from);
    // (Crowded Graves: one more from the start, two from floor 4, and room for more of them)
    const count = this.config.omen === 'crowdedgraves' ? Math.min(MAX_ENEMIES + 1, (f >= 4 ? 4 : 3) + Math.floor(f / 2)) : Math.min(MAX_ENEMIES - 1, 2 + Math.floor(f / 2));
    // In the Hunt, past floor 30 more and more of them are elites.
    let eliteChance = this.config.hunt && f > HUNT_FROM ? Math.min(0.8, 0.35 + 0.015 * (f - HUNT_FROM)) : f >= 3 ? Math.min(0.35, 0.06 + 0.025 * f) : 0;
    // Heat 3: far more of them are elites.
    if (this.heatAt(3) && f >= 3) eliteChance = Math.min(0.65, eliteChance + 0.15);
    if (this.config.omen === 'elitecourt') eliteChance = Math.min(0.9, eliteChance * 2);
    for (let i = 0; i < count; i++) {
      const spot = this.randomFreeTile(rng, 3);
      if (!spot) break;
      const kind = weightedPick(rng, pool, (p) => p.w).kind;
      const e = this.makeEnemy(kind, spot.x, spot.y);
      if (rng() < eliteChance) this.makeElite(e, this.pickElite(rng, e));
    }
  }

  /** An elite's power. Late rules, past LATE_FROM: walkers can be Phasing too. */
  private pickElite(rng: Rng, e: Enemy): EliteMod {
    const late = this.config.late && this.mode !== 'horde' && this.floor > LATE_FROM;
    const mods: EliteMod[] = late ? [...ELITE_MODS, 'phasing'] : ELITE_MODS;
    const mod = mods[Math.floor(rng() * mods.length)];
    return mod === 'phasing' && !WALKERS.includes(e.kind) ? 'swift' : mod;
  }

  /** Whether a foe walks through walls: the Wraith, and Phasing elites. */
  private ghostly(e: Enemy): boolean {
    return e.kind === 'wraith' || e.elite === 'phasing';
  }

  private makeElite(e: Enemy, mod: EliteMod) {
    e.elite = mod;
    e.hp += 1;
    e.maxHp += 1;
    if (mod === 'shielded') e.shield = 1;
  }

  private placeTraps(rng: Rng) {
    if (this.floor < 2 || this.isBossFloor()) return;
    const count = Math.min(3, randInt(rng, 0, 1 + Math.floor(this.floor / 4)));
    for (let i = 0; i < count; i++) {
      const spot = this.randomFreeTile(rng, 2);
      if (spot) this.spikes[spot.y * W + spot.x] = true;
    }
  }

  /** Open ground for zone tiles: not the start, the stairs, a unit, a pickup or a trap. */
  private groundFree(x: number, y: number, nearStart = 2): boolean {
    if (this.isWall(x, y) || this.isSpike(x, y) || this.isWater(x, y) || this.isLava(x, y)) return false;
    if (Math.abs(x - START.x) + Math.abs(y - START.y) < nearStart) return false;
    if (Math.abs(x - this.stairs.x) + Math.abs(y - this.stairs.y) < 1) return false;
    if (this.unitAt(x, y)) return false;
    if (this.potion && this.potion.x === x && this.potion.y === y) return false;
    if (this.feature && this.feature.x === x && this.feature.y === y) return false;
    return true;
  }

  /** Water pools, bone piles or lava, by zone. The Crypt and the Abyss keep plain ground. */
  private placeZoneGround() {
    const zone = this.zone;
    if (this.isBossFloor() && zone.def.id !== 'flooded') return;
    const rng = mulberry32(hashSeed(this.seed, 'zone', this.floor));
    const tiles: Pos[] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) tiles.push({ x, y });
    const pick = (ok: (p: Pos) => boolean) => {
      const options = tiles.filter(ok);
      return options.length ? options[Math.floor(rng() * options.length)] : null;
    };
    if (zone.def.id === 'flooded' || zone.def.id === 'well') {
      // One or two pools that spread out a few tiles.
      const pools = randInt(rng, 1, 2);
      for (let p = 0; p < pools; p++) {
        let at = pick((t) => this.groundFree(t.x, t.y, 1));
        for (let n = randInt(rng, 3, 5); at && n > 0; n--) {
          this.water[at.y * W + at.x] = true;
          const from: Pos = at;
          at = pick((t) => Math.abs(t.x - from.x) + Math.abs(t.y - from.y) === 1 && this.groundFree(t.x, t.y, 1));
        }
      }
    } else if (zone.def.id === 'ossuary') {
      // Bone piles stand like walls, but never cut the floor in two.
      for (let n = randInt(rng, 2, 4); n > 0; n--) {
        const at = pick((t) => this.groundFree(t.x, t.y, 2));
        if (!at) break;
        this.bones[at.y * W + at.x] = true;
        if (!this.allFloorConnected()) this.bones[at.y * W + at.x] = false;
      }
    } else if (zone.def.id === 'burning') {
      for (let n = randInt(rng, 2, 4); n > 0; n--) {
        const at = pick((t) => this.groundFree(t.x, t.y, 3));
        if (at) this.lava[at.y * W + at.x] = true;
      }
    }
  }

  /** Now and then one wall is cracked, with a vault behind it. */
  private placeSecret() {
    if (this.floor < 2 || this.isBossFloor() || this.config.story) return;
    const rng = mulberry32(hashSeed(this.seed, 'secret', this.floor));
    if (rng() >= (this.config.omen === 'crackedhalls' ? 0.75 : 0.3)) return;
    const spots: Pos[] = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!this.walls[y * W + x]) continue;
        if (DIRS.some((d) => this.inBounds(x + d.x, y + d.y) && !this.isWall(x + d.x, y + d.y))) spots.push({ x, y });
      }
    }
    if (!spots.length) return;
    const at = spots[Math.floor(rng() * spots.length)];
    this.secret = { ...at, hp: 2 };
  }

  /** Strike a bone pile or cracked wall. True if there was one to strike. */
  private strikeGround(x: number, y: number): boolean {
    const i = y * W + x;
    if (this.bones[i]) {
      this.bones[i] = false;
      this.terrain++;
      this.events.push({ t: 'crumble', x, y, what: 'bones' });
      // Some piles hide a potion.
      if (!this.potion && this.config.omen !== 'drywells' && mulberry32(hashSeed(this.seed, 'bones', this.floor, i))() < 0.3) this.potion = { x, y };
      return true;
    }
    const s = this.secret;
    if (s && s.x === x && s.y === y) {
      s.hp--;
      if (s.hp > 0) {
        this.events.push({ t: 'crumble', x, y, what: 'crack' });
        return true;
      }
      this.walls[i] = false;
      this.secret = null;
      this.vault = { x, y };
      this.terrain++;
      this.events.push({ t: 'crumble', x, y, what: 'crack', open: true });
      return true;
    }
    return false;
  }

  /** The vault's treasure: a rare relic if one is left, and a little healing. */
  private openVault() {
    const v = this.vault;
    if (!v) return;
    this.vault = null;
    this.events.push({ t: 'vault', x: v.x, y: v.y });
    const rng = mulberry32(hashSeed(this.seed, 'vault', this.floor));
    const relic = this.randomRelic(rng, (r) => r.rarity === 'rare') ?? this.randomRelic(rng, (r) => r.rarity === 'common');
    if (relic) this.addRelic(relic.id);
    // No relics left to find: the vault holds boons instead (one with the leaner rules, two before).
    else if (this.config.deep) this.giveBoons(rng, this.config.lean ? 1 : 2);
    this.heal(POTION_HEAL);
    this.stats.vaults++;
  }

  private placeThralls(thralls: Enemy[]) {
    for (const t of thralls) {
      const spot = this.nearestFree(START);
      if (!spot) continue;
      t.x = spot.x;
      t.y = spot.y;
      t.burn = 0;
      t.frozen = 0;
      this.enemies.push(t);
    }
  }

  private makeEnemy(kind: EnemyKind, x: number, y: number): Enemy {
    const info = ENEMY_INFO[kind];
    // Gentle scaling early, then steep past floor 15 so broken builds still meet an end.
    const late = Math.max(0, this.floor - 15);
    const scaled = !isBoss({ kind }) && kind !== 'thrall';
    // The Hunt: past floor 30, 5% more health per floor on top (double by floor 50, two and a
    // half times by 60) and 1 more damage every 3 floors, so passive damage alone can't clear a floor.
    const hunted = this.config.hunt && scaled ? Math.max(0, this.floor - HUNT_FROM) : 0;
    const hpBonus = scaled ? Math.floor(((this.floor - 1) / 4 + late) * (1 + 0.05 * hunted) + info.hp * 0.05 * hunted) : 0;
    const dmgBonus = scaled ? Math.floor((this.floor - 1) / 6) + Math.floor(late / 3) + Math.floor(hunted / 3) : 0;
    // Endless stacking: past DEEP_FOES_FROM, DEEP_FOES_HP% more health a floor and half that in damage.
    // (late rules: from LATE_FROM)
    const deeper = scaled && this.config.stack && this.mode === 'endless' ? Math.max(0, this.floor - (this.config.late ? LATE_FROM : DEEP_FOES_FROM)) : 0;
    // Late rules, the Hunt: past LATE_FROM damage grows LATE_HUNT_DMG% a floor as well.
    const lateHunt = scaled && this.config.late && this.config.hunt ? Math.max(0, this.floor - LATE_FROM) : 0;
    // (late rules: health compounds instead, so no build outgrows the foes for good)
    const deepHp = this.config.late
      ? Math.floor(((info.hp + hpBonus) * (compound(LATE_GROWTH, deeper) - 1000)) / 1000) + Math.floor(((info.hp + hpBonus) * (compound(LATE_HUNT_GROWTH, lateHunt) - 1000)) / 1000)
      : Math.floor(((info.hp + hpBonus) * DEEP_FOES_HP * deeper) / 100);
    const deepDmg = Math.floor(((info.dmg + dmgBonus) * DEEP_FOES_HP * deeper) / 200) + Math.floor(((info.dmg + dmgBonus) * LATE_HUNT_DMG * lateHunt) / 100);
    // Heat 1: a quarter more health on every foe (bosses too); Heat 4: they hit 1 harder.
    // (First Frost gives the same health, Blood Moon the same bite; a run never has both Heat and an omen)
    const omen = this.config.omen;
    const hide = (this.heatAt(1) || omen === 'firstfrost') && kind !== 'thrall' && kind !== 'hound' ? Math.floor((info.hp + hpBonus) / 4) : 0;
    const teeth = (this.heatAt(4) || omen === 'bloodmoon') && kind !== 'thrall' && kind !== 'hound' ? 1 : 0;
    const e: Enemy = {
      id: this.nextId++,
      kind,
      x,
      y,
      hp: info.hp + hpBonus + hide + deepHp,
      maxHp: info.hp + hpBonus + hide + deepHp,
      // Early Brutes hit a little softer, so one bad bump on floor 4 isn't the end.
      dmg: info.dmg + dmgBonus + teeth + deepDmg - (this.config.mercy && kind === 'brute' && this.floor < 6 ? 1 : 0),
      burn: 0,
      burnDmg: 0,
      frozen: 0,
      marked: false,
      hex: 0,
      aim: null,
      rest: kind === 'brute' || kind === 'boss' || kind === 'abbot' || kind === 'guest' ? 1 : 0,
      turns: 0,
      dead: false,
      ally: false,
      elite: null,
      // A Bone Knight's shield turns the first blow.
      shield: kind === 'boneknight' ? 1 : 0,
    };
    this.enemies.push(e);
    return e;
  }

  /** Story mode: the Crypt Hound bounds in beside you (again, if it was struck down). */
  private callHound() {
    const pet = this.config.story?.pet;
    const spot = pet && this.nearestFree(START);
    if (!pet || !spot) return;
    const h = this.makeEnemy('hound', spot.x, spot.y);
    h.ally = true;
    h.maxHp = h.hp = pet.hp;
    h.dmg = pet.dmg;
  }

  /** Story mode: a friend's hero answers the summons, and fights until struck down. */
  private summonGhost(ghost: GhostInfo) {
    const spot = this.nearestFree(START);
    if (!spot) return;
    const t = this.makeEnemy('thrall', spot.x, spot.y);
    t.ally = true;
    t.ghost = ghost;
    t.maxHp = t.hp = 6 + this.floor;
    t.dmg = 2 + Math.floor(this.floor / 3);
    this.events.push({ t: 'raise', x: spot.x, y: spot.y });
  }

  /** How many thralls can follow you: three, or more under the Legion Banner. */
  thrallCap(): number {
    return this.r('banner') ? BANNER_THRALLS : MAX_THRALLS;
  }

  private raiseThrall(x: number, y: number) {
    const t = this.makeEnemy('thrall', x, y);
    t.ally = true;
    t.maxHp = t.hp = 2 + Math.floor(this.floor / 4);
    t.dmg = 1 + Math.floor(this.floor / 6);
    // Late rules: a share of your attack and a tenth of your max HP, when that's more.
    if (this.config.late) {
      t.dmg = Math.max(t.dmg, Math.floor((this.atk * THRALL_SHARE) / 100));
      t.maxHp = t.hp = Math.max(t.hp, Math.floor(this.player.maxHp / 10));
    }
    t.dmg += this.r('sigil');
    if (this.r('banner')) t.dmg *= 2;
    this.events.push({ t: 'raise', x, y });
    this.stats.maxAllies = Math.max(this.stats.maxAllies, this.allies.length);
    this.stats.raised++;
  }

  private isFree(x: number, y: number): boolean {
    if (!this.inBounds(x, y) || this.isWall(x, y) || this.unitAt(x, y)) return false;
    if (x === this.player.x && y === this.player.y) return false;
    return true;
  }

  private nearestFree(from: Pos): Pos | null {
    const dist = this.distanceMap(from, false);
    let best: Pos | null = null;
    let bestD = Infinity;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const d = dist[y * W + x];
        if (d > 0 && d < bestD && this.isFree(x, y) && !this.isSpike(x, y)) {
          bestD = d;
          best = { x, y };
        }
      }
    }
    return best;
  }

  private randomFreeTile(rng: Rng, minDistFromStart: number): Pos | null {
    const free: Pos[] = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (this.isWall(x, y) || this.isSpike(x, y)) continue;
        if (Math.abs(x - START.x) + Math.abs(y - START.y) < minDistFromStart) continue;
        if (x === this.stairs.x && y === this.stairs.y) continue;
        if (this.unitAt(x, y)) continue;
        if (this.potion && this.potion.x === x && this.potion.y === y) continue;
        if (this.feature && this.feature.x === x && this.feature.y === y) continue;
        free.push({ x, y });
      }
    }
    return free.length ? free[Math.floor(rng() * free.length)] : null;
  }

  /** BFS distances from one or more tiles over non-wall tiles; -1 for unreachable. */
  distanceMap(from: Pos | Pos[], throughWalls: boolean): number[] {
    const dist = new Array(W * H).fill(-1);
    const queue: Pos[] = Array.isArray(from) ? [...from] : [from];
    for (const p of queue) dist[p.y * W + p.x] = 0;
    while (queue.length) {
      const p = queue.shift()!;
      const d = dist[p.y * W + p.x];
      for (const dir of DIRS) {
        const nx = p.x + dir.x;
        const ny = p.y + dir.y;
        if (!this.inBounds(nx, ny) || dist[ny * W + nx] >= 0) continue;
        if (!throughWalls && this.isWall(nx, ny)) continue;
        dist[ny * W + nx] = d + 1;
        queue.push({ x: nx, y: ny });
      }
    }
    return dist;
  }

  // ---------- player actions ----------

  /** Whether the Ranger can lower the bow this run, to step toward foes instead of shooting. */
  get canLowerBow(): boolean {
    return this.hero === 'ranger' && Boolean(this.config.volley);
  }

  /** Lower or raise the Ranger's bow. Takes no turn. */
  toggleBow(): boolean {
    if (!this.canLowerBow || this.phase !== 'play') return false;
    this.bowDown = !this.bowDown;
    this.log += 'o';
    return true;
  }

  /** Returns true if the action consumed a turn. */
  act(dx: number, dy: number): boolean {
    const ok = this.doAct(dx, dy);
    if (ok) this.log += dx === 0 && dy === 0 ? 'W' : dx > 0 ? 'R' : dx < 0 ? 'L' : dy > 0 ? 'D' : 'U';
    if (ok) this.shroudToll();
    return ok;
  }

  /** Whether waiting now takes the stairs: they're open and the hero stands on them (DROP_LOG_VERSION). */
  onOpenStairs(): boolean {
    return Boolean(this.config.drop) && this.phase === 'play' && this.stairsOpen && this.player.x === this.stairs.x && this.player.y === this.stairs.y;
  }

  /** Whether the Wraith Shroud lets the player step into this wall. */
  private canPassWall(): boolean {
    return this.r('shroud') > 0;
  }

  /** The Wraith Shroud's price: a turn ended inside a wall costs a share of max HP, never the last point. */
  private shroudToll() {
    if (this.phase !== 'play' || !this.r('shroud') || !this.isWall(this.player.x, this.player.y)) return;
    const before = this.player.hp;
    const toll = Math.min(before - 1, Math.max(1, Math.ceil((this.player.maxHp * SHROUD_TOLL) / 100)));
    if (toll <= 0) return;
    this.player.hp -= toll;
    this.events.push({ t: 'hurt', amount: toll, src: 'the walls', before, cost: true });
  }

  private doAct(dx: number, dy: number): boolean {
    if (this.phase !== 'play') return false;
    this.killsThisTurn = 0;
    if (dx === 0 && dy === 0) {
      // Standing on the stairs as they open: waiting takes them.
      if (this.onOpenStairs()) {
        this.turns++;
        this.descend();
        return true;
      }
      // Stillness Rune: stand still, and the cold takes everything beside you.
      const still = this.r('still');
      if (still) {
        for (const d of DIRS) {
          const foe = this.enemyAt(this.player.x + d.x, this.player.y + d.y);
          if (foe) this.frostbite(foe, still + 1);
        }
        this.events.push({ t: 'pathfx', id: 'still', x: this.player.x, y: this.player.y });
      }
      this.castMissile();
      if (this.isOver()) return true;
      this.endTurn();
      return true;
    }
    const tx = this.player.x + dx;
    const ty = this.player.y + dy;
    if (!this.inBounds(tx, ty)) return false;
    const target = this.enemyAt(tx, ty);
    if (target) {
      this.playerAttack(target, { x: dx, y: dy });
      this.endTurn();
      return true;
    }
    const mark = this.hero === 'ranger' && !this.bowDown ? this.bowTarget(dx, dy) : undefined;
    if (mark) {
      this.playerAttack(mark, { x: dx, y: dy }, true);
      this.endTurn();
      return true;
    }
    // Death's waiting square is safe to cross until he rises (with the fairer rules).
    if (this.reaper && this.reaper.x === tx && this.reaper.y === ty && (!this.isWall(tx, ty) || this.canPassWall()) && !(this.reaper.waiting && this.config.fair)) {
      this.reap();
      return true;
    }
    if (this.isWall(tx, ty)) {
      if (this.strikeGround(tx, ty)) {
        this.events.push({ t: 'pattack', dir: { x: dx, y: dy } });
        this.endTurn();
        return true;
      }
      // The Wraith Shroud: through the stone (its toll is taken once the turn is over).
      if (!this.canPassWall()) return false;
    }

    // Ember Trail: the foes you step away from catch fire.
    const near = this.r('trail') ? this.alive.filter((f) => this.adjacentToPlayer(f)) : [];
    const left = { x: this.player.x, y: this.player.y };
    // Step past a thrall by swapping places with it.
    const thrall = this.unitAt(tx, ty);
    if (thrall?.ally) {
      thrall.x = this.player.x;
      thrall.y = this.player.y;
    }
    this.player.x = tx;
    this.player.y = ty;
    for (const f of near) {
      if (f.dead || this.adjacentToPlayer(f)) continue;
      f.burn = 3;
      f.burnDmg = Math.max(f.burnDmg, 2 * this.r('trail'));
      this.events.push({ t: 'pathfx', id: 'trail', x: f.x, y: f.y, from: left });
    }
    if (this.r('jar')) this.jarCharge = Math.min(jarCap(this.r('jar')), this.jarCharge + 1);
    this.playerEnters(tx, ty);
    if (this.isOver()) return true;
    this.magnetPull(tx, ty);
    if (this.potion && this.potion.x === tx && this.potion.y === ty) {
      this.potion = null;
      this.events.push({ t: 'potion' });
      this.heal(POTION_HEAL + 2 * this.r('flask') + this.r('chalice'));
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      if (this.sparks[i].x !== tx || this.sparks[i].y !== ty) continue;
      this.sparks.splice(i, 1);
      this.horde.charge += HORDE_SPARK;
      this.events.push({ t: 'spark', x: tx, y: ty });
    }
    if (this.vault && this.vault.x === tx && this.vault.y === ty) this.openVault();
    if (this.stairsOpen && tx === this.stairs.x && ty === this.stairs.y) {
      this.turns++;
      this.descend();
      return true;
    }
    this.fireDarts();
    if (this.isOver()) return true;
    // Rogue: every third step is taken unseen.
    this.steps++;
    if (this.hero === 'rogue' && this.steps % 3 === 0) {
      this.turns++;
      this.events.push({ t: 'shadow' });
      this.stats.shadowSteps++;
      // Not even the Rogue escapes Death: he walks on unseen steps too.
      if (this.config.fair) this.reaperAct();
    } else {
      this.endTurn();
    }
    if (this.phase === 'play' && this.feature && !this.feature.used && this.feature.x === this.player.x && this.feature.y === this.player.y) {
      this.phase = 'event';
      this.events.push({ t: 'event', kind: this.feature.kind });
    }
    return true;
  }

  private playerEnters(x: number, y: number) {
    if (this.isSpike(x, y) && !this.r('caltrops')) {
      this.events.push({ t: 'spike', x, y });
      this.hurtPlayer(1, null, 'the spikes');
    }
    if (this.isLava(x, y) && !this.isOver()) {
      this.events.push({ t: 'lava', x, y });
      this.hurtPlayer(this.lavaDamage(), null, 'the lava');
    }
  }

  /** Lava hurts more the deeper it runs. */
  private lavaDamage(): number {
    return 2 + Math.floor(this.floor / 15);
  }

  private unitEnters(e: Enemy) {
    if (e.ally || FLYING.includes(e.kind)) return;
    if (this.isLava(e.x, e.y)) {
      this.events.push({ t: 'lava', x: e.x, y: e.y });
      e.burn = Math.max(e.burn, 2);
      e.burnDmg = Math.max(e.burnDmg, 1 + Math.floor(this.floor / 15));
      this.damageEnemy(e, this.lavaDamage(), 'burn');
      if (e.dead) return;
    }
    if (!this.isSpike(e.x, e.y)) return;
    this.events.push({ t: 'spike', x: e.x, y: e.y });
    this.damageEnemy(e, 2 + 2 * this.r('caltrops'), 'spike');
    if (e.dead) this.stats.spikeKills++;
  }

  /**
   * For the relic row: how many of your turns (or kills, or hits) until a relic that fires on a
   * count goes off. 1 means on the next one.
   */
  relicTimer(id: RelicId): { left: number; unit: 'turn' | 'kill' | 'hit' } | null {
    if (!this.r(id)) return null;
    const turnsTo = (n: number) => n - (this.turns % n);
    switch (id) {
      case 'doom': return { left: turnsTo(10), unit: 'turn' };
      case 'thunder':
      case 'leech': return { left: turnsTo(5), unit: 'turn' };
      case 'hourglass': return { left: turnsTo(8), unit: 'turn' };
      case 'lantern': return { left: 6 - (this.kills % 6), unit: 'kill' };
      case 'echo': {
        const n = this.r('echo') >= 2 ? 3 : 4;
        return { left: n - (this.attacks % n), unit: 'hit' };
      }
      default: return null;
    }
  }

  /**
   * The hero's own timed perk, for the relic row: steps to the Rogue's unseen step, turns to the
   * Bell-Ringer's toll, or turns until the Mage can cast again (0 when a missile is ready).
   */
  perkTimer(): { left: number; unit: 'step' | 'turn' } | null {
    if (this.hero === 'rogue') return { left: 3 - (this.steps % 3), unit: 'step' };
    if (this.hero === 'bellringer') return { left: 6 - (this.turns % 6), unit: 'turn' };
    if (this.hero === 'mage' && this.config.missile) return { left: Math.max(0, MISSILE_GAP - (this.turns - this.lastMissile)), unit: 'turn' };
    return null;
  }

  /** Mage: a Magic Missile would fly if they waited now. */
  get missileReady(): boolean {
    return this.hero === 'mage' && Boolean(this.config.missile) && this.turns - this.lastMissile >= MISSILE_GAP && Boolean(this.missileTarget());
  }

  /** Mage: the nearest foe in sight, within reach, not asleep and not hidden in the mist. */
  missileTarget(): Enemy | undefined {
    const p = this.player;
    let best: Enemy | undefined;
    let bestD = Infinity;
    for (const e of this.enemies) {
      if (e.ally || e.dead || e.asleep || this.inMist(e.x, e.y)) continue;
      const d = Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y));
      if (d > MISSILE_RANGE) continue;
      const near = d * 100 + Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      if (near < bestD && this.clearSight(p, e)) {
        best = e;
        bestD = near;
      }
    }
    return best;
  }

  /** No wall between two tiles (the ends don't count); thralls and foes don't block. */
  private clearSight(a: Pos, b: Pos): boolean {
    const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    for (let k = 1; k < n; k++) {
      const x = Math.round(a.x + ((b.x - a.x) * k) / n);
      const y = Math.round(a.y + ((b.y - a.y) * k) / n);
      if (this.isWall(x, y)) return false;
    }
    return true;
  }

  /** Mage: standing still casts a Magic Missile, once every other turn. */
  private castMissile() {
    if (this.hero !== 'mage' || !this.config.missile || this.turns - this.lastMissile < MISSILE_GAP) return;
    const e = this.missileTarget();
    if (!e) return;
    this.lastMissile = this.turns;
    this.events.push({ t: 'missile', from: { x: this.player.x, y: this.player.y }, to: { x: e.x, y: e.y } });
    this.playerAttack(e, { x: Math.sign(e.x - this.player.x), y: Math.sign(e.y - this.player.y) }, 'missile');
    if (e.dead) this.stats.missileKills++;
  }

  /** Ranger: the first foe 2-3 tiles away in a clear straight line. */
  bowTarget(dx: number, dy: number): Enemy | undefined {
    for (let k = 1; k <= BOW_RANGE; k++) {
      const x = this.player.x + dx * k;
      const y = this.player.y + dy * k;
      if (!this.inBounds(x, y) || this.isWall(x, y)) return undefined;
      const u = this.unitAt(x, y);
      // With the volley, arrows fly over your own thralls.
      if (u?.ally && this.config.volley) continue;
      if (u) return !u.ally && k >= 2 ? u : undefined;
    }
    return undefined;
  }

  /**
   * Freeze a foe struck by frost. In the story and the world boss, a boss shakes the frost
   * off and must act three times before it takes hold again, so hits every turn can't hold it
   * still for good.
   */
  private frostbite(e: Enemy, turns: number) {
    if (this.mode === 'story' && isBoss(e)) {
      if (e.turns < (e.thaw ?? 0)) return;
      e.thaw = e.turns + BOSS_THAW;
    }
    e.frozen = Math.max(e.frozen, turns);
  }

  private playerAttack(e: Enemy, dir: Pos, how: boolean | 'missile' = false) {
    const ranged = Boolean(how);
    if (how === true) this.events.push({ t: 'shot', from: { x: this.player.x, y: this.player.y }, to: { x: e.x, y: e.y }, hit: false });
    else this.events.push({ t: 'pattack', dir });
    this.attacks++;
    let dmg = this.atk;
    if (UNDEAD.includes(e.kind)) dmg += this.r('rosary') + (this.hero === 'paladin' ? 1 : 0);
    if (this.r('moon')) dmg *= 2;
    if (this.r('mark') && !e.marked) {
      dmg += 2 * this.r('mark');
      e.marked = true;
    }
    if (this.r('shatter') && e.frozen > 0) {
      dmg += 3 * this.r('shatter');
      this.events.push({ t: 'shatter', x: e.x, y: e.y });
    }
    if (this.r('headsman') && e.hp * 2 <= e.maxHp) dmg += 2 * this.r('headsman');
    if (this.r('kindling') && e.burn > 0) {
      dmg += 2 * this.r('kindling');
      this.events.push({ t: 'pathfx', id: 'kindling', x: e.x, y: e.y });
    }
    // Stormglass: the charge lightning left in it goes off with your blow.
    if (e.charged) {
      e.charged = false;
      dmg += Math.ceil((this.atk * this.r('stormglass')) / 2);
      this.events.push({ t: 'pathfx', id: 'stormglass', x: e.x, y: e.y });
    }
    if (this.r('pact') && this.pactAwake()) dmg *= this.r('pact') + 1;
    let crit = false;
    if (this.r('dice') && this.combat() < DICE_CHANCE * this.r('dice')) {
      dmg *= 3;
      crit = true;
      this.events.push({ t: 'dice', x: e.x, y: e.y });
    }
    // Spite: what was done to you comes back on this blow.
    if (this.spiteCharge > 0) {
      dmg += this.spiteCharge;
      this.events.push({ t: 'pathfx', id: 'spite', x: e.x, y: e.y, n: this.spiteCharge });
      this.spiteCharge = 0;
    }
    this.stats.maxHit = Math.max(this.stats.maxHit, dmg);
    this.damageEnemy(e, dmg, ranged ? 'pierce' : 'melee', crit);
    if (how === true && e.dead) this.stats.arrowKills++;
    const echoEvery = this.r('echo') >= 2 ? 3 : 4;
    if (this.r('echo') && this.attacks % echoEvery === 0 && !e.dead) {
      this.events.push({ t: 'echo', x: e.x, y: e.y });
      this.damageEnemy(e, dmg, 'melee');
    }

    if (!e.dead) {
      if (this.r('ember')) {
        e.burn = 3;
        e.burnDmg = Math.max(e.burnDmg, this.r('ember'));
      }
      if (this.r('frost')) this.frostbite(e, this.r('frost'));
      if (this.r('hex') && !e.hex) {
        e.hex = this.r('hex') + 1;
        this.events.push({ t: 'pathfx', id: 'hex', x: e.x, y: e.y });
      }
    }
    for (let k = 1; k <= this.r('pike'); k++) {
      const behind = this.enemyAt(e.x + dir.x * k, e.y + dir.y * k);
      if (behind) this.damageEnemy(behind, dmg, 'pierce');
    }
    const whirl = this.r('whirl');
    if (whirl) {
      for (const d of DIRS) {
        const other = this.enemyAt(this.player.x + d.x, this.player.y + d.y);
        if (other && other !== e) this.damageEnemy(other, whirl, 'whirl');
      }
    }
    // Miasma: a share of the blow seeps into every other foe on the floor.
    this.miasma(e, dmg);
    // Leyden Jar: everything your steps stored goes into the foe (or another, if the blow felled it).
    if (this.jarCharge > 0 && this.r('jar')) {
      const into = e.dead ? this.alive[Math.floor(this.combat() * this.alive.length)] : e;
      if (into) {
        const charge = this.jarCharge;
        this.jarCharge = 0;
        this.events.push({ t: 'pathfx', id: 'jar', x: into.x, y: into.y, from: { x: this.player.x, y: this.player.y }, n: charge });
        this.chainLightning(into, charge);
      }
    }
    // Thunder Maul: every few attacks, thunder falls on the target and everything around it.
    if (this.r('maul') && this.attacks % MAUL_EVERY === 0) {
      this.events.push({ t: 'pathfx', id: 'maul', x: e.x, y: e.y });
      const near = this.alive.filter((f) => Math.max(Math.abs(f.x - e.x), Math.abs(f.y - e.y)) <= 2);
      for (const f of near) {
        if (f.dead) continue;
        this.events.push({ t: 'bolt', from: { x: f.x, y: f.y - 3 }, to: { x: f.x, y: f.y } });
        this.shock(f, this.atk);
      }
    }
    if (this.r('thirst') && this.player.hp * 2 <= this.player.maxHp) {
      this.events.push({ t: 'pathfx', id: 'thirst', x: e.x, y: e.y });
      this.heal(this.r('thirst'));
    }
    // The Sanguine Blade drinks from you: 2 HP an attack, never below 1.
    const blood = this.r('sanguine') ? Math.min(2, this.player.hp - 1) : 0;
    if (blood > 0) {
      this.player.hp -= blood;
      this.events.push({ t: 'hurt', amount: blood, src: 'your Sanguine Blade', cost: true });
    }
    this.checkCleared();
  }

  private descend() {
    // A story chapter ends on its last floor.
    if (this.config.story && this.floor >= this.config.story.end) {
      this.phase = 'won';
      return;
    }
    this.phase = 'choose';
    this.offer = this.makeOffer();
  }

  /** Whether a relic can still turn up. The Horde has no chests worth a key. */
  private inPool(r: RelicDef): boolean {
    const hordeLevel = this.config.arsenal ? 16 : this.config.armory ? 15 : this.config.magnet ? 14 : 0;
    const offered = r.horde ? hordeLevel >= r.horde : this.config.pool.includes(r.id);
    return offered && this.own(r.id) < this.relicCap(r) && !(this.config.dicecap && r.id === 'dice' && this.diceSure()) && !(this.config.waves && r.id === 'key') && this.floor >= (r.from ?? 0) && !(r.shroud && this.mode === 'horde') && this.pathOpen(r);
  }

  /**
   * Relic paths: whether this relic's path is open to the run. A relic on no path always is; one
   * on yours always is; any other only while you're on fewer than MAX_SCHOOLS paths (and a
   * path's deep relic only once you're on it).
   */
  pathOpen(r: RelicDef): boolean {
    const school = this.config.paths ? SCHOOL_OF[r.id] : undefined;
    if (!school || this.schools.includes(school)) return true;
    return !r.capstone && this.schools.length < MAX_SCHOOLS;
  }

  /** Relic paths: whether taking this relic would put the run on a new path. */
  startsPath(r: RelicDef): boolean {
    const school = this.config.paths ? SCHOOL_OF[r.id] : undefined;
    return Boolean(school && !this.schools.includes(school));
  }

  /** How many copies of a relic this run can hold: no limit on the ones that grow with each copy under Endless stacking. */
  relicCap(r: RelicDef): number {
    return this.config.stack && UNCAPPED_RELICS.has(r.id) ? Infinity : r.maxStack;
  }

  /**
   * Under stacking: whether the run holds as many relics as the pool's listed limits add up to, the
   * point where the old rules ran out of relics (around floor 60–75 with chests and gifts). Counted in copies, not per relic,
   * since uncapped relics crowd the offers and the rarer ones may never all turn up.
   */
  private pastLimits(): boolean {
    const pool = RELICS.filter((r) => this.config.pool.includes(r.id) && this.pathOpen(r));
    return pool.reduce((n, r) => n + this.own(r.id), 0) >= pool.reduce((n, r) => n + r.maxStack, 0);
  }

  private randomRelic(rng: Rng, filter: (r: RelicDef) => boolean): RelicDef | null {
    // Retuned: Heretic's Codex is only ever taken by choice, never handed over by a chest or a gift.
    // Relic paths: what you're handed comes from no path or yours; only your own choices start a path.
    const pool = RELICS.filter((r) => this.inPool(r) && filter(r) && !(this.config.retune && r.id === 'heretic') && !this.startsPath(r));
    return pool.length ? weightedPick(rng, pool, (r) => RARITY_WEIGHT[r.rarity]) : null;
  }

  private makeOffer(): Offer {
    const rng = mulberry32(
      this.config.surge ? hashSeed(this.seed, 'surge', this.horde.level)
      : this.offerRolls ? hashSeed(this.seed, 'relic', this.floor, 'reroll', this.offerRolls)
      : hashSeed(this.seed, 'relic', this.floor),
    );
    let pool = RELICS.filter((r) => this.inPool(r));
    // The commons the Codex let back in: no likelier than a rare.
    let thin: Set<RelicId> | null = null;
    if (this.r('heretic')) {
      // Retuned: the commons your rares feed on stay on offer (Frost Sigil for Glacial Shatter, and so on).
      const fed = this.config.retune ? new Set(Object.entries(CODEX_FEEDS).filter(([rare]) => this.r(rare as RelicId)).map(([, common]) => common)) : null;
      const mine = (r: RelicDef) => Boolean(this.config.fill && SCHOOL_OF[r.id] && !this.startsPath(r));
      const dark = pool.filter((r) => r.rarity !== 'common' || fed?.has(r.id) || mine(r));
      if (dark.length >= (this.config.fill ? CODEX_ROOM : 3)) pool = dark;
      else if (this.config.fill) thin = new Set(pool.filter((r) => !dark.includes(r)).map((r) => r.id));
    }
    // Stacking, past every relic's old limit: the last place is an Abyss boon, so Abyssal Edge and Soul Tithe stay on offer.
    const boonPlace = Boolean(this.config.stack && this.config.boons && this.pastLimits() && this.openBoons().length);
    const omen = this.config.omen;
    const n = 3 + this.r('coin') - (boonPlace ? 1 : 0) + (omen === 'crowdedgraves' ? 1 : omen === 'crackedhalls' ? -1 : 0);
    const picks: RelicDef[] = [];
    // Cursed Bargains: one of them is always a cursed relic (while there are any left to find).
    if (omen === 'cursedbargains') {
      const dark = pool.filter((r) => r.rarity === 'cursed');
      if (dark.length) {
        const curse = dark[Math.floor(rng() * dark.length)];
        picks.push(curse);
        pool.splice(pool.indexOf(curse), 1);
      }
    }
    while (picks.length < n && pool.length) {
      const choice = weightedPick(rng, pool, (r) => (thin?.has(r.id) ? RARITY_WEIGHT.rare : RARITY_WEIGHT[r.rarity]));
      picks.push(choice);
      pool.splice(pool.indexOf(choice), 1);
    }
    // Out of relics: the empty places go to Abyss boons.
    const boons: BoonId[] = [];
    // (Cracked Halls: two places, not a boon standing in for the third relic)
    const places = boonPlace ? picks.length + 1 : omen === 'crackedhalls' ? Math.min(3, n) : 3;
    if (this.config.boons && picks.length < places) {
      const open = this.openBoons();
      while (picks.length + boons.length < places && open.length) boons.push(open.splice(Math.floor(rng() * open.length), 1)[0]);
    }
    const offer: Offer = { relics: picks, boons, restHeal: this.r('grail') ? this.player.maxHp : REST_HEAL + 2 * this.r('chalice') };
    const double = this.config.story?.level?.double ?? 0;
    if (double > 0) {
      // Its own roll, so the relics on offer are the same either way.
      const roll = mulberry32(hashSeed(this.seed, 'double', this.floor, this.offerRolls));
      offer.doubles = picks.map((r) => roll() < double && this.canDouble(r));
    }
    return offer;
  }

  /** Story levelling: a relic that can come as two copies. Only plain good ones (no cursed relic,
   *  nor the Sanguine Blade, which bleeds you), and only with room for both under its limit. */
  canDouble(r: RelicDef): boolean {
    return (r.rarity === 'common' || r.rarity === 'rare') && r.id !== 'sanguine' && this.own(r.id) + 2 <= this.relicCap(r);
  }

  /** Endless only: whether the relics on offer can be swapped for a fresh set. */
  /**
   * The safest shortest walk from the hero to the open stairs, as steps, or null when there is
   * none (or the floor still has foes). It keeps off walls, spikes, water and lava, other units
   * and an unused shrine or chest, so the walk itself changes nothing but where the hero stands.
   * Only reads the floor: the walk is made of ordinary moves, which the run log records as usual.
   */
  pathToStairs(): Pos[] | null {
    if (this.phase !== 'play' || !this.stairsOpen || this.alive.length) return null;
    const goal = this.stairs.y * W + this.stairs.x;
    const start = this.player.y * W + this.player.x;
    if (start === goal) return null;
    const from = new Map<number, number>([[start, -1]]);
    const queue = [start];
    while (queue.length) {
      const at = queue.shift()!;
      if (at === goal) break;
      const x = at % W, y = Math.floor(at / W);
      for (const d of DIRS) {
        const nx = x + d.x, ny = y + d.y, k = ny * W + nx;
        if (!this.inBounds(nx, ny) || from.has(k)) continue;
        if (k !== goal) {
          if (this.isWall(nx, ny) || this.isSpike(nx, ny) || this.isWater(nx, ny) || this.isLava(nx, ny) || this.unitAt(nx, ny)) continue;
          if (this.feature && !this.feature.used && this.feature.x === nx && this.feature.y === ny) continue;
        }
        from.set(k, at);
        queue.push(k);
      }
    }
    if (!from.has(goal)) return null;
    const steps: Pos[] = [];
    for (let k = goal; from.get(k)! >= 0; k = from.get(k)!) {
      const prev = from.get(k)!;
      steps.unshift({ x: (k % W) - (prev % W), y: Math.floor(k / W) - Math.floor(prev / W) });
    }
    return steps;
  }

  canReroll(): boolean {
    return this.mode === 'endless' && this.phase === 'choose' && Boolean(this.offer?.relics.length);
  }

  /** Swap the offer for a fresh one (the caller charges the Souls). Logged, so the run replays the same. */
  reroll(): boolean {
    if (!this.canReroll()) return false;
    this.offerRolls++;
    this.rerolls++;
    this.offer = this.makeOffer();
    this.log += 'q';
    return true;
  }

  /** Whether resting is allowed instead of a relic: not under Hot Forge, unless there's nothing to take. */
  canRest(): boolean {
    return this.config.omen !== 'hotforge' || !this.offer || this.offer.relics.length + this.offer.boons.length === 0;
  }

  /** Take a relic from the offer (index), or rest when index is -1. */
  choose(index: number) {
    if (this.phase !== 'choose' || !this.offer) return;
    if (index < 0) {
      if (!this.canRest()) return;
      this.heal(this.offer.restHeal);
      this.log += 'r';
    } else {
      const relic = this.offer.relics[index];
      const boon = this.offer.boons[index - this.offer.relics.length];
      if (relic) {
        this.addRelic(relic.id);
        if (this.offer.doubles?.[index]) this.addRelic(relic.id);
      } else if (boon) this.takeBoon(boon);
      else return;
      this.log += String(index);
    }
    this.offer = null;
    this.offerRolls = 0;
    this.phase = 'play';
    if (this.mode !== 'horde') this.enterFloor(this.floor + 1);
  }

  private takeBoon(id: BoonId) {
    this.boons[id]++;
    if (id === 'vigor') {
      this.player.maxHp += 2;
      this.heal(2);
    }
    this.events.push({ t: 'boon', id });
  }

  /** Random boons from what's still open: what vaults, chests, shrines and the forge give once the relics run out. */
  private giveBoons(rng: Rng, n: number) {
    for (let i = 0; i < n; i++) {
      const open = this.openBoons();
      if (open.length) this.takeBoon(open[Math.floor(rng() * open.length)]);
    }
  }

  /** Every relic is found (or held to its limit): the deep crypt's gifts are boons instead (log version 10 and later). */
  outOfRelics(): boolean {
    return Boolean(this.config.deep) && !RELICS.some((r) => this.config.pool.includes(r.id) && this.own(r.id) < this.relicCap(r) && this.pathOpen(r));
  }

  /** Boons that can still be taken in this run (the deep ones only from log version 10, Grave Dusk only with Death). */
  private openBoons(): BoonId[] {
    return BOONS.filter((b) => (!b.deep || (this.config.deep && (b.id !== 'dusk' || this.config.reaper))) && (!b.max || this.boons[b.id] < b.max)).map((b) => b.id);
  }

  /** Whether the current floor event's offer can be taken. */
  canAcceptEvent(): boolean {
    if (this.phase !== 'event' || !this.feature) return false;
    if (this.feature.kind === 'shrine') return this.player.maxHp > 3;
    // Nothing left to fuse this deep: the forge can still be stoked for a boon.
    if (this.feature.kind === 'forge') return this.forgeOptions().length > 0 || Boolean(this.config.deep);
    return true;
  }

  /** Fusions the player can make at the Soul Forge with the relics they hold. */
  forgeOptions(): FusionDef[] {
    return FUSIONS.filter(
      (f) => (f.tier !== 2 || this.floor >= ASCEND_FLOOR) && !this.own(f.id) && f.from.every((id) => this.own(id) > 0),
    ).slice(0, FORGE_KEYS.length);
  }

  /** Fuse the chosen option at the Soul Forge the player is standing on. */
  forge(index: number) {
    if (this.phase !== 'event' || this.feature?.kind !== 'forge' || this.meltOffer) return;
    const f = this.forgeOptions()[index];
    if (!f) return;
    for (const id of f.from) {
      this.relics[id] = this.own(id) - 1;
      if (!this.relics[id]) delete this.relics[id];
      this.relicLog.splice(this.relicLog.lastIndexOf(id), 1);
    }
    this.relics[f.id] = 1;
    this.relicLog.push(f.id);
    this.refreshBoost();
    const grow = f.id === 'dragon' ? 6 : f.id === 'dracolich' ? 10 : 0;
    if (grow) {
      this.changeMaxHp(grow);
      this.heal(this.player.maxHp);
    }
    // Mirror charges for this floor follow the new count.
    this.shieldCharges = Math.max(this.shieldCharges, this.r('mirror') + this.boons.ward);
    this.stats.fusions++;
    this.events.push({ t: 'fuse', id: f.id, from: f.from });
    this.log += FORGE_KEYS[index];
    this.feature.used = true;
    this.phase = 'play';
    if (this.config.surge) this.restoreFeature();
  }

  /** What the fused relics count as on top of the relics held. */
  private refreshBoost() {
    const all = withFusions(this.relics);
    this.boost = {};
    for (const [id, n] of Object.entries(all)) {
      const extra = (n ?? 0) - this.own(id as RelicId);
      if (extra) this.boost[id as RelicId] = extra;
    }
  }

  /** Relics that can be melted down at this Soul Forge: the commons, rares and cursed ones held, in pool order. */
  meltOptions(): RelicId[] {
    return RELICS.filter((r) => (r.rarity === 'common' || r.rarity === 'rare' || r.rarity === 'cursed') && this.own(r.id) > 0).map((r) => r.id);
  }

  /** Whether a relic can be melted at the Soul Forge the hero stands on. */
  canMelt(): boolean {
    const f = this.feature;
    return Boolean(this.config.melt && !this.config.surge && this.phase === 'event' && f?.kind === 'forge' && !f.used && !f.melted && !this.meltOffer && this.meltOptions().length);
  }

  /** Melt down a relic (its place in meltOptions()) at the Soul Forge, undoing the max HP it gave or cost, then offer one of its rarity. */
  melt(index: number) {
    if (!this.canMelt()) return;
    const id = this.meltOptions()[index];
    if (!id) return;
    const had = this.own(id);
    this.relics[id] = had - 1;
    if (!this.relics[id]) delete this.relics[id];
    this.relicLog.splice(this.relicLog.lastIndexOf(id), 1);
    if (id === 'heart') this.changeMaxHp(-3);
    else if (id === 'crown') this.changeMaxHp(3);
    else if (id === 'glass') {
      const cut = this.glassCuts.pop() ?? 0;
      if (cut) this.changeMaxHp(cut);
    } else if (id === 'lantern') {
      // Its share of the max HP the lanterns grew goes with it.
      const back = Math.round(this.lanternHp / had);
      this.lanternHp -= back;
      if (back) this.changeMaxHp(-back);
    }
    this.refreshBoost();
    this.feature!.melted = true;
    this.events.push({ t: 'melt', id });
    this.log += 'n' + index.toString(36).padStart(2, '0');
    const rarity = RELIC_BY_ID[id].rarity;
    const rng = mulberry32(hashSeed(this.seed, 'melt', this.floor));
    const pool = RELICS.filter((r) => r.rarity === rarity && r.id !== id && this.inPool(r) && !(this.config.retune && r.id === 'heretic'));
    const picks: RelicDef[] = [];
    while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    this.meltOffer = picks.length ? picks : null;
  }

  /** Take a relic offered after a melt (its index), or keep nothing (-1). The hero stays at the forge. */
  takeMelt(index: number) {
    if (!this.meltOffer) return;
    const pick = index >= 0 ? this.meltOffer[index] : null;
    if (index >= 0 && !pick) return;
    this.meltOffer = null;
    if (pick) this.addRelic(pick.id);
    this.log += pick ? String(index) : 's';
  }

  /** Horde: put back whatever was on the arena floor before the Soul Forge opened. */
  private restoreFeature() {
    this.feature = this.stashedFeature;
    this.stashedFeature = null;
  }

  /** Horde: take the Soul Forge instead of a relic, when two relics you hold will fuse. */
  hordeForge() {
    if (this.phase !== 'choose' || !this.config.surge || !this.forgeOptions().length) return;
    this.offer = null;
    this.stashedFeature = this.feature;
    this.feature = { x: -9, y: -9, kind: 'forge', used: false };
    this.phase = 'event';
    this.log += 'z';
  }

  /** Accept or walk away from the floor event the player is standing on. */
  resolveEvent(accept: boolean) {
    if (this.phase !== 'event' || !this.feature || this.meltOffer) return;
    const f = this.feature;
    // Horde: walking away from the forge goes back to the same relics.
    if (this.config.surge && f.kind === 'forge' && !accept) {
      this.restoreFeature();
      this.offer = this.makeOffer();
      this.phase = 'choose';
      this.log += 'x';
      return;
    }
    const rng = mulberry32(this.config.waves ? hashSeed(this.seed, 'wave-event', this.horde.wave, this.stats.fusions) : hashSeed(this.seed, 'event', this.floor));
    // The forge fuses through forge(); accepting only stokes it, when there's nothing to fuse in a deep run.
    if (accept && f.kind === 'forge' && !(this.config.deep && !this.forgeOptions().length)) return;
    if (accept && this.canAcceptEvent()) {
      if (f.kind === 'forge') {
        this.giveBoons(rng, 1);
      } else if (f.kind === 'shrine') {
        this.changeMaxHp(-3);
        const gift = this.randomRelic(rng, (r) => r.rarity === 'rare') ?? this.randomRelic(rng, () => true);
        if (gift) this.addRelic(gift.id);
        else if (this.config.deep) this.giveBoons(rng, this.config.lean ? 1 : 2);
      } else if (f.kind === 'chest') {
        if (!this.r('key')) {
          const cut = Math.min(2, this.player.hp - 1);
          if (cut > 0) {
            this.player.hp -= cut;
            this.events.push({ t: 'hurt', amount: cut, src: 'the chest', cost: true });
          }
        }
        const gifts = (this.r('key') ? 2 : 1) + (this.config.omen === 'drywells' ? 1 : 0);
        for (let i = 0; i < gifts; i++) {
          const gift = this.randomRelic(rng, () => true);
          if (gift) this.addRelic(gift.id);
          else if (this.config.deep) this.giveBoons(rng, 1);
        }
      } else {
        this.heal(this.player.maxHp);
      }
    }
    this.log += accept ? 'a' : 'x';
    f.used = true;
    this.phase = 'play';
  }

  addRelic(id: RelicId) {
    // (before version 28, what fused relics grant was added in again: see GRANT_LOG_VERSION)
    this.relics[id] = (this.config.grant ? this.own(id) : this.r(id)) + 1;
    this.relicLog.push(id);
    this.events.push({ t: 'relic', id });
    const school = this.config.paths ? SCHOOL_OF[id] : undefined;
    if (school && !this.schools.includes(school) && this.schools.length < MAX_SCHOOLS) this.schools.push(school);
    if (id === 'heart') {
      this.changeMaxHp(3);
      this.heal(3);
    } else if (id === 'crown') {
      this.changeMaxHp(-3);
    } else if (id === 'glass') {
      const before = this.player.maxHp;
      this.changeMaxHp(-Math.ceil(this.player.maxHp / 3));
      this.glassCuts.push(before - this.player.maxHp);
    }
  }

  /** The most max HP you can have: 99, or 299 with the retuned rules. */
  get maxHpCap(): number {
    return this.config.retune ? RETUNE_HP_CAP : MAX_HP_CAP;
  }

  private changeMaxHp(delta: number) {
    const before = this.player.maxHp;
    this.player.maxHp = Math.min(this.maxHpCap, Math.max(1, this.player.maxHp + delta));
    this.player.hp = Math.min(this.player.hp, this.player.maxHp);
    if (delta > 0) this.events.push({ t: 'maxhp', amount: delta });
    // Retuned: max HP that won't fit under the cap heals you instead.
    const over = delta > 0 && this.config.retune ? before + delta - this.player.maxHp : 0;
    if (over > 0) this.heal(over);
  }

  /** The most blood shield the Crimson Rose holds: a quarter of max HP. */
  bloodShieldCap(): number {
    return Math.floor(this.player.maxHp / 4);
  }

  /** One bolt of your lightning lands: Static Coils make it hit harder, and Stormglass leaves the foe charged. */
  private shock(e: Enemy, dmg: number) {
    this.damageEnemy(e, dmg + this.r('coil'), 'bolt');
    if (this.r('stormglass') && !e.dead) e.charged = true;
  }

  /**
   * Lightning that starts on one foe and chains on like the Storm Rune's: one more foe for each
   * Iron Conductor. Static Coils make every bolt hit harder.
   */
  private chainLightning(first: Enemy, dmg: number) {
    const targets = this.alive.filter((f) => f !== first);
    let from: Pos = { x: this.player.x, y: this.player.y };
    let t: Enemy | undefined = first;
    for (let i = 0; i <= this.r('conductor') && t; i++) {
      this.events.push({ t: 'bolt', from, to: { x: t.x, y: t.y } });
      from = { x: t.x, y: t.y };
      this.shock(t, dmg);
      t = targets.length ? targets.splice(Math.floor(this.combat() * targets.length), 1)[0] : undefined;
    }
  }

  private heal(amount: number) {
    // Heat 5: all healing halved (rounded up, so a heal of 1 still heals).
    if (this.heatAt(5)) amount = Math.ceil(amount / 2);
    const before = this.player.hp;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + amount);
    const healed = this.player.hp - before;
    if (healed > 0) this.events.push({ t: 'heal', amount: healed });
    // Crimson Rose: what spills over the top thickens into a blood shield.
    if (this.r('rose') && amount > healed) {
      const was = this.bloodShield;
      this.bloodShield = Math.min(this.bloodShieldCap(), this.bloodShield + amount - healed);
      if (this.bloodShield > was) this.events.push({ t: 'pathfx', id: 'rose', x: this.player.x, y: this.player.y, n: this.bloodShield - was });
    }
  }

  // ---------- damage ----------

  private damageEnemy(e: Enemy, amount: number, kind: HitKind, crit = false) {
    if (e.dead || amount <= 0) return;
    if (e.shield > 0 && kind !== 'burn') {
      e.shield--;
      this.events.push({ t: 'eblock', id: e.id, x: e.x, y: e.y });
      return;
    }
    e.hp -= amount;
    this.events.push({ t: 'hit', id: e.id, x: e.x, y: e.y, amount, kind, crit });
    if (e.asleep) this.wake(e, false);
    if (e.hp <= 0) this.killEnemy(e);
  }

  /** A sleeper wakes, and its cry wakes the others close by. */
  private wake(e: Enemy, alarm: boolean) {
    if (!e.asleep) return;
    e.asleep = false;
    this.events.push({ t: 'wake', id: e.id, x: e.x, y: e.y, alarm });
    for (const o of this.enemies) {
      if (o !== e && o.asleep && !o.dead && Math.abs(o.x - e.x) + Math.abs(o.y - e.y) <= 2) this.wake(o, true);
    }
  }

  private killEnemy(e: Enemy) {
    e.dead = true;
    e.hp = 0;
    this.events.push({ t: 'kill', id: e.id, x: e.x, y: e.y, kind: e.kind, ally: e.ally, elite: e.elite });
    // A plague monk breaks into a puff of mist where it stood.
    if (e.kind === 'monk' && this.config.story?.mist && !this.isWall(e.x, e.y)) {
      this.mist[e.y * W + e.x] = true;
      this.terrain++;
    }
    // An Ember Imp bursts into a pool of lava.
    if (e.kind === 'imp' && !this.isWall(e.x, e.y) && !(e.x === this.stairs.x && e.y === this.stairs.y)) {
      this.lava[e.y * W + e.x] = true;
      this.terrain++;
    }
    if (e.ally) return;

    this.kills++;
    this.killsThisTurn++;
    if (this.boons.mend) this.heal(this.boons.mend);
    if (this.mode === 'horde') {
      this.horde.score += this.hordePoints((isBoss(e) ? 250 : e.elite ? 30 : 10) * this.hordeMult());
      if (this.config.surge) this.horde.charge += isBoss(e) ? 6 : e.elite ? 2 : 1;
      // Felling a Horde boss steadies you for what comes next.
      if (this.config.surge && isBoss(e)) this.heal(3);
      if (this.config.waves && (e.elite || isBoss(e)) && !this.sparks.some((p) => p.x === e.x && p.y === e.y)) this.sparks.push({ x: e.x, y: e.y });
    }
    if (this.player.hp <= 3) this.stats.lowHpKills++;
    this.stats.kinds[e.kind] = (this.stats.kinds[e.kind] ?? 0) + 1;
    this.stats.maxKillsInTurn = Math.max(this.stats.maxKillsInTurn, this.killsThisTurn);
    if (e.elite) this.stats.elites++;
    // Elite Court: an elite leaves a potion where it fell, if there isn't one on the floor already.
    if (e.elite && this.config.omen === 'elitecourt' && !this.potion && !this.isWall(e.x, e.y) && !this.isLava(e.x, e.y) && !(e.x === this.stairs.x && e.y === this.stairs.y) && !(this.feature && !this.feature.used && this.feature.x === e.x && this.feature.y === e.y)) this.potion = { x: e.x, y: e.y };
    if (isBoss(e)) {
      this.stats.bosses[e.kind] = (this.stats.bosses[e.kind] ?? 0) + 1;
      if (this.player.hp === 1) this.stats.bossAtOneHp = true;
      if (this.hero === 'paladin') this.heal(this.player.maxHp);
    }

    if (this.r('fang')) {
      this.events.push({ t: 'drain', x: e.x, y: e.y, amount: this.r('fang') });
      this.heal(this.r('fang'));
    }
    if (this.r('lantern') && this.kills % 6 === 0) {
      // Late rules: its max HP stops at LANTERN_CAP a copy; it still heals.
      const grow = this.config.late ? Math.max(0, Math.min(this.r('lantern'), LANTERN_CAP * this.r('lantern') - this.lanternHp)) : this.r('lantern');
      const before = this.player.maxHp;
      if (grow > 0) this.changeMaxHp(grow);
      // (version 28: only what really fit under the max HP cap)
      this.lanternHp += this.config.grant ? this.player.maxHp - before : grow;
      this.heal(this.r('lantern'));
    }
    if (this.r('harvest')) this.harvestBonus += this.r('harvest');

    // Raise the dead before anything else claims the tile.
    const raiseChance = (this.hero === 'necro' ? 0.3 : 0) + 0.15 * this.r('necro');
    // Barrow Sigil: every few kills rise for sure (and roll no dice, so nothing else shifts).
    const sure = this.r('sigil') > 0 && this.kills % sigilEvery(this.r('sigil')) === 0;
    if (!isBoss(e) && this.allies.length < this.thrallCap() && (sure || (raiseChance && this.combat() < raiseChance))) {
      if (sure) this.events.push({ t: 'pathfx', id: 'sigil', x: e.x, y: e.y });
      this.raiseThrall(e.x, e.y);
    }

    if (e.elite === 'splitting') {
      let spawned = 0;
      for (const d of DIRS) {
        if (spawned >= 2) break;
        const x = e.x + d.x;
        const y = e.y + d.y;
        if (!this.isFree(x, y) || this.alive.length >= MAX_ENEMIES) continue;
        const child = this.makeEnemy(e.kind, x, y);
        child.maxHp = child.hp = 1;
        this.events.push({ t: 'summon', x, y });
        spawned++;
      }
    }
    if (e.elite === 'explosive') {
      this.events.push({ t: 'burst', x: e.x, y: e.y });
      for (const d of DIRS8) {
        const x = e.x + d.x;
        const y = e.y + d.y;
        if (x === this.player.x && y === this.player.y) this.hurtPlayer(2, null, 'an exploding foe');
        const u = this.unitAt(x, y);
        if (u) this.damageEnemy(u, 2, 'burst');
      }
    }
    if (this.r('wildfire') && e.burn > 0) {
      for (const d of DIRS8) {
        const n = this.enemyAt(e.x + d.x, e.y + d.y);
        if (n) {
          n.burn = 3;
          n.burnDmg = Math.max(n.burnDmg, e.burnDmg);
        }
      }
    }
    // Winter's Breath: the cold of a death settles on whatever stood around it.
    if (this.r('nova')) {
      this.events.push({ t: 'pathfx', id: 'nova', x: e.x, y: e.y });
      for (const d of DIRS8) {
        const n = this.enemyAt(e.x + d.x, e.y + d.y);
        if (n) this.frostbite(n, this.r('nova'));
      }
    }
    // Heart of Winter: a frozen foe shatters, and the shards cut and freeze what's near.
    if (this.r('winter') && e.frozen > 0) {
      this.events.push({ t: 'shatter', x: e.x, y: e.y });
      this.events.push({ t: 'pathfx', id: 'winter', x: e.x, y: e.y });
      const shard = Math.max(1, Math.ceil(e.maxHp / 3));
      for (const f of this.alive.filter((o) => Math.max(Math.abs(o.x - e.x), Math.abs(o.y - e.y)) <= 2)) {
        if (f.dead) continue;
        this.damageEnemy(f, shard, 'burst');
        if (!f.dead) this.frostbite(f, 1);
      }
    }
    if (this.r('bloom')) {
      this.events.push({ t: 'burst', x: e.x, y: e.y });
      for (const d of DIRS8) {
        const n = this.enemyAt(e.x + d.x, e.y + d.y);
        if (n) this.damageEnemy(n, this.r('bloom'), 'burst');
      }
    }
    if (this.r('storm')) {
      const targets = this.alive;
      const strikes = 1 + this.r('conductor');
      let from: Pos = { x: e.x, y: e.y };
      for (let i = 0; i < strikes && targets.length; i++) {
        const idx = Math.floor(this.combat() * targets.length);
        const t = targets.splice(idx, 1)[0];
        this.events.push({ t: 'bolt', from, to: { x: t.x, y: t.y } });
        from = { x: t.x, y: t.y };
        this.shock(t, this.r('storm') + 1);
        if (this.r('plasma') && !t.dead) {
          t.burn = 3;
          t.burnDmg = Math.max(t.burnDmg, this.r('ember'));
        }
      }
    }
  }

  /** The chance a blow misses you: Grave Dust, the Rogue's footwork and Shade Step. */
  dodgeChance(): number {
    const veil = this.boons.veil * 0.05;
    return Math.min(veil ? 0.6 : 0.5, this.r('dust') * 0.2 + (this.hero === 'rogue' ? 0.15 : 0) + veil);
  }

  private hurtPlayer(amount: number, src: Enemy | null, cause = 'the dark') {
    if (this.phase === 'dead') return;
    const from = src ? ENEMY_INFO[src.kind].name : cause;
    const dodge = this.dodgeChance();
    if (dodge && this.combat() < dodge) {
      this.events.push({ t: 'dodge', src: from });
      this.stats.dodges++;
      return;
    }
    if (this.shieldCharges > 0) {
      this.shieldCharges--;
      this.events.push({ t: 'block', src: from });
      return;
    }
    amount = this.landed(amount);
    // Crimson Rose: the blood shield takes what it can first.
    if (this.bloodShield > 0) {
      const soak = Math.min(this.bloodShield, amount);
      this.bloodShield -= soak;
      amount -= soak;
      this.events.push({ t: 'pathfx', id: 'rose', x: this.player.x, y: this.player.y, n: -soak });
      if (amount <= 0) {
        this.events.push({ t: 'block', src: from });
        return;
      }
    }
    const hpBefore = this.player.hp;
    this.player.hp -= amount;
    this.hurtThisFloor = true;
    if (this.config.late && this.hero === 'barbarian' && this.player.hp > 0) {
      const share = (this.player.maxHp - this.player.hp) / this.player.maxHp;
      this.rageHold = { share: Math.max(share, this.rageHold.turns > 0 ? this.rageHold.share : 0), turns: RAGE_HOLD };
    }
    this.events.push({ t: 'hurt', amount, src: from, id: src?.id, elite: src?.elite, before: hpBefore });
    if (src?.elite === 'vampiric') src.hp = Math.min(src.maxHp, src.hp + 1);
    if (src && this.r('thorns')) this.damageEnemy(src, this.r('thorns'), 'thorns');
    if (this.r('spite')) this.spiteCharge = Math.min(this.player.maxHp, this.spiteCharge + amount * this.r('spite'));
    // Lightning Rod: the blow draws the storm down on whoever struck it.
    if (src && !src.dead && !src.ally && this.r('rod')) {
      this.events.push({ t: 'pathfx', id: 'rod', x: src.x, y: src.y, from: { x: this.player.x, y: this.player.y } });
      this.chainLightning(src, 3 * this.r('rod'));
    }
    // Rime Cloak: the cold runs up the arm that struck you.
    if (src && !src.dead && !src.ally && this.r('rime')) {
      this.frostbite(src, this.r('rime'));
      this.events.push({ t: 'pathfx', id: 'rime', x: src.x, y: src.y, from: { x: this.player.x, y: this.player.y } });
    }
    if (this.player.hp <= 0) {
      if (this.r('phylactery') && !this.phylacteryUsed) {
        this.phylacteryUsed = true;
        this.stats.revived = true;
        this.revivedOn = this.floor;
        this.player.hp = this.r('vheart') ? this.player.maxHp : 1;
        this.events.push({ t: 'revive' });
        return;
      }
      // Phoenix Feather: up from the ashes, and the floor goes up in flames.
      if (this.r('phoenix') && !this.phoenixUsed) {
        this.phoenixUsed = true;
        this.stats.revived = true;
        this.revivedOn = this.floor;
        this.player.hp = Math.max(1, Math.ceil(this.player.maxHp / 2));
        this.events.push({ t: 'revive' });
        this.events.push({ t: 'pathfx', id: 'phoenix', x: this.player.x, y: this.player.y });
        const fire = Math.max(5, Math.ceil(this.player.maxHp / 10));
        for (const f of this.alive) {
          f.burn = 3;
          f.burnDmg = Math.max(f.burnDmg, fire);
          this.events.push({ t: 'burst', x: f.x, y: f.y });
        }
        return;
      }
      if (this.candlesUsed < this.boons.candle) {
        this.candlesUsed++;
        this.stats.revived = true;
        this.revivedOn = this.floor;
        this.player.hp = 1;
        this.events.push({ t: 'revive' });
        return;
      }
      this.player.hp = 0;
      this.phase = 'dead';
      this.killedBy = src ? ENEMY_INFO[src.kind].name : cause;
      const foes = this.alive;
      const away = Math.abs(this.player.x - this.stairs.x) + Math.abs(this.player.y - this.stairs.y);
      this.deathInfo = {
        cause: this.killedBy,
        kind: src?.kind ?? null,
        hpBefore,
        maxHp: this.player.maxHp,
        cleared: foes.length === 0,
        nearStairs: this.stairsOpen && away === 1,
        lastFoe: Boolean(src) && foes.length === 1 && foes[0] === src,
        telegraphed: this.telegraphed,
        revivedHere: this.revivedOn === this.floor,
        by: src?.id,
      };
      this.events.push({ t: 'death' });
    }
  }

  // ---------- Act II: plague mist and the Vespers hold-out ----------

  /** Whether a tile is in the plague mist. */
  inMist(x: number, y: number): boolean {
    return Boolean(this.mist[y * W + x]);
  }

  /** A few patches of mist, each spreading over several tiles, never on the stairs or where you arrive. */
  private placeMist(patches: number) {
    const rng = mulberry32(hashSeed(this.seed, 'mist', this.floor));
    const open: Pos[] = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (this.isWall(x, y) || (x === START.x && y === START.y) || (x === this.stairs.x && y === this.stairs.y)) continue;
        open.push({ x, y });
      }
    }
    for (let p = 0; p < patches && open.length; p++) {
      let at: Pos | undefined = open[Math.floor(rng() * open.length)];
      for (let n = randInt(rng, 3, 5); at && n > 0; n--) {
        this.mist[at.y * W + at.x] = true;
        const from: Pos = at;
        const next = open.filter((t) => Math.abs(t.x - from.x) + Math.abs(t.y - from.y) === 1 && !this.mist[t.y * W + t.x]);
        at = next.length ? next[Math.floor(rng() * next.length)] : undefined;
      }
    }
  }

  /** Burn the mist away within `reach` of you. */
  private clearMist(reach: number) {
    let cleared = false;
    for (let y = this.player.y - reach; y <= this.player.y + reach; y++) {
      for (let x = this.player.x - reach; x <= this.player.x + reach; x++) {
        if (!this.inBounds(x, y) || !this.mist[y * W + x]) continue;
        this.mist[y * W + x] = false;
        cleared = true;
      }
    }
    if (cleared) this.terrain++;
  }

  /** Candles keep the mist off you; linger in it and the plague bites every few turns. */
  private mistTurn() {
    if (!this.config.story?.mist || this.isOver()) return;
    if (this.r('candle')) this.clearMist(1);
    if (!this.inMist(this.player.x, this.player.y)) {
      this.mistTurns = 0;
      return;
    }
    this.mistTurns++;
    if (this.mistTurns % MIST_BITE === 0) this.hurtPlayer(1, null, 'the plague mist');
  }

  /** Vespers: the bell tolls and the next wave of the choir pours in from the edges. The toll blows
   * the plague mist off the floor (so the puffs the fallen monks leave don't build up into a fog to
   * hide in) and steadies you for 1 HP. */
  private vespersWave() {
    const h = this.holdout!;
    h.wave++;
    if (this.mist.some(Boolean)) {
      this.mist.fill(false);
      this.mistTurns = 0;
      this.terrain++;
    }
    this.heal(1);
    const rng = mulberry32(hashSeed(this.seed, 'vespers', this.floor, h.wave));
    const p = this.player;
    const spots: Pos[] = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
        if (edge && !this.isWall(x, y) && !this.unitAt(x, y) && Math.abs(x - p.x) + Math.abs(y - p.y) >= 3) spots.push({ x, y });
      }
    }
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    const roster: { kind: EnemyKind; w: number }[] = [{ kind: 'monk', w: 6 }, { kind: 'ghoul', w: 3 }, { kind: 'archer', w: 2 }];
    const count = Math.min(MAX_ENEMIES - 1, 2 + h.wave, spots.length);
    for (let i = 0; i < count; i++) this.makeEnemy(weightedPick(rng, roster, (r) => r.w).kind, spots[i].x, spots[i].y);
    this.events.push({ t: 'toll' });
    this.events.push({ t: 'wave', wave: h.wave, boss: false, of: h.of });
  }

  private checkCleared() {
    if (this.mode === 'horde') return;
    // Vespers: the stairs wait until the last wave of the choir is down.
    if (this.holdout && this.holdout.wave < this.holdout.of) {
      if (this.alive.length === 0) this.vespersWave();
      return;
    }
    if (!this.stairsOpen && this.alive.length === 0) {
      this.stairsOpen = true;
      this.warnings = [];
      if (this.floor >= 3 && !this.hurtThisFloor) this.stats.cleanFloors++;
      // A breather for new players: clearing one of the first five floors heals 1 HP.
      if (this.config.mercy && this.floor <= 5) this.heal(1);
      this.events.push({ t: 'stairs' });
    }
  }

  // ---------- the world's turn ----------

  private endTurn() {
    this.turns++;
    if (this.rageHold.turns > 0) this.rageHold.turns--;
    this.turnRelics();
    // Plague Mask: whatever stands next to you at the end of your turn suffers.
    const mask = this.r('mask');
    if (mask) {
      for (const d of DIRS) {
        const foe = this.enemyAt(this.player.x + d.x, this.player.y + d.y);
        if (foe) this.damageEnemy(foe, mask, 'mask');
      }
    }
    // Hex Doll: every hexed foe withers a little more.
    for (const f of this.alive) if (f.hex > 0) this.damageEnemy(f, f.hex, 'mask');
    // Thralls act first.
    for (const a of this.allies) {
      if (a.dead) continue;
      if (a.frozen > 0) {
        a.frozen--;
        continue;
      }
      this.allyAct(a);
    }
    this.resolveWarnings();
    if (this.phase === 'dead') return;

    const dist = this.distanceMap(this.player, false);
    const ghostDist = this.distanceMap(this.player, true);
    for (const e of [...this.enemies]) {
      if (e.dead || e.ally) continue;
      // A sleeper stirs only if you end your turn right beside it.
      if (e.asleep) {
        if (this.adjacentToPlayer(e)) this.wake(e, false);
        continue;
      }
      if (e.burn > 0) {
        e.burn--;
        this.damageEnemy(e, e.burnDmg, 'burn');
        if (e.dead) continue;
      }
      if (e.frozen > 0) {
        e.frozen--;
        continue;
      }
      const moves = e.elite === 'swift' ? 2 : 1;
      for (let i = 0; i < moves && !e.dead && !this.isOver(); i++) {
        this.enemyAct(e, this.ghostly(e) ? ghostDist : dist);
      }
      if (this.isOver()) break;
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.mistTurn();
    this.checkCleared();
    this.reaperAct();
    if (this.mode === 'horde') this.hordeTick();
  }

  // ---------- Death ----------

  private reaperDue(): boolean {
    if (this.mode === 'horde') return this.horde.wave >= this.hordeDeathWave();
    return Boolean(this.config.reaper) && (this.floor >= this.reaperFloor() || this.lingerFloor());
  }

  /** Endless, before Death's own floors: he only comes if you linger. */
  private lingerFloor(): boolean {
    return Boolean(this.config.linger && this.config.reaper) && this.mode === 'endless' && this.floor < this.reaperFloor();
  }

  /** Turns until Death rises, while that's worth showing (0 when it isn't). */
  deathCountdown(): number {
    if (this.mode === 'horde' || !this.reaperDue() || this.reaperIn <= 0 || (this.reaper && !this.reaper.waiting)) return 0;
    if (this.lingerFloor() && this.reaperIn > LINGER_WARN) return 0;
    return this.reaperIn;
  }

  /** The floor Death walks from: 150, or 60 in the Hunt, or 100 from Heat 2. */
  reaperFloor(): number {
    return this.config.hunt ? HUNT_REAPER_FLOOR : this.heatAt(2) ? HEAT_REAPER_FLOOR : REAPER_FLOOR;
  }

  /** Whether this run's Heat has reached `level` (Endless only). */
  heatAt(level: number): boolean {
    return (this.config.heat ?? 0) >= level;
  }

  /** Death rises in the far corner when his time comes, then walks straight at you through the walls. */
  private reaperAct() {
    if (!this.reaperDue() || this.isOver()) return;
    const p = this.player;
    if (!this.reaper || this.reaper.waiting) {
      if (this.reaperIn > 0) this.reaperIn--;
      if (this.reaperIn === LINGER_WARN && this.lingerFloor()) this.events.push({ t: 'stir', turns: this.reaperIn });
      if (this.reaperIn > 0) return;
      // Rising where he waited, or (before log version 11) in the corner farthest from you now.
      // If you stand on his square as he rises, he rises in the far corner instead.
      const onHim = this.reaper && this.config.fair && this.reaper.x === p.x && this.reaper.y === p.y;
      const at = this.reaper && !onHim ? this.reaper : this.farCorner();
      this.reaper = { x: at.x, y: at.y, frozen: 0 };
      this.events.push({ t: 'reaperrise', x: at.x, y: at.y });
      return;
    }
    const r = this.reaper;
    if (r.frozen > 0) {
      r.frozen--;
      return;
    }
    // In the Horde he walks every other turn: something to keep away from while you fight.
    if (this.mode === 'horde' && this.turns % 2) return;
    // From floor 275 he quickens: two steps every other turn.
    const steps = this.floor >= this.reaperFloor() + 125 && this.turns % 2 === 0 ? 2 : 1;
    for (let i = 0; i < steps; i++) {
      const gx = p.x - r.x;
      const gy = p.y - r.y;
      if (Math.abs(gx) >= Math.abs(gy)) r.x += Math.sign(gx);
      else r.y += Math.sign(gy);
      this.events.push({ t: 'reaperstep', x: r.x, y: r.y });
      if (r.x === p.x && r.y === p.y) return this.reap();
    }
  }

  private farCorner(): Pos {
    const p = this.player;
    const corners = [{ x: 0, y: 0 }, { x: W - 1, y: 0 }, { x: 0, y: H - 1 }, { x: W - 1, y: H - 1 }];
    return corners.reduce((a, b) => (Math.abs(b.x - p.x) + Math.abs(b.y - p.y) > Math.abs(a.x - p.x) + Math.abs(a.y - p.y) ? b : a));
  }

  // ---------- Horde ----------

  /** The arena: the first floor's layout, emptied, with no stairs. The first wave comes in two turns. */
  private openArena() {
    this.enemies = [];
    this.potion = null;
    this.feature = null;
    this.secret = null;
    this.vault = null;
    this.stairs = { x: -9, y: -9 };
    this.horde.next = 2;
    // Into the fight with two relics and a little extra life.
    for (let i = 0; i < 2; i++) {
      const gift = this.randomRelic(mulberry32(hashSeed(this.seed, 'horde-gift', i)), (r) => r.rarity === 'common' || r.rarity === 'rare');
      if (gift) this.addRelic(gift.id);
    }
    this.changeMaxHp(4);
    this.heal(4);
  }

  /** The score multiplier: up by one for every two turns in a row with a kill. */
  hordeMult(): number {
    return Math.min(HORDE_MAX_MULT + (this.r('drum') ? 1 : 0), 1 + Math.floor(this.horde.chain / 2));
  }

  /** The wave Death joins the Horde. */
  hordeDeathWave(): number {
    return this.r('invitation') ? INVITATION_DEATH_WAVE : HORDE_DEATH_WAVE;
  }

  /** Points scored in the Horde, raised by the Reaper's Invitation. */
  private hordePoints(n: number): number {
    return this.r('invitation') ? Math.round(n * INVITATION_RATE) : n;
  }

  /** Horde achievements earned this run, besides the wave milestones. */
  hordeFeats(): string[] {
    const h = this.horde;
    const feats: string[] = [];
    if (h.bestMult >= HORDE_MAX_MULT) feats.push('hordeunbroken');
    if (h.untouched) feats.push('hordeuntouched');
    if (h.level >= 10) feats.push('hordeovercharged');
    if (h.deathWaves >= 10) feats.push('hordedanced');
    for (const [id, need] of [['horde10k', 10_000], ['horde50k', 50_000], ['horde100k', 100_000]] as const) if (h.score >= need) feats.push(id);
    return feats;
  }

  /** After each turn: keep the kill chain, reward a cleared wave, and bring the next one. */
  private hordeTick() {
    const h = this.horde;
    // One quiet turn is forgiven (two with the War Drum); one more breaks the chain.
    if (this.killsThisTurn > 0) {
      h.chain++;
      h.idle = 0;
    } else if (++h.idle > 1 + (this.r('drum') ? 1 : 0)) h.chain = 0;
    h.bestMult = Math.max(h.bestMult, this.hordeMult());
    if (this.isOver()) return;
    if (!h.cleared && this.alive.length === 0) {
      h.cleared = true;
      const bonus = this.hordePoints(50 * h.wave);
      h.score += bonus;
      if (h.wave >= 10 && !this.hurtThisFloor) h.untouched = true;
      this.events.push({ t: 'wavecleared', wave: h.wave, bonus });
      // A potion after every second wave (every wave with the surge bar), somewhere in the arena.
      if ((this.config.surge || h.wave % 2 === 0) && !this.potion) this.potion = this.randomFreeTile(mulberry32(hashSeed(this.seed, 'horde-potion', h.wave)), 0);
      if (this.config.waves) this.hordeDrop();
      h.next = Math.min(h.next, 2);
      if (!this.config.surge && h.wave % HORDE_GIFT_EVERY === 0) {
        this.offer = this.makeOffer();
        this.phase = 'choose';
        return;
      }
    }
    // The bar is full: a relic, a boon, or the Soul Forge.
    if (this.config.surge && h.charge >= h.need) {
      h.charge -= h.need;
      h.level++;
      h.need = Math.min(SURGE_MAX, h.need + SURGE_STEP);
      this.offer = this.makeOffer();
      this.phase = 'choose';
      this.events.push({ t: 'surge' });
      return;
    }
    // With the surge bar, a boss wave is a duel: no new wave until the boss falls.
    if (this.config.surge && this.alive.some((e) => isBoss(e))) return;
    if (--h.next <= 0) this.spawnWave();
  }

  /** Grave Magnet: pickups within reach of where you step fly to you. */
  private magnetPull(x: number, y: number) {
    const reach = magnetRange(this.r('magnet'));
    if (!reach) return;
    const near = (p: Pos) => Math.abs(p.x - x) + Math.abs(p.y - y) <= reach && !(p.x === x && p.y === y);
    const from: MagnetPull[] = [];
    if (this.potion && near(this.potion)) {
      from.push({ ...this.potion, kind: 'potion' });
      this.potion = { x, y };
    }
    this.sparks = this.sparks.map((p) => {
      if (!near(p)) return p;
      from.push({ ...p, kind: 'spark' });
      return { x, y };
    });
    const f = this.feature;
    if (f && !f.used && f.kind !== 'forge' && near(f)) {
      from.push({ x: f.x, y: f.y, kind: f.kind });
      this.feature = { ...f, x, y };
    }
    if (from.length) this.events.push({ t: 'magnet', from, x, y });
  }

  /** Horde: now and then a held wave leaves a chest, shrine or fountain behind. */
  private hordeDrop() {
    if (this.feature && !this.feature.used) return;
    const rng = mulberry32(hashSeed(this.seed, 'horde-drop', this.horde.wave));
    const roll = rng();
    if (!this.r('spade') && (this.horde.wave < 2 || roll >= HORDE_DROP_CHANCE)) return;
    const kind = weightedPick(rng, ['chest', 'shrine', 'fountain'] as FeatureKind[], (k) => (k === 'chest' ? 4 : k === 'shrine' ? 3 : 2));
    const spot = this.randomFreeTile(rng, 1);
    if (!spot) return;
    this.feature = { ...spot, kind, used: false };
    this.events.push({ t: 'drop', kind });
  }

  /** Horde: a new wave counts as a new floor for relics that work floor by floor. */
  private waveStart(boss: boolean) {
    this.harvestBonus = 0;
    this.shieldCharges = this.r('mirror') + this.boons.ward;
    if (this.r('vheart') && boss) this.phylacteryUsed = false;
    if (this.hero === 'knight' && this.horde.wave > 1) this.heal(this.secondWind());
    const candle = this.r('candle');
    if (candle && !this.config.retune) this.heal(candle * 2);
    if (this.r('tome') && this.horde.wave % 3 === 0) {
      const gift = this.randomRelic(mulberry32(hashSeed(this.seed, 'tome-wave', this.horde.wave)), () => true);
      if (gift) this.addRelic(gift.id);
    }
    const hell = this.r('hellfire');
    if (hell) {
      for (const e of this.alive) this.damageEnemy(e, hell * 2, 'hellfire');
      if (this.player.hp > 1) {
        this.player.hp -= 1;
        this.events.push({ t: 'hurt', amount: 1, src: 'your Hellfire Pact', cost: true });
      }
    }
    if (candle && this.config.retune) this.heal(candle * 2);
  }

  private spawnWave() {
    const h = this.horde;
    h.wave++;
    h.cleared = false;
    // A wave counts as untouched if you clear it without a hit after it arrives.
    this.hurtThisFloor = false;
    if (this.reaper) h.deathWaves++;
    // Foes are as tough as they would be this deep in the crypt.
    this.floor = 1 + Math.floor(h.wave * 0.7);
    const rng = mulberry32(hashSeed(this.seed, 'wave', h.wave));
    const boss = h.wave % 5 === 0;
    const room = MAX_ENEMIES - this.alive.length;
    const adds = this.config.surge ? 1 + Math.floor(h.wave / 10) : 1 + Math.floor(h.wave / 10);
    const count = Math.min(room, boss ? 1 + adds : 2 + Math.floor(h.wave * (this.config.surge ? 0.4 : 0.45)));
    // They come in at the edges, never right beside you.
    const p = this.player;
    const spots: Pos[] = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
        if (!edge || this.isWall(x, y) || this.unitAt(x, y) || Math.abs(x - p.x) + Math.abs(y - p.y) < 3) continue;
        spots.push({ x, y });
      }
    }
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    const all: { kind: EnemyKind; from: number; w: number }[] = [
      { kind: 'ghoul', from: 1, w: 10 },
      { kind: 'bat', from: 1, w: 7 },
      { kind: 'archer', from: 2, w: 6 },
      { kind: 'brute', from: 4, w: 4 },
      { kind: 'wraith', from: 6, w: 5 },
      { kind: 'boneknight', from: 10, w: 4 },
      { kind: 'imp', from: 14, w: 4 },
      { kind: 'voideye', from: 18, w: 4 },
    ];
    const roster = all.filter((r) => h.wave >= r.from);
    const eliteChance = Math.min(0.4, 0.03 * h.wave);
    for (let i = 0; i < count && i < spots.length; i++) {
      const s = spots[i];
      if (boss && i === 0) {
        const kind = (['boss', 'abbot', 'lich'] as EnemyKind[])[(h.wave / 5 - 1) % 3];
        const e = this.makeEnemy(kind, s.x, s.y);
        e.maxHp = e.hp = ENEMY_INFO[kind].hp + (this.config.surge ? 1 : 4) * h.wave;
        e.dmg = ENEMY_INFO[kind].dmg + Math.floor(h.wave / 8);
        continue;
      }
      const e = this.makeEnemy(weightedPick(rng, roster, (r) => r.w).kind, s.x, s.y);
      if (rng() < eliteChance) this.makeElite(e, ELITE_MODS[Math.floor(rng() * ELITE_MODS.length)]);
    }
    h.next = boss ? 12 : HORDE_GAP;
    this.events.push({ t: 'wave', wave: h.wave, boss });
    if (this.config.waves) this.waveStart(boss);
    // Death joins late, and stays.
    if (h.wave >= this.hordeDeathWave() && !this.reaper) {
      const at = this.farCorner();
      this.reaper = { x: at.x, y: at.y, frozen: 0 };
      this.events.push({ t: 'reaperrise', x: at.x, y: at.y });
    }
  }

  /** Death's touch: no shield, dodge or second life stops it. */
  private reap() {
    const hpBefore = this.player.hp;
    const foes = this.alive;
    this.player.hp = 0;
    this.phase = 'dead';
    this.killedBy = 'Death';
    this.deathInfo = {
      cause: 'Death',
      kind: null,
      hpBefore,
      maxHp: this.player.maxHp,
      cleared: foes.length === 0,
      nearStairs: this.stairsOpen && Math.abs(this.player.x - this.stairs.x) + Math.abs(this.player.y - this.stairs.y) === 1,
      lastFoe: false,
      telegraphed: false,
      revivedHere: this.revivedOn === this.floor,
    };
    this.events.push({ t: 'death' });
  }

  /** Where each Whirling Skull is on its ring: an index into ORBIT_RING, advanced every turn. */
  orbitStep = 0;

  /** The tiles the Whirling Skulls stand on now. */
  orbitTiles(): Pos[] {
    const n = this.r('orbit');
    const out: Pos[] = [];
    for (let i = 0; i < n; i++) {
      const d = ORBIT_RING[(this.orbitStep + Math.round((i * ORBIT_RING.length) / n)) % ORBIT_RING.length];
      out.push({ x: this.player.x + d.x, y: this.player.y + d.y });
    }
    return out;
  }

  /** Whirling Skulls: each sweeps two tiles round its ring, striking every foe it passes once. */
  private sweepOrbit() {
    const n = this.r('orbit');
    if (!n) return;
    const struck = new Set<Enemy>();
    for (let step = 0; step < ORBIT_SPEED; step++) {
      this.orbitStep = (this.orbitStep + 1) % ORBIT_RING.length;
      for (const t of this.orbitTiles()) {
        const foe = this.enemyAt(t.x, t.y);
        if (!foe || struck.has(foe)) continue;
        struck.add(foe);
        this.damageEnemy(foe, ORBIT_DMG, 'orbit');
      }
    }
  }

  /** Bone Quiver: a dart in a random direction per relic, stopped by the first foe or wall. */
  private fireDarts() {
    const n = this.r('quiver');
    for (let i = 0; i < n; i++) {
      const d = ALL_DIRS[Math.floor(this.combat() * ALL_DIRS.length)];
      const from = { x: this.player.x, y: this.player.y };
      let to = from;
      let foe: Enemy | undefined;
      for (let k = 1; k <= DART_RANGE; k++) {
        const x = from.x + d.x * k;
        const y = from.y + d.y * k;
        if (x < 0 || y < 0 || x >= W || y >= H || this.isWall(x, y)) break;
        to = { x, y };
        foe = this.enemyAt(x, y);
        if (foe) break;
      }
      this.events.push({ t: 'dart', from, to, hit: Boolean(foe) });
      if (foe) this.damageEnemy(foe, DART_DMG, 'dart');
    }
  }

  /** Relics that act on their own every turn. */
  private turnRelics() {
    this.sweepOrbit();
    const wisp = this.r('wisp');
    if (wisp) {
      const targets = this.alive;
      if (targets.length) {
        const t = targets[Math.floor(this.combat() * targets.length)];
        this.events.push({ t: 'bolt', from: { x: this.player.x, y: this.player.y }, to: { x: t.x, y: t.y } });
        this.damageEnemy(t, wisp, 'bolt');
      }
    }
    // The Bell-Ringer's toll: everything next to you is struck and stunned.
    if (this.hero === 'bellringer' && this.turns % 6 === 0) {
      const near = this.alive.filter((e) => !e.ally && this.adjacentToPlayer(e));
      this.events.push({ t: 'ring', x: this.player.x, y: this.player.y });
      for (const e of near) {
        e.frozen = Math.max(e.frozen, 1);
        this.damageEnemy(e, 1, 'burst');
      }
      // The bell's ring blows the plague mist back.
      this.clearMist(MIST_TOLL_REACH);
      // Even Death stops to listen.
      if (this.reaper && Math.abs(this.reaper.x - this.player.x) + Math.abs(this.reaper.y - this.player.y) <= 2) this.reaper.frozen = Math.max(this.reaper.frozen, 1);
    }
    if (this.r('doom') && this.turns % 10 === 0 && this.alive.length) {
      this.events.push({ t: 'toll' });
      for (const e of this.alive) {
        this.events.push({ t: 'burst', x: e.x, y: e.y });
        this.damageEnemy(e, 4 * this.r('doom'), 'burst');
      }
    }
    const thunder = this.r('thunder');
    if (thunder && this.turns % 5 === 0 && this.alive.length) {
      for (let k = 0; k < thunder * 2 && this.alive.length; k++) {
        const targets = this.alive;
        const t = targets[Math.floor(this.combat() * targets.length)];
        this.events.push({ t: 'bolt', from: { x: t.x, y: t.y - 3 }, to: { x: t.x, y: t.y } });
        this.shock(t, 3);
      }
    }
    // With lingering, the ring only mends while there's still a fight (no pacing a cleared floor to heal).
    if (this.r('leech') && this.turns % 5 === 0 && (!this.config.linger || this.alive.length)) this.heal(this.r('leech'));
    if (this.r('hourglass') && this.turns % 8 === 0 && this.alive.length) {
      this.events.push({ t: 'timestop' });
      for (const e of this.alive) e.frozen = Math.max(e.frozen, 1);
      if (this.reaper) this.reaper.frozen = Math.max(this.reaper.frozen, 1);
    }
    this.checkCleared();
  }

  private resolveWarnings() {
    const pending = this.warnings;
    this.warnings = [];
    for (const w of pending) {
      if (w.x === this.player.x && w.y === this.player.y) {
        this.telegraphed = true;
        this.hurtPlayer(w.dmg, null, w.src);
        this.telegraphed = false;
      }
      const u = this.unitAt(w.x, w.y);
      if (u?.ally) this.damageEnemy(u, w.dmg, 'bolt');
      if (this.phase === 'dead') return;
    }
  }

  private adjacentToPlayer(e: Enemy): boolean {
    return Math.abs(e.x - this.player.x) + Math.abs(e.y - this.player.y) === 1;
  }

  private adjacentUnit(e: Enemy, ally: boolean): Enemy | undefined {
    for (const d of DIRS) {
      const u = this.unitAt(e.x + d.x, e.y + d.y);
      if (u && u.ally === ally) return u;
    }
    return undefined;
  }

  private attackPlayer(e: Enemy) {
    this.events.push({ t: 'eattack', id: e.id, dir: { x: this.player.x - e.x, y: this.player.y - e.y } });
    this.hurtPlayer(e.dmg + this.abyssDamage(), e);
  }

  /** A blow of this size as it lands on you, after Wyrm Scale and the Blood Moon. */
  private landed(amount: number): number {
    return Math.max(1, amount - this.scaleCut(amount)) + this.r('moon');
  }

  /**
   * How much Wyrm Scale takes off a blow: 1 a copy, or (retuned) 10% a copy when that's more,
   * so it still counts when foes hit for dozens.
   */
  scaleCut(amount: number): number {
    const n = this.r('scale');
    return this.config.retune ? Math.max(n, Math.floor((amount * n) / 10)) : n;
  }

  /** Whether the Blood Pact is multiplying your damage: at 4 HP or less, or (retuned) a quarter of max HP if that's more. */
  pactAwake(): boolean {
    const edge = this.config.retune ? Math.max(4, Math.floor(this.player.maxHp / 4)) : 4;
    return this.player.hp <= edge;
  }

  /**
   * What can hurt you after your next move if you stay put and nothing dies: telegraphed tiles under
   * you, foes that can reach you, the plague mist. It follows the foes' own rules in enemyAct (swift
   * foes act twice, brutes rest, bosses summon or cast on their turns, archers fire along their aim).
   * A worst case: dodges are left out, and a shield is taken to stop the smallest blows.
   */
  dangerNext(): DangerReport {
    const dangers: Danger[] = [];
    const p = this.player;
    if (this.phase !== 'play') return { dangers, total: 0, lethal: false };
    const add = (src: string, raw: number, hits: number, e?: Enemy) => {
      if (hits > 0) dangers.push({ src, id: e?.id, elite: e?.elite ?? null, hits, each: this.landed(raw) });
    };
    for (const w of this.warnings) if (w.x === p.x && w.y === p.y) add(w.src, w.dmg, 1);
    const dist = this.distanceMap(p, false);
    const ghostDist = this.distanceMap(p, true);
    for (const e of this.alive) {
      if (e.ally || e.asleep || e.frozen > 0) continue;
      // Burning foes take their burn first and may not live to act.
      if (e.burn > 0 && e.burnDmg >= e.hp) continue;
      const acts = e.elite === 'swift' ? 2 : 1;
      const melee = e.dmg + this.abyssDamage();
      const adjacent = this.adjacentToPlayer(e);
      const wades = this.isWater(e.x, e.y) && !FLYING.includes(e.kind) && e.kind !== 'drowned' && !isBoss(e);
      let hits = 0;
      let near = adjacent;
      let rest = e.rest;
      let aim = e.aim;
      for (let i = 0; i < acts; i++) {
        const turn = e.turns + 1 + i;
        if (wades && turn % 2 === 0) continue;
        const k = e.kind;
        if (k === 'archer' || k === 'voideye') {
          if (aim) {
            if (this.shotHits(e, aim)) {
              dangers.push({ src: ENEMY_INFO[k].name, id: e.id, elite: e.elite, hits: 1, each: this.landed(e.dmg) });
            }
            aim = null;
          } else aim = this.lineOfSight(e);
          continue;
        }
        if (k === 'thrall') continue;
        // Bosses spend some turns summoning or casting instead of striking.
        if (k === 'boss' && turn % (this.config.mercy && this.floor === 5 ? 5 : 4) === 0) continue;
        if ((k === 'abbot' || k === 'guest') && turn % 3 === 0) continue;
        if (k === 'lich' && (turn % 4 === 0 || turn % 3 === 0)) {
          if (turn % 4 === 0) break;
          continue;
        }
        if (near) {
          if (k === 'brute' && rest > 0) {
            rest--;
            continue;
          }
          hits++;
          // A brute rests after a blow; a boss beside you strikes whether it rested or not.
          if (k === 'brute') rest = 1;
          continue;
        }
        // Not beside you yet: one step closer, if a tile next to you is a step away. Another foe
        // standing there may die or move off first, so only walls (and you) count as blocking.
        if (k === 'brute' || k === 'boss' || k === 'abbot' || k === 'guest') {
          if (rest > 0) {
            rest--;
            continue;
          }
          rest = 1;
        }
        if (k === 'lich') continue;
        const ghost = this.ghostly(e);
        const map = ghost ? ghostDist : dist;
        if (map[e.y * W + e.x] === 2 && DIRS.some((d) => {
          const x = e.x + d.x;
          const y = e.y + d.y;
          return this.inBounds(x, y) && (ghost || !this.isWall(x, y)) && map[y * W + x] === 1;
        })) near = true;
      }
      add(ENEMY_INFO[e.kind].name, melee, hits, e);
    }
    if (this.config.story?.mist && !this.r('candle') && this.inMist(p.x, p.y) && (this.mistTurns + 1) % MIST_BITE === 0) add('the plague mist', 1, 1);
    // The shield stops the first blows, whatever their size: count it against the smallest.
    const blows = dangers.flatMap((d) => Array<number>(d.hits).fill(d.each)).sort((a, b) => a - b).slice(this.shieldCharges);
    const total = blows.reduce((a, b) => a + b, 0);
    const lives = (this.r('phylactery') && !this.phylacteryUsed) || this.candlesUsed < this.boons.candle;
    const report: DangerReport = { dangers, total, lethal: !lives && blows.length > 0 && total >= p.hp };
    if (!lives && !this.shieldCharges) {
      const bomb = this.alive.find((e) => !e.ally && e.elite === 'explosive' && Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) === 1);
      if (bomb && this.landed(2) >= p.hp) report.blast = { id: bomb.id, dmg: this.landed(2) };
    }
    return report;
  }

  /** Whether an archer's aimed shot would reach you, as archerAct flies it. */
  private shotHits(e: Enemy, dir: Pos): boolean {
    let x = e.x;
    let y = e.y;
    for (;;) {
      x += dir.x;
      y += dir.y;
      if (!this.inBounds(x, y) || this.isWall(x, y) || this.unitAt(x, y)) return false;
      if (x === this.player.x && y === this.player.y) return true;
    }
  }

  /**
   * Extra damage in the Abyss, so even unkillable builds eventually fall: 3% of max HP a floor
   * past ABYSS_FLOOR, or (retuned) 1 a floor in Endless and the story and 2 a floor in the Daily.
   */
  private abyssDamage(): number {
    const depth = this.floor - ABYSS_FLOOR;
    if (depth <= 0) return 0;
    if (this.config.retune) return depth * (this.mode === 'daily' ? 2 : 1);
    return Math.ceil((this.player.maxHp * depth * 3) / 100);
  }

  /** Miasma: MIASMA_SHARE% a copy (up to 4) of a blow you land reaches every other foe on the floor. */
  private miasma(hit: Enemy, dmg: number) {
    const n = Math.min(4, this.r('miasma'));
    const each = n ? Math.floor((dmg * MIASMA_SHARE * n) / 100) : 0;
    if (each <= 0) return;
    for (const other of this.alive) if (other !== hit && !other.dead) this.damageEnemy(other, each, 'miasma');
  }

  /** The Sanguine Blade's extra attack: a fifth of max HP a copy. */
  private sanguineEdge(): number {
    return Math.floor(this.player.maxHp / 5) * this.r('sanguine');
  }

  /** Foes go for the player, but will maul a thrall that blocks the way. */
  private meleeOrMove(e: Enemy, dist: number[], ghost: boolean): void {
    if (this.adjacentToPlayer(e)) return this.attackPlayer(e);
    const thrall = this.adjacentUnit(e, true);
    if (thrall) {
      this.events.push({ t: 'eattack', id: e.id, dir: { x: thrall.x - e.x, y: thrall.y - e.y } });
      this.damageEnemy(thrall, e.dmg, 'claw');
      return;
    }
    this.stepToward(e, dist, ghost);
  }

  private allyAct(a: Enemy) {
    // Allies leave sleepers be (a bite would wake them and everything near), so sneaking works.
    const foe = this.adjacentUnit(a, false);
    if (foe && !foe.asleep) {
      this.events.push({ t: 'eattack', id: a.id, dir: { x: foe.x - a.x, y: foe.y - a.y } });
      this.damageEnemy(foe, a.dmg, 'ally');
      this.checkCleared();
      return;
    }
    const foes = this.alive.filter((f) => !f.asleep);
    if (foes.length) {
      this.stepToward(a, this.distanceMap(foes.map((f) => ({ x: f.x, y: f.y })), false), false);
    } else if (Math.abs(a.x - this.player.x) + Math.abs(a.y - this.player.y) > 2) {
      this.stepToward(a, this.distanceMap(this.player, false), false);
    }
  }

  private enemyAct(e: Enemy, dist: number[]) {
    e.turns++;
    if (this.isWater(e.x, e.y) && !FLYING.includes(e.kind)) {
      // The Drowned are at home in it; everything else wades, losing every other turn.
      if (e.kind === 'drowned') {
        if (e.hp < e.maxHp) e.hp++;
      } else if (!isBoss(e) && e.turns % 2 === 0) return;
    }
    // A Phasing elite walks through walls (a Brute still rests between steps).
    if (e.elite === 'phasing' && WALKERS.includes(e.kind)) {
      if (e.kind === 'brute' && e.rest > 0) {
        e.rest--;
        return;
      }
      this.meleeOrMove(e, dist, true);
      if (e.kind === 'brute') e.rest = 1;
      return;
    }
    switch (e.kind) {
      case 'ghoul':
      case 'monk':
        this.meleeOrMove(e, dist, false);
        break;
      case 'bat':
        if (this.adjacentToPlayer(e)) this.attackPlayer(e);
        else if (this.combat() < 0.5) this.stepRandom(e);
        else this.stepToward(e, dist, false);
        break;
      case 'wraith':
        this.meleeOrMove(e, dist, true);
        break;
      case 'archer':
        this.archerAct(e, dist);
        break;
      case 'brute':
        if (e.rest > 0) {
          e.rest--;
          break;
        }
        this.meleeOrMove(e, dist, false);
        e.rest = 1;
        break;
      case 'boss':
        this.wardenAct(e, dist);
        break;
      case 'abbot':
        this.abbotAct(e, dist);
        break;
      case 'guest':
        this.guestAct(e, dist);
        break;
      case 'lich':
        this.lichAct(e, dist);
        break;
      case 'thrall':
        break;
      case 'drowned':
      case 'boneknight':
        this.meleeOrMove(e, dist, false);
        break;
      case 'imp':
        if (this.adjacentToPlayer(e)) this.attackPlayer(e);
        else if (this.combat() < 0.35) this.stepRandom(e);
        else this.stepToward(e, dist, false);
        break;
      case 'voideye':
        this.archerAct(e, dist);
        break;
    }
  }

  private archerAct(e: Enemy, dist: number[]) {
    if (e.aim) {
      const dir = e.aim;
      e.aim = null;
      let x = e.x;
      let y = e.y;
      let hit = false;
      for (;;) {
        const nx = x + dir.x;
        const ny = y + dir.y;
        if (!this.inBounds(nx, ny) || this.isWall(nx, ny)) break;
        const blocker = this.unitAt(nx, ny);
        if (blocker) {
          // Thralls take arrows meant for you.
          if (blocker.ally) {
            x = nx;
            y = ny;
            this.damageEnemy(blocker, e.dmg, 'claw');
          }
          break;
        }
        x = nx;
        y = ny;
        if (x === this.player.x && y === this.player.y) {
          hit = true;
          break;
        }
      }
      this.events.push({ t: 'shot', from: { x: e.x, y: e.y }, to: { x, y }, hit });
      if (hit) {
        this.telegraphed = true;
        this.hurtPlayer(e.dmg, e);
        this.telegraphed = false;
      }
      return;
    }
    const aim = this.lineOfSight(e);
    if (aim) {
      e.aim = aim;
      return;
    }
    this.stepToward(e, dist, false);
  }

  /** Direction to the player if aligned with a clear line, else null. */
  lineOfSight(e: Pos): Pos | null {
    const p = this.player;
    if (e.x !== p.x && e.y !== p.y) return null;
    const dir = { x: Math.sign(p.x - e.x), y: Math.sign(p.y - e.y) };
    let x = e.x + dir.x;
    let y = e.y + dir.y;
    while (x !== p.x || y !== p.y) {
      if (this.isWall(x, y) || this.unitAt(x, y)) return null;
      x += dir.x;
      y += dir.y;
    }
    return dir;
  }

  private summonNear(e: Enemy, kind: EnemyKind): Enemy | null {
    if (this.alive.length >= MAX_ENEMIES) return null;
    const spots = DIRS8.map((d) => ({ x: e.x + d.x, y: e.y + d.y })).filter((p) => this.isFree(p.x, p.y));
    if (!spots.length) return null;
    const s = spots[Math.floor(this.combat() * spots.length)];
    const made = this.makeEnemy(kind, s.x, s.y);
    this.events.push({ t: 'summon', x: s.x, y: s.y });
    return made;
  }

  /** Slow, summons ghouls every few turns. */
  private wardenAct(e: Enemy, dist: number[]) {
    // The first Warden (floor 5, or the Horde's first boss wave) raises fewer, frailer ghouls.
    const first = this.mode === 'horde' ? Boolean(this.config.surge) && this.horde.wave === 5 : this.config.mercy && this.floor === 5;
    if (e.turns % (first ? 5 : 4) === 0) {
      const ghoul = this.summonNear(e, 'ghoul');
      if (ghoul) {
        if (first) ghoul.hp = ghoul.maxHp = Math.max(1, ghoul.hp - 1);
        return;
      }
    }
    if (this.adjacentToPlayer(e)) return this.attackPlayer(e);
    if (e.rest > 0) {
      e.rest--;
      return;
    }
    this.meleeOrMove(e, dist, false);
    e.rest = 1;
  }

  /** Rains plague on tiles around you (telegraphed), and calls bats. */
  private abbotAct(e: Enemy, dist: number[]) {
    if (e.turns % 3 === 0) {
      const tiles: Pos[] = [{ x: this.player.x, y: this.player.y }];
      const near: Pos[] = [];
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const d = Math.abs(x - this.player.x) + Math.abs(y - this.player.y);
          if (d >= 1 && d <= 2 && !this.isWall(x, y)) near.push({ x, y });
        }
      }
      for (let i = 0; i < 3 && near.length; i++) tiles.push(near.splice(Math.floor(this.combat() * near.length), 1)[0]);
      for (const t of tiles) this.warnings.push({ ...t, dmg: e.dmg, kind: 'plague', src: ENEMY_INFO.abbot.name });
      this.events.push({ t: 'warn' });
      return;
    }
    if (e.turns % 5 === 0 && this.summonNear(e, 'bat')) return;
    if (this.adjacentToPlayer(e)) return this.attackPlayer(e);
    if (e.rest > 0) {
      e.rest--;
      return;
    }
    this.meleeOrMove(e, dist, false);
    e.rest = 1;
  }

  /**
   * The Midwinter Guest knocks three times, then the frost falls: on you and the four tiles
   * diagonal to you (telegraphed, so step straight out). Now and then it calls up a drowned
   * soul from under the ice. Otherwise it walks slowly, politely, and hits very hard.
   */
  private guestAct(e: Enemy, dist: number[]) {
    if (e.turns % 3 === 0) {
      const tiles: Pos[] = [{ x: this.player.x, y: this.player.y }];
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x = this.player.x + dx, y = this.player.y + dy;
        if (x >= 0 && y >= 0 && x < W && y < H && !this.isWall(x, y)) tiles.push({ x, y });
      }
      for (const t of tiles) this.warnings.push({ ...t, dmg: e.dmg, kind: 'frost', src: ENEMY_INFO.guest.name });
      this.events.push({ t: 'warn' });
      return;
    }
    if (e.turns % 5 === 0 && this.summonNear(e, 'drowned')) return;
    if (this.adjacentToPlayer(e)) return this.attackPlayer(e);
    if (e.rest > 0) {
      e.rest--;
      return;
    }
    this.meleeOrMove(e, dist, false);
    e.rest = 1;
  }

  /** Blinks around the room and fires bolts along its row and column (telegraphed). */
  private lichAct(e: Enemy, _dist: number[]) {
    if (e.turns % 4 === 0) {
      const spots: Pos[] = [];
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (this.isFree(x, y) && !this.isSpike(x, y) && Math.abs(x - this.player.x) + Math.abs(y - this.player.y) >= 3) spots.push({ x, y });
        }
      }
      if (spots.length) {
        const to = spots[Math.floor(this.combat() * spots.length)];
        this.events.push({ t: 'teleport', id: e.id, from: { x: e.x, y: e.y }, to });
        e.x = to.x;
        e.y = to.y;
        return;
      }
    }
    if (e.turns % 3 === 0) {
      for (const d of DIRS) {
        let x = e.x + d.x;
        let y = e.y + d.y;
        while (this.inBounds(x, y) && !this.isWall(x, y)) {
          this.warnings.push({ x, y, dmg: e.dmg, kind: 'bolt', src: ENEMY_INFO.lich.name });
          x += d.x;
          y += d.y;
        }
      }
      this.events.push({ t: 'warn' });
      return;
    }
    if (this.adjacentToPlayer(e)) this.attackPlayer(e);
  }

  private canEnemyEnter(x: number, y: number, ghost: boolean): boolean {
    if (!this.inBounds(x, y)) return false;
    if (!ghost && this.isWall(x, y)) return false;
    if (this.unitAt(x, y)) return false;
    if (x === this.player.x && y === this.player.y) return false;
    return true;
  }

  private stepToward(e: Enemy, dist: number[], ghost: boolean) {
    const here = dist[e.y * W + e.x];
    let best: Pos[] = [];
    let bestD = here < 0 ? Infinity : here;
    for (const d of DIRS) {
      const nx = e.x + d.x;
      const ny = e.y + d.y;
      if (!this.canEnemyEnter(nx, ny, ghost)) continue;
      const nd = dist[ny * W + nx];
      if (nd < 0) continue;
      if (nd < bestD) {
        bestD = nd;
        best = [{ x: nx, y: ny }];
      } else if (nd === bestD && nd < here) {
        best.push({ x: nx, y: ny });
      }
    }
    if (!best.length) return;
    const step = best[Math.floor(this.combat() * best.length)];
    e.x = step.x;
    e.y = step.y;
    this.unitEnters(e);
  }

  private stepRandom(e: Enemy) {
    const options = DIRS.filter((d) => this.canEnemyEnter(e.x + d.x, e.y + d.y, false));
    if (!options.length) return;
    const d = options[Math.floor(this.combat() * options.length)];
    e.x += d.x;
    e.y += d.y;
    this.unitEnters(e);
  }

  /** Tiles an archer's loaded shot will cross, for the telegraph. */
  shotPath(e: Enemy): Pos[] {
    if (!e.aim) return [];
    const path: Pos[] = [];
    let x = e.x + e.aim.x;
    let y = e.y + e.aim.y;
    while (this.inBounds(x, y) && !this.isWall(x, y) && !this.unitAt(x, y)) {
      path.push({ x, y });
      x += e.aim.x;
      y += e.aim.y;
    }
    return path;
  }

  /** Parse a full log (header + inputs) back into its setup. */
  static parseLog(full: string, mode: Mode = 'endless'): { config: RunConfig; inputs: string } {
    const m = /^#(\d+)\|([a-z]+)\|([a-z,]*)\|/.exec(full);
    if (!m) return { config: { hero: 'knight', pool: fullPool(true) }, inputs: full };
    const unlocked = m[3] ? (m[3].split(',') as RelicId[]) : [];
    // Runs logged before version 3 were played with the launch relic set.
    const legacy = Number(m[1]) < 3;
    const forge = Number(m[1]) >= FORGE_LOG_VERSION;
    const mercy = Number(m[1]) >= MERCY_LOG_VERSION;
    const depths = Number(m[1]) >= DEPTHS_LOG_VERSION;
    const boons = Number(m[1]) >= BOONS_LOG_VERSION;
    // Before the volley, a version this high was only ever a Horde run; after it, the mode says.
    const horde = Number(m[1]) < VOLLEY_LOG_VERSION || mode === 'horde';
    // The Horde has no Death, deep boons or lurking Death, though its versions count past theirs.
    const arena = horde && Number(m[1]) >= SURGE_LOG_VERSION;
    const reaper = Number(m[1]) >= REAPER_LOG_VERSION && !arena;
    const deep = Number(m[1]) >= DEEP_LOG_VERSION && !arena;
    const lurk = Number(m[1]) >= LURK_LOG_VERSION && !arena;
    const surge = horde && Number(m[1]) >= SURGE_LOG_VERSION;
    const waves = horde && Number(m[1]) >= WAVES_LOG_VERSION;
    const magnet = horde && Number(m[1]) >= MAGNET_LOG_VERSION;
    const armory = horde && Number(m[1]) >= ARMORY_LOG_VERSION;
    const arsenal = horde && Number(m[1]) >= ARSENAL_LOG_VERSION;
    const volley = Number(m[1]) >= VOLLEY_LOG_VERSION;
    const fair = Number(m[1]) >= FAIR_LOG_VERSION;
    const lean = Number(m[1]) >= LEAN_LOG_VERSION;
    const missile = Number(m[1]) >= MISSILE_LOG_VERSION;
    // Version 21 was only ever the Daily's Hunt; from version 22 the run's mode says.
    const hunt = Number(m[1]) === HUNT_LOG_VERSION || (Number(m[1]) > HUNT_LOG_VERSION && mode === 'daily');
    const linger = Number(m[1]) >= LINGER_LOG_VERSION && mode === 'endless';
    const retune = Number(m[1]) >= RETUNE_LOG_VERSION;
    const late = Number(m[1]) >= LATE_LOG_VERSION;
    const melt = Number(m[1]) >= MELT_LOG_VERSION;
    const grant = Number(m[1]) >= GRANT_LOG_VERSION;
    const shroud = Number(m[1]) >= SHROUD_LOG_VERSION;
    const paths = Number(m[1]) >= PATHS_LOG_VERSION && mode !== 'horde';
    const dicecap = Number(m[1]) >= DICECAP_LOG_VERSION && mode !== 'horde';
    const drop = Number(m[1]) >= DROP_LOG_VERSION && mode !== 'horde';
    const scorch = Number(m[1]) >= SCORCH_LOG_VERSION && mode !== 'horde';
    const fill = Number(m[1]) >= FILL_LOG_VERSION && mode !== 'horde';
    // Stacking came to Endless in 25, and to the Daily with the late rules.
    const stack = (Number(m[1]) >= STACK_LOG_VERSION && mode === 'endless') || (late && mode === 'daily');
    const config: RunConfig = { hero: m[2] as HeroId, pool: basePool(unlocked, legacy), forge, mercy, ...(depths ? { depths } : {}), ...(boons ? { boons } : {}), ...(reaper ? { reaper } : {}), ...(deep ? { deep } : {}), ...(lurk ? { lurk } : {}), ...(surge ? { surge } : {}), ...(waves ? { waves } : {}), ...(magnet ? { magnet } : {}), ...(armory ? { armory } : {}), ...(arsenal ? { arsenal } : {}), ...(volley ? { volley } : {}), ...(fair ? { fair } : {}), ...(lean ? { lean } : {}), ...(missile ? { missile } : {}), ...(hunt ? { hunt } : {}), ...(linger ? { linger } : {}), ...(retune ? { retune } : {}), ...(stack ? { stack } : {}), ...(late ? { late } : {}), ...(melt ? { melt } : {}), ...(grant ? { grant } : {}), ...(shroud ? { shroud } : {}), ...(paths ? { paths } : {}), ...(dicecap ? { dicecap } : {}), ...(drop ? { drop } : {}), ...(scorch ? { scorch } : {}), ...(fill ? { fill } : {}) };
    let rest = full.slice(m[0].length);
    // Version 7 adds one field: the isle's extra max HP.
    const isle = Number(m[1]) >= ISLE_LOG_VERSION ? /^(\d+)\|/.exec(rest) : null;
    if (isle) {
      if (Number(isle[1]) || !boons) config.vigor = Number(isle[1]);
      rest = rest.slice(isle[0].length);
    }
    // Version 22 adds the Heat level after it (0 for none).
    const heat = Number(m[1]) >= HEAT_LOG_VERSION ? /^(\d+)\|/.exec(rest) : null;
    if (heat) {
      const level = Math.min(HEAT_MAX, Number(heat[1]));
      if (level > 0) config.heat = level;
      rest = rest.slice(heat[0].length);
    }
    // Version 34 adds the Daily's omen after that.
    const omen = Number(m[1]) >= OMEN_LOG_VERSION ? /^([a-z]*)\|/.exec(rest) : null;
    if (omen) {
      if (isOmen(omen[1])) config.omen = omen[1];
      rest = rest.slice(omen[0].length);
    }
    return { config, inputs: rest };
  }

  /** Re-simulate a run from its full input log. Used to verify scores and resume runs. */
  static replay(mode: Mode, seed: number, dailyNo: number, fullLog: string): Game {
    const { config, inputs } = Game.parseLog(fullLog, mode);
    const g = new Game(mode, seed, dailyNo, config);
    for (const ch of inputs) {
      if (g.phase === 'dead') break;
      g.applyInput(ch);
    }
    g.events.length = 0;
    return g;
  }

  /** Play one logged input (a single character of a run log). A race feeds a rival's board with these as they arrive. */
  applyInput(ch: string) {
    // A melt is `n` and two base-36 digits; the pick after it, a digit or `s`.
    if (this.meltDigits !== null) {
      this.meltDigits += ch;
      if (this.meltDigits.length < 2) return;
      const index = parseInt(this.meltDigits, 36);
      this.meltDigits = null;
      return this.melt(index);
    }
    if (this.meltOffer && (ch === 's' || /^\d$/.test(ch))) return this.takeMelt(ch === 's' ? -1 : Number(ch));
    if (ch === 'n') {
      if (this.canMelt()) this.meltDigits = '';
      return;
    }
    const moves: Record<string, [number, number]> = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0], W: [0, 0] };
    if (moves[ch]) this.act(moves[ch][0], moves[ch][1]);
    else if (ch === 'r') this.choose(-1);
    else if (ch === 'a' || ch === 'x') this.resolveEvent(ch === 'a');
    else if (FORGE_KEYS.includes(ch)) this.forge(FORGE_KEYS.indexOf(ch));
    else if (ch === 'z') this.hordeForge();
    else if (ch === 'o') this.toggleBow();
    else if (ch === 'q') this.reroll();
    else this.choose(Number(ch));
  }

  /** Short run summary used by the share card and results screen. */
  relicEmojis(max = 12): string {
    return this.relicLog
      .slice(0, max)
      .map((id) => RELIC_BY_ID[id].emoji)
      .join('');
  }
}
