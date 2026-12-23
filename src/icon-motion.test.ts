import { describe, expect, it } from 'vitest';
import { FRAMES, framesOf, hasMotion, motionIds } from './icon-motion';
import { ICON_INDEX } from './relic-icon-index';
import { FUSIONS } from './relics';

describe('icon motion', () => {
  const still = Int32Array.from({ length: 576 }, (_, k) => (k % 24 > 3 && k % 24 < 20 && k > 72 && k < 500 ? [0x140b1a, 0xf6c64e, 0xe8414f, 0x5cd49a, 0xd8f8ff][k % 5] : -1));
  it('only names relics that have an icon', () => {
    for (const id of motionIds()) expect(ICON_INDEX[`m:${id}`], id).toBeDefined();
  });
  it('gives every fused and ascended relic its own motion', () => {
    for (const f of FUSIONS) expect(hasMotion(f.id), f.id).toBe(true);
  });
  it('makes whole frames of real colours, and really moves', () => {
    for (const id of [...motionIds(), 'caltrops']) {
      const frames = framesOf(id, still);
      expect(frames.length).toBe(FRAMES);
      for (const f of frames) expect(f.length === 576 && f.every((c) => c >= -1 && c <= 0xffffff), id).toBe(true);
      expect(frames.some((f) => f.some((c, k) => c !== frames[0][k])), id).toBe(true);
    }
  });
});
