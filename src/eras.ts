// Eras of the Endless crypt: stretches of run-log versions under the same big rules, so a
// leaderboard can compare like with like (freakb0b's idea, Dec 15 2026). The version is read from
// each run's log header on the server (`endless_era`), so a new era needs no new SQL: add it here,
// newest first, and close the one before it.

export interface Era {
  id: number;
  name: string;
  when: string;
  /** What changed when it began, for the line under the board. */
  about: string;
  /** Log versions, inclusive. */
  from: number;
  to: number;
}

export const ERAS: Era[] = [
  { id: 4, name: 'The late game', when: 'since Dec 12', about: 'Past floor 60, foes grow every floor and some elites walk through walls, and the Soul Forge melts relics.', from: 26, to: 9999 },
  { id: 3, name: 'The retune', when: 'Dec 8 to 12', about: 'Max HP went up to 299 and relics that grow with each copy stopped having a limit.', from: 24, to: 25 },
  { id: 2, name: 'Death rises', when: 'Oct 26 to Dec 8', about: 'Death rose on the deep floors and hunted you through the walls.', from: 9, to: 23 },
  { id: 1, name: 'Before Death', when: 'Oct 14 to 29', about: 'No Death at all: a run went on for as long as you lasted.', from: 0, to: 8 },
];

/** The era a board period stands for ('era4' is The late game), or null if it isn't one. */
export function eraOf(period: string): Era | null {
  const m = /^era(\d+)$/.exec(period);
  return m ? ERAS.find((e) => e.id === Number(m[1])) ?? null : null;
}

/** The era a run's log belongs to, by the version at the start of its header. */
export function eraOfLog(log: string): Era | null {
  const v = Number(/^#(\d+)\|/.exec(log)?.[1] ?? 0);
  return ERAS.find((e) => v >= e.from && v <= e.to) ?? null;
}
