// The Ossuary as a shop: a keeper with a candle on their skull stands behind a counter of bones,
// your Souls glow in a jar at one end, and whatever you tap on the shelves is set on the stand at
// the other. The goods, prices and buying are progress-ui.ts's own; this arranges what it wrote.

import { drawAura } from './aura';
import { sfx } from './audio';
import { iconCanvas } from './relic-icons';
import { Stage, U, scatter } from './rooms';

const W = 128;
const H = 60;
const TOP = 42;

const KEEPER = [
  '......yy........',
  '......ww........',
  '.....wwwW.......',
  '....kkkkkkkk....',
  '...kbbbbbbbBk...',
  '..kbbbbbbbbBBk..',
  '..kbkkkbbkkkBk..',
  '..kbkekbbkekBk..',
  '..kbbkbbbbkBBk..',
  '..kbbbbkkbbBBk..',
  '...kbkbkbkbBk...',
];
const JAW = ['....kbkbkbkBk...', '.....kbbbbBk....', '......kkkkk.....'];
const COAT = [
  '....kkrrrrkk....',
  '..kkcRRrrRRckk..',
  '.kcccCRRRRCccck.',
  'kccccCCccCCccCck',
  'kcccCcczzccCccCk',
  'kccCCccccccCCcCk',
  'kccCkcczzcckCcCk',
  'kccCkccccccckCCk',
  'kccCkcczzcckCcCk',
];
const BONE: Record<string, string> = {
  k: '#120b16', b: '#e8dcc4', B: '#b3a184', w: '#efe6d0', W: '#bfae8c', y: '#120b16', e: '#ffb347',
  r: '#8a2a34', R: '#5e1a26', c: '#4b3a5c', C: '#33263f', z: '#e0a955',
};
const SKULL = ['.bbbbb.', 'bbbbbbB', 'bkkbkkB', 'bkkbkkB', '.bbkbB.', '.bkbkB.'];

/** What stands on the counter's stand. */
export type Shown = { img: CanvasImageSource; w: number; h: number; hero?: boolean; aura?: string } | null;

export class BoneShop extends Stage {
  private back: HTMLCanvasElement;
  private shown: Shown = null;
  private swap = 1;
  private talk = 0;
  private cheer = 0;
  private fill = 0;
  private pyre = -1;

  constructor() {
    super(W, H, 'The Ossuary keeper behind the counter');
    this.back = this.still((p, ctx) => this.room(p, ctx));
  }

  private room(p: (x: number, y: number, w: number, h: number, c: string) => void, ctx: CanvasRenderingContext2D) {
    p(0, 0, W, H, '#17101c');
    // the back wall: skulls in rows, long bones laid between
    for (let row = 0, y = 1; y < TOP; row++, y += 10) {
      for (let x = row % 2 ? -4 : 0; x < W; x += 8) {
        const dim = scatter(x, y);
        const tone = dim > 0.7 ? ['#6d5c5a', '#4c3e42'] : dim > 0.3 ? ['#5b4c4e', '#40333a'] : ['#4a3d43', '#352a32'];
        this.art(SKULL, x, y, { b: tone[0], B: tone[1], k: '#17101c' }, ctx);
      }
      p(0, y + 7, W, 1, '#4c3e42');
      p(0, y + 8, W, 1, '#2a2028');
      for (let x = 3; x < W; x += 13) p(x + (row % 3), y + 6, 2, 3, '#5b4c4e');
    }
    // an arch of shadow behind the keeper, so they stand clear of the wall
    ctx.save();
    ctx.fillStyle = '#0d0811';
    ctx.beginPath();
    ctx.moveTo(34 * U, TOP * U);
    ctx.lineTo(34 * U, 20 * U);
    ctx.quadraticCurveTo(34 * U, 3 * U, 53 * U, 3 * U);
    ctx.quadraticCurveTo(72 * U, 3 * U, 72 * U, 20 * U);
    ctx.lineTo(72 * U, TOP * U);
    ctx.fill();
    ctx.restore();
    // two shelves of odds and ends
    for (const [x, y, w] of [[3, 17, 25], [77, 17, 47]] as const) {
      p(x, y - 13, w, 13, '#120b16');
      p(x - 1, y, w + 2, 2, '#7a5532');
      p(x - 1, y, w + 2, 1, '#a07344');
      p(x + 2, y + 2, 1, 3, '#4a3220');
      p(x + w - 3, y + 2, 1, 3, '#4a3220');
    }
    const jar = (x: number, y: number, c: string, h = 7) => {
      p(x, y - h, 5, h, '#2b3340');
      p(x + 1, y - h + 2, 3, h - 2, c);
      p(x + 1, y - h - 1, 3, 1, '#7a5532');
      p(x + 1, y - h + 2, 1, h - 3, 'rgba(255,255,255,0.35)');
    };
    jar(5, 17, '#4f7a4a');
    jar(12, 17, '#7a3a5a', 9);
    p(20, 12, 6, 5, '#7d1f2b');
    p(20, 12, 6, 1, '#a8323c');
    p(20, 14, 6, 1, '#c98a3f');
    for (const [i, c] of ['#2f4a7a', '#7d1f2b', '#4f6b3a', '#6b4a7a', '#8a6a2a'].entries()) {
      p(79 + i * 3, 8 + (i % 2), 3, 9 - (i % 2), c);
      p(79 + i * 3, 10, 3, 1, 'rgba(255,220,150,0.5)');
      p(81 + i * 3, 8 + (i % 2), 1, 9 - (i % 2), 'rgba(0,0,0,0.3)');
    }
    jar(98, 17, '#3f6f8a', 8);
    this.art(SKULL, 106, 11, { b: '#d8ccb4', B: '#9c8b70', k: '#17101c' }, ctx);
    jar(116, 17, '#a86a2a', 6);
    // the counter: a slab on a front of stacked long bones
    p(0, TOP, W, 4, '#8a7a68');
    p(0, TOP, W, 1, '#c4b49a');
    p(0, TOP + 3, W, 1, '#574a42');
    p(0, TOP + 4, W, H - TOP - 4, '#241a22');
    for (let y = TOP + 5, r = 0; y < H; y += 4, r++) {
      for (let x = r % 2 ? -9 : -2; x < W; x += 17) {
        const c = scatter(x, y) > 0.5 ? ['#a3937a', '#73644f'] : ['#8d7e68', '#62543f'];
        p(x + 1, y, 14, 2, c[0]);
        p(x + 1, y + 1, 14, 1, c[1]);
        p(x, y - 1, 2, 4, c[0]);
        p(x + 14, y - 1, 2, 4, c[0]);
      }
    }
    // it sinks into the dark at the sides and along the floor
    const v = ctx.createLinearGradient(0, TOP * U, 0, H * U);
    v.addColorStop(0, 'rgba(8,4,12,0)');
    v.addColorStop(1, 'rgba(8,4,12,0.75)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W * U, H * U);
  }

  /** Set something on the stand. */
  show(s: Shown) {
    this.shown = s;
    this.pyre = -1;
    this.swap = 0;
    this.talk = 0.5;
  }

  /** The month's pyre burns on the counter instead (0 to 1 full). */
  burn(full: number) {
    this.shown = null;
    this.pyre = full;
  }

  /** How full the jar is. */
  souls(n: number) {
    this.fill = Math.min(1, Math.log10(1 + n) / 5);
  }

  /** A sale: the keeper brightens, Souls leave the jar for the till, and the piece shines. */
  sold() {
    this.cheer = 1.4;
    this.talk = 1;
    for (let i = 0; i < 16; i++) {
      this.bit({ x: 15 + Math.random() * 6, y: 32 + Math.random() * 8, vx: 34 + Math.random() * 14, vy: -30 - Math.random() * 14, g: 58, life: 0.9 + Math.random() * 0.25, c: i % 3 ? '#8fe8ff' : '#ffffff', s: i % 4 ? 1 : 2 });
      this.bit({ x: 98 + (Math.random() - 0.5) * 18, y: 34 - Math.random() * 16, vy: -8 - Math.random() * 14, life: 0.7 + Math.random() * 0.6, c: i % 2 ? '#ffe08a' : '#fff6dc' });
    }
  }

  protected draw(dt: number, calm: boolean) {
    const { ctx } = this;
    this.swap = Math.min(1, calm ? 1 : this.swap + dt * 5);
    this.talk = Math.max(0, this.talk - dt);
    this.cheer = Math.max(0, this.cheer - dt);
    ctx.drawImage(this.back, 0, 0);
    const flick = 0.9 + 0.1 * Math.sin(this.time * 7) * Math.sin(this.time * 3.1);

    // ---- the keeper ----
    const nod = this.cheer > 0 ? Math.round(Math.abs(Math.sin(this.cheer * 9))) : Math.sin(this.time * 1.4) > 0.6 ? 1 : 0;
    const kx = 45;
    const ky = 18 + nod;
    this.glow(53, 16, 34 * flick, '255,170,80', 0.5);
    this.art(COAT, kx, 32, BONE);
    const blink = this.time % 4.3 < 0.12;
    this.art(KEEPER, kx, ky, { ...BONE, e: blink ? '#120b16' : this.cheer > 0 ? '#fff0b0' : '#ffb347' });
    const jaw = this.talk > 0 && Math.sin(this.time * 26) > 0 ? 1 : 0;
    this.art(JAW, kx, ky + KEEPER.length + jaw, BONE);
    if (jaw) this.px(kx + 5, ky + KEEPER.length, 5, 1, '#120b16');
    this.flame(kx + 7, ky, 5, 3, undefined, 1);
    this.glow(kx + 7, ky - 3, 15 * flick, '255,190,110', 0.55);
    if (!blink) for (const x of [5, 10]) this.glow(kx + x + 0.5, ky + 7.5, 3, '255,170,70', 0.6);
    // hands flat on the counter
    for (const x of [38, 62]) {
      this.px(x, TOP - 2, 6, 2, '#e8dcc4');
      this.px(x, TOP - 1, 6, 1, '#b3a184');
      for (let i = 0; i < 3; i++) this.px(x + i * 2, TOP, 1, 1, '#e8dcc4');
    }

    // ---- the jar of Souls ----
    const jx = 11;
    const jy = TOP - 18;
    this.px(jx + 2, jy - 2, 10, 2, '#7a5532');
    this.px(jx + 2, jy - 2, 10, 1, '#a07344');
    this.px(jx, jy, 14, 18, 'rgba(120,170,200,0.22)');
    const high = Math.round(2 + this.fill * 13);
    for (let i = 0; i < high; i++) {
      const y = TOP - 2 - i;
      const wave = i === high - 1 ? Math.round(Math.sin(this.time * 2) * 1.2) : 0;
      this.px(jx + 1 + Math.max(0, wave), y, 12 - Math.abs(wave), 1, i > high - 3 ? '#9fe8ff' : i % 3 ? '#3f8fb8' : '#55a8cc');
    }
    for (let i = 0; i < 4; i++) {
      const a = this.time * (0.7 + i * 0.2) + i * 1.7;
      this.px(jx + 6 + Math.sin(a) * 4, TOP - 4 - ((this.time * 3 + i * 4) % Math.max(3, high)), 1, 1, '#ffffff');
    }
    this.px(jx, jy, 1, 18, '#a8c4d4');
    this.px(jx + 13, jy, 1, 18, '#5f7a8c');
    this.px(jx + 2, jy + 2, 1, 12, 'rgba(255,255,255,0.5)');
    this.glow(jx + 7, TOP - high / 2, 18 + this.fill * 8, '90,200,255', 0.24 + 0.14 * this.fill);

    // ---- the stand ----
    const cx = 98;
    if (this.pyre >= 0) {
      const h = 9 + Math.round(this.pyre * 17);
      for (const [x, y, w] of [[-10, -2, 20], [-8, -4, 16], [-6, -6, 12]] as const) {
        this.px(cx + x, TOP + y, w, 2, '#4a2f1a');
        this.px(cx + x, TOP + y, w, 1, '#7a5532');
      }
      this.flame(cx, TOP - 6, h, 10 + this.pyre * 8, undefined, 4);
      this.flame(cx - 5, TOP - 5, h * 0.6, 6, undefined, 9);
      this.flame(cx + 5, TOP - 5, h * 0.5, 6, undefined, 2);
      this.glow(cx, TOP - 10, 30 + this.pyre * 14, '255,130,50', 0.5 * flick);
      if (!calm && Math.random() < dt * 14) this.bit({ x: cx + (Math.random() - 0.5) * 12, y: TOP - 12, vx: (Math.random() - 0.5) * 8, vy: -16 - Math.random() * 14, c: '#ffb35a', life: 1 });
      return;
    }
    const beam = ctx.createLinearGradient(0, 0, 0, TOP * U);
    beam.addColorStop(0, 'rgba(255,224,150,0.02)');
    beam.addColorStop(1, `rgba(255,224,150,${0.3 + 0.2 * Math.min(1, this.cheer)})`);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo((cx - 5) * U, 0);
    ctx.lineTo((cx + 5) * U, 0);
    ctx.lineTo((cx + 17) * U, (TOP - 3) * U);
    ctx.lineTo((cx - 17) * U, (TOP - 3) * U);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    this.px(cx - 14, TOP - 3, 28, 3, '#5e1a26');
    this.px(cx - 14, TOP - 3, 28, 1, '#a8323c');
    this.px(cx - 15, TOP, 30, 1, '#e0a955');
    if (this.shown) {
      const { img, w, h, hero, aura } = this.shown;
      const size = hero ? 28 : 24;
      const k = Math.min(size / w, size / h);
      const lift = hero ? 0 : 2 + Math.round(Math.sin(this.time * 2));
      const drop = Math.round((1 - this.swap) * -7);
      ctx.globalAlpha = 0.45 * this.swap;
      this.px(cx - 8, TOP - 4, 16, 1, '#000');
      ctx.globalAlpha = this.swap;
      const dw = Math.round(w * k);
      const dh = Math.round(h * k);
      const feet = (TOP - 3 - lift + drop) * U;
      if (aura) drawAura(ctx, aura, cx * U, feet, dw * U, this.time, 'back');
      ctx.globalAlpha = this.swap;
      ctx.drawImage(img, (cx - dw / 2) * U, feet - dh * U, dw * U, dh * U);
      if (aura) drawAura(ctx, aura, cx * U, feet, dw * U, this.time, 'front');
      ctx.globalAlpha = 1;
      if (this.cheer > 0) this.glow(cx, TOP - 14, 24, '255,226,140', 0.5 * Math.min(1, this.cheer));
    }
    if (!calm && Math.random() < dt * 3) this.bit({ x: cx + (Math.random() - 0.5) * 24, y: TOP - 6 - Math.random() * 28, vy: 2, c: '#ffe9b0', life: 1.6 });
  }
}

/** The picture of a shelf's piece, as something the stand can hold. */
function artOf(item: HTMLElement): Promise<Shown> {
  const img = item.querySelector<HTMLImageElement>('img');
  const key = item.dataset.show;
  if (img) return img.decode().catch(() => undefined).then(() => ({ img, w: 12, h: 12, hero: !img.classList.contains('pet-art'), aura: key?.startsWith('a:') ? key.slice(2) : undefined }));
  const icon = key ? iconCanvas(key) : null;
  if (icon) return Promise.resolve({ img: icon, w: 24, h: 24 });
  const px = item.querySelector<HTMLElement>('.shop-emoji .pxi');
  const url = px && /url\("?(.+?)"?\)/.exec(getComputedStyle(px).backgroundImage)?.[1];
  if (!url) return Promise.resolve(null);
  const pic = new Image();
  pic.src = url;
  return pic.decode().then(() => ({ img: pic, w: 16, h: 16 }), () => null);
}

let shop: BoneShop | null = null;
/** What was last looked at on each tab, so a purchase or a tab switch comes back to it. */
const looking = new Map<string, number>();

/** A sale went through (called before the screen is redrawn). */
export const shopSold = () => shop?.sold();

/**
 * Turn the Ossuary's list into the shop: the stage above it, the goods on shelves, and a card at
 * the foot of the screen for the piece in hand, with its words and the button that buys it.
 */
export function dressShop(panel: HTMLElement, tab: string, souls: number, pyre: number | null, again: boolean) {
  panel.classList.add('bone-shop');
  if (!shop || !again) {
    shop = new BoneShop();
    looking.clear();
  }
  shop.souls(souls);
  shop.mount(panel.querySelector('.room-slot'));
  const items = [...panel.querySelectorAll<HTMLElement>('.shop-item')];
  const tray = document.createElement('div');
  tray.className = 'shop-tray';
  tray.setAttribute('aria-live', 'polite');
  panel.append(tray);

  const pick = (i: number, loud: boolean) => {
    const item = items[i];
    if (!item) return;
    looking.set(tab, i);
    items.forEach((el, j) => {
      el.classList.toggle('held', j === i);
      el.setAttribute('aria-pressed', String(j === i));
    });
    if (loud) sfx.step();
    const own = item.querySelector<HTMLButtonElement>('.buy');
    const art = item.querySelector('img, .shop-emoji')!.cloneNode(true) as HTMLElement;
    const info = item.querySelector('.shop-info')!.cloneNode(true) as HTMLElement;
    tray.replaceChildren(art, info);
    const tag = item.querySelector('.owned-tag');
    if (own) {
      const short = Number(own.dataset.cost) - souls;
      if (short > 0) info.insertAdjacentHTML('beforeend', `<span class="short">${short.toLocaleString()} more Souls needed</span>`);
      const buy = own.cloneNode(true) as HTMLButtonElement;
      buy.removeAttribute('tabindex');
      buy.removeAttribute('aria-hidden');
      buy.addEventListener('click', () => {
        own.click();
        // (a gift asks once more, on the button itself)
        if (own.isConnected) {
          buy.innerHTML = own.innerHTML;
          buy.className = own.className;
        }
      });
      tray.append(buy);
    } else if (tag) tray.append(tag.cloneNode(true));
    if (pyre === null) void artOf(item).then((s) => item.classList.contains('held') && shop?.show(s));
  };

  items.forEach((el, i) => {
    el.setAttribute('role', 'button');
    el.tabIndex = 0;
    // (the price on the shelf is a tag: buying is done on the card)
    const own = el.querySelector<HTMLButtonElement>('.buy');
    if (own) {
      own.tabIndex = -1;
      own.setAttribute('aria-hidden', 'true');
    }
    el.addEventListener('click', (e) => {
      if (!e.isTrusted && e.target === own) return;
      pick(i, true);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      pick(i, true);
    });
  });
  if (pyre !== null) shop.burn(pyre);
  // (the pyre and an unsigned gift tab have nothing on their shelves, so the card waits for a tap on today's piece)
  const goods = items.some((el) => !el.classList.contains('market-item'));
  if (goods || looking.has(tab)) pick(Math.min(looking.get(tab) ?? 0, items.length - 1), false);
}
