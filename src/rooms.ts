// The rooms between runs: the Ossuary's bone shop, the Wardrobe's mirror and the Grimoire as a
// real book. They open together on their own date, a week after the new look (new-look.ts).
// Looks only. This file holds the date and the little stage two of the rooms are painted on.

import { calmMotion } from './ui';

/** Daily #74: Saturday, December 26, 2026, midnight Central, with the new look. */
export const ROOMS_OPEN = Date.UTC(2026, 11, 26, 6);

let open = false;

/** Whether the rooms are open. Asked as a screen is drawn, so a page left open changes over too. */
export const roomsOpen = () => (open ||= Date.now() >= ROOMS_OPEN);

interface Bit { x: number; y: number; vx: number; vy: number; g: number; t: number; life: number; c: string; s: number }

/** Every block is two canvas pixels, so 24-pixel relic icons sit in a scene at their own size. */
export const U = 2;

/** A fixed scatter, so the same wall never crawls between two visits. */
export const scatter = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/** A small lit stage. It keeps its canvas when the screen under it is redrawn (a tab, a purchase). */
export abstract class Stage {
  readonly canvas = document.createElement('canvas');
  protected ctx: CanvasRenderingContext2D;
  protected time = 0;
  protected bits: Bit[] = [];
  private last = 0;
  private running = false;

  constructor(readonly W: number, readonly H: number, label: string) {
    this.canvas.width = W * U;
    this.canvas.height = H * U;
    this.canvas.className = 'room-stage';
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', label);
    this.ctx = this.canvas.getContext('2d')!;
  }

  /** Put the stage where `slot` is, and keep it moving for as long as it's on the page. */
  mount(slot: Element | null) {
    slot?.replaceWith(this.canvas);
    this.step(0);
    if (this.running) return;
    this.running = true;
    this.last = 0;
    const loop = (now: number) => {
      if (!this.canvas.isConnected) return void (this.running = false);
      const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
      this.last = now;
      this.step(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  protected abstract draw(dt: number, calm: boolean): void;

  private step(dt: number) {
    const calm = calmMotion();
    if (!calm) this.time += dt;
    const { ctx } = this;
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.draw(dt, calm);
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

  /** The part of the scene that never moves, painted once. */
  protected still(paint: (p: (x: number, y: number, w: number, h: number, c: string) => void, ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.W * U;
    c.height = this.H * U;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    paint((x, y, w, h, col) => this.px(x, y, w, h, col, ctx), ctx);
    return c;
  }

  protected px(x: number, y: number, w: number, h: number, c: string, ctx = this.ctx) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x) * U, Math.round(y) * U, w * U, h * U);
  }

  /** A soft pool of light, added over what's there. */
  protected glow(x: number, y: number, r: number, rgb: string, a: number, ctx = this.ctx) {
    if (a <= 0) return;
    const g = ctx.createRadialGradient(x * U, y * U, 1, x * U, y * U, r * U);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect((x - r) * U, (y - r) * U, r * 2 * U, r * 2 * U);
    ctx.globalCompositeOperation = 'source-over';
  }

  /** A flame `h` blocks high in three tones, licking about. */
  protected flame(x: number, y: number, h: number, w: number, tones = ['#e2521a', '#ffa23a', '#fff0b0'], seed = 0) {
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

  protected bit(b: Partial<Bit> & { x: number; y: number; c: string }) {
    if (this.bits.length < 160) this.bits.push({ vx: 0, vy: 0, g: 0, t: 0, life: 0.8, s: 1, ...b });
  }

  /** Rows of letters as blocks, each looked up in `colors` ('.' is empty). */
  protected art(rows: string[], x: number, y: number, colors: Record<string, string>, ctx = this.ctx) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] !== '.') this.px(x + i, y + j, 1, 1, colors[row[i]], ctx);
    });
  }
}
