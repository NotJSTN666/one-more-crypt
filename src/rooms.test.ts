import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { dailyNumber } from './daily';

// (nothing is drawn here: the screens only need to find something where the page would be)
const page: unknown = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : page), set: () => true, apply: () => page });
beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  vi.stubGlobal('document', page);
  vi.stubGlobal('window', page);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('the rooms open the moment Daily #74 does', async () => {
  const { ROOMS_OPEN, roomsOpen } = await import('./rooms');
  expect(dailyNumber(ROOMS_OPEN)).toBe(74);
  expect(dailyNumber(ROOMS_OPEN - 1)).toBe(73);
  vi.setSystemTime(ROOMS_OPEN - 1);
  expect(roomsOpen()).toBe(false);
  vi.setSystemTime(ROOMS_OPEN);
  expect(roomsOpen()).toBe(true);
});

it('the book has every relic, combo, fusion, achievement and shame in it, once', async () => {
  vi.setSystemTime((await import('./rooms')).ROOMS_OPEN);
  const { pagesOf } = await import('./spellbook');
  const { codexRelics } = await import('./meta');
  const { ACHIEVEMENTS, COMBOS } = await import('./content');
  const { FUSIONS } = await import('./relics');
  const { SHAME } = await import('./progression');
  const text = (tab: Parameters<typeof pagesOf>[0]) => pagesOf(tab).map((p) => p.html).join('');
  const ids = [...text('relics').matchAll(/data-relic="([^"]+)"/g)].map((m) => m[1]);
  expect([...ids].sort()).toEqual(codexRelics().map((r) => r.id).sort());
  const entries = (tab: Parameters<typeof pagesOf>[0]) => text(tab).split('class="entry ').length - 1;
  expect(entries('combos')).toBe(COMBOS.length);
  expect(entries('fusions')).toBe(FUSIONS.length);
  expect(entries('achievements')).toBe(ACHIEVEMENTS.length);
  expect(entries('shame')).toBe(SHAME.length);
  // (a relic that isn't found yet keeps its name to itself)
  expect(text('relics')).toContain('???');
  expect(text('relics')).not.toContain(codexRelics().find((r) => r.id === 'storm')!.name);
});
