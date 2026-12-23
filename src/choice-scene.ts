// The little stage at the top of a run's choice screens: the relics waiting on their plinths after
// a floor, the Soul Forge's anvil and blue fire, the Iron Chest, the Blood Shrine and the Pale
// Fountain. The stone takes its colours from the depth the run has reached. Scenery only: the cards
// under it do the choosing (tapping a plinth just selects its card), and nothing here is recorded.

import { iconCanvas } from './relic-icons';
import { calmMotion } from './ui';
import type { ZoneDef } from './zones';

export type SceneKind = 'relics' | 'forge' | 'chest' | 'shrine' | 'fountain';

/** A relic (or boon) on show, and the colour of the light it stands in. */
export interface SceneItem {
  icon: string;
  color: string;
}

export interface SceneOptions {
  kind: SceneKind;
  zone: ZoneDef;
  hero: HTMLCanvasElement;
  items?: SceneItem[];
  /** A campfire burns by the wall when the hero may rest here (higher when they need it). */
  fire?: 'low' | 'high';
  /** The Skeleton Key opens the chest cleanly: no blade in its lock. */
  key?: boolean;
  /** Storm light, for the Horde's power surge. */
  surge?: boolean;
  onPick?: (i: number) => void;
}

/** What a selected card shows in the scene: which plinth, or which icons go to the forge's fire. */
export interface SceneFocus {
  item?: number;
  icons?: string[];
  color?: string;
}

/** The picture is 128 by 52 blocks, two pixels each, so 24-pixel relic icons sit in it at their own size. */
const W = 128;
const H = 52;
const FLOOR = 43;
const U = 2;

export const RARITY_LIGHT: Record<string, string> = { common: '#f2c14e', rare: '#9fe8ff', cursed: '#ff4d5a', boon: '#b07cff', fused: '#7fb4ff', ascended: '#fff2c0' };

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',');

interface Bit { x: number; y: number; vx: number; vy: number; g: number; t: number; life: number; c: string; s: number }

export class ChoiceScene {
  private ctx: CanvasRenderingContext2D;
  private back: HTMLCanvasElement;
  private icons = new Map<string, HTMLCanvasElement>();
  private bits: Bit[] = [];
  private focus: SceneFocus = {};
  /** How brightly each plinth's light burns, easing toward the selected one. */
  private lit: number[];
  private heat = 0;
  private time = 0;
  private last = 0;
  private opening = -1;
  private done: (() => void) | null = null;

  constructor(private canvas: HTMLCanvasElement, private o: SceneOptions) {
    canvas.width = W * U;
    canvas.height = H * U;
    this.ctx = canvas.getContext('2d')!;
    this.back = this.paintRoom();
    this.lit = (o.items ?? []).map(() => 0);
    if (o.onPick && o.items?.length) {
      canvas.addEventListener('click', (e) => {
        const r = canvas.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * W;
        const at = this.spots();
        const i = at.findIndex((s) => Math.abs(s - x) <= Math.max(6, (at[1] - at[0] || 24) / 2));
        if (i >= 0) o.onPick!(i);
      });
    }
    this.frame(0);
    const loop = (now: number) => {
      if (!canvas.isConnected) return this.finish();
      const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
      this.last = now;
      this.frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  look(f: SceneFocus) {
    this.focus = f;
  }

  /** The offer is taken: the chest springs open, the shrine drinks, the fountain glows. Then `done`. */
  accept(done: () => void) {
    if (this.opening >= 0) return;
    if (calmMotion()) return done();
    this.opening = 0;
    this.done = done;
    // (a hidden tab draws no frames, so the run never waits on the picture)
    window.setTimeout(() => this.finish(), 900);
  }

  private finish() {
    const done = this.done;
    this.done = null;
    done?.();
  }

  /** Where plinth `i`'s relic floats on the page, so it can fly from there to the relic row. */
  rect(i: number): DOMRect | null {
    const x = this.spots()[i];
    if (x === undefined || !this.canvas.isConnected) return null;
    const r = this.canvas.getBoundingClientRect();
    const k = r.width / W;
    return new DOMRect(r.left + (x - 6) * k, r.top + 13 * k, 12 * k, 12 * k);
  }

  /** The middle of each plinth, left to right. With company by the fire, they share the right-hand side. */
  private spots(): number[] {
    const n = this.o.items?.length ?? 0;
    const from = this.o.fire ? 48 : 38;
    const gap = Math.min(24, (W - 8 - from) / Math.max(1, n));
    const mid = (from + W - 8) / 2;
    return Array.from({ length: n }, (_, i) => Math.round(mid + (i - (n - 1) / 2) * gap));
  }

  private px(x: number, y: number, w: number, h: number, c: string, ctx = this.ctx) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x) * U, Math.round(y) * U, w * U, h * U);
  }

  /** A soft pool of light, added over what's there. */
  private glow(x: number, y: number, r: number, color: string, a: number) {
    if (a <= 0) return;
    const ctx = this.ctx;
    const c = rgb(color);
    const g = ctx.createRadialGradient(x * U, y * U, 1, x * U, y * U, r * U);
    g.addColorStop(0, `rgba(${c},${a})`);
    g.addColorStop(1, `rgba(${c},0)`);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect((x - r) * U, (y - r) * U, r * 2 * U, r * 2 * U);
    ctx.globalCompositeOperation = 'source-over';
  }

  private icon(key: string): HTMLCanvasElement | null {
    let c = this.icons.get(key) ?? null;
    if (!c && (c = iconCanvas(key))) this.icons.set(key, c);
    return c;
  }

  private spark(x: number, y: number, c: string, up = 10, spread = 6, life = 0.9, g = 0, s = 1) {
    if (this.bits.length < 90) this.bits.push({ x, y, vx: (Math.random() - 0.5) * spread, vy: -up * (0.5 + Math.random() * 0.7), g, t: 0, life: life * (0.6 + Math.random() * 0.6), c, s });
  }

  // ---------- the room ----------

  /** Bricks, two pillars, a dark alcove between them and a paved floor, all in the zone's own stone. */
  private paintRoom(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = W * U;
    c.height = H * U;
    const ctx = c.getContext('2d')!;
    const { wall, floor } = this.o.zone;
    const p = (x: number, y: number, w: number, h: number, col: string) => this.px(x, y, w, h, col, ctx);
    // (a fixed scatter, so the same room never crawls between two screens)
    const r = (x: number, y: number) => {
      const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return n - Math.floor(n);
    };
    p(0, 0, W, FLOOR, wall.brick);
    for (let y = 0, row = 0; y < FLOOR; y += 5, row++) {
      for (let x = row % 2 ? -5 : 0; x < W; x += 10) {
        p(x, y, 9, 4, r(x, y) > 0.7 ? wall.base : wall.front);
        p(x, y, 9, 1, wall.base);
        if (r(x + 3, y) > 0.86) p(x + 2, y + 1, 3, 1, wall.moss);
        if (r(x, y + 7) > 0.88) p(x + 5, y + 2, 1, 2, wall.edge);
      }
    }
    // the alcove: rounded at the top, black at the back
    const [a0, a1] = [22, W - 22];
    for (let y = 3; y < FLOOR; y++) {
      const curve = y < 14 ? Math.round(12 - Math.sqrt(Math.max(0, 144 - (14 - y) ** 2))) : 0;
      p(a0 + curve - 1, y, a1 - a0 - curve * 2 + 2, 1, wall.edge);
      p(a0 + curve, y, a1 - a0 - curve * 2, 1, '#120c1a');
    }
    ctx.globalAlpha = 0.8;
    for (let y = 8, row = 0; y < FLOOR; y += 5, row++) for (let x = a0 + 4 + (row % 2 ? 5 : 0); x < a1 - 10; x += 10) if (r(x, y) > 0.35) p(x, y, 8, 3, wall.edge);
    ctx.globalAlpha = 1;
    // the pillars
    for (const x of [14, W - 22]) {
      p(x, 8, 8, FLOOR - 8, wall.face);
      p(x, 8, 2, FLOOR - 8, wall.top);
      p(x + 6, 8, 2, FLOOR - 8, wall.front);
      for (let y = 14; y < FLOOR; y += 9) p(x, y, 8, 1, wall.front);
      p(x - 2, 5, 12, 3, wall.face);
      p(x - 2, 5, 12, 1, wall.top);
      p(x - 2, FLOOR - 3, 12, 3, wall.face);
      p(x - 2, FLOOR - 3, 12, 1, wall.top);
    }
    // the floor
    p(0, FLOOR, W, H - FLOOR, floor[0]);
    p(0, FLOOR, W, 1, wall.edge);
    for (let x = -4, i = 0; x < W; x += 14, i++) {
      p(x, FLOOR + 1, 13, 3, floor[i % 3]);
      p(x + 7, FLOOR + 5, 13, 4, floor[(i + 1) % 3]);
      p(x, FLOOR + 1, 13, 1, wall.brick);
      p(x + 7, FLOOR + 5, 13, 1, wall.brick);
    }
    // it all sinks into the dark away from the middle
    const v = ctx.createRadialGradient(W, FLOOR * U, 20, W, FLOOR * U, W * 1.15);
    v.addColorStop(0, 'rgba(6, 3, 10, 0)');
    v.addColorStop(1, 'rgba(6, 3, 10, 0.62)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, c.width, c.height);
    return c;
  }

  // ---------- each frame ----------

  private frame(dt: number) {
    const calm = calmMotion();
    if (!calm) this.time += dt;
    const { ctx, o } = this;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W * U, H * U);
    ctx.drawImage(this.back, 0, 0);
    if (this.opening >= 0) {
      this.opening = Math.min(1, this.opening + dt / 0.55);
      if (this.opening >= 1) this.finish();
    }
    this.lit = this.lit.map((v, i) => (calm ? Number(this.focus.item === i) : v + ((this.focus.item === i ? 1 : 0) - v) * Math.min(1, dt * 10)));
    this.heat += ((this.focus.icons ? 1 : 0) - this.heat) * (calm ? 1 : Math.min(1, dt * 8));
    if (o.kind === 'relics') this.relics(dt);
    else if (o.kind === 'forge') this.forge(dt);
    else if (o.kind === 'chest') this.chest(dt);
    else if (o.kind === 'shrine') this.shrine(dt);
    else this.fountain(dt);
    this.bits = calm ? [] : this.bits.filter((b) => (b.t += dt) < b.life);
    for (const b of this.bits) {
      b.vy += b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      ctx.globalAlpha = Math.max(0, 1 - b.t / b.life);
      this.px(b.x, b.y, b.s, b.s, b.c);
    }
    ctx.globalAlpha = 1;
  }

  /** The hero, looking up at it all, breathing. */
  private hero(x: number, rim: string) {
    const ctx = this.ctx;
    const y = FLOOR + 3 - 12;
    const breath = Math.sin(this.time * 2.2) > 0.3 ? 1 : 0;
    ctx.globalAlpha = 0.5;
    this.px(x + 1, y + 11, 10, 2, '#000');
    ctx.globalAlpha = 1;
    this.glow(x + 6, y + 6, 13, rim, 0.22);
    ctx.drawImage(this.o.hero, 0, 8, 12, 4, x * U, (y + 8) * U, 12 * U, 4 * U);
    if (breath) ctx.drawImage(this.o.hero, 0, 7, 12, 1, x * U, (y + 7) * U, 12 * U, U);
    ctx.drawImage(this.o.hero, 0, 0, 12, 8, x * U, (y - breath) * U, 12 * U, 8 * U);
  }

  /** A flame `h` blocks high in three tones, licking about. */
  private flame(x: number, y: number, h: number, w: number, tones: [string, string, string], seed = 0) {
    const t = this.time * 9 + seed;
    for (let i = 0; i < h; i++) {
      const k = i / h;
      const wide = Math.max(1, Math.round(w * (1 - k) ** 0.8 * (0.85 + 0.2 * Math.sin(t + i))));
      const lean = Math.round(Math.sin(t * 0.7 + i * 0.7) * k * 1.6);
      this.px(x - wide / 2 + lean, y - i, wide, 1, tones[0]);
      if (k < 0.7 && wide > 2) this.px(x - (wide - 2) / 2 + lean, y - i, wide - 2, 1, tones[1]);
      if (k < 0.4 && wide > 4) this.px(x - (wide - 4) / 2 + lean, y - i, wide - 4, 1, tones[2]);
    }
  }

  private torches(color: [string, string, string], glow: string) {
    for (const [i, x] of [18, W - 18].entries()) {
      this.px(x - 1, 22, 2, 5, '#5e3c1f');
      this.px(x - 2, 21, 4, 1, '#5d667a');
      this.flame(x, 20, 5, 4, color, i * 5);
      this.glow(x, 18, 17 + Math.sin(this.time * 8 + i * 3), glow, 0.34);
    }
  }

  private relics(dt: number) {
    const { ctx, o } = this;
    const spots = this.spots();
    const items = o.items ?? [];
    this.torches(o.surge ? ['#3f7fff', '#9fe8ff', '#ffffff'] : ['#ff8a2a', '#ffd27a', '#fff6e0'], o.surge ? '#5fb8ff' : '#ff9a4a');
    if (o.fire) {
      const high = o.fire === 'high';
      const x = 40;
      this.px(x - 5, FLOOR + 3, 10, 2, '#4a2f1a');
      this.px(x - 3, FLOOR + 2, 7, 1, '#7a5532');
      this.flame(x, FLOOR + 2, high ? 12 : 8, high ? 8 : 6, ['#e2521a', '#ffa23a', '#fff0b0'], 2);
      this.glow(x, FLOOR - 2, (high ? 30 : 22) + Math.sin(this.time * 7), '#ff8a3a', high ? 0.5 : 0.36);
      if (Math.random() < dt * 5) this.spark(x, FLOOR - 6, '#ffb35a', 12, 7);
    }
    this.hero(o.fire ? 24 : 25, o.fire ? '#ffb070' : '#e8dcc4');
    const { wall } = o.zone;
    items.forEach((it, i) => {
      const x = spots[i];
      const lit = this.lit[i];
      const flick = 0.92 + 0.08 * Math.sin(this.time * 3 + i * 2);
      // the light it stands in, falling from above
      const beam = ctx.createLinearGradient(0, 2 * U, 0, (FLOOR - 9) * U);
      const c = rgb(it.color);
      beam.addColorStop(0, `rgba(${c},0)`);
      beam.addColorStop(1, `rgba(${c},${(0.12 + 0.3 * lit) * flick})`);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo((x - 3) * U, 2 * U);
      ctx.lineTo((x + 3) * U, 2 * U);
      ctx.lineTo((x + 8) * U, (FLOOR - 9) * U);
      ctx.lineTo((x - 8) * U, (FLOOR - 9) * U);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      // the plinth
      const y = FLOOR - 9;
      ctx.globalAlpha = 0.5;
      this.px(x - 8, FLOOR + 3, 16, 1, '#000');
      ctx.globalAlpha = 1;
      this.px(x - 5, y + 2, 10, 9, wall.face);
      this.px(x - 5, y + 2, 2, 9, wall.top);
      this.px(x + 3, y + 2, 2, 9, wall.front);
      this.px(x - 7, y, 14, 2, wall.top);
      this.px(x - 7, y + 1, 14, 1, wall.face);
      this.px(x - 7, FLOOR + 1, 14, 2, wall.face);
      this.px(x - 7, FLOOR + 1, 14, 1, wall.top);
      // (a gem set in its face takes the relic's colour)
      ctx.globalAlpha = 0.45 + 0.55 * lit;
      this.px(x - 1, y + 5, 2, 2, it.color);
      ctx.globalAlpha = 1;
      this.glow(x, y - 7, 13 + lit * 5, it.color, (0.2 + 0.3 * lit) * flick);
      const bob = calmMotion() ? 0 : Math.round(Math.sin(this.time * 2 + i * 1.3) * 1.5);
      const img = this.icon(it.icon);
      if (img) ctx.drawImage(img, x * U - 12, (y - 13) * U + bob - Math.round(lit * 2));
      if (lit > 0.5 && Math.random() < dt * 7) this.spark(x + (Math.random() - 0.5) * 12, y - 1, it.color, 9, 2);
    });
  }

  private forge(dt: number) {
    const { ctx, o } = this;
    const { wall } = o.zone;
    const x = W / 2 + 4;
    const heat = this.heat;
    const tone = this.focus.color ?? '#5fb8ff';
    this.torches(['#2f6fd0', '#7fd4ff', '#f0fcff'], '#5fb8ff');
    // the hearth behind the anvil
    this.px(x - 21, FLOOR - 6, 42, 7, wall.face);
    this.px(x - 21, FLOOR - 6, 42, 1, wall.top);
    this.px(x - 19, FLOOR - 4, 38, 3, '#0d0812');
    for (let i = -17; i < 18; i += 4) this.px(x + i, FLOOR - 3 + ((i + 17) % 8 ? 1 : 0), 3, 1, Math.sin(this.time * 4 + i) > 0 ? '#3f9fff' : '#1f5fb0');
    for (const [dx, h, w, s] of [[-15, 15, 8, 1], [15, 15, 8, 4], [-5, 18, 10, 2], [6, 17, 9, 3]] as const) this.flame(x + dx, FLOOR - 6, Math.round(h * (0.85 + 0.35 * heat)), w, ['#1f4fb8', '#4fb4ff', '#dff8ff'], s * 3);
    this.glow(x, FLOOR - 14, 44 + Math.sin(this.time * 6) * 2, '#4f9fff', 0.42 + 0.14 * heat);
    // the anvil on its block
    ctx.globalAlpha = 0.55;
    this.px(x - 13, FLOOR + 5, 26, 2, '#000');
    ctx.globalAlpha = 1;
    this.px(x - 9, FLOOR + 1, 18, 5, '#4a2f1a');
    this.px(x - 9, FLOOR + 1, 18, 1, '#7a5532');
    this.px(x - 5, FLOOR - 3, 10, 4, '#3a4152');
    this.px(x - 7, FLOOR, 14, 1, '#5d667a');
    this.px(x - 18, FLOOR - 11, 32, 9, '#0d0812');
    this.px(x - 11, FLOOR - 10, 24, 7, '#3a4152');
    this.px(x - 11, FLOOR - 10, 24, 1, '#e3fbff');
    this.px(x - 11, FLOOR - 9, 24, 2, '#6f7a92');
    this.px(x - 17, FLOOR - 10, 6, 1, '#c9e6ff');
    this.px(x - 17, FLOOR - 9, 6, 2, '#5d667a');
    this.px(x - 14, FLOOR - 7, 3, 2, '#3a4152');
    this.px(x + 9, FLOOR - 7, 4, 4, '#2a3040');
    this.hero(28, '#7fd4ff');
    // the relics of the selected card, hung in the fire
    const icons = this.focus.icons ?? [];
    icons.slice(0, 2).forEach((key, i) => {
      const img = this.icon(key);
      if (!img) return;
      const two = icons.length > 1;
      const sway = calmMotion() ? 0 : Math.sin(this.time * 2.4 + i * Math.PI);
      const ix = two ? x + (i ? 1 : -1) * (14 - sway * 1.2) : x;
      const iy = 16 + sway * 1.4;
      ctx.globalAlpha = heat;
      this.glow(ix, iy, 14, tone, 0.4 * heat);
      ctx.drawImage(img, Math.round(ix * U) - 12, Math.round(iy * U) - 12);
      ctx.globalAlpha = 1;
      if (Math.random() < dt * 8) this.spark(ix, iy, tone, 3, 10, 0.6);
    });
    if (icons.length > 1) this.glow(x, 17, 6 + 2 * Math.sin(this.time * 5), '#ffffff', 0.5 * heat);
    if (Math.random() < dt * 9) this.spark(x + (Math.random() - 0.5) * 30, FLOOR - 12, Math.random() < 0.4 ? '#ffffff' : '#7fd4ff', 18, 8);
  }

  private chest(dt: number) {
    const { ctx, o } = this;
    const x = W / 2 + 6;
    const open = this.opening < 0 ? 0 : 1 - (1 - this.opening) ** 3;
    this.torches(['#ff8a2a', '#ffd27a', '#fff6e0'], '#ff9a4a');
    // it knocks now and then, as if something wants out
    const beat = this.time % 2.6;
    const knock = !open && !calmMotion() && beat < 0.35 ? Math.round(Math.sin(beat * 60)) : 0;
    const hop = knock && beat < 0.18 ? 1 : 0;
    const y = FLOOR + 4 - hop;
    ctx.globalAlpha = 0.55;
    this.px(x - 18, FLOOR + 4, 36, 2, '#000');
    ctx.globalAlpha = 1;
    const [iron, ironHi, ironLo, wood, woodHi, woodLo] = ['#5d667a', '#a9b2c4', '#363c4c', '#6b3f22', '#8f5a30', '#472714'];
    const X = x + knock;
    // the light inside
    if (open) {
      const beam = ctx.createLinearGradient(0, (y - 12) * U, 0, 0);
      beam.addColorStop(0, `rgba(255,220,130,${0.75 * open})`);
      beam.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo((X - 13) * U, (y - 11) * U);
      ctx.lineTo((X + 13) * U, (y - 11) * U);
      ctx.lineTo((X + 24) * U, 0);
      ctx.lineTo((X - 24) * U, 0);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      if (this.opening < 0.7) for (let i = 0; i < 2; i++) this.spark(X + (Math.random() - 0.5) * 20, y - 12, ['#f2c14e', '#fff2c0', '#9fe8ff'][Math.floor(Math.random() * 3)], 34, 34, 0.9, 50);
    }
    // the box
    this.px(X - 16, y - 11, 32, 11, wood);
    this.px(X - 16, y - 7, 32, 1, woodLo);
    this.px(X - 16, y - 3, 32, 1, woodLo);
    this.px(X - 16, y - 10, 32, 1, woodHi);
    for (const bx of [-16, -7, 5, 14]) {
      this.px(X + bx, y - 11, 2, 11, iron);
      this.px(X + bx, y - 11, 1, 11, ironHi);
      this.px(X + bx, y - 2, 2, 1, ironLo);
    }
    this.px(X - 16, y - 11, 32, 1, iron);
    // the lid, thrown back when it opens
    if (open < 0.35) {
      const lift = Math.round(open * 14);
      const ly = y - 19 - lift;
      this.px(X - 15, ly, 30, 2, woodHi);
      this.px(X - 16, ly + 2, 32, 5, wood);
      this.px(X - 16, ly + 4, 32, 1, woodLo);
      this.px(X - 16, ly + 7, 32, 1, iron);
      for (const bx of [-16, -7, 5, 14]) {
        this.px(X + bx, ly + 1, 2, 7, iron);
        this.px(X + bx, ly + 1, 1, 7, ironHi);
      }
    } else {
      this.px(X - 16, y - 24, 32, 11, woodLo);
      this.px(X - 16, y - 24, 32, 1, iron);
      this.px(X - 14, y - 22, 28, 8, '#2e180c');
      for (const bx of [-16, 14]) this.px(X + bx, y - 24, 2, 11, iron);
      this.px(X - 14, y - 13, 28, 2, '#ffe9a8');
    }
    if (!open) {
      // gold light in the crack, and the lock
      ctx.globalAlpha = 0.45 + 0.3 * Math.sin(this.time * 3);
      this.px(X - 14, y - 12, 28, 1, '#ffcf6a');
      ctx.globalAlpha = 1;
      this.px(X - 3, y - 13, 6, 6, '#c48a2c');
      this.px(X - 3, y - 13, 6, 1, '#f2c14e');
      this.px(X - 1, y - 11, 2, 3, '#0d0812');
      if (o.key) {
        this.px(X + 5, y - 11, 5, 1, '#e8dcc4');
        this.px(X + 9, y - 12, 3, 3, '#e8dcc4');
        this.px(X + 10, y - 11, 1, 1, '#0d0812');
      } else {
        // the blade that waits for a hand
        this.px(X - 1, y - 18, 2, 5, '#c9d1e0');
        this.px(X - 1, y - 20, 1, 2, '#ffffff');
        this.px(X, y - 14, 1, 2, '#d23a46');
        if ((this.time * 0.7) % 1 < 0.12) this.px(X - 2, y - 19, 3, 1, '#ffffff');
      }
    }
    this.glow(x, y - 12, 26 + open * 26, '#ffc85a', 0.24 + open * 0.5);
    this.hero(28, '#ffcf8a');
    if (!open && Math.random() < dt * 3) this.spark(X + (Math.random() - 0.5) * 26, y - 13, '#f2c14e', 7, 3);
  }

  private shrine(dt: number) {
    const { ctx, o } = this;
    const { wall } = o.zone;
    const x = W / 2 + 6;
    const fed = this.opening < 0 ? 0 : this.opening;
    this.torches(['#8a1020', '#e23a46', '#ffb0a8'], '#ff3a4a');
    // a horned idol in the dark, its eyes awake
    const idol = '#2a1420';
    this.px(x - 8, 11, 16, 15, idol);
    this.px(x - 6, 9, 12, 2, idol);
    for (const s of [-1, 1]) {
      this.px(x + (s < 0 ? -12 : 8), 10, 4, 3, idol);
      this.px(x + (s < 0 ? -13 : 11), 6, 2, 5, '#4a3038');
    }
    this.px(x - 12, 26, 24, 5, idol);
    const eye = 0.55 + 0.35 * Math.sin(this.time * 2) + fed;
    ctx.globalAlpha = Math.min(1, eye);
    this.px(x - 5, 15, 3, 2, '#ff4d5a');
    this.px(x + 2, 15, 3, 2, '#ff4d5a');
    ctx.globalAlpha = 1;
    this.glow(x, 16, 17 + fed * 16, '#ff3040', 0.22 + 0.4 * fed);
    this.px(x - 4, 21, 8, 1, '#701826');
    // the altar and its bowl
    ctx.globalAlpha = 0.55;
    this.px(x - 17, FLOOR + 5, 34, 2, '#000');
    ctx.globalAlpha = 1;
    this.px(x - 13, FLOOR - 7, 26, 12, wall.face);
    this.px(x - 13, FLOOR - 7, 3, 12, wall.top);
    this.px(x + 10, FLOOR - 7, 3, 12, wall.front);
    this.px(x - 16, FLOOR - 9, 32, 3, wall.top);
    this.px(x - 16, FLOOR - 7, 32, 1, wall.front);
    this.px(x - 16, FLOOR + 3, 32, 2, wall.face);
    for (const [dx, h] of [[-9, 8], [-4, 5], [5, 10], [8, 4]]) this.px(x + dx, FLOOR - 7, 1, h, '#8a1828');
    this.px(x - 6, FLOOR - 13, 12, 4, '#c48a2c');
    this.px(x - 7, FLOOR - 14, 14, 1, '#f2c14e');
    this.px(x - 6, FLOOR - 14, 12, 1, fed ? '#ff6b78' : '#b0202e');
    // blood falls into it, drop by drop
    const k = (this.time * 0.8) % 1;
    if (!calmMotion() && k < 0.8) this.px(x, 26 + (k / 0.8) ** 2 * (FLOOR - 41), 1, 2, '#d23a46');
    else if (!calmMotion()) this.px(x - 2 - (k - 0.8) * 10, FLOOR - 15, 1, 1, '#ff6b78');
    for (const [i, dx] of [-14, -11, 12, 15].entries()) {
      const h = [5, 3, 4, 6][i];
      this.px(x + dx - 1, FLOOR - 9 - h, 2, h, '#e8dcc4');
      this.flame(x + dx, FLOOR - 10 - h, 3, 2, ['#e23a46', '#ff9a8a', '#fff'], i * 2);
    }
    this.glow(x, FLOOR - 13, 24 + fed * 20, '#ff3a48', 0.3 + fed * 0.5);
    this.hero(28, '#ff8a80');
    if (Math.random() < dt * (fed ? 60 : 5)) this.spark(x + (Math.random() - 0.5) * 26, FLOOR - 13, '#ff4d5a', fed ? 24 : 7, 5);
  }

  private fountain(dt: number) {
    const { ctx, o } = this;
    const { wall } = o.zone;
    const x = W / 2 + 6;
    const fed = this.opening < 0 ? 0 : this.opening;
    const t = this.time;
    this.torches(['#4fa8a0', '#b8fff0', '#ffffff'], '#8ff0e0');
    ctx.globalAlpha = 0.5;
    this.px(x - 22, FLOOR + 5, 44, 2, '#000');
    ctx.globalAlpha = 1;
    // basin, stem and bowl
    this.px(x - 20, FLOOR - 3, 40, 8, wall.face);
    this.px(x - 20, FLOOR - 3, 3, 8, wall.top);
    this.px(x + 17, FLOOR - 3, 3, 8, wall.front);
    this.px(x - 22, FLOOR - 5, 44, 2, wall.top);
    this.px(x - 20, FLOOR - 5, 40, 1, '#5fd8e0');
    this.px(x - 3, FLOOR - 17, 6, 12, wall.face);
    this.px(x - 3, FLOOR - 17, 2, 12, wall.top);
    this.px(x - 10, FLOOR - 19, 20, 3, wall.face);
    this.px(x - 12, FLOOR - 20, 24, 1, wall.top);
    this.px(x - 10, FLOOR - 20, 20, 1, '#8ff4ff');
    // water rises in the middle and spills over both sides
    const jet = 6 + Math.round(Math.sin(t * 5)) + Math.round(fed * 6);
    this.px(x - 1, FLOOR - 20 - jet, 2, jet, '#c9fbff');
    this.px(x - 2, FLOOR - 21 - jet, 4, 2, '#ffffff');
    for (const s of [-1, 1]) {
      for (let i = 0; i < 14; i++) if ((i + Math.floor(t * 14)) % 4 !== 0) this.px(x + s * 11 - (s < 0 ? 1 : 0), FLOOR - 19 + i, 2, 1, i % 3 ? '#8ff4ff' : '#e8ffff');
      this.px(x + s * (11 + Math.round(Math.abs(Math.sin(t * 6)) * 3)), FLOOR - 6, 2, 1, '#ffffff');
    }
    for (let i = 0; i < 5; i++) this.px(x - 16 + ((i * 8 + t * 5) % 32), FLOOR - 5, 3, 1, '#c9fbff');
    this.glow(x, FLOOR - 14, 32 + fed * 22 + Math.sin(t * 2) * 2, '#8ff4ff', 0.36 + fed * 0.45);
    this.hero(26, fed ? '#e0fff8' : '#a8f4ff');
    if (Math.random() < dt * (fed ? 50 : 6)) this.spark(fed ? 32 + (Math.random() - 0.5) * 12 : x + (Math.random() - 0.5) * 36, fed ? FLOOR + 1 : FLOOR - 6, Math.random() < 0.5 ? '#c9fbff' : '#7ee0a0', fed ? 16 : 7, 3, 1.1);
  }
}
