import { describe, expect, it, vi } from 'vitest';
import { HEROES } from './content';
import { HALL_OPENS, LONG, PLINTHS, STOPS, VIEW, grandeur, standing } from './great-hall';
import { PIECES } from './hall-pieces';
import { DECOR, FEAT_DECOR, RAID_DECOR, SOUL_RANKS } from './progression';

// (the page's own pieces, which aren't there in a test)
vi.mock('./ui', () => ({ calmMotion: () => false }));

/** Drawn by the hall itself, along its whole length. */
const TRIMMINGS = ['carpet', 'jacks', 'cobwebs', 'garland', 'leafgarland', 'stringlights', 'icicles', 'wreaths', 'bats', 'ghosts', 'hallsnow'];
const run = (floor: number) => ({ floor, kills: 1, mode: 'daily' as const, relics: {}, log: [], look: '', at: 1 });

describe('the great hall', () => {
  it('opens at midnight Central on December 26, 2026', async () => {
    expect(new Date(HALL_OPENS).toISOString()).toBe('2026-12-26T06:00:00.000Z');
    for (const [ago, want] of [[1, false], [0, true]] as const) {
      vi.resetModules();
      vi.useFakeTimers({ now: HALL_OPENS - ago });
      expect((await import('./great-hall')).greatHallOpen()).toBe(want);
      vi.useRealTimers();
    }
  });

  it('has a place for every decoration there is', () => {
    const placed = new Set([...PIECES.map((p) => p.id), ...TRIMMINGS]);
    for (const d of [...DECOR, ...RAID_DECOR, ...FEAT_DECOR, { id: 'greatbell' }]) expect(placed.has(d.id), d.id).toBe(true);
  });

  it('keeps every piece inside the walls, and big ones off the statues', () => {
    for (const p of PIECES) {
      expect(Math.abs(p.x) + p.w / 2, p.id).toBeLessThan(LONG / 2);
      if (p.y < 60 || p.y > 114 || p.id === 'braziers') continue;
      for (const x of PLINTHS) expect(Math.abs(p.x - x), `${p.id} by the statue at ${x}`).toBeGreaterThan(p.w / 2 + 14);
    }
  });

  it('has a plinth for every hero, the deepest run nearest the throne', () => {
    expect(PLINTHS.length).toBeGreaterThanOrEqual(HEROES.length);
    const order = standing({ best: { mage: run(9), rogue: run(40) } });
    expect(order.slice(0, 2)).toEqual(['rogue', 'mage']);
    expect([...order].sort()).toEqual(HEROES.map((h) => h.id).sort());
  });

  it('grows grander with every few Soul Ranks, never plainer', () => {
    const tiers = SOUL_RANKS.map((r) => grandeur(r.souls));
    expect(tiers[0]).toBe(0);
    expect(tiers[tiers.length - 1]).toBe(4);
    for (let i = 1; i < tiers.length; i++) expect(tiers[i]).toBeGreaterThanOrEqual(tiers[i - 1]);
  });

  it('can walk to every stop', () => {
    for (const s of STOPS) expect(Math.abs(s.x)).toBeLessThanOrEqual(LONG / 2 - VIEW / 2);
  });
});
