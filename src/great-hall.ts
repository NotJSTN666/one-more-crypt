// The Crypt Hall as a place: one long hall you walk along. The throne stands in the middle with your
// name over it, the heroes' statues either side (the deepest run nearest), the bosses' trophies at one
// end and keepsakes at the other. A lamp only burns over what has been won, and the walls themselves
// grow finer with every Soul Rank. Looks only: what's in a Hall, and how it's earned, is hall.ts's.

import { drawAura } from './aura';
import { companionFrames } from './companion-art';
import { HEROES, HERO_BY_ID, type HeroId } from './content';
import type { EnemyKind } from './game';
import { INK, PIECES, jackRow, type LivePen, type Piece } from './hall-pieces';
import type { HallData } from './hall';
import { heroSprite, type HeroSprite } from './hero';
import { t as tr } from './i18n';
import { LOOK_BY_ID, liveHead, rankFor, rankIndex } from './progression';
import type { RelicId } from './relics';
import { Stage, U, scatter } from './rooms';
import { sprites } from './sprites';
import { calmMotion } from './ui';

/** Saturday, December 26, 2026, midnight Central, with the rest of the new look. */
export const HALL_OPENS = Date.UTC(2026, 11, 26, 6);

let open = false;

/** Whether the new Hall is up. Asked as a screen is drawn, so a page left open changes over too. */
export const greatHallOpen = () => (open ||= Date.now() >= HALL_OPENS);

/** What fits on the stage at once, and the whole hall, in blocks. */
export const VIEW = 180;
export const LONG = 960;
const TALL = 156;
const MID = LONG / 2;
const WALL = 104;
const PLINTH = 108;

/** Where the eight plinths stand, the deepest run first: nearest the throne. */
export const PLINTHS = [-52, 52, -124, 124, -196, 196, -268, 268];
const TROPHIES: { kind: EnemyKind; x: number }[] = [{ kind: 'boss', x: -320 }, { kind: 'abbot', x: -372 }, { kind: 'lich', x: -424 }];
const BANNERS = [{ id: 'feats', x: -464 }, { id: 'combos', x: 464 }] as const;
const SHELF = 330;

/** The places the arrows walk to. */
export const STOPS: { x: number; name: string }[] = [
  { x: -390, name: 'Boss trophies' },
  { x: -160, name: 'Statues' },
  { x: 0, name: 'The throne' },
  { x: 160, name: 'Statues' },
  { x: 390, name: 'Keepsakes' },
];

/** The heroes in the order they stand in: deepest run first, then the ones still to come. */
export const standing = (d: Pick<HallData, 'best'>): HeroId[] =>
  HEROES.map((h, i) => ({ id: h.id, i, floor: d.best[h.id]?.floor ?? 0 }))
    .sort((a, b) => b.floor - a.floor || a.i - b.i)
    .map((h) => h.id);

/** How grand the hall is, 0 (rubble and earth) to 4, from the Soul Rank. */
export const grandeur = (earned: number) => [0, 0, 1, 1, 2, 2, 3, 3, 4][rankIndex(earned)] ?? 4;

/** Something in the hall that can be tapped: a statue, a trophy, a banner, a decoration. */
export interface Spot { id: string; x: number; y: number; w: number; h: number }

export interface Walker { hero: HeroId; look: string; head: string; aura: string; pet: string }

interface Stuff { wall: string[]; joint: string; lit: string; post: string; postLit: string; postDark: string; cap: string; floor: string[]; edge: string; niche: string; trim: string }

const STUFF: Stuff[] = [
  { wall: ['#2c2530', '#332b36', '#27202b'], joint: '#1a141e', lit: '#3d343f', post: '#4a3626', postLit: '#6a4e36', postDark: '#2e2016', cap: '#5a4230', floor: ['#2b2320', '#302725', '#26201d'], edge: '#3a2f2a', niche: '#15101a', trim: '#3a2d22' },
  { wall: ['#332b40', '#3a3149', '#2e2639'], joint: '#1e1728', lit: '#463b56', post: '#52486a', postLit: '#6c6086', postDark: '#372f49', cap: '#6c6086', floor: ['#2e2738', '#342c40', '#292232'], edge: '#463b56', niche: '#171120', trim: '#52486a' },
  { wall: ['#2e2c4a', '#343254', '#2a2843'], joint: '#1a182e', lit: '#454270', post: '#565384', postLit: '#7a76ae', postDark: '#38365c', cap: '#8a7f5a', floor: ['#262540', '#312f50', '#262540'], edge: '#5a5790', niche: '#131222', trim: '#a8864a' },
  { wall: ['#241c2c', '#2a2134', '#201926'], joint: '#120d18', lit: '#3a2f48', post: '#3a2f48', postLit: '#5c4c70', postDark: '#241c2e', cap: '#f2c14e', floor: ['#1f1826', '#342838', '#1f1826'], edge: '#c99a2e', niche: '#0f0a14', trim: '#c99a2e' },
  { wall: ['#4c4760', '#544f6a', '#464159'], joint: '#363048', lit: '#6c6684', post: '#b8ae9c', postLit: '#efe6d4', postDark: '#857b74', cap: '#f2c14e', floor: ['#4a4358', '#625a70', '#4a4358'], edge: '#f2c14e', niche: '#1c1728', trim: '#f2c14e' },
];

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',');

export class GreatHall extends Stage {
  /** The left edge of what's on show, in blocks. */
  cam = MID - VIEW / 2;
  /** What was tapped last, marked with a small arrow. */
  picked = '';
  private d!: HallData;
  private wall: HTMLCanvasElement | null = null;
  private heroes: { id: HeroId; x: number; img: HeroSprite | null; shade: HTMLCanvasElement | null; aura: string; motes: string }[] = [];
  private drawn = '';
  private you: { o: Walker; img: HeroSprite } | null = null;
  private youX = MID - 40;
  private step2 = 0;
  private left = 1;
  private pen: LivePen;
  private at = { x: 0, y: 0 };
  private fresh: Record<string, number> = {};
  private title: { fill: (ctx: CanvasRenderingContext2D, t: number) => { fill: string | CanvasGradient; glow: string }; text: string } | null = null;

  constructor(label: string) {
    super(VIEW, TALL, label);
    this.canvas.classList.add('hall-stage');
    const self = this;
    const X = (x: number) => Math.round(self.at.x + x);
    const Y = (y: number) => Math.round(self.at.y + y);
    this.pen = {
      get t() { return self.time; },
      get calm() { return calmMotion(); },
      p: (x, y, w, h, c) => this.px(X(x), Y(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), c),
      art: (rows, x, y, over) => this.art(rows, X(x), Y(y), over ? { ...INK, ...over } : INK),
      text: (s, x, y, size, c, max) => this.words(this.ctx, s, X(x), Y(y), size, c, max),
      glow: (x, y, r, col, a) => this.glow(X(x), Y(y), r, col, a),
      flame: (x, y, h, w, tones, seed) => this.flame(X(x), Y(y), h, w, tones, seed),
      spark: (x, y, vx, vy, c, life, g = 0, s = 1) => this.bit({ x: X(x), y: Y(y), vx, vy, c, life, g, s }),
    };
  }

  /** Letters in the pixel font, shrunk until they fit. */
  private words(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, c: string | CanvasGradient, max: number, font = 'Silkscreen, ui-monospace, monospace') {
    let px = size * U;
    ctx.textAlign = 'center';
    do ctx.font = `${px}px ${font}`; while (ctx.measureText(s).width > max * U && --px > 6);
    ctx.fillStyle = c;
    ctx.fillText(s, x * U, y * U);
  }

  show(d: HallData, you: Walker, title: GreatHall['title']) {
    const had = this.d && this.d.name === d.name ? new Set(this.d.decor) : null;
    this.d = d;
    this.title = title;
    this.you = { o: you, img: heroSprite(you.hero, {}, [], you.look, liveHead(you.head)) };
    this.heroes = standing(d).map((id, i) => {
      const run = d.best[id];
      const img = run ? heroSprite(id, run.relics, run.log as RelicId[], run.look, run.head ?? '') : null;
      return { id, x: MID + PLINTHS[i], img, shade: img ? null : flat(heroSprite(id, {}, []).white, '#241c30'), aura: run ? d.auras[id] ?? '' : '', motes: run ? LOOK_BY_ID[run.look]?.aura ?? '' : '' };
    });
    // (a tab switched: the same walls)
    const now = JSON.stringify(d);
    if (now !== this.drawn || !this.wall) this.paint();
    this.drawn = now;
    // Something just put up lands with a puff of dust.
    if (had) for (const id of d.decor) if (!had.has(id)) this.fresh[id] = -0.45;
  }

  /** The words on the walls again, once the fonts are in. */
  paint() {
    this.wall = this.bake();
  }

  /** Everything that can be tapped, the smallest first so a cat in front of a throne wins. */
  spots(): Spot[] {
    const d = this.d;
    const at = (id: string, x: number, foot: number, w: number, h: number): Spot => ({ id, x: MID + x, y: foot - h / 2, w, h });
    const has = (p: Piece) => d.decor.includes(p.id);
    const all = [
      ...this.heroes.map((h) => ({ id: `hero:${h.id}`, x: h.x, y: 98, w: 46, h: 64 })),
      ...TROPHIES.map((b) => at(`boss:${b.kind}`, b.x, 82, 46, 66)),
      ...BANNERS.map((b) => at(b.id, b.x, 74, 26, 66)),
      ...PIECES.filter((p) => has(p) && p.h).map((p) => at(`decor:${p.id}`, p.x, p.y, p.w, p.h)),
      ...(d.podiums.some(Boolean) || d.weekly.some(Boolean) ? [at('podiums', SHELF, 56, 50, 26)] : []),
      ...(d.streak.best ? [at('streak', 16, 126, 26, 12)] : []),
      ...(has({ id: 'throne' } as Piece) ? [] : [at('decor:throne', 0, 108, 26, 26)]),
      at('rank', 0, 62, 44, 34),
      ...(this.bare() ? [at('bare', 334, 111, 42, 34), at('bare', 416, 111, 28, 36)] : []),
      ...(d.decor.includes('stockings') ? [at('decor:stockings', 382, 82, 44, 16)] : []),
    ];
    return all.sort((a, b) => a.w * a.h - b.w * b.h);
  }

  /** What's at a point on the stage (0 to 1 across and down), if anything. */
  hit(fx: number, fy: number): Spot | null {
    const x = this.cam + fx * VIEW;
    const y = fy * TALL;
    return this.spots().find((s) => Math.abs(x - s.x) <= Math.max(s.w, 14) / 2 && Math.abs(y - s.y) <= Math.max(s.h, 14) / 2) ?? null;
  }

  /** Where the middle of a decoration is, to walk there. */
  static whereIs(id: string): number {
    const p = PIECES.find((q) => q.id === id);
    return MID + (p && id !== 'braziers' ? p.x : 0);
  }

  // ---------- the parts that never move ----------

  private bake(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = LONG * U;
    c.height = TALL * U;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    const live = this.ctx;
    // (the pen writes to whichever canvas is in hand)
    this.ctx = ctx;
    this.build(ctx);
    this.ctx = live;
    return c;
  }

  private build(ctx: CanvasRenderingContext2D) {
    const d = this.d;
    const g = grandeur(d.earned);
    const s = STUFF[g];
    const accent = rankFor(d.earned).color;
    const p = (x: number, y: number, w: number, h: number, col: string) => this.px(x, y, w, h, col);

    // ---- the wall ----
    p(0, 0, LONG, TALL, s.joint);
    if (g === 0) {
      // rough stones, no two the same
      for (let y = 0, row = 0; y < WALL; row++) {
        const h = 6 + Math.round(scatter(row, 3) * 3);
        for (let x = -Math.round(scatter(row, 1) * 9); x < LONG; ) {
          const w = 7 + Math.round(scatter(x, row) * 9);
          const col = s.wall[Math.floor(scatter(x, row + 9) * 3)];
          p(x, y, w - 1, h - 1, col);
          p(x + 1, y, w - 3, 1, s.lit);
          if (scatter(x + 5, row) > 0.93) p(x + 1, y + h - 3, w - 3, 2, '#2f4030');
          x += w;
        }
        y += h;
      }
    } else {
      const bw = [0, 14, 20, 24, 24][g];
      const bh = [0, 7, 10, 13, 13][g];
      for (let y = 0, row = 0; y < WALL; y += bh, row++) {
        for (let x = row % 2 ? -bw / 2 : 0; x < LONG; x += bw) {
          p(x, y, bw - 1, bh - 1, s.wall[Math.floor(scatter(x, row) * 3)]);
          p(x, y, bw - 1, 1, s.lit);
          if (g === 4 && scatter(x, row + 4) > 0.6) for (let i = 0; i < 6; i++) p(x + 4 + i * 2, y + 3 + Math.round(scatter(x + i, row) * 3) + (i >> 1), 2, 1, 'rgba(242,193,78,0.22)');
          else if (scatter(x + 3, row) > 0.86) p(x + 3, y + 3, 4, 1, s.joint);
        }
      }
    }
    // shade gathers under the roof
    const shade = ctx.createLinearGradient(0, 0, 0, WALL * U);
    shade.addColorStop(0, 'rgba(6,3,10,0.88)');
    shade.addColorStop(0.3, 'rgba(6,3,10,0.3)');
    shade.addColorStop(0.75, 'rgba(6,3,10,0.12)');
    shade.addColorStop(1, 'rgba(6,3,10,0.5)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, LONG * U, WALL * U);
    // beams, or a carved cornice
    p(0, 0, LONG, 5, s.postDark);
    p(0, 4, LONG, 1, s.trim);
    if (g >= 2) for (let x = 0; x < LONG; x += 6) p(x, 6, 3, 2, s.postDark);

    // ---- the floor ----
    if (g === 0) {
      p(0, WALL, LONG, TALL - WALL, s.floor[0]);
      for (let i = 0; i < 1500; i++) p(scatter(i, 1) * LONG, WALL + 2 + scatter(i, 2) * 50, 2 + scatter(i, 3) * 4, 1, s.floor[1 + (i % 2)]);
      for (let i = 0; i < 110; i++) {
        const x = scatter(i, 5) * LONG;
        const y = WALL + 3 + scatter(i, 6) * 46;
        p(x, y, 4, 2, '#453a3c');
        p(x, y, 4, 1, '#5c4e50');
      }
    } else {
      // flagstones that widen toward you
      for (let y = WALL, row = 0, h = 5; y < TALL; y += h, row++, h += 3) {
        const w = 16 + row * 6;
        for (let k = -Math.ceil(MID / w) - 1; k * w < MID + w; k++) {
          const x = MID + k * w + (g === 1 && row % 2 ? w / 2 : 0);
          p(x, y, w - 1, h - 1, g === 1 ? s.floor[Math.floor(scatter(k, row) * 3)] : s.floor[Math.abs(k + row) % 2]);
          p(x, y, w - 1, 1, g === 1 ? '#3f364d' : 'rgba(255,255,255,0.05)');
        }
      }
    }
    p(0, WALL - 4, LONG, 4, s.postDark);
    p(0, WALL - 4, LONG, 1, s.edge);
    p(0, WALL, LONG, 2, 'rgba(0,0,0,0.45)');

    // ---- windows, high in the bays ----
    for (const x of [-232, -160, 160, 232]) this.window(MID + x, g, s, x === -160 && d.decor.includes('greatbell'));

    // ---- a niche for each statue ----
    this.heroes.forEach((h, i) => this.niche(h.x, g, s, Boolean(h.img), i === 0 && Boolean(h.img)));

    // ---- the throne's own wall ----
    this.apse(ctx, g, s, accent);

    // ---- trophies, banners, cups ----
    for (const b of TROPHIES) this.trophy(MID + b.x, b.kind, s);
    this.banner(MID + BANNERS[0].x, '#8a1f2c', '#54101a', String(d.feats), '#f2c14e', ['..g.g..', '.ggggg.', '.gyyyG.', '.gyyyG.', '..gyG..', '...G...', '..GGG..']);
    this.banner(MID + BANNERS[1].x, '#4c2f82', '#2c1a50', String(d.combos), '#c79bff', ['...b...', '..bhb..', '.bhhhb.', 'bhhhhhb', '.bhhhb.', '..bhb..', '...b...']);
    this.cups(MID + SHELF, s);

    // ---- the furniture ----
    if (d.decor.includes('carpet')) this.carpet();
    for (const pc of PIECES) {
      if (!d.decor.includes(pc.id) || !pc.still) continue;
      this.at = { x: MID + pc.x, y: pc.y };
      pc.still(this.pen, { name: d.name || '?', deepest: this.deepest(), raids: d.raids });
    }
    if (this.bare()) this.crates(MID + 340);
    if (d.decor.includes('wreaths')) for (const b of TROPHIES) this.wreath(MID + b.x, 17);
    this.trimmings();
    // the two ends fall away into the dark
    for (const [x0, x1] of [[0, 26], [LONG, LONG - 26]]) {
      const v = ctx.createLinearGradient(x0 * U, 0, x1 * U, 0);
      v.addColorStop(0, 'rgba(4,2,7,0.95)');
      v.addColorStop(1, 'rgba(4,2,7,0)');
      ctx.fillStyle = v;
      ctx.fillRect(Math.min(x0, x1) * U, 0, 26 * U, TALL * U);
    }
  }

  private deepest() {
    return Math.max(0, ...Object.values(this.d.best).map((r) => r?.floor ?? 0));
  }

  /** Nothing put up yet at the far end. */
  private bare() {
    return !PIECES.some((p) => p.x > 300 && p.x < 460 && p.y < 120 && p.h && this.d.decor.includes(p.id));
  }

  /** ...so there's a stack of empty crates there, and a sheet over something. */
  private crates(x: number) {
    const crate = (cx: number, y: number, w: number, h: number) => {
      this.px(cx - 1, y - 1, w + 2, h + 2, '#0d0812');
      this.px(cx, y, w, h, INK.N);
      for (let j = 0; j < h; j += 5) this.px(cx, y + j, w, 4, scatter(cx, j) > 0.5 ? '#6a4630' : '#5e3c28');
      this.px(cx, y, w, 1, INK.m);
      this.px(cx, y, 2, h, INK.n);
      this.px(cx + w - 2, y, 2, h, '#3a2414');
    };
    crate(x - 20, 93, 18, 17);
    crate(x + 1, 95, 16, 15);
    crate(x - 13, 78, 16, 14);
    // under the sheet
    for (let j = 0; j < 34; j++) {
      const w = j < 4 ? 8 + j * 3 : 20 + Math.round(j / 5);
      this.px(x + 76 - w / 2, 77 + j, w, 1, '#a9a3b8');
      this.px(x + 76 + w / 4, 77 + j, w / 4, 1, '#7d768e');
      for (const k of [-0.3, 0.05]) if (j > 5) this.px(x + 76 + w * k + Math.sin(j / 5), 77 + j, 1, 1, '#847d96');
    }
  }

  /** An arch cut into the wall: `w` wide, from `top` to `foot`. */
  private arch(x: number, w: number, top: number, foot: number, c: string, grow = 0) {
    const r = w / 2 + grow;
    for (let y = top - grow; y < foot; y++) {
      const k = y - (top - grow);
      const half = k < r ? Math.round(Math.sqrt(r * r - (r - k - 0.5) ** 2)) : r;
      this.px(x - half, y, half * 2, 1, c);
    }
  }

  private window(x: number, g: number, s: Stuff, belled: boolean) {
    if (belled) return;
    const w = g === 0 ? 10 : 18;
    this.arch(x, w, 22, 66, s.postDark, 3);
    this.arch(x, w, 22, 66, s.post, 2);
    this.arch(x, w, 22, 65, '#10162c');
    for (let y = 26; y < 65; y++) this.px(x - w / 2, y, w, 1, ['#131a34', '#17203f', '#1c284c', '#22315a'][Math.min(3, Math.floor((y - 26) / 10))]);
    for (let i = 0; i < 5; i++) this.px(x - w / 2 + 1 + scatter(i, x) * (w - 2), 28 + scatter(x, i) * 24, 1, 1, '#c9d6ff');
    if (x > MID + 200) {
      this.px(x - 8, 41, 4, 6, '#e8edff');
      this.px(x - 9, 42, 6, 4, '#e8edff');
      this.px(x - 7, 43, 2, 2, '#b9c4e8');
    }
    // bars, or leading
    for (let i = 1; i < 3; i++) this.px(x - w / 2 + Math.round((i * w) / 3), 23, 1, 42, g === 0 ? '#2e2016' : '#0c1020');
    if (g) for (const y of [36, 50]) this.px(x - w / 2, y, w, 1, '#0c1020');
    this.px(x - w / 2 - 4, 65, w + 8, 3, s.post);
    this.px(x - w / 2 - 4, 65, w + 8, 1, s.postLit);
  }

  private niche(x: number, g: number, s: Stuff, lit: boolean, best: boolean) {
    this.arch(x, 42, 42, WALL, s.postDark, 3);
    this.arch(x, 42, 42, WALL, best || g >= 3 ? '#c99a2e' : s.post, 2);
    this.arch(x, 42, 42, WALL, s.niche);
    for (let y = 60; y < WALL; y += 9) for (let k = -21; k < 21; k += 14) this.px(x + k + ((y / 9) % 2 ? 0 : 7), y, 10, 1, 'rgba(255,255,255,0.025)');
    // pillars at its sides
    for (const side of [-1, 1]) {
      const px = x + side * 26 - 3;
      this.px(px - 1, 34, 8, WALL - 34, '#0d0812');
      this.px(px, 34, 6, WALL - 34, s.post);
      this.px(px, 34, 2, WALL - 34, s.postLit);
      this.px(px + 5, 34, 1, WALL - 34, s.postDark);
      if (g >= 2) this.px(px + 3, 40, 1, WALL - 50, s.postDark);
      if (g === 0) for (const y of [44, 70, 92]) this.px(px, y, 6, 1, s.postDark);
      this.px(px - 2, 30, 10, 4, s.cap);
      this.px(px - 2, 30, 10, 1, g >= 3 ? '#fff0b0' : s.postLit);
      this.px(px - 2, WALL - 6, 10, 6, s.postDark);
      this.px(px - 2, WALL - 6, 10, 1, s.postLit);
    }
    // the plinth, with its plate
    const top = PLINTH;
    this.px(x - 22, 128, 44, 2, 'rgba(0,0,0,0.5)');
    this.px(x - 22, top - 1, 44, 5, '#0d0812');
    this.px(x - 21, top, 42, 3, lit ? '#857a96' : '#443b52');
    this.px(x - 21, top, 42, 1, lit ? '#b4aac4' : '#574c68');
    this.px(x - 20, top + 3, 40, 14, '#0d0812');
    this.px(x - 19, top + 3, 38, 14, lit ? '#584e68' : '#332b40');
    this.px(x + 17, top + 3, 2, 14, lit ? '#42394f' : '#2a2335');
    this.px(x - 22, top + 16, 44, 5, '#0d0812');
    this.px(x - 21, top + 17, 42, 3, lit ? '#6a6078' : '#3a3147');
    const id = this.heroes.find((h) => h.x === x)!.id;
    const run = this.d.best[id];
    this.px(x - 16, top + 5, 32, 11, lit ? (best ? '#5a4212' : '#241c30') : '#251e31');
    if (run) this.words(this.ctx, `F${run.floor}`, x, top + 13.5, 8, best ? '#ffd97a' : '#f3ead6', 32);
    this.words(this.ctx, tr(HERO_BY_ID[id].name).replace(/^The /, '').toUpperCase(), x, top + 25, 4, run ? '#c9bfd6' : '#6b6078', 48);
  }

  /** The wall behind the throne: your name in the stone, and a window lit in your rank's colour. */
  private apse(ctx: CanvasRenderingContext2D, g: number, s: Stuff, accent: string) {
    const x = MID;
    this.arch(x, 40, 40, 92, '#0d0812', 4);
    this.arch(x, 40, 40, 92, s.post, 3);
    this.arch(x, 40, 40, 92, g >= 2 ? '#c99a2e' : s.postLit, 1);
    this.arch(x, 40, 40, 91, '#0b0f1e');
    // panes: the finer the hall, the more colour in the glass
    const [r, gg, b] = rgb(accent).split(',').map(Number);
    for (let y = 40; y < 91; y += 1) {
      const k = y - 40;
      const half = k < 20 ? Math.round(Math.sqrt(400 - (20 - k - 0.5) ** 2)) : 20;
      for (let dx = -half; dx < half; dx += 1) {
        const ring = Math.hypot(dx, y - 60);
        const cell = Math.floor((Math.atan2(y - 60, dx) / Math.PI) * (4 + g * 2) + 20) + Math.floor(ring / 6);
        const v = [0.2, 0.3, 0.42, 0.52, 0.66][g] * (0.55 + 0.6 * scatter(cell, Math.floor(ring / 6)));
        const edge = Math.floor(ring / 6) !== Math.floor((ring + 1) / 6);
        this.px(x + dx, y, 1, 1, edge ? '#0b0f1e' : `rgb(${Math.round(14 + r * v)},${Math.round(16 + gg * v)},${Math.round(34 + b * v)})`);
      }
    }
    // the skull in the glass
    this.art(['..aaaaaaa..', '.aaaaaaaaa.', 'aaaaaaaaaaa', 'aa..aaa..aa', 'aa..aaa..aa', 'aaaaa.aaaaa', '.aaaaaaaaa.', '..a.a.a.a..', '..a.a.a.a..'], x - 5, 52, { a: g ? accent : '#4a4458' }, ctx);
    // a dais of three steps
    [[34, 4, 3], [30, 0, 4]].forEach(([half, y, h]) => {
      this.px(x - half - 1, WALL + y - 1, half * 2 + 2, h + 2, '#0d0812');
      this.px(x - half, WALL + y, half * 2, h, g >= 3 ? '#4a3c58' : s.post);
      this.px(x - half, WALL + y, half * 2, 1, g >= 3 ? '#f2c14e' : s.postLit);
    });
    if (!this.d.decor.includes('throne')) {
      // a plain stone seat, until there's a better one
      this.px(x - 11, 81, 22, 27, '#0d0812');
      this.px(x - 10, 82, 20, 26, '#544a66');
      this.px(x - 10, 82, 20, 1, '#857a96');
      this.px(x - 7, 85, 14, 12, '#3a3148');
      this.px(x - 10, 97, 20, 3, '#6c6086');
      this.px(x + 8, 83, 2, 25, '#3a3148');
    }
    // the name, on a carved lintel
    const w = 150;
    this.px(x - w / 2 - 1, 7, w + 2, 20, '#0d0812');
    this.px(x - w / 2, 8, w, 18, g >= 3 ? '#1c1424' : s.postDark);
    this.px(x - w / 2, 8, w, 1, g >= 2 ? '#f2c14e' : s.postLit);
    this.px(x - w / 2, 25, w, 1, g >= 2 ? '#a8762a' : s.post);
    for (const side of [-1, 1]) this.art(['.a.', 'aba', '.a.'], x + side * (w / 2 - 5) - 1, 15, { a: g >= 2 ? '#f2c14e' : s.postLit, b: accent }, ctx);
    ctx.shadowColor = 'rgba(210,58,70,0.7)';
    ctx.shadowBlur = 10;
    this.words(ctx, this.d.name || 'Nameless', x, 23, 17, '#e8505c', w - 20, '"Pirata One", Georgia, serif');
    ctx.shadowBlur = 0;
  }

  private trophy(x: number, kind: EnemyKind, s: Stuff) {
    const kills = this.d.bestiary[kind] ?? 0;
    const won = kills > 0 || Boolean(this.d.bossFeats[kind]);
    const p = (dx: number, y: number, w: number, h: number, c: string) => this.px(x + dx, y, w, h, c);
    p(-23, 21, 46, 46, '#0d0812');
    p(-22, 22, 44, 44, won ? '#a8762a' : '#3a3147');
    p(-22, 22, 44, 1, won ? '#fff0b0' : '#574c68');
    p(-22, 22, 1, 44, won ? '#f2c14e' : '#4a4058');
    p(20, 23, 2, 43, won ? '#6e4418' : '#2a2335');
    p(-19, 25, 38, 38, won ? '#2b1f36' : '#16101e');
    for (const [cx, cy] of [[-22, 22], [18, 22], [-22, 62], [18, 62]]) p(cx, cy, 4, 4, won ? '#f2c14e' : '#4a4058');
    const img = sprites()[kind];
    this.ctx.drawImage(won ? img.normal : flat(img.white, '#05030a'), (x - 18) * U, 26 * U, 36 * U, 36 * U);
    p(-17, 68, 34, 11, '#0d0812');
    p(-16, 69, 32, 9, won ? '#c99a2e' : '#2f2838');
    p(-16, 69, 32, 1, won ? '#ffe08a' : '#443b52');
    if (won && kills) this.words(this.ctx, `×${kills}`, x, 76.5, 8, '#1a0f08', 30);
    else this.words(this.ctx, tr(won ? 'SLAIN' : 'UNSLAIN'), x, 75.5, 4, won ? '#1a0f08' : '#8f849e', 30);
    // the hook its lamp hangs from
    p(-1, 9, 2, 5, s.postLit);
  }

  private banner(x: number, cloth: string, dark: string, n: string, ink: string, mark: string[]) {
    this.px(x - 13, 10, 26, 2, INK.n);
    this.px(x - 13, 10, 26, 1, INK.m);
    for (let j = 0; j < 58; j++) {
      const cut = Math.max(0, j - 48);
      this.px(x - 11, 12 + j, 22, 1, cloth);
      this.px(x + 5, 12 + j, 6, 1, dark);
      this.px(x - 11, 12 + j, 1, 1, '#f2c14e');
      this.px(x + 10, 12 + j, 1, 1, '#a8762a');
      if (cut) this.px(x - cut, 12 + j, cut * 2, 1, '#120c18');
    }
    this.art(mark, x - 3, 17, { ...INK, g: ink, G: INK.G, b: ink });
    this.words(this.ctx, n, x, 42, 12, '#fff0b0', 20);
  }

  /** Cups for finishing in the top three: the Daily's above, the week's Endless below. */
  private cups(x: number, s: Stuff) {
    const { podiums, weekly } = this.d;
    const rows = [podiums, weekly].filter((r) => r.some(Boolean));
    if (!rows.length) return;
    rows.forEach((r, j) => {
      const y = 34 + j * 20;
      this.px(x - 25, y, 50, 3, '#0d0812');
      this.px(x - 24, y, 48, 2, s.post === '#4a3626' ? INK.n : '#8a5a34');
      this.px(x - 24, y, 48, 1, INK.m);
      r.forEach((n, i) => {
        if (!n) return;
        const cx = x - 16 + i * 16;
        const [a, b, c] = [['#f2c14e', '#fff0b0', '#a8762a'], ['#c9d1e0', '#ffffff', '#7a8398'], ['#c98a52', '#f0bf8c', '#7e4e28']][i];
        this.art(['.kkkkkkk.', 'kbaaaaack', 'kabaaacak', '.kbaaack.', '..kaack..', '...kak...', '..kaack..', '.kkkkkkk.'], cx - 6, y - 8, { k: '#0d0812', a, b, c }, this.ctx);
        this.words(this.ctx, String(n), cx + 6, y - 1, 6, a, 9);
      });
    });
  }

  private carpet() {
    this.px(0, 134, LONG, 20, '#0d0812');
    this.px(0, 135, LONG, 18, '#8a1c2a');
    this.px(0, 136, LONG, 1, '#f2c14e');
    this.px(0, 151, LONG, 1, '#c99a2e');
    this.px(0, 135, LONG, 1, '#b0303e');
    for (let x = 6; x < LONG; x += 16) this.art(['..a..', '.a.a.', 'a.b.a', '.a.a.', '..a..'], x, 141, { a: '#c99a2e', b: '#f2c14e' }, this.ctx);
    // and up the steps to the throne
    this.px(MID - 11, WALL + 1, 22, 33, '#0d0812');
    this.px(MID - 10, WALL + 1, 20, 34, '#8a1c2a');
    this.px(MID - 9, WALL + 1, 1, 34, '#c99a2e');
    this.px(MID + 8, WALL + 1, 1, 34, '#c99a2e');
    this.px(MID - 10, WALL + 7, 20, 1, '#5e101c');
  }

  private wreath(x: number, y: number) {
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      this.px(x + Math.cos(a) * 7 - 1, y + Math.sin(a) * 6 - 1, 3, 3, i % 3 ? '#2f6b3c' : '#5a9a4e');
    }
    for (let i = 0; i < 6; i++) this.px(x + Math.cos(i * 1.05) * 7, y + Math.sin(i * 1.05) * 6, 1, 1, '#ff5a66');
    this.art(['rr.rr', 'rrrrr', '.rRr.', 'rr.rr'], x - 2, y + 5, INK);
  }

  /** Garlands along the cornice: what doesn't move of them. */
  private trimmings() {
    const has = (id: string) => this.d.decor.includes(id);
    const name = (x: number) => Math.abs(x - MID) < 78;
    const sag = (x: number, span: number, deep: number) => 8 + Math.round(deep * Math.sin(((x % span) / span) * Math.PI));
    if (has('garland')) {
      for (let x = 0; x < LONG; x++) if (!name(x)) this.px(x, sag(x, 48, 5), 1, 1, '#3a2414');
      for (let x = 4; x < LONG; x += 8) {
        if (name(x + 2)) continue;
        const y = sag(x + 2, 48, 5) + 1;
        const c = (x / 8) % 2 > 1 ? '#7a4fc0' : '#e8782a';
        for (let j = 0; j < 5; j++) this.px(x + Math.floor(j / 2), y + j, 5 - Math.floor(j / 2) * 2, 1, j ? c : 'rgba(255,255,255,0.5)');
      }
    }
    if (has('leafgarland')) {
      for (let x = 0; x < LONG; x += 3) {
        if (name(x)) continue;
        const y = sag(x, 60, 7) + Math.round(scatter(x, 2) * 3);
        const c = ['#e67e22', '#c0392b', '#ffd23f', '#a8581f'][Math.floor(scatter(x, 7) * 4)];
        this.px(x, y, 3, 2, c);
        this.px(x + 1, y - 1, 1, 4, c);
      }
    }
    if (has('icicles')) {
      for (let x = 2; x < LONG; x += 5) {
        if (name(x)) continue;
        const h = 4 + Math.round(scatter(x, 11) * 11);
        for (let j = 0; j < h; j++) this.px(x, 5 + j, j > h * 0.6 ? 1 : j > h * 0.25 ? 2 : 3, 1, j < 2 ? '#e8f4ff' : j > h * 0.7 ? '#8fc4f0' : '#b9dcf8');
      }
    }
    if (has('cobwebs')) {
      for (const [x, dir] of [...PLINTHS.flatMap((q) => [[MID + q - 19, 1], [MID + q + 19, -1]]), [MID - 24, 1], [MID + 24, -1]] as [number, number][]) {
        if (scatter(x, 1) < 0.35) continue;
        const y = 58;
        for (let i = 0; i < 12; i++) {
          this.px(x + dir * i, y - 4, 1, 1, 'rgba(230,230,245,0.4)');
          this.px(x + dir * Math.round(i * 0.7), y - 4 + Math.round(i * 0.7), 1, 1, 'rgba(230,230,245,0.45)');
          this.px(x, y - 4 + i, 1, 1, 'rgba(230,230,245,0.4)');
          if (i % 4 === 3) for (let k = 0; k <= i; k++) this.px(x + dir * (i - k), y - 4 + k - Math.round(Math.sin((k / i) * Math.PI) * 1.5), 1, 1, 'rgba(230,230,245,0.35)');
        }
      }
    }
  }

  // ---------- the parts that do ----------

  protected draw(dt: number, calm: boolean) {
    const { ctx, d } = this;
    const cam = Math.round(this.cam * U) / U;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.wall!, cam * U, 0, VIEW * U, TALL * U, 0, 0, VIEW * U, TALL * U);
    ctx.setTransform(1, 0, 0, 1, -cam * U, 0);
    const seen = (x: number, r: number) => x + r > cam && x - r < cam + VIEW;
    const has = (id: string) => d.decor.includes(id);
    const t = this.time;
    const g = grandeur(d.earned);
    const s = STUFF[g];
    const accent = rgb(rankFor(d.earned).color);

    // moonlight falling in through the high windows
    for (const x of [-232, -160, 160, 232]) if (seen(MID + x, 60) && !(x === -160 && has('greatbell'))) this.beam(MID + x, 30, 18, 'rgba(120,150,230,0.10)', x > 0 ? -16 : 16);
    if (seen(MID, 60)) {
      const k = 0.9 + 0.1 * Math.sin(t * 0.9);
      this.beam(MID, 50, 40, `rgba(${accent},${(0.05 + g * 0.022) * k})`, 0);
      this.glow(MID, 60, 38, accent, (0.07 + g * 0.045) * k);
    }

    // lamps: only over what has been won
    this.heroes.forEach((h, i) => {
      if (!seen(h.x, 60)) return;
      this.lamp(h.x, 47, Boolean(h.img), i, s, h.img && i === 0 ? 1.25 : 1);
    });
    for (const [i, b] of TROPHIES.entries()) if (seen(MID + b.x, 60)) this.lamp(MID + b.x, 14, Boolean(d.bestiary[b.kind] || d.bossFeats[b.kind]), i + 9, s, 0.55);
    // torches in the bays without a window
    for (const x of [-88, 88]) if (seen(MID + x, 50)) this.torch(MID + x, 66, x, s);
    for (const [x, y] of [[-398, 71], [-346, 71], [442, 58]]) if (seen(MID + x, 50)) this.torch(MID + x, y, x, s);

    // furniture with something moving in it
    for (const pc of PIECES) {
      if (!pc.live || !has(pc.id) || !seen(MID + pc.x, 60)) continue;
      this.at = { x: MID + pc.x, y: pc.y };
      pc.live(this.pen, { name: d.name, deepest: 0, raids: d.raids });
    }

    // ---- the statues ----
    for (const h of this.heroes) {
      if (!seen(h.x, 40)) continue;
      const size = 36 * U;
      if (!h.img) {
        ctx.drawImage(h.shade!, h.x * U - size / 2, PLINTH * U - size, size, size);
        continue;
      }
      drawAura(ctx, h.aura, h.x * U, PLINTH * U, size, t, 'back');
      ctx.drawImage(h.img.normal, h.x * U - size / 2, PLINTH * U - size, size, size);
      drawAura(ctx, h.aura, h.x * U, PLINTH * U, size, t, 'front');
      if (h.motes && !h.aura) {
        for (let i = 0; i < 6; i++) {
          const k = (t * 0.25 + i / 6) % 1;
          ctx.globalAlpha = Math.sin(k * Math.PI) * 0.8;
          this.px(h.x - 16 + ((i * 13) % 32), PLINTH - 2 - k * 38, 1, 1, h.motes);
        }
        ctx.globalAlpha = 1;
      }
    }

    // ---- the title, under the name ----
    if (this.title && seen(MID, 90)) {
      const { fill, glow } = this.title.fill(ctx, t);
      // on a small plate of its own, hung from the lintel
      ctx.font = `${6 * U}px Silkscreen, ui-monospace, monospace`;
      const w = Math.ceil(Math.min(136, ctx.measureText(this.title.text).width / U)) + 12;
      this.px(MID - w / 2 - 1, 27, w + 2, 12, '#0d0812');
      this.px(MID - w / 2, 27, w, 11, '#1c1424');
      this.px(MID - w / 2, 37, w, 1, s.trim);
      if (glow) {
        ctx.shadowColor = glow;
        ctx.shadowBlur = 8;
      }
      this.words(ctx, this.title.text, MID, 34.5, 6, fill, 136);
      ctx.shadowBlur = 0;
    }
    if (d.streak.best && seen(MID, 40)) this.candles();
    this.festive(t, seen, has);

    // ---- you, walking it ----
    this.walk(dt, calm, cam, g);
    if (has('jacks')) for (let x = -468, i = 0; x <= 468; x += 52, i++) if (seen(MID + x, 20)) {
      this.at = { x: 0, y: 155 };
      jackRow(this.pen, MID + x, i);
    }
    this.air(t, cam, has, dt, calm);
    this.settle(dt, calm);
    this.mark(t, calm);
  }

  private beam(x: number, top: number, w: number, c: string, lean: number) {
    const { ctx } = this;
    const v = ctx.createLinearGradient(0, top * U, 0, 128 * U);
    v.addColorStop(0, c);
    v.addColorStop(1, c.replace(/[\d.]+\)$/, '0)'));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = v;
    ctx.beginPath();
    ctx.moveTo((x - w / 2) * U, top * U);
    ctx.lineTo((x + w / 2) * U, top * U);
    ctx.lineTo((x + w * 0.9 + lean) * U, 128 * U);
    ctx.lineTo((x - w * 0.9 + lean) * U, 128 * U);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  /** A small lantern on a hook. Cold and dark until there's something under it. */
  private lamp(x: number, y: number, lit: boolean, seed: number, s: Stuff, strength: number) {
    this.px(x, y - 5, 1, 4, s.postLit);
    this.px(x - 3, y - 1, 7, 1, '#0d0812');
    this.px(x - 2, y - 1, 5, 1, lit ? '#f2c14e' : '#4a4058');
    this.px(x - 3, y, 7, 6, '#0d0812');
    this.px(x - 2, y, 5, 5, lit ? '#ffd97a' : '#1d1726');
    if (!lit) return void this.px(x - 1, y, 1, 5, '#2f2740');
    this.px(x - 1, y + 1, 3, 3, '#fff6d8');
    const k = 0.92 + 0.08 * Math.sin(this.time * 5 + seed * 2) * Math.sin(this.time * 2.3 + seed);
    this.glow(x, y + 4, 34 * k, '255,200,110', 0.34 * strength);
    this.beam(x + 0.5, y + 5, 16, `rgba(255,205,130,${0.2 * strength * k})`, 0);
  }

  private torch(x: number, y: number, seed: number, s: Stuff) {
    this.px(x - 2, y, 4, 8, '#0d0812');
    this.px(x - 1, y, 2, 8, s.post === '#4a3626' ? INK.n : INK.i);
    this.px(x - 3, y - 1, 6, 2, INK.I);
    this.flame(x, y - 2, 8, 5, undefined, seed);
    this.glow(x, y - 5, 38 * (0.92 + 0.08 * Math.sin(this.time * 7 + seed)), '255,150,62', 0.36);
  }

  /** A candle on the dais for every day of the streak. Blown out when it ends, bar the best of them. */
  private candles() {
    const { current, best } = this.d.streak;
    const n = Math.min(12, Math.max(current, best));
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const x = MID + side * (9 + Math.floor(i / 2) * 4) + (side > 0 ? 3 : 0);
      const h = 3 + Math.round(scatter(i, 4) * 3);
      const y = i % 4 < 2 ? 113 : 116;
      this.px(x - 1, y - h, 2, h, INK.w);
      this.px(x, y - h, 1, h, INK.W);
      if (i < current) this.flame(x, y - h - 1, 3, 2, current >= 30 ? ['#3f7fe0', '#8fd0ff', '#ffffff'] : undefined, i * 3);
    }
    if (current) this.glow(MID, 112, 30, current >= 30 ? '110,170,255' : '255,180,90', 0.12 + 0.02 * Math.min(8, current));
  }

  /** Lights along the cornice, and a spider that comes down to look. */
  private festive(t: number, seen: (x: number, r: number) => boolean, has: (id: string) => boolean) {
    if (has('stringlights')) {
      for (let x = 0; x < LONG; x += 6) {
        if (!seen(x, 8) || Math.abs(x + 3 - MID) < 80) continue;
        const y = 7 + Math.round(5 * Math.sin(((x % 54) / 54) * Math.PI));
        const c = ['#ff5a66', '#ffd23f', '#6fe07a', '#6fe3ff', '#c79bff'][(x / 6) % 5];
        const lit = calmMotion() || Math.sin(t * 2.2 + x) > -0.3;
        this.px(x, y, 6, 1, '#23402c');
        this.px(x + 2, y + 1, 2, 2, lit ? c : '#33283c');
        if (lit && x % 18 === 0) this.glow(x + 3, y + 2, 12, rgb(c), 0.35);
      }
    }
    if (has('cobwebs') && seen(MID + 106, 30)) {
      const y = 40 + Math.round(12 * (0.5 + 0.5 * Math.sin(t * 0.5)));
      this.px(MID + 106, 8, 1, y - 8, 'rgba(230,230,245,0.4)');
      this.art(['k.k.k', '.kkk.', 'kkrkk', '.kkk.', 'k.k.k'], MID + 104, y, { k: '#2a2036', r: '#c9303c' });
    }
  }

  private walk(dt: number, calm: boolean, cam: number, g: number) {
    if (!this.you) return;
    const { ctx } = this;
    const { o, img } = this.you;
    const goal = Math.max(24, Math.min(LONG - 24, cam + VIEW / 2));
    const gap = goal - this.youX;
    // Left behind by a long swipe, they come in at the edge of the picture instead.
    if (Math.abs(gap) > VIEW / 2 + 16) this.youX = goal - Math.sign(gap) * (VIEW / 2 + 14);
    const move = calm ? gap : Math.sign(gap) * Math.min(Math.abs(gap), dt * Math.max(34, Math.abs(gap) * 3.4));
    const going = !calm && Math.abs(gap) > 0.6;
    this.youX += move;
    if (Math.abs(gap) > 2) this.left = Math.sign(gap);
    this.step2 += going ? dt * 7 : 0;
    const size = 24 * U;
    const feet = 146 * U;
    const x = Math.round(this.youX * U);
    const body = going ? img.pose(Math.floor(this.step2) % 2 ? 'a' : 'b').normal : img.normal;
    const bob = !going && !calm && Math.sin(this.time * 2.2) > 0.3 ? 1 : 0;
    ctx.globalAlpha = 0.45;
    this.px(this.youX - 8, 145, 16, 2, '#000');
    ctx.globalAlpha = 1;
    const put = (im: HTMLCanvasElement, cx: number, foot: number, flip: boolean, s: number, lift = 0) => {
      ctx.save();
      ctx.translate(Math.round(cx), foot);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(im, -s / 2, -s - lift, s, s + lift);
      ctx.restore();
    };
    if (o.pet) {
      const { frames } = companionFrames(o.pet);
      put(frames[Math.floor(this.time * (going ? 6 : 2.2)) % frames.length].normal, x - this.left * 21 * U, feet, this.left < 0, 18 * U);
    }
    // a polished floor gives them back
    if (g >= 3 && !this.d.decor.includes('carpet')) {
      ctx.globalAlpha = 0.16;
      ctx.save();
      ctx.translate(0, feet * 2);
      ctx.scale(1, -1);
      put(body, x, feet, this.left < 0, size);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    drawAura(ctx, o.aura, x, feet, size, this.time, 'back', o.head);
    put(body, x, feet, this.left < 0, size, bob);
    drawAura(ctx, o.aura, x, feet, size, this.time, 'front', o.head);
  }

  private air(t: number, cam: number, has: (id: string) => boolean, dt: number, calm: boolean) {
    const { ctx } = this;
    if (has('bats')) {
      for (let i = 0; i < 6; i++) {
        const x = cam - 14 + ((t * (22 + i * 5) + i * 47) % (VIEW + 28));
        const y = 24 + i * 9 + Math.sin(t * 2 + i * 2) * 7;
        const up = Math.sin(t * 14 + i) > 0;
        this.art(up ? ['k.....k', 'kk.k.kk', '.kkkkk.', '..kkk..'] : ['..k.k..', '.kkkkk.', 'kkkkkkk', 'k..k..k'], x, y, { k: '#0c0712' });
        this.px(x + 3, y + 1, 1, 1, '#ff5a66');
      }
    }
    if (has('ghosts')) {
      for (let i = 0; i < 2; i++) {
        const x = ((t * (7 + i * 3) + i * 90 + 40) % (VIEW + 40)) - 20 + cam;
        const y = 62 + i * 26 + Math.sin(t * 1.1 + i * 2) * 5;
        ctx.globalAlpha = 0.42;
        const hem = Math.floor(t * 4 + i) % 2 ? 'hh.hhh.hh.' : '.hhh.hh.hh';
        this.art(['...hhhh...', '..hhhhhh..', '.hhhhhhhh.', '.hkkhhkkh.', '.hkkhhkkh.', '.hhhhhhhh.', '.hhhkkhhh.', 'hhhhhhhhhh', 'hhhhhhhhhh', hem], x, y, { h: '#cfe4ff', k: '#1a2340' });
        ctx.globalAlpha = 1;
        this.glow(x + 5, y + 5, 16, '150,190,255', 0.14);
      }
    }
    if (has('hallsnow')) {
      for (let i = 0; i < 46; i++) {
        const y = (t * (9 + (i % 5) * 3) + scatter(i, 3) * TALL) % TALL;
        const x = cam + ((((scatter(i, 8) * VIEW * 2 + Math.sin(t * 0.7 + i) * 6 - cam * (0.6 + (i % 3) * 0.2)) % VIEW) + VIEW) % VIEW);
        this.px(x, y, i % 4 ? 1 : 2, i % 4 ? 1 : 2, i % 3 ? 'rgba(228,240,255,0.75)' : '#ffffff');
      }
    }
    // dust in the lamplight
    if (!calm && !has('hallsnow') && Math.random() < dt * 5) this.bit({ x: cam + Math.random() * VIEW, y: 40 + Math.random() * 70, vx: (Math.random() - 0.5) * 3, vy: 2, c: 'rgba(255,225,170,0.5)', life: 3 });
  }

  /** Something you've just put up settles in its place. */
  private settle(dt: number, calm: boolean) {
    for (const id of Object.keys(this.fresh)) {
      const was = this.fresh[id];
      this.fresh[id] += dt;
      if (calm || this.fresh[id] > 0.9) {
        delete this.fresh[id];
        continue;
      }
      for (const pc of PIECES) {
        if (pc.id !== id) continue;
        const x = MID + pc.x;
        if (this.fresh[id] < 0) continue;
        if (was < 0) for (let i = 0; i < 22; i++) this.bit({ x: x + (Math.random() - 0.5) * pc.w, y: pc.y - 1, vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 20, g: 20, c: Math.random() < 0.5 ? '#c9bfd6' : '#8a7f9a', life: 0.8, s: 2 });
        this.glow(x, pc.y - Math.max(10, pc.h / 2), Math.max(24, pc.h * 0.8), '255,230,170', 0.8 * (1 - this.fresh[id] / 0.9));
      }
    }
  }

  private mark(t: number, calm: boolean) {
    if (!this.picked) return;
    const s = this.spots().find((q) => q.id === this.picked);
    if (!s) return;
    const y = (s.id === 'rank' ? 40 : Math.max(3, s.y - s.h / 2 - 7)) + (calm ? 0 : Math.round(Math.sin(t * 5)));
    this.art(['kkkkkkkkk', 'kgggggggk', '.kgggggk.', '..kgggk..', '...kgk...', '....k....'], s.x - 4, y, { k: '#0d0812', g: '#f2c14e' });
  }

  // ---------- the picture to save ----------

  /** The whole hall on one card: the throne above, then the two wings. */
  picture(): HTMLCanvasElement {
    const cam = this.cam;
    const time = this.time;
    const you = this.you;
    this.you = null;
    this.picked = '';
    this.time = 1.3;
    const strip = document.createElement('canvas');
    strip.width = LONG * U;
    strip.height = TALL * U;
    const sc = strip.getContext('2d')!;
    for (let x = 0; x < LONG; x += VIEW) {
      this.cam = Math.min(x, LONG - VIEW);
      this.draw(0, true);
      sc.drawImage(this.canvas, this.cam * U, 0);
    }
    this.cam = cam;
    this.time = time;
    this.you = you;
    const wing = (LONG - 286) / 2;
    const c = document.createElement('canvas');
    c.width = wing * 3;
    c.height = TALL * 3 * 3 + 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#0a0610';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.imageSmoothingEnabled = false;
    const put = (from: number, w: number, dx: number, dy: number) => ctx.drawImage(strip, from * U, 0, w * U, TALL * U, dx, dy, w * 3, TALL * 3);
    const mid = 286;
    // stone at either side of the throne, so the three rows are one building
    const side = (c.width - mid * 3) / 2;
    put(wing - side / 3, side / 3, 0, 0);
    put(wing + mid, side / 3, c.width - side, 0);
    ctx.fillStyle = 'rgba(6,3,10,0.72)';
    ctx.fillRect(0, 0, side, TALL * 3);
    ctx.fillRect(c.width - side, 0, side, TALL * 3);
    put(wing, mid, side, 0);
    put(0, wing, 0, TALL * 3);
    put(wing + mid, wing, 0, TALL * 6);
    ctx.fillStyle = '#c99a2e';
    for (const y of [TALL * 3, TALL * 6, TALL * 9]) ctx.fillRect(0, y - 2, c.width, 4);
    return c;
  }
}

/** A sprite in one flat colour, for what isn't earned yet. */
function flat(img: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}
