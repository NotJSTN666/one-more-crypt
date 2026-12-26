// The Hollow: the world above the crypt. It starts in the graveyard, where every building is
// a door into part of the game (the daily crypt, Endless, the Ossuary, the Forge, the Hall),
// old graves hold epitaphs and the ghosts of today's best players wander. With the story
// open, the road leads on to Gravesend: a village, the old kennels and a ruined chapel,
// homes to walk into, people to talk to, and quests that send you down into dungeons.

import { drawAura } from './aura';
import { currentDress, darken, grave, groundFor, hash, lighten, night, paintGround, seasonWeather, setDress, tree, type Light } from './hollow-art';
import { dailyHero } from './content';
import { Crows, ITEM_LIGHT, OX, OY, building as built, cat, flames, gravePicture, isleGround, isleHome, isleThing, lampPicture, lampSpots, lightRgb, nightTone, sceneGround, treePicture } from './hollow-scene';
import { newLook } from './new-look';
import { NightLight, groundFog, lightPicture, washed } from './night-art';
import {
  HOME_CATS, ISLE_CATS, ISLE_DOCK, ISLE_ITEM, ISLE_ITEMS, ISLE_MAP, LAND, ROOM_ENTRY, ROOM_H, ROOM_MAP, ROOM_W, drawIsleGround, drawIsleItem, drawIsleItems, fits,
  homeKey, homeOf, isleIcon, isleSolid, itemAt, roomSolid, type IsleCat, type IsleState,
} from './isle';
import { centralDate, dailyNumber } from './daily';
import { heroSprite } from './hero';
import {
  CROP_BY_ID, FARM_MAP, GRAVE_TILES, JOBS, JOBS_REWARD, KEEPER_GIFT, KEEPER_GRAVES, PLOT_TILES, SPADE_DMG, drawGrave, drawNight, drawPlot, graveAt, isNight, isRestless, nextJob, noteJob, plotAt, risenCount, settleGrave, tapPlot, type JobId,
  type Risen,
} from './graveshift';
import { buyLand, graveState, meta, nameIsle, outfitFor, pickUpIsleItem, placeIsleItem, receiveGift, saveMeta, useIsleLook } from './meta';
import { FLOORS, GROUNDS, ISLE_NAME_MAX, ROOFS, WALLS, drawFloorTile, drawGroundExtra, drawWallTile, lookKey, lookOf, type HomeLook, type IsleLook, type LookKind } from './isle-looks';
import { rude } from './chat-filter';
import { LOOK_BY_ID, liveHead, seasonDress } from './progression';
import { enemyFrames, onCanvasReset } from './sprites';
import { npcFigure, type NpcId } from './story';
import { calmMotion, esc, overlay, screen, showOverlay, staleTap, toast } from './ui';

export type HollowPlace = 'daily' | 'endless' | 'forge' | 'ossuary' | 'hall' | 'grimoire' | 'wardrobe' | 'ranks';

export const EPITAPHS: Record<string, string> = {
  '1': 'Here lies Aldric, first Warden of the crypt. He sealed the dead below, and became one of them.',
  '2': 'Brother Ansel sought a cure inside the plague, and found a congregation instead.',
  '3': 'For the nameless delver who reached the hundredth floor. Nobody believes it. Nobody came back to ask.',
  '4': 'Marta the smith taught the forge to burn blue. Two relics in, one relic out. She never said what fuels it.',
  '5': 'The ice below remembers. When the seal breaks, the Frozen Catacombs will wake.',
};

// ---------- the world ----------
// Outside: # fence  . grass  : path  T tree  + grave  W bonfire  ~ water  @ the well
//   < > ^ _ roads to the next area, 1-5 graves with epitaphs (graveyard), s the sealed gate.
//   Upper-case letters are buildings (solid), lower-case letters their doors.
// Inside: # wall  . floor  x the way out  z stairs down  b bed  t table  c chair  k hearth
//   s shelf  r barrel  n anvil  e pew  l altar, and 1-2 things worth a closer look.

const GRAVEYARD_MAP = [
  '#####################',
  '#.EEE.DDDDD.FFF.MMM.#',
  '#.EEE.DDDDD.FFF.MMM.#',
  '#..n...:d:...f...m..#',
  '<:::::::::::::::::::>',
  '#OOO.+..:..1.HHH.CC.#',
  '#OOO.+..:..+.HHH.CC.#',
  '#.o.:::::::::.h..c..#',
  '#T..:.2.W.:.3..T....#',
  '#GGG.:..:RRR..L..+..#',
  '#GGG.+.::RRR..L..+..#',
  '#.g..:..:.r4..:5..T.#',
  '########s############',
];
const VILLAGE_MAP = [
  '##########^##########',
  '#T..AAAA..:..KKK..T.#',
  '#...AAAA..:..KKK....#',
  '#....a....:...k.....#',
  '<:::::::::::::::::::>',
  '#..NNN....:...QQQ.T.#',
  '#..NNN....:...QQQ...#',
  '#...n....:@:........#',
  '#.T......:.:...TT...#',
  '#..QQ....:.:......T.#',
  '#..QQ...::.::..T....#',
  '#.T...:::.:.:::...T.#',
  '##########_##########',
];
const KENNELS_MAP = [
  '#####################',
  '#TT.T..TTT.T..TT.T.T#',
  '#T..ZZZZZ....T..III.#',
  '#...ZZZZZ.......III.#',
  '#T....z..::::...:i:T#',
  '#.....:::::.:::::...#',
  '#T.T..:.....:....T..#',
  '#..HHH:..T..:..T....#',
  '#..HHH:.....:.....T.#',
  '#T..h::.T...:..T....#',
  '#.T........::....T..#',
  '#TT..T.T..T:..TT..TT#',
  '###########_#########',
];
const CHAPEL_MAP = [
  '#####################',
  '#T.+.+.T....UUU..T..#',
  '#..PPPPP....UUU.+...#',
  '#..PPPPP....UUU.....#',
  '<:.PPPPP....UUU..+..#',
  '#:....p.....:u:.....#',
  '#::::::::::::::.T...#',
  '#..+..+...:...~~~...#',
  '#T....+...:..~~~~~..#',
  '#..VV.....:...~~~.T.#',
  '#..VV.+..T:.........#',
  '#T..v:::::::.T...T..#',
  '##########_##########',
];
// Act II: the Sunken Cloister, down the old stair past the lid.
const CLOISTER_MAP = [
  '#########^###########',
  '#.HHHHH..:..BBB...T.#',
  '#.HHHHH..:..BBB.....#',
  '#.HHHHH..:..BBB..+..#',
  '#...h....:...b......#',
  '#:::::::::::::::::::#',
  '#.AAA..:...~~~..DDD.#',
  '#.AAA..:..~~~~~.DDD.#',
  '#..a...:...~~~...d..#',
  '#:GG::::::::::::III:#',
  '#.GG...:.T...T..III.#',
  '#..g...:.........i..#',
  '#####################',
];
// Act III: the Frozen Mere, south of the village. The ice-house, the Beacon, the Salt Caves,
// the Carol Barrow, and out on an island in the middle of the ice, the way down.
const MERE_MAP = [
  '##########^##########',
  '#T.III....:....BBB.T#',
  '#..III....:....BBB..#',
  '#...i.....:.....b...#',
  '#:::::::::::::::::::#',
  '#.SSS.:~~~~~~~~:CCC.#',
  '#.SSS.:~~~~~~~~:CCC.#',
  '#..s..:~~~~~~~~:.c..#',
  '#:::::::~~~~~~::::::#',
  '#T..:..~~MMM~~..:..T#',
  '#...:...~MMM~...:...#',
  '#...::::::m::::::...#',
  '#####################',
];
const COTTAGE_MAP = [
  '###########',
  '#s.1..k..s#',
  '#.........#',
  '#..tc..z..#',
  '#..3....b.#',
  '#r......2.#',
  '#####x#####',
];
const TAVERN_MAP = [
  '###########',
  '#rr.1...rr#',
  '#.......2.#',
  '#.tc...tc.#',
  '#.........#',
  '#z.tc...r.#',
  '#####x#####',
];
const SMITHY_MAP = [
  '###########',
  '#k..1..s..#',
  '#.........#',
  '#..n......#',
  '#.........#',
  '#r.....r..#',
  '#####x#####',
];
const AGNES_MAP = [
  '###########',
  '#b...s...k#',
  '#.........#',
  '#...tc1...#',
  '#.........#',
  '#c.......r#',
  '#####x#####',
];
const KENNELHOUSE_MAP = [
  '###########',
  '#s..1....b#',
  '#.........#',
  '#..t......#',
  '#.....2...#',
  '#r.......r#',
  '#####x#####',
];
const CHAPEL_IN_MAP = [
  '###########',
  '#..l...1..#',
  '#.........#',
  '#.ee...ee.#',
  '#.........#',
  '#z2...ee..#',
  '#####x#####',
];
const CELL_MAP = [
  '###########',
  '#s..1...l.#',
  '#.........#',
  '#.c.......#',
  '#.......b.#',
  '#2........#',
  '#####x#####',
];
const LODGE_MAP = [
  '###########',
  '#1....s..2#',
  '#.........#',
  '#..tc.....#',
  '#.........#',
  '#r......z.#',
  '#####x#####',
];

type Door =
  | { place: HollowPlace }
  | { interior: string; gate?: number }
  | { out: true }
  | { dungeon: number };

type LoreLook = 'painting' | 'book' | 'board' | 'tongs' | 'letter' | 'bowl' | 'armour' | 'bed' | 'chair' | 'kettle';

interface Building {
  letter: string;
  wall: string;
  roof: string;
  glow: string;
  label?: () => string;
  kind?: 'house' | 'stairs' | 'mine' | 'tower' | 'chapel' | 'ruin' | 'lid';
}

interface Area {
  name: string;
  map: string[];
  interior?: boolean;
  buildings?: Building[];
  doors: Record<string, Door>;
  exits?: Record<string, { to: string; x: number; y: number }>;
  npcs?: { id: NpcId; x: number; y: number }[];
  lore?: Record<string, { id: string; look: LoreLook }>;
  /** Interiors: the colour of the floorboards. */
  floor?: string;
  /** Your Isle: the ground and what stands on it come from the save. */
  isle?: boolean;
  /** Grave Shift's plot: fields, graves and the risen. */
  farm?: boolean;
}

const AREAS: Record<string, Area> = {
  graveyard: {
    name: 'The Hollow',
    map: GRAVEYARD_MAP,
    buildings: [
      { letter: 'D', wall: '#3a3346', roof: '#5a1622', glow: '#d23a46', label: () => `DAILY #${dailyNumber()}` },
      { letter: 'E', wall: '#2a2433', roof: '#311854', glow: '#b07cff', label: () => 'ENDLESS' },
      { letter: 'F', wall: '#2f3440', roof: '#1f2a3a', glow: '#5fe3ff', label: () => 'FORGE' },
      { letter: 'O', wall: '#4a4038', roof: '#2e2620', glow: '#e8dcc4', label: () => 'OSSUARY' },
      { letter: 'H', wall: '#3a3346', roof: '#7a5a12', glow: '#f2c14e', label: () => 'HALL' },
      { letter: 'G', wall: '#2f2838', roof: '#3a2a10', glow: '#ff8a2a', label: () => 'GRIMOIRE' },
      { letter: 'R', wall: '#3a2433', roof: '#6b1f4a', glow: '#ff7ac8', label: () => 'WARDROBE' },
      { letter: 'M', wall: '#4a3a2a', roof: '#2a3b1f', glow: '#f2c14e', label: () => 'MORTIMER' },
      { letter: 'C', wall: '#3a3346', roof: '#2a2433', glow: '#9fe8ff', label: () => 'CRYPT', kind: 'stairs' },
    ],
    doors: {
      d: { place: 'daily' }, n: { place: 'endless' }, f: { place: 'forge' }, o: { place: 'ossuary' },
      h: { place: 'hall' }, g: { place: 'grimoire' }, r: { place: 'wardrobe' },
      m: { interior: 'cottage' }, c: { dungeon: 1 },
    },
    exits: { '>': { to: 'village', x: 1, y: 4 }, '<': { to: 'isle', x: ISLE_DOCK.x, y: ISLE_DOCK.y } },
  },
  isle: {
    name: 'Your Isle',
    map: ISLE_MAP,
    isle: true,
    doors: {},
    exits: { '<': { to: 'graveyard', x: 1, y: 4 } },
  },
  farm: {
    name: 'The Old Plot',
    map: FARM_MAP,
    farm: true,
    buildings: [{ letter: 'S', wall: '#4a3a2a', roof: '#2a3b1f', glow: '#f2c14e', label: () => "MORTIMER'S SHED" }],
    doors: {},
    exits: { '^': { to: 'graveyard', x: 8, y: 11 } },
  },
  // Inside one of the houses on your isle (which one is `room`).
  home: { name: 'Home', interior: true, map: ROOM_MAP, floor: '#4a3020', doors: { x: { out: true } } },
  village: {
    name: 'Gravesend',
    map: VILLAGE_MAP,
    buildings: [
      { letter: 'A', wall: '#4a3a2a', roof: '#5a1622', glow: '#f2c14e', label: () => 'TAVERN' },
      { letter: 'K', wall: '#2f3440', roof: '#2a2433', glow: '#5fe3ff', label: () => 'SMITHY' },
      { letter: 'N', wall: '#2a2433', roof: '#141119', glow: '#c9c3b2', label: () => 'AGNES' },
      { letter: 'Q', wall: '#2f2838', roof: '#241f2c', glow: '' },
    ],
    doors: { a: { interior: 'tavern' }, k: { interior: 'smithy' }, n: { interior: 'agnes' } },
    exits: { '<': { to: 'graveyard', x: 19, y: 4 }, '>': { to: 'chapel', x: 1, y: 4 }, '^': { to: 'kennels', x: 11, y: 11 }, _: { to: 'mere', x: 10, y: 1 } },
  },
  mere: {
    name: 'The Frozen Mere',
    map: MERE_MAP,
    buildings: [
      { letter: 'I', wall: '#4f6680', roof: '#26344a', glow: '#bfe8ff', label: () => 'ICE-HOUSE', kind: 'mine' },
      { letter: 'B', wall: '#4a4038', roof: '#2e2620', glow: '#ff8a2a', label: () => 'BEACON', kind: 'tower' },
      { letter: 'S', wall: '#5d667a', roof: '#3a4c62', glow: '#e6f6ff', label: () => 'SALT CAVES', kind: 'mine' },
      { letter: 'C', wall: '#3a4038', roof: '#26302a', glow: '#fff2c0', label: () => 'CAROL BARROW', kind: 'ruin' },
      { letter: 'M', wall: '#3a4c62', roof: '#a8c8e0', glow: '#9fe8ff', label: () => 'THE ICE', kind: 'stairs' },
    ],
    doors: { i: { dungeon: 42 }, b: { dungeon: 43 }, s: { dungeon: 51 }, c: { dungeon: 52 }, m: { dungeon: 44 } },
    exits: { '^': { to: 'village', x: 10, y: 11 } },
  },
  kennels: {
    name: 'The Old Kennels',
    map: KENNELS_MAP,
    buildings: [
      { letter: 'Z', wall: '#4a3a2a', roof: '#3a2818', glow: '#ff4d5a', label: () => 'KENNELS' },
      { letter: 'H', wall: '#3a3030', roof: '#241f2c', glow: '#8a857a', kind: 'ruin' },
      { letter: 'I', wall: '#3a2818', roof: '#6b4a2a', glow: '#5fe3ff', label: () => 'OLD MINE', kind: 'mine' },
    ],
    doors: { z: { dungeon: 2 }, h: { interior: 'kennelhouse' }, i: { dungeon: 12 } },
    exits: { _: { to: 'village', x: 10, y: 1 } },
  },
  chapel: {
    name: 'The Chapel Grounds',
    map: CHAPEL_MAP,
    buildings: [
      { letter: 'P', wall: '#4b4259', roof: '#2f2838', glow: '#9fe8ff', label: () => 'CHAPEL', kind: 'chapel' },
      { letter: 'U', wall: '#3a3346', roof: '#241f2c', glow: '#ff4d5a', label: () => 'TOWER', kind: 'tower' },
      { letter: 'V', wall: '#4a4f48', roof: '#2a2e28', glow: '#9be36a', label: () => 'THE LID', kind: 'lid' },
    ],
    doors: { p: { interior: 'chapel-in' }, u: { interior: 'lodge', gate: 4 }, v: { dungeon: 21 } },
    exits: { '<': { to: 'village', x: 19, y: 4 }, _: { to: 'cloister', x: 9, y: 1 } },
  },
  cloister: {
    name: 'The Sunken Cloister',
    map: CLOISTER_MAP,
    buildings: [
      { letter: 'H', wall: '#3f4c42', roof: '#232b25', glow: '#9be36a', label: () => 'CHAPTER HOUSE', kind: 'chapel' },
      { letter: 'B', wall: '#323c34', roof: '#1e261f', glow: '#c9a24a', label: () => 'BELL SHAFT', kind: 'tower' },
      { letter: 'A', wall: '#4a3a2a', roof: '#33281f', glow: '#f2c14e', label: () => 'AMBROSE' },
      { letter: 'D', wall: '#3f4c42', roof: '#33281f', glow: '#9aa3b5', label: () => 'DORMITORY' },
      { letter: 'G', wall: '#2a3b1f', roof: '#1e261f', glow: '#9be36a', label: () => 'GARDEN', kind: 'stairs' },
      { letter: 'I', wall: '#4a4236', roof: '#232b25', glow: '#e8dcc4', label: () => 'INFIRMARY' },
    ],
    doors: { h: { dungeon: 22 }, b: { dungeon: 23 }, a: { interior: 'cell' }, d: { dungeon: 33 }, g: { dungeon: 31 }, i: { dungeon: 32 } },
    exits: { '^': { to: 'chapel', x: 10, y: 11 } },
  },
  cottage: {
    name: "Mortimer's Cottage", interior: true, map: COTTAGE_MAP, floor: '#3a2818',
    doors: { x: { out: true }, z: { dungeon: 41 } },
    npcs: [{ id: 'gravedigger', x: 5, y: 2 }],
    lore: { '1': { id: 'mort-photo', look: 'painting' }, '2': { id: 'mort-ledger', look: 'book' }, '3': { id: 'mort-kettle', look: 'kettle' } },
  },
  tavern: {
    name: 'The Last Orders', interior: true, map: TAVERN_MAP, floor: '#4a3020',
    doors: { x: { out: true }, z: { dungeon: 13 } },
    npcs: [{ id: 'bess', x: 5, y: 2 }],
    lore: { '1': { id: 'tavern-board', look: 'board' }, '2': { id: 'guest-chair', look: 'chair' } },
  },
  smithy: {
    name: 'The Smithy', interior: true, map: SMITHY_MAP, floor: '#2a2433',
    doors: { x: { out: true } },
    npcs: [{ id: 'pip', x: 5, y: 3 }],
    lore: { '1': { id: 'marta-tongs', look: 'tongs' } },
  },
  agnes: {
    name: "Agnes's House", interior: true, map: AGNES_MAP, floor: '#2f2838',
    doors: { x: { out: true } },
    npcs: [{ id: 'agnes', x: 3, y: 4 }],
    lore: { '1': { id: 'agnes-letter', look: 'letter' } },
  },
  kennelhouse: {
    name: "The Kennel Master's House", interior: true, map: KENNELHOUSE_MAP, floor: '#2a2018',
    doors: { x: { out: true } },
    lore: { '1': { id: 'kennel-ledger', look: 'book' }, '2': { id: 'kennel-bowl', look: 'bowl' } },
  },
  'chapel-in': {
    name: 'The Ruined Chapel', interior: true, map: CHAPEL_IN_MAP, floor: '#2a2a38',
    doors: { x: { out: true }, z: { dungeon: 3 } },
    npcs: [{ id: 'aldric', x: 4, y: 2 }],
    lore: { '1': { id: 'aldric-journal', look: 'book' }, '2': { id: 'aldric-armour', look: 'armour' } },
  },
  cell: {
    name: "Brother Ambrose's Cell", interior: true, map: CELL_MAP, floor: '#2a3226',
    doors: { x: { out: true } },
    npcs: [{ id: 'ambrose', x: 5, y: 3 }],
    lore: { '1': { id: 'ambrose-rule', look: 'book' }, '2': { id: 'ambrose-letter', look: 'letter' } },
  },
  lodge: {
    name: "The Warden's Lodge", interior: true, map: LODGE_MAP, floor: '#2a2433',
    doors: { x: { out: true }, z: { dungeon: 4 } },
    lore: { '1': { id: 'warden-portrait', look: 'painting' }, '2': { id: 'warden-bed', look: 'bed' } },
  },
};

const TILE = 16;
const SCALE = 4;
/** A map position rounded to the nearest whole screen pixel. */
const snap = (v: number) => Math.round(v * SCALE) / SCALE;
const SPAWN = { x: 8, y: 9 };
const OUTDOOR_SOLID = new Set(['#', 'T', '+', 'W', '~', '@', 's', 'L']);
const INDOOR_SOLID = new Set(['#', 'b', 't', 'c', 'k', 's', 'r', 'n', 'e', 'l', '1', '2', '3']);

export interface HollowHooks {
  enter: (place: HollowPlace) => void;
  /** A line about a place, for the "enter or back out" prompt at its door. */
  describe: (place: HollowPlace) => string;
  visit: (name: string) => void;
  epitaph: (id: string) => void;
  menu: () => void;
  /** Names of today's leading players, to wander the graveyard as ghosts. */
  ghosts: () => Promise<string[]>;
  /** Whether the story (and the world past the graveyard) is open to this player. */
  storyOpen: () => boolean;
  npcPresent: (id: NpcId) => boolean;
  npcMarker: (id: NpcId) => string;
  /** A quest you've taken whose dungeon still waits: its door gets a marker, and the roads point to it. */
  questDoor?: (n: number) => boolean;
  talk: (id: NpcId) => void;
  /** A dungeon's door: open (with what's down there) or barred (and why). */
  dungeon: (n: number) => { open: boolean; title: string; text: string };
  enterDungeon: (n: number) => void;
  /** Story doors that open once a quest is taken. */
  gate: (n: number) => boolean;
  /** Places the story opens up as it goes (the Sunken Cloister, once the lid is open). */
  areaOpen?: (id: string) => boolean;
  lore: (id: string) => { title: string; text: string } | null;
  readLore: (id: string) => void;
  loreRead: (id: string) => boolean;
  /** The Crypt Hound trots along behind. */
  pet: () => boolean;
  /** The bells are silent (Act II is over): Gravesend comes back out of doors. */
  peace?: () => boolean;
  quests: () => void;
  /** The sounds of walking about: a step on this kind of ground, a door, a crow going up. */
  sound?: (what: 'snow' | 'grass' | 'stone' | 'wood' | 'door' | 'crow') => void;
  /** Something built, picked up or bought on the isle. */
  built?: (what: 'place' | 'pickup' | 'land' | 'fail') => void;
  /** Grave Shift: whether it's open to this player, its shed and board, and sounds. */
  graveOpen?: () => boolean;
  graveShop?: () => void;
  graveRequests?: () => void;
  graveFx?: (what: 'till' | 'plant' | 'water' | 'harvest' | 'hit' | 'hurt' | 'kill' | 'settle' | 'faint' | 'fail') => void;
}

const PLACE_NAMES: Record<HollowPlace, string> = {
  daily: 'The Daily Crypt',
  endless: 'The Endless Stair',
  forge: 'The Soul Forge',
  ossuary: 'The Ossuary',
  hall: 'Your Crypt Hall',
  grimoire: 'The Grimoire',
  wardrobe: 'The Wardrobe',
  ranks: 'The Obelisk of Ranks',
};

// Where the player stands persists between visits.
let areaId = 'graveyard';
const pos = { x: SPAWN.x, y: SPAWN.y };
const draw = { x: SPAWN.x, y: SPAWN.y };
/** Inside a building: the door to step back out of. */
let outside: { area: string; x: number; y: number } | null = null;
let trail = { x: SPAWN.x - 1, y: SPAWN.y };
const trailDraw = { x: SPAWN.x - 1, y: SPAWN.y };
let path: { x: number; y: number }[] = [];
let lastStep = 0;
/** How often the hero steps while a key or a tapped path keeps them walking. */
const WALK_MS = 150;
/**
 * The walking key held down, if any. Holding walks at our own even pace (see update) rather than
 * the keyboard's repeat, which waits half a second after the first step and then stutters.
 */
let held: { code: string; d: [number, number] } | null = null;
window.addEventListener('keyup', (e) => {
  if (held?.code === e.code) held = null;
});
window.addEventListener('blur', () => (held = null));
let ghosts: Ghost[] = [];
let ghostsLoaded = 0;
let hooks: HollowHooks;
let dialog: string | null = null;
/** Waiting for the player to confirm going through a door (or visiting a ghost's Hall). */
let pending: { place: HollowPlace } | { ghost: string } | { dungeon: number } | null = null;
let raf = 0;
let facing = 1;
/** The on-screen arrow being held down, stepping again every so often. */
let hold = 0;
/** Build mode on your isle: the thing being set down (or picking up), and the shop tab. */
let build: { item: string | null; pickup: boolean; cat: IsleCat | 'land' | 'looks' | 'room' } | null = null;
/** A look being tried on before it's bought: drawn in place of the real one until bought or put back. */
let trying: { kind: LookKind; id: string } | null = null;
/** The tile under the pointer (or last tapped) while building, for the preview. */
let cursor: { x: number; y: number } | null = null;
/** Grave Shift: the risen walking the plot, your health while they do, and the seed in hand. */
let risen: Risen[] = [];
let shiftHp = 10;
const SHIFT_HP = 10;
let seedInHand = 'glowcap';
let risenMoved = 0;
let risenStruck = 0;
/** Little words that float up off the plot ("+1 Glowcap", "-1"). */
let floats: { x: number; y: number; text: string; color: string; t: number }[] = [];

/** The house on the isle you're inside (its room key), when in 'home'. */
let room: string | null = null;
/** Each house's floorboards. */
const HOME_FLOORS: Record<string, string> = {
  shack: '#3a2818', cottage: '#4a3020', hut: '#2e3424', tower: '#2a2433', windmill: '#4a3a24', mausoleum: '#2a2a38',
};
/** Looking round someone else's isle: theirs to draw, and where to go back to. */
let visiting: { name: string; isle: IsleState; back: () => void; home: { area: string; x: number; y: number; outside: { area: string; x: number; y: number } | null; room: string | null } } | null = null;

function stopHold() {
  window.clearInterval(hold);
  hold = 0;
}
// A finger lifted anywhere ends a hold, even off the button.
window.addEventListener('pointerup', stopHold);
window.addEventListener('pointercancel', stopHold);
/** Narrow screens see part of the map, following the hero; `camX` is in map pixels. */
let viewCols = 17;
let camX = 0;

interface Ghost {
  name: string;
  x: number;
  y: number;
  px: number;
  py: number;
  next: number;
}

// ---------- villagers: ordinary folk out in the lanes, with something to say if you stop ----------

interface Folk {
  x: number;
  y: number;
  px: number;
  py: number;
  next: number;
  look: number;
  face: number;
  line: number;
}

let folk: Folk[] = [];
let folkArea = '';

/** How many are out, by place: a few brave ones while the bell tolls, the whole village once it stops. */
const FOLK_OUT: Record<string, [number, number]> = { village: [2, 5], kennels: [0, 2], chapel: [0, 2], cloister: [0, 1] };
const FOLK_UNEASY = [
  "Don't stay out past midnight. That's when it rings.",
  'I only came out for bread. I am going straight back in.',
  "My gran's been dead ten years. She was at the window again last night.",
  'You hear it too, do you? Under the ground? Good. I thought it was just me.',
  'Mortimer says he has someone looking into it. I hope they are quick.',
  "Lovely evening. Don't tell anyone I said so, it's bad luck.",
];
const FOLK_AT_PEACE = [
  'Slept eight hours. Eight! I counted them when I woke up.',
  "Pip's bell rang noon and nobody got out of their grave. Marvellous.",
  'They say it was you, down the shaft. I knew it was. I told everyone.',
  "My gran's stayed where we put her for a week now. I almost miss her.",
  'Bess has put tables outside. Outside! In Gravesend!',
  'First time I have seen the cloister without the mist. It is quite pretty. For a plague cloister.',
  'Somebody said they heard knocking. I said, do not you start.',
];
const FOLK_LOOKS: [string, string, string, string][] = [
  // hat or hair, coat, coat shade, legs
  ['#7a5532', '#4f6b3a', '#2a3b1f', '#241f2c'],
  ['#b5431c', '#3b4f7d', '#22304f', '#241f2c'],
  ['#d8d2c2', '#6b3a4a', '#3a1d2a', '#241f2c'],
  ['#3a2a1e', '#8a6a2a', '#4a3812', '#33281f'],
  ['#8a8590', '#4a4038', '#2e2620', '#141119'],
];
const FOLK_ROWS = ['....kkkk....', '...khhhhk...', '...khhhhk...', '...kffffk...', '...kfeefk...', '....kffk....', '..kkcccckk..', '.kcccCcccck.', '.kfkcCcckfk.', '..kccccck...', '...klk.klk..', '...kk...kk..'];
const folkSprites = new Map<number, HTMLCanvasElement>();
onCanvasReset(() => folkSprites.clear());

function folkSprite(look: number): HTMLCanvasElement {
  let c = folkSprites.get(look);
  if (!c) {
    const [h, coat, shade, legs] = FOLK_LOOKS[look % FOLK_LOOKS.length];
    const pal: Record<string, string> = { k: '#0d0812', h, f: '#c9a27e', e: '#0d0812', c: coat, C: shade, l: legs };
    c = document.createElement('canvas');
    c.width = c.height = 12;
    const g = c.getContext('2d')!;
    FOLK_ROWS.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (!pal[ch]) return;
        g.fillStyle = pal[ch];
        g.fillRect(x, y, 1, 1);
      }),
    );
    folkSprites.set(look, c);
  }
  return c;
}

const folkAt = (x: number, y: number) => folk.find((f) => f.x === x && f.y === y);

/** Put the villagers out for the place just walked into. */
function callFolk() {
  folkArea = areaId;
  folk = [];
  const out = FOLK_OUT[areaId];
  if (!out || !hooks.storyOpen()) return;
  const n = out[hooks.peace?.() ? 1 : 0];
  const spots: { x: number; y: number }[] = [];
  for (let y = 1; y < rows() - 1; y++) for (let x = 2; x < cols() - 2; x++) if (walkable(x, y) && !doorAt(x, y) && !EXIT_KEYS.includes(at(x, y)) && !npcAt(x, y) && Math.abs(x - pos.x) + Math.abs(y - pos.y) > 2) spots.push({ x, y });
  for (let i = 0; i < n && spots.length; i++) {
    const s = spots.splice(Math.floor(Math.random() * spots.length), 1)[0];
    folk.push({ ...s, px: s.x, py: s.y, next: performance.now() + Math.random() * 2000, look: Math.floor(Math.random() * FOLK_LOOKS.length), face: 1, line: Math.floor(Math.random() * 50) });
  }
}

// ---------- the map in the quest log ----------

const MAP_SPOTS: [string, number, number][] = [['isle', 0, 1], ['graveyard', 1, 1], ['village', 2, 1], ['chapel', 3, 1], ['kennels', 2, 0], ['cloister', 3, 2], ['mere', 2, 2]];

/** The outdoor place a room belongs to (or the place itself). */
function outdoorsOf(id: string): string {
  if (!AREAS[id]?.interior) return id === 'farm' ? 'graveyard' : id;
  if (id === 'home') return 'isle';
  return Object.keys(AREAS).find((k) => Object.values(AREAS[k].doors).some((d) => 'interior' in d && d.interior === id)) ?? 'graveyard';
}

/**
 * A little map of the world: where you are, and where the story wants you (a door to go down,
 * `doors`, or someone to see, `people`). Places not yet reached are left dark.
 */
export function worldMapHtml(doors: number[], people: NpcId[], open: (id: string) => boolean): string {
  const wanted = (id: string): boolean => {
    const a = AREAS[id];
    const here = Object.values(a.doors).some((d) => 'dungeon' in d && doors.includes(d.dungeon)) || (a.npcs ?? []).some((n) => people.includes(n.id));
    return here || Object.values(a.doors).some((d) => 'interior' in d && wanted(d.interior));
  };
  const here = outdoorsOf(areaId);
  const cells = MAP_SPOTS.map(([id, x, y]) => {
    const known = open(id);
    return `<div class="wmap-spot${id === here ? ' here' : ''}${known ? '' : ' unknown'}${known && wanted(id) ? ' wanted' : ''}" style="grid-column:${x + 1};grid-row:${y + 1}"><b>${known ? esc(AREAS[id].name) : '???'}</b>${id === here ? '<small>You are here</small>' : known && wanted(id) ? '<small>❗ Quest</small>' : ''}</div>`;
  }).join('');
  return `<div class="wmap" aria-label="Map"><i class="wmap-road h"></i><i class="wmap-road v1"></i><i class="wmap-road v2"></i>${open('mere') ? '<i class="wmap-road v3"></i>' : ''}${cells}</div>`;
}

const area = () => AREAS[areaId];
/** The isle being shown: yours, or the one you're visiting. */
const isleData = () => visiting?.isle ?? meta.isle;
const cols = () => area().map[0].length;
const rows = () => area().map.length;
/**
 * Every area is drawn in a box as tall as the tallest outdoor map, so the on-screen
 * arrows never jump when a door swaps in a shorter room (and a held thumb doesn't
 * land on the opposite arrow).
 */
const STAGE_ROWS = Math.max(...Object.values(AREAS).map((a) => a.map.length));
/** Roads that are always open, story or not: the ferry to your isle and back. */
const openRoad = (to: string) => to === 'isle' || areaId === 'isle' || areaId === 'farm';
const at = (x: number, y: number) => (x < 0 || y < 0 || x >= cols() || y >= rows() ? '#' : area().map[y][x]);
const isBuilding = (c: string) => Boolean(area().buildings?.some((b) => b.letter === c));
const doorAt = (x: number, y: number): Door | undefined => area().doors[at(x, y)];
const npcAt = (x: number, y: number) => area().npcs?.find((n) => n.x === x && n.y === y && hooks.npcPresent(n.id));

function walkable(x: number, y: number): boolean {
  const c = at(x, y);
  if (area().isle) return !isleSolid(isleData(), x, y);
  if (area().farm && risen.some((r) => r.x === x && r.y === y)) return false;
  if (areaId === 'home') return Boolean(room) && !roomSolid(isleData(), room!, x, y);
  if (isBuilding(c)) return false;
  if (area().interior) return !INDOOR_SOLID.has(c);
  if (areaId === 'graveyard' && EPITAPHS[c]) return false;
  // A door is always walked into, even one whose letter is solid elsewhere: the Salt Caves' 's'
  // on the Mere is the graveyard's sealed gate.
  return !OUTDOOR_SOLID.has(c) || Boolean(area().doors[c]);
}

/** Where the player stands right now (for tests). */
export function debugPos() {
  return { area: areaId, x: pos.x, y: pos.y };
}

/** Put the player somewhere in the world, for the next time it opens. */
export function setHollowSpot(to: string, x: number, y: number) {
  if (!AREAS[to]) return;
  areaId = to;
  outside = null;
  pos.x = x;
  pos.y = y;
}

/**
 * On a short phone screen (or with a tip showing above), shrink the map until the arrows below it
 * fit, so the down arrow is never pushed off the bottom. The map keeps its shape.
 */
function fitStage() {
  const stage = overlay.querySelector<HTMLElement>('.hollow-stage');
  const pad = overlay.querySelector<HTMLElement>('.hollow-dpad');
  if (screen !== 'hollow' || !stage || !pad) return;
  stage.style.maxWidth = '';
  const room = overlay.clientHeight - parseFloat(getComputedStyle(overlay).paddingBottom || '0');
  const padBottom = pad.getBoundingClientRect().bottom - overlay.getBoundingClientRect().top + overlay.scrollTop;
  const over = padBottom - room;
  if (over <= 0) return;
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  if (!w || !h) return;
  const fit = Math.max(180, h - over);
  stage.style.maxWidth = `${Math.floor((fit * w) / h)}px`;
  stage.style.marginInline = 'auto';
}
let fitWatch = false;
function watchFit() {
  if (fitWatch) return;
  fitWatch = true;
  window.addEventListener('resize', fitStage);
}

export function showHollow(h: HollowHooks) {
  watchFit();
  hooks = h;
  // The world past the graveyard is the story's; without it, start back in the graveyard.
  visiting = null;
  build = null;
  // A house that's no longer there (moved on another device): back out to the jetty.
  if (areaId === 'home' && (!room || !homeOf(meta.isle, room))) {
    areaId = 'isle';
    room = null;
    pos.x = ISLE_DOCK.x;
    pos.y = ISLE_DOCK.y;
  }
  if (areaId === 'farm' && !hooks.graveOpen?.()) areaId = 'graveyard';
  if (areaId !== 'graveyard' && areaId !== 'isle' && areaId !== 'home' && areaId !== 'farm' && !hooks.storyOpen()) {
    areaId = 'graveyard';
    outside = null;
    pos.x = SPAWN.x;
    pos.y = SPAWN.y;
  }
  // Coming back out of a door: step out in front of it.
  stepOut();
  open();
}

/** Draw the current area (again, after moving to a new one). */
function open() {
  stopHold();
  draw.x = pos.x;
  draw.y = pos.y;
  trail = { x: pos.x - 1 >= 0 && walkable(pos.x - 1, pos.y) ? pos.x - 1 : pos.x, y: pos.y + (walkable(pos.x - 1, pos.y) ? 0 : 1) };
  trailDraw.x = trail.x;
  trailDraw.y = trail.y;
  path = [];
  dialog = null;
  pending = null;
  const touch = matchMedia('(pointer: coarse)').matches;
  // Building shows the whole isle at once; walking follows the hero.
  viewCols = build ? cols() : Math.min(cols(), window.innerWidth < 600 ? 11 : 17);
  camX = cameraTarget();
  const story = hooks.storyOpen();
  const isle = Boolean(area().isle) || areaId === 'home';
  if (!build) trying = null;
  const title = visiting && areaId !== 'home' ? `${visiting.name}'s Isle` : areaId === 'isle' && meta.isle.name ? meta.isle.name : area().name;
  const farm = Boolean(area().farm);
  const right = visiting
    ? '<span></span>'
    : farm
      ? `<span class="souls-chip obols-chip">🪙 <b id="obols">${graveState().obols}</b></span>`
      : isle
      ? `<button class="btn ${build ? 'on' : ''}" id="isle-build">${build ? '✓ Done' : '🔨 Build'}</button>`
      : story
        ? '<button class="btn" id="hollow-quests">📜 Quests</button>'
        : `<span class="souls-chip">💀 <b>${meta.souls}</b></span>`;
  showOverlay('hollow', `
    <div class="hollow-wrap" style="--cols: ${build ? cols() : window.innerWidth < 600 ? 11 : 17}; --rows: ${STAGE_ROWS}">
      <div class="hollow-top">
        ${visiting ? '<button class="btn" id="hollow-back">← Back</button>' : '<button class="btn" id="hollow-menu">☰ Menu</button>'}
        <span class="hollow-title">${esc(title)}</span>
        ${right}
      </div>
      <div class="hollow-stage" style="aspect-ratio: ${build ? cols() : window.innerWidth < 600 ? 11 : 17} / ${STAGE_ROWS}">
        <canvas id="hollow-canvas" width="${viewCols * TILE * SCALE}" height="${rows() * TILE * SCALE}" aria-label="${esc(area().name)}, a place to explore"></canvas>
      </div>
      <div class="hollow-dialog" id="hollow-dialog" hidden></div>
      ${build ? '<div class="isle-panel" id="isle-panel"></div>' : ''}
      ${farm ? '<div class="farm-panel" id="farm-panel"></div>' : ''}
      ${touch && !build ? `<div class="hollow-dpad" aria-label="Move">
        <button type="button" data-d="0,-1" aria-label="Up">▲</button>
        <button type="button" data-d="-1,0" aria-label="Left">◀</button>
        <button type="button" data-d="1,0" aria-label="Right">▶</button>
        <button type="button" data-d="0,1" aria-label="Down">▼</button>
      </div>` : ''}
      ${build ? '' : `<p class="fine hollow-hint">${touch ? 'Use the arrows or tap a spot to walk.' : 'Arrows or WASD to walk, or click a spot.'} ${
        farm
          ? 'Tap a plot to clear, plant, water or harvest. Walk into a glowing grave to wake the risen; bump them with your spade.'
          : visiting
          ? areaId === 'home'
            ? 'Have a look round. The door takes you back out.'
            : 'Have a look round. Walk into a house to go inside. The jetty takes you back.'
          : areaId === 'home'
            ? 'Tap 🔨 Build to furnish it. The door takes you back out.'
            : isle
              ? 'Tap 🔨 Build to spend Souls on your land. Walk into a house to go inside.'
              : area().interior
              ? 'Walk into people to talk. Look closer at anything that glows.'
              : story
                ? 'Walk into doors and people. Roads at the edges lead on.'
                : 'Step through a door to enter. Read the old graves. The road west leads to your isle.'
      }</p>`}
    </div>`);
  fitStage();
  // Closing the first-visit tip above the map gives it the room back.
  overlay.querySelector('.screen-tip-x')?.addEventListener('click', () => requestAnimationFrame(fitStage));
  overlay.querySelector('#hollow-menu')?.addEventListener('click', () => hooks.menu());
  overlay.querySelector('#hollow-back')?.addEventListener('click', () => leaveVisit());
  overlay.querySelector('#isle-build')?.addEventListener('click', () => {
    build = build ? null : { item: null, pickup: false, cat: areaId === 'home' ? 'furniture' : 'nature' };
    cursor = null;
    open();
  });
  overlay.querySelector('#hollow-quests')?.addEventListener('click', () => hooks.quests());
  const canvas = overlay.querySelector<HTMLCanvasElement>('#hollow-canvas')!;
  // A tap walks to the spot; a swipe walks that way, like the arrows (building places on the touch).
  let press: { x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    press = null;
    if (pending) return;
    const tx = Math.floor(((e.clientX - r.left) / r.width) * viewCols + camX / TILE);
    const ty = Math.floor(((e.clientY - r.top) / r.height) * rows());
    if (dialog) return closeDialog();
    if (build) return buildTap(tx, ty);
    press = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!press || pending || dialog || build) return;
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    press = null;
    if (Math.hypot(dx, dy) > 24) {
      if (Math.abs(dx) > Math.abs(dy)) swipeWalk(Math.sign(dx), 0);
      else swipeWalk(0, Math.sign(dy));
      return;
    }
    const r = canvas.getBoundingClientRect();
    const tx = Math.floor(((e.clientX - r.left) / r.width) * viewCols + camX / TILE);
    const ty = Math.floor(((e.clientY - r.top) / r.height) * rows());
    if (area().farm && plotAt(tx, ty) >= 0) return farmTap(plotAt(tx, ty));
    walkTo(tx, ty);
  });
  canvas.addEventListener('pointercancel', () => (press = null));
  canvas.addEventListener('pointermove', (e) => {
    if (!build || e.pointerType === 'touch') return;
    const r = canvas.getBoundingClientRect();
    cursor = {
      x: Math.floor(((e.clientX - r.left) / r.width) * viewCols + camX / TILE),
      y: Math.floor(((e.clientY - r.top) / r.height) * rows()),
    };
  });
  canvas.addEventListener('pointerleave', () => {
    if (build && !matchMedia('(pointer: coarse)').matches) cursor = null;
  });
  if (build) renderPanel();
  if (farm) {
    risen = [];
    shiftHp = SHIFT_HP;
    farmPanel();
    // The first time: Mortimer shows you round.
    const gs = graveState();
    if (!gs.met) {
      gs.met = true;
      saveMeta();
      dialog = 'mortimer';
      showDialog("<b>Mortimer</b>This old plot's yours to keep. Clear the ground, plant what you like and sell it at my shed for Obols. Mind the graves: when one glows, the dead are climbing out, and someone has to put them back. I've left you a list of jobs to start you off.");
    }
  }
  overlay.querySelector('#hollow-dialog')?.addEventListener('click', (e) => {
    // The finger that walked into a sign or door shouldn't also dismiss what it opened, nor a
    // second tap landing in the same instant (some phones send the click a moment late).
    if (staleTap(e, dialogShownAt) || performance.now() - dialogShownAt < 250) return;
    const choice = (e.target as HTMLElement).closest<HTMLElement>('[data-choice]')?.dataset.choice;
    if (pending) {
      if (choice === 'go') confirmGo();
      else if (choice === 'back') backOut();
      return;
    }
    closeDialog();
  });
  // On-screen arrows: tap to step, hold to keep walking. Only one arrow is ever held, and
  // the hold ends with the finger, or when this area's screen goes away (a door or road
  // redraws it, and the button under the finger never hears it lift).
  overlay.querySelectorAll<HTMLButtonElement>('.hollow-dpad button').forEach((b) => {
    const [dx, dy] = b.dataset.d!.split(',').map(Number);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      stopHold();
      if (pending) return backOut();
      if (dialog) return closeDialog();
      path = [];
      step(dx, dy);
      hold = window.setInterval(() => {
        if (screen !== 'hollow' || dialog || pending || !b.isConnected) return stopHold();
        step(dx, dy);
      }, 180);
    });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stopHold);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  if (areaId === 'graveyard' && Date.now() - ghostsLoaded > 60_000) {
    ghostsLoaded = Date.now();
    void hooks
      .ghosts()
      .then((names) => {
        ghosts = names.slice(0, 4).map((name, i) => {
          const spot = randomFloor(i * 7 + 3);
          return { name, x: spot.x, y: spot.y, px: spot.x, py: spot.y, next: performance.now() + 800 * i };
        });
      })
      .catch(() => undefined);
  }
  if (isle && !visiting && !build && !meta.isle.placed.length && !meta.isle.land) {
    dialog = 'intro';
    showDialog(
      '<b>Your Isle</b>The ferryman rows you over to a scrap of land in the black water. It\'s yours. Spend the Souls from every run on it: trees, lights, houses you can walk into and furnish. Tap 🔨 Build to start. A few buildings even help you in Endless and the story.',
    );
  }
  cancelAnimationFrame(raf);
  const ctx = canvas.getContext('2d')!;
  let last = performance.now();
  const shown = areaId;
  const loop = (now: number) => {
    if (screen !== 'hollow' || !canvas.isConnected || areaId !== shown) return;
    update(now, Math.min(0.1, (now - last) / 1000));
    last = now;
    render(ctx, now / 1000);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}

function cameraTarget(): number {
  const max = (cols() - viewCols) * TILE;
  return Math.max(0, Math.min(max, (draw.x + 0.5 - viewCols / 2) * TILE));
}

function randomFloor(seed: number) {
  let r = seed * 9301 + 49297;
  for (let i = 0; i < 200; i++) {
    r = (r * 9301 + 49297) % 233280;
    const x = 1 + (r % (cols() - 2));
    const y = 4 + (Math.floor(r / 7) % (rows() - 5));
    if (walkable(x, y) && !doorAt(x, y) && !EXIT_KEYS.includes(at(x, y))) return { x, y };
  }
  return { x: SPAWN.x, y: SPAWN.y };
}

const EXIT_KEYS = ['<', '>', '^', '_'];

/** Go to another area (a road at the edge, or through a door). */
function travel(to: string, x: number, y: number) {
  areaId = to;
  pos.x = x;
  pos.y = y;
  open();
}

// ---------- going in and out: an iris closes on the hero at a door, and opens on the other side ----------

let fading = false;

/** Where the hero stands on screen, in page pixels. */
function heroOnScreen(): { x: number; y: number } {
  const c = document.getElementById('hollow-canvas') as HTMLCanvasElement | null;
  if (!c) return { x: innerWidth / 2, y: innerHeight / 2 };
  const r = c.getBoundingClientRect();
  const k = r.width / c.width;
  return { x: r.left + ((draw.x * TILE + 8) * SCALE - Math.round(camX * SCALE)) * k, y: r.top + (draw.y * TILE + 8) * SCALE * k };
}

/**
 * Change place behind a transition: `iris` (a door) closes a circle on the hero, swaps, and opens
 * it again where they come out; otherwise (a road) the screen dips to black and back.
 */
function passThrough(swap: () => void, iris: boolean) {
  if (fading) return;
  fading = true;
  path = [];
  const calm = calmMotion();
  const veil = document.createElement('div');
  veil.className = `hollow-veil ${iris && !calm ? 'iris' : 'dip'}`;
  const place = () => {
    const at = heroOnScreen();
    veil.style.setProperty('--hx', `${at.x}px`);
    veil.style.setProperty('--hy', `${at.y}px`);
  };
  place();
  document.body.appendChild(veil);
  const closeMs = calm ? 120 : iris ? 700 : 220;
  const openMs = calm ? 140 : iris ? 800 : 260;
  // A beat in the dark between closing and opening, so the iris reads as a wipe.
  const holdMs = iris && !calm ? 180 : 0;
  // Let the walk onto the door finish before closing in.
  window.setTimeout(() => {
    place();
    void veil.offsetWidth;
    veil.classList.add('shut');
    window.setTimeout(() => {
      swap();
      // The new place draws a frame first, then the hero is found in it and it opens up.
      window.setTimeout(() =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            place();
            veil.classList.remove('shut');
            veil.classList.add('opening');
            window.setTimeout(() => {
              veil.remove();
              fading = false;
            }, openMs);
          }),
        ), holdMs);
    }, closeMs);
  }, iris ? 90 : 0);
}

// ---------- your isle ----------

const icons = new Map<string, string>();
const icon = (id: string) => {
  if (!icons.has(id)) icons.set(id, isleIcon(id));
  return icons.get(id)!;
};

/** Where a thing's corner goes when you tap a tile: the tile is its bottom middle. */
function anchor(id: string, tx: number, ty: number) {
  const it = ISLE_ITEM[id];
  return { x: tx - Math.floor(((it.w ?? 1) - 1) / 2), y: ty - ((it.h ?? 1) - 1) };
}

/** The shop under the map while building: tabs, things to buy, and what tapping will do. */
function renderPanel() {
  const el = document.getElementById('isle-panel');
  if (!el || !build) return;
  const b = build;
  const tabs = (areaId === 'home' ? [...HOME_CATS, { id: 'room' as const, name: '🎨 Room' }] : [...ISLE_CATS, { id: 'looks' as const, name: '🎨 Looks' }, { id: 'land' as const, name: '🗺️ Land' }])
    .map((c) => `<button type="button" class="isle-tab ${b.cat === c.id ? 'on' : ''}" data-cat="${c.id}">${c.name}</button>`)
    .join('');
  let items = '';
  if (b.cat === 'looks' || b.cat === 'room') {
    items = looksPanelHtml(b.cat);
  } else if (b.cat === 'land') {
    const next = LAND[meta.isle.land];
    items = next
      ? `<div class="isle-land"><b>${esc(next.name)}</b><span>${esc(next.desc)}</span>
          <button type="button" class="btn primary" id="isle-land" ${meta.souls < next.cost ? 'disabled' : ''}>Clear it · 💀 ${next.cost.toLocaleString()}</button></div>`
      : '<div class="isle-land"><b>The whole isle is yours</b><span>Every bramble is gone, right down to the water.</span></div>';
  } else {
    items = ISLE_ITEMS.filter((it) => it.cat === b.cat)
      .map((it) => {
        const stored = meta.isle.stored[it.id] ?? 0;
        const have = meta.isle.placed.filter((p) => p[0] === it.id).length + stored;
        const maxed = Boolean(it.max && have >= it.max && !stored);
        const price = stored ? `${stored} stored` : maxed ? 'Built' : `💀 ${it.cost.toLocaleString()}`;
        const poor = !stored && !maxed && meta.souls < it.cost;
        return `<button type="button" class="isle-item ${b.item === it.id ? 'on' : ''} ${poor || maxed ? 'dim' : ''}" data-item="${it.id}">
            <img src="${icon(it.id)}" alt="" width="32" height="32" /><span>${esc(it.name)}</span><small>${price}</small>
          </button>`;
      })
      .join('');
  }
  const sel = b.item ? ISLE_ITEM[b.item] : null;
  const tried = trying ? lookOf(trying.kind, trying.id) : null;
  const hint = tried
    ? `Trying on <b>${esc(tried.name)}</b>. <button type="button" class="btn primary isle-buy" id="look-buy" ${meta.souls < tried.cost ? 'disabled' : ''}>Buy · 💀 ${tried.cost.toLocaleString()}</button> <button type="button" class="tester-link" id="look-back">Put it back</button>`
    : b.cat === 'looks'
      ? 'Tap a ground to try it on the whole isle. Bought once, switch back and forth for free.'
      : b.cat === 'room'
        ? "Tap a look to try it. Bought once, use it in any house. The roof paint shows outside."
        : b.pickup
    ? 'Tap anything to pick it up. It waits in storage and goes back down free.'
    : sel
      ? `Tap the map to set down a <b>${esc(sel.name)}</b>${meta.isle.stored[sel.id] ? ' (from storage)' : ` for ${sel.cost.toLocaleString()} Souls`}.${sel.perk ? ` <b class="isle-perk">${esc(sel.perk)}</b>` : ''}`
      : b.cat === 'land'
        ? 'Clear more land to build further out.'
        : b.cat === 'wall'
          ? 'Wall things hang on the back wall: choose one, then tap the wall.'
          : 'Choose something, then tap the map to set it down.';
  el.innerHTML = `<div class="isle-panel-top">
      <span class="souls-chip">💀 <b>${meta.souls.toLocaleString()}</b></span>
      <button type="button" class="btn ${b.pickup ? 'on' : ''}" id="isle-pickup">🧹 Pick up</button>
    </div>
    <div class="isle-tabs">${tabs}</div>
    ${b.cat === 'looks' || b.cat === 'room' ? items : `<div class="isle-items">${items}</div>`}
    <p class="fine isle-hint">${hint}</p>`;
  el.querySelectorAll<HTMLElement>('[data-cat]').forEach((t) =>
    t.addEventListener('click', () => {
      b.cat = t.dataset.cat as IsleCat | 'land' | 'looks' | 'room';
      b.item = null;
      b.pickup = false;
      trying = null;
      renderPanel();
    }),
  );
  wireLooks(el);
  el.querySelectorAll<HTMLElement>('[data-item]').forEach((t) =>
    t.addEventListener('click', () => {
      b.item = b.item === t.dataset.item ? null : t.dataset.item!;
      b.pickup = false;
      renderPanel();
    }),
  );
  el.querySelector('#isle-pickup')?.addEventListener('click', () => {
    b.pickup = !b.pickup;
    if (b.pickup) b.item = null;
    trying = null;
    renderPanel();
  });
  el.querySelector('#isle-land')?.addEventListener('click', () => {
    if (buyLand()) {
      hooks.built?.('land');
      toast(`🗺️ ${LAND[meta.isle.land - 1].name}: done. More room to build.`);
    } else hooks.built?.('fail');
    renderPanel();
  });
}

// ---------- looks: the ground, and each house's walls, floor and roof ----------

const lookIcons = new Map<string, string>();

/** A small swatch of a look: a patch of ground by the water, a stretch of wall, a floor, a roof. */
function lookIcon(l: IsleLook, wood: string): string {
  const key = `${l.kind}:${l.id}:${wood}`;
  const hit = lookIcons.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.scale(2, 2);
  const px: Px = (x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  if (l.kind === 'ground') {
    const g = lookOf('ground', l.id);
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 2; x++) {
        px(x * TILE, y * TILE, TILE, TILE, g.grass[(x + y) % 2]);
        px(x * TILE + 4, y * TILE + 10, 1, 2, g.tuft);
        drawGroundExtra(ctx, px, g, x + 3, y + 5, x * TILE, y * TILE, 1);
      }
    px(0, 24, 32, 8, g.water);
    px(0, 24, 32, 2, g.foam);
    px(5, 28, 6, 1, g.wave);
    px(20, 30, 6, 1, g.wave);
  } else if (l.kind === 'wall') {
    const w = lookOf('wall', l.id);
    drawWallTile(px, w, 0, 0, 4, 1);
    drawWallTile(px, w, 1, TILE, 4, 1);
    px(0, 20, 32, 12, wood);
  } else if (l.kind === 'floor') {
    const f = lookOf('floor', l.id);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) drawFloorTile(px, f, wood, x, y, x * TILE, y * TILE);
  } else {
    drawIsleItem(ctx, px, 'cottage', -8, 0, 1, lookOf('roof', l.id).colour);
  }
  const url = c.toDataURL();
  lookIcons.set(key, url);
  return url;
}

/** The house you're in, its dressing, and the wood its floor is laid in. */
function roomLooks(): { house: string; look: HomeLook; wood: string } {
  const house = room ? homeOf(isleData(), room) : undefined;
  return { house: house?.[0] ?? 'cottage', look: (room && isleData().homes[room]) || {}, wood: HOME_FLOORS[house?.[0] ?? ''] ?? '#4a3020' };
}

/** The Looks tab outside (a name and the ground), or the Room tab inside (walls, floor, roof). */
function looksPanelHtml(cat: 'looks' | 'room'): string {
  const isle = meta.isle;
  const { look, wood } = roomLooks();
  const grid = (list: IsleLook[], current: string) =>
    `<div class="isle-items">${list
      .map((l) => {
        const own = !l.id || l.cost === 0 || isle.looks.includes(lookKey(l.kind, l.id));
        const on = trying ? trying.kind === l.kind && trying.id === l.id : current === l.id;
        const price = current === l.id ? 'In use' : own ? 'Owned' : `💀 ${l.cost.toLocaleString()}`;
        return `<button type="button" class="isle-item ${on ? 'on' : ''} ${!own && meta.souls < l.cost ? 'dim' : ''}" data-look="${l.kind}:${l.id}">
            <img src="${lookIcon(l, wood)}" alt="" width="32" height="32" /><span>${esc(l.name)}</span><small>${price}</small>
          </button>`;
      })
      .join('')}</div>`;
  if (cat === 'looks') {
    return `<div class="isle-looks">
      <form class="isle-name" id="isle-name">
        <label for="isle-name-in">🪧 Name your isle <small>Visitors see it on the sign</small></label>
        <span><input id="isle-name-in" maxlength="${ISLE_NAME_MAX}" value="${esc(isle.name)}" placeholder="Your Isle" autocomplete="off" spellcheck="false" enterkeyhint="done" />
        <button type="submit" class="btn">Save</button></span>
      </form>
      <h4 class="isle-sub">Ground</h4>${grid(GROUNDS, isle.ground)}
    </div>`;
  }
  return `<div class="isle-looks">
    <h4 class="isle-sub">Wallpaper</h4>${grid(WALLS, look.wall ?? '')}
    <h4 class="isle-sub">Floor</h4>${grid(FLOORS, look.floor ?? '')}
    <h4 class="isle-sub">Roof paint <small>outside</small></h4>${grid(ROOFS, look.roof ?? '')}
  </div>`;
}

function wireLooks(el: HTMLElement) {
  const where = areaId === 'home' ? room ?? undefined : undefined;
  el.querySelectorAll<HTMLElement>('[data-look]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const raw = btn.dataset.look!;
      const kind = raw.slice(0, raw.indexOf(':')) as LookKind;
      const id = raw.slice(raw.indexOf(':') + 1);
      const l = lookOf(kind, id);
      const own = !id || l.cost === 0 || meta.isle.looks.includes(lookKey(kind, id));
      if (own) {
        trying = null;
        useIsleLook(kind, id, where);
        hooks.built?.('place');
      } else trying = trying && trying.kind === kind && trying.id === id ? null : { kind, id };
      renderPanel();
    }),
  );
  el.querySelector('#look-buy')?.addEventListener('click', () => {
    if (!trying) return;
    const l = lookOf(trying.kind, trying.id);
    const got = useIsleLook(trying.kind, trying.id, where);
    if (got === 'souls') {
      hooks.built?.('fail');
      toast(`Not enough Souls: ${l.name} costs ${l.cost.toLocaleString()}.`);
      return;
    }
    trying = null;
    hooks.built?.('place');
    toast(`🎨 ${l.name}: yours, to use ${l.kind === 'ground' ? 'whenever you like' : 'in any house'}.`);
    renderPanel();
  });
  el.querySelector('#look-back')?.addEventListener('click', () => {
    trying = null;
    renderPanel();
  });
  el.querySelector<HTMLFormElement>('#isle-name')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = el.querySelector<HTMLInputElement>('#isle-name-in')!;
    if (rude(input.value)) {
      hooks.built?.('fail');
      toast('Pick another name: that one is not allowed.');
      return;
    }
    const kept = nameIsle(input.value);
    input.value = kept;
    input.blur();
    hooks.built?.('place');
    toast(kept ? `🪧 Welcome to ${kept}.` : 'The sign is down.');
    const t = overlay.querySelector('.hollow-title');
    if (t) t.textContent = kept || area().name;
  });
}

/** The isle's ground as drawn now: the one being tried on, else its own. */
function shownIsle(isle: IsleState): IsleState {
  if (visiting || !trying || trying.kind !== 'ground') return isle;
  return { ...isle, ground: trying.id };
}

/** Each house's looks as drawn now, with the one being tried on in the house you're in. */
function shownHomes(isle: IsleState): Record<string, HomeLook> {
  if (visiting || !trying || trying.kind === 'ground' || !room) return isle.homes;
  return { ...isle.homes, [room]: { ...(isle.homes[room] ?? {}), [trying.kind]: trying.id } };
}

/** A tap on the map while building: set the chosen thing down, or pick something up. */
function buildTap(tx: number, ty: number) {
  if (!build) return;
  cursor = { x: tx, y: ty };
  if (build.pickup) {
    const id = pickUpIsleItem(tx, ty, room ?? undefined);
    if (id) {
      if (!room && ISLE_ITEM[id].home) toast(`${ISLE_ITEM[id].name} picked up, with everything inside it. It all waits in storage.`);
      hooks.built?.('pickup');
      renderPanel();
    }
    return;
  }
  if (!build.item) {
    if (itemAt(meta.isle, tx, ty, room ?? undefined) >= 0) toast('Use 🧹 Pick up to move things.');
    return;
  }
  const it = ISLE_ITEM[build.item];
  const { x, y } = anchor(build.item, tx, ty);
  const onYou = pos.x >= x && pos.y >= y && pos.x < x + (it.w ?? 1) && pos.y < y + (it.h ?? 1);
  if (onYou && !it.walk) {
    hooks.built?.('fail');
    return toast('Step out of the way first.');
  }
  const result = placeIsleItem(build.item, x, y, room ?? undefined);
  if (result === 'ok') {
    hooks.built?.('place');
    if (it.max) build.item = null;
    renderPanel();
    return;
  }
  hooks.built?.('fail');
  if (result === 'souls') toast(`Not enough Souls: a ${it.name} costs ${it.cost.toLocaleString()}.`);
  else if (result === 'max') toast(`One ${it.name} is all an isle can hold.`);
  else if (room) toast(it.wall ? 'That hangs on the back wall.' : "It doesn't fit there.");
  else toast(meta.isle.land < LAND.length ? "It doesn't fit there. Clear more land in the Land tab." : "It doesn't fit there.");
}

/** Step inside one of the isle's houses. */
function enterHome(key: string) {
  const house = homeOf(isleData(), key);
  if (!house) return;
  const it = ISLE_ITEM[house[0]];
  room = key;
  build = null;
  AREAS.home.name = visiting ? `${visiting.name}'s ${it.name.replace(/^.*'s /, '')}` : `Your ${it.name}`;
  AREAS.home.floor = HOME_FLOORS[house[0]] ?? '#4a3020';
  const from = { area: 'isle', x: pos.x, y: pos.y };
  passThrough(() => {
    outside = from;
    travel('home', ROOM_ENTRY.x, ROOM_ENTRY.y);
  }, true);
}

/** Look round someone else's isle. `back` runs when they leave. */
export function showIsleVisit(h: HollowHooks, name: string, isle: IsleState, back: () => void) {
  watchFit();
  hooks = h;
  build = null;
  visiting = { name, isle, back, home: { area: areaId, x: pos.x, y: pos.y, outside, room } };
  room = null;
  areaId = 'isle';
  outside = null;
  pos.x = ISLE_DOCK.x;
  pos.y = ISLE_DOCK.y;
  open();
}

function leaveVisit() {
  const v = visiting;
  if (!v) return;
  visiting = null;
  areaId = v.home.area;
  pos.x = v.home.x;
  pos.y = v.home.y;
  outside = v.home.outside;
  room = v.home.room;
  v.back();
}

/** The isle: its ground, what's built, the ferry, and while building a preview of what a tap will do. */
function isleBase(ctx: CanvasRenderingContext2D, px: Px, isle: IsleState, t: number) {
  const L = lookOf('ground', isle.ground);
  ctx.drawImage(isleGround(L, ISLE_MAP, isle.land), 0, 0);
  for (let y = 0; y < rows(); y++) {
    for (let x = 0; x < cols(); x++) {
      const g = ISLE_MAP[y][x];
      if (g === '~') {
        const w = Math.sin(t * 1.3 + x * 0.9 + y * 1.6);
        ctx.globalAlpha = 0.4 + 0.3 * w;
        px(x * TILE + 4 + Math.round(w * 2), y * TILE + 5, 5, 1, lighten(L.wave, 22));
        px(x * TILE + 9 - Math.round(w * 2), y * TILE + 11, 4, 1, lighten(L.wave, 12));
        ctx.globalAlpha = 1;
        if (Math.sin(t * 2.1 + hash(x, y) * 40) > 0.95) shine(x * TILE + 3 + Math.floor(hash(x, y, 1) * 9), y * TILE + 8, 2, 1, L.foam, 0.8);
      } else if (L.extra && g >= '0' && g <= '2' && Number(g) <= isle.land) drawGroundExtra(ctx, px, L, x, y, x * TILE, y * TILE, t);
    }
  }
  // the ferry's lantern
  lamp(14, 7 * TILE - 9, 44, '#ffc46a', 0.8);
}

/** `things` takes what stands on the isle, to be drawn in order with whoever walks among it. */
function renderIsle(ctx: CanvasRenderingContext2D, px: Px, t: number, things?: Thing[]) {
  const isle = isleData();
  if (newLook()) isleBase(ctx, px, shownIsle(isle), t);
  else drawIsleGround(ctx, px, shownIsle(isle), t);
  // the ferry, tied up at the end of the jetty
  const fy = 7 * TILE + 1 + Math.round(Math.sin(t * 1.5));
  px(2, fy, 26, 5, '#3a2818');
  px(4, fy + 5, 22, 3, '#2a1c12');
  px(13, fy - 8, 2, 8, '#2a2018');
  ctx.globalAlpha = 0.6 + 0.3 * Math.sin(t * 4);
  px(12, fy - 11, 4, 3, '#f2c14e');
  ctx.globalAlpha = 1;
  if (build) {
    // a faint grid over land you can build on
    ctx.globalAlpha = 0.12;
    for (let y = 0; y < rows(); y++) {
      for (let x = 0; x < cols(); x++) {
        const g = ISLE_MAP[y][x];
        if (g >= '0' && g <= '2' && Number(g) <= isle.land) {
          px(x * TILE, y * TILE, TILE, 1, '#e8dcc4');
          px(x * TILE, y * TILE, 1, TILE, '#e8dcc4');
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  drawIsleItems(ctx, px, isle.placed, t, shownHomes(isle), newLook() ? (id, X, Y, roof) => {
    const snowy = shownIsle(isle).ground === 'snow';
    const def = ISLE_ITEM[id];
    if (build || !things || def.walk) return isleThing(ctx, id, X, Y, roof, snowy);
    const foot = Y + (def.h ?? 1) * TILE - 1;
    const img = isleHome(id, roof, snowy);
    if (img) standing.push({ img, x: X - OX, y: Y - OY, foot });
    things.push({ y: foot, draw: () => void (isleThing(ctx, id, X, Y, roof, snowy) || drawIsleItem(ctx, px, id, X, Y, t, roof)) });
    return true;
  } : undefined);
  buildPreview(ctx, px, t);
  const signs = () => {
    sign(ctx, visiting ? 'BACK' : 'GRAVEYARD', 3 * TILE, 6 * TILE - 2, '#c9c3b2');
    // the isle's name, on a post where the jetty meets the land
    if (isle.name) {
      px(5 * TILE + 7, 5 * TILE + 4, 2, 12, '#3a2818');
      px(5 * TILE + 6, 6 * TILE - 1, 4, 1, '#2a1c12');
      sign(ctx, isle.name, 5 * TILE + 8, 5 * TILE + 4, '#f2c14e');
    }
  };
  // (over everything built, so they can always be read)
  if (things && !build && newLook()) things.push({ y: rows() * TILE * 2, draw: signs });
  else signs();
}

/** Inside a house: the room, its furniture, and the build preview. */
function renderHome(ctx: CanvasRenderingContext2D, px: Px, t: number) {
  renderInside(ctx, px, t);
  const isle = isleData();
  if (build) {
    ctx.globalAlpha = 0.12;
    for (let y = 0; y < ROOM_H - 1; y++) {
      for (let x = 1; x < ROOM_W - 1; x++) {
        if (x === ROOM_ENTRY.x && y === ROOM_ENTRY.y) continue;
        px(x * TILE, y * TILE, TILE, 1, '#e8dcc4');
        px(x * TILE, y * TILE, 1, TILE, '#e8dcc4');
      }
    }
    ctx.globalAlpha = 1;
  }
  if (room) drawIsleItems(ctx, px, isle.rooms[room] ?? [], t);
  buildPreview(ctx, px, t);
}

/** While building: what a tap will set down (green fits, red doesn't), or pick up. */
function buildPreview(ctx: CanvasRenderingContext2D, px: Px, t: number) {
  const isle = isleData();
  const where = room ?? undefined;
  if (build && cursor) {
    if (build.pickup) {
      const i = itemAt(isle, cursor.x, cursor.y, where);
      if (i >= 0) {
        const [id, x, y] = (where ? isle.rooms[where] : isle.placed)[i];
        const it = ISLE_ITEM[id];
        ctx.globalAlpha = 0.3 + 0.15 * Math.sin(t * 6);
        px(x * TILE, y * TILE, (it.w ?? 1) * TILE, (it.h ?? 1) * TILE, '#d23a46');
        ctx.globalAlpha = 1;
      }
    } else if (build.item) {
      const it = ISLE_ITEM[build.item];
      const { x, y } = anchor(build.item, cursor.x, cursor.y);
      const ok = fits(isle, build.item, x, y, where);
      ctx.globalAlpha = 0.25;
      px(x * TILE, y * TILE, (it.w ?? 1) * TILE, (it.h ?? 1) * TILE, ok ? '#5fd36a' : '#d23a46');
      ctx.globalAlpha = ok ? 0.75 : 0.35;
      drawIsleItem(ctx, px, build.item, x * TILE, y * TILE, t);
      ctx.globalAlpha = 1;
    }
  }
}

// ---------- Grave Shift: the old plot ----------

/** Words that float up off a tile. */
function float(x: number, y: number, text: string, color = '#f2c14e') {
  floats.push({ x, y, text, color, t: performance.now() });
}

/** One tap on a plot: clear it, plant the seed in hand, water it, or harvest it. */
function farmTap(i: number) {
  const s = graveState();
  const now = Date.now();
  const r = tapPlot(s, i, seedInHand, now);
  const { x, y } = PLOT_TILES[i];
  if (r.did === 'locked') {
    hooks.graveFx?.('fail');
    return toast('Overgrown. Mortimer can help you clear it, at the shed.');
  }
  if (r.did === 'noseed') {
    hooks.graveFx?.('fail');
    return toast(s.inv[`seed:${seedInHand}`] ? 'Choose a seed below.' : `No ${CROP_BY_ID[seedInHand]?.name ?? 'seed'} seeds left. Mortimer sells more at the shed.`);
  }
  if (r.did === 'growing') {
    const left = Math.max(1, Math.ceil((s.plots[i].ready - now) / 60_000));
    float(x, y, left >= 60 ? `${Math.floor(left / 60)}h ${left % 60}m` : `${left}m`, '#9fe8ff');
    return;
  }
  if (r.did === 'harvest') float(x, y, `+${r.n} ${CROP_BY_ID[r.crop].emoji}`);
  if (r.did === 'water') float(x, y, '💧', '#5fe3ff');
  hooks.graveFx?.(r.did);
  farmJob(r.did);
  saveMeta();
  farmPanel();
}

/** One of Mortimer's first jobs done: pay for it, and his cap once they're all done. */
export function farmJob(id: JobId) {
  const done = noteJob(graveState(), id);
  if (!done) return;
  toast(`✅ Job done: +${done.pay} Obols`);
  if (done.finished) {
    receiveGift(JOBS_REWARD);
    toast("🎩 Mortimer's jobs, all done. His cap is yours: wear it from the Wardrobe.");
  }
  saveMeta();
  farmPanel();
}

/** Walking into things on the plot. Returns true if the step was used up. */
function farmStep(x: number, y: number, tile: string): boolean {
  const s = graveState();
  const now = Date.now();
  const foe = risen.find((r) => r.x === x && r.y === y);
  if (foe) {
    foe.hp -= SPADE_DMG[s.spade];
    hooks.graveFx?.('hit');
    float(x, y, `-${SPADE_DMG[s.spade]}`, '#ff4d5a');
    if (foe.hp <= 0) {
      risen = risen.filter((r) => r !== foe);
      s.inv.ecto = (s.inv.ecto ?? 0) + 1;
      const coins = 3 + Math.floor(Math.random() * 4);
      s.obols += coins;
      s.at = now;
      hooks.graveFx?.('kill');
      float(x, y, `+${coins} 🪙 +1 👻`);
      if (!risen.length) {
        const reward = settleGrave(s, foe.grave, now, Math.random());
        hooks.graveFx?.('settle');
        const g = GRAVE_TILES[foe.grave];
        float(g.x, g.y, `At rest · +${reward} 🪙`, '#b5e07a');
        shiftHp = SHIFT_HP;
        farmJob('settle');
        if (s.settled >= KEEPER_GRAVES && !meta.gifts.includes(KEEPER_GIFT)) {
          receiveGift(KEEPER_GIFT);
          toast('📜 Twenty-five graves put to rest. New title: Keeper of the Old Plot.');
        }
      }
      saveMeta();
      farmPanel();
    }
    return true;
  }
  if (tile === '+') {
    const g = graveAt(x, y);
    if (g < 0) return true;
    if (isRestless(s, g, now) && !risen.length) wakeGrave(g, now);
    else if (risen.length) toast('Deal with the risen first.');
    else {
      const left = Math.max(1, Math.round((s.graves[g] - now) / 3_600_000));
      dialog = 'grave';
      showDialog(`<b>A quiet grave</b>Fresh flowers, settled earth. It should stay quiet for about ${left} hour${left === 1 ? '' : 's'}${isNight(now) ? ', though the night makes them restless sooner' : ''}.`);
    }
    return true;
  }
  if (tile === 's' || tile === 'S') {
    hooks.graveShop?.();
    return true;
  }
  return false;
}

/** A restless grave opens and the risen climb out around it. */
function wakeGrave(g: number, now: number) {
  const { x, y } = GRAVE_TILES[g];
  const n = risenCount(now, Math.random());
  const spots: { x: number; y: number }[] = [];
  for (let r = 1; r <= 3 && spots.length < n; r++) {
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const sx = x + dx * r;
      const sy = y + dy * r;
      if (spots.length < n && walkable(sx, sy) && !(sx === pos.x && sy === pos.y) && !spots.some((p) => p.x === sx && p.y === sy)) spots.push({ x: sx, y: sy });
    }
  }
  risen = spots.map((p, i) => ({ kind: i % 3 === 2 ? 'wraith' : 'ghoul', x: p.x, y: p.y, hp: i % 3 === 2 ? 3 : 2, grave: g }));
  risenMoved = performance.now() + 600;
  shiftHp = SHIFT_HP;
  hooks.graveFx?.('hurt');
  float(x, y, 'The earth heaves!', '#b5e07a');
  farmPanel();
}

/** The risen shamble toward you and strike when they're next to you. */
function farmUpdate(now: number) {
  if (!risen.length || dialog || pending) return;
  if (now - risenMoved > 650) {
    risenMoved = now;
    for (const r of risen) {
      const dx = Math.sign(pos.x - r.x);
      const dy = Math.sign(pos.y - r.y);
      if (Math.abs(pos.x - r.x) + Math.abs(pos.y - r.y) <= 1) continue;
      const tries = Math.abs(pos.x - r.x) >= Math.abs(pos.y - r.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
      for (const [mx, my] of tries) {
        if (!mx && !my) continue;
        const nx = r.x + mx;
        const ny = r.y + my;
        // Wraiths drift over graves and fences; ghouls go round.
        const open = r.kind === 'wraith' ? at(nx, ny) !== '#' : walkable(nx, ny);
        if (open && !(nx === pos.x && ny === pos.y) && !risen.some((o) => o !== r && o.x === nx && o.y === ny)) {
          r.x = nx;
          r.y = ny;
          break;
        }
      }
    }
  }
  if (now - risenStruck > 900 && risen.some((r) => Math.abs(pos.x - r.x) + Math.abs(pos.y - r.y) === 1)) {
    risenStruck = now;
    shiftHp--;
    hooks.graveFx?.('hurt');
    float(pos.x, pos.y, '-1', '#ff4d5a');
    if (shiftHp <= 0) {
      // Knocked flat: you come to by the shed, and the risen sink back into the earth.
      risen = [];
      shiftHp = SHIFT_HP;
      pos.x = 5;
      pos.y = 4;
      draw.x = pos.x;
      draw.y = pos.y;
      hooks.graveFx?.('faint');
      dialog = 'faint';
      showDialog("<b>Knocked flat</b>You come to by the shed with a sore head. The risen have sunk back into the earth, but the grave is still restless. Try again with a sharper spade?");
    }
    farmPanel();
  }
}

/** The panel under the plot: Obols, health in a fight, seeds in hand, and the shed. */
function farmPanel() {
  const el = document.getElementById('farm-panel');
  if (!el) return;
  const s = graveState();
  const ob = document.getElementById('obols');
  if (ob) ob.textContent = String(s.obols);
  const seeds = Object.entries(s.inv).filter(([k, n]) => k.startsWith('seed:') && n > 0);
  if (!s.inv[`seed:${seedInHand}`] && seeds.length) seedInHand = seeds[0][0].slice(5);
  const harvest = Object.entries(s.inv).filter(([k, n]) => !k.startsWith('seed:') && n > 0);
  const job = nextJob(s);
  el.innerHTML = `${job ? `<div class="farm-job"><b>Mortimer's jobs ${s.jobsDone.length}/${JOBS.length}</b> ${esc(job.text)} <span>+${job.pay} 🪙</span></div>` : ''}${risen.length ? `<div class="farm-fight">⚔️ ${risen.length} risen · ❤️ ${'■'.repeat(Math.max(0, shiftHp))}${'□'.repeat(Math.max(0, SHIFT_HP - shiftHp))}</div>` : ''}
    <div class="farm-seeds">${seeds.length ? seeds.map(([k, n]) => {
      const id = k.slice(5);
      return `<button type="button" class="farm-seed ${id === seedInHand ? 'on' : ''}" data-seed="${id}">${CROP_BY_ID[id]?.emoji ?? '🌱'}<small>${n}</small></button>`;
    }).join('') : '<span class="fine">No seeds. Buy some at the shed.</span>'}</div>
    <div class="farm-bag">${harvest.map(([k, n]) => `<span>${k === 'ecto' ? '👻' : CROP_BY_ID[k]?.emoji ?? ''} ${n}</span>`).join('') || '<span class="fine">Your satchel is empty.</span>'}</div>
    <div class="farm-actions">
      <button type="button" class="btn" id="farm-shop">🛒 Mortimer's shed</button>
      <button type="button" class="btn" id="farm-reqs">📋 Requests</button>
    </div>`;
  el.querySelectorAll<HTMLElement>('[data-seed]').forEach((b) =>
    b.addEventListener('click', () => {
      seedInHand = b.dataset.seed!;
      farmPanel();
    }),
  );
  el.querySelector('#farm-shop')?.addEventListener('click', () => hooks.graveShop?.());
  el.querySelector('#farm-reqs')?.addEventListener('click', () => hooks.graveRequests?.());
}

/** Plots, graves, the risen and the night, over the plot's ground. */
function farmGround(ctx: CanvasRenderingContext2D, px: Px, t: number) {
  const s = graveState();
  const now = Date.now();
  PLOT_TILES.forEach((_, i) => drawPlot(ctx, px, s, i, now, t));
  GRAVE_TILES.forEach((g, i) => {
    drawGrave(ctx, px, s, i, now, t);
    if (newLook() && isRestless(s, i, now)) lamp(g.x * TILE + 8, g.y * TILE + 8, 34, '#7fe08a', 0.7 + 0.2 * Math.sin(t * 3 + i));
  });
  for (const r of risen) {
    const img = enemyFrames(r.kind).idle[Math.floor(t * 3) % 2].normal;
    ctx.globalAlpha = r.kind === 'wraith' ? 0.8 : 1;
    ctx.drawImage(img, r.x * TILE + 2, r.y * TILE + 2, 12, 12);
    ctx.globalAlpha = 1;
  }
}

function renderFarm(ctx: CanvasRenderingContext2D, px: Px, t: number) {
  farmGround(ctx, px, t);
  drawNight(ctx, cols() * TILE, rows() * TILE, Date.now());
  farmFloats(ctx);
}

function farmFloats(ctx: CanvasRenderingContext2D) {
  const nowMs = performance.now();
  floats = floats.filter((f) => nowMs - f.t < 1400);
  for (const f of floats) {
    const p = (nowMs - f.t) / 1400;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1 - p;
    ctx.font = `${5 * SCALE}px Silkscreen, monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(7,4,11,0.7)';
    const w = ctx.measureText(f.text).width + 4 * SCALE;
    const fx = (f.x * TILE + 8 - camX) * SCALE;
    const fy = (f.y * TILE - p * 10) * SCALE;
    ctx.fillRect(fx - w / 2, fy - 6 * SCALE, w, 7 * SCALE);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
    ctx.restore();
  }
}

/** Refresh the plot's panel from outside (after the shed or the board). */
export function refreshFarm() {
  farmPanel();
}

// ---------- moving ----------

/** Arrow keys and WASD walk; Escape opens the menu. Returns true if the key was used. */
export function hollowKey(e: KeyboardEvent): boolean {
  const dirs: Record<string, [number, number]> = {
    ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
    ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
    ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
    ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
  };
  if (pending) {
    // (a key still held from the walk that got here doesn't also answer)
    if (e.repeat) {
      e.preventDefault();
      return true;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) confirmGo();
    } else if (e.key === 'Escape' || dirs[e.key]) {
      e.preventDefault();
      backOut();
    }
    return true;
  }
  if (dialog && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape' || dirs[e.key])) {
    e.preventDefault();
    // A held walking key mustn't close what the walk just opened.
    if (!e.repeat) closeDialog();
    return true;
  }
  if (e.key === 'Escape') {
    if (build) {
      build = null;
      open();
    } else if (visiting) leaveVisit();
    else hooks.menu();
    return true;
  }
  const d = dirs[e.key];
  if (!d) return false;
  e.preventDefault();
  if (e.repeat) return true;
  held = { code: e.code, d };
  path = [];
  walkStep(d[0], d[1]);
  return true;
}

/** A step from a key: walking stops if it opened something (a sign, a person, a door's question). */
function walkStep(dx: number, dy: number) {
  step(dx, dy);
  if (dialog || pending || fading) held = null;
}

const SOON = '<b>Coming soon</b>The road to Gravesend is still being laid. Mortimer says "soon". Mortimer says that about everything.';

function step(dx: number, dy: number) {
  if (fading) return;
  if (dx) facing = dx;
  lastStep = performance.now();
  const x = pos.x + dx;
  const y = pos.y + dy;
  const tile = at(x, y);
  const story = hooks.storyOpen();
  if (area().farm && farmStep(x, y, tile)) {
    path = [];
    return;
  }
  const npc = npcAt(x, y);
  if (npc) {
    path = [];
    return hooks.talk(npc.id);
  }
  const neighbour = folkAt(x, y);
  if (neighbour) {
    path = [];
    const lines = hooks.peace?.() ? FOLK_AT_PEACE : FOLK_UNEASY;
    dialog = 'folk';
    showDialog(`<b>A villager</b>${esc(lines[neighbour.line++ % lines.length])}`);
    return;
  }
  const ghost = areaId === 'graveyard' ? ghosts.find((g) => g.x === x && g.y === y) : undefined;
  if (ghost) {
    path = [];
    return ask({ ghost: ghost.name }, `<b>${esc(ghost.name)}</b>A ghost of one of today's best. Visit their Crypt Hall?`, 'Visit their Hall');
  }
  if (areaId === 'graveyard' && EPITAPHS[tile]) {
    path = [];
    openDialog(tile);
    return;
  }
  const lore = area().lore?.[tile];
  if (lore) {
    path = [];
    const l = hooks.lore(lore.id);
    if (!l) return;
    dialog = 'lore';
    showDialog(`<b>${esc(l.title)}</b>${esc(l.text)}`);
    hooks.readLore(lore.id);
    return;
  }
  if (areaId === 'graveyard' && tile === 'L') {
    path = [];
    return askPlace('ranks');
  }
  if (tile === 's' && areaId === 'graveyard') {
    path = [];
    dialog = 'sealed';
    showDialog('<b>A sealed gate</b>Frost creeps from under the iron. Something below is waiting for the seal to break.');
    return;
  }
  if (tile === '@') {
    path = [];
    return askDungeon(11);
  }
  const exit = area().exits?.[tile];
  if (exit) {
    path = [];
    if (visiting) return leaveVisit();
    if (!story && !openRoad(exit.to)) {
      dialog = 'soon';
      return showDialog(SOON);
    }
    if (hooks.areaOpen && !hooks.areaOpen(exit.to)) {
      dialog = 'barred';
      if (exit.to === 'farm') return showDialog('<b>The old plot, overgrown</b>Nobody tends it now. The dead walk there at night: stand the Night Shift from the title screen.');
      if (exit.to === 'mere') return showDialog('<b>A path down to the water</b>It runs south to the old mere, under a crust of frost. The ice groans in the dark. Not yet.');
      return showDialog('<b>An old stair, choked with rubble</b>It goes down past the lid. Something under there is singing. Open the lid first.');
    }
    build = null;
    return passThrough(() => travel(exit.to, exit.x, exit.y), false);
  }
  if (area().isle) {
    // Walking into the front of a house takes you inside.
    const isle = isleData();
    const i = itemAt(isle, x, y);
    const house = i >= 0 ? isle.placed[i] : null;
    if (house && ISLE_ITEM[house[0]].home && y === house[2] + (ISLE_ITEM[house[0]].h ?? 1) - 1) {
      path = [];
      return enterHome(homeKey(house));
    }
  }
  if (!walkable(x, y)) return;
  const door = doorAt(x, y);
  // Story doors stay shut until the story opens.
  if (door && !('place' in door) && !story) {
    path = [];
    dialog = 'soon';
    return showDialog(areaId === 'graveyard' && 'interior' in door ? "<b>Mortimer's cottage</b>A note on the door: \"Back soon. Probably.\" (Coming soon.)" : SOON);
  }
  if (door && 'interior' in door && door.gate && !hooks.gate(door.gate)) {
    path = [];
    const info = hooks.dungeon(door.gate);
    dialog = 'barred';
    return showDialog(`<b>Locked</b>${esc(info.text)}`);
  }
  moveTo(x, y);
  if (!door) return;
  path = [];
  if (newLook() && ('out' in door || 'interior' in door)) hooks.sound?.('door');
  if ('out' in door) {
    return passThrough(() => {
      const back = outside ?? { area: 'graveyard', x: SPAWN.x, y: SPAWN.y };
      outside = null;
      room = null;
      build = null;
      areaId = back.area;
      pos.x = back.x;
      pos.y = back.y;
      stepOut();
      open();
    }, true);
  }
  if ('interior' in door) {
    const from = { area: areaId, x, y };
    return passThrough(() => {
      outside = from;
      const inside = AREAS[door.interior];
      const ex = inside.map.findIndex((row) => row.includes('x'));
      travel(door.interior, inside.map[ex].indexOf('x'), ex - 1);
    }, true);
  }
  // Let the walk-in finish, then ask: a stray step shouldn't, say, start today's daily.
  window.setTimeout(() => {
    if (screen !== 'hollow' || pos.x !== x || pos.y !== y) return;
    if ('place' in door) askPlace(door.place);
    else askDungeon(door.dungeon);
  }, 160);
}

function moveTo(x: number, y: number) {
  if (Math.abs(x - pos.x) + Math.abs(y - pos.y) === 1) {
    trail = { x: pos.x, y: pos.y };
    tread(x, y, x - pos.x, y - pos.y);
  }
  pos.x = x;
  pos.y = y;
}

/** The crows about the place, and the prints left in the last one swept away. */
const CROWS: Record<string, number> = { graveyard: 4, village: 2, kennels: 2, chapel: 4, cloister: 2, mere: 2, farm: 3 };
let birdsAt = '';
function birds(dt: number) {
  if (birdsAt !== areaId) {
    birdsAt = areaId;
    prints = [];
    puffs = [];
    const spots: { x: number; y: number }[] = [];
    if (CROWS[areaId]) for (let y = 2; y < rows() - 1; y++) for (let x = 1; x < cols() - 1; x++) if (at(x, y) === '.' && Math.abs(x - pos.x) + Math.abs(y - pos.y) > 3) spots.push({ x, y });
    crows.settle(areaId, spots, CROWS[areaId] ?? 0);
  }
  if (crows.update(dt, draw.x * TILE + 8, draw.y * TILE + 12)) hooks.sound?.('crow');
}

/** Off a door tile onto the nearest open ground (doors face down, a few sit by a wall). */
function stepOut() {
  if (!doorAt(pos.x, pos.y)) return;
  for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
    const x = pos.x + dx;
    const y = pos.y + dy;
    if (walkable(x, y) && !doorAt(x, y) && !EXIT_KEYS.includes(at(x, y))) {
      pos.x = x;
      pos.y = y;
      return;
    }
  }
}

function askPlace(place: HollowPlace) {
  ask({ place }, `<b>${PLACE_NAMES[place]}</b>${esc(hooks.describe(place))}`, place === 'ranks' ? 'Read the obelisk' : 'Enter');
}

function askDungeon(n: number) {
  if (!hooks.storyOpen()) {
    dialog = 'soon';
    return showDialog(SOON);
  }
  const info = hooks.dungeon(n);
  if (!info.open) {
    dialog = 'barred';
    showDialog(`<b>${esc(info.title)}</b>${esc(info.text)}`);
    stepOut();
    return;
  }
  ask({ dungeon: n }, `<b>${esc(info.title)}</b>${esc(info.text)}`, 'Descend');
}

function ask(what: NonNullable<typeof pending>, html: string, go: string) {
  pending = what;
  dialog = 'confirm';
  const el = document.getElementById('hollow-dialog');
  if (!el) return;
  // Like any dialog: the finger that walked here mustn't also press Go or Back out as it lifts.
  dialogShownAt = performance.now();
  el.innerHTML = `${html}<div class="hollow-choices">
      <button type="button" class="btn primary" data-choice="go">${esc(go)}</button>
      <button type="button" class="btn" data-choice="back">Back out</button>
    </div><small>Enter to go in · Esc or any arrow to back out</small>`;
  el.hidden = false;
}

function confirmGo() {
  const what = pending;
  if (!what) return;
  pending = null;
  closeDialog();
  if ('ghost' in what) hooks.visit(what.ghost);
  else if ('dungeon' in what) hooks.enterDungeon(what.dungeon);
  else hooks.enter(what.place);
}

function backOut() {
  pending = null;
  closeDialog();
  stepOut();
}

/** Shortest path to a tapped tile (or next to it, when it's something solid, a person or a ghost). */
/** A swipe: walk that way until something is in the way (stepping into a door, a road or whoever stands there). */
function swipeWalk(dx: number, dy: number) {
  let x = pos.x;
  let y = pos.y;
  for (let i = 0; i < 40; i++) {
    const nx = x + dx;
    const ny = y + dy;
    if (!walkable(nx, ny) || npcAt(nx, ny) || doorAt(nx, ny) || EXIT_KEYS.includes(at(nx, ny))) {
      // Right up against it: step (or bump) into it.
      if (x === pos.x && y === pos.y) {
        path = [];
        return step(dx, dy);
      }
      break;
    }
    x = nx;
    y = ny;
  }
  walkTo(x, y);
}

function walkTo(tx: number, ty: number) {
  const C = cols();
  const key = (x: number, y: number) => y * C + x;
  const prev = new Map<number, number>();
  const start = key(pos.x, pos.y);
  prev.set(start, -1);
  const queue = [start];
  let goal = -1;
  const blocked = (x: number, y: number) => !walkable(x, y) || Boolean(npcAt(x, y));
  const target = (x: number, y: number) => (x === tx && y === ty) || (blocked(tx, ty) && Math.abs(x - tx) + Math.abs(y - ty) === 1);
  while (queue.length) {
    const k = queue.shift()!;
    const x = k % C;
    const y = Math.floor(k / C);
    if (target(x, y)) {
      goal = k;
      break;
    }
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = x + dx;
      const ny = y + dy;
      const nk = key(nx, ny);
      if (prev.has(nk) || blocked(nx, ny)) continue;
      // Don't route through doors or roads on the way somewhere else.
      if ((doorAt(nx, ny) || EXIT_KEYS.includes(at(nx, ny))) && !(nx === tx && ny === ty)) continue;
      prev.set(nk, k);
      queue.push(nk);
    }
  }
  if (goal < 0) return;
  const steps: { x: number; y: number }[] = [];
  for (let k = goal; k !== start; k = prev.get(k)!) steps.unshift({ x: k % C, y: Math.floor(k / C) });
  // Ending beside something solid (a grave, a person, a ghost): bump into it.
  if (blocked(tx, ty) || ghosts.some((g) => g.x === tx && g.y === ty) || folkAt(tx, ty)) steps.push({ x: tx, y: ty });
  path = steps;
}

function update(now: number, dt: number) {
  if (area().farm) farmUpdate(now);
  if (path.length && now - lastStep > WALK_MS && !dialog && !fading) {
    const n = path.shift()!;
    step(n.x - pos.x, n.y - pos.y);
  } else if (held && !path.length && now - lastStep >= WALK_MS && !dialog && !pending && !fading) walkStep(held.d[0], held.d[1]);
  // The hero glides between squares at an even pace, a square in a little under a step's time,
  // so held walking is one smooth line; a jump of more than a couple of squares (a door) is instant.
  if (Math.abs(pos.x - draw.x) + Math.abs(pos.y - draw.y) > 2.5) {
    draw.x = pos.x;
    draw.y = pos.y;
  }
  const v = dt * (1000 / (WALK_MS - 20));
  const glide = (from: number, to: number) => (Math.abs(to - from) <= v ? to : from + Math.sign(to - from) * v);
  draw.x = glide(draw.x, pos.x);
  draw.y = glide(draw.y, pos.y);
  trailDraw.x += (trail.x - trailDraw.x) * Math.min(1, dt * 10);
  trailDraw.y += (trail.y - trailDraw.y) * Math.min(1, dt * 10);
  camX += (cameraTarget() - camX) * Math.min(1, dt * 6);
  if (folkArea !== areaId) callFolk();
  if (newLook()) birds(dt);
  for (const f of folk) {
    if (now > f.next && !dialog) {
      f.next = now + 1800 + Math.random() * 2600;
      const options = [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([dx, dy]) => {
        const x = f.x + dx;
        const y = f.y + dy;
        return x > 0 && y > 0 && x < cols() - 1 && y < rows() - 1 && walkable(x, y) && !doorAt(x, y) && !EXIT_KEYS.includes(at(x, y)) && !(x === pos.x && y === pos.y) && !npcAt(x, y) && !folkAt(x, y);
      });
      if (options.length) {
        const [dx, dy] = options[Math.floor(Math.random() * options.length)];
        f.x += dx;
        f.y += dy;
        if (dx) f.face = dx;
      }
    }
    f.px += (f.x - f.px) * Math.min(1, dt * 4);
    f.py += (f.y - f.py) * Math.min(1, dt * 4);
  }
  if (areaId !== 'graveyard') return;
  for (const g of ghosts) {
    if (now > g.next) {
      g.next = now + 1400 + Math.random() * 1600;
      const options = [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([dx, dy]) => {
        const x = g.x + dx;
        const y = g.y + dy;
        return walkable(x, y) && !doorAt(x, y) && !EXIT_KEYS.includes(at(x, y)) && !(x === pos.x && y === pos.y);
      });
      if (options.length) {
        const [dx, dy] = options[Math.floor(Math.random() * options.length)];
        g.x += dx;
        g.y += dy;
      }
    }
    g.px += (g.x - g.px) * Math.min(1, dt * 4);
    g.py += (g.y - g.py) * Math.min(1, dt * 4);
  }
}

// ---------- epitaphs and dialogs ----------

function openDialog(id: string) {
  dialog = id;
  const first = !meta.epitaphs.includes(id);
  showDialog(`<b>${first ? 'An old grave' : 'A grave you know'}</b>${esc(EPITAPHS[id])}`);
  hooks.epitaph(id);
}

let dialogShownAt = 0;

function showDialog(html: string) {
  const el = document.getElementById('hollow-dialog');
  if (!el) return;
  dialogShownAt = performance.now();
  el.innerHTML = `${html}<small>Tap or press any key</small>`;
  el.hidden = false;
}

function closeDialog() {
  dialog = null;
  const el = document.getElementById('hollow-dialog');
  if (el) el.hidden = true;
}

// ---------- drawing ----------

type Px = (x: number, y: number, w: number, h: number, c: string) => void;

function render(ctx: CanvasRenderingContext2D, t: number) {
  ctx.setTransform(SCALE, 0, 0, SCALE, -Math.round(camX * SCALE), 0);
  ctx.imageSmoothingEnabled = false;
  const px: Px = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  if (newLook()) return renderScene(ctx, px, t);
  if (areaId === 'home') renderHome(ctx, px, t);
  else if (area().interior) renderInside(ctx, px, t);
  else if (area().isle) renderIsle(ctx, px, t);
  else renderOutside(ctx, px, t);
  if (area().farm) renderFarm(ctx, px, t);

  const over: (() => void)[] = [];
  for (const p of people(ctx, px, t, over)) p.draw();
  for (const o of over) o();
  const hx = snap(draw.x * TILE) + 2;
  const hy = snap(draw.y * TILE) + 1;

  // light: the night outside, lit by windows, doors, fires and you; a warm glow inside
  const W = cols() * TILE;
  const H = rows() * TILE;
  const outdoors = !area().interior && !area().isle && !area().farm && areaId !== 'home';
  if (outdoors) {
    lights.push({ x: hx + 6, y: hy + 8, r: 34, color: '#ffc27a', a: 0.12 });
    night(ctx, W, H, groundFor(areaId), lights, t);
    weather(ctx, px, W, H, t);
    seasonWeather(ctx, px, W, H, t);
  } else if (area().interior && areaId !== 'home') {
    night(ctx, W, H, INDOORS, lights, t);
  }
  const vx = camX + (viewCols * TILE) / 2;
  const v = ctx.createRadialGradient(vx, H / 2, 40, vx, H / 2, area().interior ? 120 : 190);
  v.addColorStop(0, area().interior ? 'rgba(255,170,90,0.06)' : 'rgba(7,4,11,0)');
  v.addColorStop(1, outdoors ? 'rgba(7,4,11,0.45)' : 'rgba(7,4,11,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  if (!area().interior) {
    // fireflies, each with a little halo
    for (let i = 0; i < 12; i++) {
      const fx = (Math.sin(t * 0.3 + i * 1.7) * 0.5 + 0.5) * W;
      const fy = (Math.cos(t * 0.23 + i * 2.3) * 0.5 + 0.5) * H;
      const a = 0.4 + 0.4 * Math.sin(t * 3 + i);
      const col = areaId === 'cloister' ? '#9be36a' : i % 3 ? '#b5e07a' : '#f2c14e';
      ctx.globalAlpha = a * 0.25;
      px(fx - 1, fy - 1, 3, 3, col);
      ctx.globalAlpha = a;
      px(fx, fy, 1, 1, col);
    }
    ctx.globalAlpha = 1;
  }
}

/** Something drawn among the rest, the ones standing nearest last. `y` is where its feet are. */
interface Thing {
  y: number;
  draw: () => void;
  /** Drawn again over the night, faintly. */
  clear?: () => void;
}

/** Roofs lean back over the square behind them, so whoever walks there keeps to its far edge. */
const LEAN = 3;
/** The isle's houses that have one (the rest keep to their own ground). */
const LEANING = ['shack', 'cottage', 'hut'];
/** Whether a roof leans over this square. */
function roofOver(x: number, y: number): boolean {
  if (area().isle) return isleData().placed.some(([id, X, Y]) => y === Y - 1 && LEANING.includes(id) && x >= X && x < X + 3);
  const c = at(x, y + 1);
  return c !== at(x, y) && (area().buildings ?? []).some((b) => b.letter === c && b.kind !== 'lid');
}
/** How far up someone standing at (x, y) is drawn, easing in and out between squares. */
function lean(x: number, y: number): number {
  if (!newLook() || area().interior) return 0;
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const row = (v: number) => (roofOver(X, v) ? 1 - (x - X) : 0) + (x > X && roofOver(X + 1, v) ? x - X : 0);
  return LEAN * (row(Y) * (1 - (y - Y)) + (y > Y ? row(Y + 1) * (y - Y) : 0));
}

/** The buildings standing in the scene, for what they hide. */
let standing: { img: HTMLCanvasElement; x: number; y: number; foot: number }[] = [];
const veil = document.createElement('canvas');
const VEIL = 20;

/**
 * Paint someone over the night, less whatever a building nearer than their feet is hiding: walking
 * the road behind a house, you're behind its roof, never on it.
 */
function behindRoofs(ctx: CanvasRenderingContext2D, foot: number, x: number, y: number, alpha: number, paint: (c: CanvasRenderingContext2D) => void) {
  const X = Math.floor(x) - 4;
  const Y = Math.floor(y) - 4;
  const front = standing.filter((b) => b.foot > foot && b.x < X + VEIL && b.x + b.img.width > X && b.y < Y + VEIL && b.y + b.img.height > Y);
  if (!front.length) {
    ctx.globalAlpha = alpha;
    paint(ctx);
    ctx.globalAlpha = 1;
    return;
  }
  veil.width = veil.height = VEIL * SCALE;
  const c = veil.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  c.setTransform(SCALE, 0, 0, SCALE, -X * SCALE, -Y * SCALE);
  paint(c);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'destination-out';
  for (const b of front) c.drawImage(b.img, b.x, b.y);
  ctx.globalAlpha = alpha;
  ctx.drawImage(veil, X, Y, VEIL, VEIL);
  ctx.globalAlpha = 1;
}

/** Everyone here, for drawing. What must stay readable (names, marks) goes in `over`, drawn last. */
function people(ctx: CanvasRenderingContext2D, px: Px, t: number, over: (() => void)[]): Thing[] {
  const out: Thing[] = [];
  const fresh = newLook();
  const sprite = (img: HTMLCanvasElement, x: number, y: number, flip: boolean, c = ctx) => {
    if (!flip) return c.drawImage(img, x, y, 12, 12);
    c.save();
    c.translate(x + 12, y);
    c.scale(-1, 1);
    c.drawImage(img, 0, 0, 12, 12);
    c.restore();
  };
  const faint = (a: number, x: number, y: number, show: (c: CanvasRenderingContext2D) => void) => () => behindRoofs(ctx, y + 12, x, y, a, show);
  // people, with a mark over anyone who has a quest for you (!) or is waiting to hear back (?)
  for (const n of area().npcs ?? []) {
    if (!hooks.npcPresent(n.id)) continue;
    const up = Math.round(lean(n.x, n.y));
    out.push({
      y: n.y * TILE + 13 - up,
      draw: () => {
        const Y = n.y * TILE + 1 - up + Math.round(Math.sin(t * 2 + n.x) * 0.6);
        px(n.x * TILE + 4, n.y * TILE + 13 - up, 8, 2, 'rgba(0,0,0,0.4)');
        ctx.globalAlpha = n.id === 'aldric' ? 0.75 + 0.15 * Math.sin(t * 3) : 1;
        sprite(npcFigure(n.id), n.x * TILE + 2, Y, pos.x < n.x);
        ctx.globalAlpha = 1;
      },
      clear: faint(0.3, n.x * TILE + 2, n.y * TILE + 1 - up, (c) => sprite(npcFigure(n.id), n.x * TILE + 2, n.y * TILE + 1 - up + Math.round(Math.sin(t * 2 + n.x) * 0.6), pos.x < n.x, c)),
    });
    const mark = hooks.npcMarker(n.id);
    if (mark) over.push(() => questMark(px, n.x * TILE, n.y * TILE - 5 - up, mark, t));
  }

  // villagers out in the lanes
  for (const f of folk) {
    const up = lean(f.px, f.py);
    out.push({
      y: f.py * TILE + 13 - up,
      draw: () => {
        const moving = Math.abs(f.x - f.px) + Math.abs(f.y - f.py) > 0.05;
        const Y = f.py * TILE + 1 - up + (moving ? Math.round(Math.abs(Math.sin(t * 9)) * -1) : 0);
        px(Math.round(f.px * TILE + 2) + 2, Math.round(f.py * TILE - up) + 13, 8, 2, 'rgba(0,0,0,0.4)');
        sprite(folkSprite(f.look), Math.round(f.px * TILE + 2), Math.round(Y), f.face > 0);
      },
    });
  }

  // ghosts of today's best, in the graveyard
  if (areaId === 'graveyard') {
    const daily = heroSprite(dailyHero(dailyNumber()), {}, []).white;
    for (const g of ghosts) {
      const bob = Math.sin(t * 2 + g.name.length) * 1 - lean(g.px, g.py);
      const show = () => {
        const x = g.px * TILE + 2;
        const y = g.py * TILE + 1 + bob;
        if (!fresh) {
          ctx.globalAlpha = 0.45;
          ctx.drawImage(daily, x, y, 12, 12);
        } else {
          // cold light, clear at the head and trailing away to nothing at the feet
          const img = washed(daily, '#a8dcff');
          behindRoofs(ctx, y + 12, x, y, 1, (c) => {
            for (let r = 0; r < 12; r++) {
              c.globalAlpha = 0.72 - Math.max(0, r - 5) * 0.1;
              c.drawImage(img, 0, r, 12, 1, x + (r > 7 ? Math.sin(t * 4 + r + g.x) * (r - 7) * 0.3 : 0), y + r, 12, 1);
            }
          });
        }
        ctx.globalAlpha = 1;
        nameTag(ctx, g.name, g.px * TILE + 8, g.py * TILE + bob);
      };
      if (fresh) {
        lamp(g.px * TILE + 8, g.py * TILE + 7 + bob, 26, '#7fc8ff', 0.6);
        over.push(show);
      } else out.push({ y: g.py * TILE + 13, draw: show });
    }
  }

  // the hound, one step behind
  if (hooks.pet() && (trail.x !== pos.x || trail.y !== pos.y) && walkable(trail.x, trail.y) && !npcAt(trail.x, trail.y)) {
    const img = enemyFrames('hound').idle[Math.floor(t * 2) % 2].normal;
    const hx = snap(trailDraw.x * TILE) + 2;
    const hy = snap(trailDraw.y * TILE - lean(trailDraw.x, trailDraw.y)) + 2;
    out.push({
      y: hy + 11,
      draw: () => {
        px(hx + 2, hy + 11, 8, 2, 'rgba(0,0,0,0.35)');
        sprite(img, hx, hy, pos.x < trail.x);
      },
    });
  }

  // the player
  const fit = outfitFor(meta.hero);
  const self = heroSprite(meta.hero, {}, [], fit.look, liveHead(fit.head));
  // (on whole screen pixels, so the sprite doesn't shimmer as it moves)
  const hx = snap(draw.x * TILE) + 2;
  const hy = snap(draw.y * TILE - lean(draw.x, draw.y)) + 1;
  // Between squares they stride, one foot then the other.
  const left = Math.abs(draw.x - pos.x) + Math.abs(draw.y - pos.y);
  const stride = fresh && left > 0.04 && left < 1.5 ? (left < 0.5 === odd ? 'a' : 'b') : null;
  const hop = stride && left > 0.25 && left < 0.75 ? 1 : 0;
  out.push({
    y: hy + 12.5,
    draw: () => {
      px(hx + 2, hy + 12, 8, 2, 'rgba(0,0,0,0.4)');
      drawAura(ctx, fit.aura, hx + 6, hy + 12, 12, t, 'back', fit.head);
      sprite((stride ? self.pose(stride) : self).normal, hx, hy - hop, facing < 0);
      drawAura(ctx, fit.aura, hx + 6, hy + 12, 12, t, 'front', fit.head);
      // A cloak's faint motes, unless a proper aura is on.
      const aura = fit.aura ? null : LOOK_BY_ID[fit.look]?.aura;
      if (!aura) return;
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.5 + i / 3) % 1;
        ctx.globalAlpha = 0.8 * (1 - p);
        px(hx + 2 + ((i * 4) % 9), hy + 10 - p * 12, 1, 1, aura);
      }
      ctx.globalAlpha = 1;
    },
    clear: faint(0.5, hx, hy, (c) => sprite((stride ? self.pose(stride) : self).normal, hx, hy - hop, facing < 0, c)),
  });
  return out;
}

// ---------- the new look ----------
// The place is painted in full colour, everything standing in it nearest last; then the night is
// laid over it, brightest where something burns; then what gives light itself, the air, and names.

const dusk = new NightLight();
const crows = new Crows();
/** Which foot the hero is on. */
let odd = false;
/** Prints in the snow, and what a step kicks up. */
let prints: { x: number; y: number; at: number; across: boolean }[] = [];
let puffs: { x: number; y: number; vx: number; vy: number; at: number; c: string }[] = [];
/** Things that shine over the dark: window panes, lamp flames, fairy lights. */
let shining: { x: number; y: number; w: number; h: number; c: string; a: number }[] = [];
/** How strongly the old drawing's lights count in the new light. */
const OLD_LIGHT = 3.2;
const lamp = (x: number, y: number, r: number, color: string, a: number) => lights.push({ x, y, r, color, a: a / OLD_LIGHT });
const shine = (x: number, y: number, w: number, h: number, c: string, a = 1) => shining.push({ x, y, w, h, c, a });

const isPathTile = (c: string) => c === ':' || Boolean(area().doors[c]) || EXIT_KEYS.includes(c);

/** What's carved over each door, and who builds in timber. */
const TRADES: Record<string, [string, boolean?]> = {
  'graveyard:D': ['skull'], 'graveyard:E': ['stair'], 'graveyard:F': ['anvil'], 'graveyard:O': ['skull'], 'graveyard:H': ['crown'],
  'graveyard:G': ['book'], 'graveyard:R': ['cloak', true], 'graveyard:M': ['spade', true], 'village:A': ['mug', true], 'village:K': ['hammer'],
  'village:N': ['herb', true], 'village:Q': ['', true], 'kennels:Z': ['paw', true], 'cloister:A': ['candle', true], 'cloister:D': ['bell'], 'cloister:I': ['cross'], 'farm:S': ['spade', true],
};

/** What's underfoot, for the sound of it. */
function underfoot(x: number, y: number): 'snow' | 'grass' | 'stone' | 'wood' {
  if (area().interior) return 'wood';
  const c = at(x, y);
  if (area().isle) return c === ':' || c === '<' ? 'wood' : 'grass';
  if (isPathTile(c)) return 'stone';
  return currentDress() === 'midwinter' ? 'snow' : 'grass';
}

/** A step taken: a sound, a print if there's snow to take it, and a little kicked up. */
function tread(x: number, y: number, dx: number, dy: number) {
  if (!newLook()) return;
  odd = !odd;
  const on = underfoot(x, y);
  hooks.sound?.(on);
  const now = performance.now();
  const X = x * TILE + 8;
  const Y = y * TILE + 13;
  if (on === 'snow') {
    for (const k of [0, 1]) prints.push({ x: X + (dx ? -dx * k * 8 : k ? 2 : -2), y: Y + (dy ? -dy * k * 8 : k ? 1 : -1), at: now, across: Boolean(dx) });
    if (prints.length > 120) prints.splice(0, prints.length - 120);
  }
  if (calmMotion() || on === 'wood' || on === 'stone') return;
  for (let i = 0; i < 3; i++) puffs.push({ x: X + (i - 1) * 2, y: Y, vx: -dx * 6 + (Math.random() - 0.5) * 14, vy: -8 - Math.random() * 10, at: now, c: on === 'snow' ? '#dbe6f8' : '#7d8a5c' });
  if (puffs.length > 40) puffs.splice(0, puffs.length - 40);
}

function renderScene(ctx: CanvasRenderingContext2D, px: Px, t: number) {
  const W = cols() * TILE;
  const H = rows() * TILE;
  const here = area();
  const indoors = Boolean(here.interior);
  const dress = seasonDress(centralDate());
  setDress(dress);
  const still = calmMotion();
  const over: (() => void)[] = [];
  const things: Thing[] = [];
  lights = [];
  shining = [];
  standing = [];
  // (the farm's own hands: the plots and graves lie flat, under everyone)
  if (areaId === 'home') renderHome(ctx, px, t);
  else if (indoors) renderInside(ctx, px, t);
  else if (here.isle) renderIsle(ctx, px, t, things);
  else sceneOutside(ctx, px, t, dress, things, over);
  if (here.farm) farmGround(ctx, px, t);

  // prints, filling in again slowly
  const now = performance.now();
  if (!indoors) {
    prints = prints.filter((p) => now - p.at < 16000);
    for (const p of prints) {
      ctx.globalAlpha = 0.55 * (1 - (now - p.at) / 16000);
      px(p.x, p.y, p.across ? 2 : 1, p.across ? 1 : 2, '#4a5878');
    }
    ctx.globalAlpha = 1;
  }

  const folks = people(ctx, px, t, over);
  things.push(...folks);
  crows.each(false, (y, paint) => things.push({ y, draw: () => paint(px, t) }));
  things.sort((a, b) => a.y - b.y);
  for (const th of things) th.draw();
  puffs = puffs.filter((p) => now - p.at < 420);
  for (const p of puffs) {
    const s = (now - p.at) / 1000;
    ctx.globalAlpha = 1 - s / 0.42;
    px(p.x + p.vx * s, p.y + p.vy * s + 40 * s * s, 1, 1, p.c);
  }
  ctx.globalAlpha = 1;

  // the light
  const hx = draw.x * TILE + 8;
  const hy = draw.y * TILE + 8 - lean(draw.x, draw.y);
  const placed = areaId === 'home' ? (room ? isleData().rooms[room] ?? [] : []) : here.isle ? isleData().placed : [];
  for (const [id, x, y] of placed) {
    const l = ITEM_LIGHT[id];
    if (l) lamp(x * TILE + l[0], y * TILE + l[1], l[2] + Math.sin(t * 8 + x * 3) * 1.5, l[3], l[4]);
  }
  // (while building, the lamps are up, so you can see what you're doing)
  if (!build) {
    const tone: [number, number, number] = indoors
      ? areaId === 'smithy' ? [150, 154, 190] : areaId === 'chapel-in' ? [152, 164, 202] : areaId === 'cell' ? [154, 170, 154] : areaId === 'home' ? [176, 160, 176] : [176, 152, 170]
      : here.isle ? [150, 160, 212]
      : here.farm && !isNight(Date.now()) ? [196, 186, 196]
      : nightTone(areaId, dress);
    dusk.begin(W, H, tone);
    if (!indoors) {
      // the moon through breaks in the cloud, moving over the ground
      const m = still ? 0 : t;
      for (let i = 0; i < 3; i++) {
        const x = ((((m * 3.2 + i * 151) % (W + 200)) + W + 200) % (W + 200)) - 100;
        dusk.add(x, H * (0.24 + i * 0.27) + Math.sin(m * 0.09 + i) * 14, 86, '118,136,200', 0.42);
      }
    }
    lamp(hx, hy, indoors ? 40 : 46, '#ffd9a0', indoors ? 0.34 : 0.5);
    for (const l of lights) dusk.add(l.x, l.y, l.r, lightRgb(l.color), l.a * OLD_LIGHT);
    dusk.lay(ctx);
    // a little of each light hangs in the air around it
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = true;
    for (const l of lights) {
      const a = l.a * OLD_LIGHT * 0.13;
      if (a < 0.03 || l.x === hx) continue;
      ctx.globalAlpha = Math.min(0.2, a);
      ctx.drawImage(lightPicture(lightRgb(l.color)), l.x - l.r * 0.7, l.y - l.r * 0.7, l.r * 1.4, l.r * 1.4);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  // everyone stands out a little from the dark, so you never lose yourself in it
  if (!build) for (const p of folks) p.clear?.();
  for (const s of shining) {
    ctx.globalAlpha = s.a;
    px(s.x, s.y, s.w, s.h, s.c);
  }
  ctx.globalAlpha = 1;

  // the air: fog low over the ground, whatever the season brings down, and fireflies
  if (!indoors && !build) {
    groundFog(ctx, W, H, 0, 0, t, areaId === 'graveyard' || areaId === 'cloister' || areaId === 'chapel' ? 0.5 : 0.34, still);
    if (!here.isle) {
      weather(ctx, px, W, H, t);
      seasonWeather(ctx, px, W, H, t);
    }
    crows.each(true, (_, paint) => paint(px, t));
    if (dress !== 'midwinter' || here.isle) fireflies(ctx, px, W, H, t);
  }
  const vx = camX + (viewCols * TILE) / 2;
  const v = ctx.createRadialGradient(vx, H / 2, 50, vx, H / 2, indoors ? 125 : 185);
  v.addColorStop(0, 'rgba(6,4,14,0)');
  v.addColorStop(1, build ? 'rgba(6,4,14,0.2)' : indoors ? 'rgba(6,4,14,0.3)' : 'rgba(6,4,14,0.5)');
  ctx.fillStyle = v;
  ctx.fillRect(camX - 1, 0, viewCols * TILE + 2, H);
  for (const o of over) o();
  if (here.farm) farmFloats(ctx);
}

function fireflies(ctx: CanvasRenderingContext2D, px: Px, W: number, H: number, t: number) {
  for (let i = 0; i < 12; i++) {
    const fx = (Math.sin(t * 0.3 + i * 1.7) * 0.5 + 0.5) * W;
    const fy = (Math.cos(t * 0.23 + i * 2.3) * 0.5 + 0.5) * H;
    const a = 0.4 + 0.4 * Math.sin(t * 3 + i);
    const col = areaId === 'cloister' ? '#9be36a' : i % 3 ? '#b5e07a' : '#f2c14e';
    ctx.globalAlpha = Math.max(0, a * 0.25);
    px(fx - 1, fy - 1, 3, 3, col);
    ctx.globalAlpha = Math.max(0, a);
    px(fx, fy, 1, 1, col);
  }
  ctx.globalAlpha = 1;
}

let lampsFor = '';
let lampPosts: { x: number; y: number }[] = [];

/** An outdoor place: its ground, then what stands on it handed over as things to draw in order. */
function sceneOutside(ctx: CanvasRenderingContext2D, px: Px, t: number, dress: ReturnType<typeof seasonDress>, things: Thing[], over: (() => void)[]) {
  const map = area().map;
  const C = cols();
  const R = rows();
  const snow = dress === 'midwinter';
  const yews = groundFor(areaId).yews;
  ctx.drawImage(sceneGround(areaId, map, isPathTile, dress), 0, 0);
  if (lampsFor !== areaId) {
    lampsFor = areaId;
    lampPosts = lampSpots(map, isPathTile, areaId === 'graveyard' || areaId === 'village' ? 5 : areaId === 'farm' || areaId === 'kennels' ? 2 : 3);
  }
  // whatever stands in front of the hero thins out, so they're never lost behind it
  const hx = draw.x * TILE + 8;
  const hy = draw.y * TILE + 13;
  const hides = (x: number, foot: number, w: number, h: number) => hy < foot && hy - 9 > foot - h && Math.abs(hx - x) < w / 2 + 3;

  for (let y = 0; y < R; y++) {
    for (let x = 0; x < C; x++) {
      const c = map[y][x];
      const X = x * TILE;
      const Y = y * TILE;
      if (c === '~') {
        const w = Math.sin(t * 1.4 + x * 0.9 + y * 1.7);
        if (areaId !== 'mere') {
          ctx.globalAlpha = 0.45 + 0.3 * w;
          px(X + 4 + Math.round(w * 2), Y + 6, 5, 1, '#4d8199');
          px(X + 8 - Math.round(w * 2), Y + 11, 4, 1, '#3c6a80');
          ctx.globalAlpha = 1;
        }
        if (Math.sin(t * 2.3 + hash(x, y) * 40) > 0.94) shine(X + 3 + Math.floor(hash(x, y, 1) * 9), Y + 8, 2, 1, '#dcefff', 0.8);
      } else if (EXIT_KEYS.includes(c)) roadHint(px, X, Y, c, t);
      else if (c === 'T') {
        const img = treePicture(x, y, yews, dress);
        const sway = calmMotion() ? 0 : Math.round(Math.sin(t * 0.8 + x * 1.3 + y) * 0.7);
        things.push({
          y: Y + 14,
          draw: () => {
            px(X + 1, Y + 13, 15, 3, 'rgba(8,6,24,0.36)');
            ctx.globalAlpha = hides(X + 8, Y + 15, 22, 38) ? 0.45 : 1;
            // the crown leans in the wind; the foot stays put
            ctx.drawImage(img, 0, 0, 26, 16, X - 5 + sway, Y - 23, 26, 16);
            ctx.drawImage(img, 0, 16, 26, 22, X - 5, Y - 7, 26, 22);
            ctx.globalAlpha = 1;
          },
        });
      } else if ((c === '+' && !area().farm) || (areaId === 'graveyard' && EPITAPHS[c])) {
        const unread = c !== '+' && !meta.epitaphs.includes(c);
        const img = gravePicture(x, y, dress);
        const k = 0.5 + 0.5 * Math.sin(t * 2 + x);
        things.push({ y: Y + 13, draw: () => ctx.drawImage(img, X, Y) });
        if (unread) {
          lamp(X + 8, Y + 8, 30, '#9fe8ff', 0.55 + 0.25 * k);
          // letters still bright in the stone, and a mote or two rising off them
          for (const [lx, w] of [[6, 4], [7, 2]] as const) shine(X + lx, Y + (w === 4 ? 6 : 8), w, 1, '#c8f4ff', 0.5 + 0.4 * k);
          const p = (t * 0.4 + x * 0.3) % 1;
          shine(X + 6 + Math.round(Math.sin(t + x) * 3), Y + 4 - p * 12, 1, 1, '#c8f4ff', 0.8 * (1 - p));
        }
      } else if (c === 'W') bonfire(px, X, Y, t, things);
      else if (c === '@') {
        things.push({ y: Y + 14, draw: () => well(px, X, Y, t, snow) });
        lamp(X + 8, Y + 9, 22, '#7fd0ff', 0.35);
        over.push(() => board(ctx, 'WELL', X + 8, Y - 12, '#9fe8ff', 0));
      } else if (c === 's' && areaId === 'graveyard') {
        sealed(px, X, Y, t);
        lamp(X + 8, Y + 2, 40, '#9fe8ff', 0.75 + 0.12 * Math.sin(t * 1.5));
      }
    }
  }

  for (const l of lampPosts) {
    const X = l.x * TILE - 6;
    const foot = l.y * TILE + 13;
    const f = 0.88 + 0.08 * Math.sin(t * 7 + l.x) + 0.04 * Math.sin(t * 17 + l.y);
    things.push({
      y: foot,
      draw: () => {
        px(X + 2, foot - 1, 9, 2, 'rgba(8,6,24,0.32)');
        ctx.drawImage(lampPicture(snow), X, foot - 26);
      },
    });
    lamp(X + 6, foot - 12, 60, '#ffb65c', 0.82 * f);
    shine(X + 4, foot - 23, 4, 4, '#ffc25e', f);
    shine(X + 5, foot - 22, 2, 3, '#fff3c4', f);
  }

  for (const b of area().buildings ?? []) for (const p of blocks(b.letter)) placeBuilding(ctx, px, b, p, t, dress, things, over);
  if (areaId === 'graveyard') {
    obelisk(px, t, things, snow);
    const L = box('L');
    over.push(() => board(ctx, 'RANKS', L.X + 8, L.Y + L.H - 9, '#f2c14e', near(L.X + 8, L.Y + L.H)));
    over.push(() => board(ctx, 'ISLE', 1.6 * TILE, 4 * TILE - 6, '#9fe8ff', near(1.5 * TILE, 4.5 * TILE)));
  }

  // where the story wants you
  if (hooks.storyOpen()) {
    const roads = questRoads();
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < C; x++) {
        const c = map[y][x];
        if (roads.has(c)) over.push(() => roadArrow(px, x * TILE, y * TILE, c, t));
        const door = area().doors[c];
        if (!door || map[y - 1]?.[x] === c) continue;
        let mark = '';
        if ('interior' in door) {
          const marks = (AREAS[door.interior].npcs ?? []).filter((n) => hooks.npcPresent(n.id)).map((n) => hooks.npcMarker(n.id));
          mark = marks.includes('?') ? '?' : marks.includes('!') ? '!' : '';
        } else if ('dungeon' in door && hooks.questDoor?.(door.dungeon)) mark = '!';
        if (mark) over.push(() => questMark(px, x * TILE, y * TILE - 34, mark, t));
      }
    }
  }
}

/** How close the hero is to a spot: 0 far off, 1 right there. */
const near = (x: number, y: number) => Math.max(0, Math.min(1, 1.5 - Math.hypot(draw.x * TILE + 8 - x, draw.y * TILE + 8 - y) / 36));

function roadHint(px: Px, X0: number, Y0: number, c: string, t: number) {
  const X = X0 + 8;
  const Y = Y0 + 8;
  const col = `rgba(222,214,194,${(0.45 + 0.35 * Math.sin(t * 3)).toFixed(2)})`;
  for (let i = 0; i < 3; i++) {
    const n = 6 - i * 2;
    if (c === '>') px(X - 2 + i * 2, Y - n / 2, 2, n, col);
    else if (c === '<') px(X + 2 - i * 2, Y - n / 2, 2, n, col);
    else if (c === '^') px(X - n / 2, Y + 2 - i * 2, n, 2, col);
    else px(X - n / 2, Y - 2 + i * 2, n, 2, col);
  }
}

function placeBuilding(ctx: CanvasRenderingContext2D, px: Px, bd: Building, b: { X: number; Y: number; W: number; H: number }, t: number, dress: ReturnType<typeof seasonDress>, things: Thing[], over: (() => void)[]) {
  const foot = b.Y + b.H;
  const label = bd.label?.();
  const col = doorUnder(bd.letter, b);
  const door = bd.kind === 'stairs' || bd.kind === 'mine' ? b.W / 2 : col >= 0 ? col * TILE + 8 - b.X : -1;
  if (bd.kind === 'lid') {
    // the lid lies flat: the old drawing of it still serves
    things.push({ y: b.Y, draw: () => drawBlock(ctx, px, { ...bd, wall: lighten(bd.wall, 26), label: undefined }, b, t) });
    lamp(b.X + 6, b.Y + b.H / 2, 46, bd.glow, 0.5 + 0.15 * Math.sin(t * 1.8));
    if (label) over.push(() => board(ctx, label, b.X + b.W / 2, b.Y - 7, bd.glow, near(b.X + b.W / 2, foot)));
    return;
  }
  const [emblem, timber] = TRADES[`${areaId}:${bd.letter}`] ?? [''];
  // Gravesend's shut-up houses have their lamps lit again once the bells are silent.
  const glow = bd.glow || (hooks.peace?.() ? '#f2b04e' : '');
  const m = built({ wall: bd.wall, roof: bd.roof, glow, kind: bd.kind ?? 'house', w: b.W, h: b.H, door, emblem: emblem || undefined, timber, dress });
  standing.push({ img: m.img, x: b.X - OX, y: b.Y - OY, foot });
  // its shadow, long and low to the right
  px(b.X + 3, foot - 1, b.W, 4, 'rgba(8,6,24,0.34)');
  px(b.X + b.W - 2, b.Y + 10, 5, b.H - 9, 'rgba(8,6,24,0.24)');
  things.push({
    y: foot - 1,
    draw: () => {
      ctx.drawImage(m.img, b.X - OX, b.Y - OY);
      if (m.chimney) {
        for (let i = 0; i < 4; i++) {
          const p = (t * 0.22 + i / 4 + b.X * 0.01) % 1;
          ctx.globalAlpha = 0.42 * (1 - p) * Math.min(1, p * 6);
          const r = 2 + Math.round(p * 4);
          px(b.X + m.chimney.x + 2 - r / 2 + p * 9 + Math.sin(p * 5 + i) * 1.5, b.Y + m.chimney.y - p * 20, r, r, areaId === 'graveyard' && bd.letter === 'F' ? '#8fc4ff' : '#c4c0cc');
        }
        ctx.globalAlpha = 1;
      }
    },
  });
  m.windows.forEach((w, i) => {
    // someone passes in front of the lamp now and then
    const f = 0.86 + 0.1 * Math.sin(t * 1.1 + w.x) + (Math.sin(t * 0.23 + w.x * 5 + b.X) > 0.985 ? -0.45 : 0);
    const X = b.X + w.x;
    const Y = b.Y + w.y;
    shine(X, Y, w.w, w.h, w.c, f);
    if (w.w >= 4 && w.h > 4) {
      shine(X + 1, Y + 1, 2, 2, '#fff0c4', f * 0.8);
      shine(X + Math.floor(w.w / 2), Y, 1, w.h, '#5a3a22');
      shine(X, Y + 3, w.w, 1, '#5a3a22');
    }
    // light falls out onto the ground below
    if (w.h > 4 && (m.windows.length < 8 || i % 6 === 0)) lamp(X + w.w / 2, foot + 2, 26, w.c, 0.5 * f);
  });
  if (door >= 0 && bd.glow) {
    const k = near(b.X + door, foot + 8);
    const pulse = 0.9 + 0.1 * Math.sin(t * 2.4 + b.X);
    lamp(b.X + door, foot + 1, 34 + k * 14, bd.glow, (0.72 + 0.28 * k) * pulse);
  }
  if (dress === 'midwinter' && m.eave && bd.glow) {
    for (let x = m.eave.x0 + 2, i = 0; x < m.eave.x1 - 1; x += 6, i++) {
      if (label && Math.abs(x - (door >= 0 ? door : b.W / 2)) < label.length * 2 + 4) continue;
      const on = Math.sin(t * 2.4 + i * 1.3) > -0.2;
      shine(b.X + x, b.Y + m.eave.y + (i % 2), 2, 2, on ? ['#ff5a66', '#ffd84f', '#66e072', '#6fe8ff'][i % 4] : '#4a4458', on ? 1 : 0.8);
    }
  }
  if (label) over.push(() => board(ctx, label, b.X + (door >= 0 ? door : b.W / 2), b.Y + m.sign, bd.glow || '#8a857a', near(b.X + b.W / 2, foot)));
}

/** A painted board with a name on it, brighter as you come up to it. */
function board(ctx: CanvasRenderingContext2D, label: string, cx: number, y: number, color: string, close: number) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `${5 * SCALE}px Silkscreen, monospace`;
  ctx.textAlign = 'center';
  const w = Math.round((ctx.measureText(label).width + 6 * SCALE) / SCALE) * SCALE;
  const x = Math.round(cx * SCALE - Math.round(camX * SCALE) - w / 2);
  const top = Math.max(0, Math.round(y * SCALE));
  const bar = (dx: number, dy: number, bw: number, bh: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + dx, top + dy, bw, bh);
  };
  bar(0, 0, w, 8 * SCALE, '#0d0911');
  bar(SCALE, SCALE, w - 2 * SCALE, 6 * SCALE, '#2a1e1e');
  bar(SCALE, SCALE, w - 2 * SCALE, SCALE, close > 0.4 ? color : '#4a3730');
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.82 + 0.18 * close;
  ctx.fillText(label, x + w / 2, top + 6 * SCALE);
  ctx.restore();
}

function bonfire(px: Px, X: number, Y: number, t: number, things: Thing[]) {
  const beat = Math.sin(t * 9) * 0.5 + Math.sin(t * 5.7) * 0.5;
  things.push({
    y: Y + 13,
    draw: () => {
      px(X - 1, Y + 12, 18, 3, 'rgba(8,6,24,0.4)');
      for (const [sx, sy] of [[0, 11], [3, 13], [7, 14], [11, 13], [14, 11]]) {
        px(X + sx - 1, Y + sy - 1, 4, 3, '#6d6880');
        px(X + sx - 1, Y + sy - 1, 4, 1, '#968fac');
      }
      px(X + 2, Y + 10, 12, 2, '#5a3d28');
      px(X + 4, Y + 9, 8, 1, '#7a5638');
    },
  });
  lamp(X + 8, Y + 6, 96 + beat * 4, '#ff9348', 1);
  lamp(X + 8, Y + 8, 40, '#ffd08a', 0.7);
  const paint: Px = (x, y, w, h, c) => shine(x, y, w, h, c);
  flames(paint, X + 2, Y + 11, 12, 17, t);
  for (let i = 0; i < 7; i++) {
    const p = (t * (0.35 + (i % 3) * 0.08) + i / 7) % 1;
    shine(X + 8 + Math.sin(t * 1.4 + i * 2.1) * (3 + p * 7), Y - 2 - p * 34, 1, 1, i % 2 ? '#ffd27a' : '#ff8a3a', (1 - p) * 0.9);
  }
  // the cat takes the warm side, unless you're standing on it
  const taken = pos.x === 9 && pos.y === 8;
  const cx = taken ? X - 14 : X + 18;
  things.push({ y: Y + 7, draw: () => cat(px, cx, Y - 3, Math.hypot(draw.x * TILE - cx, draw.y * TILE - Y) < 34, draw.x * TILE < cx, t) });
}

function well(px: Px, X: number, Y: number, t: number, snow: boolean) {
  px(X, Y + 13, 17, 3, 'rgba(8,6,24,0.36)');
  px(X + 1, Y + 6, 14, 9, '#6d6880');
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) px(X + 1 + i * 4 - (r % 2) * 2 + (r % 2 && !i ? 2 : 0), Y + 7 + r * 3, 3, 2, r % 2 ? '#7f7994' : '#8a849f');
  px(X + 3, Y + 6, 10, 4, '#0b1a24');
  px(X + 4 + Math.round(Math.sin(t * 2)), Y + 8, 5, 1, '#5fa8c8');
  px(X + 1, Y + 5, 14, 1, '#a8a2bc');
  for (const x of [1, 13]) {
    px(X + x, Y - 5, 2, 11, '#6f5037');
    px(X + x, Y - 5, 1, 11, '#94704e');
  }
  for (let i = 0; i < 5; i++) px(X - 1 + i, Y - 5 - i, 18 - i * 2, 1, i > 2 && snow ? '#e4ecfa' : i % 2 ? '#5a3d28' : '#6f5037');
  if (snow) px(X - 1, Y - 6, 18, 1, '#ccd8ec');
  px(X + 7, Y - 4, 1, 8, '#b0a890');
  px(X + 5, Y + 3, 5, 3, '#7d5a38');
}

/** The sealed gate: bars of ice across a stone arch, cold breathing out from under it. */
function sealed(px: Px, X: number, Y: number, t: number) {
  px(X - 3, Y - 4, 22, 20, '#565d78');
  px(X - 3, Y - 4, 22, 2, '#dbe8fa');
  px(X, Y, 16, 16, '#0c1c2c');
  for (const b of [1, 5, 9, 13]) {
    px(X + b, Y, 2, 16, '#8fd4f0');
    px(X + b, Y, 1, 16, '#dff6ff');
  }
  px(X, Y + 5, 16, 1, '#6fb4d4');
  for (let i = 0; i < 4; i++) {
    const p = (t * 0.25 + i / 4) % 1;
    shine(X + 2 + i * 4 + Math.sin(t + i) * 2, Y - 3 - p * 14, 2, 1, '#dff6ff', 0.45 * (1 - p));
  }
}

function obelisk(px: Px, t: number, things: Thing[], snow: boolean) {
  const L = box('L');
  const X = L.X;
  const foot = L.Y + L.H;
  things.push({
    y: foot - 2,
    draw: () => {
      px(X + 1, foot - 2, 17, 3, 'rgba(8,6,24,0.36)');
      px(X, foot - 5, 16, 4, '#5c5672');
      px(X, foot - 5, 16, 1, snow ? '#e4ecfa' : '#8a839f');
      px(X + 2, foot - 8, 12, 3, '#6b6482');
      for (let y = L.Y - 10; y < foot - 8; y++) {
        const half = 2 + Math.round(((y - L.Y + 10) / (L.H + 2)) * 3);
        px(X + 8 - half, y, half * 2, 1, '#6b6482');
        px(X + 8 - half, y, 1, 1, '#a59dbd');
        px(X + 8 + half - 2, y, 2, 1, '#454059');
      }
      px(X + 7, L.Y - 13, 2, 3, snow ? '#f1f6ff' : '#a59dbd');
    },
  });
  for (let i = 0; i < 4; i++) shine(X + 7 - (i % 2), L.Y - 4 + i * 5, 2 + (i % 2), 2, '#ffd05e', 0.55 + 0.4 * Math.sin(t * 2.2 - i * 0.9));
  lamp(X + 8, L.Y + 6, 34, '#ffc94e', 0.5 + 0.1 * Math.sin(t * 2.2));
}

/** Indoors: a dim room, lit by its fire and window, with dust rather than fog. */
const INDOORS = { ...groundFor(''), tint: 'rgba(14, 8, 24, 0.22)', fog: '255, 200, 150' };

/** Each place's own air: leaves in the woods, wisps over the graves, plague haze in the cloister. */
function weather(ctx: CanvasRenderingContext2D, px: Px, W: number, H: number, t: number) {
  if (areaId === 'kennels') {
    for (let i = 0; i < 14; i++) {
      const p = (t * (0.05 + (i % 4) * 0.012) + i / 14) % 1;
      const x = ((i * 47) % W) + Math.sin(t * 1.5 + i) * 10 + p * 30;
      ctx.globalAlpha = 0.7 * Math.min(1, (1 - p) * 4);
      px(x % W, p * H, 2, 1, i % 3 ? '#7a5a2a' : '#a8894a');
    }
  } else if (areaId === 'graveyard' || areaId === 'chapel') {
    for (let i = 0; i < 5; i++) {
      const p = (t * 0.07 + i / 5) % 1;
      const x = ((i * 89 + 40) % W) + Math.sin(t * 0.9 + i * 2) * 14;
      const y = H * (0.25 + ((i * 37) % 60) / 100) - p * 30;
      ctx.globalAlpha = 0.35 * Math.sin(p * Math.PI);
      px(x, y, 2, 2, '#bfefff');
      ctx.globalAlpha = 0.12 * Math.sin(p * Math.PI);
      px(x - 2, y - 2, 6, 6, '#9fe8ff');
    }
  } else if (areaId === 'cloister') {
    for (let i = 0; i < 6; i++) {
      const s = t * 0.03 + i * 0.37;
      const x = ((s % 1.4) - 0.2) * W;
      const y = H * ((i * 0.17 + 0.1) % 1);
      const r = 30 + (i % 3) * 12;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(130, 200, 90, 0.08)');
      g.addColorStop(1, 'rgba(130, 200, 90, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  ctx.globalAlpha = 1;
}

/** Each outdoor area's still ground, painted once. */
let groundCache: { key: string; canvas: HTMLCanvasElement } | null = null;
onCanvasReset(() => (groundCache = null));
/** Light sources found while drawing this frame: windows, doors, fires. */
let lights: Light[] = [];

function renderOutside(ctx: CanvasRenderingContext2D, px: Px, t: number) {
  const C = cols();
  const R = rows();
  const map = area().map;
  // Dressed for the season: leaves for the Harvest Feast, snow for Midwinter.
  const dress = seasonDress(centralDate());
  setDress(dress);
  const g = groundFor(areaId);
  lights = [];
  // ground: grass, cobbles, shores and the fence, from the cache
  const groundKey = `${areaId}:${dress ?? ''}`;
  if (groundCache?.key !== groundKey) {
    const canvas = document.createElement('canvas');
    canvas.width = C * TILE;
    canvas.height = R * TILE;
    paintGround(canvas.getContext('2d')!, map, (c) => c === ':' || Boolean(area().doors[c]) || EXIT_KEYS.includes(c), g);
    groundCache = { key: groundKey, canvas };
  }
  ctx.drawImage(groundCache.canvas, 0, 0);
  // the water moves: slow ripples, and the moon glinting now and then
  for (let y = 0; y < R; y++) {
    for (let x = 0; x < C; x++) {
      if (map[y][x] !== '~') continue;
      const X = x * TILE;
      const Y = y * TILE;
      const w = Math.sin(t * 1.4 + x * 0.9 + y * 1.7);
      ctx.globalAlpha = 0.5 + 0.3 * w;
      px(X + 4 + Math.round(w * 2), Y + 6, 5, 1, '#1f4a63');
      px(X + 8 - Math.round(w * 2), Y + 11, 4, 1, '#1a3f55');
      ctx.globalAlpha = 1;
      if (Math.sin(t * 2.3 + hash(x, y) * 40) > 0.96) px(X + 3 + Math.floor(hash(x, y, 1) * 9), Y + 8, 2, 1, '#cfe8ff');
    }
  }
  // roads at the edges: a faint arrow, so it's clear the world goes on
  for (let y = 0; y < R; y++) {
    for (let x = 0; x < C; x++) {
      const c = map[y][x];
      if (!EXIT_KEYS.includes(c)) continue;
      const X = x * TILE + 8;
      const Y = y * TILE + 8;
      ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t * 3);
      const col = '#c9c3b2';
      if (c === '>') { px(X - 2, Y - 3, 2, 6, col); px(X, Y - 2, 2, 4, col); px(X + 2, Y - 1, 2, 2, col); }
      if (c === '<') { px(X + 2, Y - 3, 2, 6, col); px(X, Y - 2, 2, 4, col); px(X - 2, Y - 1, 2, 2, col); }
      if (c === '^') { px(X - 3, Y + 2, 6, 2, col); px(X - 2, Y, 4, 2, col); px(X - 1, Y - 2, 2, 2, col); }
      if (c === '_') { px(X - 3, Y - 2, 6, 2, col); px(X - 2, Y, 4, 2, col); px(X - 1, Y + 2, 2, 2, col); }
      ctx.globalAlpha = 1;
    }
  }

  // fence, trees, graves, bonfire, the well
  for (let y = 0; y < R; y++) {
    for (let x = 0; x < C; x++) {
      const c = map[y][x];
      const X = x * TILE;
      const Y = y * TILE;
      const epitaph = areaId === 'graveyard' && EPITAPHS[c];
      if (c === 'T') {
        tree(px, X, Y, x, y, g, t);
      } else if ((c === '+' && !area().farm) || epitaph) {
        const unread = Boolean(epitaph) && !meta.epitaphs.includes(c);
        if (unread) {
          // unread epitaphs glow faintly
          ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2 + x);
          px(X + 2, Y + 1, 12, 14, '#9fe8ff');
          ctx.globalAlpha = 1;
          lights.push({ x: X + 8, y: Y + 8, r: 20, color: '#9fe8ff', a: 0.12 + 0.06 * Math.sin(t * 2 + x) });
        }
        grave(px, X, Y, x, y, unread);
      } else if (c === 'W') {
        lights.push({ x: X + 8, y: Y + 8, r: 60 + Math.sin(t * 9) * 3, color: '#ff8a3a', a: 0.32 });
        const f = Math.sin(t * 9) > 0 ? 1 : 0;
        const glow = ctx.createRadialGradient(X + 8, Y + 8, 2, X + 8, Y + 8, 40);
        glow.addColorStop(0, 'rgba(255,140,60,0.35)');
        glow.addColorStop(1, 'rgba(255,140,60,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(X - 32, Y - 32, 80, 80);
        px(X + 3, Y + 12, 10, 2, '#4a3a2a');
        px(X + 5, Y + 6 - f, 6, 6 + f, '#ff8a2a');
        px(X + 6, Y + 8, 4, 4, '#f2c14e');
        px(X + 7, Y + 4 - f, 2, 3, '#ff8a2a');
      } else if (c === '@') {
        px(X + 1, Y + 14, 14, 2, 'rgba(0,0,0,0.35)');
        px(X + 2, Y + 5, 12, 10, '#4b4259');
        for (let i = 0; i < 3; i++) px(X + 2, Y + 7 + i * 3, 12, 1, '#3a3346');
        px(X + 2, Y + 5, 12, 1, '#6b6680');
        px(X + 4, Y + 7, 8, 6, '#0b1a24');
        ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 2);
        px(X + 5, Y + 9, 6, 1, '#1f4a63');
        ctx.globalAlpha = 1;
        px(X + 2, Y + 1, 1, 5, '#3a2818');
        px(X + 13, Y + 1, 1, 5, '#3a2818');
        px(X + 2, Y + 1, 12, 1, '#3a2818');
        px(X + 7, Y + 2, 1, 4, '#8a857a');
        sign(ctx, 'WELL', X + 8, Y - 1, '#9fe8ff');
      } else if (c === 's' && areaId === 'graveyard') {
        px(X, Y + 1, TILE, 15, '#1f4a63');
        for (const bx of [2, 6, 10, 14]) px(X + bx - 1, Y, 2, 16, '#9fe8ff');
        ctx.globalAlpha = 0.3 + 0.2 * Math.sin(t * 1.5);
        px(X - 4, Y - 6, TILE + 8, 6, '#9fe8ff');
        ctx.globalAlpha = 1;
      }
    }
  }

  // buildings
  for (const b of area().buildings ?? []) building(ctx, px, b, t);
  if (areaId === 'graveyard') graveyardDetails(ctx, px, t);

  // someone inside has something for you: show their mark over the door
  if (hooks.storyOpen()) {
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < C; x++) {
        const door = area().doors[map[y][x]];
        if (!door || !('interior' in door)) continue;
        const marks = (AREAS[door.interior].npcs ?? []).filter((n) => hooks.npcPresent(n.id)).map((n) => hooks.npcMarker(n.id));
        const mark = marks.includes('?') ? '?' : marks.includes('!') ? '!' : '';
        if (mark) questMark(px, x * TILE, y * TILE - 20, mark, t);
      }
    }
    // the dungeon of a quest you've taken
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < C; x++) {
        const door = area().doors[map[y][x]];
        if (door && 'dungeon' in door && hooks.questDoor?.(door.dungeon) && !(map[y - 1]?.[x] === map[y][x])) questMark(px, x * TILE, y * TILE - 20, '!', t);
      }
    }
    // and the roads that lead toward it (or back to whoever is waiting to hear)
    const roads = questRoads();
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < C; x++) {
        const c = map[y][x];
        if (roads.has(c)) roadArrow(px, x * TILE, y * TILE, c, t);
      }
    }
  }
}

/** An outdoor area holding somewhere the story wants you: a taken quest's dungeon, or someone to report to. */
function questHere(id: string): boolean {
  const a = AREAS[id];
  if (!a || a.interior) return false;
  return Object.values(a.doors).some(
    (d) =>
      ('dungeon' in d && hooks.questDoor?.(d.dungeon)) ||
      ('interior' in d && (AREAS[d.interior]?.npcs ?? []).some((n) => hooks.npcPresent(n.id) && hooks.npcMarker(n.id) === '?')),
  );
}

/** The exits from here that start the shortest walk to the nearest place the story wants you. */
function questRoads(): Set<string> {
  const out = new Set<string>();
  if (questHere(areaId)) return out;
  const first = new Map<string, string>();
  const queue: string[] = [];
  for (const [c, ex] of Object.entries(area().exits ?? {})) {
    if (!first.has(ex.to)) {
      first.set(ex.to, c);
      queue.push(ex.to);
    }
  }
  let found = -1;
  for (let i = 0, depth = 0, edge = queue.length; i < queue.length; i++) {
    if (i === edge) {
      depth++;
      edge = queue.length;
    }
    if (found >= 0 && depth > found) break;
    const id = queue[i];
    if (questHere(id)) {
      found = depth;
      out.add(first.get(id)!);
      continue;
    }
    for (const ex of Object.values(AREAS[id]?.exits ?? {})) {
      if (ex.to === areaId || first.has(ex.to) || (hooks.areaOpen && !hooks.areaOpen(ex.to))) continue;
      first.set(ex.to, first.get(id)!);
      queue.push(ex.to);
    }
  }
  return out;
}

/** A gold chevron at the edge of the map, bobbing toward the way to go. */
function roadArrow(px: Px, X: number, Y: number, c: string, t: number) {
  const bob = Math.round(Math.sin(t * 5) * 2);
  const [dx, dy] = c === '<' ? [-1, 0] : c === '>' ? [1, 0] : c === '^' ? [0, -1] : [0, 1];
  const cx = X + 7 + dx * bob;
  const cy = Y + 7 + dy * bob;
  const color = '#f2c14e';
  px(cx - 2, cy - 2, 6, 6, 'rgba(7,4,11,0.55)');
  for (let i = 0; i < 3; i++) {
    // a chevron: two arms meeting at the tip
    if (dx) {
      px(cx + dx * (1 - i), cy - i, 2, 1, color);
      px(cx + dx * (1 - i), cy + i + 1, 2, 1, color);
    } else {
      px(cx - i, cy + dy * (1 - i), 1, 2, color);
      px(cx + i + 1, cy + dy * (1 - i), 1, 2, color);
    }
  }
}

function questMark(px: Px, X: number, Y: number, mark: string, t: number) {
  const my = Y + Math.sin(t * 4) * 1.5;
  const color = mark === '?' ? '#9fe8ff' : '#f2c14e';
  px(X + 6, my - 1, 4, 10, 'rgba(7,4,11,0.7)');
  px(X + 7, my, 2, 5, color);
  px(X + 7, my + 6, 2, 2, color);
  if (mark === '?') {
    px(X + 6, my, 4, 1, color);
    px(X + 9, my + 1, 1, 2, color);
  }
}

function box(letter: string) {
  const map = area().map;
  let x0 = cols(), y0 = rows(), x1 = 0, y1 = 0;
  for (let y = 0; y < rows(); y++) for (let x = 0; x < cols(); x++) if (map[y][x] === letter) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return { X: x0 * TILE, Y: y0 * TILE, W: (x1 - x0 + 1) * TILE, H: (y1 - y0 + 1) * TILE };
}

function building(ctx: CanvasRenderingContext2D, px: Px, bd: Building, t: number) {
  const b = box(bd.letter);
  // A building made of several separate blocks (houses dotted about): draw each one.
  const parts = blocks(bd.letter);
  if (parts.length > 1) {
    for (const p of parts) drawBlock(ctx, px, bd, p, t);
  } else drawBlock(ctx, px, bd, b, t);
}

/** Connected groups of a building's tiles, for letters used by more than one house. */
function blocks(letter: string) {
  const map = area().map;
  const seen = new Set<number>();
  const out: { X: number; Y: number; W: number; H: number }[] = [];
  for (let y = 0; y < rows(); y++) for (let x = 0; x < cols(); x++) {
    if (map[y][x] !== letter || seen.has(y * 100 + x)) continue;
    let x0 = x, y0 = y, x1 = x, y1 = y;
    const stack = [[x, y]];
    seen.add(y * 100 + x);
    while (stack.length) {
      const [cx, cy] = stack.pop()!;
      x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (at(nx, ny) === letter && !seen.has(ny * 100 + nx)) {
          seen.add(ny * 100 + nx);
          stack.push([nx, ny]);
        }
      }
    }
    out.push({ X: x0 * TILE, Y: y0 * TILE, W: (x1 - x0 + 1) * TILE, H: (y1 - y0 + 1) * TILE });
  }
  return out;
}

function drawBlock(ctx: CanvasRenderingContext2D, px: Px, bd: Building, b: { X: number; Y: number; W: number; H: number }, t: number) {
  const kind = bd.kind ?? 'house';
  // The doorway is drawn right over the building's door tile, so you walk straight into it.
  const doorCol = doorUnder(bd.letter, b);
  const dx = doorCol >= 0 ? doorCol * TILE + 4 : b.X + b.W / 2 - 4;
  // Every building sits in its own shadow, cast down and to the right.
  px(b.X + 4, b.Y + b.H - 1, b.W - 2, 3, 'rgba(0,0,0,0.4)');
  px(b.X + b.W - 2, b.Y + 12, 3, b.H - 11, 'rgba(0,0,0,0.28)');
  const door = (glow: string) => {
    if (!glow) {
      px(dx, b.Y + b.H - 10, 8, 10, darken(bd.wall, 14));
      px(dx + 1, b.Y + b.H - 9, 6, 9, '#141119');
      return;
    }
    const pulse = 0.6 + 0.4 * Math.sin(t * 2.4 + b.X);
    ctx.globalAlpha = pulse * 0.8;
    px(dx - 2, b.Y + b.H - 13, 12, 13, glow);
    ctx.globalAlpha = 1;
    // a stone frame and lintel, the dark doorway, and light spilling out onto the path
    px(dx - 1, b.Y + b.H - 12, 10, 12, lighten(bd.wall, 22));
    px(dx - 1, b.Y + b.H - 12, 10, 1, lighten(bd.wall, 40));
    px(dx, b.Y + b.H - 11, 8, 11, '#07040b');
    ctx.globalAlpha = 0.35 * pulse;
    px(dx + 1, b.Y + b.H - 3, 6, 3, glow);
    ctx.globalAlpha = 1;
    lights.push({ x: dx + 4, y: b.Y + b.H, r: 30, color: glow, a: 0.2 + 0.08 * pulse });
  };
  /** A lit window: frame, glass, cross-bars, sill, and a pool of light below. */
  const window_ = (wx: number, wy: number) => {
    const f = 0.75 + 0.25 * Math.sin(t * 1.1 + wx * 0.3);
    px(wx - 1, wy - 1, 7, 6, '#1a1520');
    ctx.globalAlpha = f;
    px(wx, wy, 5, 4, '#f2c14e');
    px(wx, wy, 2, 2, '#ffe39a');
    ctx.globalAlpha = 1;
    px(wx + 2, wy, 1, 4, '#5a3a1a');
    px(wx, wy + 2, 5, 1, '#5a3a1a');
    px(wx - 1, wy + 4, 7, 1, lighten(bd.wall, 25));
    lights.push({ x: wx + 2, y: wy + 3, r: 22, color: '#f2b04e', a: 0.16 * f });
  };
  if (kind === 'lid') {
    // The Warden's lid: a great stone disc carved with a bell, pushed a little aside,
    // and the plague light leaking up through the gap.
    const cx = b.X + b.W / 2;
    const cy = b.Y + b.H / 2 + 2;
    const r = Math.min(b.W, b.H) / 2 - 2;
    const disc = (ox: number, oy: number, rad: number, c: string) => {
      for (let dy = -rad; dy <= rad; dy++) {
        const w = Math.round(Math.sqrt(rad * rad - dy * dy));
        px(ox - w, oy + dy, w * 2, 1, c);
      }
    };
    disc(cx, cy + 1, r + 1, '#07040b');
    const glow = 0.5 + 0.3 * Math.sin(t * 1.8);
    ctx.globalAlpha = glow;
    disc(cx - 5, cy + 1, r - 3, bd.glow);
    ctx.globalAlpha = 1;
    disc(cx + 3, cy + 1, r, darken(bd.wall, 18));
    disc(cx + 3, cy, r, bd.wall);
    disc(cx + 3, cy - 1, r - 2, lighten(bd.wall, 14));
    disc(cx + 3, cy, r - 4, bd.wall);
    // the carved bell
    px(cx + 1, cy - 6, 4, 2, darken(bd.wall, 22));
    px(cx, cy - 4, 6, 4, darken(bd.wall, 22));
    px(cx - 1, cy, 8, 2, darken(bd.wall, 22));
    px(cx + 2, cy + 2, 2, 2, darken(bd.wall, 22));
    // a crack across it, glowing
    ctx.globalAlpha = glow;
    for (let i = 0; i < 7; i++) px(cx - 6 + i * 2, cy + 4 - (i % 3), 2, 1, bd.glow);
    ctx.globalAlpha = 1;
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.3 + i / 3) % 1;
      ctx.globalAlpha = 0.5 * (1 - p);
      px(cx - r + 2 + i * 3 + Math.sin(p * 6 + i) * 2, cy - p * 18, 2, 2, bd.glow);
    }
    ctx.globalAlpha = 1;
    lights.push({ x: cx - r, y: cy, r: 26, color: bd.glow, a: 0.1 * glow + 0.05 });
  } else if (kind === 'stairs') {
    // a stone arch over steps going down into the light
    px(b.X + 2, b.Y + 4, b.W - 4, b.H - 4, bd.wall);
    px(b.X + 4, b.Y + 2, b.W - 8, 2, bd.wall);
    for (let y = b.Y + 7, r = 0; y < b.Y + b.H; y += 4, r++) {
      px(b.X + 2, y, 4, 1, darken(bd.wall, 12));
      px(b.X + b.W - 6, y, 4, 1, darken(bd.wall, 12));
    }
    px(b.X + 2, b.Y + 4, 1, b.H - 4, lighten(bd.wall, 14));
    px(b.X + 4, b.Y + 2, b.W - 8, 1, lighten(bd.wall, 20));
    px(b.X + 6, b.Y + 8, b.W - 12, b.H - 8, '#07040b');
    const deep = b.H - 10;
    for (let i = 0; i * 4 < deep; i++) {
      const c = lighten('#1c1823', Math.max(0, 22 - i * 5));
      px(b.X + 6, b.Y + 9 + i * 4, b.W - 12, 3, c);
      px(b.X + 6, b.Y + 9 + i * 4, b.W - 12, 1, lighten(c, 12));
    }
    const a = 0.18 + 0.1 * Math.sin(t * 2);
    ctx.globalAlpha = a;
    px(b.X + 6, b.Y + b.H - 8, b.W - 12, 8, bd.glow);
    ctx.globalAlpha = a * 0.5;
    px(b.X + 6, b.Y + b.H - 14, b.W - 12, 6, bd.glow);
    ctx.globalAlpha = 1;
    lights.push({ x: b.X + b.W / 2, y: b.Y + b.H - 4, r: 28, color: bd.glow, a: 0.16 + 0.06 * Math.sin(t * 2) });
  } else if (kind === 'mine') {
    px(b.X + 2, b.Y + 6, b.W - 4, b.H - 6, '#2a2018');
    px(b.X + 4, b.Y + 4, 3, b.H - 4, bd.roof);
    px(b.X + b.W - 7, b.Y + 4, 3, b.H - 4, bd.roof);
    px(b.X + 2, b.Y + 3, b.W - 4, 3, bd.roof);
    px(b.X + 8, b.Y + 10, b.W - 16, b.H - 10, '#07040b');
    px(b.X + 6, b.Y + 13, b.W - 12, 1, '#8a857a');
    px(b.X + 6, b.Y + 19, b.W - 12, 1, '#8a857a');
    lights.push({ x: b.X + b.W / 2, y: b.Y + b.H - 4, r: 26, color: bd.glow, a: 0.14 });
  } else if (kind === 'tower') {
    px(b.X + 6, b.Y + 6, b.W - 12, b.H - 6, bd.wall);
    for (let i = 0; i < 3; i++) px(b.X + 6 + i * 6, b.Y + 2, 4, 4, bd.wall);
    for (let y = b.Y + 10, r = 0; y < b.Y + b.H; y += 6, r++) {
      px(b.X + 6, y, b.W - 12, 1, 'rgba(0,0,0,0.25)');
      for (let x = b.X + 6 + (r % 2 ? 4 : 8); x < b.X + b.W - 6; x += 8) px(x, y - 5, 1, 5, 'rgba(0,0,0,0.18)');
    }
    px(b.X + 6, b.Y + 6, 1, b.H - 6, lighten(bd.wall, 12));
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 1.3);
    px(b.X + b.W / 2 - 1, b.Y + 14, 3, 5, bd.glow);
    ctx.globalAlpha = 1;
    door(bd.glow);
  } else if (kind === 'chapel') {
    px(b.X + 2, b.Y + 10, b.W - 4, b.H - 10, bd.wall);
    // a broken roof, open to the sky on one side
    for (let i = 0; i < 9; i++) px(b.X + i * 2, b.Y + 10 - i, b.W / 2 - i * 2 + 6, 1, bd.roof);
    px(b.X + b.W - 18, b.Y + 4, 2, 6, bd.roof);
    // bare rafters where the roof fell in
    for (let k = 0; k < 3; k++) {
      const rx = b.X + b.W / 2 + 8 + k * 8;
      for (let i = 0; i < 6; i++) px(rx - i, b.Y + 9 - i, 1, 1, darken(bd.roof, 6));
    }
    // tall pointed windows either side, glowing faintly
    for (const wx of [b.X + 8, b.X + b.W - 12]) {
      px(wx, b.Y + 16, 4, 8, '#141119');
      px(wx + 1, b.Y + 15, 2, 1, '#141119');
      ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 1.3 + wx);
      px(wx + 1, b.Y + 17, 2, 6, bd.glow);
      ctx.globalAlpha = 1;
    }
    // the cross on the gable
    px(b.X + b.W / 2 - 1, b.Y - 4, 2, 9, '#c9c3b2');
    px(b.X + b.W / 2 - 4, b.Y - 1, 8, 2, '#c9c3b2');
    // a round window, glowing cold
    for (let y = b.Y + 14, r = 0; y < b.Y + b.H; y += 5, r++) px(b.X + 2, y, b.W - 4, 1, darken(bd.wall, 10));
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 1.7);
    px(b.X + b.W / 2 - 3, b.Y + 16, 6, 6, bd.glow);
    ctx.globalAlpha = 1;
    px(b.X + b.W / 2, b.Y + 16, 1, 6, darken(bd.wall, 25));
    px(b.X + b.W / 2 - 3, b.Y + 18, 6, 1, darken(bd.wall, 25));
    lights.push({ x: b.X + b.W / 2, y: b.Y + 19, r: 26, color: bd.glow, a: 0.14 });
    door(bd.glow);
  } else if (kind === 'ruin') {
    px(b.X + 2, b.Y + 8, b.W - 4, b.H - 8, bd.wall);
    for (let i = 0; i < 6; i++) px(b.X + i * 2, b.Y + 8 - i, b.W - i * 4 - 10, 1, bd.roof);
    px(b.X + b.W - 10, b.Y + 9, 6, 4, '#07040b');
    door(bd.glow);
  } else {
    // walls of laid stone, darker under the eaves
    px(b.X + 2, b.Y + 8, b.W - 4, b.H - 8, bd.wall);
    const joint = darken(bd.wall, 12);
    for (let y = b.Y + 13, r = 0; y < b.Y + b.H; y += 4, r++) {
      px(b.X + 2, y, b.W - 4, 1, joint);
      for (let x = b.X + 2 + (r % 2 ? 3 : 7); x < b.X + b.W - 2; x += 8) px(x, y - 3, 1, 3, joint);
    }
    px(b.X + 2, b.Y + 10, b.W - 4, 2, darken(bd.wall, 20));
    px(b.X + 2, b.Y + 8, 1, b.H - 8, lighten(bd.wall, 10));
    // a chimney on homes people live in, with smoke
    if (bd.glow && b.W >= 48) {
      const cx = b.X + 10;
      px(cx, b.Y - 2, 4, 7, darken(bd.wall, 8));
      px(cx - 1, b.Y - 3, 6, 1, lighten(bd.wall, 12));
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.35 + i / 3 + b.X * 0.01) % 1;
        ctx.globalAlpha = 0.3 * (1 - p);
        px(cx + Math.sin(p * 5 + i) * 2, b.Y - 5 - p * 14, 3, 3, '#8a857a');
      }
      ctx.globalAlpha = 1;
    }
    // a pitched roof of shingles, lit along the ridge and the left-hand slope
    for (let i = 0; i < 8; i++) {
      const w = b.W - i * 4;
      px(b.X + i * 2, b.Y + 8 - i, w, 1, i % 2 ? darken(bd.roof, 12) : bd.roof);
      px(b.X + i * 2, b.Y + 8 - i, 2, 1, lighten(bd.roof, 22));
      px(b.X + i * 2 + w - 2, b.Y + 8 - i, 2, 1, darken(bd.roof, 22));
    }
    px(b.X + 16, b.Y + 1, b.W - 32, 1, lighten(bd.roof, 28));
    px(b.X - 1, b.Y + 8, b.W + 2, 2, darken(bd.roof, 18));
    px(b.X - 1, b.Y + 8, b.W + 2, 1, lighten(bd.roof, 8));
    if (currentDress() === 'midwinter') {
      // snow along the ridge and down the slopes, icicles under the eave, and coloured lights
      for (let i = 4; i < 8; i++) px(b.X + i * 2 + 1, b.Y + 8 - i, b.W - i * 4 - 2, 1, i === 7 ? '#e8eef6' : '#c9d4e2');
      px(b.X - 1, b.Y + 7, b.W + 2, 1, '#dde4ec');
      for (let x = b.X + 1; x < b.X + b.W - 1; x += 4) px(x, b.Y + 10, 1, 1 + ((x * 7) % 3), '#c9e6f6');
      for (let x = b.X + 3, i = 0; x < b.X + b.W - 2; x += 6, i++) {
        const on = Math.sin(t * 2.4 + i * 1.3) > -0.2;
        px(x, b.Y + 10, 2, 2, on ? ['#ff4d5a', '#ffd23f', '#5fd36a', '#5fe3ff'][i % 4] : '#3a3346');
      }
    }
    // lit windows on homes people live in
    if (bd.glow && b.W >= 48) {
      window_(b.X + 6, b.Y + 14);
      window_(b.X + b.W - 11, b.Y + 14);
    }
    door(bd.glow);
    // a pumpkin and a gourd on the step of every lit home, for the Harvest Feast
    if (currentDress() === 'harvest' && bd.glow) {
      const kx = dx - 9;
      const ky = b.Y + b.H - 6;
      px(kx, ky + 1, 7, 4, '#c96a1e');
      px(kx + 1, ky, 5, 6, '#c96a1e');
      px(kx + 3, ky + 1, 1, 4, '#a8541a');
      px(kx + 3, ky - 2, 1, 2, '#3d5a2a');
      px(kx - 5, ky + 2, 4, 4, '#e8c25a');
      px(kx - 4, ky + 1, 2, 1, '#5f8a3a');
    }
    // a lantern by the door
    if (bd.glow) {
      const f = 0.7 + 0.3 * Math.sin(t * 7 + b.X);
      px(dx + 10, b.Y + b.H - 13, 1, 2, '#2a2433');
      px(dx + 9, b.Y + b.H - 11, 3, 3, '#3a2818');
      ctx.globalAlpha = f;
      px(dx + 10, b.Y + b.H - 10, 1, 1, '#ffd23f');
      ctx.globalAlpha = 1;
      lights.push({ x: dx + 10, y: b.Y + b.H - 9, r: 18, color: '#ffb35a', a: 0.18 * f });
    }
  }
  const label = bd.label?.();
  if (label) sign(ctx, label, b.X + b.W / 2, b.Y - 1, bd.glow || '#8a857a');
}

/** The column of a building's door: its lower-case letter in the row just below it, or -1. */
function doorUnder(letter: string, b: { X: number; Y: number; W: number; H: number }): number {
  const row = area().map[(b.Y + b.H) / TILE];
  if (!row) return -1;
  for (let x = b.X / TILE; x < (b.X + b.W) / TILE; x++) if (row[x] === letter.toLowerCase()) return x;
  // (the Endless stair's door goes by another letter)
  if (newLook()) for (let x = b.X / TILE; x < (b.X + b.W) / TILE; x++) if (area().doors[row[x]]) return x;
  return -1;
}

/** The graveyard's own touches: a cloak by the Wardrobe, forge smoke, the Ossuary skull, the Hall crown, the obelisk. */
function graveyardDetails(ctx: CanvasRenderingContext2D, px: Px, t: number) {
  const rb = box('R');
  const cloak = LOOK_BY_ID[outfitFor(meta.hero).look]?.cloak ?? { p: '#3b4f7d', P: '#22304f' };
  px(rb.X + 12, rb.Y + 12, 6, 1, '#a8894a');
  px(rb.X + 13, rb.Y + 13, 4, 6, cloak.p);
  px(rb.X + 15, rb.Y + 13, 2, 6, cloak.P);
  const f = box('F');
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.6 + i / 3) % 1;
    ctx.globalAlpha = 0.5 * (1 - p);
    px(f.X + f.W - 8 + Math.sin(p * 6 + i) * 2, f.Y + 4 - p * 14, 3, 3, '#7fb4ff');
  }
  ctx.globalAlpha = 1;
  const o = box('O');
  // a skull over the door, on the gable
  const sx = o.X + o.W / 2 - 3;
  px(sx, o.Y + 2, 6, 5, '#e8dcc4');
  px(sx + 1, o.Y + 4, 1, 1, '#07040b');
  px(sx + 4, o.Y + 4, 1, 1, '#07040b');
  px(sx + 2, o.Y + 7, 2, 1, '#c9c3b2');
  const hb = box('H');
  // a crown on the gable
  const cx = hb.X + hb.W / 2 - 4;
  px(cx, hb.Y + 5, 7, 2, '#f2c14e');
  px(cx, hb.Y + 3, 1, 2, '#f2c14e');
  px(cx + 3, hb.Y + 3, 1, 2, '#f2c14e');
  px(cx + 6, hb.Y + 3, 1, 2, '#f2c14e');
  // chimney smoke from Mortimer's cottage: the kettle is always on
  const mb = box('M');
  px(mb.X + mb.W - 12, mb.Y + 1, 3, 5, '#3a2818');
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.4 + i / 3) % 1;
    ctx.globalAlpha = 0.4 * (1 - p);
    px(mb.X + mb.W - 12 + Math.sin(p * 5 + i) * 2, mb.Y - p * 12, 3, 3, '#8a857a');
  }
  ctx.globalAlpha = 1;
  const L = box('L');
  px(L.X + 4, L.Y + 4, 8, L.H - 6, '#4b4259');
  px(L.X + 6, L.Y, 4, 4, '#4b4259');
  px(L.X + 2, L.Y + L.H - 3, 12, 3, '#3a3346');
  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3);
  px(L.X + 7, L.Y + 8, 2, 10, '#f2c14e');
  ctx.globalAlpha = 1;
  sign(ctx, 'RANKS', L.X + L.W / 2, L.Y - 1, '#f2c14e');
  sign(ctx, 'ISLE', 1.5 * TILE, 4 * TILE - 1, '#9fe8ff');
}

function renderInside(ctx: CanvasRenderingContext2D, px: Px, t: number) {
  const C = cols();
  const R = rows();
  const map = area().map;
  const floor = area().floor ?? '#2a2433';
  // Inside an isle house: its own wallpaper and floor, if it has been dressed.
  const dressed = areaId === 'home' && room ? shownHomes(isleData())[room] ?? {} : null;
  const wallLook = dressed?.wall ? lookOf('wall', dressed.wall) : null;
  const floorLook = dressed?.floor ? lookOf('floor', dressed.floor) : null;
  lights = [];
  // one window in the back wall, looking out on the night
  const win = [Math.floor(C / 2) - 2, Math.floor(C / 2) + 2].find((x) => map[1]?.[x] === '.') ?? -1;
  for (let y = 0; y < R; y++) {
    for (let x = 0; x < C; x++) {
      const c = map[y][x];
      const X = x * TILE;
      const Y = y * TILE;
      if (c === '#' && y === 0 && wallLook) {
        drawWallTile(px, wallLook, x, X, Y, t);
        if (x === win) {
          px(X + 3, Y + 1, 10, 9, '#3a2818');
          px(X + 4, Y + 2, 8, 7, '#0d1a2a');
          px(X + 9, Y + 3, 2, 2, '#e8e2c8');
          px(X + 7, Y + 2, 1, 7, '#3a2818');
          px(X + 4, Y + 5, 8, 1, '#3a2818');
          px(X + 3, Y + 10, 10, 1, '#5a4030');
          lights.push({ x: X + 8, y: Y + 14, r: 22, color: '#7fa0d8', a: 0.08 });
        }
      } else if (c === '#' && y === 0) {
        // the back wall: dark planks above, panelling below, a skirting board
        px(X, Y, TILE, TILE, '#2a2230');
        for (let i = 0; i < TILE; i += 4) px(X + i, Y, 1, 8, '#211a27');
        px(X, Y, TILE, 2, '#1a1420');
        px(X, Y + 8, TILE, 1, '#3a3044');
        px(X, Y + 9, TILE, 5, '#30283a');
        px(X + 1, Y + 10, 6, 3, '#2a2233');
        px(X + 9, Y + 10, 6, 3, '#2a2233');
        px(X, Y + 14, TILE, 2, '#141119');
        if (x === win) {
          px(X + 3, Y + 1, 10, 9, '#3a2818');
          px(X + 4, Y + 2, 8, 7, '#0d1a2a');
          px(X + 9, Y + 3, 2, 2, '#e8e2c8');
          px(X + 5, Y + 6, 1, 1, '#9fb4d8');
          px(X + 7, Y + 2, 1, 7, '#3a2818');
          px(X + 4, Y + 5, 8, 1, '#3a2818');
          px(X + 3, Y + 10, 10, 1, '#5a4030');
          lights.push({ x: X + 8, y: Y + 14, r: 22, color: '#7fa0d8', a: 0.08 });
        }
      } else if (c === '#') {
        px(X, Y, TILE, TILE, '#141119');
        if (y === R - 1) px(X, Y, TILE, 2, '#241f2c');
        // a corner post where the side walls meet the floor
        if (y > 0 && y < R - 1) px(x === 0 ? X + TILE - 2 : X, Y, 2, TILE, '#221b28');
      } else if (floorLook) {
        drawFloorTile(px, floorLook, floor, x, y, X, Y);
      } else {
        // floorboards: long planks, each its own shade, ends staggered
        for (let r = 0; r < 4; r++) {
          const shade = hash(x, y * 4 + r, 21);
          const col = shade < 0.33 ? darken(floor, 6) : shade < 0.66 ? floor : lighten(floor, 5);
          px(X, Y + r * 4, TILE, 4, col);
          px(X, Y + r * 4 + 3, TILE, 1, darken(floor, 14));
          if (hash(x, y * 4 + r, 22) < 0.35) px(X + Math.floor(hash(x, y * 4 + r, 23) * 14), Y + r * 4, 1, 3, darken(floor, 14));
          if (hash(x, y * 4 + r, 24) < 0.08) px(X + 4 + Math.floor(hash(x, r, 25) * 8), Y + r * 4 + 1, 1, 1, darken(floor, 20));
        }
      }
    }
  }
  dressRoom(ctx, px, t, win);
  // the floor darkens toward the walls
  px(TILE, TILE, (C - 2) * TILE, 3, 'rgba(0,0,0,0.3)');
  px(TILE, TILE, 3, (R - 2) * TILE, 'rgba(0,0,0,0.25)');
  px((C - 1) * TILE - 3, TILE, 3, (R - 2) * TILE, 'rgba(0,0,0,0.25)');
  for (let y = 0; y < R; y++) {
    for (let x = 0; x < C; x++) {
      const c = map[y][x];
      const X = x * TILE;
      const Y = y * TILE;
      const lore = area().lore?.[c];
      if (newLook() && c !== '.' && c !== '#' && c !== 'x' && c !== 'z') px(X + 2, Y + 13, 14, 3, 'rgba(6,3,14,0.34)');
      if (lore && newLook() && !hooks.loreRead(lore.id)) lamp(X + 8, Y + 8, 26, '#9fe8ff', 0.5 + 0.2 * Math.sin(t * 2.5 + X));
      if (lore) drawLore(ctx, px, lore, X, Y, t);
      else furniture(ctx, px, c, X, Y, t);
    }
  }
}

/** Each home's rug: [wool, border, motif]. Places with bare boards (the smithy, a monk's cell) have none. */
const RUGS: Record<string, [string, string, string]> = {
  cottage: ['#3f5a34', '#263a20', '#c9a24a'],
  tavern: ['#6e2430', '#3f121a', '#e8c26a'],
  agnes: ['#4a3460', '#2a1c3a', '#c9c3b2'],
  'chapel-in': ['#5a1a26', '#2e0c14', '#9fe8ff'],
  lodge: ['#3a3f4a', '#20232b', '#ff4d5a'],
  home: ['#3b4f7d', '#22304f', '#f2c14e'],
};

/** What makes a room look lived in: a rug, moonlight through the window, candles on the wall, cobwebs. */
function dressRoom(ctx: CanvasRenderingContext2D, px: Px, t: number, win: number) {
  const C = cols();
  const R = rows();
  const rug = RUGS[areaId];
  if (rug && areaId !== 'home') {
    const [wool, edge, motif] = rug;
    const x0 = (Math.floor(C / 2) - 2) * TILE + 4;
    const y0 = Math.floor(R / 2) * TILE + 3;
    const w = 5 * TILE - 8;
    const h = 2 * TILE - 6;
    px(x0, y0, w, h, edge);
    px(x0 + 1, y0 + 1, w - 2, h - 2, wool);
    px(x0 + 3, y0 + 3, w - 6, 1, motif);
    px(x0 + 3, y0 + h - 4, w - 6, 1, motif);
    px(x0 + 3, y0 + 3, 1, h - 6, motif);
    px(x0 + w - 4, y0 + 3, 1, h - 6, motif);
    for (let i = 0; i < 5; i++) {
      const mx = x0 + 9 + i * 13;
      const my = y0 + Math.floor(h / 2);
      px(mx, my - 2, 1, 5, motif);
      px(mx - 1, my - 1, 3, 3, motif);
      px(mx - 2, my, 5, 1, motif);
      px(mx, my, 1, 1, edge);
    }
    for (let y = y0 + 1; y < y0 + h - 1; y += 2) {
      px(x0 - 2, y, 2, 1, lighten(wool, 18));
      px(x0 + w, y, 2, 1, lighten(wool, 18));
    }
    // worn thin where people walk
    ctx.globalAlpha = 0.12;
    px(x0 + Math.floor(w / 2) - 6, y0 + 1, 12, h - 2, '#000000');
    ctx.globalAlpha = 1;
  }
  // moonlight falls through the window in a long pane across the boards, with dust turning in it
  if (win >= 0) {
    const X = win * TILE;
    for (let i = 0; i < 26; i++) {
      ctx.globalAlpha = 0.085 * (1 - i / 26);
      px(X + 3 - Math.floor(i / 3), TILE + i, 10 + Math.floor(i / 2), 1, '#9fb4d8');
    }
    for (let i = 0; i < 5; i++) {
      const k = (t * 0.12 + i * 0.21) % 1;
      ctx.globalAlpha = 0.5 * Math.sin(k * Math.PI);
      px(X + 2 + ((i * 5) % 11) + Math.round(Math.sin(t + i) * 1.5), TILE + 2 + Math.floor(k * 22), 1, 1, '#e8eefc');
    }
    ctx.globalAlpha = 1;
  }
  // a candle in a sconce on the back wall, either side
  for (const x of [2, C - 3]) {
    if (x === win || area().map[0]?.[x] !== '#') continue;
    const X = x * TILE;
    const flick = Math.sin(t * 9 + x) * 0.5 + Math.sin(t * 23 + x * 3) * 0.3;
    px(X + 6, Y_SCONCE + 4, 4, 1, '#5a4a3a');
    px(X + 7, Y_SCONCE + 1, 2, 3, '#e8dcc4');
    px(X + 7, Y_SCONCE - 1 - (flick > 0.3 ? 1 : 0), 2, 2, '#ff8a2a');
    px(X + 7 + (flick > 0 ? 1 : 0), Y_SCONCE - 1, 1, 1, '#ffd27a');
    lights.push({ x: X + 8, y: Y_SCONCE + 6, r: 26 + flick * 2, color: '#ffb060', a: 0.13 + flick * 0.02 });
  }
  // cobwebs in the top corners
  for (const [X, d] of [[TILE, 1], [(C - 1) * TILE - 1, -1]] as const) {
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 6; i++) px(X + d * i, TILE + 5 - i, 1, 1, '#c9c3b2');
    px(X + d * 1, TILE + 1, 1, 3, '#c9c3b2');
    px(X + d * 3, TILE, 1, 2, '#c9c3b2');
    px(X, TILE + 2, 1, 1, '#c9c3b2');
    ctx.globalAlpha = 1;
  }
}
const Y_SCONCE = 3;

/** A chimney breast with a live fire in it, its light moving over the room. */
function hearth(px: Px, X: number, Y: number, t: number, blue: boolean) {
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) px(X + i * 4, Y + r * 4, 3, 3, ['#6a6378', '#5c566c', '#746d84'][(i + r * 2) % 3]);
  px(X + 3, Y + 4, 10, 11, '#0b070c');
  px(X - 1, Y + 1, 18, 2, '#7d5a38');
  px(X - 1, Y + 1, 18, 1, '#a57c50');
  px(X + 4, Y + 13, 8, 2, '#4a2e20');
  px(X + 2, Y + 15, 12, 1, '#8a849f');
  flames((x, y, w, h, c) => shine(x, y, w, h, c), X + 4, Y + 14, 8, 9, t, blue);
  const beat = Math.sin(t * 9) * 0.5 + Math.sin(t * 5.7) * 0.5;
  lamp(X + 8, Y + 14, 92 + beat * 4, blue ? '#6fd0ff' : '#ff9a4e', 0.95);
  lamp(X + 8, Y + 14, 40, blue ? '#c8f6ff' : '#ffd08a', 0.6);
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.5 + i / 3) % 1;
    shine(X + 7 + Math.sin(t * 2 + i * 2) * 3, Y + 12 - p * 14, 1, 1, blue ? '#9fe8ff' : '#ffb45a', 0.8 * (1 - p));
  }
}

function furniture(ctx: CanvasRenderingContext2D, px: Px, c: string, X: number, Y: number, t: number) {
  switch (c) {
    case 'x': {
      // the way out: night air through the doorway
      px(X + 3, Y, 10, TILE, '#07040b');
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 2);
      px(X + 3, Y, 10, TILE, '#3e8db5');
      ctx.globalAlpha = 1;
      break;
    }
    case 'z':
      if (newLook()) {
        // a hatch in the floor, steps going down into a cold light
        px(X, Y, 16, 16, '#6f5037');
        px(X, Y, 16, 1, '#94704e');
        px(X + 1, Y + 1, 14, 14, '#0a070e');
        for (let i = 0; i < 4; i++) {
          px(X + 2 + i, Y + 2 + i * 3, 12 - i * 2, 2, ['#59657e', '#48647e', '#3c6e8a', '#4f9cb8'][i]);
          px(X + 2 + i, Y + 2 + i * 3, 12 - i * 2, 1, ['#76839c', '#5f809c', '#5290ae', '#7cc8e0'][i]);
        }
        lamp(X + 8, Y + 11, 30, '#7fd8ff', 0.5 + 0.15 * Math.sin(t * 2.5));
        break;
      }
      px(X + 1, Y + 1, 14, 14, '#07040b');
      for (let i = 0; i < 4; i++) px(X + 2 + i, Y + 3 + i * 3, 12 - i * 2, 2, i % 2 ? '#2a2433' : '#3a3346');
      ctx.globalAlpha = 0.3 + 0.2 * Math.sin(t * 2.5);
      px(X + 1, Y + 1, 14, 14, '#9fe8ff');
      ctx.globalAlpha = 1;
      break;
    case 'b':
      px(X + 1, Y + 2, 14, 12, '#4a3a2a');
      px(X + 2, Y + 3, 12, 4, '#d8d2c2');
      px(X + 2, Y + 7, 12, 6, '#5a1622');
      break;
    case 't':
      px(X + 1, Y + 5, 14, 5, '#6b4a2a');
      px(X + 2, Y + 10, 2, 5, '#3a2818');
      px(X + 12, Y + 10, 2, 5, '#3a2818');
      px(X + 6, Y + 3, 3, 2, '#c9c3b2');
      break;
    case 'c':
      px(X + 4, Y + 3, 8, 3, '#6b4a2a');
      px(X + 4, Y + 6, 8, 2, '#3a2818');
      px(X + 4, Y + 8, 2, 6, '#3a2818');
      px(X + 10, Y + 8, 2, 6, '#3a2818');
      break;
    case 'k': {
      // hearth (or forge): stone with a live fire
      px(X + 1, Y + 1, 14, 14, '#3a3346');
      px(X + 3, Y + 5, 10, 9, '#07040b');
      const fl = Math.sin(t * 9) > 0 ? 1 : 0;
      const blue = areaId === 'smithy';
      if (newLook()) {
        hearth(px, X, Y, t, blue);
        break;
      }
      px(X + 5, Y + 8 - fl, 6, 5 + fl, blue ? '#5fe3ff' : '#ff8a2a');
      px(X + 6, Y + 10, 4, 3, blue ? '#e8fbff' : '#f2c14e');
      px(X + 1, Y + 1, 14, 1, '#4b4259');
      px(X + 3, Y + 4, 10, 1, '#2a2433');
      lights.push({ x: X + 8, y: Y + 11, r: 56 + Math.sin(t * 9) * 2, color: blue ? '#5fe3ff' : '#ff8a3a', a: 0.26 });
      break;
    }
    case 's':
      px(X + 1, Y + 1, 14, 14, '#3a2818');
      for (const sy of [4, 9]) px(X + 2, Y + sy, 12, 1, '#6b4a2a');
      px(X + 3, Y + 2, 2, 2, '#9fe8ff');
      px(X + 7, Y + 2, 3, 2, '#d23a46');
      px(X + 4, Y + 6, 3, 3, '#c9c3b2');
      px(X + 9, Y + 7, 2, 2, '#f2c14e');
      break;
    case 'r':
      px(X + 3, Y + 2, 10, 12, '#6b4a2a');
      px(X + 3, Y + 4, 10, 1, '#3a2818');
      px(X + 3, Y + 11, 10, 1, '#3a2818');
      px(X + 5, Y + 2, 6, 1, '#8a6a4e');
      break;
    case 'n':
      px(X + 2, Y + 5, 12, 4, '#5d667a');
      px(X + 1, Y + 5, 3, 2, '#5d667a');
      px(X + 5, Y + 9, 6, 5, '#3a3346');
      px(X + 3, Y + 4, 10, 1, '#9aa3b5');
      break;
    case 'e':
      px(X + 1, Y + 6, 14, 3, '#3a2818');
      px(X + 1, Y + 3, 14, 3, '#4a3a2a');
      px(X + 2, Y + 9, 2, 5, '#2a2018');
      px(X + 12, Y + 9, 2, 5, '#2a2018');
      break;
    case 'l':
      if (newLook()) lamp(X + 8, Y + 3, 52, '#ffc878', 0.8 + 0.06 * Math.sin(t * 7));
      px(X + 1, Y + 6, 14, 8, '#4b4259');
      px(X + 1, Y + 5, 14, 2, '#c9c3b2');
      for (const cx of [3, 11]) {
        px(X + cx, Y + 2, 2, 3, '#e8dcc4');
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 7 + cx);
        px(X + cx, Y, 2, 2, '#f2c14e');
        ctx.globalAlpha = 1;
      }
      break;
  }
}

/** Things worth a closer look. Unread ones glow faintly. */
function drawLore(ctx: CanvasRenderingContext2D, px: Px, lore: { id: string; look: LoreLook }, X: number, Y: number, t: number) {
  const unread = !hooks.loreRead(lore.id);
  if (unread && newLook()) {
    // a glint that goes round it, and the light it sits in
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.35 + i / 3) % 1;
      shine(X + 2 + ((i * 7 + 3) % 12), Y + 12 - p * 14, 1, 1, '#c8f4ff', 0.9 * Math.sin(p * Math.PI));
    }
  } else if (unread) {
    ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2.5 + X);
    px(X + 1, Y + 1, 14, 14, '#9fe8ff');
    ctx.globalAlpha = 1;
  }
  switch (lore.look) {
    case 'painting':
      px(X + 2, Y + 2, 12, 11, '#a8781f');
      px(X + 3, Y + 3, 10, 9, '#2a3b1f');
      px(X + 6, Y + 5, 4, 4, '#c9a27e');
      px(X + 5, Y + 9, 6, 3, '#3b3346');
      break;
    case 'book':
      px(X + 1, Y + 5, 14, 5, '#6b4a2a');
      px(X + 2, Y + 10, 2, 5, '#3a2818');
      px(X + 12, Y + 10, 2, 5, '#3a2818');
      px(X + 4, Y + 2, 8, 4, '#5a1622');
      px(X + 5, Y + 2, 6, 3, '#e8dcc4');
      break;
    case 'board':
      px(X + 2, Y + 2, 12, 11, '#6b4a2a');
      px(X + 4, Y + 4, 4, 4, '#e8dcc4');
      px(X + 9, Y + 5, 3, 5, '#d8d2c2');
      px(X + 5, Y + 9, 3, 2, '#d8d2c2');
      break;
    case 'tongs':
      px(X + 3, Y + 2, 1, 11, '#2a2433');
      px(X + 6, Y + 2, 1, 11, '#2a2433');
      px(X + 3, Y + 1, 4, 2, '#5fe3ff');
      px(X + 9, Y + 4, 4, 8, '#5d667a');
      break;
    case 'letter':
      px(X + 1, Y + 5, 14, 5, '#6b4a2a');
      px(X + 2, Y + 10, 2, 5, '#3a2818');
      px(X + 12, Y + 10, 2, 5, '#3a2818');
      px(X + 4, Y + 3, 7, 4, '#e8dcc4');
      px(X + 5, Y + 4, 5, 1, '#8a857a');
      break;
    case 'bowl':
      px(X + 3, Y + 9, 10, 4, '#8a857a');
      px(X + 4, Y + 8, 8, 1, '#c9d1e0');
      px(X + 5, Y + 13, 6, 1, '#5d667a');
      break;
    case 'armour':
      px(X + 7, Y + 1, 2, 14, '#3a2818');
      px(X + 4, Y + 2, 8, 4, '#9aa3b5');
      px(X + 3, Y + 6, 10, 6, '#c9d1e0');
      px(X + 6, Y + 3, 4, 1, '#141119');
      px(X + 7, Y + 8, 2, 2, '#5d667a');
      break;
    case 'chair':
      // a high-backed chair, set apart, with a cushion nobody sits on
      px(X + 4, Y + 1, 8, 9, '#6b4a2a');
      px(X + 5, Y + 2, 6, 7, '#4a3020');
      px(X + 3, Y + 9, 10, 2, '#7a5532');
      px(X + 4, Y + 8, 8, 2, '#9fe8ff');
      px(X + 4, Y + 11, 1, 4, '#3a2818');
      px(X + 11, Y + 11, 1, 4, '#3a2818');
      break;
    case 'kettle':
      px(X + 4, Y + 6, 8, 7, '#2a2433');
      px(X + 5, Y + 5, 6, 1, '#5d667a');
      px(X + 7, Y + 3, 2, 2, '#5d667a');
      px(X + 12, Y + 7, 2, 2, '#2a2433');
      px(X + 14, Y + 6, 1, 1, '#2a2433');
      px(X + 2, Y + 13, 12, 2, '#6b4a2a');
      ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 3);
      px(X + 14, Y + 3, 1, 2, '#e8dcc4');
      px(X + 15, Y + 1, 1, 2, '#e8dcc4');
      ctx.globalAlpha = 1;
      break;
    case 'bed':
      px(X + 1, Y + 2, 14, 12, '#3a2818');
      px(X + 2, Y + 3, 12, 4, '#e8dcc4');
      px(X + 2, Y + 7, 12, 6, '#3a3346');
      px(X + 2, Y + 7, 12, 1, '#c9d1e0');
      break;
  }
}

function sign(ctx: CanvasRenderingContext2D, label: string, cx: number, y: number, color: string) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `${5 * SCALE}px Silkscreen, monospace`;
  ctx.textAlign = 'center';
  const w = ctx.measureText(label).width + 6 * SCALE;
  const x = (cx - camX) * SCALE;
  const top = Math.max(0, (y - 6) * SCALE);
  ctx.fillStyle = 'rgba(7,4,11,0.85)';
  ctx.fillRect(x - w / 2, top, w, 7 * SCALE);
  ctx.fillStyle = color;
  ctx.fillRect(x - w / 2, top + 7 * SCALE - SCALE, w, SCALE / 2);
  ctx.fillText(label, x, top + 5.4 * SCALE);
  ctx.restore();
}

function nameTag(ctx: CanvasRenderingContext2D, name: string, cx: number, y: number) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `${4 * SCALE}px Silkscreen, monospace`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(7,4,11,0.7)';
  const w = ctx.measureText(name).width + 4 * SCALE;
  const x = (cx - camX) * SCALE;
  ctx.fillRect(x - w / 2, (y - 6) * SCALE, w, 6 * SCALE);
  ctx.fillStyle = '#c9a6ff';
  ctx.fillText(name, x, (y - 1.4) * SCALE);
  ctx.restore();
}
