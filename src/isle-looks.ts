// Looks for your Isle: the ground the whole isle is laid on, and inside each house its
// wallpaper, its floor and the paint on its roof outside. Each look is bought once with Souls
// and then switched freely, on any house. Pure data and drawing, so the same code dresses your
// own isle and one you're visiting.

export type LookKind = 'ground' | 'wall' | 'floor' | 'roof';

export interface IsleLook {
  id: string;
  kind: LookKind;
  name: string;
  /** Souls to buy it. 0 is the look you start with. */
  cost: number;
}

/** The ground: grass, the strip of shore, the water around it and the thicket. */
export interface GroundLook extends IsleLook {
  kind: 'ground';
  grass: [string, string];
  tuft: string;
  shore: string;
  fleck: string;
  water: string;
  wave: string;
  foam: string;
  thicket: [string, string];
  /** Something scattered over the grass. */
  extra?: 'leaves' | 'snow' | 'embers' | 'stars' | 'blooms' | 'spores';
}

export const GROUNDS: GroundLook[] = [
  { id: '', kind: 'ground', name: 'Moorland', cost: 0, grass: ['#16211a', '#18241c'], tuft: '#2c4a33', shore: '#2a2a22', fleck: '#3a3a2e', water: '#0c1a24', wave: '#1a3d52', foam: '#9fc8d8', thicket: ['#0f1411', '#18241b'] },
  { id: 'autumn', kind: 'ground', name: 'Autumn Hollow', cost: 250, grass: ['#2a1f14', '#2e2216'], tuft: '#6a3a1a', shore: '#2e2a20', fleck: '#4a3e2a', water: '#0e1820', wave: '#24404a', foam: '#c9b48a', thicket: ['#140f0a', '#2a1a10'], extra: 'leaves' },
  { id: 'snow', kind: 'ground', name: 'Midwinter Snow', cost: 300, grass: ['#b9c4d0', '#c4ced8'], tuft: '#97a6b8', shore: '#7a8698', fleck: '#a6b2c2', water: '#13263a', wave: '#2a4a66', foam: '#e8f2fa', thicket: ['#28323e', '#3a4652'], extra: 'snow' },
  { id: 'ash', kind: 'ground', name: 'Ashfields', cost: 300, grass: ['#1e1a1a', '#221d1c'], tuft: '#3a2a24', shore: '#2a2220', fleck: '#3e3230', water: '#120c10', wave: '#3a1a1a', foam: '#d88a5a', thicket: ['#0e0b0b', '#1e1414'], extra: 'embers' },
  { id: 'moon', kind: 'ground', name: 'Moonlit Meadow', cost: 350, grass: ['#141c2e', '#16203a'], tuft: '#3a5a8a', shore: '#22283a', fleck: '#3a4258', water: '#081020', wave: '#2a3a6a', foam: '#c9d8ff', thicket: ['#0a0e18', '#151c2e'], extra: 'stars' },
  { id: 'bloom', kind: 'ground', name: 'Bloodbloom', cost: 400, grass: ['#1e1418', '#22161b'], tuft: '#5a1622', shore: '#2a2022', fleck: '#43303a', water: '#140a12', wave: '#3a1a2c', foam: '#e8a0b0', thicket: ['#0f0a0c', '#22121a'], extra: 'blooms' },
  { id: 'glowmoss', kind: 'ground', name: 'Glowmoss', cost: 450, grass: ['#0f1f1c', '#12241f'], tuft: '#2a6a5a', shore: '#1e2a26', fleck: '#2e443e', water: '#06141a', wave: '#14444a', foam: '#8ff0d8', thicket: ['#08120f', '#10241e'], extra: 'spores' },
];

/** The back wall inside a house. */
export interface WallLook extends IsleLook {
  kind: 'wall';
  base: string;
  line: string;
  cap: string;
  rail: string;
  panel: string;
  inset: string;
  pattern: 'planks' | 'stone' | 'damask' | 'stripes' | 'bones' | 'stars';
}

export const WALLS: WallLook[] = [
  { id: '', kind: 'wall', name: 'Dusk Planks', cost: 0, base: '#2a2230', line: '#211a27', cap: '#1a1420', rail: '#3a3044', panel: '#30283a', inset: '#2a2233', pattern: 'planks' },
  { id: 'birch', kind: 'wall', name: 'Birchwood', cost: 120, base: '#5a4e3c', line: '#4a402f', cap: '#3a3226', rail: '#7a6a50', panel: '#6b5a44', inset: '#5e4f3b', pattern: 'planks' },
  { id: 'stone', kind: 'wall', name: 'Cold Stone', cost: 150, base: '#34343c', line: '#24242a', cap: '#1c1c22', rail: '#4a4a54', panel: '#2c2c34', inset: '#26262d', pattern: 'stone' },
  { id: 'damask', kind: 'wall', name: 'Green Damask', cost: 150, base: '#1f2e26', line: '#2f4a3a', cap: '#15201a', rail: '#8a6a2a', panel: '#2a3a2e', inset: '#223028', pattern: 'damask' },
  { id: 'velvet', kind: 'wall', name: 'Red Velvet', cost: 180, base: '#3a141c', line: '#2c0e15', cap: '#200a10', rail: '#8a6a2a', panel: '#2e1218', inset: '#260e14', pattern: 'stripes' },
  { id: 'bones', kind: 'wall', name: 'Bone Lattice', cost: 250, base: '#2a2620', line: '#8a8270', cap: '#1a1814', rail: '#6a6250', panel: '#24201a', inset: '#1e1b16', pattern: 'bones' },
  { id: 'night', kind: 'wall', name: 'Night Sky', cost: 300, base: '#0f1430', line: '#e8e2c8', cap: '#0a0d20', rail: '#3a4a8a', panel: '#141a3a', inset: '#10152e', pattern: 'stars' },
];

/** The floor inside a house. Planks take the house's own wood unless the look names one. */
export interface FloorLook extends IsleLook {
  kind: 'floor';
  pattern: 'planks' | 'checker' | 'flag' | 'moss' | 'carpet';
  colour?: string;
  second?: string;
}

export const FLOORS: FloorLook[] = [
  { id: '', kind: 'floor', name: 'House Boards', cost: 0, pattern: 'planks' },
  { id: 'oak', kind: 'floor', name: 'Dark Oak', cost: 100, pattern: 'planks', colour: '#2a1c12' },
  { id: 'birch', kind: 'floor', name: 'Pale Birch', cost: 120, pattern: 'planks', colour: '#6b5a40' },
  { id: 'flag', kind: 'floor', name: 'Flagstones', cost: 150, pattern: 'flag', colour: '#3a3a42', second: '#2e2e36' },
  { id: 'checker', kind: 'floor', name: 'Chequered', cost: 200, pattern: 'checker', colour: '#7a7466', second: '#1e1a22' },
  { id: 'carpet', kind: 'floor', name: 'Red Carpet', cost: 220, pattern: 'carpet', colour: '#4a1620', second: '#8a6a2a' },
  { id: 'moss', kind: 'floor', name: 'Soft Moss', cost: 180, pattern: 'moss', colour: '#1e3424', second: '#2c4a33' },
];

/** Paint for a house's roof (or the windmill's cap, the tower's spire). */
export interface RoofLook extends IsleLook {
  kind: 'roof';
  colour: string;
}

export const ROOFS: RoofLook[] = [
  { id: '', kind: 'roof', name: 'As Built', cost: 0, colour: '' },
  { id: 'crimson', kind: 'roof', name: 'Crimson', cost: 80, colour: '#6a1a26' },
  { id: 'slate', kind: 'roof', name: 'Slate', cost: 80, colour: '#3a4252' },
  { id: 'moss', kind: 'roof', name: 'Moss Green', cost: 80, colour: '#2c4a36' },
  { id: 'violet', kind: 'roof', name: 'Witch Violet', cost: 100, colour: '#4a2a7a' },
  { id: 'teal', kind: 'roof', name: 'Sea Teal', cost: 100, colour: '#1e5a5a' },
  { id: 'gold', kind: 'roof', name: 'Gilded', cost: 200, colour: '#9a7a22' },
  { id: 'bone', kind: 'roof', name: 'Bleached Bone', cost: 150, colour: '#8a8270' },
];

export const LOOKS: IsleLook[] = [...GROUNDS, ...WALLS, ...FLOORS, ...ROOFS];

/** A look's key in what you own: kind and id, since a floor and a wall can share an id. */
export const lookKey = (kind: LookKind, id: string) => `${kind}:${id}`;

const byKind = { ground: GROUNDS, wall: WALLS, floor: FLOORS, roof: ROOFS } as const;

export function lookOf(kind: 'ground', id: string | undefined): GroundLook;
export function lookOf(kind: 'wall', id: string | undefined): WallLook;
export function lookOf(kind: 'floor', id: string | undefined): FloorLook;
export function lookOf(kind: 'roof', id: string | undefined): RoofLook;
export function lookOf(kind: LookKind, id: string | undefined): IsleLook;
export function lookOf(kind: LookKind, id: string | undefined): IsleLook {
  const list = byKind[kind] as IsleLook[];
  return list.find((l) => l.id === (id ?? '')) ?? list[0];
}

export function isLook(kind: LookKind, id: string): boolean {
  return (byKind[kind] as IsleLook[]).some((l) => l.id === id);
}

/** One house's dressing; '' or missing is the look it was built with. */
export interface HomeLook {
  wall?: string;
  floor?: string;
  roof?: string;
}

/** How long an isle's name may be. */
export const ISLE_NAME_MAX = 24;

/** An isle name as it may be shown: printable, single-spaced, trimmed and short. */
export function tidyIsleName(raw: unknown): string {
  return String(raw ?? '')
    .replace(/\s+/g, ' ')
    .replace(/[^\p{L}\p{N}\p{P}\p{Zs}]/gu, '')
    .trim()
    .slice(0, ISLE_NAME_MAX)
    .trim();
}

// ---------- drawing ----------

type Px = (x: number, y: number, w: number, h: number, c: string) => void;
const T = 16;

/** A little hash so scattered things sit in the same places every frame. */
const h = (x: number, y: number, k: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** What's scattered over one grass tile for this ground. */
export function drawGroundExtra(ctx: CanvasRenderingContext2D, px: Px, g: GroundLook, x: number, y: number, X: number, Y: number, t: number) {
  const r = h(x, y, 1);
  const a = h(x, y, 2);
  const ox = Math.floor(h(x, y, 3) * 12) + 2;
  const oy = Math.floor(h(x, y, 4) * 12) + 2;
  switch (g.extra) {
    case 'leaves':
      if (r < 0.6) px(X + ox, Y + oy, 2, 1, a < 0.5 ? '#b5562a' : '#c9892e');
      if (r < 0.25) px(X + ((ox + 7) % 14) + 1, Y + ((oy + 5) % 14) + 1, 1, 1, '#8a3a1a');
      break;
    case 'snow':
      if (r < 0.35) px(X + ox, Y + oy, 2, 1, '#eef4fa');
      if (r < 0.12) {
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + a * 9);
        px(X + ((ox + 6) % 14) + 1, Y + ((oy + 3) % 14) + 1, 1, 1, '#ffffff');
        ctx.globalAlpha = 1;
      }
      break;
    case 'embers':
      if (r < 0.22) {
        ctx.globalAlpha = 0.45 + 0.45 * Math.sin(t * (2 + a * 3) + a * 9);
        px(X + ox, Y + oy, 1, 1, a < 0.5 ? '#e8642a' : '#f2c14e');
        ctx.globalAlpha = 1;
      }
      if (r > 0.8) px(X + ox, Y + oy, 3, 1, '#2e2624');
      break;
    case 'stars':
      if (r < 0.3) px(X + ox, Y + oy, 1, 1, '#c9d8ff');
      if (r < 0.1) px(X + ox + 2, Y + oy, 1, 2, '#8aa0e0');
      break;
    case 'blooms':
      if (r < 0.3) {
        px(X + ox, Y + oy, 2, 2, '#d23a46');
        px(X + ox, Y + oy + 2, 1, 2, '#2c4a33');
      }
      break;
    case 'spores':
      if (r < 0.28) {
        ctx.globalAlpha = 0.35 + 0.6 * Math.max(0, Math.sin(t * 1.6 + a * 12));
        px(X + ox, Y + oy - Math.round(Math.sin(t + a * 6)), 1, 1, '#5fe8c8');
        ctx.globalAlpha = 1;
      }
      break;
  }
}

/** One tile of the back wall, in a wallpaper. */
export function drawWallTile(px: Px, w: WallLook, x: number, X: number, Y: number, t: number) {
  px(X, Y, T, T, w.base);
  switch (w.pattern) {
    case 'planks':
      for (let i = 0; i < T; i += 4) px(X + i, Y, 1, 8, w.line);
      break;
    case 'stone':
      for (const [sx, sy] of [[x % 2 ? 0 : 6, 0], [x % 2 ? 8 : 0, 4]]) px(X + sx, Y + sy, 1, 4, w.line);
      px(X, Y + 3, T, 1, w.line);
      px(X, Y + 7, T, 1, w.line);
      break;
    case 'damask':
      px(X + 7, Y + 1, 2, 1, w.line);
      px(X + 6, Y + 2, 4, 2, w.line);
      px(X + 7, Y + 4, 2, 2, w.line);
      px(X + 1, Y + 6, 1, 1, w.line);
      px(X + 14, Y + 6, 1, 1, w.line);
      break;
    case 'stripes':
      for (let i = 1; i < T; i += 5) px(X + i, Y, 2, 8, w.line);
      break;
    case 'bones':
      for (let i = 0; i < 5; i++) {
        px(X + 3 + i * 2, Y + 1 + i, 2, 1, w.line);
        px(X + 11 - i * 2, Y + 1 + i, 2, 1, w.line);
      }
      break;
    case 'stars': {
      const k = h(x, 0, 7);
      px(X + 2 + Math.floor(k * 10), Y + 2, 1, 1, w.line);
      px(X + 12 - Math.floor(k * 8), Y + 5, 1, 1, '#9fb4d8');
      const tw = 0.4 + 0.6 * Math.max(0, Math.sin(t * 2 + k * 9));
      px(X + 7, Y + 1 + Math.floor(k * 4), 1, 1, `rgba(242,193,78,${tw.toFixed(2)})`);
      break;
    }
  }
  // the dado rail and panelling below it, then the skirting
  px(X, Y, T, 2, w.cap);
  px(X, Y + 8, T, 1, w.rail);
  px(X, Y + 9, T, 5, w.panel);
  px(X + 1, Y + 10, 6, 3, w.inset);
  px(X + 9, Y + 10, 6, 3, w.inset);
  px(X, Y + 14, T, 2, '#141119');
}

/** Colour helpers for floor shading (hex in, hex out). */
function shift(hex: string, by: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, v + by)).toString(16).padStart(2, '0');
  return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`;
}

/** One floor tile. `wood` is the house's own boards, for planks with no colour of their own. */
export function drawFloorTile(px: Px, f: FloorLook, wood: string, x: number, y: number, X: number, Y: number) {
  const base = f.colour ?? wood;
  switch (f.pattern) {
    case 'planks':
      for (let r = 0; r < 4; r++) {
        const shade = h(x, y * 4 + r, 21);
        px(X, Y + r * 4, T, 4, shade < 0.33 ? shift(base, -6) : shade < 0.66 ? base : shift(base, 5));
        px(X, Y + r * 4 + 3, T, 1, shift(base, -14));
        if (h(x, y * 4 + r, 22) < 0.35) px(X + Math.floor(h(x, y * 4 + r, 23) * 14), Y + r * 4, 1, 3, shift(base, -14));
      }
      break;
    case 'checker':
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) px(X + i * 8, Y + j * 8, 8, 8, (i + j + x + y) % 2 ? f.second! : base);
      px(X, Y, T, 1, 'rgba(0,0,0,0.15)');
      break;
    case 'flag': {
      px(X, Y, T, T, base);
      const sx = Math.floor(h(x, y, 31) * 6) + 5;
      const sy = Math.floor(h(x, y, 32) * 6) + 5;
      px(X, Y + sy, T, 1, f.second!);
      px(X + sx, Y, 1, sy, f.second!);
      px(X + ((sx + 7) % 14) + 1, Y + sy, 1, T - sy, f.second!);
      px(X, Y + T - 1, T, 1, f.second!);
      if (h(x, y, 33) < 0.3) px(X + 3, Y + 3, 2, 1, shift(base, 10));
      break;
    }
    case 'carpet':
      px(X, Y, T, T, base);
      for (let i = 0; i < T; i += 4) px(X + i + (y % 2) * 2, Y + (i % 8), 1, 1, shift(base, 14));
      if (h(x, y, 34) < 0.2) px(X + 6, Y + 6, 3, 3, f.second!);
      break;
    case 'moss':
      px(X, Y, T, T, base);
      for (let k = 0; k < 4; k++) px(X + Math.floor(h(x, y, 40 + k) * 14), Y + Math.floor(h(x, y, 50 + k) * 14), 2, 2, f.second!);
      if (h(x, y, 60) < 0.2) px(X + 8, Y + 9, 1, 1, '#c9d8ff');
      break;
  }
}
