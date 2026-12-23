// The Soul Forge's fusion, played full screen for under four seconds. A magic circle draws
// itself, half in each relic's colour, and its runes catch light one after another; the two
// relics orbit inward, sweeping their colours across the screen in a great turning spiral and
// growing white-hot, each shedding what it's made of, and the circle beats in time with the sound.
// Then it collapses on them, the air cracks, everything holds still for a blink, and the screen
// itself shatters. The new relic hangs in turning rays, cools into its own colours and shows its
// element (lightning, frost, flame...), while the scattered runes come back to ring it.
// Ascended relics get a second, wider circle, a pillar of light, and wings.
//
// Three layers: `soft` holds the big glows at half size (cheap, and blurred by being stretched),
// `pix` holds sparks and elements in the game's own chunky pixels, and the circle, the relics and
// the name are drawn sharp on the page's canvas.

import { FUSION_BY_ID, type FusedId } from './relics';
import { FRAMES, FRAME_MS } from './icon-motion';
import { motionStrip } from './relic-icons';
import { calmChosen } from './ui';

const DURATION = 4;
/** The last stretch: the light fades while the new relic glides to its place on the card underneath. */
const HAND = 0.45;
/** How far the relics' orbit is tipped toward the viewer: 1 would be a circle seen from above. */
const TILT = 0.62;
/** When the two relics collide, in seconds (matches fusionSound). */
export const IMPACT = 1.9;
/** The collision holds still this long, so it's felt. */
const HITSTOP = 0.07;
/** The circle collapses onto the relics over this long before they meet (the sound sucks in too). */
const COLLAPSE = 0.3;
/** Icons are this many pixels square. */
const N = 24;

type RGB = [number, number, number];
interface Spark { x: number; y: number; vx: number; vy: number; life: number; t: number; hot: boolean; color: RGB; drift?: boolean; pull?: number; big?: boolean }
interface Mote { ang: number; dist: number; speed: number; size: number; color: string; px: number; py: number }
interface Pane { pts: [number, number][]; x: number; y: number; dx: number; dy: number; spin: number }
interface Shard { a: number; r: number; v: number; spin: number; turn: number; img: HTMLCanvasElement }

/** What a fused relic shows of itself once it's made. */
type Element = 'storm' | 'frost' | 'fire' | 'blood' | 'steel' | 'gold' | 'souls';
const ELEMENT: Record<string, Element> = {
  plasma: 'storm', suneater: 'fire', zero: 'frost', bastion: 'frost', pyre: 'fire', eternal: 'fire', dragon: 'fire',
  vheart: 'blood', immortal: 'blood', oath: 'blood', aegis: 'steel', reaper: 'steel', twinblade: 'steel', thousand: 'steel',
  fate: 'gold', wager: 'gold', lichbook: 'souls', dracolich: 'souls',
};

const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

/** A colour from a list of evenly spaced stops. */
function ramp(stops: RGB[], v: number): RGB {
  const p = clamp(v) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(p));
  return mix(stops[i], stops[i + 1], p - i);
}
/** Metal from dull red to white-hot. */
const HEAT: RGB[] = [[58, 13, 16], [163, 36, 26], [255, 106, 31], [255, 192, 74], [255, 246, 216]];

/** What the relics going in throw off as they fly (fused ones go by the list above). */
const SHEDS: Record<string, Element> = {
  ember: 'fire', bloom: 'fire', wildfire: 'fire', candle: 'fire', lantern: 'fire', scale: 'fire', storm: 'storm', frost: 'frost', shatter: 'frost',
  fang: 'blood', heart: 'blood', pact: 'blood', phylactery: 'souls', necro: 'souls', harvest: 'souls', dice: 'gold', mark: 'gold', idol: 'gold',
  thorns: 'steel', mirror: 'steel', whirl: 'steel', pike: 'steel', echo: 'steel', whetstone: 'steel',
};
/** How each is pulled: flames and souls rise, blood, coins and snow fall. In scene pixels a second, a second. */
const PULL: Record<Element, number> = { fire: -70, souls: -34, storm: 0, frost: 22, steel: 40, blood: 80, gold: 90 };

/** When fusionSound's beats land: each comes sooner than the last, right up to the collision. */
const BEATS: number[] = [];
for (let at = 0, gap = 0.42; at < IMPACT - 0.12; gap *= 0.8) {
  BEATS.push(at);
  at += Math.max(0.06, gap);
}

/** A steady random number for a pixel. */
const speck = (x: number, y: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const g = c.getContext('2d', { willReadFrequently: false })!;
  g.imageSmoothingEnabled = false;
  return [c, g];
}

/** A relic's icon as raw pixels, 24 by 24 (an emoji is drawn that small where there's no icon). */
function pixelsOf(img: CanvasImageSource | null | undefined, emoji: string): Uint8ClampedArray {
  const [, g] = canvasOf(N, N);
  if (img) g.drawImage(img, 0, 0, N, N);
  else {
    g.font = '19px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(emoji, N / 2, N / 2 + 1);
  }
  return g.getImageData(0, 0, N, N).data;
}

/** A small seeded random, so the circle's runes come out the same each time. */
function seeded(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
}

/** One made-up rune: three or four strokes on a little grid. */
function rune(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, r: () => number) {
  const pts: [number, number][] = [[0, -1], [0, 1], [-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6], [0, 0], [-0.6, 0], [0.6, 0]];
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x, y + s);
  for (let k = 0; k < 2 + Math.floor(r() * 2); k++) {
    const a = pts[Math.floor(r() * pts.length)];
    const b = pts[Math.floor(r() * pts.length)];
    ctx.moveTo(x + a[0] * s, y + a[1] * s);
    ctx.lineTo(x + b[0] * s, y + b[1] * s);
  }
  ctx.stroke();
}

/** A stroke that runs from one relic's colour to the other's and back round the circle. */
function twoTone(g: CanvasRenderingContext2D, a: string, b: string): string | CanvasGradient {
  if (!g.createConicGradient) return a;
  const c = g.createConicGradient(0, 0, 0);
  [a, a, b, b, a].forEach((col, i) => c.addColorStop([0, 0.2, 0.42, 0.78, 1][i], col));
  return c;
}

/** The magic circle in parts, each drawn once with its glow: they then only have to be turned. */
function circleLayers(R: number, colA: string, colB: string, dpr: number, ascended: boolean) {
  const make = (glow: string, draw: (c: CanvasRenderingContext2D) => void, spread = 20, reach = 1.18) => {
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(R * reach * 2 * dpr);
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    g.translate(R * reach, R * reach);
    g.lineCap = 'round';
    // Drawn twice: once wide and blurred for the glow, once sharp on top.
    for (const pass of [0, 1]) {
      g.save();
      g.shadowColor = glow;
      g.shadowBlur = (pass ? spread * 0.3 : spread) * dpr;
      g.globalAlpha = pass ? 1 : 0.6;
      draw(g);
      g.restore();
    }
    return c;
  };
  const ring = (g: CanvasRenderingContext2D, r: number, width: number) => {
    g.lineWidth = width;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  };
  const runes = (g: CanvasRenderingContext2D, r: number, s: number, n: number, seed: number) => {
    const rnd = seeded(seed);
    for (let k = 0; k < n; k++) {
      g.save();
      g.rotate((k / n) * Math.PI * 2);
      rune(g, r, 0, s, rnd);
      g.restore();
    }
  };
  const outer = make(colA, (g) => {
    g.strokeStyle = g.fillStyle = twoTone(g, colA, colB);
    ring(g, R, 2.5);
    ring(g, R * 0.86, 2);
    ring(g, R * 1.05, 1);
    g.lineWidth = 1.4;
    g.save();
    g.globalAlpha *= 0.45;
    runes(g, R * 0.93, R * 0.038, 24, 7);
    g.restore();
    // little studs on the outermost ring
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      g.beginPath();
      g.arc(Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05, 3.5, 0, Math.PI * 2);
      g.fill();
    }
  });
  // The same runes alight, laid over the dim ones as each catches.
  const lit = make('#ffffff', (g) => {
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.7;
    runes(g, R * 0.93, R * 0.042, 24, 7);
  }, 9);
  const inner = make(colB, (g) => {
    g.strokeStyle = twoTone(g, colB, colA);
    const r = R * 0.72;
    ring(g, r, 1.6);
    // ticks round the inner ring
    g.lineWidth = 1.5;
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2;
      const l = k % 4 === 0 ? 10 : 5;
      g.beginPath();
      g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      g.lineTo(Math.cos(a) * (r - l), Math.sin(a) * (r - l));
      g.stroke();
    }
    // a six-pointed star of two triangles, one in each colour, with a small circle at each point
    g.lineWidth = 2.2;
    [colA, colB].forEach((col, n) => {
      g.strokeStyle = col;
      g.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = (n * Math.PI) / 3 + (k / 3) * Math.PI * 2 - Math.PI / 2;
        g.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86);
      }
      g.closePath();
      g.stroke();
      for (let k = 0; k < 3; k++) {
        const a = (n * Math.PI) / 3 + (k / 3) * Math.PI * 2 - Math.PI / 2;
        g.beginPath();
        g.arc(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, 5, 0, Math.PI * 2);
        g.stroke();
      }
    });
    ring(g, r * 0.3, 1.6);
  });
  // The ascended circle, wider than the rest: big runes between two rings, and eight points.
  const crown = !ascended ? null : make(colA, (g) => {
    g.strokeStyle = twoTone(g, colB, colA);
    ring(g, R * 1.14, 1.5);
    ring(g, R * 1.3, 2.5);
    g.lineWidth = 2;
    runes(g, R * 1.22, R * 0.052, 16, 19);
    for (let k = 0; k < 8; k++) {
      g.save();
      g.rotate((k / 8) * Math.PI * 2);
      g.beginPath();
      g.moveTo(R * 1.3, -R * 0.06);
      g.lineTo(R * 1.385, 0);
      g.lineTo(R * 1.3, R * 0.06);
      g.stroke();
      g.restore();
    }
  }, 20, 1.5);
  return { outer, lit, inner, crown };
}

/** The runes of the circle one by one, for when it breaks apart. */
function runeShards(R: number, colA: string, colB: string, dpr: number): Shard[] {
  const rnd = seeded(7);
  return Array.from({ length: 24 }, (_, k) => {
    const s = R * 0.06;
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(s * 5 * dpr);
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    g.translate(s * 2.5, s * 2.5);
    g.lineCap = 'round';
    g.lineWidth = 3;
    g.strokeStyle = '#ffffff';
    g.shadowColor = k % 2 ? colB : colA;
    g.shadowBlur = 10 * dpr;
    rune(g, 0, 0, s, rnd);
    return { a: (k / 24) * Math.PI * 2, r: 0, v: 0.75 + speck(k, 1) * 0.8, spin: (speck(k, 2) - 0.5) * 12, turn: 0, img: c };
  });
}

/** "#rrggbb" to "r,g,b", for colours that need an alpha. */
function rgbOf(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

/**
 * The colour of a relic's icon: drawn small, its vivid pixels averaged, then brightened, so
 * a flame reads orange and a storm yellow. Falls back to the given colour for a grey icon.
 */
function emojiColor(emoji: string, fallback: string, img?: CanvasImageSource | null): string {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return fallback;
  if (img) g.drawImage(img, 4, 4, 24, 24);
  else {
    g.font = '26px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(emoji, 16, 17);
  }
  const d = g.getImageData(0, 0, 32, 32).data;
  let r = 0, gr = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 160) continue;
    const mx = Math.max(d[i], d[i + 1], d[i + 2]);
    const mn = Math.min(d[i], d[i + 1], d[i + 2]);
    // Only the vivid pixels: skip outlines, whites and greys.
    if (mx < 70 || mx - mn < 60) continue;
    r += d[i];
    gr += d[i + 1];
    b += d[i + 2];
    n++;
  }
  if (n < 6) return fallback;
  const avg = [r / n, gr / n, b / n];
  // Push it bright: the strongest channel up to full, the rest in proportion.
  const top = Math.max(...avg, 1);
  const out = avg.map((v) => Math.round(Math.min(255, (v / top) * 255 * 0.95 + 12)));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** "#rrggbb" as numbers. */
function numbers(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const hexOf = (c: RGB) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** How far apart two colours are round the colour wheel, in degrees. */
function hueGap(a: RGB, b: RGB): number {
  const hue = ([r, g, bl]: RGB) => (Math.atan2(Math.sqrt(3) * (g - bl), 2 * r - g - bl) * 180) / Math.PI;
  const d = Math.abs(hue(a) - hue(b)) % 360;
  return Math.min(d, 360 - d);
}

/** One wing of light, opening to the right from its shoulder at (0, 30): long feathers under a bright arm. */
function wingSprite(tint: RGB): HTMLCanvasElement {
  const [c, g] = canvasOf(36, 48);
  const gold = mix([255, 196, 84], tint, 0.25);
  const arm = (u: number): [number, number] => [1 + u * 21, 30 - Math.sin(u * 1.75) * 17 - u * 2];
  const feather = (u: number, len: number, light: number) => {
    const [x, y] = arm(u);
    const a = lerp(1.25, -0.42, u ** 0.8); // the first hang down, the last point out and up
    for (const [fat, col] of [[5, mix(gold, [70, 26, 8], 0.72)], [3, mix(gold, [255, 255, 255], light)], [1, [255, 250, 226] as RGB]] as [number, RGB][]) {
      for (let k = 0; k <= len; k += 0.5) {
        const q = k / len;
        const wide = q > 0.86 ? Math.max(1, fat - 2) : fat;
        if (fat === 1 && q > 0.8) break;
        g.fillStyle = css(fat === 3 ? mix(col, gold, q * 0.6) : col);
        const bow = Math.sin(q * Math.PI) * -1.5;
        const at = fat === 1 ? -1 : 0;
        g.fillRect(Math.round(x + Math.cos(a) * k - Math.sin(a) * bow - wide / 2 + 0.5), Math.round(y + Math.sin(a) * k + Math.cos(a) * bow - wide / 2 + 0.5 + at), wide, wide);
      }
    }
  };
  for (let n = 0; n < 8; n++) feather(0.12 + (n / 7) * 0.88, 13 + n * 0.35, 0.1);
  for (let n = 0; n < 6; n++) feather(0.08 + (n / 5) * 0.8, 6.5, 0.5);
  for (let u = 0; u <= 1; u += 0.02) {
    const [x, y] = arm(u);
    g.fillStyle = '#fff6d6';
    g.fillRect(Math.round(x), Math.round(y) - 1, 2, 2);
  }
  return c;
}

/** A four-pointed twinkle. */
function twinkle(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x, y, x + s, y);
  ctx.quadraticCurveTo(x, y, x, y + s);
  ctx.quadraticCurveTo(x, y, x - s, y);
  ctx.quadraticCurveTo(x, y, x, y - s);
  ctx.fill();
}

/** The colour a relic's art leans toward, as "r,g,b" (for tinting the card that shows it). */
export function tintOf(img: CanvasImageSource | null | undefined, fallback: string): string {
  return rgbOf(emojiColor('', fallback, img));
}

/**
 * `onHandoff` is called once as the light starts to fade, so the caller can put the relic's card
 * up underneath; `target` then says where the relic sits on that card, and the one drawn here
 * glides onto it, so the card seems to form round the relic the forge just made. `nameTarget`
 * does the same for the name: where it sits on the card, how big, and in what colour.
 */
export function playFusion(opts: { id?: string; a: string; b: string; out: string; name: string; ascended: boolean; onDone: () => void; onHandoff?: () => void; target?: () => DOMRect | null; nameTarget?: () => { rect: DOMRect; size: number; color: string } | null; aImg?: CanvasImageSource | null; bImg?: CanvasImageSource | null; outImg?: CanvasImageSource | null }) {
  if (calmChosen()) return opts.onDone();
  // The forge's own colour (blue, or gold when ascended) lights the new relic; the two relics
  // going in each bring their own colour to the circle, their trails, the sparks and the waves.
  const color = opts.ascended ? '#f2c14e' : '#7fb4ff';
  // The name is set in the theme's own lettering, the same as the card it lands on.
  const nameFont = getComputedStyle(document.documentElement).getPropertyValue('--gothic').trim() || '"Pirata One", Georgia, serif';
  const colA = numbers(emojiColor(opts.a, color, opts.aImg));
  let colB = numbers(emojiColor(opts.b, opts.ascended ? '#ffb35a' : '#c9a8ff', opts.bImg));
  // Two relics of much the same colour still get two that can be told apart.
  if (hueGap(colA, colB) < 32) colB = [[90, 170, 255], [190, 120, 255], [255, 150, 60]].map((c) => c as RGB).sort((p, q) => hueGap(q, colA) - hueGap(p, colA))[0];
  const colOut = numbers(emojiColor(opts.out, color, opts.outImg));
  const element = ELEMENT[opts.id ?? ''] ?? 'gold';
  const white: RGB = [255, 255, 255];
  const [fromA, fromB] = (FUSION_BY_ID[opts.id as FusedId]?.from ?? []).map((id) => ELEMENT[id] ?? SHEDS[id]);
  const hexA = hexOf(colA);
  const hexB = hexOf(colB);

  const pxOut = pixelsOf(opts.outImg, opts.out);
  // The relics move in here as they do on their cards: every frame of each one's loop.
  const loopOf = (id: string | undefined, img: CanvasImageSource | null | undefined): Uint8ClampedArray[] | null => {
    const strip = id && img ? motionStrip(id) : null;
    const g = strip?.getContext('2d');
    return g ? Array.from({ length: FRAMES }, (_, i) => g.getImageData(i * N, 0, N, N).data) : null;
  };
  const loopOut = loopOf(opts.id, opts.outImg);
  /** The new relic's frame just now, timed so its loop starts over as the card's own icon starts. */
  const frameAt = (after: number) => (((Math.floor(((after - (DURATION - HAND - IMPACT)) * 1000) / FRAME_MS) % FRAMES) + FRAMES) % FRAMES);
  let painted = -1;
  let foot = 0;
  for (let i = 0; i < N * N; i++) if (pxOut[i * 4 + 3] > 120) foot = Math.max(foot, Math.floor(i / N));
  /** A relic as its own pixels, inside a dark edge, each pixel coloured by `at`. */
  const [relicC, rg] = canvasOf(N + 2, N + 2);
  const relicImg = rg.createImageData(N + 2, N + 2);
  const paintRelic = (px: Uint8ClampedArray, at: (x: number, y: number, own: RGB) => RGB, edge: number) => {
    const d = relicImg.data;
    d.fill(0);
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && px[(y * N + x) * 4 + 3] > 120;
    for (let y = -1; y <= N; y++) {
      for (let x = -1; x <= N; x++) {
        const i = ((y + 1) * (N + 2) + x + 1) * 4;
        const j = (y * N + x) * 4;
        const c = on(x, y) ? at(x, y, [px[j], px[j + 1], px[j + 2]]) : null;
        if (!c && !(on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) continue;
        d[i] = c ? c[0] : 14;
        d[i + 1] = c ? c[1] : 8;
        d[i + 2] = c ? c[2] : 22;
        d[i + 3] = c ? 255 : 255 * edge;
      }
    }
    rg.putImageData(relicImg, 0, 0);
    return relicC;
  };
  /** A relic drawn plain, and as a shape of solid light for when it's white-hot. */
  const pair = (id: string | undefined, img: CanvasImageSource | null | undefined, emoji: string): [HTMLCanvasElement[], HTMLCanvasElement] => {
    const px = pixelsOf(img, emoji);
    const plain = (loopOf(id, img) ?? [px]).map((frame) => {
      const [c, p] = canvasOf(N + 2, N + 2);
      p.drawImage(paintRelic(frame, (_x, _y, own) => own, 0.8), 0, 0);
      return c;
    });
    const [hot, q] = canvasOf(N + 2, N + 2);
    q.drawImage(paintRelic(px, () => [255, 250, 232], 0), 0, 0);
    return [plain, hot];
  };
  const [idA, idB] = FUSION_BY_ID[opts.id as FusedId]?.from ?? [];
  const relicA = pair(idA, opts.aImg, opts.a);
  const relicB = pair(idB, opts.bImg, opts.b);

  const wing = opts.ascended ? wingSprite(colOut) : null;

  const canvas = document.createElement('canvas');
  canvas.className = 'fusion-fx';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const HALF = 0.4; // the soft layer's size against the page
  const fine = Math.min(1.5, dpr); // the circle's own sharpness: it's glowing and turning
  // The page's canvas starts sharp, and goes down a step if this device can't keep up.
  let res = dpr;
  let slow = 0;
  let lean = false; // slower still: do without the far background

  let w = 0, h = 0, cx = 0, cy = 0, R = 0;
  // The pixel layer: S page pixels to each of its own, W by H of them, (mx, my) in the middle.
  let S = 5, W = 0, H = 0, mx = 0, my = 0;
  let softC: HTMLCanvasElement, soft: CanvasRenderingContext2D;
  let pixC: HTMLCanvasElement, gl: CanvasRenderingContext2D;
  let blurC: HTMLCanvasElement, blur: CanvasRenderingContext2D;
  let layers: ReturnType<typeof circleLayers>;
  let shards: Shard[] = [];
  // Where the air cracks: jagged spokes, and the panes between them that the screen breaks into.
  let spokes: [number, number][][] = [];
  let panes: Pane[] = [];
  let snap: HTMLCanvasElement | null = null;
  const size = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * res;
    canvas.height = h * res;
    cx = w / 2;
    cy = h * 0.46;
    R = Math.min(w, h) * (opts.ascended ? 0.33 : 0.37);
    S = Math.max(3, Math.round((Math.min(w, h) * 0.29) / N));
    W = Math.ceil(w / S) + 2;
    H = Math.ceil(h / S) + 2;
    mx = Math.floor(W / 2);
    my = Math.floor(H * 0.46);
    [softC, soft] = canvasOf(w * HALF, h * HALF);
    [pixC, gl] = canvasOf(W, H);
    [blurC, blur] = canvasOf(W / 3, H / 3);
    blur.imageSmoothingEnabled = true;
    layers = circleLayers(R, hexA, hexB, fine, opts.ascended);
    shards = runeShards(R, hexA, hexB, fine);
    const far = Math.hypot(w, h) * 0.75;
    const SPOKES = 11;
    spokes = Array.from({ length: SPOKES }, (_, i) => [0, 0.07, 0.15, 0.24, 0.36, 0.52, 0.7, 0.88, 1.1].map((d, j): [number, number] => {
      const a = ((i + (j ? (speck(i, 40) - 0.5) * 0.75 + (speck(i, j) - 0.5) * (j < 3 ? 0.7 : 0.4) : 0)) / SPOKES) * Math.PI * 2 + 0.3;
      const q = far * d * (j % 2 || j === 8 ? 1 : 0.78 + speck(j, i) * 0.44);
      return [cx + Math.cos(a) * q, cy + Math.sin(a) * q];
    }));
    panes = [];
    spokes.forEach((one, i) => {
      const two = spokes[(i + 1) % SPOKES];
      for (let j = 0; j < 4; j++) {
        const e = j * 2;
        const pts = j ? [one[e], one[e + 1], one[e + 2], two[e + 2], two[e + 1], two[e]] : [one[0], one[1], one[2], two[2], two[1]];
        const x = pts.reduce((n, q) => n + q[0], 0) / pts.length;
        const y = pts.reduce((n, q) => n + q[1], 0) / pts.length;
        const d = Math.hypot(x - cx, y - cy) || 1;
        const v = far * (0.5 + speck(i, j + 9) * 0.9);
        panes.push({ pts, x, y, dx: ((x - cx) / d) * v, dy: ((y - cy) / d) * v, spin: (speck(j, i + 4) - 0.5) * 5 });
      }
    });
  };
  size();
  window.addEventListener('resize', size);

  const motes: Mote[] = [];
  const sparks: Spark[] = [];
  const trailA: { x: number; y: number }[] = [];
  const trailB: { x: number; y: number }[] = [];
  // Stars that twinkle round the new relic once it's made.
  const stars = Array.from({ length: 16 }, (_, i) => ({ a: (i / 16) * Math.PI * 2 + i, d: 0.5 + ((i * 37) % 10) / 20, s: 5 + (i % 4) * 2.5, ph: i * 0.7 }));
  let burst = false;
  let done = false;
  let handed = false;
  let shed = 0;
  let slammed = false;
  const start = performance.now();
  let last = start;

  const finish = () => {
    if (done) return;
    done = true;
    window.removeEventListener('resize', size);
    canvas.remove();
    opts.onDone();
  };
  // Tap to skip.
  canvas.addEventListener('pointerdown', finish);

  /** A line of whole pixels. */
  const line = (c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, fat = 1) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) c.fillRect(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), fat, fat);
  };
  const bolt = (x0: number, y0: number, x1: number, y1: number, jag: number, fat = 1) => {
    let x = x0, y = y0;
    const steps = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 7));
    for (let i = 1; i <= steps; i++) {
      const nx = lerp(x0, x1, i / steps) + (i < steps ? (Math.random() - 0.5) * jag : 0);
      const ny = lerp(y0, y1, i / steps) + (i < steps ? (Math.random() - 0.5) * jag : 0);
      line(gl, x, y, nx, ny, fat);
      x = nx;
      y = ny;
    }
  };

  /** What the new relic is made of, breaking out round it. `u` is seconds since the last blow. */
  const showElement = (u: number, x: number, y: number) => {
    const fade = clamp((1.7 - u) / 0.4);
    gl.globalAlpha = fade;
    const bright = css(mix(colOut, [255, 255, 255], 0.55));
    const deep = css(colOut);
    if (element === 'fire') {
      // It burns: tongues of flame climb round it and let go.
      for (let k = 0; k < 90; k++) {
        const v = (speck(k, 1) + u * (1.5 + speck(k, 2))) % 1;
        const a = speck(k, 3) * Math.PI * 2;
        const px = x + Math.cos(a) * 13 * (1 - v * 0.5) + Math.sin(v * 7 + k) * 1.5;
        const py = y + Math.sin(a) * 11 + 4 - v * (24 + speck(k, 4) * 14);
        const big = v < 0.35 ? 4 : v < 0.65 ? 3 : v < 0.85 ? 2 : 1;
        gl.globalAlpha = fade * clamp(u / 0.15);
        gl.fillStyle = css(ramp(HEAT, 1.02 - v * 0.8));
        gl.fillRect(Math.round(px - big / 2), Math.round(py - big / 2), big, big);
      }
    } else if (element === 'storm') {
      // One great bolt down onto it, then smaller ones leaping off.
      if (u < 0.22) {
        gl.fillStyle = deep;
        bolt(x + 8, -2, x, y, 16, 3);
        gl.fillStyle = '#ffffff';
        bolt(x + 8, -2, x, y, 14, 1);
      } else if (Math.random() < 0.75) {
        const a = Math.random() * Math.PI * 2;
        const r = 20 + Math.random() * 16;
        gl.fillStyle = Math.random() < 0.4 ? '#ffffff' : bright;
        bolt(x + Math.cos(a) * 11, y + Math.sin(a) * 11, x + Math.cos(a) * r, y + Math.sin(a) * r, 9);
      }
    } else if (element === 'frost') {
      // Spikes of ice shoot out round it and stand there; snow drifts down.
      const out = easeOut(clamp(u / 0.22));
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2 + 0.2;
        const long = (k % 2 ? 9 : 17) * out;
        for (let j = 0; j <= long; j++) {
          const wide = Math.max(1, Math.round((1 - j / (long + 1)) * 4));
          gl.fillStyle = j > long - 3 ? '#ffffff' : k % 2 ? 'rgb(96,170,235)' : 'rgb(168,226,255)';
          gl.fillRect(Math.round(x + Math.cos(a) * (13 + j) - wide / 2), Math.round(y + Math.sin(a) * (13 + j) - wide / 2), wide, wide);
        }
      }
      gl.fillStyle = '#e8f8ff';
      for (let k = 0; k < 40; k++) gl.fillRect(Math.round((speck(k, 1) * W + Math.sin(u * 2 + k) * 4) % W), Math.round((speck(k, 2) * H + u * (14 + (k % 5) * 6)) % H), k % 6 ? 1 : 2, k % 6 ? 1 : 2);
    } else if (element === 'blood') {
      // It beats: hearts of light thud outward, two by two.
      for (const beat of [0.06, 0.26, 0.86, 1.06]) {
        const p = (u - beat) / 0.6;
        if (p <= 0 || p >= 1) continue;
        gl.globalAlpha = fade * (1 - p);
        gl.fillStyle = p < 0.3 ? bright : deep;
        const r = (0.9 + easeOut(p) * 1.7);
        for (let k = 0; k < 90; k++) {
          const a = (k / 90) * Math.PI * 2;
          const hx = 16 * Math.sin(a) ** 3;
          const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
          gl.fillRect(Math.round(x + hx * r), Math.round(y + hy * r), 2, 2);
        }
      }
    } else if (element === 'steel') {
      // Cuts through the dark, one after another, each gone as fast as it came.
      [[0.08, 0.6], [0.24, -0.7], [0.4, 0.05], [0.56, 1.2]].forEach(([at, tilt], i) => {
        const p = (u - at) / 0.34;
        if (p <= 0 || p >= 1) return;
        const dir = i % 2 ? -1 : 1;
        for (let k = -52; k <= 52; k++) {
          const s = (k + 52) / 104;
          if (s > p * 2.2 || s < p * 1.7 - 0.7) continue;
          const wide = Math.max(1, Math.round((1 - Math.abs(k) / 52) * 7 * (1 - p)));
          const bow = (1 - (k / 52) ** 2) * 9 * dir;
          gl.fillStyle = wide > 2 ? '#ffffff' : bright;
          gl.fillRect(Math.round(x + Math.cos(tilt) * k * dir - Math.sin(tilt) * bow), Math.round(y + Math.sin(tilt) * k * dir + Math.cos(tilt) * bow), wide, wide);
        }
      });
    } else if (element === 'gold') {
      // Coins thrown up, turning over as they fall.
      for (let k = 0; k < 26; k++) {
        const vx = (speck(k, 3) - 0.5) * 90;
        const vy = -(50 + speck(k, 4) * 75);
        const px = x + vx * u;
        const py = y + vy * u + 80 * u * u;
        const turn = Math.abs(Math.cos(u * 9 + k));
        const wide = Math.max(1, Math.round(turn * 4));
        gl.fillStyle = '#a86a14';
        gl.fillRect(Math.round(px - wide / 2), Math.round(py), wide, 4);
        gl.fillStyle = turn > 0.8 ? '#fff6c8' : '#f2c14e';
        gl.fillRect(Math.round(px - wide / 2), Math.round(py), Math.max(1, wide - 1), 3);
      }
    } else if (element === 'souls') {
      // Wisps wind up round it out of the floor.
      for (let k = 0; k < 6; k++) {
        for (let j = 0; j < 16; j++) {
          const v = u - j * 0.022 - k * 0.05;
          if (v < 0) continue;
          const a = v * 4.2 + (k / 6) * Math.PI * 2;
          const r = 20 + Math.sin(v * 3 + k) * 4 + v * 5;
          const big = j < 2 ? 3 : j < 7 ? 2 : 1;
          gl.globalAlpha = fade * (1 - j / 16);
          gl.fillStyle = j < 2 ? '#f0fff8' : bright;
          gl.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.45 + 22 - v * 26), big, big);
        }
      }
    }
    gl.globalAlpha = 1;
  };


  /** A soft disc of light on the soft layer. */
  const orb = (x: number, y: number, r: number, stops: [number, RGB, number][]) => {
    if (r <= 0) return;
    const g = soft.createRadialGradient(x, y, 0, x, y, r);
    for (const [at, c, a] of stops) g.addColorStop(at, css(c, a));
    soft.fillStyle = g;
    soft.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const ringPath = (r: number) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.92, 0, 0, Math.PI * 2);
  };
  /** One part of the circle, turned, scaled, and shown only as far round as it has been drawn. */
  const layer = (img: HTMLCanvasElement, turn: number, scale: number, alpha: number, drawn = 1) => {
    if (alpha <= 0 || drawn <= 0) return;
    const L = img.width / fine;
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.translate(cx, cy);
    ctx.scale(scale, scale * 0.92);
    ctx.rotate(turn);
    if (drawn < 1) {
      // from both relics' sides at once, each half the way round
      ctx.beginPath();
      for (const from of [0, Math.PI]) {
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, L, from, from + Math.PI * drawn);
      }
      ctx.clip();
    }
    ctx.drawImage(img, -L / 2, -L / 2, L, L);
    ctx.restore();
  };

  const frame = (now: number) => {
    if (done) return;
    // (a frame's own time can be a hair before the moment this started)
    const real = Math.max(0, now - start) / 1000;
    const dt = clamp((now - last) / 1000, 0, 0.05);
    if (now - last > 26) slow++;
    if (slow > 5 && res <= 1) lean = true;
    if (slow > 5 && res > 1 && Math.abs(last - start - (IMPACT + 0.1) * 1000) > 150) {
      res = Math.max(1, res * 0.7);
      slow = 0;
      canvas.width = w * res;
      canvas.height = h * res;
    }
    last = now;
    if (real >= DURATION) return finish();
    // The collision stops the clock for a moment.
    const held = real >= IMPACT && real < IMPACT + HITSTOP;
    const t = real < IMPACT ? real : Math.max(IMPACT, real - HITSTOP);
    const after = t - IMPACT;
    const made = real >= IMPACT + HITSTOP;
    const fadeOut = clamp((DURATION - real) / HAND);
    if (fadeOut < 1 && !handed) {
      handed = true;
      opts.onHandoff?.();
    }
    const charge = clamp(t / IMPACT);
    const k = charge ** 3;
    // How far the circle has fallen in on the relics, just before they meet.
    const beat = made ? 0 : Math.exp(-(t - (BEATS.filter((b) => b <= t).pop() ?? 0)) * 9) * clamp(t / 0.3);
    const fall = made ? 0 : clamp((t - (IMPACT - COLLAPSE)) / COLLAPSE) ** 2;

    if (made && !snap) {
      // keep what was on the screen: it's about to break
      const [c, q] = canvasOf((w * res) / 2, (h * res) / 2);
      q.imageSmoothingEnabled = true;
      q.drawImage(canvas, 0, 0, c.width, c.height);
      snap = c;
    }
    ctx.setTransform(res, 0, 0, res, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);

    if (held) {
      // For a few frames there's only light, and the new relic's shape standing against the circle.
      ctx.fillStyle = css(mix(white, colOut, 0.18));
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = css(mix([24, 10, 40], colOut, 0.15));
      ctx.lineCap = 'butt';
      for (let n = 0; n < 60; n++) {
        const a = (n / 60) * Math.PI * 2 + speck(n, 5) * 0.09;
        const r0 = R * (1.15 + speck(n, 6) * 0.5);
        ctx.lineWidth = 1.5 + speck(n, 7) * 6;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * (w + h), cy + Math.sin(a) * (w + h));
        ctx.stroke();
      }
      ctx.lineWidth = 7;
      ringPath(R * 0.98);
      ctx.stroke();
      ctx.lineWidth = 2;
      ringPath(R * 0.84);
      ctx.stroke();
      ctx.imageSmoothingEnabled = false;
      const s = S * (N + 2) * 1.25;
      ctx.drawImage(paintRelic(pxOut, () => [24, 10, 40], 1), cx - s / 2, cy - s / 2, s, s);
      return void requestAnimationFrame(frame);
    }

    // Darkness closes in, warmest in the middle, and deepest in the moment before they meet.
    const dark = clamp(t / 0.3) * fadeOut;
    const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
    const mid = mix(mix([20, 11, 38], colOut, made ? 0.14 : 0), [4, 2, 9], fall);
    bg.addColorStop(0, css(mid, 0.9 * dark));
    bg.addColorStop(1, css([3, 1, 7], 0.96 * dark));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // A tremble that builds through the charge, and a hard jolt at the moment of impact.
    const slam = after - 0.66; // since the name landed
    const shake = made ? Math.max(0, 16 - after * 42) + (slam > 0 ? Math.max(0, 6 - slam * 40) : 0) : k * 5 * (1 - fall);
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    // The view pushes in through the charge, and is thrown back by the burst.
    const zoom = made ? 1 + 0.14 * Math.max(0, 1 - after / 0.35) ** 2 : 1 + 0.1 * k + 0.018 * beat;
    ctx.translate(cx, cy);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx, -cy);

    // ---- the soft light ----
    soft.setTransform(1, 0, 0, 1, 0, 0);
    soft.globalCompositeOperation = 'source-over';
    soft.globalAlpha = 1;
    soft.clearRect(0, 0, softC.width, softC.height);
    soft.setTransform(HALF, 0, 0, HALF, 0, 0);
    soft.globalCompositeOperation = 'lighter';

    // Where the two relics are on their way in: opposite each other on a tilted orbit that
    // tightens and quickens until they meet.
    const ang = t * 2.2 + k * 13;
    const orbit = R * 0.95 * (1 - k);
    // Both relics' colours take the whole screen. Each sweeps a half of it like a beam,
    // brightest at the relic and fading behind it...
    const swirl = made ? Math.max(0, 1 - after / 0.9) : clamp(t / 0.4) * (1 - fall * 0.9);
    // Clouds of both colours turn slowly behind it all, and far off, a huge ghost of the circle.
    const mist = clamp(t / 0.6) * (1 - fall) * fadeOut * (made ? 0.7 : 0.75 + 0.5 * beat);
    for (let n = 0; n < (lean ? 0 : 4); n++) {
      const a = (n / 4) * Math.PI * 2 + t * (made ? 0.25 : 0.5) + k;
      const c = made && n % 2 ? colOut : n % 2 ? colB : colA;
      orb(cx + Math.cos(a) * w * 0.42, cy + Math.sin(a) * h * 0.36, Math.max(w, h) * 0.36, [[0, c, 0.17 * mist], [0.5, c, 0.07 * mist], [1, c, 0]]);
    }
    if (!lean) for (const [img, size, turn, al] of [[layers.outer, 2.35, -0.22, 0.2], [layers.inner, 2.5, 0.3, 0.13]] as const) {
      const L = (img.width / fine) * size * (made ? 1 + after * 0.05 : 1 - 0.35 * fall);
      soft.save();
      soft.globalAlpha = al * mist;
      soft.translate(cx, cy);
      soft.rotate(t * turn - k * 0.8);
      soft.imageSmoothingEnabled = true;
      soft.drawImage(img, -L / 2, -L / 2, L, L);
      soft.restore();
    }
    if (swirl > 0) {
      if (soft.createConicGradient) {
        const al = (0.13 + 0.26 * k) * swirl * fadeOut;
        const sweep = soft.createConicGradient(ang, cx, cy);
        sweep.addColorStop(0, css(colA, al));
        sweep.addColorStop(0.03, css(colB, 0));
        sweep.addColorStop(0.5, css(colB, al));
        sweep.addColorStop(0.53, css(colA, 0));
        sweep.addColorStop(1, css(colA, al));
        soft.fillStyle = sweep;
        soft.fillRect(0, 0, w, h);
      }
      // ...and trails a spiral arm of it out to the edges, winding tighter as they close.
      const reach = Math.max(w, h) * 0.8;
      const twist = 0.45 + 0.75 * k;
      soft.lineCap = 'round';
      soft.lineJoin = 'round';
      for (const [off, c] of [[0, colA], [Math.PI, colB]] as const) {
        soft.beginPath();
        for (let r = orbit; r <= reach; r += 12) {
          const a = ang + off - ((r - orbit) / R) * twist;
          const x = cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r * TILT;
          if (r === orbit) soft.moveTo(x, y);
          else soft.lineTo(x, y);
        }
        for (const [width, alpha] of [[0.6, 0.07], [0.36, 0.09], [0.16, 0.14], [0.04, 0.4]] as const) {
          soft.strokeStyle = css(width < 0.1 ? mix(c, white, 0.4) : c, alpha * (0.7 + 0.8 * k) * swirl * fadeOut);
          soft.lineWidth = R * width;
          soft.stroke();
        }
      }
    }

    // The core, gathering light through the charge, crushed small as the circle falls in, and
    // blooming in the new relic's colour after.
    if (made) {
      orb(cx, cy, R * (1.5 - Math.min(0.5, after * 0.5)), [[0, white, 0.55 * fadeOut], [0.22, mix(colOut, white, 0.3), 0.42 * fadeOut], [0.6, colOut, 0.16 * fadeOut], [1, colOut, 0]]);
    } else {
      const core = (26 + k * R * 0.9 * (1 - fall * 0.55)) * (1 + 0.35 * beat);
      const c = mix(colA, colB, 0.5 + 0.5 * Math.sin(t * 9));
      orb(cx, cy, core, [[0, white, 0.55 + 0.45 * fall], [0.25, c, 0.45 + 0.3 * fall], [0.6, c, 0.16], [1, c, 0]]);
    }

    if (made) {
      // Soft rays turning slowly behind the new relic: alternating long and short.
      const rays = opts.ascended ? 28 : 20;
      const rayA = lerp(0.55, 0.22, clamp(after / 0.9)) * fadeOut;
      soft.save();
      soft.translate(cx, cy);
      soft.rotate(after * 0.25);
      for (let n = 0; n < rays; n++) {
        soft.rotate((Math.PI * 2) / rays);
        const len = Math.max(w, h) * (n % 2 ? 0.4 : 0.72) * easeOut(clamp(after / 0.35)) + 1;
        const c = n % 3 === 0 ? colA : n % 3 === 1 ? colB : colOut;
        const g = soft.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, css(c, rayA));
        g.addColorStop(1, css(c, 0));
        soft.fillStyle = g;
        soft.beginPath();
        soft.moveTo(0, 0);
        soft.lineTo(len, -len * 0.045);
        soft.lineTo(len, len * 0.045);
        soft.fill();
      }
      soft.restore();
      // An ascended relic comes in a pillar of light.
      if (opts.ascended) {
        const wide = R * (0.35 + 1.5 * Math.max(0, 1 - after / 0.4) ** 2) * easeOut(clamp(after / 0.08));
        const al = lerp(0.75, 0.3, clamp(after / 0.7)) * fadeOut;
        const g = soft.createLinearGradient(cx - wide, 0, cx + wide, 0);
        [[0, 0], [0.3, 0.25], [0.5, 1], [0.7, 0.25], [1, 0]].forEach(([at, a]) => g.addColorStop(at, css(mix([255, 200, 90], white, a * 0.6), a * al)));
        soft.fillStyle = g;
        soft.fillRect(cx - wide, 0, wide * 2, h);
      }
    }

    // ---- sparks and elements, in pixels ----
    gl.globalAlpha = 1;
    gl.clearRect(0, 0, W, H);
    /** Page to pixel layer. */
    const toX = (x: number) => mx + (x - cx) / S;
    const toY = (y: number) => my + (y - cy) / S;

    // The relics' own places, sizes and colours this frame.
    const em = S * (N + 2) * (1.02 - 0.45 * k);
    const near = Math.sin(ang);
    const at = (a: number) => ({ x: cx + Math.cos(a) * orbit, y: cy + Math.sin(a) * orbit * TILT });
    const pa = at(ang);
    const pb = at(ang + Math.PI);

    if (!made) {
      trailA.push(pa);
      trailB.push(pb);
      if (trailA.length > 36) trailA.shift();
      if (trailB.length > 36) trailB.shift();
      soft.lineCap = 'round';
      for (const [trail, c] of [[trailA, colA], [trailB, colB]] as const) {
        for (let i = trail.length - 1; i > 1; i -= 2) {
          const f = i / trail.length;
          soft.beginPath();
          soft.moveTo(trail[i - 2].x, trail[i - 2].y);
          soft.lineTo(trail[i].x, trail[i].y);
          for (const [width, al, cc] of [[0.62, 0.16, c], [0.34, 0.32, c], [0.1, 0.55, white]] as const) {
            soft.strokeStyle = css(cc, al * f * f * clamp(t / 0.3));
            soft.lineWidth = em * width * f;
            soft.stroke();
          }
        }
      }
      // each relic lights the air round it, more and more
      orb(pa.x, pa.y, em * (0.95 + 0.5 * k), [[0, mix(colA, white, k * 0.7), 0.6 * clamp(t / 0.3)], [1, colA, 0]]);
      orb(pb.x, pb.y, em * (0.95 + 0.5 * k), [[0, mix(colB, white, k * 0.7), 0.6 * clamp(t / 0.3)], [1, colB, 0]]);

      // They shed embers in their own colour as they fly.
      shed += dt * (30 + 150 * charge) * clamp(t / 0.3);
      while (shed > 1) {
        shed--;
        const first = Math.random() < 0.5;
        const p = first ? pa : pb;
        const a = ang + (first ? 0 : Math.PI) - Math.PI / 2;
        const v = 6 + Math.random() * 16;
        const kind = first ? fromA : fromB;
        const c = first ? colA : colB;
        const x = toX(p.x) + (Math.random() - 0.5) * 14;
        const y = toY(p.y) + (Math.random() - 0.5) * 14;
        if (kind === 'storm' && Math.random() < 0.12) {
          gl.fillStyle = css(mix(c, white, 0.6));
          bolt(x, y, x + (Math.random() - 0.5) * 24, y + (Math.random() - 0.5) * 24, 6, 1);
        }
        sparks.push({ x, y, vx: Math.cos(a) * v + (Math.random() - 0.5) * 14, vy: Math.sin(a) * v * TILT + (Math.random() - 0.5) * 14, life: 0.35 + Math.random() * 0.6, t: 0, hot: kind === 'fire', color: c, drift: kind !== 'steel', pull: kind ? PULL[kind] : 0, big: Math.random() < 0.45 });
      }
      // Lightning leaps from one to the other through the core as they close in.
      const strength = clamp((charge - 0.5) / 0.4);
      if (strength > 0 && Math.random() < 0.3 + strength * 0.6) {
        for (const [p, c] of [[pa, colA], [pb, colB]] as const) {
          gl.fillStyle = css(c, 0.8);
          bolt(toX(p.x), toY(p.y), mx, my, 5 + 5 * strength, strength > 0.5 ? 2 : 1);
          gl.fillStyle = '#ffffff';
          bolt(toX(p.x), toY(p.y), mx, my, 4 + 4 * strength, 1);
        }
      }
      if (strength > 0.6 && Math.random() < strength * 0.45) {
        // and now and then out to the circle
        const a = Math.random() * Math.PI * 2;
        gl.fillStyle = css(mix(Math.random() < 0.5 ? colA : colB, white, 0.5));
        const r = (R * (1 - 0.8 * fall)) / S;
        bolt(mx, my, mx + Math.cos(a) * r, my + Math.sin(a) * r * 0.92, 7, 1);
      }
    }

    // The moment they meet: sparks thrown out in every direction, and embers left hanging.
    if (made && !burst) {
      burst = true;
      sparks.length = 0;
      const far = Math.max(W, H);
      for (let n = 0; n < (opts.ascended ? 260 : 190); n++) {
        const a = Math.random() * Math.PI * 2;
        const v = far * (0.25 + Math.random() * 1.5);
        const c = Math.random();
        sparks.push({ x: mx, y: my, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45 + Math.random() * 0.9, t: 0, hot: c < 0.34, color: c < 0.6 ? colA : c < 0.86 ? colB : colOut });
      }
      for (let n = 0; n < 46; n++) {
        sparks.push({ x: mx + (Math.random() - 0.5) * W * 0.9, y: my + (Math.random() - 0.1) * H * 0.45, vx: (Math.random() - 0.5) * 6, vy: -(5 + Math.random() * 14), life: 1 + Math.random(), t: 0, hot: false, color: Math.random() < 0.5 ? colOut : Math.random() < 0.5 ? colA : colB, drift: true });
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.t += dt;
      if (s.t > s.life) {
        sparks.splice(i, 1);
        continue;
      }
      const slow = s.drift ? 0.4 : 0.025;
      s.vx *= slow ** dt;
      s.vy = s.vy * slow ** dt + (s.pull ?? 0) * dt;
      // as the circle falls in, everything loose goes with it
      if (fall > 0) {
        s.vx += (mx - s.x) * 60 * fall * dt;
        s.vy += (my - s.y) * 60 * fall * dt;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const p = s.t / s.life;
      gl.globalAlpha = (1 - p * p) * fadeOut;
      gl.fillStyle = css(s.hot ? ramp(HEAT, 1.05 - p * 0.7) : mix(white, s.color, clamp(0.2 + p * 3)));
      if (s.drift) {
        const d = s.big ? (p < 0.25 ? 3 : p < 0.6 ? 2 : 1) : 1;
        gl.fillRect(Math.round(s.x), Math.round(s.y), d, d);
      }
      else line(gl, s.x, s.y, s.x - s.vx * 0.028, s.y - s.vy * 0.028, p < 0.25 && i % 4 === 0 ? 2 : 1);
    }
    gl.globalAlpha = 1;
    if (made) showElement(after, mx, my);

    // Their bloom: the layer shrunk to a third and stretched back, which blurs it for next to nothing.
    const ox = cx - (mx + 0.5) * S;
    const oy = cy - (my + 0.5) * S;
    blur.clearRect(0, 0, blurC.width, blurC.height);
    blur.drawImage(pixC, 0, 0, blurC.width, blurC.height);
    soft.globalAlpha = 0.75;
    soft.imageSmoothingEnabled = true;
    soft.drawImage(blurC, ox, oy, W * S, H * S);

    // ---- onto the page: the glows first ----
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(softC, 0, 0, w, h);

    // ---- the magic circle ----
    const spin = t * 0.6 + k * 5;
    if (!made) {
      const drawn = easeOut(clamp((t - 0.05) / 0.55));
      const scale = (0.86 + 0.14 * drawn) * (1 - 0.82 * fall) * (1 + 0.055 * beat);
      const pulse = 0.72 + 0.28 * beat + 0.1 * charge;
      // Every beat sends a ripple out through the circle.
      for (const b of BEATS) {
        const p = (t - b) / 0.55;
        if (p <= 0 || p >= 1 || b < 0.3) continue;
        ctx.strokeStyle = css(b % 0.2 < 0.1 ? colA : colB, (1 - p) ** 2 * 0.55 * (1 - fall));
        ctx.lineWidth = 1 + 5 * (1 - p);
        ringPath(R * (1 + easeOut(p) * 0.9));
        ctx.stroke();
      }
      if (layers.crown) layer(layers.crown, -spin * 0.7, scale, pulse, easeOut(clamp((t - 0.35) / 0.6)));
      layer(layers.outer, spin, scale, pulse, drawn);
      layer(layers.inner, -1.6 * spin, scale, pulse, easeOut(clamp((t - 0.2) / 0.55)));
      // The runes catch light one after another, all the way round by the time it falls in.
      layer(layers.lit, spin, scale, 0.95, clamp((t - 0.5) / (IMPACT - COLLAPSE - 0.55)));
      // a bright head runs ahead of each line being drawn
      if (drawn < 1) {
        for (const [from, c] of [[0, colA], [Math.PI, colB]] as const) {
          const a = from + spin + Math.PI * drawn;
          const x = cx + Math.cos(a) * R * scale;
          const y = cy + Math.sin(a) * R * scale * 0.92;
          const g = ctx.createRadialGradient(x, y, 0, x, y, 26);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.3, css(c, 0.8));
          g.addColorStop(1, css(c, 0));
          ctx.fillStyle = g;
          ctx.fillRect(x - 26, y - 26, 52, 52);
        }
      }
    } else {
      // It bursts: the rings thrown wide, the runes torn loose and tumbling.
      const p = after / 0.55;
      if (p < 1) {
        layer(layers.outer, spin, 0.4 + easeOut(p) * 1.9, (1 - p) * 0.9);
        layer(layers.inner, -1.6 * spin, 0.3 + easeOut(p) * 1.3, (1 - p) * 0.9);
        if (layers.crown) layer(layers.crown, -spin, 0.4 + easeOut(p) * 2.3, 1 - p);
      }
      // They fly out, slow, and are drawn back to stand in a ring round what they made.
      const back = clamp((after - 0.42) / 0.55);
      const home = back * back * (3 - 2 * back);
      for (const s of shards) {
        s.r += Math.max(w, h) * 0.95 * s.v * dt * Math.max(0.04, 1 - after * 2.4) * (1 - home);
        s.turn += s.spin * dt * (1 - home);
        const L = (s.img.width / fine) * lerp(1.15, 0.72, clamp(after / 0.9));
        const a = s.a + after * 0.3;
        const d = lerp(s.r, Math.min(w, h) * 0.32, home);
        ctx.save();
        ctx.globalAlpha = lerp(1, 0.6 + 0.4 * Math.sin(after * 5 - s.a * 2), home) * fadeOut;
        ctx.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d * lerp(0.92, 1, home));
        ctx.rotate(lerp(s.turn, a, home));
        ctx.drawImage(s.img, -L / 2, -L / 2, L, L);
        ctx.restore();
      }
      // Then the star settles behind the new relic, small and slow.
      const settle = clamp((after - 0.35) / 0.4);
      layer(layers.inner, after * 0.5, (Math.min(w, h) * 0.255) / (R * 0.72) * (1.25 - 0.25 * easeOut(settle)), 0.5 * settle * fadeOut);
    }

    if (!made) {
      // Motes spiralling in from the edges, faster and thicker as the charge builds.
      const want = 3 + k * 14;
      for (let n = 0; n < want * dt * 30; n++) {
        const a = Math.random() * Math.PI * 2;
        const dist = Math.max(w, h) * (0.5 + Math.random() * 0.3);
        motes.push({ ang: a, dist, speed: 120 + Math.random() * 160, size: 1.5 + Math.random() * 2, color: Math.random() < 0.2 ? '#ffffff' : Math.random() < 0.5 ? hexA : hexB, px: cx + Math.cos(a) * dist, py: cy + Math.sin(a) * dist });
      }
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.dist -= m.speed * dt * (1 + k * 3 + fall * 14);
        m.ang += dt * (1.2 + 90 / Math.max(20, m.dist));
        if (m.dist < 14) {
          motes.splice(i, 1);
          continue;
        }
        const x = cx + Math.cos(m.ang) * m.dist;
        const y = cy + Math.sin(m.ang) * m.dist * 0.92;
        ctx.strokeStyle = m.color;
        ctx.globalAlpha = 0.75;
        ctx.lineWidth = m.size;
        ctx.beginPath();
        ctx.moveTo(m.px, m.py);
        ctx.lineTo(x, y);
        ctx.stroke();
        m.px = x;
        m.py = y;
      }
      // Rings tumbling round the pair like a gyroscope, closing in with them.
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((i % 2 ? -1 : 1) * t * (1.3 + i * 0.6) * (1 + k * 2) + i * 1.05);
        const rr = (orbit + em * 0.62) * (1 - fall * 0.5);
        const flat = 0.22 + 0.14 * i;
        ctx.strokeStyle = i === 0 ? hexA : i === 1 ? hexB : '#ffffff';
        ctx.globalAlpha = (i === 2 ? 0.35 : 0.65) * clamp((t - 0.25) / 0.4);
        ctx.lineWidth = i === 2 ? 1 : 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, rr, rr * flat, 0, 0, Math.PI * 2);
        ctx.stroke();
        // a bright bead running round each ring
        const b = t * (4 + i) * (i % 2 ? 1 : -1);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(Math.cos(b) * rr, Math.sin(b) * rr * flat, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      // Shockwaves: white, then the two relics' colours just behind it.
      for (let n = 0; n < (opts.ascended ? 4 : 3); n++) {
        const p = (after - n * 0.08) / 0.75;
        if (p <= 0 || p >= 1) continue;
        const r = 20 + easeOut(p) * Math.max(w, h) * 0.72;
        const c = n === 0 ? white : n === 1 ? colA : n === 2 ? colB : colOut;
        ringPath(r);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = css(c, (1 - p) * 0.22);
        ctx.lineWidth = 46 * (1 - p) + 6;
        ctx.stroke();
        ctx.strokeStyle = css(c, (1 - p) * 0.95);
        ctx.lineWidth = 9 * (1 - p) + 1;
        ctx.stroke();
      }
      // The two relics' colours go on circling the new one: an arc each, chasing round the ring.
      const settle = easeOut(clamp(after / 0.5));
      const halo = Math.min(w, h) * 0.255 * (1.5 - 0.5 * settle);
      ctx.lineCap = 'round';
      for (const [off, c] of [[0, colA], [Math.PI, colB]] as const) {
        const head = after * 3.4 + off;
        for (let s = 0; s < 14; s++) {
          ctx.globalAlpha = (1 - s / 14) * 0.95 * settle * fadeOut;
          ctx.strokeStyle = css(mix(white, c, clamp(s / 4)));
          ctx.lineWidth = 6 * (1 - s / 16);
          ctx.beginPath();
          ctx.arc(cx, cy, halo, head - (s + 1) * 0.12, head - s * 0.12);
          ctx.stroke();
        }
      }
      // Stars twinkling around it.
      for (const st of stars) {
        const tw = Math.max(0, Math.sin(after * 4 + st.ph));
        if (tw <= 0 || after < 0.3) continue;
        ctx.globalAlpha = tw * fadeOut;
        ctx.fillStyle = st.s > 9 ? '#ffffff' : css(mix(colOut, white, 0.45));
        const d = Math.min(w, h) * 0.42 * st.d;
        twinkle(ctx, cx + Math.cos(st.a + after * 0.2) * d, cy + Math.sin(st.a + after * 0.2) * d * 0.9, st.s * tw);
      }
    }
    ctx.globalAlpha = 1;

    // ---- the pixel layer ----
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    if (wing && made) {
      // An ascended relic opens wings, with a beat or two to hold itself up.
      const open = clamp((after - 0.14) / 0.4);
      const spread = open < 1 ? easeOut(open) + 0.16 * Math.sin(open * Math.PI) : 1;
      const flap = open < 1 ? 0 : Math.sin((after - 0.54) * 5) * 0.07;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = clamp(open * 4) * fadeOut;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + side * 8 * S, cy + 5 * S - Math.sin(after * 3) * 4);
        ctx.scale(side * (0.25 + 0.75 * spread), 1);
        ctx.rotate((1 - spread) * 0.9 + flap);
        ctx.drawImage(wing, 0, -30 * S, wing.width * S, wing.height * S);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'lighter';
    }
    ctx.drawImage(pixC, ox, oy, W * S, H * S);

    if (!made) {
      // The two relics, the one on the near side of the orbit larger and on top, so they pass in
      // front of and behind each other. They come in with a spring, and burn whiter as they close.
      ctx.globalCompositeOperation = 'source-over';
      const inn = clamp(t / 0.38);
      const spring = inn < 1 ? 1 - Math.cos(inn * Math.PI * 1.5) * (1 - inn) : 1;
      const heat = clamp((charge - 0.45) / 0.5) ** 1.5;
      // How fast they're turning; the faster, the longer the string of after-images behind.
      const speed = 2.2 + (39 * charge * charge) / IMPACT;
      const relics = [
        { img: relicA, off: 0, z: near },
        { img: relicB, off: Math.PI, z: -near },
      ].sort((p, q) => p.z - q.z);
      for (const r of relics) {
        const e = em * (1 + 0.24 * r.z) * spring;
        const put = (img: HTMLCanvasElement, p: { x: number; y: number }, alpha: number) => {
          ctx.globalAlpha = alpha;
          ctx.drawImage(img, p.x - e / 2, p.y - e / 2, e, e);
        };
        ctx.globalCompositeOperation = 'lighter';
        const own = r.img[0][Math.floor((t * 1000) / FRAME_MS) % r.img[0].length];
        for (let j = 5; j >= 1; j--) put(own, at(ang + r.off - j * 0.014 * speed), (0.4 / j) * clamp(t / 0.25));
        ctx.globalCompositeOperation = 'source-over';
        put(own, at(ang + r.off), clamp(t / 0.12));
        // (light added on light, so they brighten and never go grey)
        ctx.globalCompositeOperation = 'lighter';
        if (heat > 0) put(r.img[1], at(ang + r.off), heat * 0.9);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = 1;
    } else {
      // The bloom of light at the moment of impact, brightest at the centre.
      const flash = 0.8 * Math.max(0, 1 - after / 0.32);
      if (flash > 0) {
        const fr = Math.max(w, h) * (0.35 + 0.65 * (1 - flash));
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, fr);
        g.addColorStop(0, `rgba(255,255,255,${flash})`);
        g.addColorStop(0.3, css(mix(white, colOut, 0.25), flash * 0.6));
        g.addColorStop(1, css(colOut, 0));
        ctx.fillStyle = g;
        ctx.fillRect(cx - fr, cy - fr, fr * 2, fr * 2);
      }
    }

    if (fall > 0) {
      // The air cracks outward from where they're about to meet.
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineJoin = 'bevel';
      ctx.beginPath();
      const grown = clamp((t - (IMPACT - COLLAPSE)) / COLLAPSE) * 7.4;
      spokes.forEach((one, i) => {
        ctx.moveTo(one[0][0], one[0][1]);
        for (let j = 1; j < one.length && j - 1 < grown; j++) {
          const q = clamp(grown - (j - 1));
          ctx.lineTo(lerp(one[j - 1][0], one[j][0], q), lerp(one[j - 1][1], one[j][1], q));
        }
        const two = spokes[(i + 1) % spokes.length];
        for (let j = 2; j < one.length; j += 2) {
          const q = clamp(grown - j);
          if (q <= 0) break;
          if (speck(i, j + 20) < 0.45) continue; // (not every crack runs across)
          ctx.moveTo(one[j][0], one[j][1]);
          ctx.lineTo(lerp(one[j][0], two[j][0], q), lerp(one[j][1], two[j][1], q));
        }
      });
      for (const [width, c, al] of [[12, colA, 0.14], [5, colB, 0.3], [1.6, white, 0.95]] as const) {
        ctx.strokeStyle = css(c, al);
        ctx.lineWidth = width;
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.setTransform(res, 0, 0, res, 0, 0);

    if (made) {
      // As the light fades the new relic glides to its place on the card beneath, and stays solid all the way.
      const spot = handed ? opts.target?.() : null;
      const m0 = 1 - fadeOut;
      const m = spot ? m0 * m0 * (3 - 2 * m0) : 0;
      // It springs out, then hangs there, bobbing, cooling from white-hot into its own colours.
      const p = clamp(after / 0.42);
      const pop = p < 1 ? 0.5 + 0.5 * easeOut(p) + 0.42 * Math.sin(p * Math.PI) : 1 + 0.03 * Math.sin((after - 0.42) * 5);
      const big = S * N * pop;
      const bob = Math.sin(after * 3) * 4 * (1 - m);
      const rs = spot ? lerp(big, spot.width, m) : big;
      const rx = spot ? lerp(cx, spot.left + spot.width / 2, m) : cx;
      const ry = (spot ? lerp(cy, spot.top + spot.height / 2, m) : cy) - bob;
      const frame = loopOut ? frameAt(after) : 0;
      if (after < 0.8 || m > 0 || frame !== painted) paintRelic(loopOut?.[frame] ?? pxOut, (x, y, own) => {
        const q = clamp((after - 0.1 - ((foot - y) / N) * 0.28 - speck(x, y) * 0.1) / 0.24);
        if (q >= 1) return own;
        // (its light and dark show through the heat)
        const lum = (own[0] + own[1] + own[2]) / 765;
        return mix(mix(white, mix(colOut, white, lum * 0.5), clamp(0.25 + q * 1.2)), own, q ** 3);
      }, 1 - m); // (its dark edge goes as it lands: the icon on the card has none)
      painted = frame;
      const g = ctx.createRadialGradient(rx, ry, 0, rx, ry, rs);
      g.addColorStop(0, css(colOut, 0.5 * fadeOut));
      g.addColorStop(1, css(colOut, 0));
      ctx.fillStyle = g;
      ctx.fillRect(rx - rs, ry - rs, rs * 2, rs * 2);
      const cell = rs / N;
      ctx.globalAlpha = spot ? 1 : fadeOut;
      ctx.drawImage(relicC, rx - rs / 2 - cell, ry - rs / 2 - cell, rs + cell * 2, rs + cell * 2);

      // The screen breaks along the cracks, and the panes fly off past the viewer.
      const broke = after / 0.62;
      if (snap && broke < 1) {
        for (const q of panes) {
          const go = easeOut(broke);
          ctx.save();
          ctx.globalAlpha = 1 - broke ** 1.6;
          ctx.translate(q.x + q.dx * go, q.y + q.dy * go + 260 * broke * broke);
          ctx.rotate(q.spin * broke);
          ctx.scale(1 - 0.25 * broke, (1 - 0.25 * broke) * Math.cos(q.spin * broke * 0.8));
          ctx.translate(-q.x, -q.y);
          ctx.beginPath();
          for (const [x, y] of q.pts) ctx.lineTo(x, y);
          ctx.closePath();
          ctx.save();
          ctx.clip();
          ctx.drawImage(snap, 0, 0, w, h);
          ctx.restore();
          ctx.strokeStyle = css(mix(white, colOut, 0.4));
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Its name slams in underneath, in light that runs from white to the forge's colour.
      // (a beat after the flash, on a band of shadow and with a dark edge, so it reads over the rays)
      const q = clamp((after - 0.42) / 0.25);
      if (q > 0) {
        const scale = 1 + (1 - easeOut(q)) * 1.2;
        // (a wide theme lettering is brought down to fit across the screen)
        ctx.font = `64px ${nameFont}`;
        const burstSize = Math.min(64, w * 0.12, (64 * w * 0.86) / Math.max(1, ctx.measureText(opts.name).width));
        // As the light fades the name glides up to its line on the card beneath, shrinking to
        // the card's lettering and taking its colour, so it never blinks out and back.
        const spotN = handed ? opts.nameTarget?.() : null;
        // (a name long enough to wrap on the card can't be followed as one line: that one fades as before)
        const to = spotN && spotN.rect.height < spotN.size * 1.9 ? spotN : null;
        const n0 = 1 - fadeOut;
        const nm = to ? n0 * n0 * (3 - 2 * n0) : 0;
        const nameSize = to ? burstSize + (to.size - burstSize) * nm : burstSize;
        const fromY = cy + Math.min(w, h) * 0.335;
        const nx = to ? cx + (to.rect.left + to.rect.width / 2 - cx) * nm : cx;
        const ny = to ? fromY + (to.rect.top + to.rect.height / 2 + to.size * 0.34 - fromY) * nm : fromY;
        // everything round the name (its band, the FUSED line, its dark edge) fades with the light
        const around = to ? fadeOut : 1;
        ctx.save();
        ctx.globalAlpha = q * fadeOut;
        ctx.translate(nx, ny);
        ctx.scale(scale, scale);
        ctx.textAlign = 'center';
        ctx.font = `${nameSize}px ${nameFont}`;
        const bw = Math.min(w / scale, ctx.measureText(opts.name).width + nameSize * 3);
        ctx.save();
        ctx.translate(0, -nameSize * 0.45);
        ctx.scale(1, (nameSize * 1.5) / (bw / 2));
        const band = ctx.createRadialGradient(0, 0, 0, 0, 0, bw / 2);
        band.addColorStop(0, 'rgba(6,3,12,0.85)');
        band.addColorStop(0.5, 'rgba(6,3,12,0.62)');
        band.addColorStop(1, 'rgba(6,3,12,0)');
        ctx.fillStyle = band;
        ctx.fillRect(-bw / 2, -bw / 2, bw, bw);
        ctx.restore();
        ctx.fillStyle = color;
        ctx.font = `${Math.min(16, w * 0.036)}px Silkscreen, monospace`;
        ctx.fillText(opts.ascended ? '· ASCENDED ·' : '· FUSED ·', 0, -Math.min(52, w * 0.1));
        ctx.font = `${nameSize}px ${nameFont}`;
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(3, nameSize * 0.14);
        ctx.strokeStyle = '#0a0612';
        ctx.strokeText(opts.name, 0, 0);
        // the name itself stays solid all the way when it has somewhere to go
        ctx.globalAlpha = to ? q : q * fadeOut;
        const ng = ctx.createLinearGradient(0, -nameSize * 0.8, 0, nameSize * 0.1);
        ng.addColorStop(0, '#ffffff');
        ng.addColorStop(1, color);
        ctx.fillStyle = ng;
        ctx.shadowColor = color;
        ctx.shadowBlur = 24 * around + 14 * (1 - around);
        ctx.fillText(opts.name, 0, 0);
        const shine = (after - 0.8) / 0.55;
        if (shine > 0 && shine < 1) {
          // a glint runs across the letters
          const at = lerp(-bw * 0.55, bw * 0.55, shine);
          const sg = ctx.createLinearGradient(at - nameSize, 0, at + nameSize, nameSize * 0.5);
          sg.addColorStop(0, 'rgba(255,255,255,0)');
          sg.addColorStop(0.5, 'rgba(255,255,255,1)');
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sg;
          ctx.fillText(opts.name, 0, 0);
        }
        if (!slammed && q >= 1) {
          // it lands: sparks jump off both ends, and all along it
          slammed = true;
          for (let n = 0; n < 70; n++) {
            const u = Math.random() * 2 - 1;
            sparks.push({ x: toX(nx + u * (bw / 2 - nameSize)), y: toY(ny - nameSize * 0.3), vx: u * 60 + (Math.random() - 0.5) * 20, vy: -(10 + Math.random() * 45), life: 0.35 + Math.random() * 0.5, t: 0, hot: n % 3 === 0, color: n % 2 ? colA : colB, pull: 110 });
          }
        }
        if (slam > 0 && slam < 0.35) {
          // and a blade of light runs out along the line
          const p = slam / 0.35;
          const reach = w * 0.6 * easeOut(p) + 1;
          const lg = ctx.createLinearGradient(-reach, 0, reach, 0);
          lg.addColorStop(0, css(colOut, 0));
          lg.addColorStop(0.5, css(white, 1 - p));
          lg.addColorStop(1, css(colOut, 0));
          ctx.fillStyle = lg;
          ctx.shadowBlur = 0;
          ctx.fillRect(-reach, nameSize * 0.22, reach * 2, 1 + 3 * (1 - p));
        }
        if (to && nm > 0) {
          // its colour turns to the card's as it arrives
          ctx.globalAlpha = q * nm;
          ctx.fillStyle = to.color;
          ctx.shadowBlur = 0;
          ctx.fillText(opts.name, 0, 0);
        }
        ctx.restore();
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/**
 * Behind the new relic on its reveal card: slow light rays turning, a ring that pulses out
 * now and then, and embers rising, in the forge's colour. Stops when the card closes.
 */
export function animateReveal(canvas: HTMLCanvasElement, ascended: boolean, tint = '') {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const rgb = tint || (ascended ? '242,193,78' : '127,180,255');
  const W = canvas.width;
  const H = canvas.height;
  const cx = W / 2;
  const cy = H / 2;
  const still = calmChosen();
  const embers = Array.from({ length: 22 }, (_, i) => ({ x: (i * 47) % W, p: (i * 0.137) % 1, v: 0.18 + (i % 5) * 0.05, s: i % 4 === 0 ? 3 : 2 }));
  const start = performance.now();
  const frame = (now: number) => {
    if (!canvas.isConnected) return;
    const t = still ? 1.2 : (now - start) / 1000;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    // a soft core, swelling in as the card arrives
    const inn = Math.min(1, t / 0.5);
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, 70 * inn + 1);
    core.addColorStop(0, `rgba(255,255,255,${0.35 * inn})`);
    core.addColorStop(0.4, `rgba(${rgb},${0.35 * inn})`);
    core.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, W, H);
    // light rays turning slowly, longer for an ascended relic
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.35);
    const rays = ascended ? 16 : 12;
    for (let k = 0; k < rays; k++) {
      ctx.rotate((Math.PI * 2) / rays);
      const len = (ascended ? 130 : 105) * inn * (k % 2 ? 0.75 : 1);
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, `rgba(${rgb},${0.28 + 0.08 * Math.sin(t * 2 + k)})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len, -len * 0.08);
      ctx.lineTo(len, len * 0.08);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // a ring pulsing outward every two seconds
    const ring = (t % 2) / 2;
    ctx.strokeStyle = `rgba(${rgb},${0.6 * (1 - ring)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 20 + ring * 90, 0, Math.PI * 2);
    ctx.stroke();
    // two motes orbiting the relic
    for (let k = 0; k < 2; k++) {
      const a = t * 1.6 + k * Math.PI;
      const x = cx + Math.cos(a) * 46;
      const y = cy + Math.sin(a) * 18;
      ctx.fillStyle = k ? '#ffffff' : `rgb(${rgb})`;
      ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
    }
    // embers rising from below
    for (const e of embers) {
      const p = (e.p + t * e.v) % 1;
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
      ctx.fillStyle = p > 0.5 ? '#ffffff' : `rgb(${rgb})`;
      ctx.fillRect(Math.round(e.x + Math.sin(t * 2 + e.x) * 6), Math.round(H - p * H), e.s, e.s);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (!still) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
