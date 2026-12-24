// The picture over the Horde's results: the hall's doors broken in and the dead coming through
// them, as many as the run got to see, with the wave it reached on the hero's banner. A new best
// leaves the hero standing under it; otherwise only their arms are left on the floor.

import { calmMotion } from './ui';

/** 128 by 52 blocks, two pixels each, like the stages on the choice screens. */
const W = 128;
const H = 52;
const FLOOR = 42;
const U = 2;

export interface HordeSceneOptions {
  hero: HTMLCanvasElement;
  /** Foes to crowd the doorway, nearest first. */
  foes: HTMLCanvasElement[];
  wave: number;
  best: boolean;
  /** Death had joined them: the fires burn cold. */
  death: boolean;
}

interface Bit { x: number; y: number; vx: number; vy: number; t: number; life: number; c: string }

export function hordeScene(canvas: HTMLCanvasElement, o: HordeSceneOptions) {
  canvas.width = W * U;
  canvas.height = H * U;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const px = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x) * U, Math.round(y) * U, w * U, h * U);
  };
  const r = (x: number, y: number) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const glow = (x: number, y: number, far: number, rgb: string, a: number) => {
    const g = ctx.createRadialGradient(x * U, y * U, 1, x * U, y * U, far * U);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect((x - far) * U, (y - far) * U, far * 2 * U, far * 2 * U);
    ctx.globalCompositeOperation = 'source-over';
  };
  const fire = o.death ? '150,120,255' : '255,110,46';
  const tones = o.death ? ['#4b2f9c', '#9a7dff', '#efe6ff'] : ['#e2521a', '#ffa23a', '#fff0b0'];
  const door = { x: 78, half: 27, top: 6 };

  const room = () => {
    px(0, 0, W, FLOOR, '#2a1f21');
    for (let y = 0, row = 0; y < FLOOR; y += 5, row++) {
      for (let x = row % 2 ? -5 : 0; x < W; x += 10) {
        px(x, y, 9, 4, r(x, y) > 0.7 ? '#43333a' : '#382a2f');
        px(x, y, 9, 1, '#4d3c40');
      }
    }
    // the doorway, black and arched, with the red behind it
    for (let y = door.top; y < FLOOR; y++) {
      const c = y < door.top + 14 ? Math.round(14 - Math.sqrt(Math.max(0, 196 - (door.top + 14 - y) ** 2))) : 0;
      px(door.x - door.half + c - 2, y, (door.half - c) * 2 + 4, 1, '#6a5450');
      px(door.x - door.half + c, y, (door.half - c) * 2, 1, '#0c0507');
    }
    px(0, FLOOR, W, H - FLOOR, '#2f2320');
    px(0, FLOOR, W, 1, '#140d0e');
    for (let x = -4, i = 0; x < W; x += 14, i++) {
      px(x, FLOOR + 1, 13, 3, ['#362824', '#2f2320', '#2a1f1d'][i % 3]);
      px(x + 7, FLOOR + 5, 13, 4, ['#2a1f1d', '#362824', '#2f2320'][i % 3]);
    }
  };

  /** What's left of the planks, over the crowd. */
  const wreck = () => {
    for (const [x, y, w, c] of [[-29, 12, 12, 0], [-29, 24, 9, 1], [-29, 33, 14, 2], [17, 16, 12, 1], [21, 27, 8, 0], [14, 35, 15, 2]] as const) {
      const wood = ['#8a5a34', '#79492a', '#966640'][c];
      px(door.x + x, y, w, 3, wood);
      px(door.x + x, y, w, 1, '#b98552');
      px(door.x + x + (x < 0 ? w : -1), y + 1, 1, 1, wood);
      px(door.x + (x < 0 ? x + 2 : x + w - 3), y + 1, 1, 1, '#e8d8c0');
    }
    for (const [x, y, w] of [[54, FLOOR + 5, 9], [70, FLOOR + 7, 6], [98, FLOOR + 4, 8], [110, FLOOR + 7, 5]] as const) {
      px(x, y, w, 2, '#79492a');
      px(x, y, w, 1, '#a8713f');
    }
  };

  /** The banner on its pole, with the wave on it. */
  const banner = (t: number) => {
    const x = 34;
    px(x - 1, 3, 2, FLOOR + 1, '#5e3c1f');
    px(x - 1, 3, 1, FLOOR + 1, '#8f5a30');
    px(x - 2, 1, 4, 2, '#e0a955');
    const cloth = o.best ? ['#c28a2c', '#e8b858', '#8a5a18'] : ['#7d1f2b', '#a8323c', '#4e121d'];
    for (let i = 0; i < 24; i++) {
      const sway = Math.round(Math.sin(t * 2 + i * 0.35) * (i / 24) * 1.4);
      const hem = i > 19 && r(i, 3) < 0.35 ? -2 : 0;
      px(x - 24 + i, 6 + sway, 1, 17 + hem + (i % 3), i < 2 ? cloth[1] : i > 21 ? cloth[2] : cloth[0]);
      if (i % 7 === 3) px(x - 24 + i, 6 + sway, 1, 17, cloth[2]);
      px(x - 24 + i, 6 + sway, 1, 1, cloth[1]);
    }
    ctx.textAlign = 'center';
    ctx.font = '26px "Pirata One", serif';
    const sway = Math.round(Math.sin(t * 2 + 4.2) * 0.8);
    ctx.fillStyle = '#1c0d08';
    for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [2, 2]]) ctx.fillText(String(o.wave), (x - 12) * U + a, (20 + sway) * U + b);
    ctx.fillStyle = '#fff6dc';
    ctx.fillText(String(o.wave), (x - 12) * U, (20 + sway) * U);
  };

  const basket = (x: number, t: number) => {
    px(x - 1, FLOOR - 9, 2, 10, '#1c1416');
    px(x - 4, FLOOR - 12, 8, 4, '#3a2f33');
    px(x - 4, FLOOR - 12, 8, 1, '#8d807c');
    for (let i = 0; i < 9; i++) {
      const k = i / 9;
      const wide = Math.max(1, Math.round(7 * (1 - k) ** 0.8 * (0.85 + 0.2 * Math.sin(t * 9 + x + i))));
      const lean = Math.round(Math.sin(t * 6 + x + i * 0.7) * k * 1.6);
      [0, 2, 4].forEach((n, j) => wide > n && k < [1, 0.7, 0.4][j] && px(x - (wide - n) / 2 + lean, FLOOR - 13 - i, wide - n, 1, tones[j]));
    }
    glow(x, FLOOR - 16, 26 + Math.sin(t * 8 + x) * 1.5, fire, 0.4);
  };

  // They stand in ranks, the back ones only shapes with eyes.
  const spots = [[0, 0], [-14, 0], [13, 0], [-7, 1], [7, 1], [-19, 1], [19, 1], [0, 2], [-12, 2], [12, 2]] as const;
  const crowd = (t: number) => {
    o.foes.slice(0, spots.length).map((img, i) => ({ img, i, at: spots[i] })).sort((a, b) => b.at[1] - a.at[1]).forEach(({ img, i, at: [dx, rank] }) => {
      const step = Math.sin(t * 2.4 + i * 1.9) > 0.4 ? 1 : 0;
      const x = door.x + dx - 6;
      const y = FLOOR + 3 - 12 - rank * 6 - step;
      ctx.drawImage(img, x * U, y * U, 12 * U, 12 * U);
      if (rank) {
        ctx.globalAlpha = 0.38 * rank;
        px(x, y, 12, 12 + rank * 6, '#1a0709');
        ctx.globalAlpha = 1;
        px(x + 4, y + 4, 1, 1, o.death ? '#d9c8ff' : '#ffcf6a');
        px(x + 7, y + 4, 1, 1, o.death ? '#d9c8ff' : '#ffcf6a');
      }
    });
  };

  const hero = (t: number) => {
    if (o.best) {
      const breath = Math.sin(t * 2.2) > 0.3 ? 1 : 0;
      glow(47, FLOOR - 4, 15, '255,200,110', 0.32);
      px(42, FLOOR + 3, 11, 2, 'rgba(0,0,0,0.5)');
      ctx.drawImage(o.hero, 41 * U, (FLOOR - 8 - breath) * U, 12 * U, 12 * U);
      return;
    }
    // a sword left standing in the floor, and a shield face down
    px(49, FLOOR + 5, 13, 1, 'rgba(0,0,0,0.5)');
    px(51, FLOOR - 6, 2, 11, '#c9d1e0');
    px(51, FLOOR - 6, 1, 11, '#ffffff');
    px(48, FLOOR - 8, 8, 2, '#b8894a');
    px(51, FLOOR - 12, 2, 4, '#5e3c1f');
    px(51, FLOOR - 13, 2, 1, '#e0a955');
    glow(52, FLOOR - 4, 10, '201,209,224', 0.18);
  };

  let bits: Bit[] = [];
  let time = 0;
  let last = 0;
  const frame = (dt: number) => {
    const calm = calmMotion();
    if (!calm) time += dt;
    ctx.clearRect(0, 0, W * U, H * U);
    room();
    glow(door.x, FLOOR - 8, 34, fire, 0.34 + 0.05 * Math.sin(time * 5));
    crowd(time);
    wreck();
    banner(time);
    basket(8, time);
    basket(119, time);
    hero(time);
    if (!calm && bits.length < 40 && Math.random() < dt * 14) bits.push({ x: Math.random() * W, y: FLOOR + 6, vx: (Math.random() - 0.5) * 6, vy: -8 - Math.random() * 12, t: 0, life: 1.5 + Math.random() * 2, c: tones[1] });
    bits = calm ? [] : bits.filter((b) => (b.t += dt) < b.life);
    for (const b of bits) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      ctx.globalAlpha = Math.max(0, 1 - b.t / b.life);
      px(b.x, b.y, 1, 1, b.c);
    }
    ctx.globalAlpha = 1;
    const v = ctx.createRadialGradient(W, FLOOR * U, 30, W, FLOOR * U, W * 1.2);
    v.addColorStop(0, 'rgba(8, 3, 4, 0)');
    v.addColorStop(1, 'rgba(8, 3, 4, 0.6)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W * U, H * U);
  };
  frame(0);
  const loop = (now: number) => {
    if (!canvas.isConnected) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    frame(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
