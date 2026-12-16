import { describe, expect, it } from 'vitest';
import { Game, fullPool, W, type RunConfig } from './game';
import { SHROUD_DAILY, runConfig } from './meta';
import { RELICS, type RelicId } from './relics';

type Inner = { addRelic(id: RelicId): void; refreshBoost(): void; enterFloor(n: number): void; walls: boolean[]; enemies: unknown[]; reaper: unknown; inPool(r: (typeof RELICS)[number]): boolean };
const inner = (g: Game) => g as unknown as Inner;
const granting: RunConfig = { hero: 'knight', pool: fullPool(), forge: true, mercy: true, depths: true, boons: true, reaper: true, deep: true, lurk: true, volley: true, fair: true, lean: true, missile: true, linger: true, retune: true, stack: true, late: true, melt: true, grant: true };
const shrouded: RunConfig = { ...granting, shroud: true };
const SHROUD = RELICS.find((r) => r.id === 'shroud')!;

/** A quiet floor with one wall just right of the player (nobody else about). */
function besideWall(config: RunConfig, relic: boolean): Game {
  const g = new Game('endless', 11, 0, config);
  const i = inner(g);
  i.walls.fill(false);
  i.enemies.length = 0;
  i.reaper = null;
  g.player.x = 2;
  g.player.y = 3;
  i.walls[3 * W + 3] = true;
  if (relic) {
    i.addRelic('shroud');
    i.refreshBoost();
  }
  g.player.maxHp = g.player.hp = 40;
  return g;
}

describe('the Wraith Shroud (log version 29)', () => {
  it('logs as version 29 and reads back, and joins the Daily only from its own number', () => {
    const g = new Game('endless', 7, 0, shrouded);
    expect(g.header().startsWith('#29|')).toBe(true);
    expect(Game.parseLog(g.header() + 'W', 'endless').config.shroud).toBe(true);
    expect(Game.parseLog(new Game('endless', 7, 0, granting).header(), 'endless').config.shroud).toBeUndefined();
    expect(runConfig('endless', 0).shroud).toBe(true);
    expect(runConfig('daily', SHROUD_DAILY - 1).shroud).toBeUndefined();
    expect(runConfig('daily', SHROUD_DAILY).shroud).toBe(true);
  });

  it('is offered only from floor 60, never in older runs or the Horde', () => {
    const g = new Game('endless', 7, 0, shrouded);
    expect(inner(g).inPool(SHROUD)).toBe(false);
    inner(g).enterFloor(60);
    expect(inner(g).inPool(SHROUD)).toBe(true);
    const old = new Game('endless', 7, 0, granting);
    inner(old).enterFloor(60);
    expect(inner(old).inPool(SHROUD)).toBe(false);
    const horde = new Game('horde', 7, 1, shrouded);
    inner(horde).enterFloor(60);
    expect(inner(horde).inPool(SHROUD)).toBe(false);
  });

  it('walks into a wall and takes its toll each turn there', () => {
    const g = besideWall(shrouded, true);
    g.act(1, 0);
    expect([g.player.x, g.player.y]).toEqual([3, 3]);
    expect(g.player.hp).toBe(36);
    g.act(0, 0);
    expect(g.player.hp).toBe(32);
    g.act(-1, 0);
    expect(g.player.hp).toBe(32);
    expect(g.log.endsWith('RWL')).toBe(true);
  });

  it('never takes the last point', () => {
    const g = besideWall(shrouded, true);
    g.player.hp = 3;
    g.act(1, 0);
    expect(g.player.hp).toBe(1);
    g.act(0, 0);
    expect(g.player.hp).toBe(1);
    expect(g.phase).toBe('play');
  });

  it('without it a wall is still a wall', () => {
    const g = besideWall(shrouded, false);
    expect(g.act(1, 0)).toBe(false);
    expect([g.player.x, g.player.y]).toEqual([2, 3]);
  });

  it('a run under these rules replays the same', () => {
    const real = new Game('endless', 5, 0, shrouded);
    for (const ch of 'RRDDLLUUW') real.applyInput(ch);
    const again = Game.replay('endless', 5, 0, real.header() + real.log);
    expect(again.player.hp).toBe(real.player.hp);
    expect([again.player.x, again.player.y]).toEqual([real.player.x, real.player.y]);
  });
});
