// The world boss's new look: a bell tower to fight it in, with the great bell swinging over the
// floor, the other players' blows landing beside yours, and the page it's met on (belfry-scene.ts).
// Looks only: the rules are in raid.ts and nothing here is in a fight's outcome.

import { H, W, type EnemyKind, type Game, type Pos } from './game';
import { hash } from './hollow-art';
import type { ZoneDef } from './zones';

/** Saturday, December 26, 2026, midnight Central: with the new look, and with that day's boss. */
export const BELL_OPENS = Date.UTC(2026, 11, 26, 6);

let open = false;

/** Whether the bell tower is open. Asked as a screen is drawn, so a page left open changes over too. */
export const bellOpen = () => (open ||= Date.now() >= BELL_OPENS);

/** Each boss's own light in the tower: [r,g,b], and a bright tone of it. */
export const BELL_LIGHT: Partial<Record<EnemyKind, [string, string]>> = {
  boss: ['255,176,92', '#ffd9a0'],
  abbot: ['120,214,96', '#c8f59a'],
  lich: ['164,120,255', '#d9c4ff'],
};

/** The great bell strikes with this many turns left: every quarter of an hour, then each of the last five. */
export const bellStrikes = (left: number) => left > 0 && (left <= 5 || left % 15 === 0);

const TILE = 16;
const BW = W * TILE;
const BH = H * TILE;

/** The tower's stone: cold blue, lit by the moon and by whatever stands in it. */
export function belfryLook(z: ZoneDef): ZoneDef {
  return {
    ...z,
    floor: ['#23273a', '#282d42', '#1f2233'],
    bossFloor: ['#23273a', '#282d42', '#1f2233'],
    wall: { base: '#3d4460', top: '#76809f', face: '#525b7a', front: '#262b40', edge: '#12141f', brick: '#2b3047', moss: '#4a5a6a' },
    light: ['rgba(150, 176, 255, 0.05)', 'rgba(4, 5, 16, 0.6)'],
    mote: '#c9d6ff',
  };
}

/** Another player's blow, landing on your board as it lands on the shared bar. */
interface Blow { img: HTMLCanvasElement; name: string; dmg: number; t: number; from: number; hit: boolean }

export interface BelfryFx {
  puff(x: number, y: number, vx: number, vy: number, color: string, life: number, size?: number, grav?: number, floor?: number): void;
  shake(n: number): void;
  flare(tx: number, ty: number, r: number, rgb: string, life: number): void;
}

/** A ghost's run-in, and how long its name stays up after. */
const RUN = 0.34;
const STAY = 1.5;

export class Belfry {
  /** Turns left, as last seen. */
  private left = -1;
  private swing = 0;
  private speed = 0;
  private rings: { t: number; strong: number }[] = [];
  private blows: Blow[] = [];
  private late = 0;
  private broken = 0;
  /** Those who fought it before you today: they stand with you as it rises. */
  crowd: HTMLCanvasElement[] = [];

  constructor(readonly kind: EnemyKind) {}

  get rgb() {
    return (BELL_LIGHT[this.kind] ?? BELL_LIGHT.boss!)[0];
  }

  get tone() {
    return (BELL_LIGHT[this.kind] ?? BELL_LIGHT.boss!)[1];
  }

  /** A turn has gone by: the bell takes a push, and strikes when it's time. */
  turn(left: number, motion: boolean) {
    if (left === this.left) return;
    const first = this.left < 0;
    this.left = left;
    this.late = left <= 10 ? 1 : 0;
    if (first || !motion) return;
    this.speed += (this.speed >= 0 ? 1 : -1) * 0.35;
    if (bellStrikes(left)) this.strike(left <= 5 ? 1 : 0.7);
  }

  /** The bell is struck: it swings hard, and the sound goes out over the floor. */
  strike(strong = 1) {
    this.speed += (this.speed >= 0 ? 1 : -1) * 1.5 * strong;
    this.rings.push({ t: 0, strong }, { t: -0.16, strong: strong * 0.6 });
  }

  /** Someone else's blow has just landed on the shared bar. */
  ally(img: HTMLCanvasElement, name: string, dmg: number) {
    if (this.blows.length > 5) return;
    const last = this.blows[this.blows.length - 1];
    this.blows.push({ img, name, dmg, t: last ? Math.min(0, last.t - 0.55) : 0, from: this.blows.length % 2 ? 1 : -1, hit: false });
  }

  /** The shared bar is empty: the bell cracks. */
  crack() {
    if (this.broken) return;
    this.broken = 0.001;
    this.strike(1.6);
  }

  tick(dt: number, boss: Pos | null, fx: BelfryFx, motion: boolean) {
    // a pendulum that never quite hangs still
    const k = Math.min(dt, 0.05);
    this.speed += (-this.swing * 3.4 - this.speed * 0.42) * k;
    this.swing += this.speed * k;
    if (motion && Math.abs(this.swing) + Math.abs(this.speed) < 0.12) this.speed += 0.2;
    this.rings = this.rings.filter((r) => (r.t += dt) < 1.1);
    if (this.broken) this.broken = Math.min(1, this.broken + dt * 1.4);
    for (const b of this.blows) {
      b.t += dt;
      if (b.hit || b.t < RUN || !boss) continue;
      b.hit = true;
      if (!motion) continue;
      const x = boss.x * TILE + 8;
      const y = boss.y * TILE + 8;
      fx.flare(boss.x, boss.y, 26, '170,214,255', 0.3);
      fx.shake(2);
      for (let i = 0; i < 9; i++) fx.puff(x, y, -b.from * (20 + Math.random() * 46), (Math.random() - 0.5) * 60, i % 2 ? '#bfe2ff' : '#ffffff', 0.4 + Math.random() * 0.2, i % 3 ? 1 : 2, 0.5);
    }
    this.blows = this.blows.filter((b) => b.t < RUN + STAY);
  }

  // ---------- the paint ----------

  /** The tower's own things over plain floor and walls: the bell's ring, the arches and the ropes. */
  paint(ctx: CanvasRenderingContext2D, g: Game, wallAt: (x: number, y: number) => boolean): { x: number; y: number; phase: number }[] {
    const px = (x: number, y: number, w: number, h: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    };
    const salt = g.seed % 997;
    const cx = BW / 2;
    const cy = BH / 2;
    const floor = (x: number, y: number) => x >= 0 && y >= 0 && x < BW && y < BH && !wallAt(x >> 4, y >> 4);
    // The bell's mouth, let into the floor in brass: three rings, and the hours cut round them.
    for (let i = 0; i < 720; i++) {
      const a = (i / 720) * Math.PI * 2;
      for (const [r, c] of [[50, 'rgba(226, 178, 96, 0.42)'], [49, 'rgba(0, 0, 0, 0.4)'], [44, 'rgba(226, 178, 96, 0.24)'], [20, 'rgba(226, 178, 96, 0.3)'], [19, 'rgba(0, 0, 0, 0.35)']] as const) {
        const x = Math.floor(cx + Math.cos(a) * r);
        const y = Math.floor(cy + Math.sin(a) * r);
        if (floor(x, y) && hash(x, y, salt + 3) > 0.14) px(x, y, 1, 1, c);
      }
    }
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const hour = i % 5 === 0;
      for (let r = 45; r < (hour ? 49 : 47); r++) {
        const x = Math.floor(cx + Math.cos(a) * r);
        const y = Math.floor(cy + Math.sin(a) * r);
        if (floor(x, y)) px(x, y, 1, 1, hour ? 'rgba(255, 214, 140, 0.7)' : 'rgba(226, 178, 96, 0.35)');
      }
    }
    // Four lines out to it, like the hands of a clock.
    for (let r = 22; r < 43; r++) {
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const x = Math.floor(cx + dx * r);
        const y = Math.floor(cy + dy * r);
        if (floor(x, y) && r % 4 !== 3) px(x, y, 1, 1, 'rgba(226, 178, 96, 0.26)');
      }
    }
    // Feathers, dust and old droppings: rooks live up here.
    for (let y = 0; y < BH; y++) {
      for (let x = 0; x < BW; x++) {
        if (floor(x, y) && hash(x >> 1, y >> 1, salt + 7) > 0.994) px(x, y, 1, 1, 'rgba(210, 222, 255, 0.3)');
      }
    }
    // Walls that face the room are arches on the night, or carry a brass hook and its rope.
    const lamps: { x: number; y: number; phase: number }[] = [];
    let n = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!wallAt(x, y)) continue;
        const X = x * TILE;
        const Y = y * TILE;
        const faces = y + 1 < H && !wallAt(x, y + 1);
        if (!faces) {
          px(X + 5, Y + 6, 6, 1, 'rgba(226, 178, 96, 0.35)');
          px(X + 5, Y + 9, 6, 1, 'rgba(226, 178, 96, 0.2)');
          continue;
        }
        if ((n++ + salt) % 3 !== 1) {
          for (let j = 0; j < 9; j++) {
            const half = j < 3 ? [1, 3, 4][j] : 4;
            px(X + 8 - half - 1, Y + 4 + j, half * 2 + 2, 1, '#8e9abc');
            px(X + 8 - half, Y + 4 + j, half * 2, 1, j < 5 ? '#0d1433' : '#1b2757');
          }
          for (let k = 0; k < 5; k++) px(X + 5 + Math.floor(hash(X, k, salt) * 6), Y + 6 + Math.floor(hash(k, Y, salt) * 5), 1, 1, k ? 'rgba(220,230,255,0.75)' : '#ffffff');
          px(X + 7, Y + 5, 2, 8, 'rgba(142, 154, 188, 0.5)');
          px(X + 3, Y + 13, 10, 1, '#a9b5d6');
        } else {
          // a lantern on a chain
          px(X + 7, Y + 2, 1, 4, '#8a6a34');
          px(X + 5, Y + 6, 6, 1, '#e0b45c');
          px(X + 5, Y + 7, 6, 5, '#3a2c18');
          px(X + 6, Y + 8, 4, 3, '#ffdf94');
          px(X + 5, Y + 12, 6, 1, '#b88a3e');
          lamps.push({ x: X + 7, y: Y + 9, phase: hash(x, y, salt) * 10 });
        }
      }
    }
    return lamps;
  }

  /** On the floor, under everything that walks: the bell's shadow, swinging, and each strike going out. */
  drawFloor(ctx: CanvasRenderingContext2D, still: boolean) {
    const cx = BW / 2 + (still ? 0 : Math.max(-1, Math.min(1, this.swing)) * 34);
    const cy = BH / 2 + 4;
    ctx.fillStyle = 'rgba(3, 4, 14, 0.3)';
    // (stepped, so it's a pixel shadow and not a smudge)
    for (const [rx, ry] of [[33, 21], [29, 18]]) {
      for (let y = -ry; y <= ry; y++) {
        const w = Math.round(Math.sqrt(1 - (y / ry) ** 2) * rx);
        ctx.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2, 1);
      }
    }
    if (still) return;
    for (const r of this.rings) {
      if (r.t < 0) continue;
      const k = r.t / 1.1;
      ctx.strokeStyle = `rgba(${this.late ? '255,120,90' : '255,214,140'}, ${(1 - k) ** 1.5 * 0.7 * r.strong})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(BW / 2, BH / 2, 10 + k * 76, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /** Over the dark: moonlight, the last turns closing in, and the others' blows. */
  drawOver(ctx: CanvasRenderingContext2D, boss: Pos | null, time: number, still: boolean, plain: boolean) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, w, a] of [[14, 20, 0.055], [58, 13, 0.04]] as const) {
      if (plain) break;
      const v = ctx.createLinearGradient(0, 0, 0, BH);
      v.addColorStop(0, `rgba(150, 180, 255, ${a})`);
      v.addColorStop(1, 'rgba(150, 180, 255, 0)');
      ctx.fillStyle = v;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + w, 0);
      ctx.lineTo(x + w + 44, BH);
      ctx.lineTo(x + 26, BH);
      ctx.fill();
    }
    if (this.late) {
      const beat = still ? 0.5 : 0.5 + 0.5 * Math.sin(time * (this.left <= 5 ? 9 : 5));
      for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [[0, 0, 0, 16, 0, 0, BW, 16], [0, BH, 0, BH - 16, 0, BH - 16, BW, 16], [0, 0, 16, 0, 0, 0, 16, BH], [BW, 0, BW - 16, 0, BW - 16, 0, 16, BH]]) {
        const v = ctx.createLinearGradient(x0, y0, x1, y1);
        v.addColorStop(0, `rgba(255, 70, 50, ${0.1 + 0.12 * beat})`);
        v.addColorStop(1, 'rgba(255, 70, 50, 0)');
        ctx.fillStyle = v;
        ctx.fillRect(rx, ry, rw, rh);
      }
    }
    ctx.restore();
    if (boss) for (const b of this.blows) this.drawBlow(ctx, b, boss, still);
  }

  private drawBlow(ctx: CanvasRenderingContext2D, b: Blow, boss: Pos, still: boolean) {
    if (b.t < 0) return;
    const S = b.img.width;
    const bx = boss.x * TILE + 8;
    const by = boss.y * TILE + 8;
    const p = Math.min(1, b.t / RUN);
    const after = Math.max(0, b.t - RUN);
    ctx.save();
    if (!still && after < 0.35) {
      // in from the side in a rush, a cut, and through to nothing
      const x = bx + b.from * (13 + (1 - p * p) * 58 - after * 40);
      ctx.globalAlpha = (0.35 + 0.5 * p) * (1 - after / 0.35);
      for (const back of [0, 7, 14]) {
        if (back && after) break;
        ctx.save();
        ctx.globalAlpha *= 1 - back / 18;
        ctx.translate(Math.round(x + b.from * back), Math.round(by - S / 2));
        ctx.scale(b.from > 0 ? -1 : 1, 1);
        ctx.drawImage(b.img, -S / 2, 0);
        ctx.restore();
      }
      if (after > 0) {
        ctx.globalAlpha = 1 - after / 0.35;
        ctx.fillStyle = '#ffffff';
        for (let i = -9; i <= 9; i++) ctx.fillRect(Math.round(bx - b.from * i), Math.round(by + i * 0.8), Math.abs(i) < 6 ? 2 : 1, 2);
      }
    }
    if (after > 0 || still) {
      const k = after / STAY;
      const y = Math.round(Math.max(19, Math.min(BH - 6, by - 13)) - (still ? 0 : Math.min(1, k * 3) * 6));
      ctx.globalAlpha = Math.min(1, (1 - k) * 3);
      ctx.textAlign = 'center';
      const write = (text: string, size: number, color: string, at: number) => {
        ctx.font = `${size}px Silkscreen, monospace`;
        const half = ctx.measureText(text).width / 2 + 2;
        const x = Math.max(half, Math.min(BW - half, bx));
        ctx.fillStyle = '#05060f';
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) ctx.fillText(text, x + dx, at + dy);
        ctx.fillStyle = color;
        ctx.fillText(text, x, at);
      };
      write(`-${b.dmg}`, 10, '#bfe2ff', y);
      write(b.name.length > 14 ? `${b.name.slice(0, 13)}…` : b.name, 6, '#ffffff', y - 9);
    }
    ctx.restore();
  }
}

/** The blows in `now` that weren't there a moment ago: the feed is newest first, so they're the ones over the old top. */
export function freshBlows<T extends { name: string; hero: string; damage: number }>(was: T[], now: T[]): T[] {
  const same = (a: T | undefined, b: T | undefined) => a?.name === b?.name && a?.hero === b?.hero && a?.damage === b?.damage;
  for (let n = 0; n <= now.length; n++) {
    const rest = now.slice(n);
    if (rest.every((f, i) => same(f, was[i]))) return now.slice(0, n);
  }
  return [];
}
