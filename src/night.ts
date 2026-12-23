// Which Night Shift you get. The new one (its graveyard, sounds and relics from the crypt) opens
// with the new look, at midnight Central on Saturday, December 26, 2026. Until then it's the old
// one, unchanged. Asked each time you go in, so a page left open changes over too, and a night
// already under way finishes by the rules it began with.
//
// After that day: delete nightshift-old.ts and nightshift-ui-old.ts, and import nightshift-ui directly.

import { newLook } from './new-look';
import * as now from './nightshift-ui';
import * as old from './nightshift-ui-old';

export const showNightShift = (back: () => void) => (newLook() ? now : old).showNightShift(back);

/** The night under way, whichever it is. */
export const nightPresence = () => now.nightPresence() ?? old.nightPresence();

/** Damage numbers: one setting, shared by both. */
export const { dmgNumbers, setDmgNumbers } = now;
