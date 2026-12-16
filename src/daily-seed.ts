// The Daily's seed. Up to SERVER_SEED_DAILY it came from a formula in the game itself, so anyone
// could work out tomorrow's crypt and practise it before it opened (freakb0b, Dec 15 2026). From
// there the server makes it from a secret and hands it out only once that Daily is open; it's kept
// here once fetched, so a Daily started online can be resumed and replayed offline.
import { hashSeed } from './rng';

export const SERVER_SEED_DAILY = 65;

const KEY = 'omc:daily-seeds';

function read(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown;
    return v && typeof v === 'object' ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/** The seed of Daily `n` if it's known here: worked out for older Dailies (or a build with no server), kept once fetched for newer ones. */
export function knownDailySeed(n: number, online: boolean): number | null {
  // The game was called Cryptfall at launch; the seed keeps that name so every older Daily stays the same crypt.
  if (n < SERVER_SEED_DAILY || !online) return hashSeed('cryptfall-daily', n);
  const s = Number(read()[n]);
  return Number.isInteger(s) && s >= 0 && s <= 0xffffffff ? s : null;
}

/** Keep a seed the server gave (the last week's worth). */
export function rememberDailySeed(n: number, seed: number) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return;
  const all = read();
  all[n] = seed;
  for (const k of Object.keys(all)) if (Number(k) < n - 7) delete all[k];
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Storage blocked: it's fetched again next time.
  }
}
