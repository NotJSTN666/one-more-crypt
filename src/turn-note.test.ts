import { describe, expect, it } from 'vitest';
import type { GameEvent } from './game';
import { isBusy, turnNote } from './turn-note';

const hit = (id: number, kind: string, amount = 3): GameEvent => ({ t: 'hit', id, x: 1, y: 1, amount, kind } as GameEvent);
const kill = (id: number): GameEvent => ({ t: 'kill', id, x: 1, y: 1, kind: 'ghoul' } as GameEvent);

describe('busy turns', () => {
  it('a swing and a kill is not busy, and gets no note', () => {
    const ev = [hit(1, 'melee'), kill(1)];
    expect(isBusy(ev)).toBe(false);
    expect(turnNote(ev)).toBeNull();
  });

  it('a chain reaction is busy and names what went off, counting foes once', () => {
    const ev = [hit(1, 'melee'), hit(1, 'burn'), hit(2, 'burn'), hit(2, 'burn'), hit(3, 'burst'), hit(4, 'spike'), kill(1), kill(2), kill(3)];
    expect(isBusy(ev)).toBe(true);
    expect(turnNote(ev)).toBe('🔥 Fire hit 2 · 💥 Bursting corpses hit 1 · 🪤 Spikes hit 1 · ☠️ 3 slain');
  });

  it('a busy turn of only your own blows needs no note', () => {
    const ev = [1, 2, 3, 4, 5].flatMap((id) => [hit(id, 'melee'), kill(id)]);
    expect(isBusy(ev)).toBe(true);
    expect(turnNote(ev)).toBeNull();
  });

  it("thralls dying don't count as slain", () => {
    const ev: GameEvent[] = [hit(1, 'whirl'), hit(2, 'whirl'), hit(3, 'whirl'), hit(4, 'whirl'), hit(5, 'whirl'), hit(6, 'whirl'), hit(7, 'whirl'),
      { t: 'kill', id: 9, x: 0, y: 0, kind: 'ghoul', ally: true }];
    expect(turnNote(ev)).toBe('🌀 Whirling Blade hit 7');
  });
});
