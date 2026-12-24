import { describe, expect, it, vi } from 'vitest';
import { GOODS_SETS } from './goods';
import { GH, GW, SPOTS } from './grave-scene';
import { ICON_INDEX } from './relic-icon-index';
import { STEPS } from './podium';
import { LANES } from './race-scene';

// (the page's own pieces, which aren't there in a test)
vi.mock('./ui', () => ({ calmMotion: () => false }));

describe('the grave', () => {
  it('has a place for every piece of every set, and a picture of each', () => {
    for (const s of GOODS_SETS) {
      expect(s.pieces.length, s.id).toBe(SPOTS.length);
      for (const p of s.pieces) expect(ICON_INDEX[`g:${p.id}`], p.id).toBeDefined();
    }
  });

  it('keeps the places inside the picture and apart, so a tap picks the one it means', () => {
    const half = GW * 0.1; // (.grave-spot is a fifth of the width)
    SPOTS.forEach(([x, y], i) => {
      expect(x - half).toBeGreaterThanOrEqual(0);
      expect(x + half).toBeLessThanOrEqual(GW);
      expect(y - half).toBeGreaterThanOrEqual(0);
      expect(y + half).toBeLessThanOrEqual(GH);
      for (const [a, b] of SPOTS.slice(i + 1)) expect(Math.max(Math.abs(a - x), Math.abs(b - y))).toBeGreaterThanOrEqual(half * 2);
    });
  });
});

describe('the podium', () => {
  it('puts first in the middle and highest, second on the left, third on the right and lowest', () => {
    const [one, two, three] = STEPS;
    expect(two.x).toBeLessThan(one.x);
    expect(three.x).toBeGreaterThan(one.x);
    expect(one.y).toBeLessThan(two.y);
    expect(two.y).toBeLessThan(three.y);
  });
});

describe('the race', () => {
  it('gives each of the four racers a colour of their own', () => {
    expect(new Set(LANES).size).toBe(4);
  });
});
