// The top of a leaderboard, drawn: a hall with three steps in it, and the three players on them as
// they dress their heroes. social.ts makes the plates under it and wires what a tap does.

import { drawAura } from './aura';
import { grow } from './belfry-scene';
import type { HeroId } from './content';
import { heroSprite } from './hero';
import { Stage, U, scatter } from './rooms';

const W = 180;
const H = 106;

export type BoardKind = 'daily' | 'endless' | 'horde' | 'night';

/** Each board hangs its own colours. */
const CLOTH: Record<BoardKind, [cloth: string, dark: string, light: string]> = {
  daily: ['#8e2434', '#5c1522', '255,200,110'],
  endless: ['#51308c', '#331c5e', '190,150,255'],
  horde: ['#8c4a1c', '#5a2c10', '255,150,80'],
  night: ['#23607a', '#143c50', '140,220,255'],
};
const METAL = [['#f2c14e', '#a8741c', '#fff0b8'], ['#cfd8e6', '#76839a', '#ffffff'], ['#d08a50', '#844a24', '#ffd0a0']];
/** First in the middle, second to the left of them, third to the right. */
export const STEPS = [{ x: 90, y: 63 }, { x: 30, y: 73 }, { x: 150, y: 80 }];

export interface Winner { hero: HeroId; look: string; head: string; aura: string; rank: number }

export class Podium extends Stage {
  private hall: HTMLCanvasElement | null = null;
  private kind: BoardKind = 'daily';
  private stood: (Winner & { img: HTMLCanvasElement; since: number })[] = [];
  private key = '';

  constructor() {
    super(W, H, 'The top three');
    this.canvas.classList.add('podium-stage');
  }

  show(kind: BoardKind, winners: Winner[]) {
    const key = kind + JSON.stringify(winners);
    if (key === this.key) return;
    this.key = key;
    if (kind !== this.kind || !this.hall) this.hall = this.still((p, ctx) => this.room(p, ctx, CLOTH[kind]));
    this.kind = kind;
    // (third steps up first)
    this.stood = winners.slice(0, 3).map((w, i) => ({ ...w, img: grow(heroSprite(w.hero, {}, [], w.look, w.head).normal), since: this.time + (2 - i) * 0.22 }));
  }

  private room(p: (x: number, y: number, w: number, h: number, c: string) => void, ctx: CanvasRenderingContext2D, [cloth, dark, light]: [string, string, string]) {
    p(0, 0, W, H, '#1c1629');
    for (let y = 0, r = 0; y < 90; y += 8, r++) for (let x = -(r % 2) * 9; x < W; x += 18) {
      const n = scatter(x, r);
      p(x, y, 17, 7, n > 0.66 ? '#2a2140' : n > 0.3 ? '#241c37' : '#1f1830');
      p(x, y, 17, 1, '#32284b');
    }
    // cloth hung between the pillars, one over each step
    for (const { x } of STEPS) {
      const w = x === 90 ? 25 : 20;
      const low = x === 90 ? 66 : 60;
      for (let i = -w; i < w; i++) {
        const fold = Math.sin(i * 0.55);
        const len = low - Math.abs(Math.abs(i) - w / 2) * 0.35 + (Math.abs(i) < 3 ? 5 : 0);
        p(x + i, 5, 1, Math.round(len), fold > 0.35 ? cloth : fold > -0.4 ? cloth + 'd8' : dark);
      }
      p(x - w - 1, 4, w * 2 + 2, 2, '#8a6a34');
      p(x - w - 1, 4, w * 2 + 2, 1, '#d8ae5a');
    }
    for (const x of [58, 118]) {
      p(x - 1, 0, 5, 92, '#3d3257'); p(x - 1, 0, 2, 92, '#54466f'); p(x + 3, 0, 1, 92, '#1a1428');
      p(x - 3, 88, 9, 4, '#54466f'); p(x - 3, 0, 9, 3, '#54466f');
      p(x, 37, 3, 6, '#5a4030'); p(x - 2, 35, 7, 3, '#8a8098');
    }
    p(0, 90, W, 16, '#2b2338');
    p(0, 90, W, 1, '#4a3d63');
    for (let x = 4; x < W; x += 19) p(x, 91, 1, 15, '#1c1626');
    this.glow(90, 26, 74, light, 0.28, ctx);
    // the steps: pale stone, each with its metal along the edge
    [2, 1, 0].forEach((i) => {
      const { x, y } = STEPS[i];
      const w = i ? 27 : 31;
      const [m, md, ml] = METAL[i];
      p(x - w - 1, y - 1, w * 2 + 2, H - y + 1, '#100b18');
      p(x - w, y, w * 2, H - y, '#6f6586');
      p(x - w, y, 3, H - y, '#8a80a2');
      p(x + w - 4, y, 4, H - y, '#4d4562');
      for (let k = 0; k < 16; k++) p(x - w + 4 + scatter(k, i) * (w * 2 - 14), y + 7 + scatter(i, k) * (H - y - 8), 3 + scatter(k, 9) * 6, 1, k % 2 ? '#7e7496' : '#5c5373');
      p(x - w, y, w * 2, 4, m);
      p(x - w, y, w * 2, 1, ml);
      p(x - w, y + 3, w * 2, 1, md);
    });
  }

  protected draw(dt: number, calm: boolean) {
    const { ctx, time: t } = this;
    const light = CLOTH[this.kind][2];
    ctx.drawImage(this.hall!, 0, 0);
    for (const x of [59.5, 119.5]) {
      this.flame(x, 34, 9, 5, undefined, x);
      this.glow(x, 32, 28 + (calm ? 0 : Math.sin(t * 8 + x) * 2), '255,160,80', 0.4);
    }
    // the light falls on first place
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, 0, 0, 66 * U);
    g.addColorStop(0, `rgba(${light},0.34)`);
    g.addColorStop(1, `rgba(${light},0.04)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(82 * U, 0);
    ctx.lineTo(98 * U, 0);
    ctx.lineTo(120 * U, 64 * U);
    ctx.lineTo(60 * U, 64 * U);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    STEPS.forEach(({ x, y }, i) => {
      const w = this.stood[i];
      ctx.font = `${i ? 24 : 32}px "Pirata One", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const n = String(w?.rank ?? i + 1);
      const mid = (y + 4 + H) / 2 + 1;
      ctx.fillStyle = '#2a2338';
      ctx.fillText(n, x * U + 2, mid * U + 2);
      ctx.fillStyle = w ? METAL[i][0] : '#8a80a2';
      ctx.fillText(n, x * U, mid * U);
      if (!w) return;
      const up = calm ? 1 : Math.max(0, Math.min(1, (t - w.since) * 2.6));
      if (!up) return;
      const hop = calm ? 0 : (1 - up) * 16 - (up < 1 ? Math.sin(up * Math.PI) * 10 : i ? 0 : Math.max(0, Math.sin(t * 2.6)) * 1.5);
      const feet = y + hop;
      this.px(x - 17, y, 34, 2, 'rgba(20,10,30,0.4)');
      drawAura(ctx, w.aura || undefined, x * U, feet * U, 96, t, 'back', w.head);
      ctx.globalAlpha = up;
      ctx.drawImage(w.img, (x - 24) * U, Math.round((feet - 48 + 4) * U), 96, 96);
      ctx.globalAlpha = 1;
      drawAura(ctx, w.aura || undefined, x * U, feet * U, 96, t, 'front', w.head);
      ctx.globalAlpha = 1;
      if (up < 1 && !calm && Math.random() < dt * 40) this.bit({ x: x - 14 + Math.random() * 28, y, vy: -10, vx: (Math.random() - 0.5) * 24, c: METAL[i][2], life: 0.6 });
    });
    if (!calm && this.stood.length && Math.random() < dt * 7) this.bit({ x: 62 + Math.random() * 56, y: 2, vx: (Math.random() - 0.5) * 6, vy: 9 + Math.random() * 8, c: ['#f2c14e', '#fff0b8', '#d8904a'][Math.floor(Math.random() * 3)], life: 5 });
    const v = ctx.createLinearGradient(0, 0, W * U, 0);
    v.addColorStop(0, 'rgba(8,5,14,0.45)');
    v.addColorStop(0.3, 'rgba(8,5,14,0)');
    v.addColorStop(0.7, 'rgba(8,5,14,0)');
    v.addColorStop(1, 'rgba(8,5,14,0.45)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W * U, H * U);
  }
}
