import { afterEach, expect, it, vi } from 'vitest';
import { dailyNumber } from './daily';
import { NEW_LOOK_OPENS } from './new-look';

afterEach(() => vi.useRealTimers());

it('the new look opens the moment Daily #74 does', async () => {
  expect(dailyNumber(NEW_LOOK_OPENS)).toBe(74);
  expect(dailyNumber(NEW_LOOK_OPENS - 1)).toBe(73);
  vi.useFakeTimers();
  vi.setSystemTime(NEW_LOOK_OPENS - 1);
  vi.resetModules();
  const { newLook } = await import('./new-look');
  expect(newLook()).toBe(false);
  vi.setSystemTime(NEW_LOOK_OPENS);
  expect(newLook()).toBe(true);
});
