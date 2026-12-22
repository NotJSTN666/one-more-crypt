import { describe, expect, it } from 'vitest';
import { boxesMeet, padBox, padShape, padSizes, placePad, readPads, spotOf, stepAside } from './pad-layout';

const phone = { width: 390, height: 800, top: 50 };
const inside = (b: { left: number; top: number; width: number; height: number }, v = phone) =>
  b.left >= 0 && b.top >= v.top && b.left + b.width <= v.width && b.top + b.height <= v.height;

describe('arrows and WAIT where the player put them', () => {
  it('puts a piece back where it was dropped', () => {
    const size = padSizes(1, false, phone);
    const box = padBox({ x: 0.5, y: 0.6 }, size.arrows, phone);
    const spot = spotOf(box, phone);
    expect(spot.x).toBeCloseTo(0.5);
    expect(spot.y).toBeCloseTo(0.6);
  });

  it('keeps both whole on the screen, off the HUD and apart, at every size on every screen', () => {
    for (const v of [phone, { width: 320, height: 560, top: 50 }, { width: 800, height: 360, top: 50 }, { width: 1024, height: 768, top: 60 }])
      for (const k of [0.8, 1, 1.25, 1.5])
        for (const hide of [false, true])
          for (const x of [0, 0.5, 1])
            for (const y of [0, 0.5, 1])
              for (const w of [0, 0.5, 1]) {
                const p = placePad({ arrows: { x, y }, wait: { x: w, y } }, k, hide, v);
                expect(inside(p.arrows, v) && inside(p.wait, v)).toBe(true);
                if (!hide) expect(boxesMeet(p.arrows, p.wait), JSON.stringify({ v, k, x, y, w })).toBe(false);
              }
  });

  it('steps aside for the piece being dragged, to the nearest side with room', () => {
    const wait = { left: 20, top: 600, width: 46, height: 156 };
    const arrows = { left: 40, top: 600, width: 204, height: 156 };
    expect(stepAside(wait, arrows, phone)).toEqual({ ...arrows, left: 72 });
    expect(stepAside(wait, { ...arrows, left: 100 }, phone)).toEqual({ ...arrows, left: 100 });
    expect(stepAside({ left: 100, top: 60, width: 190, height: 720 }, arrows, phone)).toBeNull();
  });

  it('only uses saved spots it can read', () => {
    expect(readPads(undefined)).toEqual({});
    expect(readPads({ tall: { arrows: { x: 'a', y: 1 }, wait: { x: 0, y: 0 } } })).toEqual({});
    const good = { arrows: { x: 0.2, y: 0.8 }, wait: { x: 0.9, y: 0.8 } };
    expect(readPads({ tall: good, wide: null })).toEqual({ tall: good });
    expect(padShape(390, 800)).toBe('tall');
    expect(padShape(800, 390)).toBe('wide');
  });
});
