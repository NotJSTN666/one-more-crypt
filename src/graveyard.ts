// The graveyard at night where every run begins: a snowy mausoleum with a doorway glowing red
// deep inside, a moon, bare trees, headstones and a cobbled path up to the door. Painted once,
// small (so it stays chunky pixel art), and scaled up wherever it's shown: behind the title
// screen, and in the Daily recap film (scripts/recap/recap.html).

/** Where things stand in the painting, for anything drawn on top of it. */
export const GRAVEYARD = {
  /** The painting's height; its width is either 270 (upright) or 640 (wide). */
  H: 480,
  /** The foot of the doorway, measured from the middle 270 columns (add `offset(width)`). */
  door: { x: 135, y: 282 },
  /** The two torches beside the door, the same way. */
  torches: [
    [100, 204],
    [170, 204],
  ] as [number, number][],
};

/** How far the middle 270 columns sit from the left in a painting this wide. */
export const graveyardOffset = (width: number) => (width - 270) / 2;

/**
 * Paints the graveyard. `width` 270 is upright (phones), 640 wide (computers, the wide film);
 * `seed` picks the stars and snow; `moon` is where the moon hangs, in the painting's own pixels.
 */
export function paintGraveyard(width: number, seed: number, moon: [number, number] = width > 270 ? [width - 135, 104] : [214, 64]): HTMLCanvasElement {
  const LW = width, LH = GRAVEYARD.H, WIDE = width > 270;
  const XO = graveyardOffset(width);
  const DOOR = GRAVEYARD.door;
  const canvas = document.createElement('canvas');
  canvas.width = LW;
  canvas.height = LH;
  const g = canvas.getContext('2d')!;
  let s = 48 * 9301 + seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const px = (x: number, y: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  // the sky, stars and the moon
  const sky = g.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, '#07040f');
  sky.addColorStop(1, '#1d1230');
  g.fillStyle = sky;
  g.fillRect(0, 0, LW, 270);
  for (let i = 0; i < 90; i++) px(rnd() * LW, rnd() * 220, 1, 1, `rgba(255,255,255,${0.2 + rnd() * 0.6})`);
  for (let r = 30; r > 14; r -= 2) {
    g.fillStyle = 'rgba(200,190,230,0.025)';
    g.beginPath();
    g.arc(moon[0], moon[1], r, 0, 7);
    g.fill();
  }
  g.fillStyle = '#e9e3d2';
  g.beginPath();
  g.arc(moon[0], moon[1], 13, 0, 7);
  g.fill();
  px(moon[0] - 6, moon[1] - 6, 4, 3, '#cfc6b2');
  px(moon[0] + 3, moon[1] + 3, 3, 3, '#cfc6b2');
  px(moon[0] - 2, moon[1] + 6, 2, 2, '#cfc6b2');
  // far hills
  g.fillStyle = '#140d1e';
  g.beginPath();
  g.moveTo(0, 250);
  for (let x = 0; x <= LW; x += 6) g.lineTo(x, 236 + Math.sin(x * 0.03) * 9 + Math.sin(x * 0.11) * 3);
  g.lineTo(LW, 280);
  g.lineTo(0, 280);
  g.fill();
  // the ground, with snow
  px(0, 268, LW, LH - 268, '#17111d');
  for (let i = 0; i < Math.round((700 * LW) / 270 / (WIDE ? 1.35 : 1)); i++) {
    const y = 268 + rnd() ** 0.7 * 212;
    px(rnd() * LW, y, 1 + (y > 380 ? 1 : 0), 1, rnd() < 0.5 ? '#c9d0dc' : '#8e94a6');
  }
  // everything else is placed around the door, in the middle
  g.translate(XO, 0);
  // bare trees at the edges
  const branch = (x: number, y: number, a: number, len: number, w: number) => {
    if (len < 3) return;
    g.strokeStyle = '#08050c';
    g.lineWidth = w;
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x2, y2);
    g.stroke();
    branch(x2, y2, a - 0.45 - rnd() * 0.2, len * 0.72, Math.max(1, w * 0.65));
    branch(x2, y2, a + 0.4 + rnd() * 0.2, len * 0.68, Math.max(1, w * 0.65));
  };
  branch(14, 300, -1.62, 46, 5);
  branch(258, 292, -1.52, 42, 4);
  if (WIDE) {
    branch(-60, 312, -1.5, 52, 6);
    branch(-130, 300, -1.7, 44, 5);
    branch(-175, 330, -1.45, 56, 6);
    branch(330, 306, -1.45, 50, 6);
    branch(395, 296, -1.62, 40, 4);
    branch(440, 326, -1.55, 54, 6);
    // wider still (a big screen behind the title): more trees out towards the edges
    for (let x = -235; x > -XO - 30; x -= 55 + rnd() * 40) branch(x, 296 + rnd() * 40, -1.4 - rnd() * 0.35, 40 + rnd() * 18, 5);
    for (let x = 500; x < LW - XO + 30; x += 55 + rnd() * 40) branch(x, 296 + rnd() * 40, -1.4 - rnd() * 0.35, 40 + rnd() * 18, 5);
  }
  // the path up to the door, cobbled
  g.fillStyle = '#271f2e';
  g.beginPath();
  g.moveTo(DOOR.x - 22, DOOR.y);
  g.lineTo(DOOR.x + 22, DOOR.y);
  g.lineTo(DOOR.x + 105, LH);
  g.lineTo(DOOR.x - 105, LH);
  g.fill();
  for (let y = DOOR.y + 2; y < LH; y += 3 + (y - DOOR.y) / 18) {
    const half = 22 + ((y - DOOR.y) / (LH - DOOR.y)) * 83;
    const cw = 4 + (y - DOOR.y) / 12;
    for (let x = DOOR.x - half + ((y | 0) % 2) * (cw / 2); x < DOOR.x + half - 2; x += cw) px(x, y, Math.max(1, cw - 1.5), 1, '#342a3c');
  }
  // the mausoleum
  const stone = '#3b3446', dark = '#2b2533', light = '#57506a';
  px(62, 150, 146, 122, stone);
  for (let y = 154; y < 272; y += 6) {
    px(62, y, 146, 1, dark);
    for (let x = 62 + ((y / 6) % 2) * 6; x < 208; x += 12) px(x, y, 1, 6, dark);
  }
  // roof: a pediment with snow on it
  g.fillStyle = '#463e53';
  g.beginPath();
  g.moveTo(52, 152);
  g.lineTo(135, 104);
  g.lineTo(218, 152);
  g.fill();
  px(52, 150, 166, 6, light);
  g.fillStyle = '#e6ecf4';
  g.beginPath();
  g.moveTo(50, 151);
  g.lineTo(135, 101);
  g.lineTo(220, 151);
  g.lineTo(214, 151);
  g.lineTo(135, 106);
  g.lineTo(56, 151);
  g.fill();
  px(50, 148, 170, 3, '#e6ecf4');
  // a skull carved in the pediment
  px(130, 124, 10, 8, '#6c6480');
  px(132, 132, 6, 3, '#6c6480');
  px(132, 127, 2, 2, '#1a1520');
  px(136, 127, 2, 2, '#1a1520');
  // columns
  for (const cx of [70, 92, 170, 192]) {
    px(cx, 158, 9, 112, light);
    px(cx + 6, 158, 3, 112, stone);
    px(cx - 2, 156, 13, 4, '#6c6480');
    px(cx - 2, 266, 13, 4, '#6c6480');
  }
  // the doorway: an arch into the dark, glowing faintly red deep inside
  g.fillStyle = '#050208';
  g.beginPath();
  g.moveTo(110, 272);
  g.lineTo(110, 200);
  g.arc(135, 200, 25, Math.PI, 0);
  g.lineTo(160, 272);
  g.fill();
  const deep = g.createRadialGradient(135, 262, 2, 135, 262, 40);
  deep.addColorStop(0, 'rgba(190,40,40,0.55)');
  deep.addColorStop(1, 'rgba(190,40,40,0)');
  g.fillStyle = deep;
  g.fill();
  g.strokeStyle = '#6c6480';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(108, 272);
  g.lineTo(108, 200);
  g.arc(135, 200, 27, Math.PI, 0);
  g.lineTo(162, 272);
  g.stroke();
  // steps
  px(104, 272, 62, 4, '#4a4256');
  px(98, 276, 74, 4, '#3e374a');
  px(92, 280, 86, 3, '#342e3f');
  // headstones, nearer ones bigger
  const graves: [number, number, number][] = [[28, 300, 1], [232, 296, 1], [16, 340, 1.4], [248, 352, 1.5], [40, 392, 1.9], [236, 410, 2.1], [10, 450, 2.6], [258, 462, 2.7], [205, 318, 1.1], [62, 322, 1.1]];
  if (WIDE) graves.push([-30, 292, 0.9], [-80, 312, 1.1], [-130, 300, 1], [-60, 336, 1.3], [-170, 330, 1.3], [300, 290, 0.9], [350, 310, 1.1], [400, 298, 1], [320, 334, 1.3], [430, 326, 1.3], [-20, 320, 1.1], [290, 322, 1.2], [-100, 380, 1.7], [-160, 420, 2], [-40, 430, 2.1], [330, 384, 1.7], [400, 416, 2], [300, 440, 2.2], [-120, 452, 2.4], [420, 452, 2.4]);
  for (let x = -200; x > -XO - 10; x -= 30 + rnd() * 30) graves.push([x, 290 + rnd() * 170, 0.9 + rnd() * 1.6]);
  for (let x = 470; x < LW - XO + 10; x += 30 + rnd() * 30) graves.push([x, 290 + rnd() * 170, 0.9 + rnd() * 1.6]);
  graves.sort((a, b) => a[1] - b[1]);
  for (const [x, y, k] of graves) {
    px(x - 4 * k, y - 9 * k, 8 * k, 9 * k, '#3a3445');
    px(x - 3 * k, y - 10 * k, 6 * k, k, '#3a3445');
    px(x - 4 * k, y - 9 * k, 2 * k, 9 * k, '#4e4760');
    px(x - 0.5 * k, y - 8 * k, k, 4 * k, '#221d29');
    px(x - 2 * k, y - 7 * k, 4 * k, k, '#221d29');
    px(x - 4 * k, y - 10 * k, 8 * k, k, '#dde3ec');
  }
  return canvas;
}

/**
 * The same graveyard in miniature, 132×34, for the strip under the title's logo: the moon, the
 * hills, the mausoleum with its glowing door in the middle, bare trees and headstones. The
 * heroes fight on the ground in front (rows 22-34); the torches are drawn live, see `stripTorches`.
 */
export function paintGraveyardStrip(): HTMLCanvasElement {
  const W = 132, H = 34;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  let s = 20261203;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const px = (x: number, y: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  // sky, fading out at the top into the page
  const sky = g.createLinearGradient(0, 0, 0, 30);
  sky.addColorStop(0, 'rgba(7,4,15,0)');
  sky.addColorStop(0.45, 'rgba(14,9,26,0.85)');
  sky.addColorStop(1, '#1d1230');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, 30);
  for (let i = 0; i < 26; i++) px(Math.floor(rnd() * W), 4 + Math.floor(rnd() * 16), 1, 1, `rgba(255,255,255,${0.25 + rnd() * 0.5})`);
  // the moon
  g.fillStyle = 'rgba(200,190,230,0.10)';
  g.beginPath();
  g.arc(114, 8, 7, 0, 7);
  g.fill();
  g.fillStyle = '#e9e3d2';
  g.beginPath();
  g.arc(114, 8, 4, 0, 7);
  g.fill();
  px(112, 6, 1, 1, '#cfc6b2');
  px(115, 9, 1, 1, '#cfc6b2');
  // far hills
  g.fillStyle = '#140d1e';
  g.beginPath();
  g.moveTo(0, 24);
  for (let x = 0; x <= W; x += 3) g.lineTo(x, 21 + Math.round(Math.sin(x * 0.07) * 2 + Math.sin(x * 0.21)));
  g.lineTo(W, 30);
  g.lineTo(0, 30);
  g.fill();
  // bare trees at the edges
  const tree = (x: number, flip: number) => {
    px(x, 14, 1, 14, '#08050c');
    px(x + flip, 17, 1, 1, '#08050c');
    px(x + flip * 2, 16, 1, 1, '#08050c');
    px(x + flip * 3, 15, 1, 1, '#08050c');
    px(x - flip, 20, 1, 1, '#08050c');
    px(x - flip * 2, 19, 1, 1, '#08050c');
    px(x + flip, 22, 1, 1, '#08050c');
    px(x + flip * 2, 21, 1, 1, '#08050c');
    px(x - flip, 13, 1, 1, '#08050c');
  };
  tree(8, 1);
  tree(124, -1);
  // the mausoleum, in the middle
  const stone = '#3b3446', light = '#57506a';
  px(50, 15, 32, 14, stone);
  for (const cx of [51, 55, 76, 80]) px(cx, 16, 1, 12, light);
  g.fillStyle = '#463e53';
  g.beginPath();
  g.moveTo(47, 15);
  g.lineTo(66, 7);
  g.lineTo(85, 15);
  g.fill();
  // snow on the roof
  g.fillStyle = '#e6ecf4';
  g.beginPath();
  g.moveTo(46, 15);
  g.lineTo(66, 6);
  g.lineTo(86, 15);
  g.lineTo(84, 15);
  g.lineTo(66, 8);
  g.lineTo(48, 15);
  g.fill();
  px(46, 15, 40, 1, '#e6ecf4');
  px(65, 10, 2, 2, '#6c6480');
  // the doorway, dark with a red glow deep inside
  px(61, 20, 10, 9, '#050208');
  px(62, 19, 8, 1, '#050208');
  px(63, 18, 6, 1, '#050208');
  const glow = g.createRadialGradient(66, 28, 0, 66, 28, 6);
  glow.addColorStop(0, 'rgba(190,40,40,0.65)');
  glow.addColorStop(1, 'rgba(190,40,40,0)');
  g.fillStyle = glow;
  g.fillRect(61, 20, 10, 9);
  px(60, 20, 1, 9, '#6c6480');
  px(71, 20, 1, 9, '#6c6480');
  // the ground, with snow and headstones
  px(0, 28, W, H - 28, '#17111d');
  for (let i = 0; i < 40; i++) px(Math.floor(rnd() * W), 28 + Math.floor(rnd() * 6), 1, 1, rnd() < 0.5 ? '#c9d0dc' : '#8e94a6');
  for (const x of [20, 33, 98, 110]) {
    px(x, 24, 3, 4, '#3a3445');
    px(x, 23, 3, 1, '#dde3ec');
    px(x + 1, 25, 1, 2, '#221d29');
  }
  return c;
}

/** The strip's two torches, flickering, beside the door (drawn each frame over the painting). */
export function stripTorches(g: CanvasRenderingContext2D, t: number) {
  for (const [x, k] of [[58, 0], [73, 1.7]] as const) {
    const f = Math.sin(t * 13 + k) * 0.5 + Math.sin(t * 5.1 + k) * 0.5;
    g.fillStyle = 'rgba(255,140,60,0.18)';
    g.fillRect(x - 2, 16, 5, 6);
    g.fillStyle = '#ff8a2c';
    g.fillRect(x, 18 - (f > 0.3 ? 1 : 0), 1, 2 + (f > 0.3 ? 1 : 0));
    g.fillStyle = '#ffe08a';
    g.fillRect(x, 19, 1, 1);
  }
}

/** How wide the screen must be (CSS pixels) for the graveyard to stand behind the title. */
export const BACKDROP_MIN_WIDTH = 900;

/**
 * The graveyard behind the title screen on a wide screen (style.css shows it only there, and
 * only on the title). It's painted to fit the window, with the mausoleum set in the open space to
 * the left of the menu rather than hidden behind it, and repainted when the window changes size.
 */
export function startTitleBackdrop(seed: number) {
  const c = document.createElement('canvas');
  c.id = 'graveyard';
  c.setAttribute('aria-hidden', 'true');
  const ghosts = document.getElementById('ghosts');
  if (ghosts) ghosts.after(c);
  else document.body.prepend(c);
  let painted = '';
  const paint = () => {
    const vw = window.innerWidth, vh = window.innerHeight;
    if (vw < BACKDROP_MIN_WIDTH) return;
    const PX = Math.max(2, Math.floor(vh / 340));
    const lw = Math.ceil(vw / PX), lh = Math.ceil(vh / PX);
    const key = `${lw}x${lh}`;
    if (key === painted) return;
    painted = key;
    // the door halfway across the space left of the menu (which is about 460px wide, centred)
    const doorX = Math.max(135, ((vw - 460) / 4) / PX);
    const width = Math.max(640, Math.ceil(2 * (lw - doorX)) + 2);
    const art = paintGraveyard(width, seed, [Math.round(width / 2 - doorX + lw * 0.78), 100]);
    c.width = lw;
    c.height = lh;
    const g = c.getContext('2d')!;
    g.fillStyle = '#17111d';
    g.fillRect(0, 0, lw, lh);
    // from the roof down when the window is short; the whole scene, ground below, when it's tall
    const oy = Math.max(0, Math.min(60, GRAVEYARD.H - lh));
    g.drawImage(art, Math.round(doorX - width / 2), -oy);
    // the torches' glow on the stone
    const ox = Math.round(doorX - 135);
    for (const [tx, ty] of GRAVEYARD.torches) {
      const x = ox + tx, y = ty - oy;
      const glow = g.createRadialGradient(x, y, 0, x, y, 40);
      glow.addColorStop(0, 'rgba(255,140,60,0.30)');
      glow.addColorStop(1, 'rgba(255,140,60,0)');
      g.fillStyle = glow;
      g.fillRect(x - 40, y - 40, 80, 80);
      g.fillStyle = '#ff8a2c';
      g.fillRect(x - 2, y - 7, 4, 7);
      g.fillStyle = '#ffe08a';
      g.fillRect(x - 1, y - 4, 2, 4);
    }
  };
  paint();
  let timer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(paint, 200);
  });
}
