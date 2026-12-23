// The omens' tarot cards: 48x70 pixel art drawn on a canvas. A gilt frame round a small window of
// sky, the omen's picture in its own light, and something drifting across it (snow, embers, blood).
import { iconCanvas } from './relic-icons';
import { OMEN_BY_ID, type OmenId } from './omens';
import { mulberry32, hashSeed } from './rng';

export const CARD_W = 48;
export const CARD_H = 70;
type Drift = { color: string; dy: number; dx: number; n: number; tall?: number };
const DRIFT: Record<OmenId, Drift> = {
  drywells: { color: '#d8b070', dy: 0.6, dx: 2.4, n: 9 },
  bloodmoon: { color: '#e8414f', dy: 7, dx: 0, n: 8, tall: 2 },
  crackedhalls: { color: '#cfc4e8', dy: 5, dx: 0, n: 8 },
  hotforge: { color: '#ffc04a', dy: -9, dx: 1, n: 12 },
  crowdedgraves: { color: '#9af0c0', dy: -2.4, dx: 0.8, n: 9 },
  elitecourt: { color: '#ffe08a', dy: 1.6, dx: 0, n: 10 },
  cursedbargains: { color: '#ff8ad8', dy: -3.4, dx: 0, n: 9 },
  firstfrost: { color: '#ffffff', dy: 5, dx: 1.6, n: 15 },
};
const GOLD = ['#7a5216', '#c08a24', '#f6c64e', '#fff3b0'];

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => `rgb(${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t)).join(',')})`;

/** The gilt frame, shared by the front and the back. */
function frame(c: CanvasRenderingContext2D) {
  const box = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  box(1, 0, CARD_W - 2, CARD_H, '#140b1a');
  box(0, 1, CARD_W, CARD_H - 2, '#140b1a');
  box(1, 1, CARD_W - 2, CARD_H - 2, GOLD[1]);
  box(1, 1, CARD_W - 2, 1, GOLD[3]);
  box(1, 1, 1, CARD_H - 2, GOLD[2]);
  box(1, CARD_H - 2, CARD_W - 2, 1, GOLD[0]);
  box(CARD_W - 2, 1, 1, CARD_H - 2, GOLD[0]);
  box(3, 3, CARD_W - 6, CARD_H - 6, '#140b1a');
}

/** Corner flourishes over the window. */
function corners(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const px = (x: number, y: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
  for (const [sx, sy, X, Y] of [[1, 1, x0, y0], [-1, 1, x1, y0], [1, -1, x0, y1], [-1, -1, x1, y1]] as const) {
    for (let i = 0; i < 5; i++) { px(X + sx * i, Y, GOLD[2]); px(X, Y + sy * i, GOLD[2]); }
    px(X + sx, Y + sy, GOLD[3]); px(X + sx * 2, Y + sy, GOLD[1]); px(X + sx, Y + sy * 2, GOLD[1]); px(X + sx * 3, Y + sy, GOLD[0]); px(X + sx, Y + sy * 3, GOLD[0]);
  }
}

/** The card's face at a moment in time (seconds). False while the icons are still loading. */
export function drawOmenCard(c: CanvasRenderingContext2D, id: OmenId, t: number): boolean {
  const icon = iconCanvas(`o:${id}`);
  if (!icon) return false;
  const def = OMEN_BY_ID[id];
  const x0 = 4, y0 = 4, x1 = CARD_W - 5, y1 = 57;
  c.clearRect(0, 0, CARD_W, CARD_H);
  frame(c);
  // Sky: six bands with a dithered row between each.
  const bands = 6, H = y1 - y0 + 1, bh = H / bands;
  for (let y = 0; y < H; y++) {
    const b = Math.floor(y / bh);
    c.fillStyle = mix(def.sky[0], def.sky[1], b / (bands - 1));
    c.fillRect(x0, y0 + y, x1 - x0 + 1, 1);
    if (b + 1 < bands && (b + 1) * bh - y <= 2) {
      c.fillStyle = mix(def.sky[0], def.sky[1], (b + 1) / (bands - 1));
      for (let x = x0 + (y % 2); x <= x1; x += 2) c.fillRect(x, y0 + y, 1, 1);
    }
  }
  const rng = mulberry32(hashSeed('omen-card', id));
  // Stars in the top half, each twinkling in its own time.
  for (let i = 0; i < 12; i++) {
    const x = x0 + 1 + Math.floor(rng() * (x1 - x0 - 1)), y = y0 + 1 + Math.floor(rng() * 24), p = rng() * 6;
    c.globalAlpha = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(t * 1.7 + p));
    c.fillStyle = '#fff6e0';
    c.fillRect(x, y, 1, 1);
  }
  // Rays turning slowly behind the picture, and its glow.
  const cx = CARD_W / 2, cy = 30;
  const glow = rgb(def.glow);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
    if (d > 27) continue;
    const a = Math.atan2(dy, dx) + t * 0.12;
    const ray = Math.cos(a * 8) > 0.35 ? 1 : 0;
    const v = Math.max(0, 1 - d / 27) * (0.22 + 0.05 * Math.sin(t * 1.4)) + (d < 25 ? ray * 0.13 : 0);
    const step = Math.floor(v * 10 + ((x + y) % 2 ? 0.5 : 0)) / 10;
    if (step <= 0) continue;
    c.globalAlpha = Math.min(0.6, step);
    c.fillStyle = `rgb(${glow.join(',')})`;
    c.fillRect(x, y, 1, 1);
  }
  c.globalAlpha = 1;
  // The ground: a low hill with crosses on it.
  c.fillStyle = mix(def.sky[0], '#07040b', 0.55);
  for (let x = x0; x <= x1; x++) {
    const h = Math.round(8 + 1.6 * Math.sin(x * 0.22 + def.id.length) + 1.2 * Math.sin(x * 0.53));
    c.fillRect(x, y1 - h + 1, 1, h);
  }
  for (const [x, h] of [[8, 7], [38, 6]] as const) { c.fillRect(x, y1 - 8 - h, 2, h + 3); c.fillRect(x - 1, y1 - 6 - h, 4, 1); }
  // The picture, bobbing a pixel, with its shadow on the ground.
  const bob = Math.sin(t * 1.3) > 0 ? 0 : 1;
  c.globalAlpha = 0.45; c.fillStyle = '#07040b'; c.fillRect(cx - 9, y1 - 6, 18, 2); c.fillRect(cx - 7, y1 - 4, 14, 1); c.globalAlpha = 1;
  c.drawImage(icon, 0, 0, 24, 24, cx - 12, cy - 12 + bob + 2, 24, 24);
  const dr = DRIFT[id];
  for (let i = 0; i < dr.n; i++) {
    const w = x1 - x0 + 1, h = y1 - y0 + 1, sp = 0.7 + rng() * 0.6;
    const x = x0 + ((((rng() * w + dr.dx * t * sp + Math.sin(t * 1.1 + i) * 1.4) % w) + w) % w), y = y0 + ((((rng() * h + dr.dy * t * sp) % h) + h) % h);
    c.globalAlpha = 0.85; c.fillStyle = dr.color;
    c.fillRect(Math.floor(x), Math.floor(y), 1, Math.min(dr.tall ?? 1, y1 - Math.floor(y) + 1));
  }
  c.globalAlpha = 1;
  corners(c, x0, y0, x1, y1);
  // The nameplate: a gilt bar with a stone in the omen's colour.
  c.fillStyle = GOLD[0]; c.fillRect(4, 58, CARD_W - 8, 1);
  c.fillStyle = '#241430'; c.fillRect(4, 59, CARD_W - 8, 7);
  c.fillStyle = GOLD[1]; c.fillRect(8, 62, 11, 1); c.fillRect(29, 62, 11, 1);
  c.fillStyle = GOLD[2]; c.fillRect(20, 62, 1, 1); c.fillRect(27, 62, 1, 1); c.fillRect(8, 61, 1, 3); c.fillRect(39, 61, 1, 3);
  c.fillStyle = mix(def.glow, '#07040b', 0.35); c.fillRect(22, 60, 4, 5); c.fillRect(21, 61, 6, 3);
  c.fillStyle = def.glow; c.fillRect(22, 61, 3, 2); c.fillStyle = '#ffffff'; c.fillRect(22, 61, 1, 1);
  return true;
}

const EYE = ['...kkkkkkkk...', '.kkgggggggGkk.', 'kgggwwwwwwgGGk', 'kggwwvkkvwwGGk', 'kggwwvkkvwwGGk', 'kgggwwwwwwgGGk', '.kkgggggggGkk.', '...kkkkkkkk...'];
const EYE_PAL: Record<string, string> = { k: '#140b1a', g: GOLD[2], G: GOLD[1], w: '#f6efdc', v: '#a070f0' };

/** The back of every card: an eye in a lattice. */
export function drawCardBack(c: CanvasRenderingContext2D) {
  c.clearRect(0, 0, CARD_W, CARD_H);
  frame(c);
  for (let y = 4; y < CARD_H - 4; y++) for (let x = 4; x < CARD_W - 4; x++) {
    const a = (x + y) % 8, b = (x - y + 800) % 8;
    c.fillStyle = a === 0 && b === 0 ? GOLD[1] : a === 0 || b === 0 ? '#5a3480' : '#2a1640';
    c.fillRect(x, y, 1, 1);
  }
  c.fillStyle = '#140b1a'; c.fillRect(14, 28, 20, 14); c.fillRect(12, 31, 24, 8);
  EYE.forEach((row, y) => [...row].forEach((k, x) => { if (k !== '.') { c.fillStyle = EYE_PAL[k]; c.fillRect(17 + x, 31 + y, 1, 1); } }));
  corners(c, 5, 5, CARD_W - 6, CARD_H - 6);
}

export const omenCanvas = (id: OmenId, cls = '') => `<canvas class="omen-card ${cls}" data-omen="${id}" width="${CARD_W}" height="${CARD_H}" aria-hidden="true"></canvas>`;

/** Keep every card inside `root` drawn (moving, or still when `calm`) for as long as it's on screen. */
export function runOmenCards(root: ParentNode, calm: boolean) {
  const cards = [...root.querySelectorAll<HTMLCanvasElement>('canvas.omen-card')];
  if (!cards.length) return;
  for (const cv of cards) if (!cv.dataset.omen) drawCardBack(cv.getContext('2d')!);
  const faces = cards.filter((cv) => cv.dataset.omen);
  let last = -1;
  const step = (now: number) => {
    const live = faces.filter((cv) => cv.isConnected);
    if (!live.length) return;
    // Twelve pictures a second: enough for drifting snow, and light on a phone.
    if (now - last > 80) {
      last = now;
      const drawn = live.map((cv) => drawOmenCard(cv.getContext('2d')!, cv.dataset.omen as OmenId, calm ? 2 : now / 1000));
      if (calm && drawn.every(Boolean)) return;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
