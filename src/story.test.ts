import { describe, expect, it, vi } from 'vitest';
import { Game, fullPool, type StoryLevel } from './game';
import { RELIC_BY_ID } from './relics';
import { ACT2_OPENS, QUESTS, QUEST_BY_N, conversation, houndStats, npcMarker, storyLevel, storyLevelLive, npcPresent, questStatus, type StoryState } from './story';
import { hashSeed } from './rng';

const dungeon = (n: number, pet = false) => {
  const d = QUEST_BY_N[n].dungeon;
  return new Game('story', 42 + n, 0, {
    hero: 'knight',
    pool: fullPool(),
    forge: true,
    mercy: true,
    story: { start: d.floors[0], end: d.floors[1], gifts: d.gifts, pet: pet ? houndStats(0) : undefined, boss: d.boss, ghost: d.summon ? { name: 'Ally', hero: 'mage', look: '', head: '' } : undefined },
  });
};

const clearFloor = (g: Game) => {
  for (const e of g.enemies) if (!e.ally) e.dead = true;
  g.stairsOpen = true;
  g.player.x = g.stairs.x;
  g.player.y = g.stairs.y + 1;
  (g as unknown as { walls: boolean[] }).walls[g.player.y * 7 + g.player.x] = false;
  for (const a of g.allies) if (a.x === g.player.x && a.y === g.player.y) a.x = (a.x + 3) % 7;
  g.act(0, -1);
};

describe('story dungeons', () => {
  it("start on their first floor with the mentors' gifts", () => {
    for (const q of QUESTS) {
      const g = dungeon(q.n);
      expect(g.floor).toBe(q.dungeon.floors[0]);
      // At least the gifts: a gifted Tome can add one more on its own.
      expect(g.relicLog.length).toBeGreaterThanOrEqual(q.dungeon.gifts);
    }
  });

  it('have no boss floors, except the one a quest names', () => {
    const g = dungeon(1);
    expect([1, 2, 3, 4, 5, 6].some((f) => g.isBossFloor(f))).toBe(false);
    const w = dungeon(4);
    expect(w.isBossFloor(10)).toBe(true);
    expect(w.isBossFloor(5)).toBe(false);
  });

  it('are cleared by taking the stairs on the last floor', () => {
    const g = dungeon(11);
    const [a, b] = QUEST_BY_N[11].dungeon.floors;
    for (let f = a; f <= b; f++) {
      clearFloor(g);
      if (f < b) {
        expect(g.phase).toBe('choose');
        g.choose(-1);
      }
    }
    expect(g.phase).toBe('won');
  });

  it('keep the hound coming back each floor', () => {
    const g = dungeon(3, true);
    g.allies.find((a) => a.kind === 'hound')!.dead = true;
    clearFloor(g);
    g.choose(-1);
    expect(g.allies.some((a) => a.kind === 'hound')).toBe(true);
  });
});

describe('quests', () => {
  const state = (s: Partial<StoryState>): StoryState => ({ done: [], active: [], cleared: [], ...s });

  it('open one after another', () => {
    expect(questStatus(QUEST_BY_N[1], state({}))).toBe('available');
    expect(questStatus(QUEST_BY_N[2], state({}))).toBe('locked');
    expect(questStatus(QUEST_BY_N[11], state({}))).toBe('locked');
    expect(questStatus(QUEST_BY_N[11], state({ done: [1] }))).toBe('available');
  });

  it('are offered, reminded and handed in by their giver', () => {
    expect(conversation('gravedigger', state({})).accept).toBe(1);
    expect(conversation('gravedigger', state({ active: [1] })).accept).toBeUndefined();
    expect(npcMarker('gravedigger', state({ active: [1], cleared: [1] }))).toBe('?');
    expect(conversation('gravedigger', state({ active: [1], cleared: [1] })).turnIn).toBe(1);
    expect(npcMarker('agnes', state({ done: [1] }))).toBe('!');
  });
});

describe('Act II', () => {
  const act2 = (n: number) => {
    const d = QUEST_BY_N[n].dungeon;
    return new Game('story', 7 + n, 0, {
      hero: 'knight',
      pool: fullPool(),
      story: { start: d.floors[0], end: d.floors[1], gifts: 0, look: d.look, mist: d.mist, monks: d.monks, holdout: d.holdout, sleepers: d.sleepers },
    });
  };

  it('fills cloister floors with plague mist that bites every third turn', () => {
    const g = act2(31);
    expect(g.mist.some(Boolean)).toBe(true);
    for (const e of g.enemies) e.dead = true;
    g.mist[g.player.y * 7 + g.player.x] = true;
    const hp = g.player.hp;
    for (let t = 0; t < 3; t++) g.act(0, 0);
    expect(g.player.hp).toBe(hp - 1);
  });

  it('holds the Vespers stairs shut until the last wave falls', () => {
    const g = act2(22);
    const [, end] = QUEST_BY_N[22].dungeon.floors;
    while (g.floor < end) {
      clearFloor(g);
      g.choose(-1);
    }
    expect(g.holdout).toEqual({ wave: 1, of: 4 });
    for (let w = 1; w < 4; w++) {
      for (const e of g.enemies) e.dead = true;
      g.act(0, 0);
      expect(g.holdout!.wave).toBe(w + 1);
      expect(g.stairsOpen).toBe(false);
      expect(g.enemies.some((e) => !e.dead)).toBe(true);
    }
    for (const e of g.enemies) e.dead = true;
    g.act(0, 0);
    expect(g.stairsOpen).toBe(true);
  });

  it('blows the mist away and heals 1 HP each time the Vespers bell brings a new wave', () => {
    const g = act2(22);
    const [, end] = QUEST_BY_N[22].dungeon.floors;
    while (g.floor < end) {
      clearFloor(g);
      g.choose(-1);
    }
    g.mist.fill(true);
    g.player.hp = g.player.maxHp - 2;
    for (const e of g.enemies) e.dead = true;
    g.act(0, 0);
    expect(g.holdout!.wave).toBe(2);
    expect(g.mist.some(Boolean)).toBe(false);
    expect(g.player.hp).toBe(g.player.maxHp - 1);
  });

  it('puts the Dormitory to sleep with the stairs open, and wakes a sleeper you stand beside', () => {
    const g = act2(33);
    expect(g.stairsOpen).toBe(true);
    const foes = g.enemies.filter((e) => !e.ally && !e.dead);
    expect(foes.length).toBeGreaterThan(0);
    expect(foes.every((e) => e.asleep)).toBe(true);
    const e = foes[0];
    for (const o of foes.slice(1)) o.dead = true;
    g.player.x = e.x === 0 ? 1 : e.x - 1;
    g.player.y = e.y;
    (g as unknown as { walls: boolean[] }).walls[g.player.y * 7 + g.player.x] = false;
    g.act(0, 0);
    expect(e.asleep).toBe(false);
  });

  it("keeps the Crypt Hound off sleepers, and lets it bite once they're awake", () => {
    const d = QUEST_BY_N[33].dungeon;
    const g = new Game('story', 40, 0, {
      hero: 'knight',
      pool: fullPool(),
      story: { start: d.floors[0], end: d.floors[1], gifts: 0, look: d.look, sleepers: true, pet: { hp: 4, dmg: 1 } },
    });
    const hound = g.enemies.find((e) => e.ally && e.kind === 'hound')!;
    const foes = g.enemies.filter((e) => !e.ally && !e.dead);
    const e = foes[0];
    for (const o of foes.slice(1)) o.dead = true;
    const walls = (g as unknown as { walls: boolean[] }).walls;
    // the sleeper in the middle, the hound beside it, the player out of reach in a corner
    Object.assign(e, { x: 3, y: 3, hp: 99, maxHp: 99 });
    Object.assign(hound, { x: 2, y: 3 });
    Object.assign(g.player, { x: 6, y: 0 });
    for (const [x, y] of [[3, 3], [2, 3], [6, 0], [5, 0], [6, 1]]) walls[y * 7 + x] = false;
    g.act(0, 0);
    expect(e.asleep).toBe(true);
    expect(e.hp).toBe(99);
    e.asleep = false;
    Object.assign(hound, { x: 2, y: 3 });
    g.act(0, 0);
    expect(e.hp).toBeLessThan(99);
  });

  it('stays shut until Friday', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(ACT2_OPENS - 1);
    expect(questStatus(QUEST_BY_N[21], state({ done: [1, 2, 3, 4] }))).toBe('locked');
    expect(npcMarker('gravedigger', state({ done: [1, 2, 3, 4] }))).toBe('');
    now.mockReturnValue(ACT2_OPENS);
    expect(questStatus(QUEST_BY_N[21], state({ done: [1, 2, 3, 4] }))).toBe('available');
    now.mockRestore();
  });

  it('only counts Act I towards the Bell-Ringer', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(ACT2_OPENS);
    expect(QUESTS.filter((q) => q.act === 2).map((q) => q.n)).toEqual([21, 22, 31, 32, 33, 23, 24, 25, 34]);
    expect(questStatus(QUEST_BY_N[21], state({ done: [1, 2, 3] }))).toBe('locked');
    expect(questStatus(QUEST_BY_N[21], state({ done: [1, 2, 3, 4] }))).toBe('available');
    expect(conversation('ambrose', state({ done: [21] })).accept).toBe(22);
    now.mockRestore();
  });

  it('ends down the Bell Shaft: three quests in a row, and Aldric comes home', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(ACT2_OPENS);
    expect(questStatus(QUEST_BY_N[23], state({ done: [1, 2, 3, 4, 21] }))).toBe('locked');
    expect(conversation('ambrose', state({ done: [21, 22] })).accept).toBe(23);
    expect(conversation('ambrose', state({ done: [21, 22, 23] })).accept).toBe(24);
    expect(conversation('ambrose', state({ done: [21, 22, 23, 24] })).accept).toBe(25);
    expect(QUEST_BY_N[25].dungeon.boss?.kind).toBe('abbot');
    expect(conversation('pip', state({ done: [12, 21, 22, 23, 32] })).accept).toBe(34);
    // gone from his chapel while the bell has him; back at once if freed, else when it's over
    expect(npcPresent('aldric', state({ done: [1, 2, 3, 4, 21, 22, 23] }))).toBe(false);
    expect(npcPresent('aldric', state({ done: [1, 2, 3, 4, 21, 22, 23, 24], choices: { aldric: 'free' } }))).toBe(true);
    expect(npcPresent('aldric', state({ done: [1, 2, 3, 4, 21, 22, 23, 24], choices: { aldric: 'stay' } }))).toBe(false);
    expect(npcPresent('aldric', state({ done: [1, 2, 3, 4, 21, 22, 23, 24, 25], choices: { aldric: 'stay' } }))).toBe(true);
    now.mockRestore();
  });
});

const state = (s: Partial<StoryState>): StoryState => ({ done: [], active: [], cleared: [], ...s });

describe("the mentors' gifts", () => {
  // Each chapter deals the same gifts on every try (the seed is the quest's), as the game sets it up.
  const gifts = (n: number, hero: 'knight' | 'mage' = 'knight') => {
    const d = QUEST_BY_N[n].dungeon;
    const g = new Game('story', hashSeed('story-act1', n), 0, {
      hero, pool: fullPool(), forge: true, mercy: true, volley: true, fair: true, lean: true, missile: true, retune: true,
      story: { start: d.floors[0], end: d.floors[1], gifts: d.gifts, look: d.look, mist: d.mist, monks: d.monks, holdout: d.holdout, sleepers: d.sleepers, boss: d.boss },
    });
    return g.relicLog;
  };

  it('never hands out the Sanguine Blade, which bleeds you every swing (Vespers did, every try)', () => {
    for (const q of QUESTS) {
      if (!q.dungeon?.gifts) continue;
      for (const hero of ['knight', 'mage'] as const) expect(gifts(q.n, hero), `${q.n} ${hero}`).not.toContain('sanguine');
    }
    expect(gifts(22).slice(0, 2)).toEqual(['scale', 'dice']);
  });

  it('leaves every other chapter its gifts', () => {
    expect(gifts(4)).toEqual(['pike', 'flask', 'chalice']);
    expect(gifts(21)).toEqual(['whetstone', 'pike', 'phylactery']);
    expect(gifts(25)).toEqual(['mark', 'caltrops', 'frost', 'mask']);
    expect(gifts(44)).toEqual(['mask', 'flask', 'rosary', 'key']);
  });
});

describe('story strength (BoneCrow420: the story should make you stronger as you go)', () => {
  const mains = (act: number) => QUESTS.filter((q) => !q.side && (q.act ?? 1) === act).map((q) => q.n);
  const all = [...mains(1), ...mains(2), ...mains(3)];

  it('switches on at midnight Central as December 21 2026 starts (Daily #69)', () => {
    expect(storyLevelLive(Date.parse('2026-12-21T05:59:00Z'))).toBe(false);
    expect(storyLevelLive(Date.parse('2026-12-21T06:01:00Z'))).toBe(true);
  });

  it('starts at nothing, and grows with the main quests done', () => {
    expect(storyLevel([], 1)).toEqual({ atk: 0, hp: 0, double: 0 });
    // side quests don't count
    expect(storyLevel(QUESTS.filter((q) => q.side).map((q) => q.n), 1)).toEqual({ atk: 0, hp: 0, double: 0 });
    expect(storyLevel(mains(1), 2)).toEqual({ atk: 1, hp: 2, double: 0.2 });
    expect(storyLevel([...mains(1), ...mains(2)], 3)).toEqual({ atk: 2, hp: 4, double: 0.3 });
    expect(storyLevel(all, 3)).toEqual({ atk: 3, hp: 6, double: 0.3 });
  });

  const game = (level?: StoryLevel, n = 21, seed = hashSeed('story-act1', n)) => {
    const d = QUEST_BY_N[n].dungeon;
    return new Game('story', seed, 0, {
      hero: 'knight', pool: fullPool(), forge: true, mercy: true,
      story: { start: d.floors[0], end: d.floors[1], gifts: d.gifts, boss: d.boss, level },
    });
  };

  it('adds to attack and max HP', () => {
    const a = game(), b = game({ atk: 2, hp: 4, double: 0 });
    expect(b.atk).toBe(a.atk + 2);
    expect(b.player.maxHp).toBe(a.player.maxHp + 4);
    expect(b.player.hp).toBe(a.player.hp + 4);
  });

  const offerAfterFloor = (g: Game) => {
    clearFloor(g);
    return g.phase === 'choose' ? g.offer : null;
  };

  it('can offer a relic as two, without changing which relics are offered', () => {
    let pairs = 0;
    for (let n = 0; n < 30; n++) {
      const plain = game(undefined, 21, hashSeed('pairs', n)), paired = game({ atk: 0, hp: 0, double: 1 }, 21, hashSeed('pairs', n));
      const a = offerAfterFloor(plain), b = offerAfterFloor(paired);
      if (!a || !b) continue;
      expect(b.relics.map((r) => r.id)).toEqual(a.relics.map((r) => r.id));
      expect(a.doubles).toBeUndefined();
      b.relics.forEach((r, i) => {
        if (!b.doubles![i]) return;
        pairs++;
        expect(['common', 'rare']).toContain(r.rarity);
        expect(r.id).not.toBe('sanguine');
      });
      const i = b.doubles!.findIndex(Boolean);
      if (i >= 0) {
        const id = b.relics[i].id, before = paired.own(id);
        paired.choose(i);
        expect(paired.own(id)).toBe(before + 2);
        expect(paired.own(id)).toBeLessThanOrEqual(paired.relicCap(RELIC_BY_ID[id]));
      }
    }
    expect(pairs).toBeGreaterThan(0);
  });
});
