import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { auraUnlocked, lookUnlocked, meta, payLevels, titleUnlocked } from './meta';
import {
  AURA_BY_ID, LEVEL_PIECES, LEVEL_ROAD, LEVEL_SOULS, LEVEL_TITLES, LOOK_BY_ID, TITLE_BY_ID,
  levelBadge, levelFor, levelProgress, levelReward, levelSouls, levelText, nextLevelPiece,
} from './progression';

describe('player levels', () => {
  it('turns lifetime Souls into a level, 12 × (level − 1)² Souls a level', () => {
    expect(levelFor(0)).toBe(1);
    expect(levelFor(11)).toBe(1);
    expect(levelFor(12)).toBe(2);
    expect(levelFor(47)).toBe(2);
    expect(levelFor(48)).toBe(3);
    for (let l = 1; l <= 150; l++) {
      expect(levelFor(levelSouls(l))).toBe(l);
      if (l > 1) expect(levelFor(levelSouls(l) - 1)).toBe(l - 1);
    }
    // where today's players land: the middle player about 14, the top 1% about 91
    expect(levelFor(2338)).toBe(14);
    expect(levelFor(97593)).toBe(91);
    expect(levelSouls(LEVEL_ROAD)).toBe(LEVEL_SOULS * 99 * 99);
  });

  it('shows the way to the next level', () => {
    const p = levelProgress(levelSouls(10) + (levelSouls(11) - levelSouls(10)) / 2);
    expect(p.level).toBe(10);
    expect(p.fraction).toBeCloseTo(0.5);
    expect(p.needed).toBe((levelSouls(11) - levelSouls(10)) / 2);
  });

  it('changes the badge frame every 20 levels, and stars it past the road', () => {
    expect(levelBadge(1).id).toBe('bone');
    expect(levelBadge(19).id).toBe('bone');
    expect(levelBadge(20).id).toBe('bronze');
    expect(levelBadge(99).id).toBe('crimson');
    expect(levelBadge(140).id).toBe('eternal');
    expect(levelText(100)).toBe('100');
    expect(levelText(101)).toBe('★101');
  });

  it('pays Souls every level, a piece every 5th, a title every 10th, all real cosmetics', () => {
    for (let l = 2; l <= LEVEL_ROAD; l++) {
      const r = levelReward(l);
      expect(r.souls).toBe(10 + 2 * l);
      if (l % 5 === 0) expect(Boolean(r.look || r.aura || r.title)).toBe(true);
      if (l % 10 === 0) expect(r.title).toBe(`level:${l}`);
    }
    for (const [n, piece] of Object.entries(LEVEL_PIECES)) {
      if (piece.look) expect(LOOK_BY_ID[piece.look]?.unlock).toEqual({ level: Number(n) });
      if (piece.aura) expect(AURA_BY_ID[piece.aura]?.unlock).toEqual({ level: Number(n) });
    }
    for (const [n] of LEVEL_TITLES) expect(TITLE_BY_ID[`level:${n}`]).toBeTruthy();
    expect(nextLevelPiece(1)?.level).toBe(5);
    expect(nextLevelPiece(LEVEL_ROAD)).toBeNull();
  });

  it('unlocks the pieces and titles at their levels', () => {
    meta.earned = levelSouls(25);
    expect(lookUnlocked(LOOK_BY_ID.lvlanternwool)).toBe(true);
    expect(lookUnlocked(LOOK_BY_ID.lvdeepdelver)).toBe(false);
    expect(auraUnlocked(AURA_BY_ID.lvtallow)).toBe(true);
    expect(auraUnlocked(AURA_BY_ID.lvgravemist)).toBe(false);
    expect(titleUnlocked('level:20')).toBe(true);
    expect(titleUnlocked('level:30')).toBe(false);
  });

  it('pays every level reached once, the first time all at once, into Souls to spend only', () => {
    meta.levelPaid = 0;
    meta.souls = 0;
    meta.earned = levelSouls(42);
    const notes = payLevels();
    let want = 0;
    for (let l = 2; l <= 42; l++) want += 10 + 2 * l;
    expect(meta.souls).toBe(want);
    expect(meta.earned).toBe(levelSouls(42));
    expect(notes[0].title).toBe('Level 42!');
    expect(notes.filter((n) => n.icon === '📜').map((n) => n.title)).toEqual(['Lamplighter', 'Tomb-Treader', 'Candle-Burner', 'Deepwalker']);
    expect(payLevels()).toEqual([]);
    meta.earned = levelSouls(43);
    expect(payLevels()[0].detail).toBe('+96 Souls');
    expect(meta.levelPaid).toBe(43);
  });

  it("matches the server's check (supabase/schema.sql)", () => {
    const schema = readFileSync('supabase/schema.sql', 'utf8');
    expect(schema).toContain(`lvl := 1 + floor(sqrt(earned / ${LEVEL_SOULS}) + 0.000001)::int;`);
    expect(schema).toContain("when 'level' then lvl >= r.n");
    expect(schema).toContain("or (t ~ '^level:[0-9]{1,4}$' and substr(t, 7)::int > lvl) then");
  });
});
