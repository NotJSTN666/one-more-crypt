// The World Boss page's picture: the top of a bell tower at night, the boss filling it, and today's
// fighters taking their turns at it. The wounds are the shared bar's: the less it has left, the more
// it's split open. Once it has fallen the sun comes up and they all stand over it.

import { BELL_LIGHT } from './belfry';
import type { EnemyKind } from './game';
import { Stage, U, scatter } from './rooms';
import { sprites } from './sprites';

const W = 180;
const H = 112;
const FLOOR = 88;
/** Where the boss stands, and how long each fighter's turn is. */
const MID = W / 2;
const TURN = 1.7;

/** One of today's fighters, with the blow they landed. */
export interface Fighter { img: HTMLCanvasElement; name: string; dmg: number; mine?: boolean }

export interface BelfryView {
  kind: EnemyKind;
  /** The shared bar, 1 (untouched) to 0. */
  left: number;
  felled: boolean;
  fighters: Fighter[];
  /** Everyone who has fought it today (the rest stand at the back). */
  players: number;
  /** Your own hero has fallen: only their blade is left. */
  lost?: boolean;
}

/** A sprite grown four times over with its corners kept clean (scale2x, twice), then lit from above. */
export function grow(img: HTMLCanvasElement): HTMLCanvasElement {
  let w = img.width;
  let h = img.height;
  let src = new Uint32Array(img.getContext('2d')!.getImageData(0, 0, w, h).data.buffer.slice(0));
  for (let pass = 0; pass < 2; pass++) {
    const out = new Uint32Array(w * h * 4);
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[y * w + x]);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const e = at(x, y), b = at(x, y - 1), d = at(x - 1, y), f = at(x + 1, y), g = at(x, y + 1);
        const q = [e, e, e, e];
        if (b !== g && d !== f) {
          if (d === b) q[0] = d;
          if (b === f) q[1] = f;
          if (d === g) q[2] = d;
          if (g === f) q[3] = f;
        }
        const i = y * 2 * w * 2 + x * 2;
        out[i] = q[0];
        out[i + 1] = q[1];
        out[i + w * 2] = q[2];
        out[i + w * 2 + 1] = q[3];
      }
    }
    src = out;
    w *= 2;
    h *= 2;
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const data = ctx.createImageData(w, h);
  data.data.set(new Uint8ClampedArray(src.buffer));
  const d = data.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  const lum = (i: number) => d[i] + d[i + 1] + d[i + 2];
  const lit = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!solid(x, y)) continue;
      const i = (y * w + x) * 4;
      // a lip of light where a brighter patch starts, a little grain, and dark gathering at its feet
      const up = y ? lum(i - w * 4) : 0;
      const edge = lum(i) - up > 40 ? 0.2 : up - lum(i) > 40 ? -0.12 : 0;
      lit[y * w + x] = 1.06 + edge - (y / h) * 0.3 + (scatter(x, y) - 0.5) * 0.12;
    }
  }
  for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) d[i * 4 + k] *= lit[i];
  ctx.putImageData(data, 0, 0);
  return c;
}

export class BelfryScene extends Stage {
  private view!: BelfryView;
  private back: HTMLCanvasElement | null = null;
  private boss: HTMLCanvasElement | null = null;
  private struck: HTMLCanvasElement | null = null;
  private cut = -1;
  private key = '';
  private hurt = 0;
  private turnWas = -1;

  constructor(label: string) {
    super(W, H, label);
    this.canvas.classList.add('bell-stage');
  }

  /** Show things as they stand now. */
  show(v: BelfryView) {
    const key = `${v.kind}:${v.felled}`;
    if (key !== this.key) {
      this.key = key;
      this.back = this.still((p, ctx) => this.tower(p, ctx, v.felled));
      this.boss = grow(sprites()[v.kind].normal);
      this.cut = -1;
    }
    this.view = v;
    const cut = v.felled ? 14 : Math.round((1 - v.left) * 14);
    if (cut === this.cut) return;
    this.cut = cut;
    this.struck = this.wound(this.boss!, cut);
  }

  private get light() {
    return BELL_LIGHT[this.view.kind] ?? BELL_LIGHT.boss!;
  }

  /** The boss with `n` cracks in it, its own light coming through. */
  private wound(img: HTMLCanvasElement, n: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    const [rgb, tone] = (this.view && this.light) ?? BELL_LIGHT.boss!;
    const w = img.width;
    // Splits that run in from its outline, one more for every part of the bar that's gone, and keep off its face.
    const dark = this.view.felled;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const long = 4 + Math.floor(scatter(i, 13) * 5) + Math.floor(n / 5);
      let x = w / 2 + side * w * (0.42 - 0.08 * scatter(i, 3));
      const low = side > 0 ? 0.52 : 0.24;
      let y = img.height * (low + (0.96 - low) * (((i * 5) % 14) / 14));
      for (let j = 0; j < long; j++) {
        const drop = scatter(i, j * 5) < 0.5 ? 1 : 2;
        ctx.fillStyle = `rgba(${rgb},0.35)`;
        ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, drop + 2);
        ctx.fillStyle = dark ? '#140f1a' : j < long * 0.6 ? '#ffffff' : tone;
        ctx.fillRect(Math.round(x), Math.round(y), 1, drop);
        y += drop - (scatter(i, j) < 0.3 ? 2 : 0);
        x -= side;
      }
    }
    if (this.view.felled) {
      ctx.fillStyle = 'rgba(44, 34, 58, 0.55)';
      ctx.fillRect(0, 0, c.width, c.height);
    }
    return c;
  }

  private tower(p: (x: number, y: number, w: number, h: number, c: string) => void, ctx: CanvasRenderingContext2D, dawn: boolean) {
    const sky = dawn ? ['#3b2a5c', '#7c3f6b', '#cf6b5e', '#f6a860', '#ffd98c'] : ['#080b20', '#0d1433', '#152049', '#1f2c5e', '#2c3a70'];
    for (let y = 0; y < FLOOR; y++) {
      const k = (y / FLOOR) * (sky.length - 1);
      // (two tones woven where they meet)
      for (let x = 0; x < W; x += 2) p(x, y, 2, 1, sky[Math.min(sky.length - 1, Math.floor(k + ((x / 2 + y) % 2 ? 0.25 : -0.25) + 0.25))]);
    }
    if (dawn) this.glow(MID, FLOOR - 8, 70, '255,214,130', 0.55, ctx);
    else {
      for (let i = 0; i < 60; i++) p(scatter(i, 1) * W, scatter(i, 2) * 60, 1, 1, i % 5 ? 'rgba(200,214,255,0.55)' : '#ffffff');
      // the moon, low on the left
      for (let y = -9; y <= 9; y++) {
        const w = Math.round(Math.sqrt(81 - y * y));
        p(33 - w, 30 + y, w * 2, 1, '#e6ecff');
        if (y > 1) p(33 - w, 30 + y, w * 2, 1, 'rgba(120,140,200,0.18)');
      }
      for (const [x, y, s] of [[28, 26, 4], [36, 32, 3], [30, 34, 2]]) p(x, y, s, s - 1, '#c3cdec');
      this.glow(33, 30, 34, '150,176,255', 0.35, ctx);
    }
    // the town and its hills, far below
    for (let x = 0; x < W; x++) {
      const hill = Math.round(7 + 4 * Math.sin(x * 0.06) + 2 * Math.sin(x * 0.17));
      p(x, FLOOR - hill, 1, hill, dawn ? '#5a3557' : '#0a0f26');
    }
    for (let i = 0; i < 16; i++) p(6 + scatter(i, 21) * (W - 12), FLOOR - 2 - scatter(i, 22) * 4, 1, 1, dawn ? '#ffe2a0' : '#ffb85a');
    // three open arches, with the tower's stone between them
    const stone = dawn ? ['#6d5468', '#8b6c78', '#4b3a50'] : ['#2c3350', '#3b4468', '#1b2036'];
    const pillars = [[0, 9], [52, 12], [W - 64, 12], [W - 9, 9]];
    const arch = (x: number) => {
      for (const [a, b] of [[9, 52], [64, W - 64], [W - 52, W - 9]]) if (x >= a && x < b) return Math.max(0, 18 - Math.round(16 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - (a + b) / 2) / ((b - a) / 2)) ** 2))));
      return 99;
    };
    for (let x = 0; x < W; x++) {
      const top = arch(x);
      if (top === 99) continue;
      p(x, 0, 1, top, stone[0]);
      p(x, top, 1, 2, stone[1]);
      p(x, top + 2, 1, 1, stone[2]);
    }
    for (const [x, w] of pillars) {
      p(x, 0, w, FLOOR, stone[0]);
      p(x, 0, 2, FLOOR, stone[1]);
      p(x + w - 2, 0, 2, FLOOR, stone[2]);
      for (let y = 5, r = 0; y < FLOOR; y += 7, r++) {
        p(x, y, w, 1, stone[2]);
        p(x + (r % 2 ? 3 : 7), y - 6, 1, 6, stone[2]);
      }
      p(x - 2, FLOOR - 5, w + 4, 5, stone[1]);
      p(x - 2, FLOOR - 1, w + 4, 1, stone[2]);
    }
    // the beam the bell hangs from
    p(0, 0, W, 5, dawn ? '#5a3a34' : '#33252a');
    p(0, 5, W, 1, '#150d14');
    p(0, 0, W, 1, dawn ? '#8a5c48' : '#5a4038');
    for (let x = 6; x < W; x += 21) p(x, 2, 2, 2, '#8f7a58');
    // boards underfoot, and the bell's ring set in them
    const plank = dawn ? ['#6b4a44', '#75524a', '#5e413d'] : ['#27283d', '#2c2e46', '#222336'];
    p(0, FLOOR, W, H - FLOOR, plank[0]);
    for (let y = FLOOR, r = 0; y < H; y += 5, r++) {
      p(0, y, W, 5, plank[r % 3]);
      p(0, y, W, 1, 'rgba(0,0,0,0.32)');
      for (let x = 14 + (r * 37) % 40; x < W; x += 46) p(x, y, 1, 5, 'rgba(0,0,0,0.32)');
    }
    for (let i = 0; i < 260; i++) {
      const a = (i / 260) * Math.PI * 2;
      p(MID + Math.cos(a) * 58, FLOOR + 10 + Math.sin(a) * 9, 1, 1, 'rgba(232,184,100,0.45)');
      if (i % 2) p(MID + Math.cos(a) * 53, FLOOR + 10 + Math.sin(a) * 7, 1, 1, 'rgba(232,184,100,0.25)');
    }
  }

  /** The great bell, a row at a time, leaning further the lower it hangs. */
  private bell(swing: number) {
    const rows = 25;
    for (let i = 0; i < rows; i++) {
      const k = i / (rows - 1);
      const half = i < 3 ? 3 + i * 2 : Math.round(9 + 4 * k + 9 * k ** 5);
      const x = MID + swing * (i + 6) * 0.55;
      const y = 7 + i;
      const band = i === 6 || i === 18;
      this.px(x - half, y, half * 2, 1, band ? '#8a5a1e' : '#b9832f');
      this.px(x - half + 1, y, Math.max(2, Math.round(half * 0.55)), 1, band ? '#c28a34' : '#e2b04e');
      this.px(x - half + 3, y, 2, 1, band ? '#e0b45c' : '#ffe9ad');
      this.px(x + half - 3, y, 3, 1, '#74481a');
      if (i === rows - 1) this.px(x - half, y, half * 2, 1, '#5c3812');
    }
    this.px(MID - 3, 4, 6, 4, '#5c3812');
    const cx = MID + swing * 38 * 0.7;
    this.px(cx - 2, 31, 4, 4, '#5c3812');
    this.px(cx - 2, 31, 2, 2, '#a8752c');
  }

  protected draw(dt: number, calm: boolean) {
    const v = this.view;
    const { ctx, time: t } = this;
    const [rgb, tone] = this.light;
    ctx.drawImage(this.back!, 0, 0);
    // The bell swings through a slow beat, and tolls at the end of every other swing.
    const beat = (t % 5) / 5;
    const swing = calm ? 0 : v.felled ? Math.sin(t * 3.4) * 0.5 : Math.sin(beat * Math.PI * 4) * 0.42 * (1 - beat);
    const low = !v.felled && v.left < 0.3;
    if (!v.felled) this.glow(MID, FLOOR - 26, 56 + (calm ? 0 : Math.sin(t * (low ? 9 : 2)) * 3), rgb, 0.4 + (calm ? 0 : 0.16 * (1 - beat) ** 3));
    this.others(v, t, calm);
    this.bell(swing);
    if (!calm) {
      const ring = v.felled ? 1 : beat;
      if (ring < 0.32) {
        ctx.strokeStyle = `rgba(255,222,150,${0.6 * (1 - ring / 0.32)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(MID * U, 26 * U, (24 + ring * 230) * U, (8 + ring * 70) * U, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (beat < 0.1 && Math.random() < 0.5) this.bit({ x: Math.random() * W, y: 6, vy: 14, g: 30, c: '#8f8aa0', life: 1.4 });
    }
    // Whose turn is it?
    const n = v.fighters.length;
    const turn = Math.floor(t / TURN);
    const p = calm ? 0 : (t % TURN) / TURN;
    const now = n && !v.felled ? turn % n : -1;
    if (now >= 0 && p > 0.3 && this.turnWas !== turn) {
      this.turnWas = turn;
      if (!calm) {
        this.hurt = 1;
        const side = now % 2 ? 1 : -1;
        for (let i = 0; i < 12; i++) this.bit({ x: MID + side * 18, y: FLOOR - 26, vx: side * (10 + Math.random() * 40), vy: -30 + Math.random() * 30, g: 90, c: i % 2 ? '#ffffff' : tone, life: 0.6, s: i % 4 ? 1 : 2 });
      }
    }
    this.hurt = Math.max(0, this.hurt - dt * 4);
    this.foe(v, t, calm);
    if (low && !calm && Math.random() < dt * 16) this.bit({ x: MID - 18 + Math.random() * 36, y: FLOOR - 10 - Math.random() * 40, vy: -16 - Math.random() * 14, vx: (Math.random() - 0.5) * 8, c: tone, life: 1.1 });
    v.fighters.forEach((f, i) => this.fighter(f, i, i === now ? p : -1, t, calm));
    if (v.felled && !calm && Math.random() < dt * 22) this.bit({ x: Math.random() * W, y: 8, vy: 12 + Math.random() * 12, vx: (Math.random() - 0.5) * 14, c: ['#ffd98c', '#ff8a5a', '#fff6dc', '#c9a2ff'][Math.floor(Math.random() * 4)], life: 4 });
    // the corners fall away into the dark
    const g = ctx.createRadialGradient(MID * U, 62 * U, 60 * U, MID * U, 62 * U, 118 * U);
    g.addColorStop(0, 'rgba(6,4,14,0)');
    g.addColorStop(1, `rgba(6,4,14,${v.felled ? 0.45 : 0.75})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W * U, H * U);
    if (now >= 0) this.tally(v.fighters[now], calm ? 0.5 : p);
  }

  private foe(v: BelfryView, t: number, calm: boolean) {
    const img = this.struck!;
    const { ctx } = this;
    const S = img.width;
    if (v.felled) {
      // down through the boards to its chest, tilted, with their blades left in it
      const sink = Math.round(S * 0.36);
      const y = FLOOR + 9;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W * U, y * U);
      ctx.clip();
      ctx.translate(MID * U, (y + sink) * U);
      ctx.rotate(0.16);
      ctx.drawImage(img, (-S / 2) * U, -S * U, S * U, S * U);
      ctx.restore();
      for (let i = 0; i < 26; i++) {
        const x = MID - 26 + i * 2 + scatter(i, 41);
        const h = 1 + Math.floor(scatter(i, 43) * 4);
        this.px(x, y - h, 2, h + 2, ['#8a625a', '#5e413d', '#a87a68'][i % 3]);
      }
      for (const [x, top, lean] of [[MID - 15, y - 31, -0.3], [MID + 4, y - 44, 0.1], [MID + 18, y - 29, 0.35]]) {
        for (let j = 0; j < 15; j++) this.px(x - lean * j, top + j, 2, 1, j < 3 ? '#5e3c1f' : j === 3 ? '#e0a955' : '#e9eefb');
        this.px(x - lean * 3 - 2, top + 3, 6, 1, '#e0a955');
      }
      return;
    }
    const breath = calm ? 0 : Math.round(Math.sin(t * 1.8));
    const jolt = calm ? 0 : Math.round(this.hurt * 3 * (Math.floor(t / TURN) % 2 ? -1 : 1));
    const x = MID - S / 2 + jolt;
    const y = FLOOR + 7 - S - breath;
    this.px(MID - 24, FLOOR + 4, 48, 4, 'rgba(0,0,0,0.42)');
    this.px(MID - 18, FLOOR + 3, 36, 6, 'rgba(0,0,0,0.3)');
    ctx.drawImage(img, x * U, y * U, S * U, S * U);
    if (this.hurt > 0.45) {
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.drawImage(sprites()[v.kind].white, x * U, y * U, S * U, S * U);
      ctx.restore();
    }
  }

  /** Everyone else who has fought it today: shapes along the back wall, one for each. */
  private others(v: BelfryView, t: number, calm: boolean) {
    const n = Math.min(18, Math.max(0, v.players - v.fighters.length));
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const x = MID + side * (38 + Math.floor(i / 2) * 6.4 + scatter(i, 5) * 2);
      const up = calm ? 0 : Math.sin(t * (v.felled ? 7 : 2) + i * 2.1) > 0.5 ? 1 : 0;
      const y = FLOOR - 4 - up - Math.round(scatter(i, 9) * 2);
      const c = v.felled ? '#3b2740' : '#0b0f22';
      this.px(x - 3, y, 6, 9, c);
      this.px(x - 2, y - 4, 4, 4, c);
      this.px(x - 2, y - 4, 4, 1, v.felled ? '#d98a6a' : '#5a6aa0');
      // a blade or a staff held up
      this.px(x + (i % 4 < 2 ? 4 : -5), y - 6 - (i % 3), 1, 10, v.felled ? '#e8a878' : '#46548a');
    }
  }

  private spot(i: number) {
    const side = i % 2 ? 1 : -1;
    const row = Math.floor(i / 2);
    return { side, x: MID + side * (43 + row * 13), y: FLOOR + 5 + (row % 2) * 7 };
  }

  private fighter(f: Fighter, i: number, p: number, t: number, calm: boolean) {
    const { side, x: home, y: foot } = this.spot(i);
    const S = f.img.width;
    let x = home;
    let up = calm ? 0 : this.view.felled ? Math.abs(Math.sin(t * 6 + i)) * 5 : Math.sin(t * 2.4 + i * 1.7) > 0.3 ? 1 : 0;
    if (p >= 0) {
      // out in a leap, a blow, and back
      const k = p < 0.3 ? (p / 0.3) ** 2 : p < 0.42 ? 1 : Math.max(0, 1 - (p - 0.42) / 0.3);
      x = home + (MID + side * 25 - home) * k;
      up = Math.sin(k * Math.PI) * 9 + k * 5;
      if (p > 0.28 && p < 0.46) {
        const a = 1 - (p - 0.28) / 0.18;
        for (let j = -8; j <= 8; j++) this.px(MID + side * (17 + Math.round((64 - j * j) / 14)), FLOOR - 24 + j, 2, 1, `rgba(255,255,255,${a})`);
      }
    }
    const { ctx } = this;
    if (f.mine) this.glow(home, foot - 5, 13, '255,206,120', 0.4);
    if (f.mine && this.view.lost) return this.blade(home, foot);
    this.px(x - 5, foot - 1, 10, 2, 'rgba(0,0,0,0.45)');
    ctx.save();
    ctx.translate(Math.round(x) * U, Math.round(foot - S - up + 1) * U);
    ctx.scale(side > 0 ? -1 : 1, 1);
    ctx.drawImage(f.img, (-S / 2) * U, 0, S * U, S * U);
    ctx.restore();
  }

  /** A sword left standing in the boards. */
  private blade(x: number, foot: number) {
    this.px(x - 1, foot - 11, 2, 11, '#c9d1e0');
    this.px(x - 1, foot - 11, 1, 11, '#ffffff');
    this.px(x - 4, foot - 13, 8, 2, '#b8894a');
    this.px(x - 1, foot - 17, 2, 4, '#5e3c1f');
    this.px(x - 1, foot - 18, 2, 1, '#e0a955');
  }

  /** The blow's number off the boss, and whose it was. */
  private tally(f: Fighter, p: number) {
    if (p < 0.3) return;
    const { ctx } = this;
    const k = (p - 0.3) / 0.7;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - k) * 4);
    ctx.textAlign = 'center';
    const write = (text: string, x: number, y: number, size: number, color: string) => {
      ctx.font = `${size}px Silkscreen, monospace`;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#0a0714';
      ctx.strokeText(text, x * U, y * U);
      ctx.fillStyle = color;
      ctx.fillText(text, x * U, y * U);
    };
    write(String(f.dmg), MID, 58 - Math.min(1, k * 3) * 8, f.mine ? 40 : 30, f.mine ? '#ffd766' : '#fff2c8');
    write(f.name.length > 16 ? `${f.name.slice(0, 15)}…` : f.name, MID, H - 4, 16, f.mine ? '#ffd766' : '#ffffff');
    ctx.restore();
  }
}
