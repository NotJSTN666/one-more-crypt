import { describe, expect, it } from 'vitest';
import { codeSeed, raceCode } from './ghost-match';

describe('race codes', () => {
  it('round-trip any seed, however it is typed', () => {
    for (const seed of [0, 1, 3963229967, 0xffffffff, 123456789]) {
      const code = raceCode(seed);
      expect(code).toMatch(/^[0-9A-Z]{1,7}$/);
      expect(codeSeed(code)).toBe(seed);
      expect(codeSeed(` ${code.toLowerCase()} `)).toBe(seed);
    }
    expect(codeSeed('1TJ-MJ')).toBe(codeSeed('1TJMJ'));
  });
  it('turn away what cannot be a code', () => {
    expect(codeSeed('')).toBeNull();
    expect(codeSeed('---')).toBeNull();
    expect(codeSeed('ZZZZZZZZ')).toBeNull();
    expect(codeSeed('ZZZZZZZ')).toBeNull(); // past the largest seed
  });
});
