// The Hollow's new look: ground that lies in drifts, buildings with roofs and signs of their own,
// trees and lamps you can walk behind, crows and a cat, and prints left in the snow. Drawing
// only; hollow.ts decides what's where, and lights it with the Night Shift's light.

import { darken, grave, groundFor, hash, lighten, paintGround, setDress, type Dress, type Ground, type Px } from './hollow-art';
import { drift, lampPost, small } from './night-art';
import type { GroundLook } from './isle-looks';
import { onCanvasReset } from './sprites';

const T = 16;
type RGB = [number, number, number];
const rgbOf = (hex: string): RGB => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** "r,g,b", the way the lights want their colour. */
export const lightRgb = (hex: string) => rgbOf(hex).join(',');

// ---------- the dark, by place and season ----------

/** What the night leaves of the colours where no light falls. */
export function nightTone(area: string, dress: Dress): RGB {
  if (area === 'cloister') return dress === 'midwinter' ? [82, 112, 122] : [86, 120, 98];
  if (dress === 'midwinter') return [92, 104, 160];
  if (dress === 'harvest') return [134, 108, 126];
  return [102, 108, 156];
}

// ---------- pictures, painted once ----------

const pictures = new Map<string, HTMLCanvasElement>();
onCanvasReset(() => pictures.clear());
function once(key: string, make: () => HTMLCanvasElement): HTMLCanvasElement {
  let c = pictures.get(key);
  if (!c) {
    if (pictures.size > 160) pictures.delete(pictures.keys().next().value!);
    pictures.set(key, (c = make()));
  }
  return c;
}

/** How far a pixel is from the nearest tile (within `reach`) that `is` says yes to; `reach` if none is near. */
function nearTile(px: number, py: number, reach: number, is: (x: number, y: number) => boolean): number {
  const tx = Math.floor(px / T);
  const ty = Math.floor(py / T);
  let best = reach;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dy) || !is(tx + dx, ty + dy)) continue;
      const ex = dx < 0 ? px - tx * T + 1 : dx > 0 ? (tx + 1) * T - px : 0;
      const ey = dy < 0 ? py - ty * T + 1 : dy > 0 ? (ty + 1) * T - py : 0;
      best = Math.min(best, Math.hypot(ex, ey));
    }
  }
  return best;
}

/** Rewrite a painted canvas pixel by pixel: `at` gives a new colour, or null to leave it. */
function retouch(ctx: CanvasRenderingContext2D, W: number, H: number, at: (x: number, y: number) => RGB | null) {
  const img = ctx.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = at(x, y);
      if (!c) continue;
      const i = (y * W + x) * 4;
      img.data[i] = c[0];
      img.data[i + 1] = c[1];
      img.data[i + 2] = c[2];
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

const SNOW = ['#4a5866', '#66749a', '#8090b2', '#97a6c4', '#b2c0da'].map(rgbOf);
/** How high the snow is heaped at a spot. */
const mound = (x: number, y: number) => drift(x / 19, y / 10, 53) * 0.8 + drift(x / 6, y / 4, 54) * 0.2;
const ICE = ['#33586f', '#41708a', '#5588a3', '#72a5bd'].map(rgbOf);

/** An outdoor area's still ground: grass or snow in drifts, cobbles worn at the edges, water, the woods round it. */
export function sceneGround(id: string, map: string[], isPath: (c: string) => boolean, dress: Dress): HTMLCanvasElement {
  return once(`ground|${id}|${dress ?? ''}`, () => {
    const R = map.length;
    const C = map[0].length;
    const W = C * T;
    const H = R * T;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const px: Px = (x, y, w, h, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, w, h);
    };
    const snow = dress === 'midwinter';
    const base = groundFor(id);
    // Brighter than it should look: the night is laid over it afterwards.
    const up = (hex: string) => lighten(hex, 22);
    const g: Ground = snow
      ? { ...base, grass: ['#3a4a4c', '#3f4f50', '#445556'], blade: '#5c7068', tip: '#9aa8b4', path: ['#686179', '#5e576e', '#3b3648'] }
      : { ...base, grass: [up(base.grass[0]), up(base.grass[1]), up(base.grass[2])], blade: up(base.blade), tip: lighten(base.tip, 30), path: [up(base.path[0]), up(base.path[1]), lighten(base.path[2], 12)] };
    setDress(snow ? null : dress);
    paintGround(ctx, map.map((row) => row.replace(/#/g, '.')), isPath, g);
    setDress(dress);
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= C || y >= R ? '#' : map[y][x]);
    const wet = (x: number, y: number) => at(x, y) === '~';
    const road = (x: number, y: number) => isPath(at(x, y));
    const grassy = g.grass.map(rgbOf);
    const moss = rgbOf(lighten(g.grass[1], 10));
    const earth = rgbOf(dress === 'harvest' ? '#4a3626' : '#3a332f');
    const ice = id === 'mere';
    const bank = rgbOf(snow ? '#8593ab' : '#3a342c');
    retouch(ctx, W, H, (x, y) => {
      const tx = Math.floor(x / T);
      const ty = Math.floor(y / T);
      const rough = hash(x, y, 43) - 0.5;
      const v = drift(x / 34, y / 34, 41) * 0.62 + drift(x / 11, y / 11, 42) * 0.38 + rough * 0.05;
      if (wet(tx, ty)) {
        const d = nearTile(x, y, 14, (a, b) => !wet(a, b)) + (drift(x / 5, y / 5, 44) - 0.5) * 5;
        if (d < 2) return bank;
        if (ice) {
          if (d < 3.2) return rgbOf('#a9cfe0');
          if (snow && v > 0.57 && d < 30) return v > 0.66 ? SNOW[3] : v > 0.61 ? SNOW[2] : [104, 146, 170];
          const s = drift(x / 22, y / 14, 46) + (d < 7 ? 0.25 : 0) + rough * 0.08;
          return ICE[s > 0.8 ? 3 : s > 0.55 ? 2 : s > 0.3 ? 1 : 0];
        }
        if (d < 3.2) return [84, 128, 148];
        const deep = Math.min(1, d / 12);
        return [34 - 16 * deep, 66 - 30 * deep, 88 - 34 * deep];
      }
      if (road(tx, ty)) {
        const d = nearTile(x, y, 9, (a, b) => !road(a, b) && !wet(a, b));
        // cobbles go under the grass or snow at their edges
        const lip = (6 - d) * 0.06 + (drift(x / 5, y / 5, 47) - 0.5) * 0.55;
        if (snow) {
          const s = v * 0.8 + Math.max(0, lip) + 0.05;
          if (s > 0.68) return SNOW[s > 0.8 ? 3 : s > 0.73 ? 2 : 1];
          // and a dusting in the joints, away from where people walk
          return s > 0.52 && hash(x, y, 50) < (s - 0.5) * 2 ? SNOW[1] : null;
        }
        return lip > 0.24 ? grassy[Math.floor(hash(x >> 1, y >> 1, 48) * 3)] : null;
      }
      if (snow) {
        const s = v + 0.05;
        if (s < 0.33) return null;
        // it lies in mounds: the side toward the moon is lit, the far side falls into blue shade
        const lean = (mound(x, y) - mound(x + 1, y + 3)) * 6.5 + (hash(x >> 1, y, 49) - 0.5) * 0.45;
        const k = (s > 0.56 ? 3 : s > 0.45 ? 2.2 : s > 0.38 ? 1.2 : 0) + Math.max(-1.6, Math.min(1.2, lean));
        // a sparkle on the deepest of it
        if (k > 2.4 && hash(x, y, 45) < 0.012) return [232, 240, 252];
        return SNOW[Math.max(0, Math.min(4, Math.round(k)))];
      }
      if (v > 0.66 && rough > -0.1) return moss;
      if (v < 0.27 && rough > 0) return earth;
      return null;
    });
    if (ice) cracks(px, map);
    litter(px, map, snow, g);
    woods(px, map, snow, dress);
    return canvas;
  });
}

/** Small things lying about: dead grass standing through the snow, stones, fallen twigs, mushrooms. */
function litter(px: Px, map: string[], snow: boolean, g: Ground) {
  for (let y = 1; y < map.length - 1; y++) {
    for (let x = 1; x < map[0].length - 1; x++) {
      if (map[y][x] !== '.') continue;
      const X = x * T + 2 + Math.floor(hash(x, y, 620) * 9);
      const Y = y * T + 4 + Math.floor(hash(x, y, 621) * 8);
      const r = hash(x, y, 622);
      if (r < 0.3) {
        const c = snow ? '#6b5f52' : lighten(g.tip, 12);
        for (const [dx, h] of [[0, 4], [2, 5], [3, 3], [5, 4]]) {
          px(X + dx, Y - h, 1, h, c);
          if (hash(x + dx, y, 623) < 0.6) px(X + dx + 1, Y - h, 1, 1, lighten(c, 24));
        }
        px(X - 1, Y, 8, 1, snow ? '#66749a' : darken(g.grass[0], 8));
      } else if (r < 0.44) {
        px(X, Y - 2, 5, 3, '#59546a');
        px(X + 1, Y - 3, 3, 1, snow ? '#dbe5f5' : '#7d7890');
        px(X, Y - 2, 2, 1, '#7d7890');
        px(X + 6, Y, 2, 1, '#59546a');
        px(X, Y + 1, 6, 1, snow ? '#66749a' : darken(g.grass[0], 10));
      } else if (r < 0.52) {
        px(X, Y, 6, 1, '#54402f');
        px(X + 2, Y - 1, 2, 1, '#6f5640');
        px(X + 5, Y - 2, 1, 2, '#54402f');
      } else if (r < 0.57 && !snow) {
        px(X, Y - 2, 3, 2, '#b5563c');
        px(X + 1, Y, 1, 2, '#d8cdb0');
        px(X, Y - 2, 1, 1, '#e8a080');
      }
    }
  }
}

/** Long cracks wandering across the ice. */
function cracks(px: Px, map: string[]) {
  const wet = (x: number, y: number) => map[Math.floor(y / T)]?.[Math.floor(x / T)] === '~';
  for (let k = 0; k < 9; k++) {
    let x = (6.5 + hash(k, 1, 300) * 9) * T;
    let y = (5 + hash(k, 2, 300) * 5) * T;
    let a = hash(k, 3, 300) * Math.PI * 2;
    for (let i = 0; i < 46; i++) {
      if (hash(k, i, 301) < 0.16) a += (hash(k, i, 302) - 0.5) * 1.8;
      x += Math.cos(a);
      y += Math.sin(a) * 0.7;
      if (!wet(x - 3, y) || !wet(x + 3, y) || !wet(x, y - 3) || !wet(x, y + 4)) break;
      px(Math.round(x), Math.round(y), 1, 1, '#b9dcec');
      px(Math.round(x), Math.round(y) + 1, 1, 1, '#2c5068');
    }
  }
}

/** Dark pines crowding the edges of the map, with the railings in front of them along the top and bottom. */
function woods(px: Px, map: string[], snow: boolean, dress: Dress) {
  const R = map.length;
  const C = map[0].length;
  const pine = (cx: number, foot: number, h: number, k: number) => {
    const body = ['#121c26', '#16222c', '#1a2832'][k % 3];
    for (let i = 0; i < h; i++) {
      const w = 1 + Math.floor((i % 5) * 0.7 + (i / h) * 5);
      px(cx - w, foot - h + i, w * 2 + 1, 1, body);
      px(cx - w, foot - h + i, w, 1, lighten(body, 8));
      if (snow && i % 5 === 4 && i < h - 1) px(cx - w, foot - h + i, w + 1, 1, '#7d8ba6');
    }
    if (snow) px(cx, foot - h, 1, 2, '#a9b7d0');
  };
  for (let y = 1; y < R - 1; y++) {
    for (const x of [0, C - 1]) {
      if (map[y][x] !== '#') continue;
      px(x * T, y * T, T, T, '#0e1620');
      for (let k = 0; k < 3; k++) pine(x * T + 2 + k * 5 + Math.floor(hash(x, y, 310 + k) * 3), y * T + 14 + Math.floor(hash(x, y, 320 + k) * 5), 15 + Math.floor(hash(x, y, 330 + k) * 6), k);
    }
  }
  for (const y of [0, R - 1]) {
    for (let x = 0; x < C; x++) {
      if (map[y][x] !== '#') continue;
      const X = x * T;
      const Y = y * T;
      if (y === 0) {
        px(X, Y, T, 13, '#0b111c');
        for (let k = 0; k < 4; k++) pine(X + 1 + k * 4, Y + 14, 9 + Math.floor(hash(x, k, 340) * 6), k + x);
      }
    }
  }
  setDress(dress);
  for (const y of [0, R - 1]) for (let x = 0; x < C; x++) if (map[y][x] === '#') rail(px, x * T, y * T, snow);
}

/** Tall iron railings on a low stone footing, with a capped post now and then. */
function rail(px: Px, X: number, Y: number, snow: boolean) {
  px(X, Y + 12, T, 4, '#2d2938');
  px(X, Y + 12, T, 1, snow ? '#a9b7d0' : '#4a4459');
  for (let x = 0; x < T; x += 5) px(X + x, Y + 13, 1, 3, '#211d2a');
  for (let b = 1; b < T; b += 3) {
    px(X + b, Y + 2, 1, 10, '#4b4560');
    px(X + b, Y + 1, 1, 1, snow ? '#dfe8f8' : '#8a82a8');
  }
  px(X, Y + 4, T, 1, '#5d5675');
  px(X, Y + 9, T, 1, '#5d5675');
  if (snow) px(X, Y + 3, T, 1, '#8b98b2');
  if (hash(X, Y, 11) < 0.22) {
    px(X + 4, Y - 1, 8, 17, '#4a4459');
    px(X + 4, Y - 1, 2, 17, '#655e78');
    px(X + 10, Y - 1, 2, 17, '#322d3f');
    px(X + 3, Y - 2, 10, 2, snow ? '#c9d5ea' : '#7b7390');
    for (let y = 3; y < 15; y += 4) px(X + 4, Y + y, 8, 1, '#38334a');
  }
}

// ---------- trees and lamps ----------

/** A tree's picture: 26 wide and 38 high, its foot at the bottom middle. */
export function treePicture(x: number, y: number, yews: number, dress: Dress): HTMLCanvasElement {
  const v = Math.floor(hash(x, y, 13) * 4);
  const yew = hash(x, y, 12) < yews;
  return once(`tree|${yew}|${v}|${dress ?? ''}`, () => small(26, 38, (px) => (yew ? pineTree(px, v, dress === 'midwinter') : bareTree(px, v, dress))));
}

function pineTree(px: Px, v: number, snow: boolean) {
  px(12, 33, 3, 5, '#4a3626');
  px(12, 33, 1, 5, '#6a4e36');
  const tiers: [number, number, number][] = [[26, 9, 12], [18, 9, 10], [10, 9, 7], [3, 8, 4]];
  tiers.forEach(([top, h, half], k) => {
    for (let i = 0; i < h; i++) {
      const w = Math.max(1, Math.round((half * (i + 2)) / (h + 1)));
      const wob = hash(v, k * 10 + i, 350) < 0.3 ? 1 : 0;
      px(13 - w - wob, top + i, w * 2 + wob, 1, '#1f3a2c');
      px(13 - w - wob, top + i, Math.max(1, Math.round(w * 0.9)), 1, '#2f5540');
      px(13 + Math.round(w * 0.5), top + i, Math.round(w * 0.5), 1, '#172c22');
      // needles hang ragged along the lower edge
      if (i === h - 1) for (let n = -w; n < w; n += 2) px(13 + n, top + h, 1, 1 + (hash(v, n + k * 30, 351) < 0.5 ? 1 : 0), n < 0 ? '#274836' : '#172c22');
    }
    if (snow) {
      for (let i = 1; i < h - 1; i++) {
        const w = Math.max(1, Math.round((half * (i + 2)) / (h + 1)));
        const a = Math.floor(w * (0.55 + hash(v, k * 9 + i, 352) * 0.45));
        if (i < h * 0.62) px(13 - w, top + i, a, 1, i < 3 ? '#e2eaf8' : '#bccae2');
        if (hash(v, k * 9 + i, 353) < 0.4) px(13 + Math.floor(w * 0.4), top + i, 2, 1, '#93a3c2');
      }
    }
  });
  px(12, 0, 2, 4, snow ? '#e2eaf8' : '#2f5540');
}

function bareTree(px: Px, v: number, dress: Dress) {
  const flip = v % 2 === 1;
  const p = (x: number, y: number, w: number, h: number, c: string) => px(flip ? 26 - x - w : x, y, w, h, c);
  const bark = '#4b382a';
  const lit = '#77593f';
  const dark = '#2e2119';
  // roots, then a trunk that leans
  p(8, 36, 11, 2, bark);
  p(6, 37, 3, 1, dark);
  p(18, 37, 3, 1, dark);
  for (let y = 14; y < 37; y++) {
    const x = 11 + Math.round(Math.sin(y / 7 + v) * 1.1);
    p(x, y, 5, 1, bark);
    p(x, y, 1, 1, lit);
    p(x + 1, y, 1, 1, y % 5 === 2 ? dark : lit);
    p(x + 4, y, 1, 1, dark);
  }
  p(13, 25, 2, 3, '#160f0c');
  // boughs: each a crooked line that thins out and forks
  const tips: [number, number][] = [];
  const bough = (x: number, y: number, a: number, n: number, wide: number, k: number) => {
    for (let i = 0; i < n; i++) {
      a += (hash(v * 7 + k, i, 360) - 0.5) * 0.5;
      x += Math.cos(a);
      y += Math.sin(a);
      const w = i < n * 0.5 ? wide : 1;
      p(Math.round(x), Math.round(y), w, w, bark);
      if (w > 1) p(Math.round(x), Math.round(y), 1, 1, lit);
      if (dress === 'midwinter' && Math.abs(Math.cos(a)) > 0.35) p(Math.round(x), Math.round(y) - 1, w, 1, '#c6d3ea');
      if (wide > 1 && i === Math.floor(n * 0.55)) bough(x, y, a + (k % 2 ? 0.8 : -0.8), Math.floor(n * 0.55), 1, k + 10);
    }
    tips.push([Math.round(x), Math.round(y)]);
  };
  bough(12, 17, -2.5, 11, 2, 1);
  bough(14, 16, -0.7, 11, 2, 2);
  bough(13, 15, -1.6, 12, 2, 3);
  bough(12, 22, -2.9, 6, 1, 4);
  if (dress === 'harvest') {
    const LEAF = ['#c0662a', '#a8391f', '#d9a03a', '#8a5a28'];
    tips.forEach(([x, y], i) => {
      for (let k = 0; k < 7; k++) p(x - 2 + Math.floor(hash(i, k, 370) * 5), y - 1 + Math.floor(hash(i, k, 371) * 4), 2, 1, LEAF[(i + k) % 4]);
    });
  } else if (v === 2) {
    p(8, 20, 3, 3, '#1a1512');
    p(8, 21, 1, 1, '#f2c14e');
    p(10, 21, 1, 1, '#f2c14e');
  }
}

export const lampPicture = (snow: boolean) => once(`lamp|${snow}`, () => small(12, 27, (px) => lampPost(px, snow)));

/** A headstone as the new look has it: paler, since the night darkens it again. */
export const gravePicture = (x: number, y: number, dress: Dress) =>
  once(`grave|${Math.floor(hash(x, y, 15) * 3)}|${hash(x, y, 16) < 0.5}|${dress ?? ''}`, () => small(16, 16, (px) => grave((a, b, w, h, c) => px(a, b, w, h, c === '#1e1a16' || c === '#26201b' ? '#4a4038' : lighten(c, 14)), 0, 0, x, y, true)));

/**
 * Where an area's lamp posts stand: on the line between a path and the grass beside it, where
 * nobody's feet go, so the maps keep every square they had. In tiles; `y` is the row they stand on.
 */
export function lampSpots(map: string[], isPath: (c: string) => boolean, most: number): { x: number; y: number }[] {
  const found: { x: number; y: number; k: number }[] = [];
  for (let y = 2; y < map.length - 1; y++) {
    for (let x = 2; x < map[0].length - 1; x++) {
      const a = map[y][x - 1];
      const b = map[y][x];
      const above = map[y - 1][x];
      if (!((a === '.' && isPath(b)) || (isPath(a) && b === '.')) || /[a-z]/.test(a + b)) continue;
      // clear of roofs, trees, and the fire
      if (/[A-Z@+1-9]/.test(above + map[y - 1][x - 1])) continue;
      found.push({ x, y, k: hash(x, y, 380) });
    }
  }
  found.sort((p, q) => p.k - q.k);
  const out: { x: number; y: number }[] = [];
  const fires: { x: number; y: number }[] = [];
  map.forEach((row, y) => [...row].forEach((c, x) => c === 'W' && fires.push({ x, y })));
  for (const f of found) {
    if (out.length >= most) break;
    if (out.some((o) => Math.hypot(o.x - f.x, o.y - f.y) < 5) || fires.some((o) => Math.hypot(o.x - f.x, o.y - f.y) < 3.5)) continue;
    out.push({ x: f.x, y: f.y });
  }
  return out;
}

// ---------- buildings ----------

const EMBLEMS: Record<string, string[]> = {
  skull: ['.bbbbb.', 'bbbbbbb', 'b..b..b', 'bbb.bbb', '.bbbbb.', '.b.b.b.'],
  stair: ['ggg....', '..g....', '..ggg..', '....g..', '....ggg', '......g'],
  anvil: ['ssssss.', '.sssssS', '...ss..', '..sSs..', '.sssss.'],
  crown: ['y..y..y', 'yy.y.yy', 'yyyyyyy', 'yrybyry', 'yyyyyyy'],
  book: ['.bbbbb.', 'gbbbbbg', 'gbSSSbg', 'gbbbbbg', 'gbSSSbg', 'ggggggg'],
  cloak: ['..yyy..', '.ggggg.', '.ggGgg.', 'gggGggg', 'gggGggg', 'gg.G.gg'],
  spade: ['..www..', '...w...', '...w...', '..sss..', '..sss..', '...s...'],
  mug: ['.bbbb..', 'yyyyyy.', 'yyyyy.y', 'yyyyyy.', 'yyyyy..'],
  hammer: ['.sssss.', '.sssss.', '...w...', '...w...', '...w...'],
  herb: ['..g.g..', '.ggggg.', 'g.gGg.g', '..gGg..', '...G...', '...G...'],
  paw: ['.b.b.b.', '.b.b.b.', '.......', '..bbb..', '.bbbbb.', '.bb.bb.'],
  candle: ['...y...', '...o...', '..bbb..', '..bbb..', '..bbb..', '.wwwww.'],
  bell: ['...y...', '..yyy..', '..yyy..', '.yyyyy.', 'yyyyyyy', '...o...'],
  cross: ['..rrr..', '..rrr..', 'rrrrrrr', 'rrrrrrr', '..rrr..', '..rrr..'],
};

export interface House {
  wall: string;
  roof: string;
  glow: string;
  kind: string;
  w: number;
  h: number;
  /** The middle of the door, from the left of the plot; -1 for none. */
  door: number;
  emblem?: string;
  timber?: boolean;
  dress: Dress;
}

/** A building's picture and what in it gives light. Its plot starts at (OX, OY) in the picture. */
export interface Built {
  img: HTMLCanvasElement;
  windows: { x: number; y: number; w: number; h: number; c: string }[];
  /** Where the smoke comes out. */
  chimney: { x: number; y: number } | null;
  /** The line its string of lights hangs along: from, to, height. */
  eave: { x0: number; x1: number; y: number } | null;
  /** Where its name goes. */
  sign: number;
}
export const OX = 8;
export const OY = 28;

const built = new Map<string, Built>();
onCanvasReset(() => built.clear());

export function building(b: House): Built {
  const key = JSON.stringify(b);
  let made = built.get(key);
  if (made) return made;
  made = { img: null as unknown as HTMLCanvasElement, windows: [], chimney: null, eave: null, sign: 11 };
  const m = made;
  made.img = small(b.w + OX * 2, b.h + OY + 6, (raw) => {
    const px: Px = (x, y, w, h, c) => w > 0 && h > 0 && raw(Math.round(x) + OX, Math.round(y) + OY, Math.round(w), Math.round(h), c);
    if (b.kind === 'chapel') chapel(px, b, m);
    else if (b.kind === 'tower') tower(px, b, m);
    else if (b.kind === 'mine') mine(px, b, m);
    else if (b.kind === 'stairs') vault(px, b, m);
    else house(px, b, m);
  });
  built.set(key, made);
  return made;
}

/** Laid stone, each block its own shade, lit from the upper left. */
function stones(px: Px, x: number, y: number, w: number, h: number, base: string, k = 0) {
  px(x, y, w, h, darken(base, 18));
  for (let r = 0; r * 4 < h; r++) {
    let sx = x - (r % 2 ? 3 : 0);
    let i = 0;
    while (sx < x + w) {
      const sw = 5 + Math.floor(hash(r, i, 400 + k) * 4);
      const a = Math.max(x, sx);
      const e = Math.min(x + w, sx + sw - 1);
      const sh = Math.min(3, h - r * 4);
      if (e > a) {
        const c = lighten(base, Math.floor((hash(r, i, 410 + k) - 0.4) * 22));
        px(a, y + r * 4, e - a, sh, c);
        px(a, y + r * 4, e - a, 1, lighten(c, 12));
      }
      sx += sw;
      i++;
    }
  }
}

/** Plaster between dark beams. */
function timbers(px: Px, x: number, y: number, w: number, h: number, base: string) {
  const plaster = lighten(base, 38);
  px(x, y, w, h, plaster);
  for (let i = 0; i < w * h * 0.06; i++) px(x + Math.floor(hash(i, w, 420) * w), y + Math.floor(hash(i, h, 421) * h), 2, 1, lighten(base, 28));
  const beam = darken(base, 26);
  for (let i = 0; i <= Math.round(w / 16); i++) {
    const bx = Math.min(x + w - 2, Math.round(x + (i * w) / Math.round(w / 16)));
    px(bx, y, 2, h, beam);
    px(bx, y, 1, h, lighten(beam, 14));
  }
  px(x, y, w, 2, beam);
  px(x, y + h - 2, w, 2, beam);
}

/** An arched doorway with a step, light standing in it. */
function doorway(px: Px, c: number, foot: number, b: House, wide = 10, high = 13) {
  const x = c - wide / 2;
  const y = foot - high;
  const frame = lighten(b.wall, 34);
  px(x - 2, y + 1, wide + 4, high - 1, frame);
  px(x - 1, y, wide + 2, 1, frame);
  px(x, y - 1, wide, 1, lighten(frame, 16));
  px(x - 2, y + 1, 1, high - 1, lighten(frame, 16));
  px(x, y + 1, wide, high - 1, '#0a070e');
  if (!b.glow) {
    px(x + 1, y + 2, wide - 2, high - 2, darken(b.wall, 8));
    px(x + wide / 2, y + 2, 1, high - 2, '#0a070e');
    return;
  }
  // light pooling toward the floor of the doorway
  const [r, g, bl] = rgbOf(b.glow);
  for (let i = 0; i < high - 1; i++) {
    const k = Math.pow(i / (high - 2), 1.6) * 0.75 + 0.06;
    px(x + 1, y + 1 + i, wide - 2, 1, `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(bl * k)})`);
  }
  px(x - 2, foot, wide + 4, 2, lighten(b.wall, 26));
  px(x - 2, foot + 1, wide + 4, 1, darken(b.wall, 4));
}

/** A window with a sill; lit ones are remembered, to shine over the dark. */
function pane(px: Px, x: number, y: number, b: House, m: Built, w = 6, h = 7, c = '#ffc266') {
  px(x - 1, y, w + 2, h + 1, '#1c1520');
  px(x, y - 1, w, 1, '#1c1520');
  px(x - 1, y + h + 1, w + 2, 1, b.dress === 'midwinter' ? '#d5e0f2' : lighten(b.wall, 36));
  if (b.glow) m.windows.push({ x, y, w, h, c });
  else {
    px(x, y, w, h, '#27222f');
    // boarded over
    for (let i = 0; i < w; i++) px(x + i, y + 1 + Math.floor(i * 0.6), 1, 2, '#54412f');
  }
}

/** Snow lying on a slope: thick along the top, breaking up lower down. */
function snowOn(px: Px, x: number, y: number, w: number, k: number, much: number) {
  let run = 0;
  for (let i = 0; i <= w; i++) {
    const v = i < w && drift((x + i) / 7, k / 4, 430) * 0.75 + drift((x + i) / 3, k / 2, 431) * 0.25 < much;
    if (v) run++;
    else if (run) {
      px(x + i - run, y, run, 1, much > 0.85 ? '#e4ecfa' : much > 0.55 ? '#ccd8ec' : '#a9b8d2');
      run = 0;
    }
  }
}

function chimneyStack(px: Px, x: number, top: number, b: House, m: Built) {
  stones(px, x, top, 6, 14, darken(b.wall, 2), 5);
  px(x - 1, top - 1, 8, 2, lighten(b.wall, 24));
  if (b.dress === 'midwinter') px(x - 1, top - 2, 8, 1, '#e4ecfa');
  m.chimney = { x: x + 1, y: top - 3 };
}

function house(px: Px, b: House, m: Built) {
  const { w, h } = b;
  const snow = b.dress === 'midwinter';
  const ruin = b.kind === 'ruin';
  const wall = lighten(b.wall, 20);
  const roof = lighten(b.roof, 24);
  const RIDGE = -8;
  const EAVE = 12;
  const lived = Boolean(b.glow) && !ruin && w >= 48;
  if (lived) chimneyStack(px, w - 15, RIDGE - 6, b, m);
  if (b.timber) timbers(px, 2, EAVE, w - 4, h - EAVE, wall);
  else stones(px, 2, EAVE, w - 4, h - EAVE, wall, w);
  // a footing of bigger, darker stones, and the shade under the eaves
  for (let x = 2; x < w - 2; x += 7) {
    px(x, h - 4, Math.min(6, w - 2 - x), 4, lighten(b.wall, 6 + Math.floor(hash(x, w, 440) * 12)));
    px(x, h - 4, Math.min(6, w - 2 - x), 1, lighten(b.wall, 30));
  }
  px(2, EAVE, w - 4, 2, darken(b.wall, 14));
  px(w - 6, EAVE + 2, 4, h - EAVE - 2, 'rgba(8,5,20,0.28)');
  // the roof: courses of shingles, narrowing to the ridge
  for (let y = RIDGE; y < EAVE; y++) {
    const up = (EAVE - 1 - y) / (EAVE - 1 - RIDGE);
    const inset = Math.round(up * 8) - 2;
    const course = Math.floor((EAVE - 1 - y) / 3);
    const foot = (EAVE - 1 - y) % 3 === 0;
    for (let x = inset; x < w - inset; x++) {
      const tile = Math.floor((x + (course % 2) * 3) / 6);
      // a ruin's roof has fallen in on one side
      if (ruin && x > w * 0.5 + Math.sin(course * 2.1) * 4 - (1 - up) * 2) {
        if (x % 9 === 3) px(x, y, 2, 1, darken(b.roof, 2));
        continue;
      }
      const joint = (x + (course % 2) * 3) % 6 === 0;
      let c = lighten(roof, Math.floor((hash(tile, course, 450) - 0.5) * 18) + Math.round(up * 10) - (x > w * 0.66 ? 9 : 0));
      if (foot) c = darken(c, 16);
      else if (joint) c = darken(c, 12);
      px(x, y, 1, 1, c);
    }
    if (snow) snowOn(px, inset, y, ruin ? Math.round(w * 0.5) - inset : w - inset * 2, y + w, up > 0.86 ? 1 : 0.28 + up * 0.42);
  }
  if (!ruin) {
    px(6, RIDGE - 1, w - 12, 1, snow ? '#f1f6ff' : lighten(roof, 26));
    if (snow) px(9, RIDGE - 2, w - 20, 1, '#e4ecfa');
    // the eave, with snow slumped along it and icicles
    px(-2, EAVE - 1, w + 4, 2, darken(roof, 26));
    if (snow) {
      for (let x = -2; x < w + 2; x++) {
        const lump = drift(x / 5, w, 460);
        px(x, EAVE - 2 - (lump > 0.5 ? 1 : 0), 1, 2 + (lump > 0.5 ? 1 : 0), lump > 0.5 ? '#f1f6ff' : '#ccd8ec');
      }
      for (let x = 0; x < w; x += 3) if (hash(x, w, 461) < 0.6) px(x, EAVE + 1, 1, 1 + Math.floor(hash(x, w, 462) * 3), '#bfe2f4');
    } else px(-2, EAVE - 1, w + 4, 1, lighten(roof, 8));
    m.eave = { x0: 0, x1: w, y: EAVE + 1 };
  } else {
    // broken rafters and a wall that ends in the air
    for (let i = 0; i < 4; i++) px(w * 0.55 + i * 6, EAVE - 3 - hash(i, w, 470) * 5, 2, 6, darken(b.roof, 4));
    if (snow) snowOn(px, w * 0.5, EAVE - 1, w * 0.5 - 2, w, 0.7);
  }
  if (b.door >= 0 && b.emblem) gable(px, b, wall, roof, snow);
  // windows either side of the door
  if (!ruin) {
    const d = b.door < 0 ? w / 2 : b.door;
    const spots = w >= 72 ? [d - 30, d - 17, d + 11, d + 24] : [d - 18, d + 12];
    for (const x of spots) if (x > 3 && x < w - 9) pane(px, Math.round(x), h - 15, b, m);
  } else if (w >= 48) pane(px, Math.round(b.door > w / 2 ? 6 : w - 14), h - 15, { ...b, glow: '' }, m);
  if (b.door >= 0) doorway(px, b.door, h, b);
  if (snow) drifted(px, w, h, b.door);
  if (b.emblem === 'spade') {
    // a spade leaning by the door, and a stack of firewood
    px(b.door + 9, h - 11, 1, 9, '#8a6a4e');
    px(b.door + 8, h - 4, 3, 4, '#9aa3b5');
  }
  if (b.emblem === 'mug') barrel(px, b.door - 13, h - 8);
  if (b.emblem === 'anvil' || b.emblem === 'hammer') {
    px(b.door + 9, h - 5, 7, 2, '#7d879c');
    px(b.door + 11, h - 3, 3, 3, '#4b5264');
  }
}

function barrel(px: Px, x: number, y: number) {
  px(x, y, 6, 8, '#7d5a38');
  px(x, y, 2, 8, '#9a744c');
  px(x, y + 2, 6, 1, '#3a2a1c');
  px(x, y + 6, 6, 1, '#3a2a1c');
}

/** Snow banked against the foot of a wall, clear of the door. */
function drifted(px: Px, w: number, h: number, door: number) {
  for (let x = 0; x < w; x++) {
    if (door >= 0 && Math.abs(x - door) < 9) continue;
    const up = Math.round(drift(x / 6, w, 480) * 4);
    px(x, h - up, 1, up + 1, '#b4c1d8');
    px(x, h - up, 1, 1, '#dbe5f5');
  }
}

/** A gable over the door with the trade of the place carved in it. */
function gable(px: Px, b: House, wall: string, roof: string, snow: boolean) {
  const c = b.door;
  const TOP = -7;
  const FOOT = 11;
  for (let y = TOP; y < FOOT; y++) {
    const half = Math.round((y - TOP) * 0.72) + 1;
    px(c - half, y, half * 2, 1, lighten(wall, 6));
    px(c - half, y, 2, 1, snow ? '#f1f6ff' : lighten(roof, 34));
    px(c + half - 2, y, 2, 1, snow ? '#b7c5dd' : lighten(roof, 6));
    px(c - half + 2, y, 1, 1, darken(roof, 14));
  }
  px(c - 1, TOP - 2, 2, 3, snow ? '#f1f6ff' : lighten(roof, 34));
  const rows = EMBLEMS[b.emblem!];
  if (!rows) return;
  const pal: Record<string, string> = { b: '#efe6d0', g: lighten(b.glow, 10), G: darken(b.glow, 60), s: '#b9c4d8', S: '#6d7890', y: '#ffd05e', o: '#ff9a3c', r: '#e0485a', w: '#9a744c' };
  const y0 = 3;
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== '.' && px(c - 3 + x - 0.5, y0 + y, 1, 1, pal[ch] ?? '#efe6d0')));
}

function chapel(px: Px, b: House, m: Built) {
  const { w, h } = b;
  const snow = b.dress === 'midwinter';
  const wall = lighten(b.wall, 22);
  const roof = lighten(b.roof, 22);
  const c = b.door >= 0 ? b.door : w / 2;
  // the aisles, low on either side; the right one has lost its roof
  stones(px, 2, 20, w - 4, h - 20, wall, 3);
  for (let y = 10; y < 21; y++) {
    const inset = Math.round((20 - y) * 0.7);
    px(inset, y, c - inset, 1, (20 - y) % 3 === 0 ? darken(roof, 14) : roof);
    if (snow) snowOn(px, inset, y, c - inset, y + 7, 0.9 - (y - 10) * 0.05);
  }
  for (let k = 0; k < 3; k++) for (let i = 0; i < 7; i++) px(c + 24 + k * 7 - i * 0.5, 19 - i, 2, 1, darken(roof, 6));
  for (let x = c + 20; x < w - 2; x++) {
    const up = Math.floor(hash(x >> 2, 1, 490) * 5);
    px(x, 20 - up, 1, up, wall);
    if (snow) px(x, 19 - up, 1, 1, '#ccd8ec');
  }
  // the nave's front: a tall steep gable
  const half = 20;
  const TOP = -14;
  for (let y = TOP; y < h; y++) {
    const e = Math.min(half, Math.round((y - TOP) * 0.85) + 1);
    px(c - e, y, e * 2, 1, wall);
  }
  for (let r = 0; r * 4 < h - TOP; r++) {
    for (let i = 0; i < 7; i++) {
      const y = TOP + r * 4;
      const e = Math.min(half, Math.round((y - TOP) * 0.85) + 1);
      const x = c - half + i * 6 + (r % 2) * 3;
      const a = Math.max(x, c - e);
      const z = Math.min(x + 5, c + e);
      if (z - a < 2) continue;
      const col = lighten(wall, Math.floor((hash(r, i, 491) - 0.45) * 22) - (x > c + 6 ? 8 : 0));
      px(a, y, z - a, 3, col);
      px(a, y, z - a, 1, lighten(col, 10));
    }
  }
  for (let y = TOP; y < TOP + 24; y++) {
    const e = Math.round((y - TOP) * 0.85) + 2;
    px(c - e, y, 3, 1, snow ? '#f1f6ff' : lighten(roof, 30));
    px(c + e - 3, y, 3, 1, snow ? '#b7c5dd' : lighten(roof, 4));
  }
  // buttresses
  for (const x of [c - half - 2, c + half - 1]) {
    px(x, 14, 3, h - 14, lighten(wall, x < c ? 16 : -4));
    px(x - 1, 13, 5, 2, snow ? '#e4ecfa' : lighten(wall, 26));
  }
  // the cross on top
  px(c - 1, TOP - 9, 2, 10, '#d5cdb8');
  px(c - 4, TOP - 6, 8, 2, '#d5cdb8');
  // a round window, its glass still whole
  const R = 6;
  const cy = 6;
  for (let y = -R - 1; y <= R + 1; y++) {
    const e = Math.sqrt(Math.max(0, (R + 1) ** 2 - y * y));
    px(c - e, cy + y, e * 2, 1, darken(wall, 34));
  }
  for (let y = -R; y <= R; y++) {
    const e = Math.floor(Math.sqrt(R * R - y * y));
    if (y !== 0) {
      m.windows.push({ x: c - e, y: cy + y, w: e - 0, h: 1, c: b.glow });
      m.windows.push({ x: c + 1, y: cy + y, w: Math.max(0, e - 1), h: 1, c: lighten(b.glow, -30) });
    }
  }
  for (const x of [8, w - 14]) lancet(px, x, h - 20, b, m, wall);
  doorway(px, c, h, b, 12, 16);
  m.sign = h - 26;
  if (snow) drifted(px, w, h, c);
}

function lancet(px: Px, x: number, y: number, b: House, m: Built, wall: string) {
  px(x - 1, y, 6, 13, darken(wall, 36));
  px(x, y - 1, 4, 1, darken(wall, 36));
  px(x + 1, y - 2, 2, 1, darken(wall, 36));
  m.windows.push({ x: x + 1, y, w: 2, h: 12, c: b.glow });
  px(x - 1, y + 13, 6, 1, b.dress === 'midwinter' ? '#d5e0f2' : lighten(wall, 24));
}

function tower(px: Px, b: House, m: Built) {
  const { w, h } = b;
  const snow = b.dress === 'midwinter';
  const wall = lighten(b.wall, 22);
  const c = b.door >= 0 ? b.door : w / 2;
  const half = Math.min(15, w / 2 - 4);
  // what's left of an outer wall
  for (let x = 1; x < w - 1; x++) {
    if (Math.abs(x - c) < half) continue;
    const up = 7 + Math.floor(hash(x >> 2, 3, 500) * 7);
    px(x, h - up, 1, up, lighten(wall, (x >> 2) % 2 ? -8 : -2));
    if (snow) px(x, h - up - 1, 1, 2, '#ccd8ec');
  }
  const TOP = -12;
  stones(px, c - half, TOP, half * 2, h - TOP, wall, 9);
  px(c - half, TOP, 2, h - TOP, lighten(wall, 18));
  px(c + half - 7, TOP, 7, h - TOP, 'rgba(8,5,20,0.26)');
  // the battlements stand out over the wall
  px(c - half - 2, TOP - 2, half * 2 + 4, 5, lighten(wall, 6));
  px(c - half - 2, TOP + 3, half * 2 + 4, 1, darken(wall, 26));
  for (let i = 0; i < 5; i++) {
    const x = c - half - 2 + i * ((half * 2 + 4 - 5) / 4);
    px(x, TOP - 7, 5, 6, lighten(wall, 10));
    px(x, TOP - 7, 5, 1, snow ? '#f1f6ff' : lighten(wall, 28));
  }
  for (let y = TOP + 12; y < h - 24; y += 15) {
    px(c - 3, y - 1, 6, 10, darken(wall, 34));
    m.windows.push({ x: c - 2, y, w: 4, h: 8, c: b.glow });
  }
  doorway(px, c, h, b);
  m.sign = h - 22;
  if (snow) drifted(px, w, h, c);
}

/** A mouth in a hillside, held up with timber. */
function mine(px: Px, b: House, m: Built) {
  const { w, h } = b;
  const snow = b.dress === 'midwinter';
  const rock = lighten(b.wall, 14);
  const c = b.door >= 0 ? b.door : w / 2;
  for (let x = 0; x < w; x++) {
    const hump = Math.sin((x / (w - 1)) * Math.PI);
    const top = Math.round(20 - Math.sqrt(Math.max(0, hump)) * 25 - drift(x / 5, w, 510) * 5);
    for (let y = top; y < h; y++) {
      const v = drift(x / 6, y / 4, 511) + (x < w * 0.45 ? 0.12 : -0.08);
      px(x, y, 1, 1, lighten(rock, Math.round((v - 0.5) * 44)));
    }
    if (snow) {
      const deep = 2 + Math.round(drift(x / 4, w, 512) * 6);
      px(x, top, 1, deep, '#ccd8ec');
      px(x, top - 1, 1, 2, '#f1f6ff');
    } else px(x, top, 1, 1, lighten(rock, 26));
  }
  const half = 11;
  px(c - half, 12, half * 2, h - 12, '#0a070e');
  const [r, g, bl] = rgbOf(b.glow || '#5a5a6a');
  for (let i = 0; i < h - 14; i++) {
    const k = (i / (h - 14)) ** 2 * 0.55;
    px(c - half + 3, 14 + i, half * 2 - 6, 1, `rgb(${Math.round(10 + r * k)},${Math.round(7 + g * k)},${Math.round(14 + bl * k)})`);
  }
  for (const x of [c - half - 1, c + half - 2]) {
    px(x, 9, 4, h - 9, '#6f5037');
    px(x, 9, 1, h - 9, '#94704e');
  }
  px(c - half - 4, 8, half * 2 + 8, 4, '#6f5037');
  px(c - half - 4, 8, half * 2 + 8, 1, snow ? '#f1f6ff' : '#94704e');
  // rails run out of it
  for (const x of [c - 4, c + 3]) px(x, h - 7, 1, 9, '#98a2b6');
  for (let y = h - 6; y < h + 2; y += 3) px(c - 6, y, 12, 1, '#5a4030');
  m.sign = 1;
}

/** A stone gate over steps that go down into the light. */
function vault(px: Px, b: House, m: Built) {
  const { w, h } = b;
  const snow = b.dress === 'midwinter';
  const wall = lighten(b.wall, 24);
  stones(px, 0, 2, w, h - 2, wall, 14);
  for (let y = -6; y < 3; y++) {
    const inset = Math.round((2 - y) * 0.9);
    px(inset, y, w - inset * 2, 1, lighten(wall, y % 3 === 0 ? 2 : 12));
    if (snow) snowOn(px, inset, y, w - inset * 2, y + 40, y < -3 ? 1 : 0.55);
  }
  px(-1, 2, w + 2, 2, snow ? '#e4ecfa' : lighten(wall, 28));
  for (const x of [0, w - 6]) {
    px(x, 4, 6, h - 4, lighten(wall, x ? -2 : 12));
    px(x, 4, 1, h - 4, lighten(wall, 24));
    for (let y = 8; y < h; y += 6) px(x, y, 6, 1, darken(wall, 14));
    px(x - 1, h - 3, 8, 3, lighten(wall, 16));
  }
  // steps, brighter the deeper they go
  const [r, g, bl] = rgbOf(b.glow);
  const x0 = 6;
  const wide = w - 12;
  px(x0, 12, wide, h - 12, '#0a070e');
  const n = Math.floor((h - 14) / 3);
  for (let i = 0; i < n; i++) {
    const k = 0.62 - (i / n) * 0.42;
    const inset = n - i;
    px(x0 + inset, 13 + i * 3, wide - inset * 2, 3, `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(bl * k)})`);
    px(x0 + inset, 13 + i * 3 + 2, wide - inset * 2, 1, '#0d0a14');
  }
  m.sign = 4;
  if (snow) for (const x of [-1, w - 6]) px(x, h - 4, 8, 1, '#dbe5f5');
}

// ---------- your isle ----------

const rounded = (px: Px, cx: number, cy: number, r: number, c: string, top: string) => {
  for (let y = -r; y <= r; y++) {
    const e = Math.round(Math.sqrt(r * r - y * y));
    px(cx - e, cy + y, e * 2 + 1, 1, c);
    // lit in leafy clumps over the top left
    if (y < 1) for (let x = -e; x < e * 0.5; x += 2) if (hash(cx + x, cy + y, 630) < 0.62 - (x + y + r) * 0.05) px(cx + x, cy + y, 2, 1, top);
  }
};

/** The isle's ground: soft shores, mottled grass, brambles where nobody has cleared, and water that deepens. */
export function isleGround(L: GroundLook, map: string[], land: number): HTMLCanvasElement {
  return once(`isle|${L.id}|${land}`, () => {
    const R = map.length;
    const C = map[0].length;
    const c = document.createElement('canvas');
    c.width = C * T;
    c.height = R * T;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    const px: Px = (x, y, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, w, h);
    };
    const at = (x: number, y: number) => map[y]?.[x] ?? '~';
    const dry = (x: number, y: number) => at(x, y) >= '0' && at(x, y) <= '2';
    const up = (hex: string, by: number) => rgbOf(lighten(hex, by));
    // pale ground (snow) needs no help; dark ground is lifted, since the night goes over it
    const lift = rgbOf(L.grass[0])[1] > 120 ? 0 : 38;
    const grass = [up(L.grass[0], lift - 5), up(L.grass[0], lift), up(L.grass[1], lift + 3), up(L.grass[1], lift + 10)];
    const sand = [up(L.shore, lift + 6), up(L.fleck, lift + 8)];
    const deep = up(L.water, 6);
    const shoal = up(L.wave, 4);
    const foam = up(L.foam, -40);
    retouch(ctx, C * T, R * T, (x, y) => {
      const tx = Math.floor(x / T);
      const ty = Math.floor(y / T);
      const wob = (drift(x / 6, y / 6, 520) - 0.5) * 6;
      const v = drift(x / 24, y / 24, 521) * 0.6 + drift(x / 8, y / 8, 522) * 0.4 + (hash(x, y, 523) - 0.5) * 0.08;
      if (!dry(tx, ty)) {
        const d = nearTile(x, y, 15, dry) + wob;
        if (d < 1.5) return sand[0];
        if (d < 2.8) return foam;
        const k = Math.max(0, 1 - d / 13);
        return [0, 1, 2].map((i) => deep[i] + (shoal[i] - deep[i]) * k) as RGB;
      }
      const d = nearTile(x, y, 15, (a, b) => !dry(a, b)) + wob;
      if (d < 7) return sand[v > 0.52 ? 1 : 0];
      if (d < 9 && hash(x, y, 524) < 0.5) return sand[0];
      return grass[v < 0.36 ? 0 : v < 0.5 ? 1 : v < 0.64 ? 2 : 3];
    });
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < C; x++) {
        if (!dry(x, y)) continue;
        for (let k = 0; k < 3; k++) {
          if (hash(x, y, 530 + k) > 0.6) continue;
          const bx = x * T + 2 + Math.floor(hash(x, y, 540 + k) * 12);
          const by = y * T + 3 + Math.floor(hash(x, y, 550 + k) * 10);
          px(bx, by, 1, 3, lighten(L.tuft, lift));
          px(bx + 1, by + 1, 1, 2, lighten(L.tuft, lift - 8));
        }
      }
    }
    // the thicket: heaped brambles, back to front
    const dark = lighten(L.thicket[0], 20);
    const lit = lighten(L.thicket[1], 34);
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < C; x++) {
        if (!dry(x, y) || Number(at(x, y)) <= land) continue;
        for (let k = 0; k < 4; k++) {
          const cx = x * T + 2 + Math.floor(hash(x, y, 560 + k) * 12);
          const cy = y * T + 3 + k * 3;
          const r = 4 + Math.floor(hash(x, y, 570 + k) * 3);
          rounded(px, cx, cy + 1, r, darken(dark, 8), darken(dark, 8));
          rounded(px, cx, cy, r, dark, lit);
          if (hash(x, y, 580 + k) < 0.35) px(cx - 1, cy - 1, 1, 1, '#c9485a');
          if (hash(x, y, 590 + k) < 0.4) px(cx + 2, cy - r - 1, 1, 3, lighten(dark, 22));
        }
      }
    }
    // the jetty
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < C; x++) {
        if (at(x, y) !== ':' && at(x, y) !== '<') continue;
        const X = x * T;
        const Y = y * T;
        px(X, Y + 12, T, 3, '#170f0c');
        for (let i = 0; i < 4; i++) {
          const col = lighten('#6b4c38', Math.floor((hash(x, i, 600) - 0.5) * 20));
          px(X + i * 4, Y + 3, 4, 10, col);
          px(X + i * 4, Y + 3, 1, 10, '#3f2b1e');
          px(X + i * 4 + 1, Y + 3, 3, 1, lighten(col, 14));
        }
        if (x % 2) {
          px(X + 6, Y + 1, 3, 14, '#4a3325');
          px(X + 6, Y + 1, 1, 14, '#6f4f39');
          px(X + 6, Y, 3, 1, lighten('#6f4f39', 20));
        }
      }
    }
    return c;
  });
}

/** What each thing on the isle (or in a room) sheds: where from its corner, how far, colour, strength. */
export const ITEM_LIGHT: Record<string, [number, number, number, string, number]> = {
  lamp: [8, 3, 46, '#ffcc78', 0.9],
  candles: [8, 6, 34, '#ffbe6a', 0.75],
  brazier: [8, 4, 60, '#ff9040', 1],
  fireflies: [8, 8, 34, '#c0ea84', 0.6],
  glowcaps: [8, 9, 30, '#5fe3ff', 0.6],
  cauldron: [8, 6, 28, '#8fe06a', 0.5],
  shack: [24, 26, 40, '#ffb866', 0.4],
  cottage: [24, 26, 58, '#ffbe6a', 0.75],
  hut: [24, 26, 58, '#ffbe6a', 0.75],
  windmill: [16, 28, 40, '#ffb866', 0.5],
  tower: [16, 14, 46, '#b07cff', 0.7],
  mausoleum: [24, 26, 48, '#b07cff', 0.65],
  soulwell: [16, 16, 56, '#9fe8ff', 0.85],
  shrine: [8, 8, 40, '#ffe39a', 0.6],
  hearth: [8, 11, 84, '#ff8a3a', 1],
};

function homeBuilt(id: string, roof: string, dress: Dress): Built | null {
  const home: Partial<House> | undefined = { shack: { wall: '#4a3a2a', roof: '#3a2818', timber: true, emblem: 'spade' }, cottage: { wall: '#4b4259', roof: '#5a1622', emblem: 'candle' }, hut: { wall: '#5a4a3a', roof: '#2c4a36', timber: true, emblem: 'herb' } }[id];
  if (!home) return null;
  return building({ wall: home.wall!, roof: roof || home.roof!, timber: home.timber, emblem: home.emblem, glow: '#f2c14e', kind: 'house', w: 48, h: 32, door: 24, dress });
}
/** A house's picture on the isle, for what it hides. */
export const isleHome = (id: string, roof: string, snowy: boolean) => homeBuilt(id, roof, snowy ? 'midwinter' : null)?.img;

/** Something on the isle, as the new look has it; false for things that keep their old picture. */
export function isleThing(ctx: CanvasRenderingContext2D, id: string, X: number, Y: number, roof: string, snowy: boolean): boolean {
  const dress: Dress = snowy ? 'midwinter' : null;
  const put = (img: HTMLCanvasElement, x: number, y: number, sw = 11) => {
    ctx.fillStyle = 'rgba(8,6,24,0.32)';
    ctx.fillRect(X + 8 - sw / 2, Y + 13, sw + 2, 3);
    ctx.drawImage(img, x, y);
    return true;
  };
  if (id === 'pine' || id === 'deadtree') {
    const yew = id === 'pine';
    const v = Math.floor(hash(X / T, Y / T, 13) * 4);
    return put(once(`isle-tree|${yew}|${v}|${snowy}`, () => small(26, 38, (px) => (yew ? pineTree(px, v, snowy) : bareTree(px, v, dress)))), X - 5, Y - 23, 14);
  }
  if (id === 'lamp') return put(lampPicture(snowy), X + 2, Y - 11, 8);
  const b = homeBuilt(id, roof, dress);
  if (!b) return false;
  ctx.fillStyle = 'rgba(8,6,24,0.32)';
  ctx.fillRect(X + 3, Y + 31, 49, 3);
  ctx.drawImage(b.img, X - OX, Y - OY);
  for (const w of b.windows) {
    ctx.fillStyle = w.c;
    ctx.fillRect(X + w.x, Y + w.y, w.w, w.h);
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(X + w.x + 3, Y + w.y, 1, w.h);
    ctx.fillRect(X + w.x, Y + w.y + 3, w.w, 1);
  }
  return true;
}

// ---------- crows ----------

interface Crow {
  /** Where it stands, in map pixels. */
  x: number;
  y: number;
  /** Seconds since it took off, or -1 while it's down. */
  up: number;
  dir: number;
  seed: number;
}

/** A few crows about the graves: they peck and hop, and go up when you come close. */
export class Crows {
  private birds: Crow[] = [];
  private area = '';
  /** Settle them on open ground, `spots` given in tiles. */
  settle(area: string, spots: { x: number; y: number }[], n: number) {
    if (this.area === area) return;
    this.area = area;
    this.birds = spots
      .map((s) => ({ ...s, k: hash(s.x, s.y, 610) }))
      .sort((a, b) => a.k - b.k)
      .slice(0, n)
      .map((s, i) => ({ x: s.x * T + 4 + Math.floor(s.k * 97) % 8, y: s.y * T + 12, up: -1, dir: i % 2 ? 1 : -1, seed: i * 1.7 + s.x }));
  }
  leave() {
    this.area = '';
    this.birds = [];
  }
  /** Move on by `dt`; true if one was just startled. */
  update(dt: number, hx: number, hy: number): boolean {
    let startled = false;
    for (const b of this.birds) {
      if (b.up >= 0) {
        b.up += dt;
        // it comes back once you've been gone a while
        if (b.up > 14 && Math.hypot(b.x - hx, b.y - hy) > 70) b.up = -1;
      } else if (Math.hypot(b.x - hx, b.y - hy) < 26) {
        b.up = 0;
        b.dir = b.x < hx ? -1 : 1;
        startled = true;
      }
    }
    return startled;
  }
  /** Those on the ground, for drawing in among everyone else; the ones in the air go over the top. */
  each(air: boolean, draw: (y: number, paint: (px: Px, t: number) => void) => void) {
    for (const b of this.birds) {
      if (b.up > 3 || air !== b.up >= 0) continue;
      draw(b.y, (px, t) => crow(px, b, t));
    }
  }
}

function crow(px: Px, b: Crow, t: number) {
  const ink = '#1b1926';
  const sheen = '#454a70';
  const f = (x: number, w: number) => (b.dir > 0 ? x : -x - w);
  if (b.up < 0) {
    const beat = (t * 0.5 + b.seed) % 5;
    const peck = beat < 1.2 && Math.sin(t * 13) > 0;
    const X = Math.round(b.x);
    const Y = Math.round(b.y) - (beat > 4.7 ? 1 : 0);
    px(X - 3, b.y + 1, 7, 1, 'rgba(8,6,20,0.35)');
    px(X + f(-3, 6), Y - 4, 6, 3, ink);
    px(X + f(-5, 2), Y - 3, 2, 1, ink);
    px(X + f(-2, 4), Y - 4, 4, 1, sheen);
    const hy = peck ? Y - 3 : Y - 6;
    px(X + f(2, 3), hy, 3, 3, ink);
    px(X + f(5, 2), hy + 1, 2, 1, '#8a7a5a');
    px(X + f(3, 1), hy, 1, 1, '#d8dcf0');
    px(X + f(-1, 1), Y - 1, 1, 2, '#54485a');
    px(X + f(1, 1), Y - 1, 1, 2, '#54485a');
    return;
  }
  const X = Math.round(b.x + b.dir * (b.up * 34 + b.up * b.up * 16));
  const Y = Math.round(b.y - 6 - b.up * 46);
  const wing = Math.sin(b.up * 30) > 0;
  px(X - 2, Y, 5, 2, ink);
  px(X + f(2, 2), Y - 1, 2, 2, ink);
  if (wing) {
    px(X - 6, Y - 3, 4, 1, sheen);
    px(X - 4, Y - 2, 3, 1, ink);
    px(X + 3, Y - 3, 4, 1, sheen);
    px(X + 2, Y - 2, 3, 1, ink);
  } else {
    px(X - 6, Y + 2, 4, 1, ink);
    px(X - 4, Y + 1, 3, 1, sheen);
    px(X + 3, Y + 2, 4, 1, ink);
    px(X + 2, Y + 1, 3, 1, sheen);
  }
}

/** The graveyard cat by the fire: asleep until you come near, then it sits up to look at you. */
export function cat(px: Px, X: number, Y: number, near: boolean, left: boolean, t: number) {
  const fur = '#23202e';
  const edge = '#4c4560';
  const f = (x: number, w: number) => (left ? X + 12 - x - w : X + x);
  px(X + 1, Y + 9, 11, 2, 'rgba(8,6,20,0.35)');
  if (!near) {
    const breath = Math.sin(t * 1.6) > 0 ? 1 : 0;
    px(f(1, 10), Y + 5 - breath, 10, 4 + breath, fur);
    px(f(2, 8), Y + 4 - breath, 8, 1, edge);
    px(f(7, 5), Y + 5, 5, 4, fur);
    px(f(7, 1), Y + 4, 1, 1, fur);
    px(f(10, 1), Y + 4, 1, 1, fur);
    px(f(0, 7), Y + 8, 7, 1, edge);
    return;
  }
  px(f(2, 6), Y + 3, 6, 6, fur);
  px(f(2, 1), Y + 3, 1, 6, edge);
  px(f(6, 6), Y - 1, 6, 5, fur);
  px(f(6, 1), Y - 3, 1, 2, fur);
  px(f(11, 1), Y - 3, 1, 2, fur);
  const blink = Math.sin(t * 0.9) > 0.97;
  if (!blink) {
    px(f(8, 1), Y + 1, 1, 1, '#c8f06a');
    px(f(10, 1), Y + 1, 1, 1, '#c8f06a');
  }
  const flick = Math.sin(t * 3) > 0 ? 1 : 0;
  px(f(0, 2), Y + 7 - flick, 2, 1, fur);
  px(f(-1, 1), Y + 4 - flick, 1, 3, fur);
}

// ---------- fire ----------

/** Flames that lick up in tongues: `w` wide, `h` high, standing on (x, y). */
export function flames(px: Px, x: number, y: number, w: number, h: number, t: number, blue = false) {
  const pal = blue ? ['#2a7fd0', '#5fd0ff', '#c8f6ff'] : ['#e0531c', '#ff9a2e', '#ffe28a'];
  for (let i = 0; i < w; i++) {
    const k = i / (w - 1);
    const hump = Math.sin(k * Math.PI) * 0.75 + 0.25;
    const lick = 0.72 + 0.28 * Math.sin(t * 9 + i * 1.9) * Math.sin(t * 5.3 + i * 0.7);
    const full = Math.max(1, Math.round(h * hump * lick));
    px(x + i, y - full, 1, full, pal[0]);
    if (full > 2) px(x + i, y - Math.round(full * 0.72), 1, Math.round(full * 0.72), pal[1]);
    if (k > 0.22 && k < 0.78) px(x + i, y - Math.round(full * 0.4), 1, Math.round(full * 0.4), pal[2]);
  }
}
