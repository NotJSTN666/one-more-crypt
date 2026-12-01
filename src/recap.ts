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
  /** Paths beside the page: the vertical cut (phones), and the wide one (computers) when made. */
  video: string;
  poster: string;
  videoWide?: string;
  posterWide?: string;
}

/** The wide cut on a computer-shaped screen, the vertical one on a phone. */
export function recapCut(r: Recap): { src: string; poster: string; wide: boolean } {
  const wide = Boolean(r.videoWide) && window.matchMedia('(min-width: 760px) and (min-aspect-ratio: 4/3)').matches;
  return wide ? { src: r.videoWide!, poster: r.posterWide ?? r.poster, wide } : { src: r.video, poster: r.poster, wide };
}

let latest: Promise<Recap | null> | null = null;

/** The newest recap, fetched once per visit (null when there is none, or offline). */
export function loadRecap(): Promise<Recap | null> {
  // (index.html starts the request before the game loads)
  const early = (window as unknown as { __recap?: Promise<Recap | null> }).__recap;
  latest ??= (early ?? fetch('./recap/latest.json', { cache: 'no-store' }).then((r) => (r.ok ? (r.json() as Promise<Recap>) : null)))
    .then((r) => (r && r.daily && r.video ? r : null))
    .catch(() => null);
  return latest;
}

/** Worth showing on the title: the recap of yesterday's Daily (or the day before, until tonight's is made). */
export function recapFresh(r: Recap | null, today: number): r is Recap {
  return Boolean(r) && r!.daily >= today - 2 && r!.daily < today;
}
