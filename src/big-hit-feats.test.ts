import { describe, expect, it } from 'vitest';
import { Game } from './game';

// Late Endless hits run into the thousands, far past Giant Killer's 100.
describe('one-hit damage feats', () => {
  it('a 2,000 hit earns Cataclysm and World Ender, and both are titles', async () => {
    const { checkRun, meta } = await import('./meta');
    const { TITLES } = await import('./progression');
    const g = new Game('endless', 7, 0, { hero: 'knight', pool: [] });
    g.stats.maxHit = 2000;
    const ids = checkRun(g).map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(['giantkiller', 'cataclysm', 'worldender']));
    expect(meta.achievements.worldender).toBeTruthy();
    expect(TITLES.find((t) => t.id === 'feat:cataclysm')?.name).toBe('Cataclysm');
    expect(TITLES.find((t) => t.id === 'feat:worldender')?.name).toBe('World Ender');
  });

  it('a 999 hit earns neither', async () => {
    const { checkRun, meta } = await import('./meta');
    delete meta.achievements.cataclysm;
    delete meta.achievements.worldender;
    const g = new Game('endless', 7, 0, { hero: 'knight', pool: [] });
    g.stats.maxHit = 999;
    const ids = checkRun(g).map((a) => a.id);
    expect(ids).not.toContain('cataclysm');
    expect(ids).not.toContain('worldender');
    expect(meta.achievements.cataclysm).toBeFalsy();
  });
});
