// The story's cutscenes, redrawn for the new look (December 26, 2026): each is a lit place with the
// player's own hero and companion standing in it. cutscenes.ts keeps the old ones, the captions,
// the sounds and the timing; this file only paints a scene as it is at a given moment.

import { grow } from './belfry-scene';
import { companionFrames } from './companion-art';
import { heroBack, heroSprite } from './hero';
import { meta, outfitFor } from './meta';
import { Stage, U, scatter } from './rooms';
import { sprites } from './sprites';
import { npcFigure } from './story';

const W = 240;
const H = 200;
type Paint = (x: number, y: number, w: number, h: number, c: string) => void;
type Light = [x: number, y: number, r: number, a?: number];

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (k: number) => k * k * (3 - 2 * k);

/** Two tones woven where they meet, all the way down. */
function sky(p: Paint, tones: string[], y0: number, y1: number, x0 = 0, x1 = W) {
  for (let y = y0; y < y1; y++) {
    const k = ((y - y0) / (y1 - y0)) * (tones.length - 1);
    for (let x = x0; x < x1; x += 2) p(x, y, 2, 1, tones[Math.min(tones.length - 1, Math.floor(k + ((x / 2 + y) % 2 ? 0.5 : 0)))]);
  }
}

export abstract class CutStage extends Stage {
  private began = 0;
  private backs = new Map<string, HTMLCanvasElement>();
  private dark = document.createElement('canvas');
  protected cast: Record<'hero' | 'back' | 'mort' | 'guest', HTMLCanvasElement>;
  protected pet: HTMLCanvasElement | null;

  constructor(label: string, readonly dur: number, private tick: (t: number) => void) {
    super(W, H, label);
    this.canvas.classList.add('cut-cv', 'new');
    this.dark.width = W;
    this.dark.height = H;
    const o = outfitFor(meta.hero);
    this.cast = {
      hero: grow(heroSprite(meta.hero, {}, [], o.look, o.head).normal),
      back: grow(heroBack(meta.hero, o.look, o.head)),
      mort: grow(npcFigure('gravedigger')),
      guest: grow(sprites().guest.normal),
    };
    const pet = meta.pet ? companionFrames(meta.pet)?.frames[0] : null;
    this.pet = pet?.normal ?? null;
  }

  protected abstract scene(t: number, dt: number, calm: boolean): void;

  protected draw(dt: number, calm: boolean) {
    // (by the clock, so a slow phone drops frames and keeps in step with the sounds)
    this.began ||= performance.now();
    this.time = calm ? this.dur : (performance.now() - this.began) / 1000;
    const t = Math.min(this.time, this.dur + 600);
    this.scene(t, dt, calm);
    // it opens out of the dark
    if (t < 0.7) {
      this.ctx.fillStyle = `rgba(2,1,5,${1 - t / 0.7})`;
      this.ctx.fillRect(0, 0, W * U, H * U);
    }
    this.tick(t);
  }

  /** A part that never moves, painted the first time it's asked for. */
  protected plate(name: string, paint: (p: Paint, ctx: CanvasRenderingContext2D) => void, a = 1) {
    let c = this.backs.get(name);
    if (!c) this.backs.set(name, (c = this.still(paint)));
    this.ctx.globalAlpha = a;
    this.ctx.drawImage(c, 0, 0);
    this.ctx.globalAlpha = 1;
  }

  /** Someone, `size` blocks tall, by the middle of their feet. */
  protected stand(img: HTMLCanvasElement, x: number, feet: number, size = 48, flip = false, a = 1) {
    const { ctx } = this;
    const w = (size * img.width) / img.height;
    ctx.globalAlpha = a;
    ctx.save();
    ctx.translate(Math.round(x * U), Math.round((feet - size) * U));
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, Math.round((-w / 2) * U), 0, Math.round(w * U), Math.round(size * U));
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  protected shadow(x: number, y: number, w: number, a = 0.4) {
    this.px(x - w / 2, y, w, 2, `rgba(0,0,0,${a})`);
    this.px(x - w / 2 + 3, y - 1, w - 6, 4, `rgba(0,0,0,${a * 0.7})`);
  }

  /** Night over everything, with a hole burnt in it by each light. */
  protected night(colour: string, a: number, lights: Light[]) {
    const d = this.dark.getContext('2d')!;
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, W, H);
    d.globalAlpha = a;
    d.fillStyle = colour;
    d.fillRect(0, 0, W, H);
    d.globalAlpha = 1;
    d.globalCompositeOperation = 'destination-out';
    for (const [x, y, r, k = 1] of lights) {
      if (r <= 0 || k <= 0) continue;
      const g = d.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${k})`);
      g.addColorStop(0.45, `rgba(0,0,0,${k * 0.7})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g;
      d.fillRect(x - r, y - r, r * 2, r * 2);
    }
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.drawImage(this.dark, 0, 0, W * U, H * U);
    this.ctx.imageSmoothingEnabled = false;
  }

  /** Snow in two depths, blown a little. */
  protected snow(t: number, n: number, wind = 6, a = 0.85) {
    for (let i = 0; i < n; i++) {
      const near = i % 4 === 0;
      const v = near ? 26 : 13;
      const x = (((i * 53.7 + t * wind * (near ? 1.8 : 1) + Math.sin(t * 0.8 + i) * 5) % W) + W) % W;
      const y = (i * 31.3 + t * v) % H;
      this.px(x, y, near ? 2 : 1, near ? 2 : 1, `rgba(235,245,255,${near ? a : a * 0.55})`);
    }
  }

  /** Breath, hanging in the cold. */
  protected breath(x: number, y: number, t: number, way = 1) {
    const k = (t * 0.42) % 1;
    if (k > 0.6) return;
    for (let i = 0; i < 4; i++) this.px(x + way * (2 + k * 14 + i * 2), y - k * 6 - (i % 2), 2, 1, `rgba(220,238,255,${0.45 * (1 - k / 0.6)})`);
  }

  protected words(text: string, x: number, y: number, size: number, c: string, align: CanvasTextAlign = 'center') {
    const { ctx } = this;
    ctx.font = `${size}px Silkscreen, monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = c;
    ctx.fillText(text, x * U, y * U);
    return ctx.measureText(text).width / U;
  }
}

// ---------- Three Knocks: the door in the ice ----------
export const KNOCKS = [2.0, 2.9, 3.8];
class Knock extends CutStage {
  private broke = -1;

  private cave(p: Paint, ctx: CanvasRenderingContext2D) {
    sky(p, ['#0a1222', '#122036', '#1c3150', '#26446a'], 0, 150);
    // the end wall, in great blocks of old ice
    for (let y = 0, r = 0; y < 150; y += 17, r++) {
      for (let x = 46 - (r % 2) * 12; x < 200; x += 25) {
        const n = scatter(x, r);
        p(x, y, 24, 16, n > 0.55 ? '#2a4a70' : n > 0.25 ? '#234063' : '#1c3555');
        p(x, y, 24, 1, '#4a78a6');
        p(x, y, 1, 16, '#355f8c');
        if (n > 0.7) for (let k = 0; k < 6; k++) p(x + 5 + k, y + 4 + k, 1, 2, 'rgba(200,235,255,0.35)');
      }
    }
    // the walls coming towards us, leaning in
    for (let x = 0; x < 60; x += 2) {
      const k = 1 - x / 60;
      for (const [X, s] of [[x, 1], [W - 2 - x, -1]] as const) {
        const low = 150 + k * 44;
        for (let y = 0; y < low; y += 3) {
          const f = scatter(Math.floor((x + y * 0.35) / 11), Math.floor((y - x * 0.5 * k) / 19) + (s > 0 ? 0 : 9));
          p(X, y, 2, 3, f > 0.72 ? '#5b8fbd' : f > 0.45 ? '#3b6894' : f > 0.2 ? '#2b5078' : '#1f3d60');
        }
        if (scatter(x, 77 * s) > 0.75) p(X, low - 30 * k - 10, 1, 20, 'rgba(215,240,255,0.4)');
      }
    }
    // the floor: ice you can nearly see through
    for (let y = 150; y < H; y++) {
      const k = (y - 150) / 50;
      const x0 = Math.round(60 - k * 68);
      p(Math.max(0, x0), y, Math.min(W, W - x0 * 2), 1, k < 0.25 ? '#5d8fb8' : k < 0.6 ? '#4a7aa4' : '#3a648c');
    }
    for (let i = 0; i < 26; i++) {
      const y = 153 + scatter(i, 3) * 44;
      p(20 + scatter(i, 4) * 200, y, 6 + scatter(i, 5) * 16, 1, i % 2 ? 'rgba(225,244,255,0.4)' : 'rgba(20,44,74,0.35)');
    }
    // cracks out from the sill
    for (const [dx, n] of [[-1.7, 26], [-0.7, 40], [0.5, 34], [1.6, 28]]) {
      let x = 120 + dx * 14;
      for (let i = 0; i < n; i++) {
        x += dx * (0.6 + scatter(i, dx * 9) * 0.9);
        p(x, 153 + i, 1, 1, 'rgba(235,250,255,0.55)');
      }
    }
    // icicles
    for (let i = 0; i < 34; i++) {
      const x = i * 7 + scatter(i, 1) * 5;
      const h = 5 + scatter(i, 2) * 22 * (Math.abs(x - 120) / 120 + 0.35);
      for (let y = 0; y < h; y++) p(x, y, y < h * 0.5 ? 3 : y < h * 0.8 ? 2 : 1, 1, y < 2 ? '#8fbfe0' : i % 3 ? '#6fa3cc' : '#a9d4ee');
    }
    // the frame, and the door in it: black, and much older than the ice
    for (let y = 0; y < 118; y++) {
      const half = y < 16 ? Math.round(Math.sqrt(256 - (16 - y) ** 2)) + 24 : 40;
      p(120 - half, 34 + y, half * 2, 1, '#0c1424');
      p(120 - half, 34 + y, 5, 1, (y >> 3) % 2 ? '#3d5470' : '#4a6484');
      p(120 + half - 5, 34 + y, 5, 1, (y >> 3) % 2 ? '#2c405a' : '#364d6a');
      if (y < 5) p(120 - half, 34 + y, half * 2, 1, '#506c8e');
      const d = y < 18 ? Math.round(Math.sqrt(Math.max(0, 324 - (18 - y) ** 2))) + 15 : 33;
      if (y > 5) p(120 - d, 34 + y, d * 2, 1, '#07080e');
    }
    for (let x = 92; x < 152; x += 11) p(x, 46, 1, 106, '#141826');
    for (let i = 0; i < 60; i++) p(89 + scatter(i, 11) * 60, 44 + scatter(i, 12) * 104, 1, 3 + scatter(i, 13) * 7, '#10131e');
    for (const y of [60, 134]) {
      p(88, y, 64, 5, '#20283a');
      p(88, y, 64, 1, '#39465e');
      for (let x = 91; x < 152; x += 10) p(x, y + 2, 2, 2, '#5a6a86');
    }
    // frost that has crept in at the corners
    for (let i = 0; i < 110; i++) {
      const x = scatter(i, 21) * 22;
      const y = scatter(i, 22) * (22 - x);
      p(i % 2 ? 88 + x : 151 - x, 151 - y * 1.6, 1, 1, i % 3 ? '#8fc0e0' : '#dff4ff');
    }
    // the chair, carved out of frost, and a bowl with a child's spoon in it
    const c = ['#bfe2f6', '#8fbfe0', '#5f93ba'];
    p(166, 112, 3, 44, c[1]); p(186, 112, 3, 44, c[2]); p(166, 110, 23, 4, c[0]); p(170, 116, 2, 16, c[1]); p(176, 116, 2, 16, c[1]); p(182, 116, 2, 16, c[1]);
    p(163, 132, 29, 4, c[0]); p(163, 136, 29, 2, c[2]); p(163, 138, 3, 24, c[1]); p(189, 138, 3, 24, c[2]);
    p(171, 127, 13, 3, '#8a5f38'); p(172, 130, 11, 2, '#5d3c20'); p(172, 126, 11, 1, '#b98a58'); p(181, 120, 1, 7, '#d8b27c'); p(180, 118, 3, 3, '#d8b27c');
    const g = ctx.createLinearGradient(0, 150 * U, 0, H * U);
    g.addColorStop(0, 'rgba(4,8,18,0)');
    g.addColorStop(1, 'rgba(4,8,18,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 150 * U, W * U, 50 * U);
  }

  protected scene(t: number, _dt: number, calm: boolean) {
    const { ctx } = this;
    const since = KNOCKS.map((k) => t - k - 0.3).filter((d) => d >= 0);
    const d = since.length ? Math.min(...since) : 9;
    const jolt = d < 0.35 ? (1 - d / 0.35) * 3 : 0;
    const wrote = clamp((t - 4.6) / 1.9);
    ctx.save();
    if (!calm && jolt) ctx.translate(Math.round(Math.sin(t * 95) * jolt) * U, Math.round(Math.cos(t * 80) * jolt * 0.6) * U);
    this.plate('cave', (p, c) => this.cave(p, c));
    // the cold light behind it: a line round the door, brighter with every knock, and staying lit
    const lit = 0.25 + (d < 0.8 ? (1 - d / 0.8) * 0.75 : 0) + wrote * 0.45;
    for (const [x, y, w, h] of [[86, 52, 1, 100], [153, 52, 1, 100], [88, 151, 64, 2]]) this.px(x, y, w, h, `rgba(170,226,255,${Math.min(1, lit)})`);
    // the knocker, lifting by itself
    let lift = 0;
    for (const k of KNOCKS) if (t >= k && t < k + 0.3) lift = Math.sin(((t - k) / 0.3) * Math.PI * 0.5) * 9;
    this.px(116, 96, 8, 6, '#7a531c');
    this.px(117, 97, 3, 2, '#e8c070');
    for (const [x, y, w, h, c] of [[113, 100, 2, 9, '#d8a848'], [125, 100, 2, 9, '#a87828'], [114, 108, 12, 3, '#d8a848'], [115, 108, 5, 1, '#ffe9ad'], [118, 111, 4, 3, '#a87828']] as const) this.px(x, y - lift, w, h, c);
    // frost jumping off the wood
    for (const s of since) {
      if (s > 1) continue;
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const r = 8 + s * (30 + scatter(i, 6) * 34);
        this.px(120 + Math.cos(a) * r, 108 + Math.sin(a) * r * 0.8 + s * s * 26, i % 3 ? 1 : 2, i % 3 ? 1 : 2, `rgba(225,244,255,${1 - s})`);
      }
    }
    // MAY I COME IN?, a letter at a time, as if by a fingertip
    let n = Math.floor((t - 4.6) / 0.13);
    ['MAY I', 'COME IN?'].forEach((w, row) => {
      const shown = w.slice(0, Math.max(0, n));
      n -= w.length;
      if (!shown) return;
      ctx.font = '16px Silkscreen, monospace';
      const x = 120 - ctx.measureText(w).width / U / 2;
      ctx.shadowColor = 'rgba(150,225,255,0.95)';
      ctx.shadowBlur = 12;
      const wide = this.words(shown, x, 73 + row * 11, 16, '#e8f8ff', 'left');
      ctx.shadowBlur = 0;
      if (!calm && n < 0) this.glow(x + wide, 73 + row * 11, 9, '190,235,255', 0.8);
    });
    // you, with a lantern, and someone who will not go any closer
    const flinch = jolt ? 2 : 0;
    this.shadow(70, 190, 34);
    this.stand(this.cast.back, 70 - flinch, 192 + (calm ? 0 : Math.round(Math.sin(t * 1.7) * 0.6)), 48);
    if (this.pet) {
      this.shadow(32, 186, 18);
      this.stand(this.pet, 32 - flinch * 2, 188, 24);
    }
    const lx = 92 - flinch;
    this.px(lx - 1, 163, 1, 5, '#8a6a3a');
    this.px(lx - 3, 168, 6, 8, '#5a3f1e');
    this.px(lx - 2, 169, 4, 6, '#ffd27a');
    this.px(lx - 1, 170, 2, 4, '#fff3cf');
    const flick = calm ? 0 : Math.sin(t * 11) * 2 + (jolt ? -14 : 0);
    this.night('#02040c', 0.66, [[lx, 172, 74 + flick], [120, 100, 40 + lit * 62, 0.35 + lit * 0.5]]);
    this.glow(lx, 172, 46 + flick, '255,170,80', 0.42);
    this.glow(120, 100, 84, '120,200,255', 0.1 + lit * 0.22);
    if (!calm) this.breath(70 + 10, 160, t);
    // the third knock brings an icicle down
    const drop = t - KNOCKS[2] - 0.35;
    if (drop > 0 && drop < 0.62) this.px(182, 14 + drop * drop * 420, 3, 12, '#cdeafa');
    else if (drop >= 0.62 && this.broke < 0) {
      this.broke = t;
      if (!calm && drop < 1) for (let i = 0; i < 16; i++) this.bit({ x: 183, y: 174, vx: (Math.random() - 0.5) * 70, vy: -20 - Math.random() * 46, g: 160, c: i % 2 ? '#e8f8ff' : '#9fd0ee', life: 0.8, s: i % 4 ? 1 : 2 });
    }
    ctx.restore();
    if (!calm) this.snow(t, 34, 2, 0.6);
  }
}

// ---------- Mortimer's Errand: the Beacon catches ----------
interface House { x: number; y: number; w: number; far: boolean; lamps: [number, number][] }
const TOWN: House[] = [
  { x: 118, y: 104, w: 18, far: true, lamps: [[7, 7]] }, { x: 141, y: 101, w: 16, far: true, lamps: [[6, 8]] }, { x: 188, y: 100, w: 18, far: true, lamps: [[4, 8], [11, 8]] }, { x: 214, y: 103, w: 20, far: true, lamps: [[8, 8]] },
  { x: 126, y: 112, w: 26, far: false, lamps: [[5, 8], [16, 8]] }, { x: 157, y: 108, w: 28, far: false, lamps: [[5, 9], [18, 9], [11, 18]] }, { x: 191, y: 112, w: 24, far: false, lamps: [[5, 8], [15, 8]] }, { x: 219, y: 109, w: 21, far: false, lamps: [[6, 9]] },
];
class Beacon extends CutStage {
  private night0(p: Paint) {
    sky(p, ['#050817', '#0a1028', '#121b3c', '#1d2a54', '#2b3d6c'], 0, 118);
    for (let i = 0; i < 90; i++) p(scatter(i, 1) * W, scatter(i, 2) * 92, 1, 1, i % 6 ? 'rgba(200,215,255,0.5)' : '#ffffff');
    // hills, then the far shore
    for (let x = 0; x < W; x++) {
      const a = 14 + 7 * Math.sin(x * 0.031 + 1) + 4 * Math.sin(x * 0.083);
      p(x, 118 - a, 1, a + 6, '#141c3c');
      p(x, 118 - a, 1, 1, '#33426e');
      const b = 4 + 2 * Math.sin(x * 0.05 + 2);
      p(x, 122 - b, 1, b + 14, '#1b2648');
    }
    // the church, dark over the roofs
    p(170, 74, 9, 40, '#0d1226');
    for (let i = 0; i < 14; i++) p(174.5 - i * 0.36, 60 + i, Math.max(1, i * 0.72), 1, '#0d1226');
    p(174, 55, 1, 6, '#2a3560'); p(172, 57, 5, 1, '#2a3560');
    p(169, 74, 11, 1, '#c9d9ee');
    for (const h of TOWN) {
      const wall = h.far ? '#101732' : '#0c1126';
      p(h.x, h.y, h.w, 136 - h.y, wall);
      for (let i = 0; i <= 9; i++) {
        const half = (h.w / 2 + 3) * (i / 9);
        p(h.x + h.w / 2 - half, h.y - 9 + i, half * 2, 1, i < 6 ? (h.far ? '#93a8c8' : '#cfdff2') : h.far ? '#6f86aa' : '#a9c0dc');
      }
      p(h.x + h.w - 7, h.y - 11, 3, 7, wall);
      p(h.x + h.w - 8, h.y - 12, 5, 1, '#cfdff2');
      for (const [a, b] of h.lamps) p(h.x + a - 1, h.y + b - 1, 6, 7, '#1c2444');
    }
    // the mere, frozen hard
    for (let y = 134; y < 156; y++) p(0, y, W, 1, y < 137 ? '#51699a' : y < 144 ? '#3a4f80' : '#2f4270');
    for (let i = 0; i < 40; i++) p(scatter(i, 31) * W, 136 + scatter(i, 32) * 18, 5 + scatter(i, 33) * 16, 1, i % 3 ? 'rgba(180,205,240,0.25)' : 'rgba(8,12,34,0.3)');
    // our shore, in drifts
    for (let x = 0; x < W; x++) {
      const top = Math.round(156 + 4 * Math.sin(x * 0.03 + 1) + 1.5 * Math.sin(x * 0.11));
      p(x, top, 1, H - top, '#8fa6cc');
      p(x, top, 1, 2, '#e4eefc');
      p(x, top + 2, 1, 6, '#b4c6e4');
    }
    for (let i = 0; i < 60; i++) p(scatter(i, 41) * W, 166 + scatter(i, 42) * 32, 3 + scatter(i, 43) * 9, 1, i % 2 ? '#a5b9da' : '#7b93bd');
    // the Beacon: steps, a drum of stone, an iron basket full of logs
    for (const [x, y, w, h, c] of [[30, 172, 68, 10, '#4b4a62'], [37, 163, 54, 10, '#5a5973'], [45, 130, 38, 34, '#4b4a62']] as const) {
      p(x, y, w, h, c);
      p(x, y, w, 1, '#e4eefc');
      p(x, y + 1, w, 1, '#8f8eac');
      p(x + w - 5, y + 2, 5, h - 2, '#36354a');
    }
    for (let y = 137; y < 163; y += 7) {
      p(45, y, 38, 1, '#33324a');
      for (let x = 50 + (y % 2) * 6; x < 80; x += 12) p(x, y - 6, 1, 6, '#33324a');
    }
    p(41, 125, 46, 6, '#2b2a3a'); p(41, 125, 46, 1, '#6a6985');
    for (let x = 43; x < 87; x += 7) p(x, 111, 2, 14, '#23222f');
    p(41, 110, 46, 2, '#4a495c');
    for (const [x, y, w, c] of [[45, 119, 38, '#5d3c22'], [48, 114, 32, '#6f4a2a'], [52, 109, 24, '#5d3c22'], [57, 105, 14, '#7d5632']] as const) {
      p(x, y, w, 5, c);
      p(x, y, w, 1, '#d5e4f6');
      p(x, y + 1, 3, 3, '#a87a4a');
    }
  }

  protected scene(t: number, dt: number, calm: boolean) {
    const fire = ease(clamp((t - 1.3) / 1.9));
    const blaze = fire * (calm ? 1 : 0.94 + Math.sin(t * 7) * 0.06);
    this.plate('night', (p) => this.night0(p));
    // Gravesend, a window at a time, from the near end to the far
    let i = 0;
    const lamps: Light[] = [];
    for (const h of TOWN) for (const [a, b] of h.lamps) {
      const on = clamp((t - 3.4 - (i++ * 0.19)) / 0.3);
      if (!on) continue;
      const x = h.x + a;
      const y = h.y + b;
      this.px(x, y, 4, 5, `rgba(255,205,110,${on})`);
      this.px(x, y + 2, 4, 1, `rgba(150,90,30,${on * 0.6})`);
      this.px(x + 1, 138 + (i % 3) * 3, 2, 3, `rgba(255,190,100,${on * 0.35})`);
      lamps.push([x + 2, y + 2, 15, 0.7 * on]);
      if (a < 8) for (let k = 0; k < 6; k++) {
        const up = ((calm ? k * 4 : t * 7 + k * 5) + i * 3) % 30;
        this.px(h.x + h.w - 6 + Math.sin(up * 0.3 + i) * (1 + up * 0.1), h.y - 13 - up, 2, 2, `rgba(190,205,235,${0.4 * on * (1 - up / 30)})`);
      }
    }
    // you, with the last dry match in Gravesend
    const reach = ease(clamp((t - 0.5) / 0.7)) * (1 - ease(clamp((t - 1.7) / 0.6)));
    this.shadow(118, 188, 34);
    this.stand(this.cast.hero, 118 - reach * 6 + fire * 5, 190, 48, true);
    if (this.pet) {
      this.shadow(151, 184, 18);
      this.stand(this.pet, 151, 186 - (calm || fire < 0.8 ? 0 : Math.round(Math.abs(Math.sin(t * 5)) * 3)), 24, true);
    }
    const tx = 98 - reach * 10;
    const ty = 162 - reach * 30;
    this.px(tx, ty, 2, 12, '#6b4526');
    if (t < 8.9) {
      this.flame(tx + 1, ty, 7, 5, undefined, 3);
    }
    // the fire takes, log by log, then all at once
    if (fire > 0) {
      for (let k = 0; k < 5; k++) this.flame(48 + k * 8, 121, Math.round((20 + scatter(k, 5) * 12) * blaze), Math.round(9 * blaze) + 1, undefined, k * 1.9);
      this.flame(64, 120, Math.round(58 * blaze), Math.round(26 * blaze), undefined, 0);
      this.flame(63, 120, Math.round(36 * blaze), Math.round(17 * blaze), ['#ffa23a', '#ffd27a', '#fffbe0'], 5);
      if (!calm && Math.random() < dt * 34 * fire) this.bit({ x: 50 + Math.random() * 28, y: 96 - Math.random() * 30, vx: 4 + Math.random() * 14, vy: -26 - Math.random() * 30, g: -4, c: ['#ffd27a', '#ff8a3a', '#fff0b0'][Math.floor(Math.random() * 3)], life: 1.7 });
    }
    // a long gold road across the ice
    if (fire > 0) for (let k = 0; k < 16; k++) {
      const w = (24 + k * 3) * blaze;
      this.px(64 - w / 2 + Math.sin(t * 3 + k) * 2, 136 + k * 1.25, w, 1, `rgba(255,180,90,${0.5 * fire * (1 - k / 22)})`);
    }
    this.night('#03051a', 0.6, [[tx + 1, ty - 3, 40], [64, 96, 34 + 175 * blaze], ...lamps]);
    // the cold, come for the flame: it thinks better of it
    for (let k = 0; k < 7; k++) {
      const back = fire * 40 + clamp((t - 2) / 3) * 30;
      const x = 146 + k * 15 + scatter(k, 2) * 6 + back;
      const y = 141 + scatter(k, 3) * 14;
      const a = 1 - fire * 1.1;
      if (a <= 0 || (!calm && Math.sin(t * 2 + k * 2) > 0.94)) continue;
      this.px(x - 4, y - 5, 12, 12, `rgba(90,150,220,${a * 0.22})`);
      this.px(x, y, 2, 2, `rgba(200,240,255,${a})`);
      this.px(x + 5, y, 2, 2, `rgba(200,240,255,${a})`);
    }
    this.glow(tx + 1, ty - 3, 22, '255,170,80', 0.5);
    this.glow(64, 92, 40 + 100 * blaze, '255,150,60', 0.55 * fire);
    for (const [x, y, , a = 1] of lamps) this.glow(x, y, 14, '255,180,90', 0.4 * a);
    if (!calm) this.snow(t, 60, 9, 0.75);
  }
}

// ---------- The Longest Night (the chair): by the fire at the Last Orders ----------
class Chair extends CutStage {
  private inn(p: Paint) {
    p(0, 0, W, 158, '#4a3122');
    for (let x = 0; x < W; x += 15) {
      p(x, 0, 14, 158, ['#4f3525', '#553a29', '#472e20'][(x / 15) % 3]);
      p(x + 14, 0, 1, 158, '#2a1a11');
      for (let k = 0; k < 5; k++) p(x + 3 + scatter(x, k) * 8, scatter(k, x) * 150, 1, 8 + scatter(x + k, 4) * 14, '#3e281b');
    }
    // beams, and a garland somebody put up
    p(0, 0, W, 9, '#2e1c12'); p(0, 9, W, 2, '#1a0f09'); p(0, 1, W, 1, '#6a4730');
    for (const x of [10, 112, 226]) { p(x, 9, 7, 149, '#38241a'); p(x, 9, 2, 149, '#5d402c'); }
    for (let x = 0; x < W; x += 2) {
      const y = 13 + Math.abs(Math.sin((x / 58) * Math.PI)) * 8;
      p(x, y, 3, 3, (x / 2) % 3 ? '#2f6b3a' : '#41864b');
      if (x % 14 === 0) p(x, y + 3, 2, 2, ['#e2413a', '#f2c14e', '#7fd8ff'][(x / 14) % 3]);
    }
    // the floor
    p(0, 158, W, 42, '#36221a');
    for (let y = 158, r = 0; y < H; y += 8, r++) {
      p(0, y, W, 1, '#20130d');
      for (let x = (r * 37) % 60; x < W; x += 60) p(x, y, 1, 8, '#20130d');
      for (let k = 0; k < 7; k++) p(scatter(r, k) * W, y + 3 + scatter(k, r) * 3, 14, 1, '#40291f');
    }
    // the hearth
    p(146, 60, 78, 100, '#6b5f66');
    for (let y = 60, r = 0; y < 158; y += 9, r++) for (let x = 146 - (r % 2) * 8; x < 224; x += 16) {
      const w = Math.min(15, 224 - Math.max(146, x));
      p(Math.max(146, x), y, w, 8, ['#74686e', '#7f737a', '#675b62'][Math.floor(scatter(x, r) * 3)]);
      p(Math.max(146, x), y, w, 1, '#94878d');
    }
    p(140, 54, 90, 8, '#5d3c22'); p(140, 54, 90, 2, '#8a5f38'); p(140, 61, 90, 1, '#2a180d');
    for (let y = 0; y < 62; y++) {
      const half = y < 14 ? Math.round(Math.sqrt(196 - (14 - y) ** 2)) + 12 : 26;
      p(185 - half, 98 + y, half * 2, 1, '#120a08');
    }
    p(146, 158, 78, 4, '#8b7f85'); p(146, 161, 78, 1, '#4b4147');
    p(166, 152, 38, 4, '#2c1a10');
    for (const [x, y, w] of [[165, 148, 34], [172, 143, 26], [168, 138, 20]]) { p(x, y, w, 5, '#4a2d1a'); p(x, y, w, 1, '#7a4e2c'); p(x, y + 1, 3, 3, '#a8764a'); }
    // on the mantel: candles, a clock that goes, a jug
    for (const x of [148, 154, 219]) { p(x, 46, 3, 8, '#efe4c8'); p(x, 46, 1, 8, '#ffffff'); }
    p(178, 40, 14, 14, '#7a4e2c'); p(180, 42, 10, 10, '#efe4c8'); p(185, 43, 1, 5, '#2a180d'); p(185, 47, 3, 1, '#2a180d');
    p(202, 45, 8, 9, '#7f9fb8'); p(203, 45, 2, 9, '#b4cfe0');
    for (const [x, c] of [[160, '#c0352c'], [170, '#3b7a4a'], [205, '#c0352c']] as const) { p(x, 62, 7, 9, c); p(x, 69, 10, 5, c); p(x - 1, 61, 9, 3, '#f0e8e0'); }
    // the rug
    for (let y = 0; y < 22; y++) {
      const half = 62 + y * 0.9;
      p(92 - half, 172 + y, half * 2, 1, y < 2 || y > 19 ? '#c79a4a' : y % 6 < 3 ? '#7a2430' : '#6a1d2a');
    }
    // the window's frame
    p(26, 32, 62, 64, '#2a180d'); p(26, 32, 62, 2, '#7a4e2c');
    p(23, 95, 68, 5, '#7a4e2c'); p(23, 95, 68, 1, '#a8764a');
  }

  private seat(x: number) {
    // a deep wooden chair, seen from the front
    this.px(x - 19, 108, 38, 60, '#4a2d1a');
    this.px(x - 17, 110, 34, 40, '#7a3038');
    this.px(x - 17, 110, 34, 2, '#a84a50');
    this.px(x - 19, 104, 38, 5, '#8a5f38');
    this.px(x - 19, 104, 38, 1, '#c08a54');
  }
  private arms(x: number) {
    this.px(x - 23, 146, 7, 30, '#6b4526');
    this.px(x + 16, 146, 7, 30, '#4a2d1a');
    this.px(x - 24, 143, 9, 4, '#a8764a');
    this.px(x + 15, 143, 9, 4, '#8a5f38');
    this.px(x - 16, 168, 32, 6, '#5d3c22');
  }

  protected scene(t: number, dt: number, calm: boolean) {
    const { ctx } = this;
    const dawn = ease(clamp((t - 4.6) / 4));
    const gone = clamp((t - 6.2) / 2.2);
    this.plate('inn', (p) => this.inn(p));
    // the night outside, and then not
    for (let y = 0; y < 58; y++) {
      const k = y / 58;
      const a = [10 + 26 * k, 16 + 30 * k, 44 + 40 * k];
      const b = [120 + 135 * k, 150 + 30 * k, 210 - 90 * k];
      this.px(29, 35 + y, 56, 1, `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * dawn)).join(',')})`);
    }
    if (dawn > 0.2) {
      const y = 92 - dawn * 22;
      for (let j = -8; j <= 8; j++) {
        const half = Math.round(Math.sqrt(64 - j * j));
        if (y + j < 92) this.px(57 - half, y + j, half * 2, 1, '#fff0c0');
      }
      this.glow(57, y, 40, '255,210,140', 0.6 * dawn);
    }
    for (let x = 29; x < 85; x++) this.px(x, 88 - 3 * Math.sin(x * 0.12), 1, 5 + 3 * Math.sin(x * 0.12), dawn > 0.5 ? '#cfd8f0' : '#3a4a78');
    // (the snow stops with the dawn)
    if (dawn < 0.9) for (let i = 0; i < 26; i++) this.px(29 + ((i * 17.3 + (calm ? 0 : t * 5)) % 55), 35 + ((i * 11.7 + (calm ? 0 : t * 13)) % 55), 1, 1, `rgba(235,245,255,${0.85 * (1 - dawn)})`);
    this.px(56, 35, 2, 58, '#2a180d');
    this.px(29, 62, 56, 2, '#2a180d');
    // the fire: high all night, embers by morning
    const heat = 1 - dawn * 0.62;
    for (let k = 0; k < 4; k++) this.flame(172 + k * 8, 150, Math.round((14 + scatter(k, 7) * 12) * heat), 8, undefined, k * 2.3);
    this.flame(185, 150, Math.round(38 * heat), Math.round(20 * heat) + 2);
    if (!calm && Math.random() < dt * 9 * heat) this.bit({ x: 176 + Math.random() * 18, y: 134, vx: (Math.random() - 0.5) * 8, vy: -26, c: '#ffb45a', life: 0.9 });
    for (const x of [149, 155, 220]) this.flame(x + 0.5, 45, calm ? 4 : 4 + Math.round(Math.sin(t * 6 + x)), 2, undefined, x);
    // two chairs, set for company
    this.shadow(52, 174, 48);
    this.shadow(112, 174, 48);
    this.seat(52);
    this.seat(112);
    if (gone < 1) {
      const sip = calm ? 0 : Math.max(0, Math.sin(t * 1.1)) * 1.4;
      this.stand(this.cast.guest, 112, 170 + sip, 58, false, 1 - gone);
    }
    if (gone > 0) {
      // what's left on the cushion: frost, and an empty bowl
      for (let i = 0; i < 26; i++) this.px(98 + scatter(i, 1) * 28, 158 + scatter(i, 2) * 9, 1, 1, `rgba(225,244,255,${gone * (calm ? 0.8 : 0.5 + 0.5 * Math.sin(t * 3 + i))})`);
      if (!calm && gone < 1 && Math.random() < dt * 60) this.bit({ x: 96 + Math.random() * 32, y: 118 + Math.random() * 44, vx: -18 - Math.random() * 16, vy: -12 - Math.random() * 14, c: Math.random() < 0.5 ? '#e8f8ff' : '#a9d4ee', life: 1.8 });
    }
    // Mortimer: awake, then only resting his knees, then not even that
    const nod = ease(clamp((t - 5.4) / 1.2));
    this.stand(this.cast.mort, 52, 170 + nod * 3 + (calm ? 0 : Math.sin(t * 1.4) * 0.7 * nod), 48);
    if (nod > 0.5) {
      this.px(33, 150, 38, 19, '#3f5f8a');
      this.px(33, 150, 38, 2, '#6f93c0');
      for (let x = 37; x < 70; x += 8) this.px(x, 153, 2, 15, '#567ba8');
    }
    this.px(45, 147 + nod * 2, 14, 3, '#b98a58');
    this.px(46, 150 + nod * 2, 12, 3, '#7a5330');
    this.arms(52);
    this.arms(112);
    // the little table between them
    this.px(74, 150, 18, 3, '#a8764a');
    this.px(82, 153, 3, 22, '#5d3c22');
    this.px(77, 175, 13, 2, '#4a2d1a');
    this.px(77, 145, 12, 3, '#d8b27c');
    this.px(78, 148, 10, 2, '#8a5f38');
    if (dawn < 0.7) for (let k = 0; k < 4; k++) {
      const up = ((calm ? 0 : t * 8) + k * 5) % 20;
      this.px(80 + k * 2 + Math.sin(up * 0.5 + k) * 2, 143 - up, 1, 2, `rgba(240,230,215,${0.5 * (1 - up / 20) * (1 - dawn)})`);
    }
    // you, standing at the back with everyone else who stayed up
    this.stand(this.cast.back, 214, 206, 48);
    if (this.pet) this.stand(this.pet, 186, 200, 24);
    const flick = calm ? 0 : Math.sin(t * 9) * 3 + Math.sin(t * 23) * 2;
    this.night('#0a0410', 0.62 - dawn * 0.3, [[185, 140, 130 * (0.55 + heat * 0.45) + flick], [57, 64, 40 + dawn * 120, 0.3 + dawn * 0.6], [152, 44, 22, 0.6], [220, 44, 20, 0.6]]);
    this.glow(185, 138, 90 * (0.6 + heat * 0.4) + flick, '255,140,60', 0.42 * heat + 0.08);
    this.glow(152, 43, 14, '255,190,110', 0.5);
    this.glow(220, 43, 12, '255,190,110', 0.5);
    if (gone < 1) this.glow(112, 140, 40, '120,200,255', 0.16 * (1 - gone));
    // the sun comes in at the window and finds them
    if (dawn > 0) {
      const g = ctx.createLinearGradient(57 * U, 60 * U, 110 * U, 190 * U);
      g.addColorStop(0, `rgba(255,214,150,${0.3 * dawn})`);
      g.addColorStop(1, 'rgba(255,190,130,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(29 * U, 35 * U); ctx.lineTo(85 * U, 35 * U); ctx.lineTo(180 * U, 196 * U); ctx.lineTo(62 * U, 196 * U);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 14; i++) this.px(50 + scatter(i, 4) * 90 + (calm ? 0 : Math.sin(t * 0.6 + i) * 6), 60 + ((scatter(i, 5) * 110 + (calm ? 0 : t * 4)) % 110), 1, 1, `rgba(255,236,190,${0.6 * dawn})`);
    }
    if (nod > 0.9) for (let k = 0; k < 3; k++) {
      const z = ((calm ? 0.3 : t * 0.5) + k / 3) % 1;
      this.words('z', 66 + z * 12 + k, 116 - z * 24, k === 1 ? 16 : 8, `rgba(255,240,215,${1 - z})`);
    }
  }
}

// ---------- The Longest Night (the bell): back under the ice ----------
const TOLLS = [1.4, 4.4];
class Sink extends CutStage {
  private mere(p: Paint, ctx: CanvasRenderingContext2D) {
    sky(p, ['#050716', '#0a1029', '#14204a', '#23376c', '#3a558e'], 0, 98);
    for (let i = 0; i < 80; i++) p(scatter(i, 1) * W, scatter(i, 2) * 76, 1, 1, i % 6 ? 'rgba(200,215,255,0.5)' : '#ffffff');
    // the moon, and what it lights
    this.glow(178, 34, 62, '150,185,255', 0.5, ctx);
    for (let y = -15; y <= 15; y++) {
      const w = Math.round(Math.sqrt(225 - y * y));
      p(178 - w, 34 + y, w * 2, 1, '#eaf0ff');
      if (y > 3) p(178 - w, 34 + y, w * 2, 1, 'rgba(130,155,215,0.22)');
    }
    for (const [x, y, w, h] of [[170, 26, 6, 5], [181, 36, 8, 6], [172, 40, 4, 3], [184, 27, 3, 3]]) p(x, y, w, h, '#c6d2f0');
    // dark firs on the far shore, snow on them
    for (let x = 0; x < W; x += 5) {
      const h = 9 + scatter(x, 5) * 14;
      for (let y = 0; y < h; y++) p(x + 3 - y * 0.24, 100 - h + y, Math.max(1, y * 0.48), 1, y % 5 === 1 ? '#5a74a8' : '#0f1836');
    }
    p(0, 99, W, 3, '#8ba6d2');
    // the ice, out to the edge
    for (let y = 101; y < H; y++) {
      const k = (y - 101) / 99;
      p(0, y, W, 1, k < 0.08 ? '#7793c4' : k < 0.3 ? '#5b78ae' : k < 0.6 ? '#4a6599' : '#3b5384');
    }
    for (let i = 0; i < 70; i++) {
      const y = 103 + scatter(i, 12) ** 1.6 * 95;
      p(scatter(i, 11) * W, y, 5 + scatter(i, 13) * (y - 90) * 0.3, 1, i % 3 ? 'rgba(205,225,255,0.24)' : 'rgba(10,20,52,0.28)');
    }
    for (let y = 102; y < 190; y += 3) {
      const w = 8 + scatter(y, 3) * 22;
      p(178 - w / 2 + (scatter(y, 7) - 0.5) * 12, y, w, 1, `rgba(230,240,255,${0.42 - (y - 102) / 260})`);
    }
    // our bank
    for (let y = 134; y < H; y++) {
      const w = Math.round(74 + (y - 134) * 0.75 + 5 * Math.sin(y * 0.16));
      p(0, y, w, 1, y < 137 ? '#f0f6ff' : y < 150 ? '#c5d5ef' : '#a3b8dc');
      p(w - 3, y, 3, 1, '#e6effd');
      p(w, y, 2, 1, '#2f4470');
    }
    for (let i = 0; i < 24; i++) p(scatter(i, 51) * 78, 144 + scatter(i, 52) * 50, 3 + scatter(i, 53) * 8, 1, '#8ea6cf');
    // a post with Pip's bell on it
    p(12, 82, 4, 66, '#5d3c22'); p(12, 82, 1, 66, '#8a5f38'); p(8, 80, 28, 4, '#6b4526'); p(8, 79, 28, 1, '#e6effd'); p(16, 88, 9, 2, '#4a2d1a');
  }

  protected scene(t: number, dt: number, calm: boolean) {
    const { ctx } = this;
    this.plate('mere', (p, c) => this.mere(p, c));
    const GX = 172;
    const GY = 146;
    const open = ease(clamp((t - 2.7) / 0.9));
    const shut = ease(clamp((t - 7.2) / 1.5));
    const k = open * (1 - shut);
    // it bows, once, before it goes
    const bow = Math.sin(clamp((t - 1.9) / 0.8) * Math.PI) * 4;
    const down = ease(clamp((t - 3.5) / 3.7));
    const size = 58;
    // the water, black and quite calm
    if (k > 0) {
      for (let y = -8; y <= 8; y++) {
        const w = Math.sqrt(Math.max(0, 1 - (y / 8.5) ** 2)) * 42 * k;
        if (w < 1 || Math.abs(y) > 8 * k + 1) continue;
        this.px(GX - w, GY + y * k, w * 2, 1, y < -4 ? '#0b1430' : '#050a1c');
      }
      for (let i = 0; i < 3; i++) {
        const w = (12 + ((calm ? i * 9 : t * 9 + i * 10) % 30)) * k;
        this.px(GX - w, GY + 2 + i, w * 2, 1, `rgba(140,190,240,${0.28 * k})`);
      }
    }
    // a light, going down and away under the ice
    const under = clamp((t - 6) / 3.4);
    if (t > 5) this.glow(GX + under * 10, GY + 10 + under * 26, 40 - under * 8, '110,200,255', 0.55 * clamp((t - 5) / 1) * (1 - under * 0.75));
    if (down < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W * U, (GY + (open > 0.4 ? 2 : 6)) * U);
      ctx.clip();
      if (!k) this.shadow(GX, GY + 3, 44);
      this.stand(this.cast.guest, GX, GY + 4 + bow + down * (size + 4) + (calm ? 0 : Math.sin(t * 1.6) * 0.7), size);
      ctx.restore();
      if (down > 0.02) this.px(GX - 22, GY + 1, 44, 1, 'rgba(200,235,255,0.7)');
    }
    // the ice knitting over: new, and a little brighter than the rest
    if (shut > 0) for (let i = 0; i < 60; i++) {
      const a = scatter(i, 1) * Math.PI * 2;
      const r = 42 * (1 - scatter(i, 2) * shut);
      this.px(GX + Math.cos(a) * r, GY + Math.sin(a) * r * 0.2, 2 + scatter(i, 3) * 6, 1, `rgba(226,244,255,${0.75 * shut})`);
    }
    // the bell, and the one clean note going out over the mere
    let swing = 0;
    for (const b of TOLLS) {
      const d = t - b;
      if (d < 0 || d > 2.8) continue;
      swing = Math.sin(d * 7) * Math.exp(-d * 1.1) * 6;
      ctx.lineWidth = 2;
      for (let r = 0; r < 4; r++) {
        const rad = d * 88 - r * 15;
        if (rad <= 0) continue;
        ctx.strokeStyle = `rgba(255,214,130,${0.55 * (1 - d / 2.8) * (1 - r * 0.2)})`;
        ctx.beginPath();
        ctx.ellipse(28 * U, 98 * U, rad * U, rad * 0.42 * U, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 15; i++) {
      const half = i < 3 ? 2 + i : Math.round(5 + (i / 14) ** 4 * 5);
      const x = 28 + (swing * i) / 14;
      this.px(x - half, 84 + i, half * 2, 1, i === 13 ? '#8a5a1e' : '#d0983a');
      this.px(x - half + 1, 84 + i, Math.max(1, half - 1), 1, i === 13 ? '#c28a34' : '#f0c668');
    }
    this.px(27 + swing * 1.3, 98, 3, 3, '#8a5a1e');
    // Mortimer, with the bowl. You, beside him. Nobody says anything.
    this.shadow(66, 176, 32, 0.28);
    this.stand(this.cast.mort, 66, 178, 48);
    this.px(80, 158, 13, 3, '#b98a58');
    this.px(81, 161, 11, 3, '#7a5330');
    this.shadow(34, 190, 34, 0.28);
    this.stand(this.cast.back, 34, 192, 48);
    if (this.pet) {
      this.shadow(94, 190, 18, 0.28);
      this.stand(this.pet, 94, 192, 24);
    }
    this.px(55, 172, 6, 8, '#5a3f1e');
    this.px(56, 173, 4, 6, '#ffd27a');
    const flick = calm ? 0 : Math.sin(t * 10) * 2;
    this.night('#03061c', 0.5, [[58, 176, 62 + flick], [178, 34, 70, 0.8], [GX, GY - 18, 70 * (1 - down) + 30, 0.55], [178, 130, 70, 0.4]]);
    this.glow(58, 176, 40 + flick, '255,170,80', 0.4);
    if (down < 1) this.glow(GX, GY - 20 + down * 20, 46, '120,205,255', 0.3 * (1 - down * 0.6));
    if (!calm && t > 3.6 && t < 7 && Math.random() < dt * 14) this.bit({ x: GX - 24 + Math.random() * 48, y: GY, vy: -8 - Math.random() * 10, c: '#cdeafa', life: 0.9 });
    if (!calm) {
      this.breath(74, 146, t);
      this.snow(t, 70, 7, 0.8);
    }
  }
}

const MAKE = { knock: Knock, beacon: Beacon, chair: Chair, sink: Sink };

/** A scene ready to play. `tick` hears the time every frame. */
export const cutStage = (id: keyof typeof MAKE, label: string, dur: number, tick: (t: number) => void): CutStage => new MAKE[id](label, dur, tick);
