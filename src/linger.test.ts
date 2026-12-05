import { describe, expect, it } from 'vitest';
import { Game, LINGER_BOSS_TURNS, LINGER_TURNS, LINGER_WARN, REAPER_FLOOR, fullPool, reaperDelay, type RunConfig } from './game';

const base: RunConfig = { hero: 'knight', pool: fullPool(), forge: true, mercy: true, depths: true, boons: true, reaper: true, deep: true, lurk: true, volley: true, fair: true, lean: true, missile: true, linger: true };
type Inner = {
  enterFloor(f: number): void;
  enemies: { hp: number; dead: boolean; ally: boolean }[];
  reaperIn: number;
  checkCleared(): void;
};
const inner = (g: Game) => g as unknown as Inner;
/** Pass a turn without moving into anything: step out and back. */
const pace = (g: Game, i: number) => {
  if (!g.act(i % 2 ? -1 : 1, 0)) g.act(0, i % 2 ? -1 : 1);
};
const clear = (g: Game) => {
  const gi = inner(g);
  for (const e of gi.enemies) if (!e.ally) (e.hp = 0), (e.dead = true);
  gi.enemies = gi.enemies.filter((e) => e.ally);
  gi.checkCleared();
};

describe('Lingering in Endless', () => {
  it('logs as version 23 with the Heat field, and only Endless reads it back', () => {
    const g = new Game('endless', 7, 0, base);
    expect(g.header()).toMatch(/^#23\|knight\|[a-z,]*\|0\|0\|$/);
    expect(Game.parseLog(g.header() + 'W', 'endless').config.linger).toBe(true);
    expect(Game.parseLog(g.header() + 'W', 'endless').config.heat).toBeUndefined();
    expect(Game.parseLog(new Game('endless', 7, 0, { ...base, heat: 3 }).header(), 'endless').config.heat).toBe(3);
    // Older runs replay without it.
    expect(Game.parseLog(new Game('endless', 7, 0, { ...base, linger: undefined }).header(), 'endless').config.linger).toBeUndefined();
  });

  it('a replay lands where the run did', () => {
    const g = new Game('endless', 11, 0, base);
    const inputs = 'RRDDLLUUWWRRDDLRLRLRLRLR';
    for (const ch of inputs) g.applyInput(ch);
    const again = Game.replay('endless', 11, 0, g.header() + inputs);
    expect(again.player).toEqual(g.player);
  });

  it('gives a generous clock before Death rises, longer on boss floors, and none to see at first', () => {
    const g = new Game('endless', 7, 0, base);
    inner(g).enterFloor(8);
    expect(inner(g).reaperIn).toBe(LINGER_TURNS);
    expect(g.reaper).toBeNull();
    expect(g.deathCountdown()).toBe(0);
    inner(g).enterFloor(10);
    expect(inner(g).reaperIn).toBe(LINGER_BOSS_TURNS);
    // His own floors are as they were.
    inner(g).enterFloor(REAPER_FLOOR);
    expect(inner(g).reaperIn).toBe(reaperDelay(REAPER_FLOOR));
    expect(g.reaper?.waiting).toBe(true);
  });

  it('warns, then Death rises on a floor you linger on', () => {
    const g = new Game('endless', 7, 0, base);
    inner(g).enterFloor(8);
    clear(g);
    let stirred = false;
    for (let i = 0; i < LINGER_TURNS - LINGER_WARN; i++) {
      g.events.length = 0;
      pace(g, i);
      if (g.events.some((e) => e.t === 'stir')) stirred = true;
    }
    expect(stirred).toBe(true);
    expect(g.deathCountdown()).toBe(LINGER_WARN);
    for (let i = 0; i < LINGER_WARN; i++) pace(g, i);
    expect(g.reaper).not.toBeNull();
    expect(g.deathCountdown()).toBe(0);
  });

  it('never comes without it', () => {
    const g = new Game('endless', 7, 0, { ...base, linger: undefined });
    inner(g).enterFloor(8);
    clear(g);
    for (let i = 0; i < 100; i++) pace(g, i);
    expect(g.reaper).toBeNull();
  });

  it('the Leech Ring only mends while foes remain', () => {
    const healed = (linger: boolean, cleared: boolean) => {
      const g = new Game('endless', 7, 0, { ...base, linger: linger || undefined });
      inner(g).enterFloor(8);
      g.addRelic('leech');
      if (cleared) clear(g);
      else for (const e of inner(g).enemies) if (!e.ally) e.hp = 999;
      g.player.maxHp = 999;
      g.player.hp = 500;
      let n = 0;
      for (let i = 0; i < 10 && g.phase === 'play'; i++) {
        g.events.length = 0;
        pace(g, i);
        for (const e of g.events) if (e.t === 'heal') n += e.amount;
      }
      return n;
    };
    expect(healed(true, true)).toBe(0);
    expect(healed(false, true)).toBeGreaterThan(0);
    expect(healed(true, false)).toBeGreaterThan(0);
  });
});
