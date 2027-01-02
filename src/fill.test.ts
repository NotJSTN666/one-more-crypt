import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CODEX_ROOM, FILL_LOG_VERSION, Game, fullPool, type RunConfig } from './game';
import { FILL_DAILY, codexRelics, fillLive, runConfig } from './meta';
import { RELICS, SCHOOL_OF, type RelicDef, type RelicId } from './relics';

// The Codex's wider offers and the three relics open with Daily #82's midnight (Jan 3 2027, Central).
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-04T18:00:00Z'));
});
afterAll(() => vi.useRealTimers());

type Foe = { x: number; y: number; hp: number; maxHp: number; dmg: number; frozen: number; charged?: boolean; dead: boolean };
type Inner = {
  addRelic(id: RelicId): void;
  refreshBoost(): void;
  makeEnemy(kind: string, x: number, y: number): Foe;
  makeOffer(): { relics: RelicDef[] };
  hurtPlayer(n: number, src: Foe | null): void;
  walls: boolean[];
  enemies: Foe[];
  warnings: unknown[];
  reaper: unknown;
  potion: unknown;
  feature: unknown;
};
const inner = (g: Game) => g as unknown as Inner;
const before: RunConfig = { hero: 'knight', pool: fullPool(), forge: true, mercy: true, depths: true, boons: true, reaper: true, deep: true, lurk: true, volley: true, fair: true, lean: true, missile: true, linger: true, retune: true, stack: true, late: true, melt: true, grant: true, shroud: true, paths: true, dicecap: true, drop: true, scorch: true };
const filled: RunConfig = { ...before, fill: true };

function arena(relics: RelicId[], config = filled): Game {
  const g = new Game('endless', 11, 0, config);
  const i = inner(g);
  i.walls.fill(false);
  i.enemies.length = 0;
  i.reaper = i.potion = i.feature = null;
  i.warnings.length = 0;
  g.player.x = g.player.y = 3;
  g.player.maxHp = g.player.hp = 60;
  for (const id of relics) i.addRelic(id);
  i.refreshBoost();
  return g;
}
function foe(g: Game, x: number, y: number, hp = 50): Foe {
  const e = inner(g).makeEnemy('ghoul', x, y);
  e.hp = e.maxHp = hp;
  e.frozen = 999;
  return e;
}

describe('the wider Codex and three more path relics (log version 35)', () => {
  it('open at midnight Central as Daily #82 starts, for Endless too, never the Horde', () => {
    vi.setSystemTime(new Date('2027-01-03T05:59:00Z')); // 11:59 pm, Jan 2, Central
    expect(fillLive()).toBe(false);
    expect(runConfig('endless', 0).fill).toBeUndefined();
    expect(codexRelics().some((r) => r.fill)).toBe(false);
    vi.setSystemTime(new Date('2027-01-03T06:00:00Z')); // midnight
    expect(fillLive()).toBe(true);
    expect(runConfig('endless', 0).fill).toBe(true);
    expect(codexRelics().filter((r) => r.fill).map((r) => r.id)).toEqual(['jar', 'stormglass', 'rime']);
    vi.setSystemTime(new Date('2027-01-04T18:00:00Z'));
    expect(runConfig('daily', FILL_DAILY - 1).fill).toBeUndefined();
    expect(runConfig('daily', FILL_DAILY).fill).toBe(true);
    expect(runConfig('horde', 0).fill).toBeUndefined();
    expect(runConfig('story', 0).fill).toBeUndefined();
  });

  it('log as version 35, with the omen after the Heat or its place left empty', () => {
    const plain = new Game('endless', 7, 0, { ...filled, heat: 2, vigor: 3 });
    expect(plain.header()).toMatch(new RegExp(`^#${FILL_LOG_VERSION}\\|knight\\|[a-z,]*\\|3\\|2\\|\\|$`));
    const back = Game.parseLog(`${plain.header()}UDW`, 'endless');
    expect(back.inputs).toBe('UDW');
    expect(back.config).toMatchObject({ fill: true, heat: 2, vigor: 3 });
    expect(back.config.omen).toBeUndefined();
    const daily = new Game('daily', 7, FILL_DAILY, { ...filled, linger: undefined, hunt: true, omen: 'bloodmoon' });
    const again = Game.parseLog(`${daily.header()}W`, 'daily');
    expect(again.config.omen).toBe('bloodmoon');
    expect(again.inputs).toBe('W');
  });

  it('keeps the three out of older runs', () => {
    expect(new Game('endless', 7, 0, before).config.pool.some((id) => ['jar', 'stormglass', 'rime'].includes(id))).toBe(false);
    expect(new Game('endless', 7, 0, filled).config.pool).toEqual(expect.arrayContaining(['jar', 'stormglass', 'rime']));
    expect(Game.parseLog('#34|knight||0|0|bloodmoon|W', 'daily').config.fill).toBeUndefined();
  });

  it('gives every path seven relics or more in the Daily', () => {
    for (const s of ['storm', 'flame', 'frost', 'blood', 'grave']) expect(RELICS.filter((r) => SCHOOL_OF[r.id] === s && !r.endless).length, s).toBeGreaterThanOrEqual(7);
  });

  it("the Codex shows your paths' commons, and the rest only once few are left", () => {
    const g = arena(['heretic', 'storm', 'frost']);
    g.schools = ['storm', 'frost'];
    const seen = (n: number) => {
      const ids = new Set<RelicId>();
      for (let f = 1; f <= n; f++) {
        g.floor = f % 20 + 1;
        (g as unknown as { seed: number }).seed = f;
        for (const r of inner(g).makeOffer().relics) ids.add(r.id);
      }
      return ids;
    };
    const wide = seen(300);
    for (const id of ['coil', 'jar', 'nova', 'rime'] as RelicId[]) expect(wide.has(id), id).toBe(true);
    expect(wide.has('whetstone')).toBe(false);
    // Nearly everything it would show is used up: the other commons come back.
    g.config.pool = ['storm', 'frost', 'shatter', 'whetstone', 'heart', 'lantern'];
    expect(g.config.pool.length).toBeLessThan(CODEX_ROOM);
    expect(seen(60).has('whetstone')).toBe(true);
  });

  it('Leyden Jar: steps store charges up to a limit, and the next attack lets them out', () => {
    const g = arena(['jar']);
    const e = foe(g, 3, 1);
    for (const d of [1, -1, 1, -1]) g.act(d, 0);
    expect(g.jarCharge).toBe(3);
    g.act(0, -1); // a step to (3, 2), beside the foe: still full
    g.act(0, -1);
    expect(g.jarCharge).toBe(0);
    expect(e.hp).toBe(50 - g.atk - 3);
  });

  it('Leyden Jar: when the blow fells its target, the lightning finds another foe', () => {
    const g = arena(['jar']);
    g.jarCharge = 3;
    foe(g, 3, 2, 1);
    const other = foe(g, 0, 0);
    g.act(0, -1);
    expect(other.hp).toBe(47);
    g.jarCharge = 2;
    other.dead = true;
    inner(g).enemies.length = 0;
    expect(g.jarCharge).toBe(2); // nothing to strike: kept
  });

  it('Stormglass: lightning charges a foe, and the next hit on it deals half your attack more', () => {
    const g = arena(['stormglass', 'whetstone', 'whetstone', 'whetstone', 'jar']);
    const e = foe(g, 3, 2, 100);
    g.jarCharge = 1;
    g.act(0, -1);
    expect(e.charged).toBe(true);
    const hp = e.hp;
    g.act(0, -1);
    expect(hp - e.hp).toBe(g.atk + Math.ceil(g.atk / 2));
    expect(e.charged).toBe(false);
  });

  it('Rime Cloak: a foe that lands a hit on you freezes', () => {
    const g = arena(['rime', 'rime']);
    const e = foe(g, 3, 2);
    e.frozen = 0;
    inner(g).hurtPlayer(1, e);
    expect(e.frozen).toBe(2);
  });

  it('replays to the same run', () => {
    const g = new Game('endless', 4321, 0, { ...filled, pool: fullPool().filter((id) => !['echo', 'necro', 'caltrops', 'key', 'mask', 'tome', 'wisp', 'doom', 'heretic', 'moon'].includes(id)) });
    let s = 99;
    const roll = (n: number) => (s = (s * 1103515245 + 12345) % 2147483648) % n;
    for (let i = 0; i < 1500 && g.phase !== 'dead'; i++) {
      g.applyInput(g.phase === 'choose' ? String(roll(3)) : g.phase === 'event' ? 'x' : 'UDLRW'[roll(5)]);
    }
    const again = Game.replay('endless', 4321, 0, g.header() + g.log);
    expect([again.floor, again.kills, again.turns, again.player.hp, again.jarCharge]).toEqual([g.floor, g.kills, g.turns, g.player.hp, g.jarCharge]);
  });
});

it('every new line is translated in every language', async () => {
  const { STRINGS } = await import('./i18n-strings');
  const shape = (s: string) => { let n = 0; return s.replace(/\d+/g, () => `{${n++}}`); };
  for (const r of RELICS.filter((d) => d.fill || d.id === 'heretic')) {
    for (const line of [r.name, shape(r.desc(1)), shape(r.desc(2))]) {
      expect(STRINGS[line as keyof typeof STRINGS], line).toBeDefined();
      for (const lang of ['de', 'id', 'it', 'pl', 'tr']) expect(((await import(`./i18n-${lang}.ts`)).default as Record<string, string>)[line], `${lang}: ${line}`).toBeDefined();
    }
  }
});
