import { describe, expect, it } from 'vitest';
import { FREE_OFFERS, freeOffer } from './free-hero';

const rogue = { kind: 'hero', id: 'rogue', ready: true };

describe('freeOffer', () => {
  it('offers the hero the Souls can buy, after a Daily, to someone who has freed nobody', () => {
    expect(freeOffer(rogue, 0, { day: 0, n: 0 }, 51)).toBe('rogue');
  });

  it('stays away once a hero is freed, when nothing is affordable, or for a relic', () => {
    expect(freeOffer(rogue, 1, { day: 0, n: 0 }, 51)).toBeNull();
    expect(freeOffer({ ...rogue, ready: false }, 0, { day: 0, n: 0 }, 51)).toBeNull();
    expect(freeOffer({ kind: 'relic', id: 'edge', ready: true }, 0, { day: 0, n: 0 }, 51)).toBeNull();
    expect(freeOffer(null, 0, { day: 0, n: 0 }, 51)).toBeNull();
  });

  it('asks at most once a day, and stops after the last offer', () => {
    expect(freeOffer(rogue, 0, { day: 51, n: 1 }, 51)).toBeNull();
    expect(freeOffer(rogue, 0, { day: 50, n: 1 }, 51)).toBe('rogue');
    expect(freeOffer(rogue, 0, { day: 50, n: FREE_OFFERS }, 51)).toBeNull();
  });
});
