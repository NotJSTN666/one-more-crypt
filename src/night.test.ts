import { afterEach, describe, expect, it, vi } from 'vitest';
import { NEW_LOOK_OPENS } from './new-look';

const shown: string[] = [];
vi.mock('./nightshift-ui', () => ({ showNightShift: () => shown.push('new'), nightPresence: () => null, dmgNumbers: () => false, setDmgNumbers: () => undefined }));
vi.mock('./nightshift-ui-old', () => ({ showNightShift: () => shown.push('old'), nightPresence: () => '12 put down · 1:00' }));

afterEach(() => vi.useRealTimers());

describe('which Night Shift opens', () => {
  it('keeps the old one until midnight Central on December 26, then changes over on a page left open', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NEW_LOOK_OPENS - 1000);
    const { showNightShift, nightPresence } = await import('./night');
    showNightShift(() => undefined);
    vi.setSystemTime(NEW_LOOK_OPENS);
    showNightShift(() => undefined);
    expect(shown).toEqual(['old', 'new']);
    // a night begun before midnight still counts as one under way
    expect(nightPresence()).toBe('12 put down · 1:00');
  });
});
