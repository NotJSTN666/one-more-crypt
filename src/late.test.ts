import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Game, LATE_FROM, compound, fullPool, type RunConfig } from './game';
import { LATE_DAILY, runConfig } from './meta';

// Relic paths open with Daily #68's midnight (Dec 20 2026, Central): these runs are played after it.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-21T18:00:00Z'));
});
afterAll(() => vi.useRealTimers());

type Inner = {
  enterFloor(f: number): void;
  raiseThrall(x: number, y: number): void;
  miasma(hit: unknown, dmg: number): void;
  relics: Record<string, number>;
  enemies: { kind: string; hp: number; maxHp: number; dmg: number; ally: boolean; dead: boolean }[];
  atk: number;
  player: { hp: number; maxHp: number };
};
const inner = (g: Game) => g as unknown as Inner;
const tuned: RunConfig = { hero: 'knight', pool: fullPool(), forge: true, mercy: true, depths: true, boons: true, reaper: true, deep: true, lurk: true, volley: true, fair: true, lean: true, missile: true, linger: true, retune: true, stack: true };

describe('the late rules (log version 26)', () => {
  it('come to Endless and the story now, and to the Daily from its own number', () => {
    expect(runConfig('endless', 0).late).toBe(true);
    expect(runConfig('daily', LATE_DAILY - 1).late).toBeUndefined();
    expect(runConfig('daily', LATE_DAILY).late).toBe(true);
    expect(runConfig('daily', LATE_DAILY).stack).toBe(true);
    const g = new Game('endless', 7, 0, runConfig('endless', 0));
    expect(g.header().startsWith('#33|')).toBe(true);
    const back = Game.parseLog(g.header() + 'W', 'endless').config;
    expect(back.late).toBe(true);
    expect(back.stack).toBe(true);
    // A Daily logged under them stacks too; one logged before doesn't.
    const daily = new Game('daily', 7, LATE_DAILY, runConfig('daily', LATE_DAILY));
    expect(Game.parseLog(daily.header(), 'daily').config.stack).toBe(true);
    expect(Game.parseLog(new Game('daily', 7, LATE_DAILY - 1, runConfig('daily', LATE_DAILY - 1)).header(), 'daily').config.stack).toBeUndefined();
  });

  it('only offer the Miasma under them', () => {
    expect(new Game('endless', 7, 0, tuned).config.pool).not.toContain('miasma');
    expect(new Game('endless', 7, 0, { ...tuned, late: true }).config.pool).toContain('miasma');
  });

  it('grow foe health by whole numbers, the same in every browser', () => {
    expect(compound(25, 0)).toBe(1000);
    expect(compound(25, 1)).toBe(1025);
    expect(compound(25, 140)).toBe(31101);
    expect(compound(20, 40)).toBe(compound(20, 40));
  });

  it('leave foes alone before floor 60, and make them far tougher deep down', () => {
    const hp = (late: boolean, floor: number) => {
      const g = inner(new Game('endless', 11, 0, { ...tuned, ...(late ? { late } : {}) }));
      g.enterFloor(floor);
      return g.enemies.filter((e) => !e.ally).reduce((n, e) => Math.max(n, e.maxHp), 0);
    };
    expect(hp(true, LATE_FROM)).toBe(hp(false, LATE_FROM));
    expect(hp(true, 200)).toBeGreaterThan(hp(false, 200) * 3);
  });

  it('let thralls hit with a fifth of your attack', () => {
    const g = inner(new Game('endless', 7, 0, { ...tuned, hero: 'necro', late: true }));
    g.relics.whetstone = 99;
    g.raiseThrall(1, 1);
    const t = g.enemies.find((e) => e.ally && e.kind === 'thrall')!;
    expect(t.dmg).toBe(Math.floor(g.atk / 5));
  });

  it('let the Miasma hurt every other foe on the floor, up to four copies', () => {
    const g = inner(new Game('endless', 11, 0, { ...tuned, late: true }));
    g.enterFloor(3);
    const foes = g.enemies.filter((e) => !e.ally && !e.dead);
    expect(foes.length).toBeGreaterThan(1);
    for (const f of foes) f.hp = f.maxHp = 10000;
    g.relics.miasma = 6;
    g.miasma(foes[0], 100);
    expect(foes[0].hp).toBe(10000);
    expect(foes[1].hp).toBe(10000 - 20);
  });
});
