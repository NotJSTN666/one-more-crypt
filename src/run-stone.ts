// The wall behind the board during a run: plain old stone in the colours of the depth you've
// reached. (The runs playing behind the menus are hidden here, so no ghostly foe ever sits
// behind the arrow buttons.)

import { newLook } from './new-look';
import type { ZoneDef } from './zones';

const SIZE = 80;
let shown = '';

/** A tile of bricks that repeats without a seam. */
function paint(z: ZoneDef): string {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const p = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
    // (what runs off the right edge comes back on the left)
    if (x + w > SIZE) ctx.fillRect(x - SIZE, y, w, h);
  };
  const r = (x: number, y: number) => {
    const n = Math.sin((x + 1) * 91.7 + (y + 1) * 253.3) * 43758.5453;
    return n - Math.floor(n);
  };
  const { wall } = z;
  p(0, 0, SIZE, SIZE, wall.edge);
  for (let row = 0; row < 8; row++) {
    const y = row * 10;
    for (let i = 0; i < 4; i++) {
      const x = i * 20 + (row % 2 ? 10 : 0);
      const n = r(i, row);
      p(x, y, 19, 9, n > 0.75 ? wall.base : n < 0.2 ? wall.brick : wall.front);
      p(x, y, 19, 1, n > 0.75 ? wall.face : wall.base);
      p(x, y + 8, 19, 1, wall.brick);
      if (r(i + 5, row) > 0.9) for (const [dx, dy, w] of [[2, 0, 7], [3, 1, 3], [7, 1, 1]]) p(x + dx, y + dy, w, 1, wall.moss);
      if (r(i, row + 9) > 0.82) for (const [dx, dy] of [[12, 1], [12, 2], [11, 3], [11, 4], [10, 5]]) p(x + dx, y + dy, 1, 1, wall.edge);
      if (r(i + 3, row + 4) > 0.7) p(x + 14, y + 6, 2, 1, wall.edge);
    }
  }
  return c.toDataURL();
}

/** Show this zone's stone behind the board (does nothing while it's already up). */
export function setRunStone(z: ZoneDef) {
  if (!newLook()) return;
  const key = z.wall.front + z.wall.moss;
  if (key === shown) return;
  const el = document.getElementById('run-stone');
  if (!el) return;
  shown = key;
  document.body.classList.add('stone');
  el.style.backgroundImage = `url(${paint(z)})`;
}
