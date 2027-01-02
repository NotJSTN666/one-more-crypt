import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DICECAP_LOG_VERSION, Game, fullPool, PATHS_LOG_VERSION, type RunConfig } from './game';
import { DICECAP_DAILY, PATHS_DAILY, pathsLive, runConfig } from './meta';
import { CAPSTONE_FLOOR, RELICS, RELIC_BY_ID, SCHOOL_OF, sigilEvery, type RelicDef, type RelicId } from './relics';

// Relic paths open with Daily #68's midnight (Dec 20 2026, Central): these runs are played after it.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-21T18:00:00Z'));
});
afterAll(() => vi.useRealTimers());

type Foe = { x: number; y: number; hp: number; maxHp: number; dmg: number; burn: number; burnDmg: number; frozen: number; hex: number; dead: boolean; ally: boolean; rest: number };
type Inner = {
  addRelic(id: RelicId): void;
  refreshBoost(): void;
  enterFloor(n: number): void;
  makeEnemy(kind: string, x: number, y: number): Foe;
  makeOffer(): { relics: RelicDef[] };
  randomRelic(rng: () => number, filter: (r: RelicDef) => boolean): RelicDef | null;
  inPool(r: RelicDef): boolean;
  heal(n: number): void;
  hurtPlayer(n: number, src: Foe | null, cause?: string): void;
  walls: boolean[];
  enemies: Foe[];
  reaper: unknown;
  potion: unknown;
  feature: unknown;
  warnings: unknown[];
  kills: number;
};
const inner = (g: Game) => g as unknown as Inner;
const base: RunConfig = { hero: 'knight', pool: fullPool(), forge: true, mercy: true, depths: true, boons: true, reaper: true, deep: true, lurk: true, volley: true, fair: true, lean: true, missile: true, linger: true, retune: true, stack: true, late: true, melt: true, grant: true, shroud: true };
const pathed: RunConfig = { ...base, paths: true };

/** An empty floor: no walls, no foes, the hero in the middle with plenty of HP. */
function arena(relics: RelicId[] = []): Game {
  const g = new Game('endless', 11, 0, pathed);
  const i = inner(g);
  i.walls.fill(false);
  i.enemies.length = 0;
  i.reaper = null;
  i.potion = null;
  i.feature = null;
  i.warnings.length = 0;
  g.player.x = 3;
  g.player.y = 3;
  g.player.maxHp = g.player.hp = 60;
  for (const id of relics) i.addRelic(id);
  i.refreshBoost();
  return g;
}

/** A foe that won't hit back unless asked to. */
function foe(g: Game, x: number, y: number, hp = 50, dmg = 0): Foe {
  const e = inner(g).makeEnemy('ghoul', x, y);
  e.hp = e.maxHp = hp;
  e.dmg = dmg;
  // Even a 0-damage blow lands for 1, so the quiet ones stay frozen.
  if (!dmg) e.frozen = 999;
  return e;
}

describe('relic paths (log version 30)', () => {
  it('open at midnight Central as Daily #68 starts, for Endless too', () => {
    vi.setSystemTime(new Date('2026-12-20T05:59:00Z')); // 11:59 pm, Dec 19, Central
    expect(pathsLive()).toBe(false);
    expect(runConfig('endless', 0).paths).toBeUndefined();
    expect(new Game('endless', 7, 0, runConfig('endless', 0)).header().startsWith('#29|')).toBe(true);
    vi.setSystemTime(new Date('2026-12-20T06:00:00Z')); // midnight
    expect(pathsLive()).toBe(true);
    expect(runConfig('endless', 0).paths).toBe(true);
    vi.setSystemTime(new Date('2026-12-21T18:00:00Z'));
  });

  it('log as version 30 in Endless and the Daily from its number, never the Horde', () => {
    const g = new Game('endless', 7, 0, { ...runConfig('endless', 0), dicecap: undefined });
    expect(g.header().startsWith(`#${PATHS_LOG_VERSION}|`)).toBe(true);
    expect(Game.parseLog(g.header() + 'W', 'endless').config.paths).toBe(true);
    expect(Game.parseLog(g.header() + 'W', 'endless').config.dicecap).toBeUndefined();
    expect(new Game('daily', 7, PATHS_DAILY, runConfig('daily', PATHS_DAILY)).header().startsWith(`#${PATHS_LOG_VERSION}|`)).toBe(true);
    expect(runConfig('daily', PATHS_DAILY - 1).paths).toBeUndefined();
    expect(runConfig('daily', PATHS_DAILY).paths).toBe(true);
    expect(runConfig('horde', 0).paths).toBeUndefined();
    expect(new Game('daily', 7, PATHS_DAILY - 1, runConfig('daily', PATHS_DAILY - 1)).header().startsWith('#29|')).toBe(true);
    expect(Game.parseLog(new Game('endless', 7, 0, base).header(), 'endless').config.paths).toBeUndefined();
  });

  it('keep the path relics out of older runs', () => {
    const old = new Game('endless', 7, 0, base);
    expect(old.config.pool.some((id) => RELIC_BY_ID[id].paths)).toBe(false);
    const now = new Game('endless', 7, 0, pathed);
    expect(now.config.pool.filter((id) => RELIC_BY_ID[id].paths).length).toBe(15);
  });

  it('put every path relic on a path, three new ones each', () => {
    for (const r of RELICS.filter((d) => d.paths)) expect(SCHOOL_OF[r.id]).toBeDefined();
    for (const s of ['storm', 'flame', 'frost', 'blood', 'grave']) {
      expect(RELICS.filter((r) => r.paths && !r.fill && SCHOOL_OF[r.id] === s).length).toBe(3);
      expect(RELICS.filter((r) => r.capstone && SCHOOL_OF[r.id] === s).length).toBe(1);
    }
  });

  it('start a path with the first relic taken from it, and stop at two', () => {
    const g = arena(['storm', 'conductor', 'whetstone']);
    expect(g.schools).toEqual(['storm']);
    inner(g).addRelic('frost');
    expect(g.schools).toEqual(['storm', 'frost']);
    inner(g).addRelic('ember');
    expect(g.schools).toEqual(['storm', 'frost']);
  });

  it('close the other three paths once two are taken: offers, gifts and melts skip them', () => {
    const g = arena(['storm', 'frost']);
    for (let f = 2; f <= 80; f++) {
      inner(g).enterFloor(f);
      for (const r of inner(g).makeOffer().relics) {
        const s = SCHOOL_OF[r.id];
        expect(!s || s === 'storm' || s === 'frost').toBe(true);
      }
    }
    expect(inner(g).inPool(RELIC_BY_ID.ember)).toBe(false);
    expect(inner(g).inPool(RELIC_BY_ID.shatter)).toBe(true);
  });

  it('let only your own choices start a path: chests and gifts hand out no-path relics or yours', () => {
    const g = arena(['whetstone']);
    let seed = 1;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 300; k++) {
      const r = inner(g).randomRelic(rng, () => true);
      expect(r && SCHOOL_OF[r.id]).toBeFalsy();
    }
    inner(g).addRelic('fang');
    for (let k = 0; k < 300; k++) {
      const r = inner(g).randomRelic(rng, () => true)!;
      expect(!SCHOOL_OF[r.id] || SCHOOL_OF[r.id] === 'blood').toBe(true);
    }
  });

  it('offer a path\'s deep relic only on that path, from its floor', () => {
    const g = arena(['storm']);
    expect(inner(g).inPool(RELIC_BY_ID.maul)).toBe(false);
    inner(g).enterFloor(CAPSTONE_FLOOR);
    expect(inner(g).inPool(RELIC_BY_ID.maul)).toBe(true);
    expect(inner(g).inPool(RELIC_BY_ID.phoenix)).toBe(false);
  });

  it('a run on paths replays the same', () => {
    const real = new Game('endless', 5, 0, runConfig('endless', 0));
    for (const ch of 'UUUUUUUULLUURRDDW') real.applyInput(ch);
    const again = Game.replay('endless', 5, 0, real.header() + real.log);
    expect(again.player.hp).toBe(real.player.hp);
    expect(again.schools).toEqual(real.schools);
    expect([again.player.x, again.player.y]).toEqual([real.player.x, real.player.y]);
  });
});

describe('the path relics', () => {
  it('Static Coil: lightning hits harder', () => {
    const g = arena(['storm', 'coil']);
    const a = foe(g, 4, 3, 1);
    const b = foe(g, 0, 0, 50);
    g.act(1, 0);
    expect(a.dead).toBe(true);
    expect(b.hp).toBe(50 - (1 + 1 + 1));
  });

  it('Lightning Rod: a foe that hits you is struck', () => {
    const g = arena(['rod']);
    const e = foe(g, 4, 3, 50, 2);
    inner(g).hurtPlayer(2, e);
    expect(e.hp).toBe(47);
  });

  it('Thunder Maul: every 5th attack strikes the target and everything within 2 steps', () => {
    const g = arena(['maul']);
    const t = foe(g, 4, 3, 500);
    const near = foe(g, 5, 5, 500);
    const far = foe(g, 0, 0, 500);
    for (let k = 0; k < 5; k++) g.act(1, 0);
    expect(near.hp).toBe(500 - g.atk);
    expect(far.hp).toBe(500);
  });

  it('Kindling: burning foes take more from your hits', () => {
    const g = arena(['kindling']);
    const e = foe(g, 4, 3);
    e.burn = 3;
    e.burnDmg = 1;
    g.act(1, 0);
    expect(50 - e.hp).toBeGreaterThanOrEqual(g.atk + 2);
  });

  it('Ember Trail: stepping away from a foe sets it alight', () => {
    const g = arena(['trail']);
    const e = foe(g, 4, 3);
    g.act(-1, 0);
    expect(e.burn).toBeGreaterThan(0);
    expect(e.burnDmg).toBe(2);
  });

  it('Phoenix Feather: rise once at half HP with the floor ablaze, back on a boss floor', () => {
    const g = arena(['phoenix']);
    const e = foe(g, 0, 0);
    inner(g).hurtPlayer(500, null);
    expect(g.phase).toBe('play');
    expect(g.player.hp).toBe(30);
    expect(e.burn).toBe(3);
    inner(g).hurtPlayer(500, null);
    expect(g.phase).toBe('dead');
  });

  it("Winter's Breath: a death freezes what stood around it", () => {
    const g = arena(['nova']);
    const a = foe(g, 4, 3, 1);
    const b = foe(g, 5, 3, 50, 3);
    g.act(1, 0);
    expect(a.dead).toBe(true);
    // Frozen through the foes' turn: it never stepped up.
    expect([b.x, b.y]).toEqual([5, 3]);
  });

  it('Stillness Rune: waiting freezes the foes beside you', () => {
    const g = arena(['still']);
    const e = foe(g, 4, 3, 50, 5);
    g.act(0, 0);
    expect(e.frozen).toBeGreaterThan(0);
    expect(g.player.hp).toBe(60);
  });

  it('Heart of Winter: a frozen foe shatters into what is near', () => {
    const g = arena(['winter']);
    const a = foe(g, 4, 3, 1);
    a.maxHp = 30;
    a.frozen = 2;
    const b = foe(g, 5, 4, 50, 3);
    const far = foe(g, 0, 0, 50);
    g.act(1, 0);
    expect(b.hp).toBe(40);
    expect([b.x, b.y]).toEqual([5, 4]);
    expect(far.hp).toBe(50);
  });

  it('Crimson Thirst: hits heal at half health or less', () => {
    const g = arena(['thirst']);
    foe(g, 4, 3);
    g.player.hp = 20;
    g.act(1, 0);
    expect(g.player.hp).toBe(21);
  });

  it('Spite: a blow taken comes back on the next attack', () => {
    const g = arena(['spite']);
    const e = foe(g, 4, 3, 500);
    inner(g).hurtPlayer(10, null);
    expect(g.spiteCharge).toBe(10);
    g.act(1, 0);
    expect(500 - e.hp).toBeGreaterThanOrEqual(g.atk + 10);
    expect(g.spiteCharge).toBe(0);
  });

  it('Crimson Rose: overhealing becomes a shield that takes hits first', () => {
    const g = arena(['rose']);
    inner(g).heal(100);
    expect(g.bloodShield).toBe(15);
    inner(g).hurtPlayer(10, null);
    expect(g.player.hp).toBe(60);
    expect(g.bloodShield).toBe(5);
    inner(g).hurtPlayer(10, null);
    expect(g.player.hp).toBe(55);
  });

  it('Crimson Rose: HP you spend yourself goes past the shield, and is marked as a price', () => {
    const g = arena(['rose', 'sanguine']);
    inner(g).heal(100);
    foe(g, 4, 3, 5000);
    const [hp, shield] = [g.player.hp, g.bloodShield];
    g.events.length = 0;
    g.act(1, 0);
    expect(g.player.hp).toBe(hp - 2);
    expect(g.bloodShield).toBe(shield);
    expect(g.events.find((e) => e.t === 'hurt')).toMatchObject({ amount: 2, src: 'your Sanguine Blade', cost: true });
    g.events.length = 0;
    inner(g).hurtPlayer(shield + 1, null);
    const blow = g.events.find((e) => e.t === 'hurt');
    expect(blow).toMatchObject({ amount: 1 });
    expect(blow).not.toHaveProperty('cost');
  });

  it('Barrow Sigil: every few kills rise for sure, stronger', () => {
    const g = arena(['sigil']);
    inner(g).kills = sigilEvery(1) - 1;
    foe(g, 4, 3, 1);
    g.act(1, 0);
    expect(g.allies.length).toBe(1);
  });

  it('Hex Doll: the first hit hexes, and the hex bites every turn', () => {
    const g = arena(['hex']);
    const e = foe(g, 4, 3, 500);
    g.act(1, 0);
    expect(e.hex).toBe(2);
    const after = e.hp;
    g.act(0, 0);
    expect(e.hp).toBe(after - 2);
  });

  it('Legion Banner: six thralls, twice as strong', () => {
    const g = arena(['banner']);
    expect(g.thrallCap()).toBe(6);
    expect(arena().thrallCap()).toBe(3);
  });
});

describe('older runs', () => {
  it('replay the same with the path code in place', () => {
    const old = new Game('endless', 9, 0, base);
    for (const ch of 'UUUULLRRDDWWUUUU') old.applyInput(ch);
    expect(old.header().startsWith('#29|')).toBe(true);
    const again = Game.replay('endless', 9, 0, old.header() + old.log);
    expect(again.schools).toEqual([]);
    expect(again.player.hp).toBe(old.player.hp);
  });
});

describe('Bone Dice once hits are sure to triple (log version 31)', () => {
  /** A run holding `own` copies of Bone Dice and `granted` more from fused relics. */
  function dice(own: number, granted: number, config: RunConfig): Game {
    const g = new Game('endless', 11, 0, config);
    const raw = g as unknown as { relics: Record<string, number>; boost: Record<string, number> };
    raw.relics.dice = own;
    raw.boost.dice = granted;
    return g;
  }
  const capped: RunConfig = { ...pathed, dicecap: true };

  it('stops turning up at 100% (offers, chests and gifts), and not before', () => {
    expect(inner(dice(3, 3, capped)).inPool(RELIC_BY_ID.dice)).toBe(true); // 90%
    const sure = dice(3, 4, capped); // 105%
    expect(sure.diceSure()).toBe(true);
    expect(inner(sure).inPool(RELIC_BY_ID.dice)).toBe(false);
    let seed = 1;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 300; k++) expect(inner(sure).randomRelic(rng, () => true)?.id).not.toBe('dice');
    for (let f = 2; f <= 60; f++) {
      inner(sure).enterFloor(f);
      expect(inner(sure).makeOffer().relics.some((r) => r.id === 'dice')).toBe(false);
    }
  });

  it('leaves older runs as they were', () => {
    expect(inner(dice(3, 4, pathed)).inPool(RELIC_BY_ID.dice)).toBe(true);
  });

  it('logs as version 31 in Endless now and the Daily from its number, never the Horde', () => {
    const g = new Game('endless', 7, 0, { ...runConfig('endless', 0), drop: undefined });
    expect(g.config.dicecap).toBe(true);
    expect(g.header().startsWith(`#${DICECAP_LOG_VERSION}|`)).toBe(true);
    expect(Game.parseLog(g.header() + 'W', 'endless').config.dicecap).toBe(true);
    expect(Game.parseLog(g.header() + 'W', 'endless').config.paths).toBe(true);
    expect(runConfig('daily', DICECAP_DAILY - 1).dicecap).toBeUndefined();
    expect(runConfig('daily', DICECAP_DAILY).dicecap).toBe(true);
    expect(runConfig('horde', 0).dicecap).toBeUndefined();
  });

  it('a run with it replays the same', () => {
    const real = new Game('endless', 5, 0, runConfig('endless', 0));
    for (const ch of 'UUUUUUUULLUURRDDW') real.applyInput(ch);
    const again = Game.replay('endless', 5, 0, real.header() + real.log);
    expect(again.config.dicecap).toBe(true);
    expect(again.player.hp).toBe(real.player.hp);
    expect([again.player.x, again.player.y]).toEqual([real.player.x, real.player.y]);
  });
});
