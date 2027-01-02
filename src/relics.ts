// Relic catalogue. Effects live in game.ts and look up how many of each relic the
// player holds, so most relics stack: two Vampire Fangs heal twice as much.

export type RelicId =
  | 'fang'
  | 'heart'
  | 'whetstone'
  | 'thorns'
  | 'ember'
  | 'frost'
  | 'storm'
  | 'bloom'
  | 'dust'
  | 'mark'
  | 'lantern'
  | 'crown'
  | 'pact'
  | 'whirl'
  | 'pike'
  | 'candle'
  | 'hellfire'
  | 'coin'
  | 'dice'
  | 'wildfire'
  | 'shatter'
  | 'conductor'
  | 'mirror'
  | 'phylactery'
  | 'flask'
  | 'harvest'
  | 'rosary'
  | 'idol'
  | 'hourglass'
  | 'chalice'
  | 'scale'
  // Unlocked in the Ossuary (always in the daily pool)
  | 'echo'
  | 'necro'
  | 'caltrops'
  | 'key'
  | 'mask'
  | 'tome'
  | 'wisp'
  | 'doom'
  | 'heretic'
  | 'moon'
  // Endless only: bought in the Ossuary, never in the daily crypt
  | 'headsman'
  | 'grail'
  | 'thunder'
  | 'leech'
  | 'glass'
  // Horde-only
  | 'magnet'
  | 'drum'
  | 'spade'
  | 'invitation'
  | 'orbit'
  | 'quiver'
  // Added with the retuned rules (run log version 24)
  | 'sanguine'
  // Added with the late rules (run log version 26)
  | 'miasma'
  // Added with the wall-walking rules (run log version 29)
  | 'shroud'
  // Added with relic paths (run log version 30): three for each path
  | 'coil' | 'rod' | 'maul'
  | 'kindling' | 'trail' | 'phoenix'
  | 'nova' | 'still' | 'winter'
  | 'thirst' | 'spite' | 'rose'
  | 'sigil' | 'hex' | 'banner'
  // Added with run log version 35: two more for the Storm path and one for Frost
  | 'jar' | 'stormglass' | 'rime'
  // Fused at the Soul Forge, never offered
  | FusedId;

export type FusedId =
  | 'plasma' | 'zero' | 'vheart' | 'aegis' | 'reaper' | 'pyre'
  | 'eternal' | 'fate' | 'oath' | 'lichbook' | 'dragon' | 'twinblade'
  // Ascended: two fused relics forged again, deep in the crypt
  | 'suneater' | 'bastion' | 'immortal' | 'wager' | 'thousand' | 'dracolich';

export type Rarity = 'common' | 'rare' | 'cursed' | 'fused' | 'ascended';

export interface RelicDef {
  id: RelicId;
  name: string;
  emoji: string;
  rarity: Rarity;
  /** Max copies a player can hold. */
  maxStack: number;
  /** Description given the count the player would have after taking it. */
  desc: (n: number) => string;
  /** Only ever offered in Endless (once bought), so the daily crypt stays the same. */
  endless?: true;
  /** Only ever offered in the Horde, from this log version on, so the other modes' offers stay the same. */
  horde?: 14 | 15 | 16;
  /** Only ever offered under the retuned rules (run log version 24), so older runs replay unchanged. */
  retune?: true;
  /** Only ever offered under the late rules (run log version 26), so older runs replay unchanged. */
  late?: true;
  /** Only ever offered under the wall-walking rules (run log version 29), so older runs replay unchanged. */
  shroud?: true;
  /** Only ever offered from this floor down. */
  from?: number;
  /** Only ever offered on relic paths (run log version 30), so older runs replay unchanged. */
  paths?: true;
  /** Only ever offered from run log version 35, so older runs replay unchanged. */
  fill?: true;
  /** A path's deep relic: only offered to a run already on its path. */
  capstone?: true;
}

/** A path's deep relic is offered from this floor. */
export const CAPSTONE_FLOOR = 25;
/** The Thunder Maul strikes on every this-many-th attack. */
export const MAUL_EVERY = 5;
/** How many thralls can follow you with the Legion Banner. */
export const BANNER_THRALLS = 6;
/** How many charges the Leyden Jar holds. */
export function jarCap(n: number): number {
  return 3 * n;
}
/** The Barrow Sigil raises every this-many-th kill. */
export function sigilEvery(n: number): number {
  return Math.max(4, 10 - 2 * n);
}

export const RELICS: RelicDef[] = [
  { id: 'fang', name: 'Vampire Fang', emoji: '🦷', rarity: 'common', maxStack: 5, desc: (n) => `Heal ${n} HP on each kill.` },
  { id: 'heart', name: 'Iron Heart', emoji: '🫀', rarity: 'common', maxStack: 9, desc: () => `+3 max HP and heal 3.` },
  { id: 'whetstone', name: 'Whetstone', emoji: '🗡️', rarity: 'common', maxStack: 9, desc: () => `+1 attack.` },
  { id: 'thorns', name: 'Thorned Mail', emoji: '🌵', rarity: 'common', maxStack: 5, desc: (n) => `Enemies that strike you take ${n} damage.` },
  { id: 'ember', name: 'Ember Brand', emoji: '🔥', rarity: 'common', maxStack: 5, desc: (n) => `Your hits set foes ablaze: ${n} damage per turn for 3 turns.` },
  { id: 'frost', name: 'Frost Sigil', emoji: '❄️', rarity: 'common', maxStack: 3, desc: (n) => `Your hits freeze foes for ${n} turn${n > 1 ? 's' : ''}.` },
  { id: 'storm', name: 'Storm Rune', emoji: '⚡', rarity: 'common', maxStack: 5, desc: (n) => `On kill, lightning strikes a random foe for ${n + 1} damage.` },
  { id: 'bloom', name: 'Corpse Bloom', emoji: '💥', rarity: 'common', maxStack: 5, desc: (n) => `Slain foes burst, dealing ${n} damage to adjacent foes.` },
  { id: 'dust', name: 'Grave Dust', emoji: '🌫️', rarity: 'common', maxStack: 3, desc: (n) => `${Math.min(50, n * 20)}% chance to dodge attacks.` },
  { id: 'mark', name: "Hunter's Mark", emoji: '🎯', rarity: 'common', maxStack: 5, desc: (n) => `Your first hit on each foe deals +${n * 2} damage.` },
  { id: 'lantern', name: 'Soul Lantern', emoji: '🏮', rarity: 'common', maxStack: 5, desc: (n) => `Every 6 kills, heal ${n} and gain +${n} max HP (up to +${30 * n} in the crypts, never past 299).` },
  { id: 'crown', name: 'Cursed Crown', emoji: '👑', rarity: 'cursed', maxStack: 3, desc: () => `+2 attack, but -3 max HP.` },
  { id: 'pact', name: 'Blood Pact', emoji: '🩸', rarity: 'rare', maxStack: 3, desc: (n) => `At a quarter of your max HP or less (4 HP at least), deal ${n + 1}x damage.` },
  { id: 'whirl', name: 'Whirling Blade', emoji: '🌀', rarity: 'common', maxStack: 5, desc: (n) => `Your attacks also hit every other adjacent foe for ${n}.` },
  { id: 'pike', name: 'Bone Pike', emoji: '🔱', rarity: 'common', maxStack: 3, desc: (n) => `Attacks pierce ${n} tile${n > 1 ? 's' : ''} behind your target.` },
  { id: 'candle', name: 'Votive Candle', emoji: '🕯️', rarity: 'common', maxStack: 5, desc: (n) => `Heal ${n * 2} HP when you enter a floor.` },
  { id: 'hellfire', name: 'Hellfire Pact', emoji: '☄️', rarity: 'rare', maxStack: 3, desc: (n) => `Entering a floor deals ${n * 2} damage to all foes, plus ${Math.min(n, 25)}% of each foe's max health (half on bosses). You take 1.` },
  { id: 'coin', name: "Ferryman's Coin", emoji: '🪙', rarity: 'rare', maxStack: 1, desc: () => `Relic offerings show 4 choices.` },
  { id: 'dice', name: 'Bone Dice', emoji: '🎲', rarity: 'common', maxStack: 4, desc: (n) => `${n * 15}% chance for hits to deal triple damage.` },
  { id: 'wildfire', name: 'Wildfire', emoji: '🌋', rarity: 'rare', maxStack: 1, desc: () => `Burning foes spread their flames to neighbours when they die.` },
  { id: 'shatter', name: 'Glacial Shatter', emoji: '💎', rarity: 'rare', maxStack: 3, desc: (n) => `Hits on frozen foes deal +${n * 3} damage.` },
  { id: 'conductor', name: 'Iron Conductor', emoji: '⛓️', rarity: 'rare', maxStack: 3, desc: (n) => `Lightning chains to ${n} more foe${n > 1 ? 's' : ''}.` },
  { id: 'mirror', name: 'Mirror Shield', emoji: '🛡️', rarity: 'common', maxStack: 3, desc: (n) => `Block the first ${n} hit${n > 1 ? 's' : ''} on each floor.` },
  { id: 'phylactery', name: 'Phylactery', emoji: '⚱️', rarity: 'rare', maxStack: 1, desc: () => `Once, survive a killing blow at 1 HP.` },
  { id: 'flask', name: 'Ichor Flask', emoji: '🧪', rarity: 'common', maxStack: 3, desc: (n) => `Potions heal ${n * 2} more.` },
  { id: 'harvest', name: 'Grim Harvest', emoji: '🪓', rarity: 'rare', maxStack: 3, desc: (n) => `Each kill grants +${n} attack until the floor ends.` },
  { id: 'echo', name: 'Echo Bell', emoji: '🔔', rarity: 'rare', maxStack: 2, desc: (n) => `Every ${n > 1 ? '3rd' : '4th'} attack strikes twice.` },
  { id: 'necro', name: 'Necrotic Touch', emoji: '🦴', rarity: 'rare', maxStack: 3, desc: (n) => `Slain foes have a ${n * 15}% chance to rise as your thralls.` },
  { id: 'caltrops', name: 'Caltrops', emoji: '🪤', rarity: 'common', maxStack: 2, desc: (n) => `Spike traps can't hurt you and deal +${n * 2} damage to foes.` },
  { id: 'key', name: 'Skeleton Key', emoji: '🗝️', rarity: 'common', maxStack: 1, desc: () => `Iron chests open freely, and each holds a second relic.` },
  { id: 'mask', name: 'Plague Mask', emoji: '🎭', rarity: 'rare', maxStack: 3, desc: (n) => `Foes next to you at the end of your turn take ${n} damage.` },
  { id: 'tome', name: 'Black Tome', emoji: '📕', rarity: 'rare', maxStack: 1, desc: () => `Every 3rd floor you enter grants a random relic.` },
  // Added after launch. New relics go at the end so older runs replay unchanged.
  { id: 'rosary', name: "Saint's Rosary", emoji: '📿', rarity: 'common', maxStack: 3, desc: (n) => `+${n} damage against the undead.` },
  { id: 'idol', name: 'Berserker Idol', emoji: '🗿', rarity: 'common', maxStack: 3, desc: (n) => `+${n} attack while at half health or less.` },
  { id: 'hourglass', name: 'Stopped Hourglass', emoji: '⏳', rarity: 'rare', maxStack: 1, desc: () => `Every 8th turn, time stops: every foe is frozen for a turn.` },
  { id: 'chalice', name: 'Blood Chalice', emoji: '🍷', rarity: 'common', maxStack: 3, desc: (n) => `Resting heals ${n * 2} more and potions heal ${n} more.` },
  { id: 'scale', name: 'Wyrm Scale', emoji: '🐉', rarity: 'common', maxStack: 3, desc: (n) => `Hits on you deal ${n} less damage, or ${n * 10}% less when that's more (never below 1).` },
  // Forbidden relics added after launch.
  { id: 'wisp', name: 'Wisp Lantern', emoji: '👻', rarity: 'rare', maxStack: 3, desc: (n) => `A wisp strikes a random foe for ${n} damage every turn.` },
  { id: 'doom', name: 'Doom Bell', emoji: '🛎️', rarity: 'rare', maxStack: 2, desc: (n) => `Every 10th turn the bell tolls: ${n * 4} damage to every foe.` },
  { id: 'heretic', name: "Heretic's Codex", emoji: '📜', rarity: 'rare', maxStack: 1, desc: () => `Relic offerings show only rare and cursed relics, plus the commons your rares and your paths need. The other commons come back once few of those are left. Only ever taken by choice.` },
  { id: 'moon', name: 'Blood Moon', emoji: '🌑', rarity: 'cursed', maxStack: 1, desc: () => `Deal double damage, but every hit on you deals 1 more.` },
  // Endless-only forbidden relics. Kept out of the daily pool entirely.
  { id: 'headsman', name: "Headsman's Blade", emoji: '🔪', rarity: 'common', maxStack: 3, endless: true, desc: (n) => `Hits on foes at half health or less deal +${n * 2} damage.` },
  { id: 'grail', name: 'Unholy Grail', emoji: '🏆', rarity: 'rare', maxStack: 1, endless: true, desc: () => `Resting heals you fully.` },
  { id: 'thunder', name: 'Thunderhead', emoji: '🌩️', rarity: 'rare', maxStack: 2, endless: true, desc: (n) => `Every 5th turn, ${n * 2} lightning bolts each strike a random foe for 3 damage, so one foe can take several.` },
  { id: 'leech', name: 'Leech Ring', emoji: '💍', rarity: 'common', maxStack: 3, endless: true, desc: (n) => `Every 5th turn, heal ${n} HP.` },
  { id: 'glass', name: 'Glass Skull', emoji: '💀', rarity: 'cursed', maxStack: 1, endless: true, desc: () => `+4 attack, but your max HP is cut by a third.` },
  // Horde-only. Kept out of every other pool.
  { id: 'magnet', name: 'Grave Magnet', emoji: '🧲', rarity: 'common', maxStack: 3, horde: 14, desc: (n) => `Potions, sparks, chests, shrines and fountains within ${magnetRange(n)} steps fly to you.` },
  { id: 'drum', name: 'War Drum', emoji: '🥁', rarity: 'rare', maxStack: 1, horde: 15, desc: () => `Your score multiplier goes up to ×6, and your kill chain survives two quiet turns.` },
  { id: 'spade', name: "Gravedigger's Spade", emoji: '⛏️', rarity: 'rare', maxStack: 1, horde: 15, desc: () => `Every wave you hold leaves a chest, shrine or fountain behind.` },
  { id: 'invitation', name: "Reaper's Invitation", emoji: '💌', rarity: 'cursed', maxStack: 1, horde: 15, desc: () => `Death joins at wave 15 instead of 25, but every point you score is worth 1.5×.` },
  { id: 'orbit', name: 'Whirling Skulls', emoji: '☠️', rarity: 'rare', maxStack: 3, horde: 16, desc: (n) => `${n === 1 ? 'A skull circles' : `${n} skulls circle`} you two steps out, striking each foe ${n === 1 ? 'it sweeps' : 'they sweep'} through for 2 damage.` },
  { id: 'quiver', name: 'Bone Quiver', emoji: '🏹', rarity: 'common', maxStack: 3, horde: 16, desc: (n) => `Every step fires ${n === 1 ? 'a bone dart' : `${n} bone darts`} in random directions, each dealing 2 damage to the first foe within 5 steps.` },
  // With the retuned rules: a blade for big health pools.
  { id: 'sanguine', name: 'Sanguine Blade', emoji: '🗡️', rarity: 'rare', maxStack: 3, retune: true, desc: (n) => `+${n} attack for every 5 max HP you have, but each attack costs you 2 HP (never below 1).` },
  // With the late rules: a poison cloud that finishes off the stragglers.
  // With the wall-walking rules: a deep-floor curse for when the walls close in (BoneCrow420's idea).
  { id: 'shroud', name: 'Wraith Shroud', emoji: '🫥', rarity: 'cursed', maxStack: 1, shroud: true, from: 60, desc: () => `Walk through walls, but every turn you end inside one costs ${SHROUD_TOLL}% of your max HP (never below 1).` },
  { id: 'miasma', name: 'Miasma', emoji: '☁️', rarity: 'rare', maxStack: 4, late: true, desc: (n) => `Each hit you land also deals ${Math.min(4, n) * 5}% of its damage to every other foe on the floor.` },
  // With relic paths: three for each path, the last one deep and only for those already on it.
  { id: 'coil', name: 'Static Coil', emoji: '🔋', rarity: 'common', maxStack: 3, paths: true, desc: (n) => `Your lightning deals +${n} damage.` },
  { id: 'rod', name: 'Lightning Rod', emoji: '🗼', rarity: 'rare', maxStack: 2, paths: true, desc: (n) => `When a foe lands a hit on you, lightning strikes it for ${n * 3} and chains like the Storm Rune's.` },
  { id: 'maul', name: 'Thunder Maul', emoji: '🔨', rarity: 'rare', maxStack: 1, paths: true, capstone: true, from: CAPSTONE_FLOOR, desc: () => `Every ${MAUL_EVERY}th attack calls down thunder: your target and every foe within 2 steps take your attack as lightning.` },
  { id: 'kindling', name: 'Kindling', emoji: '🪵', rarity: 'common', maxStack: 3, paths: true, desc: (n) => `Your hits on burning foes deal +${n * 2} damage.` },
  { id: 'trail', name: 'Ember Trail', emoji: '👣', rarity: 'common', maxStack: 3, paths: true, desc: (n) => `When you step away from a foe, it catches fire: ${n * 2} damage a turn for 3 turns.` },
  { id: 'phoenix', name: 'Phoenix Feather', emoji: '🪶', rarity: 'rare', maxStack: 1, paths: true, capstone: true, from: CAPSTONE_FLOOR, desc: () => `Rise from a killing blow at half your max HP, and every foe on the floor catches fire. It grows back on each boss floor.` },
  { id: 'nova', name: "Winter's Breath", emoji: '🌨️', rarity: 'common', maxStack: 2, paths: true, desc: (n) => `When a foe dies, the foes around it freeze for ${n} turn${n > 1 ? 's' : ''}.` },
  { id: 'still', name: 'Stillness Rune', emoji: '☃️', rarity: 'rare', maxStack: 2, paths: true, desc: (n) => `When you wait, every foe next to you freezes for ${n + 1} turns.` },
  { id: 'winter', name: 'Heart of Winter', emoji: '💠', rarity: 'rare', maxStack: 1, paths: true, capstone: true, from: CAPSTONE_FLOOR, desc: () => `Frozen foes shatter when they die: every foe within 2 steps takes a third of the fallen foe's max HP and freezes for a turn.` },
  { id: 'thirst', name: 'Crimson Thirst', emoji: '🦇', rarity: 'common', maxStack: 3, paths: true, desc: (n) => `Your hits heal ${n} while you're at half health or less.` },
  { id: 'spite', name: 'Spite', emoji: '💢', rarity: 'common', maxStack: 3, paths: true, desc: (n) => `Each hit that lands on you adds ${n === 1 ? 'its damage' : `${n}x its damage`} to your next attack (up to your max HP).` },
  { id: 'rose', name: 'Crimson Rose', emoji: '🥀', rarity: 'rare', maxStack: 1, paths: true, capstone: true, from: CAPSTONE_FLOOR, desc: () => `Healing past your max HP becomes a blood shield, up to a quarter of your max HP, that takes hits before your HP does. It won't cover HP you spend yourself, as with the Sanguine Blade or prying a chest.` },
  { id: 'sigil', name: 'Barrow Sigil', emoji: '🪦', rarity: 'common', maxStack: 3, paths: true, desc: (n) => `Every ${sigilEvery(n)}th kill rises as your thrall, and thralls rise with +${n} attack.` },
  { id: 'hex', name: 'Hex Doll', emoji: '🪆', rarity: 'rare', maxStack: 3, paths: true, desc: (n) => `Your first hit on each foe hexes it: it takes ${n + 1} damage at the end of every turn until it dies.` },
  { id: 'banner', name: 'Legion Banner', emoji: '🏴', rarity: 'rare', maxStack: 1, paths: true, capstone: true, from: CAPSTONE_FLOOR, desc: () => `Up to ${BANNER_THRALLS} thralls follow you instead of 3, and they rise with double attack.` },
  // The two smallest paths filled out (Frikaleet's feedback, Jan 2 2027).
  { id: 'jar', name: 'Leyden Jar', emoji: '🏺', rarity: 'common', maxStack: 3, paths: true, fill: true, desc: (n) => `Each step you take stores a charge, up to ${jarCap(n)}. Your next attack lets them out as lightning: 1 damage a charge, chaining like the Storm Rune's.` },
  { id: 'stormglass', name: 'Stormglass', emoji: '🔮', rarity: 'rare', maxStack: 2, paths: true, fill: true, desc: (n) => `Your lightning leaves foes charged. Your next hit on a charged foe adds ${n * 50}% of your attack.` },
  { id: 'rime', name: 'Rime Cloak', emoji: '🧣', rarity: 'common', maxStack: 2, paths: true, fill: true, desc: (n) => `When a foe lands a hit on you, it freezes for ${n} turn${n > 1 ? 's' : ''}.` },
];

// ---------- relic paths ----------
// Five paths. The first relic you choose from a path puts you on it; once you're on two, the
// other three close for the rest of the run (offers, chests, gifts, the tome and melts all skip
// them), so a deep run ends up with its own build instead of every relic in the crypt.

export type School = 'storm' | 'flame' | 'frost' | 'blood' | 'grave';

export interface SchoolDef {
  id: School;
  name: string;
  emoji: string;
}

export const SCHOOLS: SchoolDef[] = [
  { id: 'storm', name: 'Storm', emoji: '⚡' },
  { id: 'flame', name: 'Flame', emoji: '🔥' },
  { id: 'frost', name: 'Frost', emoji: '❄️' },
  { id: 'blood', name: 'Blood', emoji: '🩸' },
  { id: 'grave', name: 'Grave', emoji: '🦴' },
];
export const SCHOOL_BY_ID = Object.fromEntries(SCHOOLS.map((s) => [s.id, s])) as Record<School, SchoolDef>;

/** How many paths a run can follow. */
export const MAX_SCHOOLS = 2;

/** Which path each relic belongs to. The rest (and every fused relic) belong to none and are open to all. */
export const SCHOOL_OF: Partial<Record<RelicId, School>> = {
  storm: 'storm', conductor: 'storm', thunder: 'storm', coil: 'storm', rod: 'storm', maul: 'storm', jar: 'storm', stormglass: 'storm',
  ember: 'flame', wildfire: 'flame', hellfire: 'flame', bloom: 'flame', kindling: 'flame', trail: 'flame', phoenix: 'flame',
  frost: 'frost', shatter: 'frost', hourglass: 'frost', nova: 'frost', still: 'frost', winter: 'frost', rime: 'frost',
  fang: 'blood', pact: 'blood', idol: 'blood', sanguine: 'blood', moon: 'blood', harvest: 'blood', thirst: 'blood', spite: 'blood', rose: 'blood',
  necro: 'grave', mask: 'grave', wisp: 'grave', doom: 'grave', miasma: 'grave', sigil: 'grave', hex: 'grave', banner: 'grave',
};

/** What the Wraith Shroud takes for each turn ended inside a wall, as a share of max HP. */
export const SHROUD_TOLL = 10;

/** How many steps away the Grave Magnet reaches with this many held. */
export function magnetRange(n: number): number {
  return n > 0 ? n + 1 : 0;
}

/** Relics with no limit under Endless stacking. The rest keep theirs: more copies would freeze foes for good, block every hit or pass 100%. */
export const UNCAPPED_RELICS: ReadonlySet<RelicId> = new Set<RelicId>([
  'fang', 'heart', 'whetstone', 'thorns', 'ember', 'storm', 'bloom', 'mark', 'lantern', 'whirl', 'candle', 'hellfire', 'shatter', 'conductor',
  'flask', 'harvest', 'mask', 'rosary', 'idol', 'chalice', 'wisp', 'doom', 'headsman', 'thunder', 'leech', 'sanguine', 'pact',
  'coil', 'kindling', 'trail', 'thirst', 'spite', 'sigil', 'hex', 'jar',
]);

/** Relics that start locked in Endless and are bought in the Ossuary. */
export const UNLOCKABLE_RELICS: RelicId[] = ['echo', 'necro', 'caltrops', 'key', 'mask', 'tome', 'wisp', 'doom', 'heretic', 'moon', 'headsman', 'grail', 'thunder', 'leech', 'glass'];

/** Forbidden relics that are only ever offered in Endless. */
export const ENDLESS_RELICS: RelicId[] = ['headsman', 'grail', 'thunder', 'leech', 'glass'];

/** The relics that existed at launch (run log version 2 and Daily #1). */
export const LEGACY_RELICS: RelicId[] = [
  'fang', 'heart', 'whetstone', 'thorns', 'ember', 'frost', 'storm', 'bloom', 'dust', 'mark', 'lantern', 'crown', 'pact',
  'whirl', 'pike', 'candle', 'hellfire', 'coin', 'dice', 'wildfire', 'shatter', 'conductor', 'mirror', 'phylactery', 'flask',
  'harvest', 'echo', 'necro', 'caltrops', 'key', 'mask', 'tome',
];

// ---------- the Soul Forge ----------
// Two relics fused into one. A fused relic works like several copies of its parts
// (its `grants`), sometimes with a twist of its own, and is never offered.

export interface FusionDef {
  id: FusedId;
  from: [RelicId, RelicId];
  /** Counts as this many of each relic. Ascended relics grant both fused relics they came from, and more. */
  grants: Partial<Record<RelicId, number>>;
  /** 2 for ascended relics, which only the deep forges can make. */
  tier?: 2;
}

/** Forges this deep (after the fourth boss) can also ascend two fused relics. */
export const ASCEND_FLOOR = 21;

export const FUSIONS: FusionDef[] = [
  { id: 'plasma', from: ['ember', 'storm'], grants: { ember: 2, storm: 2, conductor: 1 } },
  { id: 'zero', from: ['frost', 'shatter'], grants: { frost: 2, shatter: 3 } },
  { id: 'vheart', from: ['fang', 'phylactery'], grants: { fang: 3, phylactery: 1 } },
  { id: 'aegis', from: ['thorns', 'mirror'], grants: { thorns: 3, mirror: 2 } },
  { id: 'reaper', from: ['whirl', 'pike'], grants: { whirl: 3, pike: 2 } },
  { id: 'pyre', from: ['bloom', 'wildfire'], grants: { bloom: 3, wildfire: 1, ember: 1 } },
  { id: 'eternal', from: ['candle', 'lantern'], grants: { candle: 3, lantern: 2 } },
  { id: 'fate', from: ['dice', 'mark'], grants: { dice: 3, mark: 3 } },
  { id: 'oath', from: ['pact', 'idol'], grants: { pact: 2, idol: 3 } },
  { id: 'lichbook', from: ['necro', 'harvest'], grants: { necro: 3, harvest: 2 } },
  { id: 'dragon', from: ['heart', 'scale'], grants: { scale: 3 } },
  { id: 'twinblade', from: ['echo', 'whetstone'], grants: { echo: 2, whetstone: 2 } },
  // Ascended. Listed after every fusion so forge choices made before they existed keep their order.
  { id: 'suneater', from: ['plasma', 'pyre'], grants: { plasma: 1, pyre: 1, ember: 2, storm: 2, conductor: 1 }, tier: 2 },
  { id: 'bastion', from: ['zero', 'aegis'], grants: { zero: 1, aegis: 1, frost: 1, shatter: 2, thorns: 2, mirror: 1 }, tier: 2 },
  { id: 'immortal', from: ['vheart', 'eternal'], grants: { vheart: 1, eternal: 1, fang: 2, candle: 2, lantern: 1 }, tier: 2 },
  { id: 'wager', from: ['fate', 'oath'], grants: { fate: 1, oath: 1, dice: 1, mark: 2, pact: 1, idol: 2 }, tier: 2 },
  { id: 'thousand', from: ['reaper', 'twinblade'], grants: { reaper: 1, twinblade: 1, whirl: 2, pike: 1, whetstone: 3 }, tier: 2 },
  { id: 'dracolich', from: ['lichbook', 'dragon'], grants: { lichbook: 1, dragon: 1, necro: 1, harvest: 2, scale: 2 }, tier: 2 },
];

export const FUSED_RELICS: RelicDef[] = [
  { id: 'plasma', name: 'Plasma Brand', emoji: '🌩️', rarity: 'fused', maxStack: 1, desc: () => 'Burns like 2 Ember Brands, strikes like 2 Storm Runes, and its lightning chains and sets foes ablaze.' },
  { id: 'zero', name: 'Absolute Zero', emoji: '🧊', rarity: 'fused', maxStack: 1, desc: () => 'Hits freeze foes for 2 turns, and hits on frozen foes deal +9 damage.' },
  { id: 'vheart', name: "Vampire Lord's Heart", emoji: '🧛', rarity: 'fused', maxStack: 1, desc: () => 'Heal 3 HP on each kill. Survive a killing blow at full HP, once per boss floor.' },
  { id: 'aegis', name: 'Thorned Aegis', emoji: '🌹', rarity: 'fused', maxStack: 1, desc: () => 'Block the first 2 hits on each floor. Foes that strike you take 3 damage.' },
  { id: 'reaper', name: "Reaper's Scythe", emoji: '☠️', rarity: 'fused', maxStack: 1, desc: () => 'Attacks hit every other adjacent foe for 3 and pierce 2 tiles behind your target.' },
  { id: 'pyre', name: 'Funeral Pyre', emoji: '🎆', rarity: 'fused', maxStack: 1, desc: () => 'Your hits burn, slain foes burst for 3, and burning foes spread their flames when they die.' },
  { id: 'eternal', name: 'Eternal Flame', emoji: '🪔', rarity: 'fused', maxStack: 1, desc: () => 'Heal 6 HP on each new floor. Every 6 kills, heal 2 and gain +2 max HP (up to +60 in the crypts).' },
  { id: 'fate', name: "Fate's Edge", emoji: '🃏', rarity: 'fused', maxStack: 1, desc: () => '45% chance for hits to deal triple damage. Your first hit on each foe deals +6.' },
  { id: 'oath', name: "Berserker's Oath", emoji: '😈', rarity: 'fused', maxStack: 1, desc: () => '+3 attack at half health or less, and triple damage at a quarter of your max HP or less (4 HP at least).' },
  { id: 'lichbook', name: 'Book of the Dead', emoji: '📖', rarity: 'fused', maxStack: 1, desc: () => 'Slain foes have a 45% chance to rise as thralls. Each kill grants +2 attack until the floor ends.' },
  { id: 'dragon', name: 'Dragonheart', emoji: '🐲', rarity: 'fused', maxStack: 1, desc: () => '+6 max HP when forged. Hits on you deal 3 less damage, or 30% less when that\'s more (never below 1).' },
  { id: 'twinblade', name: 'Twin Blade', emoji: '⚔️', rarity: 'fused', maxStack: 1, desc: () => '+2 attack, and every 3rd attack strikes twice.' },
  { id: 'suneater', name: 'Sun Eater', emoji: '☀️', rarity: 'ascended', maxStack: 1, desc: () => 'Plasma Brand and Funeral Pyre in one, plus 2 more Ember Brands, 2 more Storm Runes and a longer lightning chain.' },
  { id: 'bastion', name: 'Glacier Bastion', emoji: '🏔️', rarity: 'ascended', maxStack: 1, desc: () => 'Absolute Zero and Thorned Aegis in one: block 3 hits a floor, freeze for 3 turns, +15 damage to frozen foes, 5 thorns.' },
  { id: 'immortal', name: 'Immortal Heart', emoji: '💖', rarity: 'ascended', maxStack: 1, desc: () => "Vampire Lord's Heart and Eternal Flame in one: heal 5 per kill and 10 per floor, gain +3 max HP every 6 kills (up to +90 in the crypts), and rise again at full HP every boss floor." },
  { id: 'wager', name: "Death's Wager", emoji: '⚰️', rarity: 'ascended', maxStack: 1, desc: () => "Fate's Edge and Berserker's Oath in one: 60% triple hits, +10 on first strikes, +5 attack at half health or less, and 4x damage at a quarter of your max HP or less (4 HP at least)." },
  { id: 'thousand', name: 'Thousand Cuts', emoji: '🌪️', rarity: 'ascended', maxStack: 1, desc: () => "Reaper's Scythe and Twin Blade in one: +5 attack, every 3rd attack strikes twice, 5 damage sweeps around you and attacks pierce 3 tiles." },
  { id: 'dracolich', name: 'Dracolich', emoji: '👁️', rarity: 'ascended', maxStack: 1, desc: () => '+10 max HP when forged. Book of the Dead and Dragonheart in one: 60% of the slain rise, +4 attack per kill, and hits on you deal 5 less damage, or 50% less when that\'s more.' },
];

export const FUSION_BY_ID = Object.fromEntries(FUSIONS.map((f) => [f.id, f])) as Record<FusedId, FusionDef>;

export const RELIC_BY_ID: Record<RelicId, RelicDef> = Object.fromEntries(
  [...RELICS, ...FUSED_RELICS].map((r) => [r.id, r]),
) as Record<RelicId, RelicDef>;

/** Relic counts plus everything fused and ascended relics grant, e.g. for drawing the hero. */
export function withFusions(relics: Partial<Record<RelicId, number>>): Partial<Record<RelicId, number>> {
  const out = { ...relics };
  // An ascended relic grants fused relics, which grant base relics in turn.
  const open = FUSIONS.filter((f) => relics[f.id]).map((f) => f.id);
  while (open.length) {
    const f = FUSION_BY_ID[open.pop()!];
    for (const [id, n] of Object.entries(f.grants)) {
      out[id as RelicId] = (out[id as RelicId] ?? 0) + (n ?? 0);
      if (FUSION_BY_ID[id as FusedId]) open.push(id as FusedId);
    }
  }
  return out;
}

export const RARITY_WEIGHT: Record<Rarity, number> = { common: 10, rare: 4, cursed: 5, fused: 0, ascended: 0 };
