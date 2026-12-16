import { describe, expect, it } from 'vitest';
import { ghostOrder, ghostPace, raceFloorGuess, raceTarget } from './ghost-match';

const ghosts = (...reach: number[]) => reach.map((r, i) => ({ reach: r, id: i }));

describe('ghost matching', () => {
  it('aims a touch past your best race, or a guess from your deepest floor before your first', () => {
    expect(raceTarget(200, 20)).toBe(23);
    expect(raceTarget(0)).toBe(7);
    expect(raceTarget(8)).toBe(9);
    // A deep player is on about floor 16 to 23 at 5:00, not floor 200.
    expect(raceTarget(200)).toBeGreaterThan(18);
    expect(raceTarget(200)).toBeLessThan(26);
  });
  it('tries the ghosts that get nearest the mark in five minutes first', () => {
    const order = ghostOrder(ghosts(5, 60, 24, 18, 30, 110), 23, () => 0.5).map((g) => g.reach);
    expect(order.slice(0, 3)).toEqual([24, 18, 30]);
    expect(order.slice(3).sort((a, b) => a - b)).toEqual([5, 60, 110]);
  });
  it('a new player meets an early-floor ghost, not a deep one', () => {
    expect(ghostOrder(ghosts(40, 9, 70, 7), raceTarget(0), () => 0.5).at(0)?.reach).toBe(7);
  });
  it('judges a run by where it stands at 5:00, not where it ended', () => {
    // A floor-250 run of 4,000 turns in 40 minutes moves every 560 ms: 535 moves in a race, floor 31 or so.
    expect(Math.round(raceFloorGuess({ floor: 250, turns: 4000, seconds: 2400 }))).toBe(31);
    // A short run that ends inside the five minutes stands where it ended.
    expect(raceFloorGuess({ floor: 9, turns: 150, seconds: 120 })).toBe(9);
  });
  it('keeps a ghost between a statue and a blur', () => {
    expect(ghostPace(10, 1000)).toBe(260);
    expect(ghostPace(5000, 1000)).toBe(1100);
    expect(ghostPace(600, 1000)).toBe(600);
  });
});
