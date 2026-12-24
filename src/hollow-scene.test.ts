import { expect, it } from 'vitest';
import { lampSpots } from './hollow-scene';

const MAP = [
  '#############',
  '#....DDD....#',
  '#....DDD....#',
  '<:::::::::::>',
  '#....:......#',
  '#.T..:..W...#',
  '#....:......#',
  '#....:......#',
  '#############',
];
const path = (c: string) => ':<>'.includes(c);

it('lamps stand between a path and the grass, spread out, and always in the same places', () => {
  const spots = lampSpots(MAP, path, 4);
  expect(spots.length).toBeGreaterThan(0);
  expect(spots).toEqual(lampSpots(MAP, path, 4));
  for (const s of spots) {
    expect(path(MAP[s.y][s.x])).not.toBe(path(MAP[s.y][s.x - 1]));
    expect(Math.hypot(s.x - 8, s.y - 5)).toBeGreaterThanOrEqual(3.5);
  }
  for (const a of spots) for (const b of spots) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(5);
});
