// The Wardrobe's stage: a stone dressing room with a tall mirror. The hero faces you and the glass
// shows their back, until they turn to look: each time something is tried on, or when tapped.
// Their aura, companion, trail and finisher are all shown at work.

import { drawAura } from './aura';
import { companionFrames } from './companion-art';
import type { HeroId } from './content';
import { heroBack, heroSprite, type HeroSprite } from './hero';
import { liveHead } from './progression';
import { Stage, U, scatter } from './rooms';
import { enemyFrames } from './sprites';

const W = 128;
const H = 66;
const FLOOR = 50;
/** Where the hero stands, and the middle of the glass. */
const HERO = 47;
const GLASS = { x: 95, w: 34, top: 4, foot: 52 };

export interface Outfit {
  hero: HeroId;
  look: string;
  head: string;
  aura: string;
  pet: string;
  trail: string;
  finisher: string;
  /** What to put on show besides the outfit. */
  demo?: 'trail' | 'finisher';
}

export class Mirror extends Stage {
  private back: HTMLCanvasElement;
  private o: Outfit | null = null;
  private front: HeroSprite | null = null;
  private rear: HTMLCanvasElement | null = null;
  /** Turning: 0 to 1 is once all the way round. */
  private spin = 1;
  private foe = 0;

  constructor(cloaks: { p: string; P: string }[]) {
    super(W, H, 'Your hero before the mirror');
    this.back = this.still((p, ctx) => this.room(p, ctx, cloaks));
    this.canvas.addEventListener('click', () => this.turn());
  }

  wear(o: Outfit, turn: boolean) {
    this.o = o;
    this.front = heroSprite(o.hero, {}, [], o.look, liveHead(o.head));
    this.rear = heroBack(o.hero, o.look, liveHead(o.head));
    if (turn) this.turn();
    if (o.demo === 'finisher') this.foe = 0.4;
  }

  turn() {
    if (this.spin >= 1) this.spin = 0;
  }

  private room(p: (x: number, y: number, w: number, h: number, c: string) => void, ctx: CanvasRenderingContext2D, cloaks: { p: string; P: string }[]) {
    p(0, 0, W, FLOOR, '#221a2c');
    for (let y = 0, row = 0; y < FLOOR; y += 6, row++) {
      for (let x = row % 2 ? -6 : 0; x < W; x += 12) {
        p(x, y, 11, 5, scatter(x, y) > 0.7 ? '#3a2f4a' : '#30263e');
        p(x, y, 11, 1, '#433754');
      }
    }
    // a rail of the cloaks you own
    p(1, 11, 27, 1, '#a07344');
    p(1, 12, 27, 1, '#5e3c1f');
    p(1, 6, 1, 6, '#5e3c1f');
    p(27, 6, 1, 6, '#5e3c1f');
    cloaks.slice(0, 6).forEach((c, i) => {
      const x = 3 + i * 4;
      const long = 22 + ((i * 5) % 4);
      p(x + 1, 13, 2, 1, '#8d807c');
      p(x, 14, 5, long, '#120b16');
      p(x, 14, 4, long - 1, c.p);
      p(x + 2, 15, 1, long - 3, c.P);
      p(x, 14, 4, 1, c.P);
    });
    // the floor, and a rug under the hero
    p(0, FLOOR, W, H - FLOOR, '#2a2130');
    p(0, FLOOR, W, 1, '#120b16');
    for (let x = -6, i = 0; x < W; x += 16, i++) {
      p(x, FLOOR + 1, 15, 5, ['#342939', '#2e2434', '#3a2e40'][i % 3]);
      p(x + 8, FLOOR + 7, 15, 9, ['#2e2434', '#3a2e40', '#342939'][i % 3]);
    }
    for (let i = 0; i < 9; i++) {
      const w = [34, 42, 46, 48, 48, 48, 46, 42, 34][i];
      p(HERO - w / 2, FLOOR + 3 + i, w, 1, i === 0 || i === 8 ? '#e0a955' : i === 1 || i === 7 ? '#5e1a26' : '#8a2a34');
      if (i > 1 && i < 7) {
        p(HERO - w / 2 + 2, FLOOR + 3 + i, 1, 1, '#e0a955');
        p(HERO + w / 2 - 3, FLOOR + 3 + i, 1, 1, '#e0a955');
      }
    }
    // the mirror's gilded frame, rounded at the top
    const { x: mx, w: mw, top, foot } = GLASS;
    for (let y = top; y < foot; y++) {
      const c = y < top + 12 ? Math.round(12 - Math.sqrt(Math.max(0, 144 - (top + 12 - y) ** 2))) : 0;
      p(mx - mw / 2 + c - 4, y, mw - c * 2 + 8, 1, '#120b16');
      p(mx - mw / 2 + c - 3, y, mw - c * 2 + 6, 1, '#8a6a2a');
      p(mx - mw / 2 + c - 3, y, 1, 1, '#ffe08a');
      p(mx - mw / 2 + c - 2, y, mw - c * 2 + 4, 1, '#e0a955');
    }
    p(mx - mw / 2 - 5, foot, mw + 10, 3, '#8a6a2a');
    p(mx - mw / 2 - 5, foot, mw + 10, 1, '#ffe08a');
    p(mx - 3, 0, 6, 5, '#e0a955');
    p(mx - 2, 1, 4, 3, '#a8323c');
    p(mx - 1, 1, 1, 1, '#ff9aa0');
    // candle brackets either side
    for (const x of [70, 120]) {
      p(x - 2, 21, 5, 1, '#8a6a2a');
      p(x, 22, 1, 3, '#8a6a2a');
      p(x - 1, 16, 3, 5, '#efe6d0');
      p(x + 1, 16, 1, 5, '#bfae8c');
    }
    const v = ctx.createRadialGradient(W * U * 0.5, FLOOR * U * 0.8, 30, W * U * 0.5, FLOOR * U * 0.8, W * 1.25);
    v.addColorStop(0, 'rgba(6,3,10,0)');
    v.addColorStop(1, 'rgba(6,3,10,0.6)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W * U, H * U);
  }

  /** The hero at a spot, `size` canvas pixels across, turned by `angle` (0 faces you, half a turn is their back). */
  private figure(x: number, feet: number, size: number, angle: number, bob: number, stride: boolean) {
    if (!this.o || !this.front || !this.rear) return;
    const { ctx, o } = this;
    const face = Math.cos(angle);
    const pose = stride ? this.front.pose(Math.floor(this.time * 7) % 2 ? 'a' : 'b').normal : this.front.normal;
    const img = face >= 0 ? pose : this.rear;
    const wide = Math.max(0.12, Math.abs(face));
    drawAura(ctx, o.aura, x, feet, size, this.time, 'back', o.head);
    const step = size / 12;
    ctx.drawImage(img, 0, 8, 12, 4, Math.round(x - (size * wide) / 2), feet - step * 4, Math.round(size * wide), step * 4);
    ctx.drawImage(img, 0, 0, 12, 8, Math.round(x - (size * wide) / 2), feet - size - bob, Math.round(size * wide), step * 8 + bob);
    drawAura(ctx, o.aura, x, feet, size, this.time, 'front', o.head);
  }

  protected draw(dt: number, calm: boolean) {
    const { ctx, o } = this;
    ctx.drawImage(this.back, 0, 0);
    this.spin = calm ? 1 : Math.min(1, this.spin + dt / 1.15);
    const ease = this.spin < 0.5 ? 2 * this.spin ** 2 : 1 - 2 * (1 - this.spin) ** 2;
    const angle = ease * Math.PI * 2;
    const bob = Math.sin(this.time * 2.2) > 0.3 ? 2 : 0;
    const flick = 0.9 + 0.1 * Math.sin(this.time * 6.3) * Math.sin(this.time * 2.7);

    // ---- the glass ----
    const { x: mx, w: mw, top, foot } = GLASS;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo((mx - mw / 2) * U, foot * U);
    ctx.lineTo((mx - mw / 2) * U, (top + 14) * U);
    ctx.quadraticCurveTo((mx - mw / 2) * U, (top + 2) * U, mx * U, (top + 2) * U);
    ctx.quadraticCurveTo((mx + mw / 2) * U, (top + 2) * U, (mx + mw / 2) * U, (top + 14) * U);
    ctx.lineTo((mx + mw / 2) * U, foot * U);
    ctx.clip();
    const g = ctx.createLinearGradient(0, top * U, 0, foot * U);
    g.addColorStop(0, '#131a30');
    g.addColorStop(1, '#2a3a5c');
    ctx.fillStyle = g;
    ctx.fillRect((mx - mw / 2) * U, top * U, mw * U, (foot - top) * U);
    this.px(mx - mw / 2, foot - 7, mw, 7, '#4a2a3c');
    this.px(mx - mw / 2, foot - 7, mw, 1, '#7a4a5a');
    this.figure(mx * U, (foot - 3) * U, 60, angle + Math.PI, bob, false);
    ctx.fillStyle = 'rgba(120,160,230,0.07)';
    ctx.fillRect((mx - mw / 2) * U, top * U, mw * U, (foot - top) * U);
    const sheen = calm ? 0.2 : (this.time * 0.09) % 1.6;
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    for (const [off, w] of [[0, 7], [11, 2]] as const) {
      const sx = (mx - mw / 2 - 22 + sheen * (mw + 30) + off) * U;
      ctx.beginPath();
      ctx.moveTo(sx + 16 * U, top * U);
      ctx.lineTo(sx + (16 + w) * U, top * U);
      ctx.lineTo(sx + (w - 2) * U, foot * U);
      ctx.lineTo(sx - 2 * U, foot * U);
      ctx.fill();
    }
    ctx.restore();

    for (const x of [70, 120]) {
      this.flame(x + 0.5, 15, 5, 3, undefined, x);
      this.glow(x, 14, 20 * flick, '255,180,95', 0.42);
    }
    this.glow(HERO, FLOOR - 14, 32, '255,214,150', 0.16);
    if (!o) return;

    // ---- the company ----
    const feet = (FLOOR + 8) * U;
    const showing = o.demo === 'finisher';
    if (showing) {
      this.foe -= calm ? 0 : dt;
      if (this.foe <= 0) {
        this.foe = 2.6;
        this.burst(15, FLOOR - 1, o.finisher);
      }
      const back = calm ? 1 : Math.min(1, Math.max(0, 1.6 - this.foe) / 0.4);
      if (back > 0) {
        const f = enemyFrames('ghoul').idle[Math.floor(this.time * 2) % 2].normal;
        ctx.globalAlpha = back;
        ctx.drawImage(f, 3 * U, feet - 24 * U, 24 * U, 24 * U);
        ctx.globalAlpha = 1;
      }
    } else if (o.pet) {
      const { frames } = companionFrames(o.pet);
      const f = frames[Math.floor(this.time * 2.2) % frames.length].normal;
      ctx.globalAlpha = 0.4;
      this.px(6, FLOOR + 8, 18, 1, '#000');
      ctx.globalAlpha = 1;
      ctx.drawImage(f, 4 * U, feet - 22 * U, 24 * U, 24 * U);
    }

    // ---- the hero ----
    const walking = o.demo === 'trail' && Boolean(o.trail) && !calm;
    ctx.globalAlpha = 0.45;
    this.px(HERO - 13, FLOOR + 7, 26, 2, '#000');
    ctx.globalAlpha = 1;
    if (walking) this.leave(dt, o.trail);
    this.figure(HERO * U, feet, 72, angle, bob, walking);
  }

  /** What the trail leaves at their heels, drifting back as they walk on the spot. */
  private leave(dt: number, trail: string) {
    const R = Math.random;
    const y = FLOOR + 7;
    const kinds: Record<string, [number, string[], number, number, number, number]> = {
      // how many a second, colours, sideways, up, gravity, life
      dust: [30, ['#c9bfd6', '#8a7f9a'], -16, -7, 0, 0.8],
      ember: [36, ['#fff2c0', '#ff8a2a', '#d23a46'], -14, -14, -8, 0.9],
      lightning: [44, ['#ffffff', '#5fe3ff'], 0, 0, 0, 0.25],
      quicksilver: [34, ['#ffffff', '#c9d1e0'], -30, 0, 0, 0.5],
      bronze: [26, ['#c98a3a', '#e8b06a'], 0, 0, 0, 0.6],
      royal: [46, ['#a8182a', '#c42a3a', '#f2c14e'], -22, 0, 0, 1.1],
      stars: [26, ['#fff2c0', '#f2c14e', '#ffffff'], -18, 6, 4, 1.1],
    };
    const k = kinds[trail];
    if (!k || R() > dt * k[0]) return;
    const c = k[1][Math.floor(R() * k[1].length)];
    const wild = trail === 'lightning';
    const ring = trail === 'bronze';
    const a = R() * Math.PI * 2;
    this.bit({
      x: HERO + (ring ? 0 : (R() - 0.7) * 18),
      y: trail === 'stars' || trail === 'quicksilver' ? y - 4 - R() * 22 : y - R() * 2,
      vx: wild ? (R() - 0.5) * 90 : ring ? Math.cos(a) * 30 : k[2] * (0.6 + R() * 0.8),
      vy: wild ? (R() - 0.5) * 50 : ring ? Math.sin(a) * 9 : k[3] * (0.5 + R()),
      g: k[4],
      life: k[5] * (0.7 + R() * 0.6),
      c,
      s: R() < 0.55 ? 2 : 1,
    });
  }

  /** A foe bursting the way the finisher has it ('' is the usual way). */
  private burst(x: number, y: number, kind: string) {
    const R = Math.random;
    const cy = y - 8;
    const many = (n: number, make: () => Parameters<Stage['bit']>[0]) => {
      for (let i = 0; i < n; i++) this.bit(make());
    };
    const pick = (l: string[]) => l[Math.floor(R() * l.length)];
    if (kind === 'coins') many(26, () => ({ x, y: cy, vx: (R() - 0.5) * 50, vy: -40 - R() * 35, g: 120, c: pick(['#fff2c0', '#f2c14e', '#c99a2e']), life: 1.1, s: 2 }));
    else if (kind === 'bats') many(18, () => ({ x, y: cy, vx: (R() - 0.35) * 60, vy: -16 - R() * 24, g: -12, c: pick(['#7a4fc0', '#b48cff', '#d3b0ff']), life: 1.3, s: 2 }));
    else if (kind === 'soulfire') many(34, () => ({ x: x + (R() - 0.5) * 9, y: y + 4, vx: (R() - 0.5) * 5, vy: -25 - R() * 40, c: pick(['#e8fbff', '#5fe3ff', '#2f7fd6']), life: 0.9, s: R() < 0.6 ? 2 : 1 }));
    else if (kind === 'confetti') many(34, () => ({ x, y: cy, vx: (R() - 0.4) * 70, vy: -35 - R() * 40, g: 80, c: pick(['#ff4d5a', '#f2c14e', '#7ee081', '#5fe3ff', '#d3b0ff', '#ffffff']), life: 1.4, s: 2 }));
    else if (kind === 'crowning') {
      for (const [i, row] of ['X..X..X', 'XX.X.XX', 'XXXXXXX', 'XXXXXXX'].entries()) for (let j = 0; j < 7; j++) if (row[j] === 'X') this.bit({ x: x - 7 + j * 2, y: cy - 4 + i * 2, vy: -13, c: i === 0 ? '#fff2c0' : '#f2c14e', life: 1.5, s: 2 });
    } else many(18, () => ({ x: x + (R() - 0.5) * 10, y: cy + (R() - 0.5) * 10, vx: (R() - 0.5) * 40, vy: -10 - R() * 24, g: 70, c: pick(['#7f9a52', '#4f6b3a', '#d23a46']), life: 0.7, s: 2 }));
  }
}
