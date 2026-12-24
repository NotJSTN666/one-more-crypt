// This week's grave, open: its owner laid out in it, and round them the six things they were buried
// with. What you've dug up lies where it was; the rest is still under earth. You stand over it with
// the spade, in whatever the set has earned you. goods-ui.ts does the card and the taps.

import { grow } from './belfry-scene';
import { heroSprite } from './hero';
import type { GoodsSet } from './goods';
import { iconCanvas } from './relic-icons';
import { Stage, U, scatter } from './rooms';

export const GW = 180;
export const GH = 156;
/** Where each of the six lies, in the order the set lists them. */
export const SPOTS = [[52, 74], [90, 71], [128, 74], [52, 126], [90, 129], [128, 126]] as const;

interface Theme { cloth: string; cloth2: string; edge: string; mark: string[] }
const THEMES: Record<string, Theme> = {
  captain: { cloth: '#1e4a5a', cloth2: '#255867', edge: '#8a6a40', mark: ['...##...', '..#..#..', '...##...', '.######.', '...##...', '#..##..#', '##.##.##', '.######.', '...##...'] },
  jester: { cloth: '#4d1f5e', cloth2: '#6e3a4e', edge: '#7a4a8a', mark: ['#..##..#', '##.##.##', '.######.', '.#.##.#.', '.######.', '.#.##.#.', '.##..##.', '..####..'] },
  clockmaker: { cloth: '#4c3a24', cloth2: '#594429', edge: '#a87c34', mark: ['...##...', '.#.##.#.', '..####..', '##....##', '##....##', '..####..', '.#.##.#.', '...##...'] },
};
const PLAIN: Theme = { cloth: '#4a3a52', cloth2: '#544260', edge: '#7a6a88', mark: ['...##...', '...##...', '.######.', '.######.', '...##...', '...##...', '...##...', '...##...'] };

type Paint = (x: number, y: number, w: number, h: number, c: string) => void;

export interface GraveView {
  set: GoodsSet;
  /** Which of the six have been found. */
  have: boolean[];
  hero: { id: Parameters<typeof heroSprite>[0]; look: string; head: string };
}

export class Grave extends Stage {
  private back: HTMLCanvasElement | null = null;
  private key = '';
  private view!: GraveView;
  private you: HTMLCanvasElement | null = null;
  private owner: HTMLCanvasElement | null = null;
  private icons: (HTMLCanvasElement | null)[] = [];
  /** The piece in hand (its place in the set), or -1. */
  picked = -1;

  constructor() {
    super(GW, GH, "This week's grave");
    this.canvas.classList.add('grave-stage');
  }

  show(v: GraveView) {
    this.view = v;
    if (this.key !== v.set.id) {
      this.key = v.set.id;
      this.picked = -1;
      this.icons = [];
      this.back = this.still((p, ctx) => this.yard(p, ctx, v.set));
      this.owner = grow(heroSprite('knight', {}, [], v.set.look, v.set.head).normal);
    }
    this.you = grow(heroSprite(v.hero.id, {}, [], v.hero.look, v.hero.head).normal);
  }

  private yard(p: Paint, ctx: CanvasRenderingContext2D, set: GoodsSet) {
    const th = THEMES[set.id] ?? PLAIN;
    // night over the yard
    const sky = ['#090d20', '#0e1530', '#161f42', '#202b54'];
    for (let y = 0; y < 36; y++) for (let x = 0; x < GW; x += 2) p(x, y, 2, 1, sky[Math.min(3, Math.floor((y / 36) * 3.4 + ((x / 2 + y) % 2 ? 0.3 : 0)))]);
    for (let i = 0; i < 36; i++) p(scatter(i, 1) * GW, scatter(i, 2) * 26, 1, 1, i % 5 ? 'rgba(200,215,255,0.5)' : '#ffffff');
    this.glow(28, 14, 30, '150,180,255', 0.45, ctx);
    for (let y = -7; y <= 7; y++) { const w = Math.round(Math.sqrt(49 - y * y)); p(28 - w, 14 + y, w * 2, 1, y > 2 ? '#ccd6f2' : '#eef2ff'); }
    // the others, further off, and a bare tree
    for (const [x, y, w] of [[54, 27, 8], [66, 29, 6], [122, 28, 7], [172, 27, 8], [8, 29, 7]]) { p(x, y, w, 12, '#1d2440'); p(x + 1, y - 1, w - 2, 1, '#2c3558'); }
    for (let i = 0; i < 26; i++) p(140 + Math.sin(i * 0.2) * 1.5, 36 - i, 2, 1, '#0d1122');
    for (const [dx, y, n] of [[1, 20, 8], [-1, 17, 9], [1, 12, 6], [-1, 24, 6]]) for (let i = 0; i < n; i++) p(141 + dx * i, y - i * 0.7, 1, 1, '#0d1122');
    // turf
    for (let y = 36; y < GH; y++) p(0, y, GW, 1, y < 40 ? '#24382c' : '#1d2e26');
    for (let i = 0; i < 300; i++) p(scatter(i, 5) * GW, 37 + scatter(i, 6) * (GH - 38), 1, 1 + scatter(i, 7) * 2, i % 3 ? '#2d4535' : '#16241e');
    // the headstone, with whoever they were on it
    for (let y = 0; y < 38; y++) {
      const half = y < 10 ? Math.round(Math.sqrt(Math.max(0, 100 - (10 - y) ** 2)) * 0.9) + 9 : 18;
      p(90 - half, 10 + y, half * 2, 1, '#7a748c');
      p(90 - half, 10 + y, 2, 1, '#a39cb4');
      p(90 + half - 3, 10 + y, 3, 1, '#4c465c');
    }
    for (let i = 0; i < 22; i++) p(74 + scatter(i, 9) * 30, 14 + scatter(i, 10) * 32, 2 + scatter(i, 11) * 4, 1, i % 2 ? '#8b849c' : '#665f78');
    th.mark.forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') { p(82 + i * 2, 18 + j * 2, 2, 2, '#3a3448'); p(82 + i * 2, 18 + j * 2, 2, 1, set.tint); } }));
    p(68, 46, 44, 4, '#5c566c'); p(68, 46, 44, 1, '#8b849c');
    // what came out of the hole
    for (let i = 0; i < 90; i++) { const a = scatter(i, 14); const h = 18 * (1 - Math.abs(a - 0.5) * 1.9); p(2 + a * 44, 50 - scatter(i, 15) * h, 4, 3, ['#4a3426', '#5a4030', '#3a281e'][i % 3]); }
    // the hole: ragged turf, cut earth, and a box at the bottom
    const X = 18, Y = 50, WW = 144, HH = 102;
    for (let x = X - 4; x < X + WW + 4; x += 2) { p(x, Y - 2 + scatter(x, 1) * 3, 2, 5, '#33503c'); p(x, Y + HH - 2 + scatter(x, 2) * 3, 2, 4, '#33503c'); }
    p(X, Y, WW, HH, '#2a1b14');
    for (let y = Y; y < Y + 9; y++) p(X, y, WW, 1, y < Y + 3 ? '#5d4030' : y < Y + 6 ? '#4a3225' : '#38261c');
    for (let i = 0; i < 40; i++) p(X + scatter(i, 21) * (WW - 6), Y + 1 + scatter(i, 22) * 7, 3, 1, i % 4 ? '#6d4c3a' : '#8a8078');
    p(X, Y, 5, HH, '#4a3225'); p(X + WW - 5, Y, 5, HH, '#20140f');
    const bx = 28, by = 58, bw = 124, bh = 88;
    p(bx - 1, by - 1, bw + 2, bh + 2, '#0f0908');
    p(bx, by, bw, bh, th.edge); p(bx, by, bw, 1, '#d8b882'); p(bx, by + bh - 2, bw, 2, '#33241a');
    for (const [x, y] of [[bx + 1, by + 1], [bx + bw - 4, by + 1], [bx + 1, by + bh - 4], [bx + bw - 4, by + bh - 4]]) p(x, y, 3, 3, set.tint);
    for (let y = by + 4; y < by + bh - 4; y++) for (let x = bx + 4; x < bx + bw - 4; x += 2) {
      const lit = set.id === 'jester' ? (Math.floor((x - bx + y - by) / 10) + Math.floor((x - bx - y + by + 200) / 10)) % 2 === 0 : (x + y * 2) % 14 < 2;
      const deep = y < by + 9 || x < bx + 7;
      p(x, y, 2, 1, deep ? '#00000088' : lit ? th.cloth2 : th.cloth);
      if (deep) p(x, y, 2, 1, th.cloth + '66');
    }
    if (set.id === 'captain') {
      // sand in the corners, and what the tide brought
      for (let i = 0; i < 90; i++) p(bx + 5 + scatter(i, 31) * 34, by + bh - 6 - scatter(i, 32) * 14 * (1 - scatter(i, 31)), 3, 2, i % 3 ? '#b89a68' : '#d0b680');
      for (const [x, y] of [[36, 138], [144, 68], [112, 140]]) { p(x, y, 4, 3, '#f0d8c8'); p(x + 1, y, 1, 3, '#c89a8a'); p(x + 3, y, 1, 3, '#c89a8a'); }
      for (let x = 34; x < 146; x += 3) p(x, 142 + ((x / 3) % 2), 3, 1, '#a8895c');
    } else if (set.id === 'clockmaker') {
      for (const [x, y, r] of [[38, 140, 5], [143, 66, 6], [142, 138, 4]]) for (let a = 0; a < 40; a++) { const q = (a / 40) * Math.PI * 2; p(x + Math.cos(q) * r, y + Math.sin(q) * r, a % 5 < 2 ? 2 : 1, 1, '#a87c34'); }
    } else if (set.id === 'jester') {
      for (let i = 0; i < 40; i++) p(bx + 6 + scatter(i, 41) * (bw - 12), by + 9 + scatter(i, 42) * (bh - 16), 2, 1, ['#ff6a7a', '#7fd8ff', '#ffe08a', '#8fe07a'][i % 4]);
    }
    this.bones(p);
  }

  /** Whoever they were: head to the left, hands folded, quite comfortable. */
  private bones(p: Paint) {
    const a = '#e9e0c8', b = '#b9ad90', k = '#2a2018';
    const y = 101;
    p(33, y - 9, 17, 18, k); p(34, y - 8, 14, 15, a); p(34, y - 8, 14, 2, '#fff8e4'); p(47, y - 5, 3, 10, a);
    p(38, y - 6, 4, 4, k); p(38, y + 2, 4, 4, k); p(44, y - 1, 2, 2, k); p(48, y - 4, 1, 8, k); p(34, y + 5, 14, 2, b);
    p(51, y - 1, 48, 3, b); p(51, y - 1, 48, 1, a);
    for (let i = 0; i < 6; i++) { const h = 8 - Math.abs(i - 2); p(56 + i * 5, y - h, 2, h * 2 + 1, a); p(57 + i * 5, y - h, 1, h * 2 + 1, b); }
    p(54, y - 12, 26, 2, a); p(54, y + 12, 26, 2, b); p(79, y - 11, 2, 9, a); p(79, y + 4, 2, 9, b); p(76, y - 3, 6, 3, a); p(76, y + 1, 6, 3, a);
    p(98, y - 6, 6, 13, a); p(100, y - 3, 3, 7, k); p(103, y - 6, 1, 13, b);
    for (const s of [-1, 1]) { p(104, y + s * 5 - 1, 19, 3, s < 0 ? a : b); p(122, y + s * 5 - 2, 4, 5, a); p(126, y + s * 5 - 1, 16, 2, a); p(141, y + s * 5 - 4, 3, 7, a); }
  }

  protected draw(dt: number, calm: boolean) {
    const { ctx, time: t, view: v } = this;
    const { set } = v;
    const tint = set.tint;
    const rgb = [1, 3, 5].map((i) => parseInt(tint.slice(i, i + 2), 16)).join(',');
    const found = v.have.filter(Boolean).length;
    const whole = found === v.have.length;
    ctx.drawImage(this.back!, 0, 0);
    if (set.id === 'captain') {
      // it never quite drains
      for (let i = 0; i < 16; i++) {
        const x = 36 + ((scatter(i, 51) * 100 + (calm ? 0 : Math.sin(t * 0.8 + i) * 4)) % 104);
        this.px(x, 66 + scatter(i, 52) * 74, 6 + scatter(i, 53) * 10, 1, `rgba(170,235,250,${0.16 + (calm ? 0 : 0.1 * Math.sin(t * 2 + i))})`);
      }
      if (!calm && Math.random() < dt * 1.4) this.bit({ x: 34 + Math.random() * 110, y: 58, vy: 30, g: 60, c: '#a8e8f4', life: 0.7 });
    }
    // the way down, dug a bit further with every piece: lamplight over the box
    this.glow(90, 100, 86, '255,190,110', 0.2 + found * 0.03);
    SPOTS.forEach(([x, y], i) => {
      const have = v.have[i];
      const on = this.picked === i;
      if (!have) return this.mound(x, y, i, t, calm, on, rgb);
      this.icons[i] ??= iconCanvas(`g:${set.pieces[i].id}`);
      const img = this.icons[i];
      const up = on ? 3 + (calm ? 0 : Math.sin(t * 3) * 1.2) : 0;
      this.glow(x, y, on ? 26 : 17, rgb, on ? 0.6 + (calm ? 0 : Math.sin(t * 4) * 0.08) : 0.24);
      this.px(x - 9, y + 9, 18, 3, 'rgba(0,0,0,0.42)');
      if (img) ctx.drawImage(img, (x - 12) * U, Math.round((y - 13 - up) * U), 24 * U, 24 * U);
      // a glint, now and then
      const s = calm ? 1 : (t * 0.35 + i * 0.37) % 1;
      if (s < 0.09) {
        const gx = x - 5 + scatter(i, 61) * 10;
        const gy = y - 8 - up + scatter(i, 62) * 8;
        this.px(gx - 2, gy, 5, 1, '#ffffff');
        this.px(gx, gy - 2, 1, 5, '#ffffff');
      }
    });
    // you, and the spade
    const ground = 53;
    this.px(144, ground - 1, 30, 2, 'rgba(0,0,0,0.4)');
    ctx.drawImage(this.you!, (158 - 18) * U, Math.round((ground - 36 + 2 + (calm ? 0 : Math.sin(t * 1.8) * 0.5)) * U), 36 * U, 36 * U);
    for (let i = 0; i < 26; i++) this.px(137, ground - 28 + i, 2, 1, i % 6 ? '#8a5f38' : '#a87848');
    this.px(134, ground - 31, 8, 3, '#8a5f38');
    this.px(134, ground - 4, 8, 9, '#b8c0d0');
    this.px(134, ground - 4, 2, 9, '#e8eef8');
    this.px(136, ground + 5, 4, 2, '#8a92a4');
    // a lantern on the edge
    this.px(119, 41, 7, 9, '#5a3f1e'); this.px(120, 42, 5, 7, '#ffd27a'); this.px(121, 43, 3, 5, '#fff3cf'); this.px(120, 39, 5, 1, '#8a6a3a');
    this.glow(122, 45, 34 + (calm ? 0 : Math.sin(t * 9) * 1.5), '255,175,85', 0.5);
    if (whole) {
      // nothing left in the ground: they come up to say so
      const y = 47 + (calm ? 0 : Math.sin(t * 1.3) * 2.5);
      this.glow(66, y - 18, 34, rgb, 0.5);
      ctx.globalAlpha = 0.62 + (calm ? 0 : Math.sin(t * 2.1) * 0.08);
      ctx.drawImage(this.owner!, (66 - 18) * U, Math.round((y - 40) * U), 36 * U, 36 * U);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.2;
      ctx.drawImage(this.owner!, (66 - 18) * U, Math.round((y - 40) * U), 36 * U, 36 * U);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      if (!calm && Math.random() < dt * 12) this.bit({ x: 34 + Math.random() * 112, y: 140 - Math.random() * 70, vy: -10 - Math.random() * 14, c: Math.random() < 0.5 ? tint : '#fff6dc', life: 1.8 });
    } else if (!calm && Math.random() < dt * 3) this.bit({ x: 10 + Math.random() * 160, y: 48 + Math.random() * 90, vx: 4, vy: -3, c: '#c8d0b0', life: 1.6 });
    // mist along the turf, dark round the edges
    if (!calm) for (let i = 0; i < 7; i++) this.px(((i * 41 + t * 5) % 220) - 30, 40 + (i % 3) * 3, 30, 1, 'rgba(180,200,225,0.13)');
    const g = ctx.createRadialGradient(90 * U, 92 * U, 60 * U, 90 * U, 92 * U, 128 * U);
    g.addColorStop(0, 'rgba(5,3,10,0)');
    g.addColorStop(1, 'rgba(5,3,10,0.72)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, GW * U, GH * U);
  }

  /** Still buried: a heap of earth, and something of the piece's shape under it. */
  private mound(x: number, y: number, i: number, t: number, calm: boolean, on: boolean, rgb: string) {
    if (on) this.glow(x, y, 20, rgb, 0.4);
    this.px(x - 12, y + 7, 24, 4, 'rgba(0,0,0,0.4)');
    for (let r = 0; r < 13; r++) {
      const half = Math.round(12 * Math.sqrt(r / 13)) + (scatter(r, i) > 0.5 ? 1 : 0);
      this.px(x - half, y - 4 + r, half * 2, 1, r < 3 ? '#7a563e' : r < 8 ? '#5d402e' : '#472f22');
    }
    for (let k = 0; k < 9; k++) this.px(x - 8 + scatter(k, i) * 15, y - 1 + scatter(i, k + 3) * 8, 2, 1, k % 3 ? '#8a6248' : '#39251a');
    // (a corner of it shows)
    const s = calm ? 0.5 : 0.35 + 0.35 * Math.sin(t * 1.6 + i * 1.7);
    this.px(x + 1 - (i % 3), y - 4, 3, 2, `rgba(${rgb},${s})`);
  }
}
