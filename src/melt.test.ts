import { describe, expect, it } from 'vitest';
import { Game, fullPool, type RunConfig } from './game';
import { MELT_DAILY, MELT_LIVE, runConfig } from './meta';
import { RELIC_BY_ID, type RelicId } from './relics';

type Inner = {
  addRelic(id: RelicId): void;
  lanternHp: number;
};
const inner = (g: Game) => g as unknown as Inner;
const late: RunConfig = { hero: 'knight', pool: fullPool(), forge: true, mercy: true, depths: true, boons: true, reaper: true, deep: true, lurk: true, volley: true, fair: true, lean: true, missile: true, linger: true, retune: true, stack: true, late: true };
const melting: RunConfig = { ...late, melt: true };

/** A run standing at an unused Soul Forge, holding these relics. */
function atForge(config: RunConfig, relics: RelicId[], seed = 7): Game {
  const g = new Game('endless', seed, 0, config);
  for (const id of relics) inner(g).addRelic(id);
  g.events.length = 0;
  g.phase = 'event';
  g.feature = { x: 1, y: 1, kind: 'forge', used: false };
  return g;
}

describe('melting relics at the Soul Forge (log version 27)', () => {
  it('logs as version 27, and stays off in new runs until it ships', () => {
    const g = new Game('endless', 7, 0, melting);
    expect(g.header().startsWith('#27|')).toBe(true);
    const back = Game.parseLog(g.header() + 'W', 'endless').config;
    expect(back.melt).toBe(true);
    expect(back.late).toBe(true);
    expect(back.stack).toBe(true);
    expect(Game.parseLog(new Game('endless', 7, 0, late).header(), 'endless').config.melt).toBeUndefined();
    expect(Boolean(runConfig('endless', 0).melt)).toBe(MELT_LIVE);
    // The Daily only from its own number, so the crypt open on release day keeps its rules.
    expect(runConfig('daily', MELT_DAILY - 1).melt).toBeUndefined();
    expect(Boolean(runConfig('daily', MELT_DAILY).melt)).toBe(MELT_LIVE);
  });

  it('is not offered without the rule, in the Horde, or with nothing to melt', () => {
    expect(atForge(late, ['heart']).canMelt()).toBe(false);
    expect(atForge(melting, []).canMelt()).toBe(false);
    const horde = atForge({ ...melting, surge: true }, ['heart']);
    expect(horde.canMelt()).toBe(false);
    // An `n` in a run without the rule changes nothing, and the moves after it still count.
    const old = atForge(late, ['heart']);
    for (const ch of 'n00') old.applyInput(ch);
    expect(old.own('heart')).toBe(1);
    expect(old.log).toBe('');
  });

  it('melts a Heart: its 3 max HP go, and up to three other relics of its rarity are offered', () => {
    const g = atForge(melting, ['heart', 'heart']);
    const max = g.player.maxHp;
    g.melt(g.meltOptions().indexOf('heart'));
    expect(g.own('heart')).toBe(1);
    expect(g.relicLog.filter((id) => id === 'heart')).toHaveLength(1);
    expect(g.player.maxHp).toBe(max - 3);
    expect(g.player.hp).toBeLessThanOrEqual(g.player.maxHp);
    expect(g.events).toContainEqual({ t: 'melt', id: 'heart' });
    const offer = g.meltOffer!;
    expect(offer.length).toBeGreaterThan(0);
    expect(offer.length).toBeLessThanOrEqual(3);
    for (const r of offer) {
      expect(r.rarity).toBe(RELIC_BY_ID.heart.rarity);
      expect(r.id).not.toBe('heart');
    }
    // The forge waits on the pick, then stays open: once a forge for melting, but fusing and leaving still work.
    g.resolveEvent(false);
    expect(g.phase).toBe('event');
    g.takeMelt(0);
    expect(g.own(offer[0].id)).toBeGreaterThan(0);
    expect(g.meltOffer).toBeNull();
    expect(g.canMelt()).toBe(false);
    expect(g.phase).toBe('event');
    g.resolveEvent(false);
    expect(g.phase).toBe('play');
  });

  it('gives back what the Crown and the Glass Cannon cost', () => {
    const crown = atForge(melting, ['crown']);
    const before = crown.player.maxHp;
    crown.melt(crown.meltOptions().indexOf('crown'));
    expect(crown.player.maxHp).toBe(before + 3);

    const glass = atForge(melting, []);
    glass.player.maxHp = glass.player.hp = 40;
    inner(glass).addRelic('glass');
    expect(glass.player.maxHp).toBe(26);
    glass.melt(glass.meltOptions().indexOf('glass'));
    expect(glass.player.maxHp).toBe(40);
  });

  it('takes a Soul Lantern share of the max HP the lanterns grew', () => {
    const g = atForge(melting, ['lantern', 'lantern']);
    inner(g).lanternHp = 30;
    g.player.maxHp += 30;
    const max = g.player.maxHp;
    g.melt(g.meltOptions().indexOf('lantern'));
    expect(g.player.maxHp).toBe(max - 15);
    expect(inner(g).lanternHp).toBe(15);
  });

  it('never melts a fused relic', () => {
    const g = atForge(melting, ['heart']);
    g.relics.dragon = 1;
    g.relicLog.push('dragon');
    expect(g.meltOptions()).toEqual(['heart']);
  });

  it('keeping nothing is logged too, and a replay of the log melts the same', () => {
    const played = atForge(melting, ['heart', 'fang', 'crown'], 21);
    played.melt(1);
    const offered = played.meltOffer!.map((r) => r.id);
    played.takeMelt(-1);
    expect(played.log).toBe('n01s');

    const again = atForge(melting, ['heart', 'fang', 'crown'], 21);
    for (const ch of 'n01') again.applyInput(ch);
    expect(again.meltOffer!.map((r) => r.id)).toEqual(offered);
    again.applyInput('s');
    expect(again.relics).toEqual(played.relics);
    expect(again.player).toEqual(played.player);

    const taken = atForge(melting, ['heart', 'fang', 'crown'], 21);
    for (const ch of 'n012') taken.applyInput(ch);
    expect(taken.log).toBe('n012');
    expect(taken.own(offered[2] ?? offered[0])).toBe(offered[2] ? 1 : 0);
  });
});
