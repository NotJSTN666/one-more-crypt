import { describe, expect, it } from 'vitest';
import { DEEP_FOES_FROM, DEEP_FOES_HP, Game, fullPool, isBoss, type RunConfig } from './game';
import { RELICS, UNCAPPED_RELICS, type RelicId } from './relics';
import { runConfig } from './meta';

const tuned: RunConfig = { hero: 'knight', pool: fullPool(), forge: true, mercy: true, depths: true, boons: true, reaper: true, deep: true, lurk: true, volley: true, fair: true, lean: true, missile: true, linger: true, retune: true };
const stacked: RunConfig = { ...tuned, stack: true };
type Inner = {
  enterFloor(f: number): void;
  makeOffer(): { relics: { id: RelicId }[]; boons: string[] };
  relics: Record<string, number>;
  enemies: { kind: Parameters<typeof isBoss>[0]['kind']; hp: number; maxHp: number; dmg: number; ally: boolean }[];
};
const inner = (g: Game) => g as unknown as Inner;

/** Every relic in the pool at its listed limit. */
function maxed(config: RunConfig): Game {
  const g = new Game('endless', 11, 0, config);
  for (const r of RELICS) if (config.pool.includes(r.id)) inner(g).relics[r.id] = r.maxStack;
  return g;
}

describe('Endless stacking (log version 25)', () => {
  it('log Endless as version 25 and replay with it; the Daily and older runs never stack', () => {
    const g = new Game('endless', 7, 0, stacked);
    expect(g.header()).toMatch(/^#25\|knight\|[a-z,]*\|0\|0\|$/);
    const back = Game.parseLog(g.header() + 'W', 'endless').config;
    expect(back.stack).toBe(true);
    expect(back.retune).toBe(true);
    expect(back.linger).toBe(true);
    expect(Game.parseLog(new Game('endless', 7, 0, tuned).header(), 'endless').config.stack).toBeUndefined();
    expect(Game.parseLog(g.header(), 'daily').config.stack).toBeUndefined();
    expect(runConfig('endless', 0).stack).toBe(true);
    expect(runConfig('daily', 60).stack).toBeUndefined();
  });

  it('keep offering the relics that grow with each copy, and only those, past their old limits', () => {
    const g = maxed(stacked);
    expect(g.outOfRelics()).toBe(false);
    const seen = new Set<RelicId>();
    for (let f = 1; f <= 60; f++) {
      g.floor = f;
      for (const r of inner(g).makeOffer().relics) seen.add(r.id);
    }
    expect(seen.size).toBeGreaterThan(10);
    for (const id of seen) expect(UNCAPPED_RELICS.has(id)).toBe(true);
    // Without stacking, the same run is out of relics.
    expect(maxed(tuned).outOfRelics()).toBe(true);
  });

  it('give the last place of each offer to an Abyss boon once every relic is past its old limit', () => {
    const g = maxed(stacked);
    // Ferryman's Coin (held at its limit here) still adds a place: three relics and the boon.
    const offer = inner(g).makeOffer();
    expect(offer.relics.length).toBe(3);
    expect(offer.boons.length).toBe(1);
    const plain = inner(maxed({ ...stacked, pool: stacked.pool.filter((id) => id !== 'coin') })).makeOffer();
    expect(plain.relics.length).toBe(2);
    expect(plain.boons.length).toBe(1);
    // Counted in copies: a run holding that many relics gets the boon place even if some relics never turned up.
    const piled = new Game('endless', 11, 0, stacked);
    const total = RELICS.filter((r) => stacked.pool.includes(r.id) && !r.late && !r.shroud && !r.paths).reduce((n, r) => n + r.maxStack, 0);
    inner(piled).relics.whetstone = total - 1;
    expect(inner(piled).makeOffer().boons.length).toBe(0);
    inner(piled).relics.whetstone = total;
    expect(inner(piled).makeOffer().boons.length).toBe(1);
    // Before that, offers are all relics.
    const early = new Game('endless', 11, 0, stacked);
    const first = inner(early).makeOffer();
    expect(first.relics.length).toBe(3);
    expect(first.boons.length).toBe(0);
  });

  it('make foes past floor 100 tougher, and leave shallower floors alone', () => {
    const at = (config: RunConfig, floor: number) => {
      const g = new Game('endless', 5, 0, config);
      inner(g).enterFloor(floor);
      return inner(g).enemies.filter((e) => !e.ally);
    };
    expect(at(stacked, DEEP_FOES_FROM).map((e) => e.maxHp)).toEqual(at(tuned, DEEP_FOES_FROM).map((e) => e.maxHp));
    const floor = DEEP_FOES_FROM + 20;
    const plain = at(tuned, floor), tough = at(stacked, floor);
    expect(tough.map((e) => e.kind)).toEqual(plain.map((e) => e.kind));
    const grow = (DEEP_FOES_HP * 20) / 100;
    expect(plain.some((e) => e.kind !== 'thrall' && !isBoss(e))).toBe(true);
    plain.forEach((e, i) => {
      // Bosses and thralls never scale with depth.
      if (e.kind === 'thrall' || isBoss(e)) return expect(tough[i].maxHp).toBe(e.maxHp);
      expect(tough[i].maxHp).toBe(e.maxHp + Math.floor(e.maxHp * grow));
      expect(tough[i].dmg).toBeGreaterThan(e.dmg);
    });
  });

  it('replay a stacked run exactly from its log', () => {
    const g = new Game('endless', 9, 0, stacked);
    for (let i = 0; i < 400 && g.phase !== 'dead'; i++) {
      if (g.phase === 'choose') g.choose(0);
      else if (g.phase === 'event') g.resolveEvent(false);
      else g.act([1, 0, -1, 0][i % 4], [0, 1, 0, -1][i % 4]);
    }
    const again = Game.replay('endless', 9, 0, g.header() + g.log);
    expect(again.floor).toBe(g.floor);
    expect(again.player.hp).toBe(g.player.hp);
  });
});
