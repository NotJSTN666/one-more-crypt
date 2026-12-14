import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./online', () => ({ noteInstall: async () => undefined }));

const kept: Record<string, string> = {};
vi.stubGlobal('localStorage', {
  getItem: (k: string) => kept[k] ?? null,
  setItem: (k: string, v: string) => (kept[k] = v),
});
vi.stubGlobal('window', { top: null, self: null });

const { bannerDue, snoozeBanner, bannerDone, BANNER_SNOOZE_DAYS } = await import('./install');

const DAY = 86_400_000;

describe('the install banner', () => {
  beforeEach(() => {
    for (const k of Object.keys(kept)) delete kept[k];
  });

  it('never shows when there is nothing to offer', () => {
    expect(bannerDue(false, 5, 62)).toBe(false);
  });

  it('waits on a first visit until a run is finished', () => {
    expect(bannerDue(true, 0, 62)).toBe(false);
    expect(bannerDue(true, 1, 62)).toBe(true);
  });

  it('shows to a player who comes back on a later day, even without a finished run', () => {
    expect(bannerDue(true, 0, 62)).toBe(false);
    expect(bannerDue(true, 0, 63)).toBe(true);
  });

  it('hides for two weeks when waved away, then comes back', () => {
    const now = Date.UTC(2026, 11, 14);
    snoozeBanner(now);
    expect(bannerDue(true, 3, 62, now + DAY)).toBe(false);
    expect(bannerDue(true, 3, 62, now + (BANNER_SNOOZE_DAYS - 1) * DAY)).toBe(false);
    expect(bannerDue(true, 3, 62, now + (BANNER_SNOOZE_DAYS + 1) * DAY)).toBe(true);
  });

  it('hides for good once installed', () => {
    bannerDone();
    expect(bannerDue(true, 9, 99, Date.now() + 365 * DAY)).toBe(false);
  });
});
