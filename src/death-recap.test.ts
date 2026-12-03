import { describe, expect, it } from 'vitest';
import { FallRecord, fellWhy, turnWords } from './death-recap';
import type { DeathInfo, GameEvent } from './game';

const info = (over: Partial<DeathInfo> = {}): DeathInfo => ({
  cause: 'Wraith', kind: 'wraith', hpBefore: 2, maxHp: 8, cleared: false, nearStairs: false, lastFoe: false, telegraphed: false, revivedHere: false, ...over,
});

describe('FallRecord', () => {
  it('keeps the last three turns that touched your health, with health before and after', () => {
    const f = new FallRecord();
    for (let turn = 1; turn <= 5; turn++) {
      f.note(turn, [{ t: 'hurt', amount: 1, src: 'Ghoul', id: 3, before: 9 - turn }], 8 - turn);
    }
    f.note(6, [{ t: 'pattack', dir: { x: 1, y: 0 } }], 3);
    expect(f.turns.map((t) => [t.turn, t.hpStart, t.hpEnd])).toEqual([[3, 6, 5], [4, 5, 4], [5, 4, 3]]);
  });

  it('merges a turn told in two batches, and keeps the true health when a blow overkills', () => {
    const f = new FallRecord();
    f.note(9, [{ t: 'dodge', src: 'Ghoul' }], 2);
    f.note(9, [{ t: 'hurt', amount: 5, src: 'Grave Brute', id: 4, before: 2 }], 0);
    expect(f.turns).toHaveLength(1);
    expect(f.turns[0]).toMatchObject({ hpStart: 2, hpEnd: 0, dodged: 1 });
  });
});

describe('turnWords', () => {
  it('groups a swift foe striking twice and names its trait', () => {
    const f = new FallRecord();
    const evs: GameEvent[] = [
      { t: 'hurt', amount: 2, src: 'Wraith', id: 7, elite: 'swift', before: 4 },
      { t: 'hurt', amount: 2, src: 'Wraith', id: 7, elite: 'swift', before: 2 },
      { t: 'block', src: 'Ghoul' },
    ];
    f.note(30, evs, 0);
    expect(turnWords(f.turns[0])).toBe('Swift Wraith hit you twice (2 + 2) · your shield blocked a blow');
  });

  it('capitalises a cause that starts with an article', () => {
    const f = new FallRecord();
    f.note(2, [{ t: 'hurt', amount: 1, src: 'the spikes', before: 1 }], 0);
    expect(turnWords(f.turns[0])).toBe('The spikes hit you for 1');
  });
});

describe('fellWhy', () => {
  it('explains swift foes, crowds and one-shots', () => {
    const f = new FallRecord();
    f.note(1, [{ t: 'hurt', amount: 1, src: 'Wraith', id: 7, elite: 'swift', before: 1 }], 0);
    expect(fellWhy(f.turns, info({ by: 7 }))).toMatch(/^Swift foes act twice each turn: the Wraith/);

    const g = new FallRecord();
    g.note(1, [{ t: 'hurt', amount: 1, src: 'Ghoul', id: 1, before: 2 }, { t: 'hurt', amount: 1, src: 'Blood Bat', id: 2, before: 1 }], 0);
    expect(fellWhy(g.turns, info({ by: 2 }))).toBe('2 foes struck on the same turn. Ending a turn beside several of them adds up fast.');

    const h = new FallRecord();
    h.note(1, [{ t: 'hurt', amount: 9, src: 'The Bone Warden', id: 5, before: 8 }], 0);
    expect(fellWhy(h.turns, info({ by: 5, hpBefore: 8, maxHp: 8, cause: 'The Bone Warden' }))).toBe('One blow from the Bone Warden was more than your whole health.');
  });

  it('names hazards and aimed shots before anything else', () => {
    expect(fellWhy([], info({ cause: 'an exploding foe', kind: null }))).toMatch(/^Explosive foes burst/);
    expect(fellWhy([], info({ telegraphed: true }))).toMatch(/aimed a turn ahead/);
    expect(fellWhy([], null)).toBeNull();
  });
});
