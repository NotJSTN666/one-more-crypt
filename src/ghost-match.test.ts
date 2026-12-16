import { describe, expect, it } from 'vitest';
import { ghostOrder, ghostPace, ghostSchedule, movesBy, parseSplits, raceFloorGuess, raceTarget } from './ghost-match';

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
  it('tries a run with floor times before an older one near the mark, but never over the band', () => {
    const pool = [{ reach: 23, timed: false }, { reach: 29, timed: true }, { reach: 18, timed: false }, { reach: 100, timed: true }, { reach: 5, timed: false }];
    const order = ghostOrder(pool, 23, () => 0.5);
    expect(order.map((g) => g.reach)).toEqual([29, 23, 18, 100, 5]);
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

describe('a ghost at its own speed', () => {
  it('reads floor times, and refuses garbled ones', () => {
    expect(parseSplits('12,25,40')).toEqual([12, 25, 40]);
    expect(parseSplits('12,9')).toEqual([]);
    expect(parseSplits('12, 25')).toEqual([]);
    expect(parseSplits(null)).toEqual([]);
  });
  it('spreads each floor over the time it really took', () => {
    // Floor 1: moves 0-9 over 10 s. Floor 2: moves 10-29 over 6 s. Floor 3: 30-39, to the end at 26 s.
    const at = ghostSchedule([0, 10, 30], 40, 40, [10, 16], 26, 650);
    expect(at).toHaveLength(40);
    expect(at[9]).toBe(10_000);
    expect(at[10]).toBe(10_300);
    expect(at[29]).toBe(16_000);
    expect(at[39]).toBe(26_000);
    expect(movesBy(at, 650, 10_000, 40)).toBe(10);
    expect(movesBy(at, 650, 16_000, 40)).toBe(30);
  });
  it('keeps a floor left idle from freezing the ghost', () => {
    // 5 moves over 5 minutes is a minute a move: held to 3 s.
    const at = ghostSchedule([0, 5], 6, 6, [300], 301, 1000);
    expect(at[4]).toBe(15_000);
    // and the next floor follows straight on, not after the five minutes the player sat there
    expect(at[5]).toBe(16_000);
  });
  it('an older run without floor times keeps its even pace', () => {
    const at = ghostSchedule([0, 10, 30], 40, 40, [], 26, 650);
    expect(at[0]).toBe(650);
    expect(at[39]).toBe(26_000);
    expect(movesBy([], 650, 6_500, 40)).toBe(10);
  });
  it('carries on at the even pace past the moves it worked out', () => {
    expect(movesBy([500, 1000], 400, 2_000, 99)).toBe(4);
    expect(movesBy([500, 1000], 400, 2_000, 3)).toBe(3);
  });
});
