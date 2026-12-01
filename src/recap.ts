// Yesterday's Daily as a short film: a button near the top of the title opens the recap video
// (every player walking into the crypt, where each fell, the deepest five, the longest
// streaks). The video is made each night just after midnight Central by scripts/recap and
// published beside the site as recap/latest.json and the video it names.

export interface Recap {
  daily: number;
  /** e.g. "Nov 30 2026" */
  date: string;
  runs: number;
  deepest: { name: string; floor: number };
  streak?: { name: string; days: number };
  /** Paths beside the page. */
  video: string;
  poster: string;
}

let latest: Promise<Recap | null> | null = null;

/** The newest recap, fetched once per visit (null when there is none, or offline). */
export function loadRecap(): Promise<Recap | null> {
  latest ??= fetch('./recap/latest.json', { cache: 'no-store' })
    .then((r) => (r.ok ? (r.json() as Promise<Recap>) : null))
    .then((r) => (r && r.daily && r.video ? r : null))
    .catch(() => null);
  return latest;
}

/** Worth showing on the title: the recap of yesterday's Daily (or the day before, until tonight's is made). */
export function recapFresh(r: Recap | null, today: number): r is Recap {
  return Boolean(r) && r!.daily >= today - 2 && r!.daily < today;
}
