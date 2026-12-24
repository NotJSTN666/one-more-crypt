// The Horde's hall: the room it holds, dressed for a siege. Planks are nailed over every opening
// round the edge, eyes show in the gaps, and a wave smashes in where it stands. Between waves the
// planks go back up. The fires burn higher and redder the longer you hold, and cold once Death has
// come. Looks only (the board's renderer draws it over the ordinary Horde): nothing here is in a run.

import { H, W, isBoss, type Game, type Pos } from './game';
import { hash } from './hollow-art';
import type { ZoneDef } from './zones';

const TILE = 16;
const BW = W * TILE;
const BH = H * TILE;

/** The hall's own stone, over the crypt's: warm, sooty, and lit from below. */
export function hallLook(z: ZoneDef): ZoneDef {
  return {
    ...z,
    floor: ['#2a1f1d', '#2f2320', '#251b1b'],
    bossFloor: ['#2a1f1d', '#2f2320', '#251b1b'],
    wall: { base: '#4a3a38', top: '#7c6256', face: '#5f4a43', front: '#33262a', edge: '#1c1416', brick: '#33282a', moss: '#5a3a24' },
    light: ['rgba(255, 170, 80, 0.06)', 'rgba(10, 3, 4, 0.64)'],
    mote: '#ffb35a',
  };
}

type Side = 'top' | 'bottom' | 'left' | 'right';
const DEEP: Record<Side, number> = { top: 4, bottom: 3, left: 3, right: 3 };
const OUT: Record<Side, Pos> = { top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

/** One tile's worth of planks: `up` counts from 0 (smashed) to 1 (nailed), after `wait` seconds. */
interface Planks { side: Side; x: number; y: number; up: number; wait: number; rise: boolean }
interface Arrival { side: Side; t: number; x: number; y: number; hit: boolean; boss: boolean }

/** What the hall may ask of the renderer. */
export interface HallFx {
  puff(x: number, y: number, vx: number, vy: number, color: string, life: number, size?: number, grav?: number, floor?: number): void;
  shake(n: number): void;
  flare(tx: number, ty: number, r: number, rgb: string, life: number): void;
}

const WOOD = ['#a8713f', '#94592f', '#b57c4a', '#83502c'];
/** How long a foe takes to come through, and the beat between one and the next. */
const COME = 0.26;
const BEAT = 0.07;

export class HordeHall {
  private planks: Planks[] = [];
  private known = new Set<number>();
  private arrivals = new Map<number, Arrival>();
  private heat = 0;
  private near = 0;
  private cold = 0;
  private flash = 0;

  constructor(g: Game) {
    const open = (x: number, y: number) => !g.isWall(x, y);
    for (let i = 0; i < W; i++) {
      if (open(i, 0)) this.planks.push({ side: 'top', x: i, y: 0, up: 1, wait: 0, rise: false });
      if (open(i, H - 1)) this.planks.push({ side: 'bottom', x: i, y: H - 1, up: 1, wait: 0, rise: false });
    }
    for (let i = 0; i < H; i++) {
      if (open(0, i)) this.planks.push({ side: 'left', x: 0, y: i, up: 1, wait: 0, rise: false });
      if (open(W - 1, i)) this.planks.push({ side: 'right', x: W - 1, y: i, up: 1, wait: 0, rise: false });
    }
    for (const e of g.enemies) this.known.add(e.id);
    // A run picked up again: its foes came in somewhere, and the fires are as high as they were.
    for (const e of g.alive) {
      const p = this.at(this.sideOf(e, e.id), e.x, e.y);
      if (p) p.up = 0;
    }
    this.heat = this.heatOf(g);
    this.cold = g.reaper ? 1 : 0;
  }

  /** The doors are barred: the planks go up one after another round the hall. */
  bar(motion: boolean) {
    if (!motion) return;
    const mid = (p: Planks) => Math.atan2(p.y - (H - 1) / 2, p.x - (W - 1) / 2);
    [...this.planks].sort((a, b) => mid(a) - mid(b)).forEach((p, i) => {
      p.up = 0;
      p.rise = true;
      p.wait = 0.35 + i * 0.03;
    });
  }

  /** A wave: every foe that wasn't here comes through the planks, one beat after another. */
  wave(g: Game, after: number, motion: boolean) {
    let n = 0;
    for (const e of g.alive) {
      if (this.known.has(e.id)) continue;
      this.known.add(e.id);
      if (e.ally || (e.x && e.y && e.x < W - 1 && e.y < H - 1)) continue;
      const side = this.sideOf(e, e.id);
      const boss = isBoss(e);
      if (motion) this.arrivals.set(e.id, { side, t: boss ? 0 : -after - n++ * BEAT, x: e.x, y: e.y, hit: false, boss });
      else this.smash(side, e.x, e.y);
    }
  }

  /** The wave is held: the planks go back up, and the fires leap. */
  held(motion: boolean) {
    this.flash = motion ? 1 : 0;
    let n = 0;
    for (const p of this.planks) {
      if (p.up >= 1) continue;
      p.rise = true;
      p.wait = motion ? 0.25 + n++ * 0.09 : 0;
      if (!motion) p.up = 1;
    }
  }

  /** The player has moved on: whoever is still on the way in is here. */
  hurry() {
    for (const a of this.arrivals.values()) if (!a.hit) this.smash(a.side, a.x, a.y);
    this.arrivals.clear();
  }

  /** Where a foe on its way in is drawn, off its own tile (null once it's there; `hidden` before it breaks through). */
  coming(id: number): { dx: number; dy: number; hidden: boolean } | null {
    const a = this.arrivals.get(id);
    if (!a || a.boss) return null;
    const p = Math.max(0, Math.min(1, a.t / COME));
    // (it lands a little past its tile and settles back)
    const far = (1 - p) ** 2 * 0.95 - Math.sin(p * Math.PI) * 0.12;
    return { dx: OUT[a.side].x * far, dy: OUT[a.side].y * far, hidden: a.t < 0 };
  }

  private sideOf(e: Pos, id: number): Side {
    const on: Side[] = [];
    if (e.y === 0) on.push('top');
    if (e.y === H - 1) on.push('bottom');
    if (e.x === 0) on.push('left');
    if (e.x === W - 1) on.push('right');
    return on[id % Math.max(1, on.length)] ?? 'top';
  }

  private at(side: Side, x: number, y: number) {
    return this.planks.find((p) => p.side === side && p.x === x && p.y === y);
  }

  private smash(side: Side, x: number, y: number) {
    const p = this.at(side, x, y);
    if (p) Object.assign(p, { up: 0, rise: false, wait: 0 });
  }

  private heatOf(g: Game) {
    return Math.min(1, g.horde.wave / 24);
  }

  /** Time passes: foes break in, planks go up, the fires climb. `dt` is the board's time. */
  tick(g: Game, dt: number, fx: HallFx) {
    // (the dead raised inside the hall didn't come through the planks)
    for (const e of g.enemies) this.known.add(e.id);
    const ease = (from: number, to: number, k: number) => from + (to - from) * Math.min(1, dt * k);
    this.heat = ease(this.heat, this.heatOf(g), 1.5);
    this.cold = ease(this.cold, g.reaper ? 1 : 0, 0.9);
    const duel = g.alive.some((e) => isBoss(e));
    this.near = ease(this.near, duel ? 0.15 : g.horde.next <= 1 ? 1 : g.horde.next <= 3 ? 0.65 : 0.25, 4);
    this.flash = Math.max(0, this.flash - dt * 1.1);
    for (const [id, a] of this.arrivals) {
      a.t += dt;
      if (!a.hit && a.t >= 0) {
        a.hit = true;
        this.smash(a.side, a.x, a.y);
        this.splinter(a, fx);
      }
      if (a.t > COME) this.arrivals.delete(id);
    }
    for (const p of this.planks) {
      if (!p.rise) continue;
      if (p.wait > 0) {
        p.wait -= dt;
        continue;
      }
      const was = p.up;
      p.up = Math.min(1, p.up + dt / 0.2);
      // a nail goes in as each plank lands
      if ((was < 0.5 && p.up >= 0.5) || (was < 1 && p.up >= 1)) {
        const { x, y } = this.edge(p);
        for (let i = 0; i < 2; i++) fx.puff(x, y, (Math.random() - 0.5) * 24, -8 - Math.random() * 14, '#ffe2a0', 0.25);
      }
      if (p.up >= 1) p.rise = false;
    }
  }

  /** The middle of a tile's outer edge, in board pixels. */
  private edge(p: { side: Side; x: number; y: number }): Pos {
    const o = OUT[p.side];
    return { x: p.x * TILE + 8 + o.x * 6, y: p.y * TILE + 8 + o.y * 6 };
  }

  private splinter(a: Arrival, fx: HallFx) {
    const { x, y } = this.edge(a);
    const o = OUT[a.side];
    fx.shake(a.boss ? 4 : 2);
    fx.flare(a.x + o.x * 0.4, a.y + o.y * 0.4, a.boss ? 34 : 24, '255,110,60', 0.35);
    for (let i = 0; i < (a.boss ? 16 : 9); i++) {
      const out = 26 + Math.random() * 40;
      fx.puff(x + (Math.random() - 0.5) * 10 * Math.abs(o.y), y + (Math.random() - 0.5) * 10 * Math.abs(o.x), -o.x * out + (Math.random() - 0.5) * 36, -o.y * out + (Math.random() - 0.5) * 30 - 10, WOOD[i % 4], 0.55 + Math.random() * 0.4, Math.random() < 0.5 ? 2 : 1, 1.6, a.y * TILE + 10 + Math.random() * 5);
    }
    for (let i = 0; i < 5; i++) fx.puff(x, y, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 20 - 6, '#5a4a44', 0.5, 2, -0.1);
  }

  // ---------- the paint ----------

  /** The hall's own things, over the plain floor and walls: soot, the holding ring, banners, chains and fire baskets. Returns the baskets' flames. */
  static paint(ctx: CanvasRenderingContext2D, g: Game, wallAt: (x: number, y: number) => boolean): { x: number; y: number; phase: number }[] {
    const px = (x: number, y: number, w: number, h: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    };
    const salt = g.seed % 997;
    // Soot and trodden dirt, thicker toward the edges the dead come in by.
    for (let y = 0; y < BH; y++) {
      for (let x = 0; x < BW; x++) {
        if (wallAt(x >> 4, y >> 4)) continue;
        const rim = 1 - Math.min(x, y, BW - 1 - x, BH - 1 - y) / 26;
        const n = hash(x >> 1, y >> 1, salt);
        if (rim > 0 && n < rim * 0.34) px(x, y, 1, 1, 'rgba(8, 3, 4, 0.4)');
        else if (n > 0.992) px(x, y, 1, 1, 'rgba(255, 190, 120, 0.16)');
      }
    }
    // A ring of brass set in the floor: the ground you hold.
    const cx = BW / 2;
    const cy = BH / 2;
    for (let i = 0; i < 360; i++) {
      const a = (i / 360) * Math.PI * 2;
      for (const [r, c] of [[37, 'rgba(214, 150, 78, 0.3)'], [36, 'rgba(0, 0, 0, 0.35)'], [32, 'rgba(214, 150, 78, 0.16)']] as const) {
        const x = Math.floor(cx + Math.cos(a) * r);
        const y = Math.floor(cy + Math.sin(a) * r);
        if (wallAt(x >> 4, y >> 4) || hash(x, y, salt + 3) < 0.22) continue;
        px(x, y, 1, 1, c);
      }
    }
    // marks cut round it, one for each hour
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(a) * 34.5);
      const y = Math.round(cy + Math.sin(a) * 34.5);
      if (!wallAt(x >> 4, y >> 4)) px(x - 1, y - 1, 2, 2, 'rgba(232, 172, 96, 0.42)');
    }
    // Every wall that faces the room gets iron along its foot, and a banner or a basket of fire.
    const fires: { x: number; y: number; phase: number }[] = [];
    const faces: Pos[] = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!wallAt(x, y)) continue;
        const X = x * TILE;
        const Y = y * TILE;
        if (y + 1 < H && !wallAt(x, y + 1)) {
          px(X, Y + 11, TILE, 1, '#1c1416');
          px(X, Y + 12, TILE, 1, '#6d5a56');
          for (const k of [2, 8, 13]) px(X + k, Y + 12, 1, 1, '#b89a84');
          faces.push({ x, y });
        } else if (hash(x, y, salt + 5) < 0.6) {
          // chains across a wall you only see the top of
          for (let k = 0; k < 8; k++) px(X + k * 2, Y + 7 + Math.round(Math.sin((k / 7) * Math.PI) * 3), 1, 1, k % 2 ? '#8d807c' : '#57494a');
        }
      }
    }
    faces.sort((a, b) => hash(a.x, a.y, salt + 9) - hash(b.x, b.y, salt + 9));
    faces.forEach((f, i) => {
      const X = f.x * TILE;
      const Y = f.y * TILE;
      if (i % 2 === 0 && fires.length < 5) {
        // an iron basket on a bracket
        px(X + 7, Y + 9, 2, 5, '#2b2226');
        px(X + 4, Y + 6, 8, 1, '#8d807c');
        px(X + 4, Y + 7, 8, 2, '#3a2f33');
        for (const k of [4, 6, 9, 11]) px(X + k, Y + 7, 1, 2, '#6d5a56');
        px(X + 5, Y + 9, 6, 1, '#1c1416');
        fires.push({ x: X + 7, y: Y + 5, phase: hash(f.x, f.y, salt) * 10 });
      } else {
        // the hero's colours, torn at the hem
        px(X + 3, Y + 2, 10, 1, '#b8894a');
        px(X + 4, Y + 3, 8, 9, '#7d1f2b');
        px(X + 4, Y + 3, 1, 9, '#a8323c');
        px(X + 11, Y + 3, 1, 9, '#4e121d');
        px(X + 7, Y + 5, 2, 4, '#e0a955');
        px(X + 6, Y + 6, 4, 1, '#e0a955');
        for (let k = 0; k < 8; k++) if (hash(X + k, Y, salt + 11) < 0.55) px(X + 4 + k, Y + 12, 1, 1 + (k % 2), '#7d1f2b');
      }
    });
    return fires;
  }

  /** The planks (or what's left of them), under everything that walks. */
  drawPlanks(ctx: CanvasRenderingContext2D) {
    for (const p of this.planks) {
      const deep = DEEP[p.side];
      const flat = p.side === 'top' || p.side === 'bottom';
      const X = p.x * TILE;
      const Y = p.y * TILE;
      // (long axis first: one painter for all four sides)
      const box = (a: number, d: number, len: number, wide: number, c: string) => {
        ctx.fillStyle = c;
        if (flat) ctx.fillRect(X + a, p.side === 'top' ? d : BH - d - wide, len, wide);
        else ctx.fillRect(p.side === 'left' ? d : BW - d - wide, Y + a, wide, len);
      };
      box(0, 0, TILE, deep, '#080406');
      const c = WOOD[Math.floor(hash(p.x, p.y, 21) * 4)];
      const c2 = WOOD[Math.floor(hash(p.x, p.y, 22) * 4)];
      const lip = 'rgba(255, 222, 176, 0.6)';
      if (p.up >= 0.5) {
        box(0, 0, TILE, deep - 2, c);
        box(0, 0, TILE, 1, 'rgba(0,0,0,0.3)');
        box(0, deep - 3 < 0 ? 0 : deep - 3, TILE, 1, 'rgba(0,0,0,0.35)');
      }
      if (p.up >= 1) {
        const cut = hash(p.x, p.y, 23) < 0.5;
        box(cut ? 0 : 1, deep - 2, cut ? 15 : 14, 2, c2);
        box(cut ? 0 : 1, deep - 1, cut ? 15 : 14, 1, lip);
        for (const k of [2, 13]) box(k, deep - 2, 1, 1, '#d8c4b0');
        if (hash(p.x, p.y, 24) < 0.45) box(6, 0, 3, deep, c), box(6, 0, 1, deep, lip);
      } else if (p.up < 0.5) {
        // stubs still nailed at either side, and a splinter or two
        box(0, 0, 3, deep - 1, c);
        box(3, 1, 1, 1, c);
        box(13, 0, 3, deep, c2);
        box(12, deep - 2, 1, 1, c2);
        box(5 + Math.floor(hash(p.x, p.y, 25) * 4), deep - 1, 2, 1, c2);
      } else {
        box(0, deep - 2, 3, 2, c2);
      }
    }
  }

  /** The fires: baskets that climb with the waves, redder and then cold. */
  drawFires(ctx: CanvasRenderingContext2D, fires: { x: number; y: number; phase: number }[], time: number, still: boolean) {
    const t = still ? 0 : time;
    const tones = this.cold > 0.5 ? ['#4b2f9c', '#9a7dff', '#efe6ff'] : this.heat > 0.6 ? ['#c92a16', '#ff7a2a', '#ffe08a'] : ['#e2521a', '#ffa23a', '#fff0b0'];
    const high = 5 + Math.round(this.heat * 5 + this.flash * 5);
    for (const f of fires) {
      const r = 26 + this.heat * 12 + Math.sin(t * 11 + f.phase) * 2;
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(f.x + 1, f.y - 2, 1, f.x + 1, f.y + 3, r);
      glow.addColorStop(0, `rgba(${this.rgb()}, ${0.34 + 0.2 * this.flash})`);
      glow.addColorStop(1, `rgba(${this.rgb()}, 0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(f.x - r, f.y - r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < high; i++) {
        const k = i / high;
        const wide = Math.max(1, Math.round(7 * (1 - k) ** 0.8 * (0.85 + 0.2 * Math.sin(t * 9 + f.phase + i))));
        const lean = Math.round(Math.sin(t * 6.5 + f.phase + i * 0.7) * k * 1.6);
        for (const [n, cut] of [[0, 1], [2, 0.7], [4, 0.4]] as const) {
          if (wide <= n || k > cut) continue;
          ctx.fillStyle = tones[n / 2];
          ctx.fillRect(Math.round(f.x + 1 - (wide - n) / 2 + lean), f.y - i, wide - n, 1);
        }
      }
    }
  }

  /** The fires' colour now ("r,g,b"), and how far their light reaches. */
  rgb(): string {
    if (this.cold > 0.5) return '150,120,255';
    return this.heat > 0.6 ? '255,96,44' : this.heat > 0.3 ? '255,126,50' : '255,150,64';
  }
  reach(): number {
    return 34 + this.heat * 10 + this.flash * 26;
  }

  /** Over the dark: what waits behind the planks, glowing in the gaps, and its eyes. */
  drawBeyond(ctx: CanvasRenderingContext2D, g: Game, time: number, still: boolean) {
    const glow = this.cold > 0.5 ? '150,110,255' : '255,70,30';
    const beat = still ? 0.5 : 0.5 + 0.5 * Math.sin(time * (2 + this.near * 5));
    const a = 0.03 + 0.09 * this.heat + this.near * (0.05 + 0.09 * beat);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [
      [0, 0, 0, 12, 0, 0, BW, 12],
      [0, BH, 0, BH - 12, 0, BH - 12, BW, 12],
      [0, 0, 12, 0, 0, 0, 12, BH],
      [BW, 0, BW - 12, 0, BW - 12, 0, 12, BH],
    ]) {
      const v = ctx.createLinearGradient(x0, y0, x1, y1);
      v.addColorStop(0, `rgba(${glow}, ${a})`);
      v.addColorStop(1, `rgba(${glow}, 0)`);
      ctx.fillStyle = v;
      ctx.fillRect(rx, ry, rw, rh);
    }
    ctx.restore();
    // Where the planks are down, the red comes right through.
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.planks) {
      if (p.up >= 0.5) continue;
      const o = OUT[p.side];
      const x = p.x * TILE + 8 + o.x * 8;
      const y = p.y * TILE + 8 + o.y * 8;
      const v = ctx.createRadialGradient(x, y, 0, x, y, 11);
      v.addColorStop(0, `rgba(${glow}, ${0.4 + 0.1 * beat})`);
      v.addColorStop(1, `rgba(${glow}, 0)`);
      ctx.fillStyle = v;
      ctx.fillRect(x - 11, y - 11, 22, 22);
    }
    ctx.globalCompositeOperation = 'source-over';
    // More of them the deeper the waves run, and more as the next one gathers.
    const crowd = Math.min(0.5, 0.04 + g.horde.wave * 0.012 + this.near * 0.16);
    const eye = this.cold > 0.5 ? '#d9c8ff' : '#ffcf6a';
    for (const p of this.planks) {
      const flat = p.side === 'top' || p.side === 'bottom';
      // (each pair looks in for a while, then somewhere else)
      const spell = Math.floor((still ? 0 : time) / 2.3 + hash(p.x, p.y, 31) * 7);
      if (hash(p.x * 9 + p.y, spell, 32) > crowd) continue;
      const blink = !still && (time * 0.9 + hash(p.x, p.y, 33) * 4) % 3.1 < 0.12;
      if (blink) continue;
      const along = 3 + Math.floor(hash(p.x, spell, 34) * 8);
      ctx.fillStyle = eye;
      ctx.globalAlpha = 0.6 + 0.4 * this.near;
      for (const k of [0, 3]) {
        if (flat) ctx.fillRect(p.x * TILE + along + k, p.side === 'top' ? 1 : BH - 2, 1, 1);
        else ctx.fillRect(p.side === 'left' ? 1 : BW - 2, p.y * TILE + along + k, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }
}
