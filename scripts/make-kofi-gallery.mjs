// Renders the Ko-fi gallery into out/kofi/gallery/: twelve 1080x1080 pictures of real play, each with
// a caption. The frames come from a clean showcase take (CLEAN=1 scripts/tiktok/showcase.mjs) and the
// Midwinter screenshots. Needs the dev server on 5199:
//   node scripts/make-kofi-gallery.mjs out/promo/v2/take
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const TAKE = process.argv[2] ?? 'out/promo/v2/take';
const frame = (n) => `/${TAKE}/frames/${String(n).padStart(5, '0')}.jpg`;
// [file name, image, [x, y, size] or [x, y, width, height], kicker, caption with *gold words*]
const CARDS = [
  ['01-daily', frame(33), [420, 0, 1080], 'THE DAILY', 'A new crypt *every day*. The same for everyone. One try.'],
  ['02-combos', frame(171), [420, 0, 1080], 'EVERY STEP COUNTS', 'You move, the monsters move. *Chain kills* for combos.'],
  ['03-relics', frame(229), [440, 60, 1040], 'RELICS', 'Clear a floor, *pick 1 of 3* relics.'],
  ['04-soul-forge', frame(356), [420, 0, 1080], 'SOUL FORGE', 'Fuse two relics into *something stronger*.'],
  ['05-crypt-race', frame(550), [500, 70, 1380, 1000], 'CRYPT RACE', 'Race *other players* through the same crypt, live.'],
  ['06-death', frame(678), [420, 0, 1080], 'ENDLESS', 'Past floor 150, *Death himself* comes for you.'],
  ['07-horde', frame(793), [420, 0, 1080], 'HORDE', 'Hold one crypt against *wave after wave*.'],
  ['08-night-shift', frame(991), [420, 0, 1080], 'THE NIGHT SHIFT', 'Survive till dawn while *your relics* do the fighting.'],
  ['09-story', frame(1101), [420, 0, 1080], 'STORY', 'A story to play through, with *a hound* at your side.'],
  ['10-midwinter', '/out/itch/media-2026-11-28/02-twelve-gifts.png', [0, 280, 1200, 900], 'MIDWINTER', '*Twelve Gifts* to open, until January 6.'],
  ['11-wardrobe', frame(1333), [420, 0, 1080], 'WARDROBE', 'Hundreds of cloaks, hats and auras. *All just for looks.*'],
  ['12-isle', frame(1439), [420, 0, 1080], 'YOUR ISLE', 'Build up *an isle of your own* and show it off.'],
];

const BROWSER = existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {};
mkdirSync('out/kofi/gallery', { recursive: true });
const b = await chromium.launch(BROWSER);
for (const [name, src, crop, kicker, text] of CARDS) {
  const p = await b.newPage({ viewport: { width: 1080, height: 1080 } });
  await p.addInitScript((card) => { window.CARD = card; }, { src, crop, kicker, text });
  await p.goto('http://localhost:5199/scripts/kofi-gallery.html');
  await p.waitForFunction(() => window.cardReady === true);
  await p.locator('#card').screenshot({ path: `out/kofi/gallery/${name}.png` });
  await p.close();
}
await b.close();
console.log(`wrote ${CARDS.length} pictures to out/kofi/gallery/`);
