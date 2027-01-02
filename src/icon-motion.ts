// The relic icons in motion: flames flicker, hearts beat, the Dracolich blinks. Each relic's loop is
// made from its still icon (24x24 pixels) by the little steps below, so there's no extra art to
// download, and each loop starts (and ends) on the icon as it was drawn.

export const FRAMES = 24;
export const FRAME_MS = 110;
const N = 24;
const EDGE = 0x140b1a;

/** 24 by 24 colours as 0xRRGGBB, or -1 where the icon is empty. */
export type Grid = Int32Array;
/** Changes a frame in place. `u` is how far through the loop it is, 0 to 1. */
type Step = (p: Grid, i: number, u: number) => void;
type Box = [x0: number, y0: number, x1: number, y1: number];
type Pick = (c: number, x: number, y: number) => boolean;

const ALL: Box = [0, 0, 23, 23];
const TAU = Math.PI * 2;
const parts = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const blend = (a: number, b: number, k: number) => {
  const [p, q] = [parts(a), parts(b)];
  return p.reduce((n, v, i) => (n << 8) | Math.round(v + (q[i] - v) * k), 0);
};
const get = (p: Grid, x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? -1 : p[y * N + x]);
const put = (p: Grid, x: number, y: number, c: number) => {
  if (x >= 0 && y >= 0 && x < N && y < N) p[y * N + x] = c;
};
const wave = (u: number, turns = 1, at = 0) => Math.sin((u * turns + at) * TAU);
const among = (...cs: number[]): Pick => (c) => cs.includes(c);

const GREEN = among(0xc0ffe0, 0x5cd49a, 0x2a8a5a);
const GOLD = among(0xfff3b0, 0xf6c64e, 0xc08a24);
const VIOLET = among(0xe0c8ff, 0xa070f0, 0x6a3cc0);
const RED = among(0xff9aa4, 0xe8414f, 0xa82234);
const ICE = among(0xd8f8ff, 0x7fd0f0, 0x3a8cc8);
/** Anything but the dark lines and shadows. */
const BRIGHT: Pick = (c) => parts(c).reduce((a, b) => a + b) > 230;

/** Redraw part of the icon, each pixel taken from somewhere else in it. */
const remap = (p: Grid, [x0, y0, x1, y1]: Box, from: (x: number, y: number) => [number, number]) => {
  const was = p.slice();
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const [a, b] = from(x, y);
    p[y * N + x] = get(was, Math.round(a), Math.round(b));
  }
};

/** A flame: its rows lick sideways, more toward the tip, and stand still at the foot. */
const flame = (box: Box, reach = 1.6, turns = 3): Step => (p, _i, u) =>
  remap(p, box, (x, y) => {
    const up = (box[3] - y) / (box[3] - box[1] || 1);
    return [x - Math.round(reach * up ** 1.2 * (wave(u, turns, y * 0.11) - wave(0, turns, y * 0.11))), y];
  });

/** A heartbeat: twice in quick succession, a pixel wider and taller all round. */
const beat = (cx = 12, cy = 12, box: Box = ALL): Step => (p, i) => {
  const k = i % 12;
  if (k !== 2 && k !== 3 && k !== 6) return;
  remap(p, box, (x, y) => [x + (x < cx - 4 ? 1 : x > cx + 3 ? -1 : 0), y + (y < cy - 3 ? 1 : y > cy + 2 ? -1 : 0)]);
};

/** Light runs across what `on` picks, from corner to corner, between two frames. */
const glint = (on: Pick = BRIGHT, from = 4, to = 13, flip = false): Step => (p, i) => {
  if (i < from || i > to) return;
  const at = -3 + ((i - from) / (to - from)) * 50;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = get(p, x, y);
    const d = Math.abs((flip ? N - 1 - x : x) + y - at);
    if (c >= 0 && c !== EDGE && d < 3 && on(c, x, y)) put(p, x, y, blend(c, 0xffffff, d < 1.5 ? 0.85 : 0.4));
  }
};

/** What `on` picks swells with light and fades again. */
const glow = (on: Pick, to = 0xffffff, k = 0.55, turns = 1, box: Box = ALL): Step => (p, _i, u) => {
  const a = k * (0.5 - 0.5 * Math.cos(u * turns * TAU));
  for (let y = box[1]; y <= box[3]; y++) for (let x = box[0]; x <= box[2]; x++) {
    const c = get(p, x, y);
    if (c >= 0 && on(c, x, y)) put(p, x, y, blend(c, to, a));
  }
};

/** Dark sockets light up, hold, and go out. */
const eyes = (cells: [number, number][], color: number, core = 0xffffff, from = 5, to = 17): Step => (p, i) => {
  if (i < from || i > to) return;
  const k = Math.min(1, (i - from + 1) / 3, (to - i + 1) / 3);
  for (const [x, y] of cells) put(p, x, y, blend(get(p, x, y), i % 6 === 2 ? core : color, k));
};

/** Lightning: what `on` picks flashes white, and sparks jump off its ends. */
const zap = (on: Pick, ends: [number, number][], at = [4, 6, 15], color = 0xfff3b0): Step => (p, i) => {
  const hit = at.includes(i);
  const near = at.some((a) => i === a + 1);
  if (!hit && !near) return;
  for (let k = 0; k < N * N; k++) if (p[k] >= 0 && on(p[k], k % N, Math.floor(k / N))) p[k] = blend(p[k], 0xffffff, hit ? 0.9 : 0.4);
  ends.forEach(([x, y], n) => {
    const out = hit ? 0 : 1;
    const [dx, dy] = [[1, -1], [-1, 1], [1, 1], [-1, -1]][(n + i) % 4];
    put(p, x + dx * out, y + dy * out, hit ? 0xffffff : color);
    if (hit) put(p, x + dx, y + dy, color);
  });
};

/** A four-pointed star that opens and shuts. */
const twinkle = (x: number, y: number, at: number, color = 0xffffff): Step => (p, i) => {
  const k = i - at;
  if (k < 0 || k > 4) return;
  const arm = [0, 1, 2, 1, 0][k];
  for (let a = 1; a <= arm; a++) for (const [dx, dy] of [[a, 0], [-a, 0], [0, a], [0, -a]]) put(p, x + dx, y + dy, color);
  put(p, x, y, 0xffffff);
};

/** A speck that travels: [x, y] to [x, y] over some frames, cooling through its colours. */
const mote = (a: [number, number], b: [number, number], from: number, frames: number, colors: number[], size = 1, behind = true): Step => (p, i) => {
  const k = (i - from + FRAMES) % FRAMES; // (one still in the air as the loop ends carries on in the next)
  if (k >= frames) return;
  const q = k / (frames - 1 || 1);
  const x = Math.round(a[0] + (b[0] - a[0]) * q + Math.sin(q * 7 + a[0]) * 0.6);
  const y = Math.round(a[1] + (b[1] - a[1]) * q);
  const c = colors[Math.min(colors.length - 1, Math.floor(q * colors.length))];
  for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) if (!behind || get(p, x + dx, y + dy) < 0) put(p, x + dx, y + dy, c);
};

const EMBERS = [0xfff6c0, 0xffc04a, 0xf07a2a, 0xb8401c];
const SOULS = [0xffffff, 0xc0ffe0, 0x5cd49a, 0x2a8a5a];
const SNOW = [0xffffff, 0xd8f8ff];
const BLOOD = [0xff9aa4, 0xe8414f, 0xe8414f, 0xa82234];
const embers = (y: number, ...xs: number[]): Step[] => xs.map((x, n) => mote([x, y], [x + (n % 2 ? 2 : -2), y - 11], 2 + ((n * 7) % 12), 9, EMBERS));
const souls = (y: number, ...xs: number[]): Step[] => xs.map((x, n) => mote([x, y], [x + (n % 2 ? 1 : -1), y - 8], (n * 7) % FRAMES, 12, SOULS));
const snow = (...xs: number[]): Step[] => xs.map((x, n) => mote([x, 0], [x - 2, 21], 1 + ((n * 4) % 9), 14, SNOW, 1, false));

/** A bell on its hook: each row swings further than the one above. */
const swing = (box: Box, reach = 1.6, turns = 2): Step => (p, _i, u) =>
  remap(p, box, (x, y) => [x - Math.round(reach * ((y - box[1]) / (box[3] - box[1])) * wave(u, turns)), y]);

/** Cloth and wings: each column rises and falls after the last, held still at `pin`. */
const flap = (box: Box, pin: number, reach = 1.4, turns = 2, lag = 0.06): Step => (p, _i, u) =>
  remap(p, box, (x, y) => {
    const far = Math.abs(x - pin) / Math.max(1, Math.max(pin - box[0], box[2] - pin));
    return [x, y - Math.round(reach * far * (wave(u, turns, -Math.abs(x - pin) * lag) - wave(0, turns, -Math.abs(x - pin) * lag)))];
  });

/** Part of it drifts up and down a pixel. */
const bob = (box: Box, turns = 1, reach = 1): Step => (p, _i, u) => {
  const d = Math.round(reach * (0.5 - 0.5 * Math.cos(u * turns * TAU)));
  if (d) remap(p, box, (x, y) => [x, y + d > box[3] ? box[3] : y + d]);
};

/** A shiver, side to side, for a few frames. */
const rattle = (from: number, to: number, box: Box = ALL): Step => (p, i) => {
  if (i < from || i > to) return;
  const d = i % 2 ? 1 : -1;
  remap(p, box, (x, y) => [x + d, y]);
};

/** A coin or a card turning over: narrower to an edge, and back. */
const turnOver = (from: number, frames: number, cx: number): Step => (p, i) => {
  const k = i - from;
  if (k < 0 || k >= frames) return;
  const wide = Math.max(0.12, Math.abs(Math.cos((k / frames) * Math.PI)));
  remap(p, ALL, (x, y) => [cx + (x - cx) / wide, y]);
};

/** Three blades going round (a third of a turn a loop would do, but it goes round twice as fast as it slows). */
const spin = (cx: number, cy: number, turns: number): Step => (p, _i, u) => {
  const a = -u * turns * TAU;
  if (u) remap(p, ALL, (x, y) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
};

/** The Dracolich's eye: the iris slides over the bone to look about, then the lids meet over it. */
const eyeball: Step = (p, i) => {
  const look = [0, 0, 0, 0, -1, -2, -2, -2, -2, -2, -1, 0, 1, 2, 2, 2, 2, 1, 0, 0, 0, 0, 0, 0][i];
  const lid = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 1, 1, 0.5, 0, 0][i];
  const iris = (x: number, y: number) => x >= 7 && x <= 16 && y >= 7 && y <= 16 && [0xc0ffe0, 0x5cd49a, 0x2a8a5a, 0x144a30, 0x2c1a34, 0xffffff].includes(get(p, x, y));
  const cells: [number, number, number][] = [];
  for (let y = 7; y <= 16; y++) for (let x = 7; x <= 16; x++) if (iris(x, y)) cells.push([x, y, get(p, x, y)]);
  if (!look && !lid) return;
  // The bone behind the iris, from whichever side is nearer.
  const was = p.slice();
  for (const [x, y] of cells) {
    let l = x;
    let r = x;
    while (cells.some((c) => c[0] === l && c[1] === y)) l--;
    while (cells.some((c) => c[0] === r && c[1] === y)) r++;
    put(p, x, y, was[y * N + (x - l <= r - x ? l : r)]);
  }
  // Lids of the same bone come down (and up a little) to meet along a curve.
  const half = lid === 0.5;
  for (const [x, y, c] of cells) if (!lid || (half && y > 10 && y < 15)) put(p, x + look, y, c);
  if (lid) for (let x = 4; x <= 19; x++) {
    const sag = Math.round(2 * Math.sin(((x - 3.5) / 16) * Math.PI));
    const top = half ? 8 + sag : 11 + sag;
    put(p, x, top, 0x2c1a34);
    if (x > 5 && x < 18) put(p, x, top + 1, half ? 0x144a30 : 0x6e6050);
    if (!half && x > 5 && x < 18 && x % 3 === 0) put(p, x, top + 2, 0x2c1a34); // (lashes, of a sort)
  }
};

/** The Sun Eater's corona: the fire round the dark licks out and in, chasing round it. */
const corona: Step = (p, _i, u) =>
  remap(p, ALL, (x, y) => {
    const [dx, dy] = [x - 11.5, y - 11.5];
    const r = Math.hypot(dx, dy);
    if (r < 8) return [x, y];
    const a = Math.atan2(dy, dx);
    const pull = 1 + 0.13 * (wave(u, 2, (a / TAU) * 4) - wave(0, 2, (a / TAU) * 4));
    return [11.5 + dx * pull, 11.5 + dy * pull];
  });

/** The whirlwind: every turn of it swings round after the one above. */
const whirlwind: Step = (p, _i, u) => remap(p, ALL, (x, y) => [x - Math.round(1.7 * (wave(u, 3, -y * 0.09) - wave(0, 3, -y * 0.09))), y]);

/** Specks drawn on the still icon (the Book of the Dead's souls, a cloud's snow): taken off, to move instead. */
const clear = (x0: number, y0: number, x1: number, y1: number): Step => (p) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(p, x, y, -1);
};

const flameTip = flame([1, 0, 22, 17]);

const MOTION: Record<string, Step[]> = {
  // ---- ascended ----
  dracolich: [eyeball, glow(GREEN, 0xe8fff4, 0.35, 2)],
  suneater: [corona, glint(GOLD, 6, 16), glow(among(0x2a1e34), 0x5e1020, 0.55, 1)],
  bastion: [glow(among(0x2c1a34, 0x2a1e34, 0x3e3050), 0x7fd0f0, 0.75, 1, [8, 15, 15, 20]), glint(ICE, 3, 12), ...snow(4, 9, 14, 19, 22)],
  immortal: [beat(12, 14, [0, 8, 23, 23]), glint(GOLD, 9, 16), twinkle(4, 4, 2, 0xfff3b0), twinkle(20, 5, 10, 0xfff3b0), twinkle(3, 19, 16, 0xff9aa4)],
  wager: [rattle(5, 8, [0, 0, 23, 22]), glow(GOLD, 0xffffff, 0.7, 1, [8, 3, 16, 17]), twinkle(18, 16, 11), twinkle(5, 3, 17, 0xfff3b0)],
  thousand: [whirlwind, glint(among(0xeef2fa, 0xc3cbdb, 0x8a94aa, 0xe8414f), 2, 20), twinkle(20, 14, 6), twinkle(2, 9, 15)],
  // ---- fused ----
  plasma: [flameTip, zap(GOLD, [[14, 5], [9, 18], [19, 10]], [5, 7, 16]), glow(VIOLET, 0xe0c8ff, 0.3, 2)],
  zero: [glint(BRIGHT, 3, 14), twinkle(5, 3, 8), twinkle(19, 20, 13, 0xd8f8ff), twinkle(20, 4, 18, 0xd8f8ff)],
  vheart: [flap([0, 0, 4, 23], 5, 1.6, 2), flap([19, 0, 23, 23], 18, 1.6, 2), beat(12, 12, [5, 4, 18, 23]), mote([10, 20], [10, 23], 8, 4, BLOOD), mote([14, 20], [14, 23], 15, 4, BLOOD)],
  aegis: [glint(among(0xeef2fa, 0xc3cbdb, 0x8a94aa), 3, 14), glow(RED, 0xffd0d4, 0.4, 1), mote([9, 13], [4, 23], 9, 13, [0xff9aa4, 0xe8414f], 1, false), mote([15, 12], [20, 23], 1, 13, [0xe8414f, 0xa82234], 1, false)],
  reaper: [eyes([[10, 11], [11, 11], [13, 11]], 0xe8414f, 0xff9aa4), glint(among(0xeef2fa, 0xc3cbdb, 0x8a94aa, 0x545c72, 0xe0a870, 0xb07840), 1, 9), glow(among(0x5a4a72), 0x8a7aa8, 0.5, 1)],
  pyre: [flame([2, 1, 21, 15], 1.8), ...embers(8, 7, 15, 11, 18)],
  eternal: [flameTip, glow(ICE, 0xffffff, 0.35, 2), mote([8, 8], [6, 0], 4, 9, SNOW), mote([16, 9], [18, 1], 13, 9, SNOW)],
  fate: [turnOver(3, 10, 11.5), eyes([[10, 10], [11, 10], [13, 10]], 0xf6c64e, 0xfff3b0, 14, 23), glow(GOLD, 0xffffff, 0.8, 2, [9, 14, 14, 17])],
  oath: [beat(12, 13, [2, 5, 21, 23]), eyes([[7, 11], [7, 12], [8, 12], [9, 12], [16, 11], [14, 12], [15, 12], [16, 12]], 0xfff3b0, 0xffffff, 4, 19), ...embers(6, 9, 15)],
  lichbook: [clear(4, 0, 20, 7), ...souls(8, 5, 11, 17, 8, 14, 19, 12), eyes([[6, 13], [8, 13]], 0x5cd49a, 0xc0ffe0), glow(among(0x5cd49a, 0x2a8a5a, 0x144a30), 0xc0ffe0, 0.45, 1)],
  dragon: [beat(), glow(GREEN, 0xc0ffe0, 0.8, 2), ...embers(7, 10, 14, 12)],
  twinblade: [glint(BRIGHT, 2, 10), glint(BRIGHT, 8, 16, true), twinkle(11, 11, 9)],
  // ---- everything else ----
  fang: [glint(), mote([12, 20], [12, 23], 14, 5, BLOOD)],
  heart: [beat()],
  whetstone: [glint(BRIGHT, 3, 12, true), twinkle(20, 4, 11)],
  thorns: [glint()],
  ember: [flame([1, 0, 22, 19]), ...embers(9, 5, 18)],
  frost: [glint(BRIGHT, 3, 12), twinkle(4, 18, 8), twinkle(20, 8, 15)],
  storm: [zap(GOLD, [[15, 6], [10, 17]])],
  bloom: [glow(GREEN, 0xffffff, 0.6), glint(VIOLET, 6, 17)],
  dust: [bob([13, 0, 23, 13], 2), mote([18, 12], [22, 20], 4, 10, [0x5a4a72, 0x3e3050])],
  mark: [glint(RED, 2, 11), rattle(12, 14, [14, 0, 23, 9])],
  lantern: [glow(GREEN, 0xffffff, 0.6, 2)],
  crown: [glint(GOLD, 3, 12), twinkle(12, 5, 12), glow(VIOLET, 0xffffff, 0.7)],
  pact: [glow(RED, 0xffb0b8, 0.6, 2)],
  whirl: [spin(11.5, 11.5, 1)],
  pike: [glint(BRIGHT, 3, 12, true), twinkle(20, 4, 11)],
  candle: [flame([7, 0, 16, 7], 1.2, 3), glow(among(0xfff6c0, 0xffc04a, 0xf07a2a), 0xffffff, 0.3, 4)],
  hellfire: [flame([3, 0, 20, 7], 1.6), eyes([[9, 13], [13, 13]], 0xffc04a, 0xffffff), ...embers(6, 6, 17)],
  coin: [turnOver(4, 12, 11.5), glint(GOLD, 15, 22)],
  dice: [bob(ALL, 2), glint(BRIGHT, 12, 20)],
  wildfire: [flame([1, 0, 22, 8], 1.4), ...embers(7, 9, 14, 12)],
  shatter: [bob([0, 14, 23, 23], 1), glint(ICE, 5, 15)],
  conductor: [zap(GOLD, [[20, 5], [16, 9]]), glint(among(0xeef2fa, 0xc3cbdb, 0x8a94aa), 8, 18)],
  mirror: [glint(BRIGHT, 4, 11), twinkle(8, 6, 11)],
  phylactery: [glow(GREEN, 0xffffff, 0.8, 2), glow(VIOLET, 0xe0c8ff, 0.35)],
  flask: [mote([9, 18], [10, 9], 2, 9, [0xffffff, 0xc0ffe0], 1, false), mote([14, 17], [12, 8], 11, 10, [0xffffff, 0xc0ffe0], 1, false), glow(GREEN, 0xffffff, 0.25)],
  harvest: [glint(BRIGHT, 4, 13)],
  echo: [swing([0, 2, 23, 23], 1.8)],
  necro: [glow(GREEN, 0xe8fff4, 0.6), ...souls(9, 4, 19)],
  key: [glint(GOLD, 3, 13)],
  mask: [glint(ICE, 4, 12)],
  tome: [eyes([[9, 10], [14, 10]], 0xe8414f, 0xffffff), glow(RED, 0xffffff, 0.6, 2)],
  idol: [glow(RED, 0xffffff, 0.75, 2)],
  hourglass: [mote([12, 9], [12, 16], 0, 8, [0xe0a870], 1, false), mote([12, 9], [12, 16], 8, 8, [0xe0a870], 1, false), mote([12, 9], [12, 16], 16, 8, [0xe0a870], 1, false)],
  chalice: [glint(GOLD, 4, 13), glow(RED, 0xffb0b8, 0.5)],
  scale: [glint(BRIGHT, 4, 13)],
  wisp: [bob([5, 8, 18, 19], 2), glow(GREEN, 0xffffff, 0.35)],
  doom: [swing([0, 3, 23, 23], 1.4), glow(RED, 0xff9aa4, 0.8, 2)],
  heretic: [glow(VIOLET, 0xe0c8ff, 0.8, 2), glow(RED, 0xffb0b8, 0.4)],
  moon: [glow(RED, 0xffc8cc, 0.35), twinkle(3, 3, 6), twinkle(21, 20, 15, 0xff9aa4)],
  headsman: [glint(BRIGHT, 4, 13), mote([7, 5], [7, 14], 12, 10, BLOOD, 1, false)],
  grail: [glint(GOLD, 4, 13), glow(GREEN, 0xffffff, 0.5)],
  thunder: [zap(GOLD, [[15, 14], [11, 21]], [4, 6, 15]), glow(among(0x5a4a72), 0x9a8ac0, 0.5, 2)],
  leech: [glow(RED, 0xffd0d4, 0.7, 2), glint(GOLD, 6, 16)],
  magnet: [zap(among(0xeef2fa, 0xc3cbdb), [[7, 1], [16, 1]], [4, 7, 16], 0xc3cbdb)],
  drum: [bob([0, 0, 11, 7], 4), bob([12, 0, 23, 7], 2)],
  invitation: [glow(RED, 0xffd0d4, 0.6, 2)],
  orbit: [glint(BRIGHT, 3, 20)],
  quiver: [bob([3, 0, 9, 6], 2), bob([15, 0, 21, 6], 1)],
  sanguine: [glint(RED, 3, 12, true), mote([17, 10], [17, 22], 10, 11, BLOOD, 1, false)],
  miasma: [bob([0, 17, 23, 22], 2), glow(GREEN, 0xe8fff4, 0.45), mote([7, 6], [5, 0], 3, 9, SOULS), mote([16, 6], [18, 0], 12, 9, SOULS)],
  shroud: [glow(VIOLET, 0xe0c8ff, 0.7, 2), bob([4, 3, 11, 20], 1)],
  coil: [zap(GOLD, [[20, 7], [18, 11]]), glint(GOLD, 8, 17)],
  rod: [zap(among(0xfff3b0, 0xf6c64e), [[6, 9], [12, 3]], [4, 6, 15]), glow(among(0xeef2fa, 0xc3cbdb), 0xfff3b0, 0.8, 2)],
  maul: [zap(among(0xfff3b0, 0xf6c64e), [[5, 3], [2, 6]]), glint(among(0xeef2fa, 0xc3cbdb, 0x8a94aa), 6, 15)],
  kindling: [flame([5, 0, 18, 11], 1.6), ...embers(6, 9, 14)],
  trail: [flame([0, 7, 10, 21], 1.4), ...embers(10, 3, 7)],
  phoenix: [glint(BRIGHT, 3, 13, true), ...embers(14, 16, 20, 11)],
  nova: [clear(2, 17, 21, 23), ...[4, 8, 12, 16, 19, 6, 10, 14, 18].map((x, n) => mote([x, 17], [x - 1, 23], (n * 7) % FRAMES, 10, [0xd8f8ff, 0x7fd0f0]))],
  still: [glow(ICE, 0xffffff, 0.7, 2)],
  winter: [glint(ICE, 5, 14), twinkle(3, 3, 1), twinkle(20, 20, 8), twinkle(20, 3, 14)],
  thirst: [flap([0, 0, 9, 23], 10, 2.4, 4, 0.02), flap([14, 0, 23, 23], 13, 2.4, 4, 0.02)],
  spite: [beat(12, 12)],
  rose: [glow(RED, 0xffb0b8, 0.35), mote([10, 11], [5, 23], 6, 15, [0xff9aa4, 0xe8414f], 1, false)],
  sigil: [glow(GREEN, 0xffffff, 0.75, 2)],
  hex: [rattle(6, 9), glow(VIOLET, 0xffffff, 0.7, 2)],
  banner: [flap([8, 0, 23, 20], 7, 1.8, 2, 0.05)],
  jar: [zap(GOLD, [[20, 2], [18, 6]]), glow(ICE, 0xffffff, 0.5, 2)],
  stormglass: [glow(VIOLET, 0xe0c8ff, 0.5, 2), zap(GOLD, [[14, 10], [11, 17]], [4, 6, 15])],
  rime: [flap([3, 9, 21, 23], 9, 1.2, 2, 0.05), glint(ICE, 5, 14), twinkle(3, 12, 3), twinkle(21, 7, 12)],
};
// (metal, glass and wood that only needs the light to run over it)
const PLAIN: Step[] = [glint()];

/** Every frame of a relic's loop, from its still icon. */
export function framesOf(id: string, still: Grid): Grid[] {
  const steps = MOTION[id] ?? PLAIN;
  return Array.from({ length: FRAMES }, (_, i) => {
    const p = still.slice();
    for (const step of steps) step(p, i, i / FRAMES);
    return p;
  });
}
export const hasMotion = (id: string) => id in MOTION;
export const motionIds = () => Object.keys(MOTION);
