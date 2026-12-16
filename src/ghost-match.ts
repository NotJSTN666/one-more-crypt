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

/** A ghost's quickest and slowest move when it keeps a floor's own time (a floor left idle doesn't freeze it). */
export const MOVE_MS = { min: 180, max: 3000 };

/** A run's floor times, from what the server stores ("12,25,40": seconds of play when floors 2, 3, 4 began). Empty if missing or garbled. */
export function parseSplits(v: unknown): number[] {
  if (typeof v !== 'string' || !/^\d+(,\d+)*$/.test(v)) return [];
  const out = v.split(',').map(Number);
  return out.every((x, i) => i === 0 || x >= out[i - 1]) ? out : [];
}

/**
 * When a ghost plays each move, in ms from the start: each floor's moves spread evenly over the
 * time that floor really took (within `MOVE_MS` a move), floor after floor, so it hurries through
 * easy floors and stops to think where the player did. `starts[f]` is the first move made on floor f + 1, `walked` the moves known,
 * `total` the run's moves, `splits` from `parseSplits`, `seconds` the run's play time. A floor
 * with no times (an older run) goes at the run's even pace, `every`.
 */
export function ghostSchedule(starts: number[], walked: number, total: number, splits: number[], seconds: number, every: number): number[] {
  const at: number[] = [];
  let t = 0;
  for (let f = 0; f < starts.length; f++) {
    const a = starts[f], b = f + 1 < starts.length ? starts[f + 1] : walked;
    if (b <= a) continue;
    const begin = f === 0 ? 0 : splits[f - 1];
    const end = f + 1 < starts.length ? splits[f] : b >= total ? seconds : undefined;
    const timed = begin !== undefined && end !== undefined && end >= begin;
    const per = timed ? Math.max(MOVE_MS.min, Math.min(MOVE_MS.max, ((end - begin) * 1000) / (b - a))) : every;
    for (let k = 1; k <= b - a; k++) at.push(t + k * per);
    t = at[at.length - 1];
  }
  return at;
}

/** How many of its moves a ghost has made `ms` into the race: by its schedule, then at its even pace past the end of it. */
export function movesBy(at: number[], every: number, ms: number, total: number): number {
  let lo = 0, hi = at.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (at[mid] <= ms) lo = mid + 1;
    else hi = mid;
  }
  if (lo === at.length) lo += Math.max(0, Math.floor((ms - (at[lo - 1] ?? 0)) / every));
  return Math.min(total, lo);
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
 * Candidates in the order to try them: those within the band round the target first, then the rest
 * at random. In each group, runs that saved their floor times (`timed`) come before older ones, as
 * they keep the pace the player really had on each floor; within that, closest first, ties shuffled.
 * `rand` is injectable for tests.
 */
export function ghostOrder<T extends { reach: number; timed?: boolean }>(all: T[], target: number, rand: () => number = Math.random): T[] {
  const lo = target * 0.7, hi = target * 1.4;
  const keyed = all.map((g) => ({ g, near: g.reach >= lo && g.reach <= hi, timed: !!g.timed, d: Math.abs(g.reach - target), r: rand() }));
  return keyed
    .sort((a, b) => {
      if (a.near !== b.near) return a.near ? -1 : 1;
      if (a.timed !== b.timed) return a.timed ? -1 : 1;
      return a.near ? a.d - b.d || a.r - b.r : a.r - b.r;
    })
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
