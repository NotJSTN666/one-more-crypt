// Supporters on Ko-fi, as other players see them: a small heart by their name on the leaderboards,
// and a line in their Hall, both pointing the way to the support screen. A player counts as a
// supporter there when they show it: the Patron of the Crypt title or the Patron's Prism aura (only
// supporters have either), or, in their Hall, their own account's patron mark. None of it on a
// game portal, which keeps outside links out of the game.
import { PORTAL } from './portal';
import { pxi } from './pixel-icons';

export const PATRON_TITLE = 'patron:1';
export const PATRON_AURA = 'patronglow';

/** Is this leaderboard row a supporter's? */
export const wearsPatron = (r: { title?: string | null; outfit_aura?: string | null }): boolean =>
  !PORTAL && (r.title === PATRON_TITLE || r.outfit_aura === PATRON_AURA);

/** The heart after a supporter's name on a leaderboard. */
export const patronMarkHtml = (r: { title?: string | null; outfit_aura?: string | null }): string =>
  wearsPatron(r) ? ` <span class="patron-mark" title="Helps keep the crypt open" aria-label="Supporter">${pxi('heart')}</span>` : '';

let support: ((back: () => void) => void) | null = null;

/** How to open the support screen (set up by the game, which owns it). */
export function onShowSupport(fn: (back: () => void) => void) {
  support = fn;
}

export function showSupportScreen(back: () => void) {
  support?.(back);
}
