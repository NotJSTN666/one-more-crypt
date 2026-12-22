import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DICECAP_LOG_VERSION, DROP_LOG_VERSION, Game, fullPool, type RunConfig } from './game';
import { DROP_DAILY, runConfig } from './meta';

// Played after relic paths opened (Daily #68), so Endless runs carry versions 30 and up.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-21T18:00:00Z'));
});
afterAll(() => vi.useRealTimers());

type Inner = { walls: boolean[]; enemies: unknown[]; reaper: unknown; potion: unknown; feature: unknown; warnings: unknown[]; stairs: { x: number; y: number }; stairsOpen: boolean };
const inner = (g: Game) => g as unknown as Inner;
const base: RunConfig = { hero: 'knight', pool: fullPool(), forge: true, mercy: true, depths: true, boons: true, reaper: true, deep: true, lurk: true, volley: true, fair: true, lean: true, missile: true, linger: true, retune: true, stack: true, late: true, melt: true, grant: true, shroud: true, paths: true, dicecap: true };

/** A cleared floor with the hero standing on the open stairs. */
function onStairs(config: RunConfig): Game {
  const g = new Game('endless', 11, 0, config);
  const i = inner(g);
  i.walls.fill(false);
  i.enemies.length = 0;
  i.reaper = null;
  i.potion = null;
  i.feature = null;
  i.warnings.length = 0;
  g.player.x = i.stairs.x;
  g.player.y = i.stairs.y;
  i.stairsOpen = true;
  return g;
}

describe('waiting on the open stairs takes them (log version 32)', () => {
  it('goes down a floor, and costs a turn like a step onto them', () => {
    const g = onStairs({ ...base, drop: true });
    const floor = g.floor;
    const turns = g.turns;
    expect(g.onOpenStairs()).toBe(true);
    expect(g.act(0, 0)).toBe(true);
    // (down the stairs comes the relic offer, then the next floor)
    expect(g.phase).toBe('choose');
    expect(g.turns).toBe(turns + 1);
    expect(g.log.endsWith('W')).toBe(true);
    g.applyInput('1');
    expect(g.floor).toBe(floor + 1);
  });

  it('only passes a turn without the rule, as older runs did', () => {
    const g = onStairs(base);
    expect(g.onOpenStairs()).toBe(false);
    g.act(0, 0);
    expect(g.phase).toBe('play');
  });

  it('only passes a turn on stairs still shut, or anywhere else', () => {
    const shut = onStairs({ ...base, drop: true });
    inner(shut).stairsOpen = false;
    shut.act(0, 0);
    expect(shut.phase).not.toBe('choose');
    const off = onStairs({ ...base, drop: true });
    off.player.x = inner(off).stairs.x === 0 ? 1 : inner(off).stairs.x - 1;
    expect(off.onOpenStairs()).toBe(false);
    off.act(0, 0);
    expect(off.phase).not.toBe('choose');
  });

  it('logs as version 32 in Endless now and the Daily from its number, never the Horde', () => {
    const g = new Game('endless', 7, 0, { ...runConfig('endless', 0), scorch: undefined });
    expect(g.config.drop).toBe(true);
    expect(g.header().startsWith(`#${DROP_LOG_VERSION}|`)).toBe(true);
    const parsed = Game.parseLog(g.header() + 'W', 'endless').config;
    expect(parsed.drop).toBe(true);
    expect(parsed.dicecap).toBe(true);
    expect(Game.parseLog(`#${DICECAP_LOG_VERSION}|knight||0|0|W`, 'endless').config.drop).toBeUndefined();
    expect(runConfig('daily', DROP_DAILY - 1).drop).toBeUndefined();
    expect(runConfig('daily', DROP_DAILY).drop).toBe(true);
    expect(new Game('daily', 7, DROP_DAILY, runConfig('daily', DROP_DAILY)).header().startsWith(`#${DROP_LOG_VERSION}|`)).toBe(true);
    expect(runConfig('horde', 0).drop).toBeUndefined();
  });

  it('a run with it replays the same, down to the floor', () => {
    const real = new Game('endless', 5, 0, runConfig('endless', 0));
    for (let n = 0; n < 400 && real.phase !== 'dead'; n++) {
      // walk to the open stairs and wait on them; otherwise fight the nearest way
      const path = real.pathToStairs();
      if (path?.length) {
        const s = path[0];
        real.applyInput(s.x > real.player.x ? 'R' : s.x < real.player.x ? 'L' : s.y > real.player.y ? 'D' : 'U');
      } else real.applyInput(real.onOpenStairs() ? 'W' : 'URDL'[n % 4]);
      if (real.phase === 'choose') real.applyInput('1');
    }
    const again = Game.replay('endless', 5, 0, real.header() + real.log);
    expect(again.floor).toBe(real.floor);
    expect(again.player.hp).toBe(real.player.hp);
    expect(again.turns).toBe(real.turns);
  });
});
