import { describe, expect, it } from 'vitest';
import { ERAS, eraOf, eraOfLog } from './eras';

describe('eras', () => {
  it('cover every log version once, newest first', () => {
    for (let v = 0; v <= 40; v++) expect(ERAS.filter((e) => v >= e.from && v <= e.to)).toHaveLength(1);
    expect(ERAS.map((e) => e.id)).toEqual([4, 3, 2, 1]);
  });
  it('read a board period and a run log', () => {
    expect(eraOf('era4')?.name).toBe('The late game');
    expect(eraOf('week')).toBeNull();
    expect(eraOf('era9')).toBeNull();
    expect(eraOfLog('#8|knight|...|')?.name).toBe('Before Death');
    expect(eraOfLog('#28|mage||0|0|RRW')?.name).toBe('The late game');
  });
});
