import { describe, expect, it } from 'vitest';
import { Game, fullPool, type RunConfig } from './game';
import { mulberry32 } from './rng';
import type { RelicId } from './relics';

const base: RunConfig = { hero: 'knight', pool: fullPool(), forge: true, mercy: true, depths: true, boons: true, reaper: true, deep: true, lurk: true, volley: true, fair: true, lean: true, missile: true, linger: true };
const tuned: RunConfig = { ...base, retune: true };
type Inner = {
  addRelic(id: RelicId): void;
  hurtPlayer(amount: number, src: null, cause?: string): void;
  enterFloor(f: number): void;
  makeOffer(): { relics: { id: RelicId; rarity: string }[] };
  randomRelic(rng: () => number, filter: (r: { id: RelicId }) => boolean): { id: RelicId } | null;
  enemies: { hp: number; dead: boolean; ally: boolean; x: number; y: number }[];
  combat(): number;
  abyssDamage(): number;
  changeMaxHp(delta: number): void;
  playerAttack(e: unknown, dir: { x: number; y: number }): void;
  floor: number;
};
const inner = (g: Game) => g as unknown as Inner;
const hit = (g: Game, amount: number) => {
  const before = g.player.hp;
  inner(g).hurtPlayer(amount, null);
  return before - g.player.hp;
};

describe('Retuned relics', () => {
  it('log as version 24 with the Heat field, and older runs replay without them', () => {
    const g = new Game('endless', 7, 0, tuned);
    expect(g.header()).toMatch(/^#24\|knight\|[a-z,]*\|0\|0\|$/);
    const back = Game.parseLog(g.header() + 'W', 'endless').config;
    expect(back.retune).toBe(true);
    expect(back.linger).toBe(true);
    expect(Game.parseLog(new Game('endless', 7, 0, { ...tuned, heat: 2 }).header(), 'endless').config.heat).toBe(2);
    expect(Game.parseLog(new Game('endless', 7, 0, base).header(), 'endless').config.retune).toBeUndefined();
    // The Daily keeps its Hunt under the new version.
    const daily = new Game('daily', 7, 57, { ...tuned, linger: undefined, hunt: true });
    expect(Game.parseLog(daily.header(), 'daily').config.hunt).toBe(true);
  });

  it('a replay lands where the run did', () => {
    const g = new Game('endless', 11, 0, tuned);
    const inputs = 'RRDDLLUUWWRRDDLRLRLRLRLR';
    for (const ch of inputs) g.applyInput(ch);
    const again = Game.replay('endless', 11, 0, g.header() + inputs);
    expect(again.player).toEqual(g.player);
  });

  it('Wyrm Scale takes 10% a copy off big hits, and still 1 a copy off small ones', () => {
    for (const [config, big] of [[base, 59], [tuned, 49]] as const) {
      const g = new Game('endless', 7, 0, config);
      for (let i = 0; i < 2; i++) inner(g).addRelic('scale');
      g.player.maxHp = g.player.hp = 99;
      expect(hit(g, 61)).toBe(big);
      g.player.hp = 99;
      expect(hit(g, 5)).toBe(3);
      g.player.hp = 99;
      expect(hit(g, 2)).toBe(1);
    }
  });

  it('Blood Pact wakes at a quarter of max HP, and never above 4 HP before that', () => {
    const old = new Game('endless', 7, 0, base);
    const g = new Game('endless', 7, 0, tuned);
    for (const x of [old, g]) {
      inner(x).addRelic('pact');
      x.player.maxHp = 60;
      x.player.hp = 15;
    }
    expect(old.pactAwake()).toBe(false);
    expect(g.pactAwake()).toBe(true);
    g.player.hp = 16;
    expect(g.pactAwake()).toBe(false);
    // A small health bar still wakes it at 4.
    g.player.maxHp = 10;
    g.player.hp = 4;
    expect(g.pactAwake()).toBe(true);
  });

  it("chests and gifts never hand over Heretic's Codex", () => {
    const g = new Game('endless', 7, 0, tuned);
    for (let s = 0; s < 400; s++) {
      const r = inner(g).randomRelic(mulberry32(s), (x) => x.id === 'heretic' || x.id === 'coin');
      expect(r?.id).toBe('coin');
    }
    const old = new Game('endless', 7, 0, base);
    const got = new Set(Array.from({ length: 400 }, (_, s) => inner(old).randomRelic(mulberry32(s), (x) => x.id === 'heretic' || x.id === 'coin')?.id));
    expect(got.has('heretic')).toBe(true);
  });

  it("under the Codex, the commons your rares need can still be offered", () => {
    const seen = (config: RunConfig) => {
      const out = new Set<RelicId>();
      for (let f = 2; f < 120; f++) {
        const g = new Game('endless', f, 0, config);
        inner(g).addRelic('heretic');
        inner(g).addRelic('shatter');
        for (const r of inner(g).makeOffer().relics) if (r.rarity === 'common') out.add(r.id);
      }
      return out;
    };
    expect([...seen(base)]).toEqual([]);
    expect([...seen(tuned)]).toEqual(['frost']);
  });

  it('the Votive Candle heals after the Hellfire Pact stings', () => {
    for (const [config, hp] of [[base, 8], [tuned, 9]] as const) {
      const g = new Game('endless', 7, 0, { ...config, hero: 'rogue', mercy: false });
      inner(g).addRelic('candle');
      inner(g).addRelic('hellfire');
      g.player.maxHp = 9;
      g.player.hp = 8;
      inner(g).enterFloor(12);
      expect(g.player.hp).toBe(hp);
    }
  });

  it('the Abyss adds a set amount a floor: 1 in Endless, 2 in the Daily, not a share of max HP', () => {
    const at = (mode: 'endless' | 'daily', config: RunConfig, maxHp: number, floor: number) => {
      const g = new Game(mode, 7, mode === 'daily' ? 58 : 0, config);
      g.player.maxHp = g.player.hp = maxHp;
      inner(g).floor = floor;
      return inner(g).abyssDamage();
    };
    expect(at('endless', base, 99, 40)).toBe(30);
    expect(at('endless', tuned, 99, 40)).toBe(10);
    expect(at('endless', tuned, 250, 40)).toBe(10);
    expect(at('daily', { ...tuned, hunt: true }, 99, 40)).toBe(20);
    expect(at('endless', tuned, 99, 30)).toBe(0);
    expect(at('endless', tuned, 99, 100)).toBe(70);
  });

  it('max HP goes up to 299, and what will not fit heals you', () => {
    const old = new Game('endless', 7, 0, base);
    old.player.maxHp = 98;
    old.player.hp = 50;
    inner(old).changeMaxHp(5);
    expect([old.player.maxHp, old.player.hp]).toEqual([99, 50]);
    const g = new Game('endless', 7, 0, { ...tuned, hero: 'rogue' });
    g.player.maxHp = 98;
    g.player.hp = 50;
    inner(g).changeMaxHp(5);
    expect([g.player.maxHp, g.player.hp]).toEqual([103, 50]);
    g.player.maxHp = 297;
    inner(g).changeMaxHp(5);
    expect([g.player.maxHp, g.player.hp]).toEqual([299, 53]);
    expect(g.maxHpCap).toBe(299);
  });

  it('the Sanguine Blade is only offered under the retuned rules', () => {
    const offered = (config: RunConfig) => new Game('endless', 7, 0, config).config.pool.includes('sanguine');
    expect(offered(tuned)).toBe(true);
    expect(offered(base)).toBe(false);
    // An older log never gets it back on replay.
    expect(offered(Game.parseLog(new Game('endless', 7, 0, base).header(), 'endless').config)).toBe(false);
    expect(offered(Game.parseLog(new Game('endless', 7, 0, tuned).header(), 'endless').config)).toBe(true);
  });

  it('the Sanguine Blade adds a fifth of max HP a copy to attack, and each attack costs 2 HP', () => {
    const g = new Game('endless', 7, 0, { ...tuned, hero: 'rogue' });
    g.player.maxHp = g.player.hp = 100;
    const atk = g.atk;
    inner(g).addRelic('sanguine');
    expect(g.atk).toBe(atk + 20);
    inner(g).addRelic('sanguine');
    expect(g.atk).toBe(atk + 40);
    const foe = inner(g).enemies.find((e) => !e.dead && !e.ally)!;
    foe.hp = 999;
    inner(g).playerAttack(foe, { x: 1, y: 0 });
    expect(g.player.hp).toBe(98);
    g.player.hp = 2;
    inner(g).playerAttack(foe, { x: 1, y: 0 });
    expect(g.player.hp).toBe(1);
    inner(g).playerAttack(foe, { x: 1, y: 0 });
    expect(g.player.hp).toBe(1);
  });
});
