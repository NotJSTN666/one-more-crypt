import { describe, expect, it } from 'vitest';
import { AURAS, HEADS, LOOKS } from './progression';

// Each piece is looked up by its id (HEAD_BY_ID and friends), so two pieces sharing one id means one
// of them can be shown as earned but never worn (the Necromancer's crown and the Night Shift's did).
describe('cosmetic ids', () => {
  for (const [name, list] of [['heads', HEADS], ['cloaks', LOOKS], ['auras', AURAS]] as const) {
    it(`are unique among the ${name}`, () => {
      const ids = (list as readonly { id: string }[]).map((x) => x.id);
      expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    });
  }
});

describe("the Necromancer's crown", () => {
  it('can be worn once earned, including when the save still has its old id', async () => {
    const { equipOutfit, meta, outfitFor } = await import('./meta');
    const was = meta.heroUnlocks.necro;
    meta.heroUnlocks.necro = ['bonecrown'];
    try {
      equipOutfit('necro', 'head', 'necrocrown');
      expect(outfitFor('necro').head).toBe('necrocrown');
    } finally {
      meta.heroUnlocks.necro = was;
      equipOutfit('necro', 'head', '');
    }
  });
});
