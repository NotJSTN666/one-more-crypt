import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DROP_LOG_VERSION, Game, SCORCH_CAP, SCORCH_LOG_VERSION, fullPool, type RunConfig } from './game';
import { SCORCH_DAILY, runConfig } from './meta';
import { RELIC_BY_ID } from './relics';

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-22T18:00:00Z'));
});
afterAll(() => vi.useRealTimers());

const base: RunConfig = { hero: 'knight', pool: fullPool(), forge: true, mercy: true, depths: true, boons: true, reaper: true, deep: true, lurk: true, volley: true, fair: true, lean: true, missile: true, linger: true, retune: true, stack: true, late: true, melt: true, grant: true, shroud: true, paths: true, dicecap: true, drop: true };
const foe = (maxHp: number, kind = 'ghoul') => ({ kind, maxHp }) as Parameters<Game['hellfireSting']>[0];

describe("the Hellfire Pact burns a share of each foe's max health (log version 33)", () => {
  it('adds 1% of max health a copy on top of the flat 2, half on bosses, up to the cap', () => {
    const g = new Game('endless', 7, 0, { ...base, scorch: true });
    // floor 140 in the Daily: a ghoul has about 5,000 health
    expect(g.hellfireSting(foe(5033), 20)).toBe(40 + 1006);
    expect(g.hellfireSting(foe(3600, 'boss'), 20)).toBe(40 + 360);
    // early on it's still mostly the flat sting
    expect(g.hellfireSting(foe(4), 1)).toBe(2);
    expect(g.hellfireSting(foe(1000), 60)).toBe(120 + (1000 * SCORCH_CAP) / 100);
  });

  it('leaves older runs with the flat sting', () => {
    const g = new Game('endless', 7, 0, base);
    expect(g.hellfireSting(foe(5033), 20)).toBe(40);
  });

  it('logs as version 33 in Endless now and the Daily from its number, never the Horde', () => {
    const g = new Game('endless', 7, 0, runConfig('endless', 0));
    expect(g.config.scorch).toBe(true);
    expect(g.header().startsWith(`#${SCORCH_LOG_VERSION}|`)).toBe(true);
    expect(Game.parseLog(g.header() + 'W', 'endless').config.scorch).toBe(true);
    expect(Game.parseLog(`#${DROP_LOG_VERSION}|knight||0|0|W`, 'endless').config.scorch).toBeUndefined();
    expect(runConfig('daily', SCORCH_DAILY - 1).scorch).toBeUndefined();
    expect(runConfig('daily', SCORCH_DAILY).scorch).toBe(true);
    expect(new Game('daily', 7, SCORCH_DAILY, runConfig('daily', SCORCH_DAILY)).header().startsWith(`#${SCORCH_LOG_VERSION}|`)).toBe(true);
    expect(runConfig('horde', 0).scorch).toBeUndefined();
  });

  it('a run with it replays the same', () => {
    const g = new Game('endless', 21, 0, { ...base, scorch: true });
    let log = '';
    for (let i = 0; i < 400 && g.phase !== 'dead'; i++) {
      const ch = g.phase === 'choose' ? '1' : 'URDL'[i % 4];
      g.applyInput(ch);
      log += ch;
    }
    const r = Game.replay('endless', 21, 0, g.header() + log);
    expect(r.floor).toBe(g.floor);
    expect(r.player.hp).toBe(g.player.hp);
    expect(r.turns).toBe(g.turns);
  });

  it('says so on the card', () => {
    expect(RELIC_BY_ID.hellfire.desc(20)).toBe("Entering a floor deals 40 damage to all foes, plus 20% of each foe's max health (half on bosses). You take 1.");
    expect(RELIC_BY_ID.hellfire.desc(30)).toContain(`plus ${SCORCH_CAP}%`);
  });
});
