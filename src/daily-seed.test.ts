import { afterEach, describe, expect, it, vi } from 'vitest';
import { SERVER_SEED_DAILY, knownDailySeed, rememberDailySeed } from './daily-seed';
import { hashSeed } from './rng';

function fakeStorage() {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
  return m;
}

describe('the Daily seed', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is worked out here for the older Dailies, as it always was', () => {
    expect(knownDailySeed(SERVER_SEED_DAILY - 1, true)).toBe(hashSeed('cryptfall-daily', SERVER_SEED_DAILY - 1));
  });
  it('comes from the server from then on, and is unknown until it has', () => {
    fakeStorage();
    expect(knownDailySeed(SERVER_SEED_DAILY, true)).toBeNull();
    rememberDailySeed(SERVER_SEED_DAILY, 123456789);
    expect(knownDailySeed(SERVER_SEED_DAILY, true)).toBe(123456789);
    expect(knownDailySeed(SERVER_SEED_DAILY + 1, true)).toBeNull();
  });
  it('keeps a week of them, and nothing that could not be a seed', () => {
    const m = fakeStorage();
    rememberDailySeed(70, 1);
    rememberDailySeed(80, 2);
    rememberDailySeed(81, -5);
    expect(JSON.parse(m.get('omc:daily-seeds')!)).toEqual({ 80: 2 });
  });
  it('a build with no server works it out as before (its runs never reach a board)', () => {
    expect(knownDailySeed(SERVER_SEED_DAILY + 3, false)).toBe(hashSeed('cryptfall-daily', SERVER_SEED_DAILY + 3));
  });
});
