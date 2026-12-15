import { describe, expect, it } from 'vitest';
import { Game, fullPool, type RunConfig } from './game';
import { GRANT_DAILY, runConfig } from './meta';
import { RELIC_BY_ID, type RelicId } from './relics';

type Inner = { addRelic(id: RelicId): void; refreshBoost(): void; lanternHp: number; kills: number };
const inner = (g: Game) => g as unknown as Inner;
const melting: RunConfig = { hero: 'knight', pool: fullPool(), forge: true, mercy: true, depths: true, boons: true, reaper: true, deep: true, lurk: true, volley: true, fair: true, lean: true, missile: true, linger: true, retune: true, stack: true, late: true, melt: true };
const granting: RunConfig = { ...melting, grant: true };

/** A run holding these relics (fused ones counted, as after a forge). */
function holding(config: RunConfig, relics: RelicId[]): Game {
  const g = new Game('endless', 7, 0, config);
  for (const id of relics) inner(g).addRelic(id);
  inner(g).refreshBoost();
  return g;
}

describe('relic copies under a forged relic (log version 28)', () => {
  it('logs as version 28 and reads back, and joins the Daily only from its own number', () => {
    const g = new Game('endless', 7, 0, granting);
    expect(g.header().startsWith('#28|')).toBe(true);
    const back = Game.parseLog(g.header() + 'W', 'endless').config;
    expect(back.grant).toBe(true);
    expect(back.melt).toBe(true);
    expect(Game.parseLog(new Game('endless', 7, 0, melting).header(), 'endless').config.grant).toBeUndefined();
    expect(runConfig('endless', 0).grant).toBe(true);
    expect(runConfig('daily', GRANT_DAILY - 1).grant).toBeUndefined();
    expect(runConfig('daily', GRANT_DAILY).grant).toBe(true);
  });

  it('adds one copy, not the grant again', () => {
    const g = holding(granting, ['eternal']);
    const before = g.r('lantern');
    expect(before).toBeGreaterThan(0);
    inner(g).addRelic('lantern');
    expect(g.r('lantern')).toBe(before + 1);
    expect(g.own('lantern')).toBe(1);
    // the old rules (version 27) still count it the old way, so old runs replay the same
    const old = holding(melting, ['eternal']);
    inner(old).addRelic('lantern');
    expect(old.r('lantern')).toBe(2 * before + 1);
  });

  it('says the Soul Lantern stops at 299 max HP', () => {
    expect(RELIC_BY_ID.lantern.desc(12)).toContain('never past 299');
  });

  it('a Soul Lantern counts only the max HP that fit under the cap', () => {
    const grow = (config: RunConfig) => {
      const g = holding(config, ['lantern', 'lantern', 'lantern']);
      const i = inner(g) as Inner & { killEnemy(e: unknown): void };
      g.player.maxHp = 298;
      i.lanternHp = 0;
      i.kills = 5;
      const foe = g.enemies.find((e) => !e.ally)!;
      i.killEnemy(foe);
      return { maxHp: g.player.maxHp, counted: i.lanternHp };
    };
    // 3 lanterns try to add 3; only 1 fits under 299
    expect(grow(granting)).toEqual({ maxHp: 299, counted: 1 });
    expect(grow(melting)).toEqual({ maxHp: 299, counted: 3 });
  });
});
