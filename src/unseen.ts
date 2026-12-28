// Prizes that have been paid but whose reward screen the player hasn't seen yet. A prize is found
// a moment after the title appears, and by then they may already be in a run (or have closed the
// game), so it waits on this device until they've had it in front of them and closed it.
import type { PodiumFinish, WeeklyFinish } from './social';

export type Prize = { kind: 'podium'; won: PodiumFinish[] } | { kind: 'tenth'; won: PodiumFinish[] } | { kind: 'weekly'; won: WeeklyFinish[] } | { kind: 'heat'; won: WeeklyFinish[] };
export type PrizeKind = Prize['kind'];

const KEY = 'omc:prizes';
/** The order they're shown in, when several are waiting. */
const ORDER: PrizeKind[] = ['podium', 'tenth', 'weekly', 'heat'];

interface Waiting {
  /** Whose prizes these are: another account on this device never sees them. */
  who: string;
  prizes: Prize[];
}

let kept: Waiting[] | null = null;

const whole = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v > 0;

/** Drops anything that isn't a finish the reward screens can draw. */
function clean(raw: unknown): Waiting[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((w): w is Waiting => typeof w?.who === 'string' && Array.isArray(w?.prizes))
    .map((w) => ({
      who: w.who,
      prizes: w.prizes
        .filter((p) => ORDER.includes(p?.kind) && Array.isArray(p?.won))
        .map((p) => {
          const daily = p.kind === 'podium' || p.kind === 'tenth';
          const won = (p.won as (PodiumFinish & WeeklyFinish)[]).filter(
            (f) => whole(f?.place) && whole(f?.total) && (p.kind === 'tenth' || f.place <= 3) && (daily ? whole(f.dailyNo) : /^\d{4}-\d\d-\d\d$/.test(String(f?.week))),
          );
          return { kind: p.kind, won } as Prize;
        })
        .filter((p) => p.won.length),
    }))
    .filter((w) => w.prizes.length);
}

function load(): Waiting[] {
  if (!kept) {
    try {
      kept = clean(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
    } catch {
      kept = [];
    }
  }
  return kept;
}

function store(all: Waiting[]) {
  kept = all.filter((w) => w.prizes.length);
  try {
    if (kept.length) localStorage.setItem(KEY, JSON.stringify(kept));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage is blocked: they wait for this visit only.
  }
}

const idOf = (f: PodiumFinish | WeeklyFinish) => ('week' in f ? f.week : f.dailyNo);

/** A prize was just paid: keep it to be shown. Finishes of the same kind share one screen. */
export function notePrize(who: string, prize: Prize) {
  const all = load();
  let mine = all.find((w) => w.who === who);
  if (!mine) all.push((mine = { who, prizes: [] }));
  const same = mine.prizes.find((p) => p.kind === prize.kind);
  if (!same) mine.prizes.push({ kind: prize.kind, won: [...prize.won] } as Prize);
  else for (const f of prize.won) if (!same.won.some((x) => idOf(x) === idOf(f))) (same.won as (typeof f)[]).push(f);
  store(all);
}

/** The next prize this player hasn't seen, or null. A copy, so finishes added meanwhile aren't marked seen with it. */
export function nextPrize(who: string): Prize | null {
  const mine = load().find((w) => w.who === who);
  const p = mine && [...mine.prizes].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))[0];
  return p ? ({ kind: p.kind, won: [...p.won] } as Prize) : null;
}

/** They've seen this one and closed it. */
export function prizeSeen(who: string, prize: Prize) {
  const seen = new Set(prize.won.map(idOf));
  store(
    load().map((w) =>
      w.who !== who ? w : { who, prizes: w.prizes.map((p) => (p.kind !== prize.kind ? p : ({ kind: p.kind, won: (p.won as PodiumFinish[]).filter((f) => !seen.has(idOf(f))) } as Prize))).filter((p) => p.won.length) },
    ),
  );
}
