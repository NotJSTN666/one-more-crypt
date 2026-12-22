// The on-screen arrows and WAIT, wherever the player put them. Settings and the pause menu open
// a screen (see showPadEditor in main.ts) where both are dragged about over the real board; the
// spots are kept here as shares of the screen, one set for holding the phone upright and one for
// sideways, so they land in the same place on a screen that changes size.

export interface PadSpot { x: number; y: number }
/** Where the middle of each piece sits, as a share of the screen (0 to 1). */
export interface PadSpots { arrows: PadSpot; wait: PadSpot }
export type PadPiece = keyof PadSpots;
export type PadShape = 'tall' | 'wide';
export type SavedPads = Partial<Record<PadShape, PadSpots>>;

export interface Box { left: number; top: number; width: number; height: number }
/** The screen, and the first line below the HUD (its menu button is never covered). */
export interface PadView { width: number; height: number; top: number }

const GAP = 6;
const EDGE = 6;

export const padShape = (width: number, height: number): PadShape => (width > height ? 'wide' : 'tall');

/** One arrow's size, the arrows together, and WAIT, at this Arrow size (k). With the arrows hidden, WAIT is a wide button. */
export function padSizes(k: number, hide: boolean, view: PadView) {
  const cw = Math.min(64 * k, (view.width - 2 * EDGE - 2 * GAP) / 3);
  const ch = Math.min(48 * k, (view.height - view.top - 2 * EDGE - 2 * GAP) / 3);
  const arrows = { width: 3 * cw + 2 * GAP, height: 3 * ch + 2 * GAP };
  return { cw, ch, arrows, wait: hide ? { width: 110, height: 52 } : { width: 46 * k, height: arrows.height } };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(Math.max(lo, hi), v));

/** A piece of this size with its middle at this spot, kept whole on the screen and off the HUD. */
export function padBox(spot: PadSpot, size: { width: number; height: number }, view: PadView): Box {
  return {
    left: clamp(spot.x * view.width - size.width / 2, EDGE, view.width - EDGE - size.width),
    top: clamp(spot.y * view.height - size.height / 2, view.top + EDGE, view.height - EDGE - size.height),
    ...size,
  };
}

export const spotOf = (b: Box, view: PadView): PadSpot => ({ x: (b.left + b.width / 2) / view.width, y: (b.top + b.height / 2) / view.height });

export const boxesMeet = (a: Box, b: Box, gap = 0) =>
  a.left < b.left + b.width + gap && b.left < a.left + a.width + gap && a.top < b.top + b.height + gap && b.top < a.top + a.height + gap;

/** Where `mover` goes to be clear of `still`: where it is, or the nearest side of it with room. Null if there's no room. */
export function stepAside(still: Box, mover: Box, view: PadView): Box | null {
  if (!boxesMeet(still, mover)) return mover;
  const sides = [
    { ...mover, left: still.left - GAP - mover.width },
    { ...mover, left: still.left + still.width + GAP },
    { ...mover, top: still.top - GAP - mover.height },
    { ...mover, top: still.top + still.height + GAP },
  ].filter((b) => b.left >= EDGE && b.left + b.width <= view.width - EDGE && b.top >= view.top + EDGE && b.top + b.height <= view.height - EDGE);
  const far = (b: Box) => Math.abs(b.left - mover.left) + Math.abs(b.top - mover.top);
  return sides.sort((a, b) => far(a) - far(b))[0] ?? null;
}

/** Both pieces on this screen. Where they'd overlap (bigger arrows, a smaller screen), WAIT moves to the nearest free side of the arrows, or the arrows make room for it. */
export function placePad(spots: PadSpots, k: number, hide: boolean, view: PadView): { arrows: Box; wait: Box } {
  const size = padSizes(k, hide, view);
  const arrows = padBox(spots.arrows, size.arrows, view);
  const wait = padBox(spots.wait, size.wait, view);
  if (hide) return { arrows, wait };
  const side = stepAside(arrows, wait, view);
  if (side) return { arrows, wait: side };
  // No side has room: WAIT goes to the edge it's nearer, and the arrows shift over (or up or down) for it.
  if (arrows.width + wait.width + GAP + 2 * EDGE <= view.width) {
    const right = spots.wait.x >= spots.arrows.x;
    return { arrows: { ...arrows, left: right ? view.width - EDGE - wait.width - GAP - arrows.width : EDGE + wait.width + GAP }, wait: { ...wait, left: right ? view.width - EDGE - wait.width : EDGE } };
  }
  const bottom = view.height - EDGE;
  return { arrows: { ...arrows, top: bottom - arrows.height }, wait: { ...wait, top: Math.max(view.top + EDGE, bottom - arrows.height - GAP - wait.height) } };
}

/** Whatever was saved, as far as it can be used. */
export function readPads(raw: unknown): SavedPads {
  const out: SavedPads = {};
  const spot = (s: unknown): s is PadSpot => {
    const p = s as PadSpot | null;
    return Boolean(p) && Number.isFinite(p!.x) && Number.isFinite(p!.y);
  };
  for (const shape of ['tall', 'wide'] as const) {
    const s = (raw as SavedPads | null)?.[shape];
    if (s && spot(s.arrows) && spot(s.wait)) out[shape] = { arrows: s.arrows, wait: s.wait };
  }
  return out;
}
