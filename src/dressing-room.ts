// The Wardrobe with a mirror: the hero stands before the glass (mirror.ts), six pegs under them
// choose what to change, and everything owned hangs there as small tiles. One tap puts a piece on.
// What's still to earn can be tried on in the mirror too, with how to get it on the card below.

import { auraClass } from './aura';
import { sfx } from './audio';
import { companionPortrait } from './companion-art';
import { COMPANIONS } from './companions';
import { HEROES, HERO_BY_ID, type HeroId } from './content';
import { dailyNumber } from './daily';
import { goodsWeek } from './goods';
import { heroPortrait } from './hero';
import { auraUnlocked, equipOutfit, headUnlocked, heroUnlocked, lookUnlocked, meta, outfitFor, racePrizeOwned, setPet, wearRacePrize } from './meta';
import { Mirror, type Outfit } from './mirror';
import { AURAS, HEADS, HERO_CLOAKS, LOOKS } from './progression';
import { FINISHERS, TRAILS, type RacePrize } from './race-prizes';
import { petName } from './story';
import { esc, on, overlay, screen, showOverlay } from './ui';

type Peg = 'head' | 'look' | 'aura' | 'pet' | 'trail' | 'finisher';

const PEGS: { id: Peg; label: string; icon: string }[] = [
  { id: 'head', label: 'Headwear', icon: '🎩' },
  { id: 'look', label: 'Cloak', icon: '🧥' },
  { id: 'aura', label: 'Aura', icon: '✨' },
  { id: 'pet', label: 'Companion', icon: '🐾' },
  { id: 'trail', label: 'Trail', icon: '👣' },
  { id: 'finisher', label: 'Finisher', icon: '💥' },
];

interface Tile {
  id: string;
  name: string;
  /** What it is, or how it was (or can be) earned. */
  words: string;
  has: boolean;
  /** One hero's own. */
  own?: boolean;
  art: string;
}

let mirror: Mirror | null = null;
/** Kept while you dress, and for the next visit. */
let peg: Peg = 'head';
let all = false;

export function showDressingRoom(back: () => void, hero: HeroId = meta.hero, changed?: () => void) {
  const again = screen === 'wardrobe' && !overlay.hidden;
  const owned = HEROES.filter((h) => heroUnlocked(h.id));
  if (!heroUnlocked(hero)) hero = owned[0].id;
  const fit = outfitFor(hero);
  const heroName = HERO_BY_ID[hero].name;
  // (Grave Goods pieces stay out of sight until its first week begins.)
  const begun = goodsWeek(dailyNumber()) !== null;
  const shown = (u: object | undefined) => begun || !(u && 'gift' in u && String(u.gift).startsWith('goods:'));
  const hound = meta.story.done.includes(2);
  const got = (how: string, has: boolean) => (!has ? how : how.startsWith('Sold in the Ossuary') ? 'Bought in the Ossuary.' : `Earned: ${how}`);
  const portrait = (look: string, head: string, cls = '', style = '') => `<img src="${heroPortrait(hero, {}, [], 4, look, head)}" alt="" width="48" height="48" class="${cls}" style="${style}" />`;

  /** The pieces on a peg: taken off first, then what you own, then what's still to earn. */
  const tiles: Record<Peg, () => Tile[]> = {
    head: () => [
      { id: '', name: 'None', words: 'Just the hood.', has: true, art: portrait(fit.look, '') },
      ...[...HEADS.filter((h) => h.hero === hero), ...HEADS.filter((h) => !h.hero && shown(h.unlock))].map((h) => ({ id: h.id, name: h.name, words: got(h.how, headUnlocked(h)), has: headUnlocked(h), own: Boolean(h.hero), art: portrait(fit.look, h.id) })),
    ],
    look: () => [
      { id: '', name: 'Hero colours', words: 'Their own colours.', has: true, art: portrait('', fit.head) },
      ...[...HERO_CLOAKS.filter((c) => c.hero === hero), ...LOOKS.filter((l) => shown(l.unlock))].map((l) => ({ id: l.id, name: l.name, words: got(l.how, lookUnlocked(l)), has: lookUnlocked(l), own: 'hero' in l, art: portrait(l.id, fit.head) })),
    ],
    aura: () => [
      { id: '', name: 'None', words: 'No aura.', has: true, art: portrait(fit.look, fit.head) },
      ...AURAS.map((a) => {
        const has = auraUnlocked(a);
        const glow = auraClass(a.id);
        return { id: a.id, name: a.name, words: got(a.how, has), has, art: portrait(fit.look, fit.head, glow.cls, glow.style) };
      }),
    ],
    pet: () => [
      { id: '', name: 'None', words: 'Go down alone.', has: true, art: '<b class="tile-none">✕</b>' },
      { id: 'hound', name: hound ? petName(meta.story.choices.hound) : 'The Crypt Hound', words: hound ? 'The Crypt Hound. A good dog, all things considered.' : 'Something is howling in the old kennels, in the story.', has: hound, art: `<img src="${companionPortrait('hound')}" alt="" width="42" height="42" />` },
      ...COMPANIONS.map((p) => {
        const has = meta.pets.includes(p.id);
        return { id: p.id, name: p.name, words: has ? p.desc : p.pyre ? 'Feed the Soul Pyre in the Ossuary.' : p.cost ? 'Sold in the Ossuary.' : 'Bring a friend to the crypt.', has, art: `<img src="${companionPortrait(p.id)}" alt="" width="42" height="42" />` };
      }),
    ],
    trail: () => prizes(TRAILS, 'Leave no trace.'),
    finisher: () => prizes(FINISHERS, 'Foes fall the usual way.'),
  };
  const prizes = (list: RacePrize[], none: string): Tile[] => [
    { id: '', name: 'None', words: none, has: true, art: '<b class="tile-none">✕</b>' },
    ...list.map((p) => ({ id: p.id, name: p.name, words: racePrizeOwned(p) ? p.desc : (p.how ?? `Earn ${p.at} Laurels in Crypt Race.`), has: racePrizeOwned(p), art: `<span class="tile-emoji">${p.emoji}</span>` })),
  ];
  const worn: Record<Peg, string> = {
    head: fit.head, look: fit.look, aura: fit.aura ?? '', pet: meta.pet, trail: meta.race.trail, finisher: meta.race.finisher,
  };
  const list = tiles[peg]();
  const mine = list.filter((t) => t.has);
  const rest = list.filter((t) => !t.has);
  const on_ = list.find((t) => t.id === worn[peg]) ?? list[0];

  const tile = (t: Tile) => `<button type="button" class="ward-tile ${t.has ? '' : 'locked'} ${t.id === worn[peg] ? 'worn' : ''}" data-id="${esc(t.id)}" aria-pressed="${t.id === worn[peg]}" aria-label="${esc(t.name)}" title="${esc(t.name)}">${t.art}</button>`;

  showOverlay('wardrobe', `
    <h2>Wardrobe</h2>
    <div class="shop-view"><div class="room-slot"></div></div>
    ${owned.length > 1 ? `<div class="ward-heroes">${owned.map((h) => {
      const o = outfitFor(h.id);
      return `<button class="ward-hero ${h.id === hero ? 'selected' : ''}" data-hero="${h.id}" aria-pressed="${h.id === hero}" title="${esc(h.name)}"><img src="${heroPortrait(h.id, {}, [], 3, o.look, o.head)}" alt="${esc(h.name)}" width="36" height="36" /></button>`;
    }).join('')}</div>` : ''}
    <div class="pegs" role="tablist">${PEGS.map((p) => `<button role="tab" data-peg="${p.id}" aria-selected="${p.id === peg}" class="${worn[p.id] ? 'on' : ''}"><span class="peg-icon">${p.icon}</span><span class="peg-name">${p.label}</span></button>`).join('')}</div>
    <div class="ward-tiles">${mine.map(tile).join('')}</div>
    ${rest.length ? `<button type="button" class="to-earn" id="to-earn" aria-expanded="${all}"><span>Still to earn</span> <b class="no-tr">${rest.length}</b><i aria-hidden="true">▾</i></button>${all ? `<div class="ward-tiles">${rest.map(tile).join('')}</div>` : ''}` : ''}
    <button class="btn primary" id="back">Back</button>
    <div class="shop-tray ward-card" aria-live="polite"></div>`);
  const panel = overlay.querySelector<HTMLElement>('.panel')!;
  panel.classList.add('dressing-room');

  const outfit = (): Outfit => ({
    hero, look: fit.look, head: fit.head, aura: fit.aura ?? '', pet: meta.pet, trail: meta.race.trail, finisher: meta.race.finisher,
    demo: peg === 'trail' || peg === 'finisher' ? peg : undefined,
  });
  if (!mirror || !again) {
    const cloaks = [...HERO_CLOAKS.filter((c) => c.hero === hero), ...LOOKS].filter((l) => lookUnlocked(l)).map((l) => l.cloak);
    const usual = [{ p: '#3b4f7d', P: '#22304f' }, { p: '#7d1f2b', P: '#4e121d' }, { p: '#55693a', P: '#33421f' }, { p: '#c9c3b2', P: '#857d6c' }];
    // (a few from across the rail, so it isn't six shades of the first one)
    const some = cloaks.length > 6 ? Array.from({ length: 6 }, (_, i) => cloaks[Math.floor((i * cloaks.length) / 6)]) : cloaks.length ? cloaks : usual;
    mirror = new Mirror(some);
  }
  mirror.wear(outfit(), false);
  mirror.mount(panel.querySelector('.room-slot'));

  const card = panel.querySelector<HTMLElement>('.ward-card')!;
  const describe = (t: Tile) => {
    card.innerHTML = `<span class="card-art ${t.has ? '' : 'locked'}">${t.art}</span><span class="shop-info"><span class="name">${esc(t.name)}</span>${t.own ? `<span class="own">${esc(heroName)} only</span>` : ''}<span class="desc">${esc(t.words)}</span></span>${t.has ? (t.id && t.id === worn[peg] ? '<span class="owned-tag">Wearing</span>' : '') : '<span class="lock">🔒</span>'}`;
  };
  describe(on_);

  /** Draw the screen again where it was, turning the hero round if they've changed. */
  const redraw = (turn: boolean, as = hero) => {
    const top = overlay.scrollTop;
    showDressingRoom(back, as, changed);
    overlay.scrollTop = top;
    if (turn) mirror?.turn();
  };
  panel.querySelectorAll<HTMLButtonElement>('.ward-tile').forEach((b) =>
    b.addEventListener('click', () => {
      const t = list.find((x) => x.id === b.dataset.id)!;
      if (!t.has) {
        // tried on in the glass only: nothing is equipped
        sfx.step();
        describe(t);
        panel.querySelectorAll('.ward-tile').forEach((x) => x.classList.toggle('held', x === b));
        mirror?.wear({ ...outfit(), [peg]: t.id }, peg === 'head' || peg === 'look' || peg === 'aura');
        return;
      }
      if (peg === 'pet') setPet(t.id);
      else if (peg === 'trail' || peg === 'finisher') wearRacePrize(peg, t.id);
      else {
        equipOutfit(hero, peg, t.id);
        changed?.();
      }
      sfx.relic();
      redraw(peg === 'head' || peg === 'look' || peg === 'aura');
    }),
  );
  panel.querySelectorAll<HTMLButtonElement>('.pegs button').forEach((b) =>
    b.addEventListener('click', () => {
      if (b.dataset.peg === peg) return;
      sfx.step();
      peg = b.dataset.peg as Peg;
      redraw(false);
    }),
  );
  panel.querySelectorAll<HTMLButtonElement>('.ward-hero').forEach((b) =>
    b.addEventListener('click', () => {
      sfx.step();
      redraw(true, b.dataset.hero as HeroId);
    }),
  );
  on('#to-earn', () => {
    all = !all;
    sfx.step();
    redraw(false);
  });
  on('#back', back);
}
