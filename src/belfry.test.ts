import { describe, expect, it, vi } from 'vitest';
import { BELL_LIGHT, BELL_OPENS, Belfry, bellStrikes, freshBlows } from './belfry';
import { BOSS_KINDS } from './game';
import { RAID_TURNS, currentRaid } from './raid';

describe('the bell tower', () => {
  it('opens at midnight Central on December 26, 2026, with that day\'s boss', async () => {
    expect(new Date(BELL_OPENS).toISOString()).toBe('2026-12-26T06:00:00.000Z');
    expect(currentRaid(BELL_OPENS).start).toBe(BELL_OPENS);
    for (const [ago, want] of [[1, false], [0, true]] as const) {
      vi.resetModules();
      vi.useFakeTimers({ now: BELL_OPENS - ago });
      expect((await import('./belfry')).bellOpen()).toBe(want);
      vi.useRealTimers();
    }
  });

  it('has a light for every boss that can rise', () => {
    for (const k of BOSS_KINDS) expect(BELL_LIGHT[k]).toBeTruthy();
  });

  it('strikes every fifteen turns and through the last five', () => {
    const at = Array.from({ length: RAID_TURNS }, (_, i) => RAID_TURNS - 1 - i).filter(bellStrikes);
    expect(at).toEqual([60, 45, 30, 15, 5, 4, 3, 2, 1]);
  });

  it('swings, and settles again, however long the fight stands still', () => {
    const b = new Belfry('boss');
    const fx = { puff: () => {}, shake: () => {}, flare: () => {} };
    b.turn(75, true);
    b.strike(1.6);
    for (let i = 0; i < 6000; i++) {
      b.tick(1 / 60, { x: 3, y: 3 }, fx, true);
      expect(Math.abs((b as unknown as { swing: number }).swing)).toBeLessThan(2.5);
    }
    expect(Math.abs((b as unknown as { swing: number }).swing)).toBeLessThan(0.4);
  });
});

describe('blows from the shared bar', () => {
  const f = (name: string, damage: number, hero = 'mage') => ({ name, hero, damage });
  const old = [f('Ash', 5), f('Bo', 9), f('Cy', 2)];
  it('finds only those that are new', () => {
    expect(freshBlows(old, old)).toEqual([]);
    expect(freshBlows(old, [f('Di', 7), ...old])).toEqual([f('Di', 7)]);
    // the feed only holds so many: the oldest drops off as a new one comes in
    expect(freshBlows(old, [f('Di', 7), f('Ed', 8), old[0]])).toEqual([f('Di', 7), f('Ed', 8)]);
  });
  it('tells the same blow landed twice from one landed once', () => {
    expect(freshBlows(old, [old[0], ...old])).toEqual([old[0]]);
  });
  it('copes with a feed that was empty, or has turned over altogether', () => {
    expect(freshBlows([], [f('Di', 7)])).toEqual([f('Di', 7)]);
    expect(freshBlows(old, [f('X', 1), f('Y', 1), f('Z', 1)])).toHaveLength(3);
  });
});
