// Which ghost to race: one that gets about as far in a race as the player does, a little further,
// so the race is close. A race lasts five minutes, so what counts is where a ghost stands at 5:00,
// not the floor its whole run ended on (a floor-250 run and a floor-20 one can both be on floor 20
// by then). Runs far from the mark come last, in a random order, as a fallback.

/** How long a race lasts. */
export const RACE_MS = 5 * 60 * 1000;

/** A ghost's pace, ms a move: its run's own average, within reason (nobody wants to race a statue or a blur). */
export const ghostPace = (seconds: number, inputs: number) => Math.max(260, Math.min(1100, (seconds * 1000) / Math.max(1, inputs)));

/** Inputs a run logs per turn taken (about 1.07, measured over 470 runs; a few inputs take no turn). */
const INPUTS_PER_TURN = 1.07;

/**
 * Where a run's ghost stands when a race ends, guessed from its totals alone (no log needed): the
 * share of its moves it gets through in five minutes, times its floor.
 */
export function raceFloorGuess(run: { floor: number; turns: number; seconds: number }): number {
  const inputs = Math.max(1, run.turns * INPUTS_PER_TURN);
  const moves = RACE_MS / ghostPace(run.seconds, inputs);
  return Math.max(1, run.floor * Math.min(1, moves / inputs));
}

/**
 * The floor to aim a ghost at: a touch past the player's best race. With no race yet, a guess
 * from their deepest Endless floor. Deep players don't go deep in five minutes: over 30 days,
 * players whose best was 150 to 278 were on about floor 16 at 5:00 (23 on a good run).
 */
export function raceTarget(bestEndless: number, bestRace = 0): number {
  const b = Math.max(0, bestEndless);
  const usual = bestRace > 0 ? bestRace : b <= 10 ? Math.max(6, b) : 10 + 3 * Math.log(b / 10);
  return Math.round(usual * 1.15);
}

/**
 * Candidates in the order to try them: those within the band round the target first (closest
 * first, ties shuffled), then the rest at random. `rand` is injectable for tests.
 */
export function ghostOrder<T extends { reach: number }>(all: T[], target: number, rand: () => number = Math.random): T[] {
  const lo = target * 0.7, hi = target * 1.4;
  const keyed = all.map((g) => ({ g, near: g.reach >= lo && g.reach <= hi, d: Math.abs(g.reach - target), r: rand() }));
  return keyed
    .sort((a, b) => (a.near === b.near ? (a.near ? a.d - b.d || a.r - b.r : a.r - b.r) : a.near ? -1 : 1))
    .map((k) => k.g);
}

/**
 * A race code: an Endless run's seed in letters and digits (seeds are random per run, so it picks
 * out that one run). Shown after an Endless run; typed in the race menu to race that run's ghost.
 */
export const raceCode = (seed: number) => (seed >>> 0).toString(36).toUpperCase();

/** The seed a typed race code stands for, or null if it can't be one (spaces, dashes and case don't matter). */
export function codeSeed(code: string): number | null {
  const s = code.trim().toLowerCase().replace(/[^0-9a-z]/g, '');
  if (!s || s.length > 7) return null;
  const n = parseInt(s, 36);
  return Number.isFinite(n) && n <= 0xffffffff ? n : null;
}
