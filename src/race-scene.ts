// Crypt Race, drawn. Two pictures: the starting hall (four gates, a lane each, hoods on until the
// hero is dealt, a torch lit for each second of the count) and the shafts (a cut through the crypt
// with every racer on the floor they reached). Looks only: race.ts says who is where.

import type { HeroId } from './content';
import { heroSprite, type Pose } from './hero';
import { Stage, U, scatter } from './rooms';

const W = 180;
const H = 108;
/** The gates' middles, and the line everyone stands on. */
const GATES = [27, 69, 111, 153];
const FLOOR = 74;
const LINE = 96;

/** A colour each, the same in the lobby, beside the board and in the results. You are always gold. */
export const LANES = ['#f2c14e', '#7fd8ff', '#ff7f9f', '#8fe07a'];
const DARK = ['#a06a1c', '#2f7fae', '#a8325a', '#3f8f3c'];

const HOOD = [
  '....kkkk....',
  '...kcccck...',
  '..kcccccdk..',
  '..kcoooodk..',
  '..kcoeoedk..',
  '..kcoooodk..',
  '..kkcccdkk..',
  '.kcccccccdk.',
  '.kccdcccddk.',
  '.kccdccdcdk.',
  '.kcddccddddk',
  '..kkkkkkkkk.',
];

export interface Runner {
  me: boolean;
  /** Which colour is theirs (0 is you). */
  lane: number;
  ready?: boolean;
  away?: boolean;
  ghost?: boolean;
  look?: string;
  head?: string;
  /** For the shafts. */
  floor?: number;
  dead?: boolean;
  won?: boolean;
}

type Paint = (x: number, y: number, w: number, h: number, c: string) => void;

function hood(lane: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 12;
  const ctx = c.getContext('2d')!;
  const col: Record<string, string> = { k: '#120c18', c: LANES[lane], d: DARK[lane], o: '#0a0610', e: '#fff3c8' };
  HOOD.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    ctx.fillStyle = col[ch];
    ctx.fillRect(x, y, 1, 1);
  }));
  return c;
}

/** Dark stone in courses, a little of it lighter, some of it chipped. */
function stones(p: Paint, x0: number, y0: number, w: number, h: number, tones: string[]) {
  p(x0, y0, w, h, tones[0]);
  for (let y = y0, r = 0; y < y0 + h; y += 7, r++) {
    p(x0, y, w, 1, tones[2]);
    for (let x = x0 + (r % 2 ? 6 : 0); x < x0 + w; x += 13) {
      const n = scatter(x, y);
      if (n > 0.62) p(x + 1, y + 1, Math.min(12, x0 + w - x - 1), Math.min(6, y0 + h - y - 1), tones[1]);
      if (x > x0) p(x, y, 1, Math.min(7, y0 + h - y), tones[2]);
      if (n < 0.2) p(x + 4, y + 3, 2, 1, tones[2]);
    }
  }
}

/** The starting hall. */
export class StartHall extends Stage {
  private wall: HTMLCanvasElement;
  private hoods = LANES.map((_, i) => hood(i));
  private runners: (Runner | null)[] = [];
  private hero: HeroId | null = null;
  /** Milliseconds to the start, or -1 when nobody is counting. */
  private left: () => number = () => -1;
  private cheer = 0;
  private dealt = false;
  private lit = 0;

  constructor(label: string) {
    super(W, H, label);
    this.canvas.classList.add('race-stage');
    this.wall = this.still((p, ctx) => this.hall(p, ctx));
  }

  /** Who stands at which gate. With a hero dealt and a clock running, it's the countdown. */
  show(runners: (Runner | null)[], hero: HeroId | null = null, left: (() => number) | null = null) {
    // (someone has walked in, or readied up: the crowd likes it)
    const n = (l: (Runner | null)[]) => l.reduce((a, r) => a + (r ? 1 + (r.ready ? 1 : 0) : 0), 0);
    if (n(runners) > n(this.runners) && this.runners.length) this.cheer = 1;
    if (!left) {
      this.dealt = false;
      this.lit = 0;
    }
    this.runners = runners;
    this.hero = hero;
    this.left = left ?? (() => -1);
  }

  private hall(p: Paint, ctx: CanvasRenderingContext2D) {
    stones(p, 0, 0, W, FLOOR, ['#251e35', '#2d2540', '#191325']);
    // the gallery over the gates
    p(0, 0, W, 18, '#0c0814');
    for (let x = 0; x < W; x += 30) {
      p(x, 0, 4, 18, '#2d2540');
      p(x, 0, 1, 18, '#3b3152');
    }
    p(0, 18, W, 3, '#4a3d63');
    p(0, 18, W, 1, '#6a5a88');
    p(0, 21, W, 1, '#120d1b');
    for (let x = 3; x < W; x += 6) p(x, 13, 1, 5, '#3b3152');
    p(0, 12, W, 1, '#5a4c78');
    GATES.forEach((x, i) => {
      // the arch, with a keystone in the lane's colour
      for (let y = 0; y < FLOOR - 28; y++) {
        const half = y < 11 ? Math.round(Math.sqrt(121 - (11 - y) ** 2)) + 3 : 14;
        p(x - half, 28 + y, half * 2, 1, '#54476e');
        p(x - half, 28 + y, 1, 1, '#75669a');
        p(x + half - 1, 28 + y, 1, 1, '#2b2340');
      }
      for (let y = 34; y < FLOOR; y += 8) {
        p(x - 14, y, 3, 1, '#352b4c');
        p(x + 11, y, 3, 1, '#352b4c');
      }
      p(x - 3, 27, 6, 6, '#120c18');
      p(x - 2, 28, 4, 4, DARK[i]);
      p(x - 2, 28, 2, 2, LANES[i]);
      for (let y = 0; y < FLOOR - 31; y++) {
        const half = y < 9 ? Math.round(Math.sqrt(100 - (9 - y) ** 2)) : 10;
        p(x - half, 31 + y, half * 2, 1, y < 26 ? '#07040c' : '#0b0712');
      }
      // the steps down, just past it
      for (let s = 0; s < 4; s++) p(x - 9 + s, FLOOR - 3 - s * 3, 18 - s * 2, 1, `rgba(120,100,160,${0.4 - s * 0.09})`);
    });
    // the floor, and a runner of cloth from each gate to the line
    const flag = ['#2c2438', '#332a42', '#1c1626'];
    p(0, FLOOR, W, H - FLOOR, flag[0]);
    for (let y = FLOOR, r = 0, h = 4; y < H; y += h, h += 2, r++) {
      p(0, y, W, 1, flag[2]);
      for (let x = (r * 11) % 22; x < W; x += 22 + r * 2) {
        p(x, y, 1, h, flag[2]);
        if (scatter(x, y) > 0.6) p(x + 1, y + 1, 18, h - 1, flag[1]);
      }
    }
    GATES.forEach((x, i) => {
      for (let y = FLOOR; y < H; y++) {
        const w = 9 + (y - FLOOR) * 0.16;
        p(x - w, y, Math.round(w * 2), 1, DARK[i] + '66');
        p(x - w, y, 1, 1, LANES[i] + '88');
        p(x + w - 1, y, 1, 1, LANES[i] + '88');
      }
    });
    // the line itself
    for (let x = 0; x < W; x += 4) {
      p(x, LINE + 3, 2, 2, '#e8e0f0');
      p(x + 2, LINE + 3, 2, 2, '#15101c');
      p(x, LINE + 5, 2, 2, '#15101c');
      p(x + 2, LINE + 5, 2, 2, '#e8e0f0');
    }
    const g = ctx.createLinearGradient(0, 0, 0, H * U);
    g.addColorStop(0, 'rgba(6,4,12,0.35)');
    g.addColorStop(0.5, 'rgba(6,4,12,0)');
    g.addColorStop(1, 'rgba(6,4,12,0.35)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W * U, H * U);
  }

  protected draw(dt: number, calm: boolean) {
    const { ctx, time: t } = this;
    const left = this.left();
    const counting = left >= 0;
    const count = counting ? Math.max(0, Math.min(3, 4 - Math.ceil(left / 1000))) : 0;
    // the gates go up in the last half second, and everyone is off
    const go = counting ? Math.max(0, 1 - left / 600) : 0;
    ctx.drawImage(this.wall, 0, 0);
    this.cheer = Math.max(0, this.cheer - dt * 0.8);
    this.crowd(t, calm, Math.max(this.cheer, counting ? 0.5 + count * 0.2 : 0));
    GATES.forEach((x, i) => this.gate(x, i, go));
    // Three torches: low while nobody counts, then lit one a second.
    for (let i = 0; i < 3; i++) {
      const x = 48 + i * 42;
      const on = !counting || i < count;
      this.px(x - 1, 46, 3, 10, '#6b4a2a');
      this.px(x - 3, 44, 7, 3, '#8a8098');
      this.px(x - 3, 46, 7, 1, '#3a3148');
      if (!on) {
        this.px(x - 1, 43, 3, 1, '#7a2f1a');
        continue;
      }
      this.flame(x + 0.5, 43, counting ? 12 : 8, counting ? 7 : 5, undefined, i * 2.1);
      this.glow(x, 42, (counting ? 40 : 30) + (calm ? 0 : Math.sin(t * 8 + i * 2) * 2), '255,160,80', counting ? 0.5 : 0.36);
      if (counting && this.lit <= i) {
        this.lit = i + 1;
        if (!calm) for (let k = 0; k < 14; k++) this.bit({ x, y: 40, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 30, g: 70, c: k % 2 ? '#ffd27a' : '#ff8a3a', life: 0.7 });
      }
    }
    if (counting && !this.dealt) {
      this.dealt = true;
      if (!calm) this.runners.forEach((r, i) => r && this.puff(GATES[i], r.lane));
    }
    GATES.forEach((x, i) => this.runner(x, i, t, calm, go));
    if (go) this.glow(W / 2, FLOOR, 110, '255,220,150', go * 0.35);
  }

  private puff(x: number, lane: number) {
    for (let k = 0; k < 16; k++) this.bit({ x: x - 9 + Math.random() * 18, y: LINE - 4 - Math.random() * 20, vx: (Math.random() - 0.5) * 34, vy: -8 - Math.random() * 22, g: 30, c: k % 3 ? LANES[lane] : '#fff6dc', life: 0.9, s: k % 4 ? 1 : 2 });
  }

  /** The gallery: skulls who have seen every race, and never been in one. */
  private crowd(t: number, calm: boolean, loud: number) {
    for (let i = 0; i < 18; i++) {
      const x = 7 + i * 10 + Math.round(scatter(i, 5) * 3);
      if (x % 30 < 5 || x % 30 > 28) continue;
      const hop = calm ? 0 : Math.max(0, Math.sin(t * (3 + scatter(i, 7) * 3 + loud * 5) + i)) * (0.6 + loud * 3);
      const y = 6 + Math.round(scatter(i, 9) * 2) - Math.round(hop);
      const c = ['#8d84a6', '#a49bbd', '#776e92'][i % 3];
      this.px(x, y, 5, 4, c);
      this.px(x + 1, y + 4, 3, 1, c);
      this.px(x + 1, y + 1, 1, 2, '#0c0814');
      this.px(x + 3, y + 1, 1, 2, '#0c0814');
      if (loud > 0.4 && i % 3 === 0) {
        this.px(x - 1, y - 2, 1, 4, c);
        this.px(x + 5, y - 2, 1, 4, c);
      }
    }
  }

  private gate(x: number, i: number, go: number) {
    const r = this.runners[i];
    const { ctx } = this;
    const up = r ? Math.round(go * 38) : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect((x - 11) * U, 31 * U, 22 * U, (FLOOR - 31) * U);
    ctx.clip();
    if (up) this.glow(x, FLOOR - 14, 26, '190,150,255', go * 0.6);
    for (let k = -8; k <= 8; k += 4) {
      const top = 31 + (Math.abs(k) > 6 ? 5 : Math.abs(k) > 3 ? 1 : 0);
      this.px(x + k - 1, top - up, 2, FLOOR - top - 1, r ? '#8a7f9c' : '#4a4258');
      this.px(x + k - 1, top - up, 1, FLOOR - top - 1, r ? '#b4a9c6' : '#5c5370');
      this.px(x + k - 1, FLOOR - 2 - up, 1, 2, r ? '#b4a9c6' : '#5c5370');
    }
    for (const y of [41, 52, 63]) this.px(x - 10, y - up, 20, 2, r ? '#6f6583' : '#3d364b');
    ctx.restore();
    // The lamp over a gate: out, waiting, ready.
    const ready = Boolean(r?.ready) || go > 0;
    this.px(x - 2, 23, 5, 4, '#120c18');
    this.px(x - 1, 24, 3, 2, !r ? '#332a42' : r.away ? '#5a6a8a' : ready ? '#7dff8a' : '#ff9a3a');
    if (r && !r.away) this.glow(x, 25, ready ? 15 : 10, ready ? '110,255,140' : '255,150,60', ready ? 0.6 : 0.35);
  }

  private runner(x: number, i: number, t: number, calm: boolean, go: number) {
    const r = this.runners[i];
    if (!r) return;
    const { ctx } = this;
    const dealt = this.hero && this.left() >= 0;
    let img: HTMLCanvasElement = this.hoods[r.lane];
    if (dealt) {
      const s = heroSprite(this.hero!, {}, [], r.look ?? '', r.head ?? '');
      const pose: Pose = go > 0 ? (Math.floor(t * 12 + i) % 2 ? 'a' : 'b') : 'stand';
      img = s.pose(pose).normal;
      if (!calm && this.left() > 3750) img = s.pose('stand').white;
    }
    // running off: up the cloth, through the gate and away
    const size = 24 * (1 - go * 0.42);
    const feet = LINE + 2 - go * (LINE - FLOOR + 6);
    const bob = calm || go ? 0 : r.ready || dealt ? Math.round(Math.abs(Math.sin(t * 5 + i)) * 1.6) : Math.round(Math.sin(t * 1.8 + i * 1.3) * 0.6);
    this.px(x - size * 0.38, feet - 2, Math.round(size * 0.76), 3, 'rgba(0,0,0,0.45)');
    if (r.me) this.glow(x, feet - 9, 24, '242,193,78', 0.28);
    ctx.globalAlpha = r.away ? 0.35 : r.ghost ? 0.62 + (calm ? 0 : Math.sin(t * 2.2) * 0.1) : go > 0.75 ? (1 - go) * 4 : 1;
    if (r.ghost) this.glow(x, feet - 10, 20, '150,210,255', 0.45);
    ctx.drawImage(img, Math.round((x - size / 2) * U), Math.round((feet - size - bob - (r.ghost && !calm ? 2 + Math.sin(t * 2) : 0)) * U), Math.round(size * U), Math.round(size * U));
    ctx.globalAlpha = 1;
    if (go) return;
    // (once everyone is the same hero, the pennant over their head tells them apart)
    if (dealt) {
      const y = feet - 32 - bob;
      this.px(x - 3, y, 7, 2, LANES[r.lane]);
      this.px(x - 2, y + 2, 5, 1, LANES[r.lane]);
      this.px(x - 1, y + 3, 3, 1, DARK[r.lane]);
      this.px(x, y + 4, 1, 1, DARK[r.lane]);
    }
  }
}

const SW = 180;
const SH = 124;
const TOP = 30;
const BOTTOM = SH - 14;

/** The shafts: everyone on the floor they reached, deepest lowest. */
export class Shafts extends Stage {
  private rock: HTMLCanvasElement | null = null;
  private key = '';
  private runners: Runner[] = [];
  private hero: HeroId = 'knight';
  /** Where each has got to on the way down, in floors. */
  private at: number[] = [];
  private deep = 4;
  private live = false;

  constructor(label: string) {
    super(SW, SH, label);
    this.canvas.classList.add('race-stage');
  }

  /** `live`: still being played, so they stay where they are; otherwise it's the finish. */
  show(runners: Runner[], hero: HeroId, live: boolean) {
    const deep = Math.max(4, ...runners.map((r) => r.floor ?? 1)) + (live ? 1 : 0);
    const key = `${runners.length}:${deep}`;
    if (key !== this.key) {
      this.key = key;
      this.deep = deep;
      this.rock = this.still((p) => this.crypt(p, runners.length));
    }
    if (this.at.length !== runners.length || (this.live && !live)) this.at = runners.map(() => 1);
    if (live && !this.live) this.at = runners.map((r) => r.floor ?? 1);
    this.runners = runners;
    this.hero = hero;
    this.live = live;
  }

  private y(floor: number) {
    return TOP + ((BOTTOM - TOP) * (floor - 1)) / (this.deep - 1);
  }
  private x(i: number, n = this.runners.length) {
    return Math.round(12 + ((SW - 12) * (i + 0.5)) / n);
  }

  private crypt(p: Paint, n: number) {
    // rock that goes from brown to blue to something worse
    const zones = ['#2e2530', '#2a2540', '#1f2748', '#2a1a3c', '#35141f'];
    for (let y = 0; y < SH; y++) p(0, y, SW, 1, zones[Math.min(4, Math.floor((y / SH) * 5))]);
    for (let i = 0; i < 260; i++) p(scatter(i, 1) * SW, scatter(i, 2) * SH, 2 + scatter(i, 3) * 5, 1, i % 3 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.05)');
    // the yard over it all, by night
    p(0, 0, SW, 7, '#0b1024');
    for (let i = 0; i < 24; i++) p(scatter(i, 8) * SW, scatter(i, 9) * 5, 1, 1, '#aab6e0');
    p(0, 6, SW, 2, '#3f5a3a');
    p(0, 8, SW, 2, '#2b3d2a');
    // the floors, marked at the side
    const step = this.deep <= 12 ? 1 : this.deep <= 30 ? 5 : this.deep <= 80 ? 10 : 25;
    for (let f = 1; f <= this.deep; f++) {
      if (f !== 1 && f % step) continue;
      const y = Math.round(this.y(f));
      p(12, y, SW - 12, 1, 'rgba(190,170,230,0.16)');
      p(9, y, 3, 1, '#8f84a8');
    }
    for (let i = 0; i < n; i++) {
      const x = this.x(i, n);
      p(x - 13, 8, 26, SH - 8, '#0a0711');
      p(x - 14, 8, 1, SH - 8, '#4d4166');
      p(x + 13, 8, 1, SH - 8, '#15101f');
      for (let y = 12; y < SH; y += 9) p(x - 14, y + (i % 2) * 4, 2, 1, '#6a5b88');
      // a ladder down the back
      p(x - 4, 8, 1, SH - 8, '#4a3626');
      p(x + 3, 8, 1, SH - 8, '#4a3626');
      for (let y = 11; y < SH; y += 5) p(x - 3, y, 6, 1, '#5d4530');
    }
  }

  protected draw(dt: number, calm: boolean) {
    const { ctx, time: t } = this;
    ctx.drawImage(this.rock!, 0, 0);
    ctx.font = '16px Silkscreen, monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    this.runners.forEach((r, i) => {
      const goal = r.floor ?? 1;
      const gap = goal - this.at[i];
      if (calm) this.at[i] = goal;
      else if (gap) this.at[i] += Math.sign(gap) * Math.min(Math.abs(gap), dt * Math.max(1.5, this.deep / 1.7));
    });
    this.runners.forEach((r, i) => {
      const x = this.x(i);
      const y = this.y(this.at[i]);
      const there = Math.abs((r.floor ?? 1) - this.at[i]) < 0.05;
      const win = !this.live && r.won && there;
      // the way they've come is lit in their colour
      const g = ctx.createLinearGradient(0, 8 * U, 0, y * U);
      g.addColorStop(0, LANES[r.lane] + '10');
      g.addColorStop(1, LANES[r.lane] + (r.dead && !win ? '22' : '55'));
      ctx.fillStyle = g;
      ctx.fillRect((x - 13) * U, 8 * U, 26 * U, Math.max(0, y - 8) * U);
      if (win) {
        this.glow(x, y - 8, 46, '255,205,100', 0.6 + (calm ? 0 : Math.sin(t * 3) * 0.08));
        if (!calm && Math.random() < dt * 26) this.bit({ x: x - 12 + Math.random() * 24, y: y - 24 - Math.random() * 12, vx: (Math.random() - 0.5) * 16, vy: -6, g: 22, c: ['#f2c14e', '#fff3c0', LANES[r.lane], '#ff8a5a'][Math.floor(Math.random() * 4)], life: 1.6 });
      }
      this.px(x - 13, y, 26, 2, '#6d5f8c');
      this.px(x - 13, y, 26, 1, LANES[r.lane]);
      this.px(x - 13, y + 2, 26, 2, '#2a2138');
      const s = heroSprite(this.hero, {}, [], r.look ?? '', r.head ?? '');
      const falling = !there && !calm;
      const pose: Pose = falling ? (Math.floor(t * 14 + i) % 2 ? 'a' : 'b') : 'stand';
      const img = s.pose(pose).normal;
      const hop = win && !calm ? Math.abs(Math.sin(t * 5)) * 4 : !r.dead && this.live && !calm ? Math.abs(Math.sin(t * 6 + i)) * 1.5 : 0;
      ctx.globalAlpha = r.ghost ? 0.7 : 1;
      if (r.dead && there && !win) {
        // where they fell
        ctx.save();
        ctx.translate(x * U, (y - 6) * U);
        ctx.rotate(-Math.PI / 2);
        ctx.globalAlpha *= 0.72;
        ctx.drawImage(img, -10 * U, -10 * U, 20 * U, 20 * U);
        ctx.restore();
      } else ctx.drawImage(img, (x - 10) * U, Math.round((y - 20 - hop) * U), 20 * U, 20 * U);
      ctx.globalAlpha = 1;
      // the floor, on a plate hung over their head
      const n = String(Math.max(1, Math.round(this.at[i])));
      const w = Math.max(11, n.length * 7 + 4);
      const py = Math.max(10, y - 33);
      this.px(x - w / 2 - 1, py - 1, w + 2, 11, '#0a0610');
      this.px(x - w / 2, py, w, 9, win ? '#5a3f12' : '#2c2340');
      this.px(x - w / 2, py, w, 1, LANES[r.lane]);
      ctx.fillStyle = win ? '#ffe9a8' : '#f0e8ff';
      ctx.fillText(n, x * U, (py + 5) * U);
    });
    // Nobody has seen the bottom. Something down there has seen them.
    if (!calm && Math.sin(t * 0.9) > -0.6) for (const [x, d] of [[SW * 0.33, 0], [SW * 0.7, 2]]) {
      this.px(x + d, SH - 5, 2, 1, '#ff3a4a');
      this.px(x + d + 5, SH - 5, 2, 1, '#ff3a4a');
    }
    const g = ctx.createLinearGradient(0, (SH - 16) * U, 0, SH * U);
    g.addColorStop(0, 'rgba(6,3,10,0)');
    g.addColorStop(1, 'rgba(6,3,10,0.85)');
    ctx.fillStyle = g;
    ctx.fillRect(0, (SH - 16) * U, SW * U, 16 * U);
  }
}
