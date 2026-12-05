import { describe, expect, it } from 'vitest';
import { Game, HEAT_REAPER_FLOOR, REAPER_FLOOR, fullPool, type RunConfig } from './game';

const base: RunConfig = { hero: 'knight', pool: fullPool(), forge: true, mercy: true, depths: true, boons: true, reaper: true, deep: true, lurk: true, volley: true, fair: true, lean: true, missile: true };
type Inner = { enterFloor(f: number): void; heal(n: number): void; enemies: { hp: number; dmg: number; kind: string; elite: string | null; ally: boolean }[] };
const inner = (g: Game) => g as unknown as Inner;

describe('Endless Heat', () => {
  it('the run log carries the Heat, and replays with it (and without the Hunt)', () => {
    const g = new Game('endless', 7, 0, { ...base, heat: 3 });
    expect(g.header()).toMatch(/^#22\|knight\|[a-z,]*\|0\|3\|$/);
    const back = Game.parseLog(g.header() + 'W', 'endless');
    expect(back.config.heat).toBe(3);
    expect(back.config.hunt).toBeUndefined();
    expect(back.inputs).toBe('W');
    // No Heat: the log stays as it was.
    expect(new Game('endless', 7, 0, base).header().startsWith('#20|')).toBe(true);
    // The Daily's Hunt still reads as the Hunt.
    expect(Game.parseLog(new Game('daily', 7, 46, { ...base, hunt: true }).header(), 'daily').config.hunt).toBe(true);
  });

  it('a replay on Heat lands where the run did', () => {
    const g = new Game('endless', 11, 0, { ...base, heat: 5 });
    for (const ch of 'RRDDLLUUWWRRDD') g.applyInput(ch);
    const again = Game.replay('endless', 11, 0, g.header() + 'RRDDLLUUWWRRDD');
    expect(again.player).toEqual(g.player);
    expect(again.enemies.map((e) => e.hp)).toEqual(g.enemies.map((e) => e.hp));
  });

  it('Heat 1: foes have a quarter more health', () => {
    const hp = (heat: number) => {
      const g = inner(new Game('endless', 7, 0, { ...base, heat }));
      g.enterFloor(40);
      return g.enemies.filter((e) => !e.ally).reduce((sum, e) => sum + e.hp, 0);
    };
    expect(hp(1)).toBeGreaterThanOrEqual(Math.floor(hp(0) * 1.15));
  });

  it('Heat 2: Death walks from floor 100', () => {
    expect(new Game('endless', 7, 0, { ...base, heat: 1 }).reaperFloor()).toBe(REAPER_FLOOR);
    expect(new Game('endless', 7, 0, { ...base, heat: 2 }).reaperFloor()).toBe(HEAT_REAPER_FLOOR);
    const g = new Game('endless', 7, 0, { ...base, heat: 2 });
    inner(g).enterFloor(HEAT_REAPER_FLOOR);
    expect(g.reaperIn).toBe(25);
  });

  it('Heat 3: more elites; Heat 4: foes hit 1 harder', () => {
    const count = (heat: number) => {
      let elites = 0;
      for (let seed = 1; seed <= 30; seed++) {
        const g = inner(new Game('endless', seed, 0, { ...base, heat }));
        g.enterFloor(12);
        elites += g.enemies.filter((e) => e.elite).length;
      }
      return elites;
    };
    expect(count(3)).toBeGreaterThan(count(2));
    const dmg = (heat: number) => {
      const g = inner(new Game('endless', 7, 0, { ...base, heat }));
      g.enterFloor(10);
      return g.enemies.filter((e) => !e.ally).map((e) => e.dmg);
    };
    expect(dmg(4)).toEqual(dmg(3).map((d) => d + 1));
  });

  it('Heat 5: healing is halved', () => {
    const g = new Game('endless', 7, 0, { ...base, heat: 5 });
    g.player.hp = 1;
    inner(g).heal(5);
    expect(g.player.hp).toBe(4);
  });
});

describe('Heat progress', () => {
  it('pays a fifth more Souls per level, opens with floor 150, and the next with floor 100', async () => {
    const { finishRunMeta, meta, mergeMeta, noteHeatFloor, runConfig, runSouls, setHeat } = await import('./meta');
    const total = (g: Game) => runSouls(g).reduce((s, [, n]) => s + n, 0);
    const plain = new Game('endless', 3, 0, base);
    const hot = new Game('endless', 3, 0, { ...base, heat: 2 });
    expect(total(hot)).toBe(Math.round(total(plain) * 1.4));

    expect(meta.heat.open).toBe(0);
    setHeat(3);
    expect(meta.heat.on).toBe(0);
    expect(noteHeatFloor(149)).toBe(false);
    expect(noteHeatFloor(150)).toBe(true);
    setHeat(1);
    expect(runConfig('endless', 0).heat).toBe(1);
    expect(runConfig('daily', 50).heat).toBeUndefined();

    // A Heat 1 run to floor 100 opens Heat 2.
    const run = new Game('endless', 3, 0, { ...base, heat: 1 });
    run.floor = 100;
    const reward = finishRunMeta(run, 0);
    expect(meta.heat.open).toBe(2);
    expect(meta.heat.best[1]).toBe(100);
    expect(reward.unlocks.some((u) => u.title.startsWith('Heat 2'))).toBe(true);

    // Another device's progress merges in; this device's chosen level stays.
    mergeMeta({ heat: { on: 4, open: 4, best: [0, 0, 0, 0, 80, 0] } });
    expect(meta.heat).toMatchObject({ on: 1, open: 4 });
    expect(meta.heat.best[4]).toBe(80);
  });
});
