// Content tables shared by the rules, the renderer and the menus.

import type { RelicId } from './relics';

// ---------- heroes ----------

export type HeroId = 'knight' | 'rogue' | 'necro' | 'paladin' | 'ranger' | 'mage' | 'barbarian' | 'bellringer';

export interface HeroDef {
  id: HeroId;
  name: string;
  hp: number;
  /** Souls to unlock in the Ossuary (0 = always available). */
  cost: number;
  perk: string;
  perkDesc: string;
  /** Not sold: earned by finishing every quest of the story's Act I. */
  story?: boolean;
  /** What playing them is like, in a few words: the reason to free them. */
  pitch?: string;
}

export const HEROES: HeroDef[] = [
  { id: 'knight', name: 'Knight', hp: 10, cost: 0, perk: 'Second Wind', perkDesc: 'Heal a tenth of max HP (at least 1) on every new floor.' },
  { id: 'rogue', name: 'Rogue', hp: 7, cost: 150, perk: 'Shadowstep', perkDesc: 'Every 3rd step is free: foes don\'t act (Death still does). 15% dodge.', pitch: 'every third step goes unseen, and blows can miss you' },
  { id: 'necro', name: 'Necromancer', hp: 8, cost: 300, perk: 'Raise Dead', perkDesc: 'Slain foes may rise as thralls that fight for you (up to 3).', pitch: 'the foes you slay get up and fight for you' },
  // Added after launch: new heroes go at the end so the daily rotation stays put.
  { id: 'paladin', name: 'Paladin', hp: 9, cost: 250, perk: 'Smite', perkDesc: '+1 damage against the undead. Slaying a boss heals you fully.', pitch: 'hits the undead harder, and a boss kill heals you fully' },
  { id: 'ranger', name: 'Ranger', hp: 7, cost: 350, perk: 'Longbow', perkDesc: 'Move toward a foe 2-3 tiles away in a clear line to shoot it instead.', pitch: 'shoots foes from two or three tiles away' },
  { id: 'mage', name: 'Mage', hp: 5, cost: 400, perk: 'Glass Cannon', perkDesc: '+2 attack, and 1 more for every 4. Wait a turn to cast a Magic Missile at the nearest foe in sight, every other turn. Only 5 HP.', pitch: 'hits hardest of all and casts Magic Missile, on just 5 HP' },
  { id: 'barbarian', name: 'Barbarian', hp: 11, cost: 450, perk: 'Rage', perkDesc: '+1 attack for every 3 HP you are missing.', pitch: 'hits harder the more you bleed' },
  { id: 'bellringer', name: 'Bell-Ringer', hp: 8, cost: 0, perk: 'The Toll', perkDesc: 'Every 6th turn your bell rings: foes next to you take 1 damage and lose their next turn.', story: true },
];

/** The daily crypt's rotation: the heroes it had when it began, so adding a hero never moves it. */
const DAILY_HEROES: HeroId[] = ['knight', 'rogue', 'necro', 'paladin', 'ranger', 'mage', 'barbarian'];

export const HERO_BY_ID = Object.fromEntries(HEROES.map((h) => [h.id, h])) as Record<HeroId, HeroDef>;

/** Everyone plays the same hero in the daily crypt; it rotates each day. */
export function dailyHero(dailyNo: number): HeroId {
  return DAILY_HEROES[(dailyNo - 1 + DAILY_HEROES.length * 100) % DAILY_HEROES.length];
}

/** The day's Horde hero: the same for everyone, never the same as the Daily's. */
export function hordeHero(dailyNo: number): HeroId {
  return DAILY_HEROES[(dailyNo + 2 + DAILY_HEROES.length * 100) % DAILY_HEROES.length];
}

// ---------- elites ----------

export type EliteMod = 'shielded' | 'swift' | 'vampiric' | 'splitting' | 'explosive' | 'phasing';

export const ELITES: Record<EliteMod, { name: string; color: string; desc: string }> = {
  shielded: { name: 'Shielded', color: '#9fe8ff', desc: 'Blocks the first hit.' },
  swift: { name: 'Swift', color: '#f2c14e', desc: 'Acts twice each turn.' },
  vampiric: { name: 'Vampiric', color: '#d23a46', desc: 'Heals when it wounds you.' },
  splitting: { name: 'Splitting', color: '#7f9a52', desc: 'Splits in two when slain.' },
  explosive: { name: 'Explosive', color: '#ff8a2a', desc: 'Explodes when slain, hurting everything nearby.' },
  // Only past floor 60 with the late rules (see Game.pickElite).
  phasing: { name: 'Phasing', color: '#b48aff', desc: 'Walks through walls.' },
};

/** The elite powers any floor can roll. Phasing joins them only deep down, with the late rules. */
export const ELITE_MODS: EliteMod[] = ['shielded', 'swift', 'vampiric', 'splitting', 'explosive'];

// ---------- floor events ----------

export type FeatureKind = 'shrine' | 'chest' | 'fountain' | 'forge';

export const FEATURES: Record<FeatureKind, { name: string; text: string; accept: string; leave: string }> = {
  shrine: {
    name: 'Blood Shrine',
    text: 'A shrine slick with old blood. It will trade a rare relic for a piece of your life.',
    accept: 'Offer 3 max HP',
    leave: 'Walk away',
  },
  chest: {
    name: 'Iron Chest',
    text: 'A rusted chest, its lock rigged with a blade. Prying it open will cut you.',
    accept: 'Pry it open (take 2 damage)',
    leave: 'Leave it',
  },
  fountain: {
    name: 'Pale Fountain',
    text: 'Still water glows faintly. Drinking it mends every wound.',
    accept: 'Drink (heal fully)',
    leave: 'Leave it',
  },
  forge: {
    name: 'Soul Forge',
    text: 'An anvil burning with blue soulfire. It can melt two of your relics into something greater.',
    accept: 'Fuse',
    leave: 'Walk away',
  },
};

// ---------- named combos ----------

export interface ComboDef {
  id: string;
  name: string;
  emoji: string;
  relics: RelicId[];
  desc: string;
}

export const COMBOS: ComboDef[] = [
  { id: 'inferno', name: 'Inferno', emoji: '🔥', relics: ['ember', 'wildfire', 'bloom'], desc: 'Flames that leap from corpse to corpse.' },
  { id: 'permafrost', name: 'Permafrost', emoji: '🧊', relics: ['frost', 'shatter'], desc: 'Freeze them, then break them.' },
  { id: 'thunderstorm', name: 'Thunderstorm', emoji: '🌩️', relics: ['storm', 'conductor'], desc: 'Every kill calls down a chain of lightning.' },
  { id: 'bloodlust', name: 'Bloodlust', emoji: '🩸', relics: ['fang', 'pact'], desc: 'Fight at the edge of death, drinking as you go.' },
  { id: 'bulwark', name: 'Bulwark', emoji: '🏰', relics: ['mirror', 'thorns', 'heart'], desc: 'Let them break themselves against you.' },
  { id: 'reaper', name: 'Reaper', emoji: '💀', relics: ['harvest', 'whirl'], desc: 'One swing, a ring of dead.' },
  { id: 'gravelord', name: 'Grave Lord', emoji: '⚰️', relics: ['necro', 'bloom'], desc: 'The dead rise, and the dead explode.' },
  { id: 'tinker', name: 'Trapmaster', emoji: '🪤', relics: ['caltrops', 'mask'], desc: 'Nothing near you is safe.' },
  { id: 'crusader', name: 'Crusader', emoji: '✝️', relics: ['rosary', 'mirror'], desc: 'Shielded by faith, wrath for the dead.' },
  { id: 'berserker', name: 'Berserker', emoji: '🪓', relics: ['idol', 'pact'], desc: 'The closer to death, the harder you hit.' },
  { id: 'timelock', name: 'Frozen Time', emoji: '⏳', relics: ['hourglass', 'frost', 'shatter'], desc: 'Nothing moves. Everything breaks.' },
  { id: 'sommelier', name: 'Blood Sommelier', emoji: '🍷', relics: ['chalice', 'flask', 'fang'], desc: 'Every drop restores you.' },
  { id: 'dragonhide', name: 'Dragonhide', emoji: '🐉', relics: ['scale', 'thorns'], desc: 'Hit me. See what happens.' },
  { id: 'apocalypse', name: 'Apocalypse', emoji: '☄️', relics: ['doom', 'hellfire'], desc: 'The floor burns before you arrive.' },
  { id: 'eclipse', name: 'Eclipse', emoji: '🌑', relics: ['moon', 'crown'], desc: 'All power, no armour.' },
  { id: 'wisps', name: 'Will-o-Wisps', emoji: '👻', relics: ['wisp', 'storm'], desc: 'Lights in the dark that bite.' },
  { id: 'gambler', name: 'Gambler', emoji: '🎲', relics: ['dice', 'coin'], desc: 'More choices, bigger rolls.' },
  { id: 'skewer', name: 'Skewer', emoji: '🔱', relics: ['pike', 'mark'], desc: 'Mark them, then run them through in a row.' },
];

// ---------- achievements ----------

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  souls: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-blood', name: 'First Blood', desc: 'Slay a foe.', souls: 10 },
  { id: 'floor5', name: 'Delver', desc: 'Reach floor 5.', souls: 20 },
  { id: 'floor10', name: 'Deep Delver', desc: 'Reach floor 10.', souls: 50 },
  { id: 'floor15', name: 'Abyss Walker', desc: 'Reach floor 15.', souls: 100 },
  { id: 'warden', name: "Warden's Fall", desc: 'Slay the Bone Warden.', souls: 40 },
  { id: 'abbot', name: 'Plague Doctor', desc: 'Slay the Plague Abbot.', souls: 75 },
  { id: 'lich', name: 'Lichbane', desc: 'Slay the Lich King.', souls: 120 },
  { id: 'close-call', name: 'Close Call', desc: 'Slay a boss with 1 HP left.', souls: 50 },
  { id: 'untouchable', name: 'Untouchable', desc: 'Clear floor 3 or deeper without taking damage.', souls: 30 },
  { id: 'chain', name: 'Chain Reaction', desc: 'Slay 3 foes in a single turn.', souls: 30 },
  { id: 'overkill', name: 'Overkill', desc: 'Deal 15 or more damage in one hit.', souls: 30 },
  { id: 'hoarder', name: 'Hoarder', desc: 'Hold 10 relics in one run.', souls: 40 },
  { id: 'elite-hunter', name: 'Elite Hunter', desc: 'Slay 10 elites (across all runs).', souls: 40 },
  { id: 'trapper', name: 'Trapper', desc: 'Lure 3 foes to die on spikes in one run.', souls: 30 },
  { id: 'army', name: 'Army of the Dead', desc: 'Command 3 thralls at once.', souls: 40 },
  { id: 'rogue8', name: 'Ghost Step', desc: 'Reach floor 8 as the Rogue.', souls: 50 },
  { id: 'collector', name: 'Collector', desc: 'Discover 15 relics.', souls: 40 },
  { id: 'completionist', name: 'Grimoire Complete', desc: 'Discover every relic.', souls: 150 },
  { id: 'combo', name: 'Synergy', desc: 'Complete a named combo.', souls: 20 },
  { id: 'combos-all', name: 'Arcanist', desc: 'Complete every named combo.', souls: 150 },
  { id: 'streak3', name: 'Devotee', desc: 'Play the daily crypt 3 days in a row.', souls: 30 },
  { id: 'act1', name: 'Bell-Seeker', desc: 'Finish Act I of the story.', souls: 0 },
  { id: 'regular', name: 'Tavern Regular', desc: "Get Bess's Best back from the tavern cellar.", souls: 0 },
  { id: 'lidfirst', name: 'First Down the Lid', desc: 'Open the lid in Act II of the story in its first fortnight (before 12 November 2026).', souls: 300 },
  { id: 'streak7', name: 'Faithful', desc: 'Play the daily crypt 7 days in a row.', souls: 100 },
  // Added after launch.
  { id: 'floor20', name: 'Hollow Depths', desc: 'Reach floor 20.', souls: 150 },
  { id: 'floor30', name: 'Into the Abyss', desc: 'Reach floor 30.', souls: 250 },
  { id: 'floor50', name: 'Bottomless', desc: 'Reach floor 50.', souls: 500 },
  // Death walks from floor 150 (60 in the Daily's Hunt); these still ask for floor 150 and on.
  { id: 'deathsdoor', name: "At Death's Door", desc: 'Reach floor 150 with Death on your heels.', souls: 300 },
  { id: 'outran', name: 'Outran Death', desc: 'Reach floor 175 with Death on your heels.', souls: 600 },
  { id: 'cheated', name: 'Cheated Death', desc: 'Reach floor 200 with Death on your heels.', souls: 1000 },
  // Horde.
  { id: 'horde10', name: 'Holdfast', desc: 'Hold the crypt to wave 10 in Horde.', souls: 200 },
  { id: 'horde20', name: 'Siegebreaker', desc: 'Hold the crypt to wave 20 in Horde.', souls: 500 },
  { id: 'horde30', name: 'Last One Standing', desc: 'Hold the crypt to wave 30 in Horde, with Death in the arena.', souls: 1000 },
  { id: 'hordeunbroken', name: 'Unbroken', desc: 'Reach the ×5 score multiplier in Horde.', souls: 100 },
  { id: 'hordeuntouched', name: 'Untouched', desc: 'Clear a Horde wave, at wave 10 or later, without taking a hit after it arrives.', souls: 200 },
  { id: 'hordeovercharged', name: 'Overcharged', desc: 'Trigger 10 power surges in one Horde run.', souls: 300 },
  { id: 'hordedanced', name: 'Danced with Death', desc: 'Hold 10 Horde waves with Death in the arena.', souls: 1000 },
  { id: 'horde10k', name: 'Ten Thousand Strong', desc: 'Score 10,000 points in one Horde run.', souls: 150 },
  { id: 'horde50k', name: 'Siege Lord', desc: 'Score 50,000 points in one Horde run.', souls: 400 },
  { id: 'horde100k', name: 'Legend of the Horde', desc: 'Score 100,000 points in one Horde run.', souls: 1000 },
  { id: 'butcher', name: 'Butcher', desc: 'Slay 100 foes in one run.', souls: 60 },
  { id: 'massacre', name: 'Massacre', desc: 'Slay 5 foes in a single turn.', souls: 60 },
  { id: 'annihilate', name: 'Annihilate', desc: 'Deal 50 or more damage in one hit.', souls: 60 },
  { id: 'swift', name: 'Swift Descent', desc: 'Reach floor 5 in 60 turns or fewer.', souls: 40 },
  { id: 'cheat-death', name: 'Cheat Death', desc: 'Survive a killing blow with the Phylactery.', souls: 30 },
  { id: 'midas', name: 'Crowned in Gold', desc: 'Wear 3 Cursed Crowns at once.', souls: 40 },
  { id: 'elite50', name: 'Elite Slayer', desc: 'Slay 50 elites (across all runs).', souls: 80 },
  { id: 'knight10', name: 'Iron Will', desc: 'Reach floor 10 as the Knight.', souls: 40 },
  { id: 'necro10', name: 'Lord of Bones', desc: 'Reach floor 10 as the Necromancer.', souls: 50 },
  { id: 'paladin-lich', name: 'Holy Light', desc: 'Slay the Lich King as the Paladin.', souls: 100 },
  { id: 'ranger-arrows', name: 'Deadeye', desc: 'Slay 25 foes with arrows in one run.', souls: 60 },
  { id: 'mage10', name: 'Glass Cannon', desc: 'Reach floor 10 as the Mage.', souls: 80 },
  { id: 'bell10', name: 'Ring True', desc: 'Reach floor 10 as the Bell-Ringer.', souls: 80 },
  { id: 'barbarian-rage', name: 'Unchained', desc: 'Reach floor 10 as the Barbarian.', souls: 60 },
  { id: 'full-party', name: 'Full Party', desc: 'Unlock every hero.', souls: 150 },
  { id: 'forbidden', name: 'Forbidden Knowledge', desc: 'Unlock every forbidden relic.', souls: 150 },
  { id: 'soulbound', name: 'Soulbound', desc: 'Earn 2,000 Souls in total.', souls: 100 },
  // The Soul Forge.
  { id: 'forge', name: 'Soul Smith', desc: 'Fuse two relics at the Soul Forge.', souls: 30 },
  { id: 'forge2', name: 'Twice Forged', desc: 'Hold 2 fused relics in one run.', souls: 60 },
  { id: 'forge-all', name: 'Master of the Forge', desc: 'Discover every fusion.', souls: 200 },
  { id: 'ascend', name: 'Ascended', desc: 'Forge two fused relics into an ascended relic.', souls: 120 },
  { id: 'ascend-all', name: 'Godforger', desc: 'Discover every ascended relic.', souls: 400 },
  { id: 'duelist', name: 'Duelist', desc: 'Beat 5 challenges from other players.', souls: 150 },
  // The Hollow.
  { id: 'gravekeeper', name: 'Gravekeeper', desc: 'Read every epitaph in the Hollow.', souls: 50 },
  // Everyone together.
  { id: 'together', name: 'Many Hands', desc: 'Play in a month when everyone together slays 1,000,000 foes.', souls: 300 },
  // The Weekly Trial.
  { id: 'trial1', name: 'Trialbearer', desc: 'Complete a Weekly Trial.', souls: 50 },
  { id: 'trial4', name: 'Tested', desc: 'Complete 4 Weekly Trials.', souls: 200 },
  { id: 'trial12', name: 'Proven', desc: 'Complete 12 Weekly Trials.', souls: 600 },
  // Friends.
  { id: 'duelist10', name: 'Grand Duelist', desc: 'Beat 10 challenges from other players.', souls: 300 },
  { id: 'shepherd10', name: 'Shepherd of Souls', desc: 'Have your ghost answer 10 summons from other players.', souls: 200 },
  { id: 'shepherd50', name: 'Guiding Light', desc: 'Have your ghost answer 50 summons from other players.', souls: 600 },
  // Feats of skill.
  { id: 'unscathed', name: 'Unscathed', desc: 'Clear 5 floors in one run without taking damage (from floor 3).', souls: 250 },
  { id: 'courier', name: 'Courier', desc: 'Reach floor 15 in 200 turns or fewer.', souls: 250 },
  { id: 'ascetic', name: 'Ascetic', desc: 'Reach floor 10 having taken no more than 1 relic.', souls: 300 },
  { id: 'giantkiller', name: 'Giant Killer', desc: 'Deal 100 or more damage in one hit.', souls: 200 },
  { id: 'cataclysm', name: 'Cataclysm', desc: 'Deal 1,000 or more damage in one hit.', souls: 500 },
  { id: 'worldender', name: 'World Ender', desc: 'Deal 2,000 or more damage in one hit.', souls: 1000 },
  // The Bestiary: every milestone for a foe is mastering it.
  { id: 'hunterhalf', name: 'Monster Hunter', desc: 'Master 6 foes in the Bestiary (every milestone for each).', souls: 500 },
  { id: 'hunterall', name: 'Master of Beasts', desc: 'Master every foe in the Bestiary.', souls: 2000 },
  // Dailies played in all, in a row or not.
  { id: 'dailies10', name: 'Regular', desc: 'Play 10 Daily Descents.', souls: 100 },
  { id: 'dailies30', name: 'Pilgrim', desc: 'Play 30 Daily Descents.', souls: 300 },
  { id: 'dailies100', name: 'Hundred Dawns', desc: 'Play 100 Daily Descents.', souls: 1000 },
  { id: 'dailies365', name: 'A Year Below', desc: 'Play 365 Daily Descents.', souls: 3650 },
  // The Night Shift.
  { id: 'nsfirst', name: 'First Light', desc: 'Survive 5 minutes in the Night Shift.', souls: 50 },
  { id: 'ns15', name: 'Graveyard Shift', desc: 'Survive 15 minutes in the Night Shift.', souls: 200 },
  { id: 'ns25', name: 'Dawn Never Comes', desc: 'Survive 20 minutes in the Night Shift.', souls: 600 },
  { id: 'ns1k', name: 'A Thousand Graves', desc: 'Put down 1,000 in one Night Shift.', souls: 150 },
  { id: 'ns10k', name: 'Ten Thousand Graves', desc: 'Put down 10,000 in one Night Shift.', souls: 800 },
  { id: 'nsforge3', name: 'Soul Forger', desc: 'Make 3 fusions at the Soul Forge in one Night Shift.', souls: 200 },
  { id: 'nsuntouched', name: 'Ghost of the Graveyard', desc: 'Get through the first 3 minutes of a Night Shift without being hit.', souls: 150 },
  { id: 'nsbosses', name: 'Bossbreaker', desc: 'Take down the Gravelord, the Drowned Abbot and the Lich in one Night Shift.', souls: 300 },
  { id: 'nsblessed', name: 'Blessed', desc: 'Take 25 blessings in one Night Shift.', souls: 400 },
  { id: 'nsascend', name: 'Ascendant', desc: 'Ascend a fused relic in the Night Shift.', souls: 300 },
  { id: 'nspacts', name: 'Pactbound', desc: 'Seal three Night Pacts in one Night Shift.', souls: 300 },
  { id: 'nstreasure', name: 'Gold Digger', desc: 'Catch the Treasure Ghoul in the Night Shift.', souls: 150 },
  { id: 'nsdawn', name: 'Dawnbringer', desc: 'Survive the Night Shift until dawn.', souls: 1000 },
  { id: 'nsmother', name: 'Mother of Night', desc: 'Take down the Night Mother.', souls: 600 },
  { id: 'nsnightmare', name: 'Into the Nightmare', desc: 'Last 5 minutes in the Nightmare after dawn.', souls: 800 },
  // The late rules: the top of the Heat ladder.
  { id: 'thinblood', name: 'Thin Blood, Thick Skull', desc: 'Reach floor 100 on Heat 5.', souls: 1500 },
];

/** Dailies played in all, and the achievement each count earns. */
export const DAILY_TOTALS: [number, string][] = [[10, 'dailies10'], [30, 'dailies30'], [100, 'dailies100'], [365, 'dailies365']];

export const ACHIEVEMENT_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a])) as Record<string, AchievementDef>;
