import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { auraUnlocked, lookUnlocked, meta, payLevels, titleUnlocked } from './meta';
import {
  AURA_BY_ID, LEVEL_PIECES, LEVEL_TABLE, LEVEL_MAX, LEVEL_TITLES, LOOK_BY_ID, TITLE_BY_ID,
  levelBadge, levelFor, levelProgress, levelReward, levelSouls, nextLevelPiece,
} from './progression';

describe('player levels', () => {
  it('turns lifetime Souls into a level on the old-school curve, 1 to 99', () => {
    expect(levelFor(0)).toBe(1);
    expect(levelFor(7)).toBe(1);
    expect(levelFor(8)).toBe(2);
    expect(levelFor(115)).toBe(10);
    for (let l = 1; l <= LEVEL_MAX; l++) {
      expect(levelFor(levelSouls(l))).toBe(l);
      if (l > 1) expect(levelFor(levelSouls(l) - 1)).toBe(l - 1);
    }
    expect(levelFor(1e12)).toBe(LEVEL_MAX);
    expect(levelSouls(LEVEL_MAX)).toBe(1_303_443);
    // level 92 is halfway to 99
    expect(levelSouls(92) / levelSouls(99)).toBeCloseTo(0.5, 1);
    // where today's players land: nobody near the top yet
    expect(levelFor(365)).toBe(18);
    expect(levelFor(2338)).toBe(35);
    expect(levelFor(20511)).toBe(57);
    expect(levelFor(97593)).toBe(72);
    expect(levelFor(201140)).toBe(80);
  });

  it('shows the way to the next level', () => {
    const p = levelProgress(levelSouls(10) + (levelSouls(11) - levelSouls(10)) / 2);
    expect(p.level).toBe(10);
    expect(p.fraction).toBeCloseTo(0.5);
    expect(p.needed).toBe((levelSouls(11) - levelSouls(10)) / 2);
  });

  it('changes the badge frame every 20 levels, and at the top', () => {
    expect(levelBadge(1).id).toBe('bone');
    expect(levelBadge(19).id).toBe('bone');
    expect(levelBadge(20).id).toBe('bronze');
    expect(levelBadge(98).id).toBe('crimson');
    expect(levelBadge(99).id).toBe('eternal');
    expect(levelProgress(levelSouls(99)).needed).toBe(0);
  });

  it('pays Souls every level, a piece every 5th, a title every 10th, all real cosmetics', () => {
    for (let l = 2; l <= LEVEL_MAX; l++) {
      const r = levelReward(l);
      expect(r.souls).toBe(Math.max(5, Math.round((levelSouls(l) - levelSouls(l - 1)) / 20)));
      if (l % 5 === 0) expect(Boolean(r.look || r.aura || r.title)).toBe(true);
      if (l % 10 === 0 || l === LEVEL_MAX) expect(r.title).toBe(`level:${l}`);
    }
    for (const [n, piece] of Object.entries(LEVEL_PIECES)) {
      if (piece.look) expect(LOOK_BY_ID[piece.look]?.unlock).toEqual({ level: Number(n) });
      if (piece.aura) expect(AURA_BY_ID[piece.aura]?.unlock).toEqual({ level: Number(n) });
    }
    for (const [n] of LEVEL_TITLES) expect(TITLE_BY_ID[`level:${n}`]).toBeTruthy();
    expect(nextLevelPiece(1)?.level).toBe(5);
    expect(nextLevelPiece(LEVEL_MAX)).toBeNull();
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
    for (let l = 2; l <= 42; l++) want += levelReward(l).souls;
    expect(meta.souls).toBe(want);
    expect(meta.earned).toBe(levelSouls(42));
    expect(notes[0].title).toBe('Level 42!');
    expect(notes.filter((n) => n.icon === '📜').map((n) => n.title)).toEqual(['Lamplighter', 'Tomb-Treader', 'Candle-Burner', 'Deepwalker']);
    expect(payLevels()).toEqual([]);
    meta.earned = levelSouls(43);
    expect(payLevels()[0].detail).toBe(`+${levelReward(43).souls.toLocaleString()} Souls`);
    expect(meta.levelPaid).toBe(43);
  });

  it("matches the server's check (supabase/schema.sql)", () => {
    const schema = readFileSync('supabase/schema.sql', 'utf8');
    expect(schema).toContain(`levels constant numeric[] := array[${LEVEL_TABLE.slice(1).join(', ')}];`);
    expect(schema).toContain("when 'level' then lvl >= r.n");
    expect(schema).toContain("or (t ~ '^level:[0-9]{1,4}$' and substr(t, 7)::int > lvl) then");
  });
});
