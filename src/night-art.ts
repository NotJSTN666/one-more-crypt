// The Night Shift's graveyard: the ground painted once, the things that stand on it (graves in
// their plots, trees, angels, lamp posts), and the light, fog and fire drawn over it each frame.

import { grave, groundFor, hash, paintGround, setDress, tree, type Dress, type Ground, type Px } from './hollow-art';
import { onCanvasReset } from './sprites';

const TILE = 16;

/** Something standing on the field: drawn in with the dead, nearest last, so you can walk behind it. */
export interface Prop {
  /** Where its feet are, in field pixels (its place in the drawing order). */
  y: number;
  x: number;
  img: HTMLCanvasElement;
  /** Where the picture's top left corner goes. */
  left: number;
  top: number;
  /** Tall enough to hide someone: it thins out while you're behind it. */
  tall: boolean;
}

export interface NightField {
  ground: HTMLCanvasElement;
  props: Prop[];
  /** The lamps' flames, in field pixels. */
  lamps: { x: number; y: number }[];
}

/** Smooth noise, 0 to 1: for snow and moss that lie in drifts instead of speckles. */
export function drift(x: number, y: number, salt: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, salt);
  const b = hash(ix + 1, iy, salt);
  const c = hash(ix, iy + 1, salt);
  const d = hash(ix + 1, iy + 1, salt);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Whether a tile is path: two roads crossing, a ring round the plaza, and the lanes between the plots. */
function isRoad(x: number, y: number, size: number): boolean {
  const mid = size / 2;
  const dx = x - mid + 0.5;
  const dy = y - mid + 0.5;
  const far = Math.hypot(dx, dy);
  if (far < 3.2) return true;
  if (Math.abs(dx) < 1 || Math.abs(dy) < 1) return true;
  if (Math.abs(far - 7.4) < 0.7) return true;
  // the outer walk, squared off
  const edge = Math.max(Math.abs(dx), Math.abs(dy));
  return Math.abs(edge - 17) < 0.6 && hash(x, y, 77) > 0.12;
}

export function small(w: number, h: number, paint: (px: Px) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  paint((x, y, pw, ph, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, pw, ph);
  });
  return c;
}

/** A stone angel, head bowed, wings half folded. */
function angel(px: Px, snow: boolean) {
  const s = '#6d7488';
  const d = '#454b5e';
  const h = '#98a1b8';
  px(2, 24, 14, 3, '#3a3f50');
  px(3, 23, 12, 1, '#565d72');
  px(6, 11, 6, 12, s);
  px(5, 16, 8, 7, s);
  px(6, 11, 1, 12, h);
  px(11, 12, 1, 11, d);
  px(8, 17, 1, 6, d);
  px(7, 6, 4, 5, s);
  px(7, 6, 1, 4, h);
  px(8, 9, 2, 1, d);
  for (const [x, w] of [[1, 4], [13, 4]] as const) {
    px(x, 8, w, 9, s);
    px(x + (x === 1 ? 0 : 1), 6, 3, 2, s);
    px(x, 17, w - 1, 3, d);
    px(x + 1, 9, 1, 8, d);
    px(x, 8, 1, 7, x === 1 ? h : s);
  }
  if (snow) {
    px(7, 5, 4, 1, '#e8eef6');
    px(1, 6, 3, 1, '#dde4ec');
    px(14, 6, 3, 1, '#dde4ec');
    px(2, 23, 3, 1, '#dde4ec');
  }
}

/** An iron lamp post with a glass lantern. */
export function lampPost(px: Px, snow: boolean) {
  px(3, 25, 6, 2, '#15121c');
  px(4, 23, 4, 2, '#2c2738');
  px(5, 9, 2, 15, '#2c2738');
  px(5, 9, 1, 15, '#4a4360');
  px(4, 8, 4, 1, '#4a4360');
  px(3, 2, 6, 6, '#1c1826');
  px(4, 3, 4, 4, '#ffb84a');
  px(5, 3, 2, 4, '#fff0b8');
  px(2, 1, 8, 1, '#4a4360');
  px(4, 0, 4, 1, '#2c2738');
  if (snow) px(3, 0, 6, 1, '#e8eef6');
}

/** A short run of iron railing, some of it bent or gone. */
function railing(px: Px, x: number, y: number, snow: boolean) {
  px(0, 5, 16, 1, '#3f3852');
  px(0, 10, 16, 1, '#3f3852');
  for (let k = 0; k < 5; k++) {
    if (hash(x, y, 200 + k) < 0.14) continue;
    const bent = hash(x, y, 210 + k) < 0.12 ? 1 : 0;
    px(1 + k * 3 + bent, 2, 1, 11, '#5a5274');
    px(1 + k * 3 + bent, 1, 1, 1, '#8a82a8');
  }
  if (snow) px(1, 4, 13, 1, '#c9d4e2');
}

const cache = new Map<string, NightField>();

/**
 * The graveyard for the season, painted once. `size` tiles a side; `look` names the theme it's
 * graded for, and `grade` does the grading when it's freshly painted.
 */
export function nightField(size: number, dress: Dress, look = '', grade?: (c: HTMLCanvasElement) => void): NightField {
  const key = `${size}|${dress}|${look}`;
  const had = cache.get(key);
  if (had) return had;
  const mid = size / 2;
  const map: string[] = [];
  for (let y = 0; y < size; y++) {
    let row = '';
    for (let x = 0; x < size; x++) row += x === 0 || y === 0 || x === size - 1 || y === size - 1 ? '#' : isRoad(x, y, size) ? ':' : '.';
    map.push(row);
  }
  const ground = document.createElement('canvas');
  ground.width = ground.height = size * TILE;
  const ctx = ground.getContext('2d')!;
  const px: Px = (x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };
  const snow = dress === 'midwinter';
  const base = groundFor('graveyard');
  // Grass a little brighter than elsewhere, since the night's own light darkens everything here.
  const g: Ground = { ...base, grass: snow ? ['#33403f', '#374544', '#3b4a48'] : ['#26352d', '#2a3a31', '#2e4036'], blade: snow ? '#4d605a' : '#3f5a48', tip: snow ? '#a8b2be' : '#5a7a60', path: ['#5a5468', '#514b60', '#322d3e'] };
  setDress(snow ? null : dress);
  paintGround(ctx, map, (ch) => ch === ':', g);
  // Snow lies in drifts with the grass showing between, deepest against the edges.
  if (snow) {
    for (let y = TILE; y < (size - 1) * TILE; y += 2) {
      for (let x = TILE; x < (size - 1) * TILE; x += 2) {
        const road = map[Math.floor(y / TILE)][Math.floor(x / TILE)] === ':';
        const v = drift(x / 38, y / 38, 41) * 0.65 + drift(x / 13, y / 13, 42) * 0.35 + (hash(x, y, 43) - 0.5) * 0.05;
        const from = road ? 0.68 : 0.44;
        if (v < from) continue;
        // thin at the edges, so a drift melts into the grass
        const deep = v > from + 0.16;
        px(x, y, 2, 2, deep ? '#8b92a0' : v > from + 0.06 ? '#757d8c' : v > from + 0.025 ? '#5f6876' : '#4a5560');
        if (deep && hash(x, y, 45) < 0.015) px(x, y, 1, 1, '#dfe8f8');
      }
    }
  } else {
    // moss and trodden earth, in soft patches
    for (let y = TILE; y < (size - 1) * TILE; y += 2) {
      for (let x = TILE; x < (size - 1) * TILE; x += 2) {
        if (map[Math.floor(y / TILE)][Math.floor(x / TILE)] === ':') continue;
        const v = drift(x / 34, y / 34, 51) * 0.7 + drift(x / 11, y / 11, 52) * 0.3;
        if (v > 0.7 && hash(x, y, 53) < 0.6) px(x, y, 2, 2, '#34402c');
        else if (v < 0.27 && hash(x, y, 53) < 0.55) px(x, y, 2, 2, '#2f2a2c');
      }
    }
  }
  // The plaza you wake in: a ring of set stones with a moon cut into the middle.
  const cx = mid * TILE;
  const cy = mid * TILE;
  for (let y = -50; y <= 50; y++) {
    for (let x = -50; x <= 50; x++) {
      const d = Math.hypot(x, y);
      if (d > 49) continue;
      const a = Math.atan2(y, x);
      const ring = Math.floor(d / 12);
      const slab = Math.floor(((a + Math.PI) / (Math.PI * 2)) * (6 + ring * 6) + ring * 0.5);
      const seam = d % 12 < 1 || (((a + Math.PI) / (Math.PI * 2)) * (6 + ring * 6) + ring * 0.5) % 1 < 0.9 / Math.max(1, d / (1 + ring));
      const moon = d < 13 && Math.hypot(x - 5, y + 2) > 10.5;
      const edge = d > 46;
      const col = moon ? '#a39a7c' : edge ? '#35303f' : seam && d > 13 ? '#37323f' : hash(slab, ring, 61) < 0.5 ? '#5e586c' : '#565064';
      if (snow && !moon && drift((x + 60) / 16, (y + 60) / 16, 47) > 0.66) continue;
      px(cx + x, cy + y, 1, 1, col);
    }
  }

  const props: Prop[] = [];
  const lamps: { x: number; y: number }[] = [];
  setDress(dress);
  const stand = (img: HTMLCanvasElement, x: number, y: number, tall: boolean) =>
    props.push({ img, x, y, left: Math.round(x - img.width / 2), top: Math.round(y - img.height + 1), tall });
  const at = (x: number, y: number) => map[y]?.[x] ?? '#';
  const taken = new Set<string>();
  const free = (x: number, y: number) => at(x, y) === '.' && !taken.has(`${x},${y}`);
  // Lamp posts along the roads, on alternating sides.
  const lampImg = small(12, 27, (p) => lampPost(p, snow));
  for (let k = 0; k < 4; k++) {
    for (const far of [5.6, 11.5, 20]) {
      const side = (k + Math.round(far)) % 2 ? 1 : -1;
      const along = far * TILE;
      const off = 1.45 * TILE * side;
      const [x, y] = k === 0 ? [cx + along, cy + off] : k === 1 ? [cx - along, cy - off] : k === 2 ? [cx + off, cy + along] : [cx - off, cy - along];
      stand(lampImg, x, y, false);
      lamps.push({ x, y: y - 21 });
      taken.add(`${Math.floor(x / TILE)},${Math.floor((y - 1) / TILE)}`);
    }
  }
  for (const [qx, qy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = cx + qx * 17 * TILE;
    const y = cy + qy * 17 * TILE + 10;
    stand(lampImg, x, y, false);
    lamps.push({ x, y: y - 21 });
  }
  // Graves in rows, plot by plot, with open graves, angels and trees among them.
  const angelImg = small(18, 27, (p) => angel(p, snow));
  for (let y = 2; y < size - 2; y++) {
    for (let x = 2; x < size - 2; x++) {
      if (!free(x, y)) continue;
      const dx = x - mid + 0.5;
      const dy = y - mid + 0.5;
      const far = Math.hypot(dx, dy);
      if (far < 5) continue;
      const r = hash(x, y, 31);
      const near = at(x - 1, y) === ':' || at(x + 1, y) === ':' || at(x, y - 1) === ':' || at(x, y + 1) === ':';
      const X = (x + 0.5) * TILE;
      const Y = (y + 1) * TILE - 1;
      const plot = Math.max(Math.abs(dx), Math.abs(dy)) < 16 && far > 8.6;
      // rows of three, then a gap, then the next row two tiles down
      const inRow = plot && y % 2 === 0 && x % 4 !== 1;
      if (near && !plot && y % 1 === 0 && at(x, y - 1) !== ':' && at(x, y + 1) === ':' && r < 0.55) {
        stand(small(16, 14, (p) => railing(p, x, y, snow)), X, Y, false);
      } else if (inRow && r < 0.4) {
        if (r < 0.028) stand(angelImg, X, Y, true);
        else if (r < 0.06) {
          // a grave dug open, its earth heaped beside it
          const [ox, oy] = [x * TILE, y * TILE];
          for (let k = 0; k < 13; k++) {
            const wob = Math.floor(hash(x, y, 220 + k) * 2);
            px(ox + 2 + wob, oy + 2 + k, 9, 1, '#6a5442');
            px(ox + 3 + wob, oy + 2 + k, 7, 1, k < 3 ? '#4a3a2e' : k < 5 ? '#241b18' : '#0e0a0c');
            if (k > 1 && k < 12) px(ox + 11 + (k % 3 ? 0 : 1), oy + 2 + k, 3 + wob, 1, k % 4 ? '#5a4634' : '#74604a');
          }
        } else stand(small(16, 16, (p) => grave(p, 0, 0, x, y, true)), X, Y, false);
      } else if (!inRow && !near && r > (plot ? 0.975 : 0.93)) {
        stand(small(18, 28, (p) => tree(p, 1, 11, x, y, g, 0)), X, Y, true);
      } else if (!plot && !near && r < 0.05) stand(small(16, 16, (p) => grave(p, 0, 0, x, y, true)), X, Y, false);
    }
  }
  props.sort((a, b) => a.y - b.y);
  const made = { ground, props, lamps };
  grade?.(ground);
  cache.clear();
  cache.set(key, made);
  return made;
}

// ---------- light ----------

/** Round lights are drawn from small cached pictures: making a gradient for each would be slow. */
const lightCache = new Map<string, HTMLCanvasElement>();
export function lightPicture(rgb: string): HTMLCanvasElement {
  let c = lightCache.get(rgb);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${rgb},1)`);
    grad.addColorStop(0.3, `rgba(${rgb},0.72)`);
    grad.addColorStop(0.65, `rgba(${rgb},0.24)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    lightCache.set(rgb, c);
  }
  return c;
}

/**
 * The night's light, laid over the picture: start with the colour of the dark, add each light in
 * its own colour, then multiply the lot onto what's been drawn. Kept small, since light is soft.
 */
export class NightLight {
  private c = document.createElement('canvas');
  private g = this.c.getContext('2d')!;
  private W = 0;
  private H = 0;
  begin(W: number, H: number, dark: [number, number, number]) {
    this.W = W;
    this.H = H;
    const w = Math.max(1, Math.round(W / 2));
    const h = Math.max(1, Math.round(H / 2));
    if (this.c.width !== w || this.c.height !== h) {
      this.c.width = w;
      this.c.height = h;
    }
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.globalCompositeOperation = 'source-over';
    this.g.globalAlpha = 1;
    this.g.fillStyle = `rgb(${dark.map((v) => Math.round(v)).join(',')})`;
    this.g.fillRect(0, 0, w, h);
    this.g.setTransform(w / W, 0, 0, h / H, 0, 0);
    this.g.globalCompositeOperation = 'lighter';
  }
  add(x: number, y: number, r: number, rgb: string, a: number) {
    if (a <= 0.01 || r < 2 || x < -r || y < -r || x > this.W + r || y > this.H + r) return;
    this.g.globalAlpha = Math.min(1, a);
    this.g.drawImage(lightPicture(rgb), x - r, y - r, r * 2, r * 2);
  }
  lay(ctx: CanvasRenderingContext2D) {
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(this.c, 0, 0, this.W, this.H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = smooth;
  }
}

// ---------- fog ----------

let fogPicture: HTMLCanvasElement | null = null;
/** Low fog drifting over the ground. `still` holds it where it is (for calm motion). */
export function groundFog(ctx: CanvasRenderingContext2D, W: number, H: number, camX: number, camY: number, t: number, strength: number, still: boolean) {
  if (!fogPicture) {
    fogPicture = document.createElement('canvas');
    fogPicture.width = 192;
    fogPicture.height = 96;
    const g = fogPicture.getContext('2d')!;
    for (let k = 0; k < 14; k++) {
      const x = 40 + hash(k, 1, 71) * 112;
      const y = 32 + hash(k, 2, 71) * 32;
      const r = 18 + hash(k, 3, 71) * 20;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(170,185,225,0.22)');
      gr.addColorStop(1, 'rgba(170,185,225,0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = strength;
  const time = still ? 0 : t;
  const spanX = W + 260;
  const spanY = H + 130;
  for (let k = 0; k < 7; k++) {
    const wide = 170 + (k % 3) * 40;
    const x = ((((k * 97 + time * (3 + (k % 3) * 2) - camX) % spanX) + spanX) % spanX) - 220;
    const y = ((((k * 131 + Math.sin(time * 0.15 + k) * 8 - camY) % spanY) + spanY) % spanY) - 100;
    ctx.drawImage(fogPicture, x, y, wide, wide / 2);
  }
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = smooth;
}

// ---------- fire ----------

const FIRE: Record<'ember' | 'hell', string[]> = {
  ember: ['#7a1c0c', '#d8481a', '#ff8a2a', '#ffd45a', '#fff4c8'],
  hell: ['#4a0a2c', '#b81a4a', '#ff4a5a', '#ff9a6a', '#ffe6c8'],
};
const fireFrames: Partial<Record<'ember' | 'hell', HTMLCanvasElement[]>> = {};
/** Eight pictures of a small pixel fire, 12 wide and 16 high, licking upward. */
export function firePictures(kind: 'ember' | 'hell'): HTMLCanvasElement[] {
  const had = fireFrames[kind];
  if (had) return had;
  const pal = FIRE[kind];
  const W = 12;
  const H = 16;
  const made: HTMLCanvasElement[] = [];
  for (let f = 0; f < 8; f++) {
    made.push(small(W, H, (px) => {
      const phase = (f / 8) * Math.PI * 2;
      for (let x = 0; x < W; x++) {
        const u = (x - 5.5) / 6;
        // two tongues that take turns, over a low wide base
        const lick = Math.max(
          (1 - Math.abs(u + 0.28) * 2.1) * (0.72 + 0.28 * Math.sin(phase + 0.4)),
          (1 - Math.abs(u - 0.3) * 2.3) * (0.72 + 0.28 * Math.sin(phase + 2.8)),
          (1 - Math.abs(u) * 1.15) * 0.42,
        );
        const h = Math.max(0, Math.round(lick * 14 + Math.sin(phase * 2 + x * 1.9) * 1.2));
        for (let k = 0; k < h; k++) {
          const up = k / Math.max(1, h);
          const mid = 1 - Math.abs(u);
          const heat = (1 - up) * 0.75 + mid * 0.45;
          px(x, H - 1 - k, 1, 1, pal[heat > 0.95 ? 4 : heat > 0.76 ? 3 : heat > 0.52 ? 2 : heat > 0.3 ? 1 : 0]);
        }
      }
      // a spark thrown off the top
      if (f % 3 === 0) px(3 + f, 1, 1, 1, pal[3]);
    }));
  }
  fireFrames[kind] = made;
  return made;
}

/** A patch of burnt earth, rough at the edges, 32 across. */
let scorchPicture: HTMLCanvasElement | null = null;
export function scorch(): HTMLCanvasElement {
  scorchPicture ??= small(32, 20, (px) => {
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < 32; x++) {
        const d = Math.hypot((x - 15.5) / 16, (y - 9.5) / 10) + (hash(x >> 1, y >> 1, 81) - 0.5) * 0.45;
        if (d < 0.9) px(x, y, 1, 1, d < 0.45 ? '#160806' : '#24100a');
      }
    }
  });
  return scorchPicture;
}

// ---------- eyes ----------

let eyeCache = new WeakMap<CanvasImageSource & object, HTMLCanvasElement>();
/**
 * The lit parts of one of the dead, on their own: its eyes, and whatever else of it burns bright.
 * Drawn over the dark, they're what you see of it before it steps into the light.
 */
export function eyesOf(img: HTMLCanvasElement): HTMLCanvasElement {
  const had = eyeCache.get(img);
  if (had) return had;
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  // Only the upper part, where a face is, and only vivid pixels.
  for (let i = 0; i < d.data.length; i += 4) {
    const y = Math.floor(i / 4 / c.width);
    const [r, gr, b] = [d.data[i], d.data[i + 1], d.data[i + 2]];
    const hi = Math.max(r, gr, b);
    const lo = Math.min(r, gr, b);
    if (y > c.height * 0.62 || hi < 170 || (hi - lo) / hi < 0.5) d.data[i + 3] = 0;
  }
  g.putImageData(d, 0, 0);
  eyeCache.set(img, c);
  return c;
}

// ---------- colour washes ----------

let washes = new Map<string, WeakMap<HTMLCanvasElement, HTMLCanvasElement>>();
/** A sprite's outline filled with one colour, to lay over it thinly (chilled, sick, hexed). */
export function washed(white: HTMLCanvasElement, col: string): HTMLCanvasElement {
  let of = washes.get(col);
  if (!of) washes.set(col, (of = new WeakMap()));
  let c = of.get(white);
  if (!c) {
    c = document.createElement('canvas');
    c.width = white.width;
    c.height = white.height;
    const g = c.getContext('2d')!;
    g.drawImage(white, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = col;
    g.fillRect(0, 0, c.width, c.height);
    of.set(white, c);
  }
  return c;
}

// A phone may wipe hidden pictures while the game is in the background: paint them afresh.
onCanvasReset(() => {
  cache.clear();
  lightCache.clear();
  fogPicture = null;
  scorchPicture = null;
  delete fireFrames.ember;
  delete fireFrames.hell;
  eyeCache = new WeakMap();
  washes = new Map();
});
