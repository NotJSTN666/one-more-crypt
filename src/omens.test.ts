import { describe, expect, it } from 'vitest';
import { Game, W } from './game';
import { runConfig } from './meta';
import { FIRST_OMEN, OMENS, OMENS_DAILY, omenChoices, omenFor, omenKnown, omenShares, omenVerdict, rememberOmen, type OmenId } from './omens';

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** One sensible turn: strike what's next to you, else head for a foe, the floor's feature or the stairs. */
function turn(g: Game) {
  const p = g.player;
  const near = g.alive.find((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1);
  if (near && g.act(near.x - p.x, near.y - p.y)) return;
  const goals = g.alive.length ? g.alive : g.feature && !g.feature.used ? [g.feature] : [g.stairs];
  let best: number[] | null = null;
  let far = Infinity;
  for (const goal of goals) {
    const dist = g.distanceMap(goal, false);
    for (const [x, y] of DIRS) {
      if (!g.inBounds(p.x + x, p.y + y) || g.isWall(p.x + x, p.y + y)) continue;
      const v = dist[(p.y + y) * W + p.x + x];
      if (v >= 0 && v < far) [far, best] = [v, [x, y]];
    }
  }
  if (!best || !g.act(best[0], best[1])) g.act(0, 0);
}
/** Play a Daily with `omen`, resting or using what's found now and then. `each` sees every relic offer. */
function play(omen: OmenId | undefined, seed: number, turns = 500, each?: (g: Game) => void): Game {
  const g = new Game('daily', seed, OMENS_DAILY, { ...runConfig('daily', OMENS_DAILY), omen });
  for (let i = 0; i < turns && g.phase !== 'dead'; i++) {
    if (g.phase === 'choose') {
      each?.(g);
      g.choose(i % 5 === 0 && g.canRest() ? -1 : 0);
    } else if (g.phase === 'event') g.resolveEvent(i % 3 > 0 && g.feature?.kind !== 'forge');
    else turn(g);
  }
  return g;
}

describe('omens', () => {
  it('begin with Daily #74, on a fixed omen', () => {
    expect(omenFor(OMENS_DAILY - 1)).toBe(null);
    expect(runConfig('daily', OMENS_DAILY - 1).omen).toBeUndefined();
    expect(omenChoices(OMENS_DAILY)).toBe(null);
    expect(omenFor(OMENS_DAILY)).toBe(FIRST_OMEN);
    expect(runConfig('daily', OMENS_DAILY).omen).toBe(FIRST_OMEN);
    expect(runConfig('endless', OMENS_DAILY).omen).toBeUndefined();
  });

  it('offer two different omens a day, never one that was offered the day before', () => {
    let last: OmenId[] = [FIRST_OMEN];
    const seen = new Map<OmenId, number>();
    for (let n = OMENS_DAILY + 1; n < OMENS_DAILY + 401; n++) {
      const two = omenChoices(n)!;
      expect(two[0]).not.toBe(two[1]);
      if (n > OMENS_DAILY + 1) for (const id of two) expect(last).not.toContain(id);
      for (const id of two) seen.set(id, (seen.get(id) ?? 0) + 1);
      last = two;
    }
    for (const o of OMENS) expect(seen.get(o.id)).toBe(100);
  });

  it('wait for the vote when there is a server, and go with it', () => {
    const n = OMENS_DAILY + 5;
    expect(omenKnown(n, true)).toBe(false);
    expect(omenFor(n, true)).toBe(null);
    rememberOmen(n, { pick: 1, a: 10, b: 30 });
    expect(omenFor(n, true)).toBe(omenChoices(n)![1]);
    expect(omenVerdict(n)).toEqual({ share: 75, votes: 40 });
    expect(omenShares(1, 2)).toEqual([33, 67]);
    expect(omenShares(0, 0)).toEqual([50, 50]);
  });

  for (const o of OMENS) {
    it(`${o.name}: the run's log says so, and replays the same`, () => {
      for (const seed of [7, 4242, 990017]) {
        const g = play(o.id, seed);
        const full = g.header() + g.log;
        expect(Game.parseLog(full).config.omen).toBe(o.id);
        const again = Game.replay('daily', seed, OMENS_DAILY, full);
        expect([again.floor, again.kills, again.turns, again.player.hp, again.phase]).toEqual([g.floor, g.kills, g.turns, g.player.hp, g.phase]);
      }
    });
  }

  it('leave a run without one on its older version', () => {
    const g = play(undefined, 7, 20);
    expect(Number(/^#(\d+)/.exec(g.header())![1])).toBeLessThan(34);
    expect(Game.parseLog(g.header()).config.omen).toBeUndefined();
    const marked = play('hotforge', 7, 1);
    expect(marked.header().startsWith('#34|')).toBe(true);
  });

  it('Hot Forge has no resting, Cracked Halls two relics to choose from, Cursed Bargains 5 more HP', () => {
    const start = (omen?: OmenId) => new Game('daily', 11, OMENS_DAILY, { ...runConfig('daily', OMENS_DAILY), omen });
    expect(start('cursedbargains').player.maxHp).toBe(start().player.maxHp + 5);
    const offers = { hotforge: 0, crackedhalls: 0 };
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      play('hotforge', seed, 300, (g) => {
        offers.hotforge++;
        const log = g.log;
        g.choose(-1);
        expect([g.phase, g.log]).toEqual(['choose', log]);
      });
      play('crackedhalls', seed, 300, (g) => {
        offers.crackedhalls++;
        expect(g.offer!.relics.length).toBeLessThanOrEqual(2);
      });
    }
    expect(Math.min(offers.hotforge, offers.crackedhalls)).toBeGreaterThan(5);
  });
});
