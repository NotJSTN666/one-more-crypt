// Practice: today's Daily again, once the try that counts is done. Nothing about it is saved to the
// player's progress or sent anywhere; the only thing kept, on this device, is the day's best floor.

const KEY = 'omc:practice';

/** The day's practice so far: which Daily, how many goes, and the deepest floor. */
export interface PracticeDay { no: number; goes: number; best: number }

export function practiceDay(no: number, raw: string | null): PracticeDay {
  try {
    const d = JSON.parse(raw ?? 'null') as Partial<PracticeDay> | null;
    if (d && d.no === no && Number.isInteger(d.goes) && Number.isInteger(d.best)) return { no, goes: Math.max(0, d.goes!), best: Math.max(0, d.best!) };
  } catch {
    // Not ours, or broken: start the day afresh.
  }
  return { no, goes: 0, best: 0 };
}

/** Practice opens once today's real run is over, and never before. */
export const practiceOpen = (today: number, played: Record<number, unknown>) => Boolean(played[today]);

export function readPractice(no: number): PracticeDay {
  try {
    return practiceDay(no, localStorage.getItem(KEY));
  } catch {
    return practiceDay(no, null);
  }
}

/** Note a finished go. Returns the day with it counted, and whether it beat the best go before it. */
export function notePractice(no: number, floor: number): PracticeDay & { better: boolean } {
  const was = readPractice(no);
  const now = { no, goes: was.goes + 1, best: Math.max(was.best, floor) };
  try {
    localStorage.setItem(KEY, JSON.stringify(now));
  } catch {
    // Storage blocked: the best just isn't kept.
  }
  return { ...now, better: was.goes > 0 && floor > was.best };
}
