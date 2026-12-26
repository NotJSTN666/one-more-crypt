import { describe, expect, it } from 'vitest';
import { practiceDay, practiceOpen } from './practice';

describe('practice', () => {
  it('opens only once today\'s own Daily is done', () => {
    expect(practiceOpen(74, {})).toBe(false);
    expect(practiceOpen(74, { 73: { floor: 9 } })).toBe(false);
    expect(practiceOpen(74, { 74: { floor: 9 } })).toBe(true);
    // Past midnight the new Daily's real try comes first.
    expect(practiceOpen(75, { 74: { floor: 9 } })).toBe(false);
  });
  it('keeps one day\'s best and starts the next day afresh', () => {
    const raw = JSON.stringify({ no: 74, goes: 3, best: 14 });
    expect(practiceDay(74, raw)).toEqual({ no: 74, goes: 3, best: 14 });
    expect(practiceDay(75, raw)).toEqual({ no: 75, goes: 0, best: 0 });
    for (const bad of [null, '', '{', '[]', '{"no":74,"goes":"x","best":2}']) expect(practiceDay(74, bad)).toEqual({ no: 74, goes: 0, best: 0 });
  });
});
