import { describe, expect, it } from 'vitest';
import { GIVEAWAY_CLAIM_BY, GIVEAWAY_CLOSES, GIVEAWAY_OPENS, SHIPS_TO, dailyCounts, giveawayPhase, readGiveawayState } from './giveaway';
import { dailyNumber } from './daily';

describe('the beanie giveaway', () => {
  it('opens at midnight Central on December 14 and closes at the end of December 24', () => {
    expect(new Date(GIVEAWAY_OPENS).toISOString()).toBe('2026-12-14T06:00:00.000Z');
    expect(new Date(GIVEAWAY_CLOSES).toISOString()).toBe('2026-12-25T06:00:00.000Z');
    expect(giveawayPhase(GIVEAWAY_OPENS - 1)).toBe('soon');
    expect(giveawayPhase(GIVEAWAY_OPENS)).toBe('open');
    expect(giveawayPhase(GIVEAWAY_CLOSES - 1)).toBe('open');
    expect(giveawayPhase(GIVEAWAY_CLOSES)).toBe('closed');
    expect(giveawayPhase(GIVEAWAY_CLAIM_BY)).toBe('over');
  });

  it('counts the Dailies played while it is open', () => {
    expect(dailyNumber(GIVEAWAY_OPENS + 60_000)).toBe(62);
    expect(dailyNumber(GIVEAWAY_CLOSES - 60_000)).toBe(72);
    expect(dailyCounts(61)).toBe(false);
    expect(dailyCounts(62)).toBe(true);
    expect(dailyCounts(72)).toBe(true);
    expect(dailyCounts(73)).toBe(false);
  });

  it('reads the server state defensively', () => {
    expect(readGiveawayState(null)).toBeNull();
    expect(readGiveawayState({ entered: true, dailies: 3, friends: 2, entries: 6, winner: null, won: false, claim: null })).toEqual({
      entered: true, dailies: 3, friends: 2, entries: 6, winner: null, won: false, claim: null,
    });
    const odd = readGiveawayState({ entered: 'yes', dailies: -4, entries: 'x', claim: 'javascript:alert(1)', winner: '' });
    expect(odd).toEqual({ entered: false, dailies: 0, friends: 0, entries: 0, winner: null, won: false, claim: null });
  });

  it('lists every country from the shop once', () => {
    expect(new Set(SHIPS_TO).size).toBe(SHIPS_TO.length);
    expect(SHIPS_TO).toContain('United States');
    expect(SHIPS_TO).not.toContain('Ukraine');
  });
});
