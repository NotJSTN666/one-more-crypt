// Busy turns: when a chain reaction fills the board (fire leaping between corpses, spikes, a sweep of
// blades), the renderer thins its effects and a one-line note under the board says what went off.
import type { GameEvent, HitKind } from './game';

/** How crowded a turn is: hits, kills and bursting corpses, each adding its own numbers and sparks. */
export function busyScore(events: GameEvent[]): number {
  let n = 0;
  for (const e of events) {
    if (e.t === 'hit') n += 1;
    else if (e.t === 'kill' && !e.ally) n += 1.5;
    else if (e.t === 'burst') n += 1;
  }
  return n;
}

/** From this score on, a turn counts as busy. A swing and a kill or two stays well under it. */
export const BUSY = 7;

export function isBusy(events: GameEvent[]): boolean {
  return busyScore(events) >= BUSY;
}

/** Hits that come from relics and other effects rather than your own blow, in the order they are listed. */
const NOTE_KINDS: [HitKind, string][] = [
  ['burn', '🔥 Fire'],
  ['burst', '💥 Bursting corpses'],
  ['bolt', '⚡ Lightning'],
  ['whirl', '🌀 Whirling Blade'],
  ['orbit', '💀 Whirling Skulls'],
  ['hellfire', '☄️ Hellfire'],
  ['spike', '🪤 Spikes'],
  ['mask', '😷 Plague Mask'],
  ['thorns', '🌹 Thorns'],
  ['ally', '🦴 Thralls'],
];

/**
 * The note for a busy turn, e.g. "🔥 Fire hit 4 · 🪤 Spikes hit 2 · ☠️ 5 slain", or null for a turn
 * that doesn't need one. Counts foes, not hits, so a foe burned twice counts once.
 */
export function turnNote(events: GameEvent[]): string | null {
  if (!isBusy(events)) return null;
  const foes = new Map<HitKind, Set<number>>();
  for (const e of events) {
    if (e.t !== 'hit') continue;
    let s = foes.get(e.kind);
    if (!s) foes.set(e.kind, (s = new Set()));
    s.add(e.id);
  }
  const parts = NOTE_KINDS.filter(([k]) => foes.has(k)).map(([k, label]) => `${label} hit ${foes.get(k)!.size}`);
  // Only worth saying when something besides your own swing went off.
  if (!parts.length) return null;
  const slain = events.filter((e) => e.t === 'kill' && !e.ally).length;
  if (slain) parts.push(`☠️ ${slain} slain`);
  return parts.join(' · ');
}
