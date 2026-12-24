// The Crypt Hall's furniture: every decoration there is, each with a place of its own along the hall
// (great-hall.ts), so nothing ever stands in front of anything else. Measured in blocks from the
// piece's middle and its foot, up being minus. What never moves is painted once, into the wall
// behind; flames, eyes and steam are drawn every frame.

import { scatter } from './rooms';

/** A brush that has been moved to where the piece stands. */
export interface Pen {
  p(x: number, y: number, w: number, h: number, c: string): void;
  art(rows: string[], x: number, y: number, over?: Record<string, string>): void;
  text(s: string, x: number, y: number, size: number, c: string, max: number): void;
}

/** ...and what the moving parts get besides. */
export interface LivePen extends Pen {
  t: number;
  calm: boolean;
  glow(x: number, y: number, r: number, rgb: string, a: number): void;
  flame(x: number, y: number, h: number, w: number, tones?: string[], seed?: number): void;
  spark(x: number, y: number, vx: number, vy: number, c: string, life: number, g?: number, s?: number): void;
}

/** What a piece can carve on itself. */
export interface Carving { name: string; deepest: number; raids: number }

export interface Piece {
  id: string;
  /** Where it stands: blocks from the middle of the hall, and its foot. */
  x: number;
  y: number;
  /** What a tap has to land on, from the foot up. */
  w: number;
  h: number;
  still?(q: Pen, d: Carving): void;
  live?(q: LivePen, d: Carving): void;
}

export const INK: Record<string, string> = {
  k: '#120b16', w: '#e8dcc4', W: '#a89a80', g: '#f2c14e', G: '#a8762a', y: '#fff0b0', r: '#c9303c', R: '#7d1822', n: '#8a5a34', N: '#573620', m: '#b07a48',
  s: '#7a7088', S: '#4e445c', d: '#2c2436', i: '#5c6274', I: '#383c4a', o: '#ff8a2a', O: '#c2571a', l: '#5a9a4e', L: '#2f5f38', h: '#ffffff', p: '#8a5fd0', P: '#4c2f82', b: '#5fa8e8', B: '#2c5a92', c: '#4a3f5e', C: '#2f2740',
};

const SKULL = [
  '.kkkkkkk.',
  'kwwwwwwWk',
  'kwkkwkkWk',
  'kwkkwkkWk',
  'kwwwkwwWk',
  '.kwwwwWk.',
  '.kwkwkWk.',
  '.kkkkkkk.',
];

/** The same mark on both sides. */
const both = (q: Pen, x: number, y: number, w: number, h: number, c: string, c2 = c) => {
  q.p(-x - w, y, w, h, c);
  q.p(x, y, w, h, c2);
};

/** An iron or wooden thing with its outline, a lit top and a dark right side. */
const box = (q: Pen, x: number, y: number, w: number, h: number, c: string, lit: string, dark: string) => {
  q.p(x - 1, y - 1, w + 2, h + 2, INK.k);
  q.p(x, y, w, h, c);
  q.p(x, y, w, 1, lit);
  q.p(x + w - 1, y + 1, 1, h - 1, dark);
  q.p(x, y + h - 1, w, 1, dark);
};

const shadow = (q: Pen, w: number) => {
  q.p(-w / 2, 0, w, 1, 'rgba(0,0,0,0.5)');
  q.p(-w / 2 + 2, 1, w - 4, 1, 'rgba(0,0,0,0.35)');
};

const skulls = (q: Pen) => {
  shadow(q, 30);
  for (const [x, y] of [[-14, -8], [5, -8], [-9, -14], [1, -14], [-4, -8], [-4, -20]]) q.art(SKULL, x, y);
};

const gift = (q: Pen, x: number, y: number, w: number, h: number, c: string, dark: string, bow: string) => {
  box(q, x, y, w, h, c, c, dark);
  q.p(x + Math.floor(w / 2) - 1, y, 2, h, bow);
  q.p(x, y + Math.floor(h / 2), w, 1, bow);
  q.p(x + Math.floor(w / 2) - 3, y - 2, 2, 2, bow);
  q.p(x + Math.floor(w / 2) + 1, y - 2, 2, 2, bow);
};

const pumpkin = (q: Pen, x: number, y: number) => q.art([
  '......lL.....',
  '..kkkklkkkk..',
  '.kOooOooOooO.',
  'kOooOoooOoooO',
  'kOoyyoooyyoOO',
  'kOoyyoooyyoOO',
  'kOooOoyoOooOO',
  'kOyyoyoyoyyOO',
  '.kOyyyyyyyOO.',
  '..kkkkkkkkk..',
], x, y);

export const PIECES: Piece[] = [
  // ---- the throne, and what stands around it ----
  {
    id: 'throne', x: 0, y: 108, w: 34, h: 46,
    still(q) {
      shadow(q, 36);
      // the back: long bones side by side, knuckled at the top
      for (let i = -5; i <= 5; i++) {
        const top = -40 + Math.round(Math.abs(i) ** 1.6 * 0.7);
        q.p(i * 2.6 - 2, top - 1, 4, -top - 10, INK.k);
        q.p(i * 2.6 - 1, top, 2, -top - 12, i % 2 ? '#cfc2a8' : INK.w);
        q.p(i * 2.6, top + 2, 1, -top - 14, INK.W);
        q.p(i * 2.6 - 2, top - 1, 1, 2, INK.w);
        q.p(i * 2.6 + 1, top - 1, 1, 2, INK.w);
      }
      q.p(-9, -31, 18, 18, INK.k);
      q.p(-8, -30, 16, 17, INK.R);
      q.p(-7, -29, 14, 14, '#9a2230');
      for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) q.p(-5 + x * 4 + (y % 2), -27 + y * 4, 1, 1, INK.g);
      q.art(SKULL, -4, -45);
      // the seat
      box(q, -14, -14, 28, 5, '#b8242f', '#e0525a', INK.R);
      box(q, -15, -8, 30, 7, '#cfc2a8', INK.w, INK.W);
      for (let x = -13; x < 14; x += 4) q.p(x, -6, 1, 4, INK.W);
      // arms, each ending in a skull
      both(q, 13, -22, 4, 14, INK.k);
      both(q, 14, -21, 2, 13, INK.w, INK.W);
      q.art(SKULL, -20, -27);
      q.art(SKULL, 11, -27);
    },
  },
  {
    id: 'braziers', x: -25, y: 111, w: 14, h: 30,
    still: (q) => brazier(q),
    live: (q) => fire(q, 1),
  },
  {
    id: 'braziers', x: 25, y: 111, w: 14, h: 30,
    still: (q) => brazier(q),
    live: (q) => fire(q, 5),
  },
  {
    id: 'cat', x: -13, y: 125, w: 14, h: 14,
    still(q) {
      shadow(q, 12);
      q.art([
        '.k...k.....',
        '.ck.kc.....',
        '.ccccc...k.',
        '.ccccc..kck',
        '.cccccCk.kc',
        '..cccC..kkc',
        '..ccccC.kck',
        '.ccccccCck.',
        '.cccccccCk.',
        '.cccccccCk.',
        '.cCcCcccCk.',
        '.kkkkkkkkk.',
      ], -5, -12);
    },
    live(q) {
      const shut = Math.sin(q.t * 1.3) > 0.97;
      if (!shut) {
        q.p(-3, -9, 1, 1, '#d4ff5a');
        q.p(-1, -9, 1, 1, '#d4ff5a');
      }
      // the tip of its tail
      if (Math.sin(q.t * 2.1) > 0.4) q.p(5, -11, 1, 1, INK.c);
    },
  },

  // ---- between the statues ----
  {
    id: 'warhorn', x: -88, y: 110, w: 30, h: 32,
    still(q) {
      shadow(q, 20);
      box(q, -7, -3, 14, 2, INK.N, INK.n, '#3a2414');
      box(q, -1, -16, 2, 13, INK.n, INK.m, INK.N);
      both(q, 3, -19, 1, 4, INK.N);
      q.p(-4, -16, 8, 1, INK.N);
      // a great curled horn, banded in gold
      const curve: [number, number, number][] = [[-14, -20, 2], [-12, -19, 3], [-10, -18, 4], [-7, -18, 5], [-4, -19, 6], [0, -20, 7], [4, -22, 8], [8, -25, 10], [11, -28, 12]];
      for (const [x, y, h] of curve) q.p(x - 1, y - h / 2 - 1, 5, h + 2, INK.k);
      for (const [i, [x, y, h]] of curve.entries()) {
        q.p(x, y - h / 2, 4, h, i % 3 === 2 ? INK.G : '#d8c9a4');
        q.p(x, y - h / 2, 4, 1, i % 3 === 2 ? INK.g : '#fff6dc');
        q.p(x, y + h / 2 - 1, 4, 1, '#8f7f5e');
      }
      q.p(14, -34, 2, 12, INK.g);
      q.p(15, -33, 1, 10, INK.k);
      q.p(-17, -21, 3, 3, INK.g);
    },
  },
  {
    id: 'bellshardpile', x: -88, y: 124, w: 28, h: 12,
    still(q) {
      shadow(q, 28);
      const bits: [number, number, number, number][] = [[-13, -4, 9, 4], [-5, -5, 8, 5], [4, -4, 9, 4], [-9, -8, 8, 4], [0, -9, 8, 5], [-4, -11, 6, 3]];
      for (const [x, y, w, h] of bits) {
        q.p(x - 1, y - 1, w + 2, h + 2, INK.k);
        q.p(x, y, w, h, '#a8702c');
        q.p(x, y, w, 1, '#f0bf6a');
        q.p(x + w - 2, y + 1, 2, h - 1, '#6e4418');
        q.p(x + 2, y + 2, 2, 1, '#d99a48');
      }
    },
    live(q) {
      const hum = 0.12 + 0.08 * Math.sin(q.t * 2);
      q.glow(0, -6, 18, '242,180,90', hum);
      const s = Math.floor(q.t * 1.5) % 5;
      q.p([-11, -3, 7, 2, -7][s], [-4, -10, -4, -8, -7][s], 1, 1, INK.h);
    },
  },
  {
    id: 'snowman', x: -160, y: 111, w: 26, h: 34,
    still(q) {
      shadow(q, 24);
      const ball = (y: number, r: number) => {
        for (let j = -r; j < r; j++) {
          const w = Math.round(Math.sqrt(r * r - (j + 0.5) ** 2)) * 2;
          q.p(-w / 2 - 1, y + j, w + 2, 1, '#3c4a68');
          q.p(-w / 2, y + j, w, 1, j > r * 0.3 ? '#b9cbe6' : '#eef5ff');
          q.p(w / 2 - 2, y + j, 2, 1, '#9fb4d6');
        }
      };
      ball(-8, 9);
      ball(-20, 6);
      // hat, scarf, sticks for arms
      q.p(-6, -26, 12, 2, INK.k);
      q.p(-4, -33, 8, 7, '#241a30');
      q.p(-4, -28, 8, 1, INK.r);
      q.p(-3, -33, 1, 5, '#443658');
      q.p(-6, -16, 12, 2, INK.r);
      q.p(3, -15, 3, 6, INK.R);
      q.p(-14, -15, 6, 1, INK.N);
      q.p(-15, -17, 1, 2, INK.N);
      q.p(8, -14, 6, 1, INK.N);
      q.p(13, -17, 1, 3, INK.N);
      q.p(-3, -22, 1, 2, INK.k);
      q.p(2, -22, 1, 2, INK.k);
      q.p(0, -20, 5, 1, INK.o);
      for (const x of [-3, -2, 0, 1, 2]) q.p(x, x === -3 || x === 2 ? -18 : -17, 1, 1, INK.k);
      for (const y of [-11, -8, -5]) q.p(0, y, 1, 1, INK.k);
    },
  },
  {
    id: 'forgeanvil', x: -232, y: 111, w: 30, h: 24,
    still(q) {
      shadow(q, 28);
      // the block it stands on, and a bed of coals beside
      box(q, -12, -8, 15, 8, INK.n, INK.m, INK.N);
      q.p(-10, -6, 1, 5, INK.N);
      q.p(-5, -6, 1, 5, INK.N);
      const iron: [number, number, number, number][] = [[-9, -11, 9, 3], [-8, -13, 7, 2], [-13, -18, 18, 5], [-17, -18, 4, 3]];
      for (const [x, y, w, h] of iron) q.p(x - 1, y - 1, w + 2, h + 2, INK.k);
      for (const [x, y, w, h] of iron) {
        q.p(x, y, w, h, INK.i);
        q.p(x, y, w, 1, '#a3acc2');
        q.p(x, y + h - 1, w, 1, INK.I);
      }
      box(q, 5, -7, 10, 7, INK.I, INK.i, '#22252f');
      // the hammer
      q.p(-4, -20, 9, 1, INK.m);
      box(q, 3, -23, 4, 4, INK.i, '#a3acc2', INK.I);
    },
    live(q) {
      const k = 0.6 + 0.4 * Math.sin(q.t * 3.1) * Math.sin(q.t * 1.7);
      for (let i = 0; i < 8; i++) q.p(6 + i, -8 - (i % 2), 1, 2, (i + Math.floor(q.t * 5)) % 3 ? INK.o : INK.y);
      q.glow(10, -9, 22, '255,130,50', 0.3 + 0.12 * k);
      if (!q.calm && Math.random() < 0.03) q.spark(10, -10, (Math.random() - 0.5) * 8, -14 - Math.random() * 12, INK.y, 0.9);
    },
  },
  {
    id: 'pedestal', x: 88, y: 111, w: 28, h: 42,
    still(q, d) {
      shadow(q, 28);
      box(q, -12, -4, 24, 4, INK.s, '#a59bb4', INK.S);
      box(q, -9, -19, 18, 15, INK.s, '#a59bb4', INK.S);
      box(q, -12, -23, 24, 4, INK.s, '#b4aac4', INK.S);
      q.p(-7, -17, 14, 11, INK.d);
      q.text(String(d.deepest), 0, -8, 8, INK.g, 26);
      // a two-handled cup
      const cup: [number, number, number, number][] = [[-7, -39, 14, 7], [-5, -32, 10, 3], [-1, -29, 2, 3], [-4, -26, 8, 3]];
      for (const [x, y, w, h] of cup) q.p(x - 1, y - 1, w + 2, h + 2, INK.k);
      both(q, 7, -38, 4, 6, INK.k);
      both(q, 8, -37, 2, 4, INK.g, INK.G);
      both(q, 7, -36, 1, 2, INK.k);
      for (const [x, y, w, h] of cup) {
        q.p(x, y, w, h, INK.g);
        q.p(x, y, w, 1, INK.y);
        q.p(x + w - Math.ceil(w / 3), y + 1, Math.ceil(w / 3), h - 1, INK.G);
      }
      q.p(-5, -37, 1, 4, INK.y);
    },
    live(q) {
      const s = (q.t * 0.5) % 3;
      if (s < 0.35) {
        q.p(-5, -38, 1, 3, INK.h);
        q.p(-6, -37, 3, 1, INK.h);
      }
    },
  },
  {
    id: 'xmastree', x: 160, y: 111, w: 36, h: 74,
    still(q) {
      shadow(q, 26);
      box(q, -6, -6, 12, 6, INK.r, '#e8606a', INK.R);
      q.p(-2, -10, 4, 4, INK.N);
      for (const [top, tall, wide] of [[-28, 19, 17], [-42, 19, 14], [-54, 17, 11], [-64, 14, 7]] as const) {
        for (let j = 0; j < tall; j++) {
          const w = Math.round((j / tall) * wide) + 1;
          q.p(-w - 1, top + j, w * 2 + 2, 1, '#10261a');
          q.p(-w, top + j, w * 2, 1, j > tall - 4 ? '#2a6238' : '#3a7f48');
          q.p(-w, top + j, Math.max(1, Math.round(w * 0.5)), 1, j > tall - 4 ? '#3a7f48' : '#57a860');
        }
        // snow along each tier's hem
        for (let x = -wide; x < wide; x += 3) q.p(x, top + tall - 2 + Math.round(scatter(x, top)), 2, 1, '#e4efff');
      }
      q.art(['...g...', '..ygy..', 'gggyggg', '.gyyyg.', '.gg.gg.', '.g...g.'], -3, -70, { g: INK.g });
    },
    live(q) {
      const spots = [[-3, -54], [4, -49], [-6, -42], [2, -40], [8, -34], [-9, -31], [-1, -30], [6, -24], [-12, -19], [-4, -18], [3, -16], [12, -17], [-8, -12], [9, -12]];
      spots.forEach(([x, y], i) => {
        const lit = q.calm || Math.sin(q.t * 2.4 + i * 1.9) > -0.35;
        const c = ['#ff5a66', '#ffd23f', '#6fe07a', '#6fe3ff', '#c79bff'][i % 5];
        q.p(x, y, 2, 2, lit ? c : '#24402c');
        if (lit) q.p(x, y, 1, 1, INK.h);
      });
      q.glow(0, -67, 16, '255,220,120', 0.35 + 0.1 * Math.sin(q.t * 3));
      q.glow(0, -32, 34, '255,200,140', 0.14);
    },
  },
  {
    id: 'presents', x: 160, y: 125, w: 32, h: 14,
    still(q) {
      shadow(q, 32);
      gift(q, -15, -8, 10, 8, '#c9303c', '#7d1822', INK.g);
      gift(q, 5, -9, 11, 9, '#4f8fd0', '#2c5a92', INK.w);
      gift(q, -4, -6, 8, 6, '#5a9a4e', '#2f5f38', '#ff9aa0');
    },
  },
  {
    id: 'tomb', x: 232, y: 111, w: 30, h: 38,
    still(q, d) {
      shadow(q, 32);
      const w = [16, 20, 22, 24, 24];
      for (let j = 0; j < 34; j++) {
        const wide = w[Math.min(4, j)];
        q.p(-wide / 2 - 1, -36 + j, wide + 2, 1, INK.k);
        q.p(-wide / 2, -36 + j, wide, 1, INK.s);
        q.p(-wide / 2, -36 + j, 1, 1, '#a59bb4');
        q.p(wide / 2 - 2, -36 + j, 2, 1, INK.S);
      }
      q.p(-8, -36, 16, 1, '#a59bb4');
      q.p(-14, -3, 28, 3, INK.S);
      q.art(SKULL, -4, -33, { k: INK.d });
      q.text(d.name.toUpperCase(), 0, -17, 8, '#f3ead6', 22);
      q.text(`F${d.deepest}`, 0, -9, 8, INK.g, 40);
      // cracks and moss
      for (const [x, y] of [[7, -30], [8, -29], [8, -28], [7, -27], [-9, -8], [-9, -7], [-8, -6]]) q.p(x, y, 1, 1, INK.d);
      for (let x = -13; x < 13; x += 2) if (scatter(x, 5) > 0.35) q.p(x, -4 - Math.round(scatter(x, 9) * 2), 2, 2, scatter(x, 2) > 0.5 ? INK.l : INK.L);
    },
  },

  // ---- under the trophies ----
  {
    id: 'threeskulls', x: -312, y: 111, w: 30, h: 30,
    still(q) {
      shadow(q, 30);
      box(q, -14, -4, 28, 4, INK.N, INK.n, '#3a2414');
      for (const [x, h] of [[-10, 12], [0, 18], [10, 12]]) {
        box(q, x, -h, 1, h - 4, INK.n, INK.m, INK.N);
        q.art(SKULL, x - 4, -h - 8);
      }
      // the Gravelord's crown, the Drowned Abbot's weed, the Lich's ice
      q.art(['g.g.g', 'ggggg'], -12, -22);
      q.art(['b.h.b.b', 'bbbbbbb'], -3, -28);
      for (const [x, y] of [[6, -20], [7, -19], [13, -20], [14, -18], [10, -21]]) q.p(x, y, 1, 3, INK.l);
    },
    live(q) {
      const a = 0.5 + 0.5 * Math.sin(q.t * 1.8);
      if (a > 0.25) {
        for (const [x, y, c] of [[-10, -18, '#ff6a5e'], [0, -24, '#9fe8ff'], [10, -18, '#7ee081']] as const) {
          q.p(x - 2, y, 1, 1, c);
          q.p(x + 1, y, 1, 1, c);
        }
      }
    },
  },
  {
    id: 'cornucopia', x: -340, y: 125, w: 28, h: 14,
    still(q) {
      shadow(q, 28);
      const horn: [number, number, number][] = [[-14, -11, 3], [-12, -10, 4], [-9, -9, 6], [-6, -8, 7], [-3, -9, 9], [0, -10, 10]];
      for (const [x, y, h] of horn) q.p(x - 1, y - 1, 5, h + 2, INK.k);
      for (const [i, [x, y, h]] of horn.entries()) {
        q.p(x, y, 3, h, i % 2 ? '#a8733c' : '#c48c4e');
        q.p(x, y, 3, 1, '#e8bc7c');
      }
      const fruit: [number, number, string][] = [[3, -5, '#c9303c'], [6, -8, '#e8a23a'], [7, -4, '#7a4fc0'], [10, -5, '#7a4fc0'], [9, -2, '#9a6fe0'], [3, -10, '#5a9a4e'], [12, -3, '#c9303c'], [4, -2, '#ffd23f']];
      for (const [x, y, c] of fruit) {
        q.p(x - 1, y - 1, 5, 5, INK.k);
        q.p(x, y, 3, 3, c);
        q.p(x, y, 1, 1, 'rgba(255,255,255,0.55)');
      }
    },
  },
  {
    id: 'feast', x: -362, y: 111, w: 48, h: 26,
    still(q) {
      shadow(q, 48);
      both(q, 18, -12, 3, 12, INK.N);
      box(q, -23, -14, 46, 3, INK.n, INK.m, INK.N);
      q.p(-14, -14, 28, 6, '#a8323c');
      q.p(-14, -9, 28, 1, INK.g);
      // the roast, a pie, bread and a jug
      q.art(['....mmmm...', '..mmnnnnm..', '.mnnnnnnnmw', 'mnnnnnnnNnw', '.NnnnnnNN..', 'wwwwwwwwwww'], -6, -20);
      q.p(-20, -17, 9, 3, '#c48c4e');
      q.p(-19, -18, 7, 1, '#e8bc7c');
      q.p(-17, -18, 1, 1, INK.R);
      q.p(-14, -18, 1, 1, INK.R);
      box(q, 14, -20, 4, 6, '#8a94aa', '#c9d1e0', INK.i);
      for (const x of [-9, 8]) {
        q.p(x, -20, 2, 6, INK.w);
        q.p(x + 1, -20, 1, 6, INK.W);
      }
    },
    live(q) {
      for (const x of [-9, 8]) {
        q.flame(x + 1, -21, 4, 2, undefined, x);
        q.glow(x + 1, -22, 16, '255,180,90', 0.26);
      }
    },
  },
  {
    id: 'sheaves', x: -400, y: 111, w: 24, h: 32,
    still(q) {
      shadow(q, 24);
      for (const [x, lean] of [[-6, -1], [6, 1]] as const) {
        for (let i = -4; i <= 4; i++) {
          for (let j = 0; j < 28; j++) {
            const out = Math.abs(j - 12) / 12;
            q.p(x + i * (0.45 + out * 0.6) + lean * (j / 12), -j - 1, 1, 1, (i + j) % 3 ? '#d6a43e' : '#a8762a');
          }
          q.p(x + i * 1.2 + lean * 2.4, -30 - (Math.abs(i) % 2), 2, 4, i % 2 ? '#f2cf6a' : '#e0b04a');
        }
        q.p(x - 3 + lean, -14, 7, 2, INK.R);
      }
    },
  },
  {
    id: 'applebarrel', x: -425, y: 111, w: 20, h: 22,
    still(q) {
      shadow(q, 20);
      box(q, -8, -14, 16, 14, INK.n, INK.m, INK.N);
      for (const x of [-4, 0, 4]) q.p(x, -13, 1, 12, INK.N);
      q.p(-9, -11, 18, 1, INK.i);
      q.p(-9, -4, 18, 1, INK.i);
      for (const [x, y] of [[-7, -17], [-2, -18], [3, -17], [-5, -20], [1, -21]]) {
        q.p(x - 1, y - 1, 6, 5, INK.k);
        q.p(x, y, 4, 4, INK.r);
        q.p(x, y, 1, 1, '#ff9aa0');
        q.p(x + 2, y - 1, 1, 1, INK.l);
      }
      q.p(10, -4, 5, 5, INK.k);
      q.p(11, -4, 3, 3, INK.r);
      q.p(11, -4, 1, 1, '#ff9aa0');
    },
  },
  {
    id: 'hay', x: -452, y: 111, w: 30, h: 26,
    still(q) {
      shadow(q, 30);
      box(q, -14, -14, 28, 14, '#c99a3c', '#f0cc72', '#8f6a24');
      for (let i = 0; i < 46; i++) q.p(-13 + scatter(i, 1) * 24, -13 + scatter(i, 2) * 12, 2, 1, scatter(i, 3) > 0.5 ? '#e8bf5e' : '#a87c2c');
      both(q, 6, -14, 2, 14, INK.N);
      q.art(['...lL...', '.OoooOoO', 'OoooOooO', 'OoooOooO', '.OooOoO.'], -11, -20);
      q.art(['..l..', '.yyG.', 'yyyyG', '.yyG.', 'yyyyG', 'yyyyG', '.yGG.'], 3, -21, { y: '#ffd23f' });
    },
  },

  // ---- the far end ----
  {
    id: 'rollofhonor', x: 310, y: 111, w: 26, h: 40,
    still(q, d) {
      shadow(q, 28);
      box(q, -12, -4, 24, 4, INK.s, '#a59bb4', INK.S);
      box(q, -10, -36, 20, 32, INK.s, '#b4aac4', INK.S);
      q.p(-6, -39, 12, 3, INK.s);
      q.p(-6, -39, 12, 1, '#b4aac4');
      q.p(-8, -33, 16, 26, INK.d);
      q.art(['..g..', '.gyG.', '.gyG.', 'ggggG', '..G..'], -2, -31);
      q.text(String(d.raids), 0, -15, 14, INK.y, 15);
      for (const y of [-12, -10]) q.p(-6, y, 12, 1, INK.S);
    },
  },
  {
    id: 'bookshelf', x: 340, y: 111, w: 32, h: 50,
    still(q) {
      shadow(q, 32);
      box(q, -15, -48, 30, 48, INK.N, INK.m, '#3a2414');
      const cloth = ['#a8323c', '#3f6fa8', '#c9a24a', '#4f8f5a', '#7a5fb0', '#b8663a', '#5c6274'];
      for (let s = 0; s < 4; s++) {
        const y = -46 + s * 11.5;
        q.p(-13, y, 26, 10, '#1a1018');
        let x = -13;
        for (let i = 0; x < 11; i++) {
          if (s === 1 && i === 3) {
            q.art(SKULL, x, y + 2);
            x += 9;
            continue;
          }
          const w = 2 + Math.round(scatter(i, s * 7));
          const h = 7 + Math.round(scatter(i + 3, s) * 2.4);
          if (scatter(i, s + 20) > 0.12) {
            const c = cloth[Math.floor(scatter(i * 3, s * 5) * cloth.length)];
            q.p(x, y + 10 - h, w, h, c);
            q.p(x, y + 10 - h, 1, h, 'rgba(255,255,255,0.18)');
            q.p(x, y + 12 - h, w, 1, 'rgba(255,230,160,0.55)');
          }
          x += w;
        }
        q.p(-14, y + 10, 28, 1, INK.m);
      }
    },
  },
  {
    id: 'hearth', x: 382, y: 111, w: 44, h: 46,
    still(q) {
      shadow(q, 46);
      box(q, -14, -84, 28, 42, INK.S, INK.s, INK.d);
      for (let y = -80; y < -44; y += 5) for (let x = y % 2 ? -12 : -9; x < 12; x += 7) q.p(x, y, 5, 1, '#3c3448');
      box(q, -20, -38, 40, 38, INK.S, INK.s, INK.d);
      for (let j = 0; j < 6; j++) {
        both(q, 13, -36 + j * 6, 6, 5, j % 2 ? '#6a607a' : '#5e546c');
        both(q, 13, -36 + j * 6, 6, 1, '#857a96');
      }
      box(q, -22, -43, 44, 4, INK.n, INK.m, INK.N);
      for (let j = 0; j < 26; j++) {
        const w = Math.min(24, 14 + j * 3);
        q.p(-w / 2, -28 + j, w, 1, '#0c070d');
      }
      q.p(-9, -4, 18, 3, INK.N);
      q.p(-7, -6, 14, 2, INK.n);
      // a clock and two candlesticks on the mantel
      q.p(-3, -49, 6, 6, INK.k);
      q.p(-2, -48, 4, 4, INK.w);
      q.p(0, -48, 1, 2, INK.k);
      both(q, 13, -48, 2, 5, INK.w, INK.W);
    },
    live(q) {
      const k = 0.85 + 0.15 * Math.sin(q.t * 5) * Math.sin(q.t * 3.3);
      q.flame(-4, -6, 11, 8, undefined, 2);
      q.flame(4, -6, 13, 8, undefined, 7);
      q.flame(0, -6, 17, 9, undefined, 0);
      q.glow(0, -12, 54 * k, '255,140,55', 0.5);
      if (!q.calm && Math.random() < 0.06) q.spark((Math.random() - 0.5) * 12, -14, (Math.random() - 0.5) * 6, -20, INK.o, 0.8);
    },
  },
  {
    id: 'stockings', x: 382, y: 111, w: 44, h: 0,
    still(q) {
      // hung from the mantel, or from a rail where there's no hearth
      q.p(-22, -42, 44, 1, INK.k);
      [['#c9303c', '#7d1822'], ['#4f8f5a', '#2f5f38'], ['#c9303c', '#7d1822'], ['#4f8fd0', '#2c5a92']].forEach(([c, dark], i) => {
        const x = -20 + i * 11;
        q.p(x - 1, -42, 6, 13, INK.k);
        q.p(x - 1, -34, 9, 5, INK.k);
        q.p(x, -41, 4, 11, c);
        q.p(x, -33, 7, 3, c);
        q.p(x + 3, -39, 1, 6, dark);
        q.p(x, -31, 7, 1, dark);
        q.p(x - 1, -42, 6, 3, '#f3ead6');
        if (i === 2) q.p(x + 1, -45, 2, 3, INK.g);
      });
    },
  },
  {
    id: 'houndbed', x: 398, y: 126, w: 30, h: 10,
    still(q) {
      shadow(q, 30);
      q.p(-14, -6, 28, 6, INK.k);
      q.p(-13, -6, 26, 5, '#7a4630');
      q.p(-13, -6, 26, 1, '#b07050');
      q.p(-10, -5, 20, 3, '#c9a27c');
      q.p(-10, -5, 20, 1, '#e8cba4');
      q.p(0, -7, 8, 1, INK.w);
      for (const x of [-1, 7]) q.p(x, -8, 2, 3, INK.w);
    },
  },
  {
    id: 'cauldron', x: 424, y: 111, w: 26, h: 26,
    still(q) {
      shadow(q, 26);
      for (const x of [-9, -2, 5]) q.p(x, -3, 5, 2, INK.N);
      both(q, 7, -4, 2, 4, INK.I);
      const w = [20, 18, 20, 22, 22, 22, 22, 20, 18, 14];
      w.forEach((wide, j) => {
        q.p(-wide / 2 - 1, -20 + j * 1.7, wide + 2, 3, INK.k);
      });
      w.forEach((wide, j) => {
        q.p(-wide / 2, -20 + j * 1.7, wide, 2, j ? INK.I : INK.i);
        if (j) q.p(-wide / 2 + 2, -20 + j * 1.7, 2, 2, INK.i);
      });
    },
    live(q) {
      q.p(-9, -21, 18, 2, '#6fd23a');
      for (let i = 0; i < 4; i++) {
        const k = (q.t * 0.7 + i * 0.27) % 1;
        const s = k < 0.7 ? 2 : 3;
        q.p(-7 + i * 4, -21 - Math.round(k * 3), s, s, k < 0.8 ? '#a8f05a' : '#dcffa0');
      }
      q.flame(-4, -1, 4, 4, undefined, 3);
      q.flame(4, -1, 4, 4, undefined, 8);
      q.glow(0, -22, 26, '120,230,70', 0.3 + 0.06 * Math.sin(q.t * 2.6));
      if (!q.calm && Math.random() < 0.05) q.spark((Math.random() - 0.5) * 14, -24, 0, -9, '#a8f05a', 1.6, 0, 1);
    },
  },
  {
    id: 'gingerhouse', x: 452, y: 111, w: 28, h: 34,
    still(q) {
      shadow(q, 28);
      box(q, -11, -16, 22, 16, '#b8743c', '#dc9a5c', '#84502a');
      for (let j = 0; j < 13; j++) {
        const w = 4 + j * 2;
        q.p(-w / 2 - 1, -30 + j, w + 2, 1, INK.k);
        q.p(-w / 2, -30 + j, w, 1, '#8f5630');
        q.p(-w / 2, -30 + j, 2, 1, '#ffffff');
        q.p(w / 2 - 2, -30 + j, 2, 1, '#dfe8f5');
      }
      q.p(5, -31, 4, 7, '#b8743c');
      q.p(4, -32, 6, 2, '#ffffff');
      q.p(-3, -9, 6, 9, '#6a3a1e');
      q.p(-4, -10, 8, 1, '#ffffff');
      q.p(1, -5, 1, 1, INK.g);
      [['#ff5a66', -9, -21], ['#6fe07a', -4, -24], ['#ffd23f', 2, -21], ['#6fe3ff', 7, -20], ['#ff5a66', -10, -3], ['#6fe3ff', 9, -3]].forEach(([c, x, y]) => q.p(x as number, y as number, 2, 2, c as string));
      for (let x = -11; x < 11; x += 3) q.p(x, -17, 2, 2 + Math.round(scatter(x, 1) * 2), '#ffffff');
    },
    live(q) {
      for (const x of [-9, 5]) q.p(x, -12, 4, 4, '#ffd97a');
      q.p(-7, -12, 1, 4, '#ffffff');
      q.p(7, -12, 1, 4, '#ffffff');
      q.glow(0, -10, 24, '255,200,110', 0.24);
    },
  },
  { id: 'skulls', x: -300, y: 125, w: 30, h: 22, still: skulls },
  { id: 'skulls', x: 302, y: 125, w: 30, h: 22, still: skulls },

  // ---- hung on the wall ----
  {
    id: 'greatbell', x: -160, y: 64, w: 34, h: 50,
    still(q) {
      box(q, -19, -54, 38, 4, INK.n, INK.m, INK.N);
      both(q, 15, -50, 3, 3, INK.i);
    },
    live(q) {
      // it tolls every few seconds
      const at = q.t % 5;
      const swing = q.calm ? 0 : Math.sin(at * 4.2) * Math.exp(-at * 0.9) * 5;
      const rows = [4, 8, 11, 13, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 22, 25, 28];
      q.p(-1, -50, 2, 6, INK.i);
      rows.forEach((w, j) => {
        const x = Math.round((swing * (j + 4)) / 16);
        q.p(x - w / 2 - 1, -44 + j * 1.6, w + 2, 3, INK.k);
      });
      rows.forEach((w, j) => {
        const x = Math.round((swing * (j + 4)) / 16);
        const band = j === 5 || j === 13;
        q.p(x - w / 2, -44 + j * 1.6, w, 2, band ? '#8f5c1e' : '#c98f38');
        q.p(x - w / 2 + 2, -44 + j * 1.6, Math.max(1, w / 5), 2, band ? '#c98f38' : '#ffdf8c');
        q.p(x + w / 2 - w / 4, -44 + j * 1.6, w / 4, 2, '#8a5a1e');
      });
      q.p(Math.round(swing * 1.7) - 2, -17, 4, 4, INK.I);
      if (!q.calm && at < 1.2) q.glow(0, -30, 30 + at * 40, '255,210,120', 0.28 * (1 - at / 1.2));
    },
  },
  ...[-88, 88].map((x, i): Piece => ({
    id: 'raidbanners', x, y: 52, w: 20, h: 42,
    still(q) {
      const [cloth, dark] = i ? ['#2f5a9a', '#1c3866'] : ['#a8242f', '#66121c'];
      box(q, -11, -42, 22, 2, INK.n, INK.m, INK.N);
      for (let j = 0; j < 38; j++) {
        const ragged = j > 28 ? Math.round(scatter(j, i) * 3 + (j - 28) * 0.4) : 0;
        q.p(-9 + ragged, -40 + j, 18 - ragged * 2, 1, cloth);
        q.p(5 - ragged, -40 + j, 4, 1, dark);
        q.p(-9 + ragged, -40 + j, 1, 1, INK.G);
      }
      q.art(['...gg...', '..gyyg..', '..gyyg..', '.gyyyyG.', '.gyyyyG.', 'gggggggG', '...GG...'], -4, -30);
    },
  })),
  ...[-124, 124].map((x, i): Piece => ({
    id: 'chandelier', x, y: 34, w: 34, h: 30,
    live(q) {
      const sway = q.calm ? 0 : Math.round(Math.sin(q.t * 0.8 + i) * 1);
      for (let y = -30; y < -12; y += 2) q.p(0, y, 1, 1, INK.i);
      for (let k = 0; k < 6; k++) {
        q.p(-k * 2.4 + sway, -12 + k, 2, 1, INK.i);
        q.p(k * 2.4 - 1 + sway, -12 + k, 2, 1, INK.i);
      }
      q.p(-16 + sway, -7, 32, 4, INK.k);
      q.p(-15 + sway, -6, 30, 2, INK.I);
      q.p(-15 + sway, -6, 30, 1, INK.i);
      for (let k = 0; k < 5; k++) {
        const cx = -13 + k * 6 + sway;
        q.p(cx, -11, 2, 5, INK.w);
        q.flame(cx + 1, -12, 4, 2, undefined, k * 2 + i);
      }
      q.glow(sway, -9, 40, '255,185,95', 0.4);
    },
  })),
  {
    id: 'bossskull', x: 382, y: 54, w: 36, h: 28,
    still(q) {
      box(q, -9, -22, 18, 22, INK.N, INK.m, '#3a2414');
      const half = [
        'k.........',
        'wk........',
        'wwk....kkk',
        '.wwkkkkwww',
        '..wwwwkwww',
        '...kkkkwkk',
        '......kwkk',
        '......kwww',
        '......kwww',
        '.......kww',
        '.......kwk',
        '.......kww',
        '........kk',
      ];
      q.art(half.map((r) => r.replace(/w/g, 'w') + [...r].reverse().join('').replace(/w/g, 'W')), -10, -20, { W: '#cfc2a8' });
      q.p(-1, -13, 2, 2, INK.k);
    },
    live(q) {
      const a = 0.6 + 0.4 * Math.sin(q.t * 1.6);
      for (const x of [-3, 2]) q.p(x, -15, 1, 1, a > 0.5 ? '#ff6a5e' : '#a8242f');
      q.glow(0, -14, 16, '255,70,60', 0.2 * a);
    },
  },
  {
    id: 'manybanner', x: 424, y: 66, w: 24, h: 50,
    still(q) {
      box(q, -12, -50, 24, 2, INK.n, INK.m, INK.N);
      for (let j = 0; j < 44; j++) {
        const cut = j > 34 ? j - 34 : 0;
        q.p(-10, -48 + j, 20, 1, '#d9e0f0');
        q.p(6, -48 + j, 4, 1, '#a9b4cc');
        q.p(-10, -48 + j, 1, 1, INK.g);
        q.p(9, -48 + j, 1, 1, INK.G);
        if (cut) q.p(-cut, -48 + j, cut * 2, 1, 'rgba(14,9,20,0.96)');
      }
      // a ring of small flames, one for everyone who came
      for (let i = 0; i < 12; i++) q.p(Math.round(Math.sin((i / 12) * Math.PI * 2) * 6) - 1, -33 + Math.round(Math.cos((i / 12) * Math.PI * 2) * 6), 2, 2, i % 3 ? '#5f7fe0' : '#e0a13a');
      q.p(-1, -34, 2, 4, '#e0a13a');
    },
  },
];

function brazier(q: Pen) {
  shadow(q, 14);
  both(q, 3, -8, 1, 8, INK.I);
  q.p(-1, -10, 2, 9, INK.I);
  for (const [j, w] of [12, 12, 10, 7].entries()) {
    q.p(-w / 2 - 1, -14 + j, w + 2, 2, INK.k);
    q.p(-w / 2, -14 + j, w, 1, j ? INK.I : '#8a94aa');
  }
}

function fire(q: LivePen, seed: number) {
  const k = 0.88 + 0.12 * Math.sin(q.t * 6 + seed) * Math.sin(q.t * 2.9);
  q.flame(0, -14, 13, 8, undefined, seed);
  q.glow(0, -18, 40 * k, '255,150,60', 0.42);
  if (!q.calm && Math.random() < 0.04) q.spark((Math.random() - 0.5) * 6, -20, (Math.random() - 0.5) * 6, -16, INK.o, 0.9);
}

/** Along the front of the hall, one to every other flagstone. */
export function jackRow(q: LivePen, x: number, seed: number) {
  const k = 0.7 + 0.3 * Math.sin(q.t * 7 + seed) * Math.sin(q.t * 3.1 + seed);
  pumpkin(q, x - 6, -10);
  q.glow(x, -5, 18, '255,150,40', 0.3 * k);
}
