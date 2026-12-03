// Free your first hero: most players finish their first Dailies with enough Souls for a new hero
// and never notice. After a Daily, while they have yet to free anyone and can afford someone, the
// results dim and one hero steps forward: who they are, what they cost, one tap to free them, then
// one tap to take them into Endless. Once a day at most, three times in all, never once they've
// freed a hero.

import { HERO_BY_ID, type HeroId } from './content';

/** Text made safe for HTML. (Kept here rather than taken from ui, which needs a page to load.) */
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const KEY = 'omc:free-hero';
/** Offers in all, before the game stops asking. */
export const FREE_OFFERS = 3;

export interface FreeSeen {
  /** The Daily it was last shown after. */
  day: number;
  /** How many times it has been shown. */
  n: number;
}

function read(): FreeSeen {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<FreeSeen>;
    return { day: Number(o.day) || 0, n: Number(o.n) || 0 };
  } catch {
    // Storage blocked: don't risk asking after every run.
    return { day: 0, n: FREE_OFFERS };
  }
}

function write(s: FreeSeen) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage blocked: nothing to keep.
  }
}

/**
 * The hero to offer after this Daily, or null. `next` is what the Souls can buy next (heroes come
 * before relics), `freed` the bought heroes already owned.
 */
export function freeOffer(next: { kind: string; id: string; ready: boolean } | null, freed: number, seen: FreeSeen, dailyNo: number): HeroId | null {
  if (!next || next.kind !== 'hero' || !next.ready || freed > 0) return null;
  if (seen.n >= FREE_OFFERS || seen.day === dailyNo) return null;
  return next.id as HeroId;
}

export function freeHeroDue(next: { kind: string; id: string; ready: boolean } | null, freed: number, dailyNo: number): HeroId | null {
  return freeOffer(next, freed, read(), dailyNo);
}

export interface FreeHeroOpts {
  hero: HeroId;
  souls: number;
  portrait: string;
  dailyNo: number;
  /** Spend the Souls; false if it didn't go through. */
  buy: () => boolean;
  /** Straight into Endless with them. */
  play: () => void;
  /** After it closes, whether or not they freed the hero. */
  done: (freed: boolean) => void;
  /** Still on the results screen; it closes if not. */
  stillHere: () => boolean;
  sound: () => void;
  /** Calm motion: no sliding or popping. */
  calm: boolean;
}

export function showFreeHero(o: FreeHeroOpts) {
  if (document.getElementById('free-hero')) return;
  const s = read();
  write({ day: o.dailyNo, n: s.n + 1 });
  const h = HERO_BY_ID[o.hero];
  const name = esc(h.name);
  const wrap = document.createElement('div');
  wrap.id = 'free-hero';
  wrap.className = `free-hero${o.calm ? ' still' : ''}`;
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-modal', 'true');
  wrap.setAttribute('aria-labelledby', 'free-hero-title');
  wrap.innerHTML = `
    <div class="free-card">
      <p class="free-eyebrow">💀 Your Souls can free a hero</p>
      <div class="free-portrait"><img src="${o.portrait}" alt="The ${name}" width="96" height="96" /><span class="free-chains" aria-hidden="true"></span></div>
      <h2 id="free-hero-title">The ${name} can be freed</h2>
      <p class="free-pitch">${esc(h.pitch ?? h.perkDesc)}.</p>
      <p class="free-stats">${h.hp} HP · ${esc(h.perk)}</p>
      <div class="free-actions">
        <button type="button" class="btn primary" data-act="free">🔓 Free the ${name}<small>${h.cost} of your ${o.souls.toLocaleString()} Souls</small></button>
        <button type="button" class="tester-link" data-act="later">Not now</button>
      </div>
    </div>`;
  let freed = false;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    window.clearInterval(watch);
    wrap.classList.add('leaving');
    window.setTimeout(() => wrap.remove(), o.calm ? 0 : 220);
    o.done(freed);
  };
  // Keys belong to the card while it's up: the results screen's Enter and R must not start a run under it.
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    } else if (e.key === 'Enter' || e.key === ' ' || e.key === 'r' || e.key === 'R') {
      e.stopPropagation();
      if (e.key === 'r' || e.key === 'R') e.preventDefault();
    }
  };
  wrap.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (e.target === wrap || act === 'later') return close();
    if (act === 'play') {
      close();
      o.play();
    } else if (act === 'free') {
      if (!o.buy()) return close();
      freed = true;
      o.sound();
      wrap.querySelector('.free-portrait')?.classList.add('freed');
      wrap.querySelector('.free-eyebrow')!.textContent = '✨ Freed';
      wrap.querySelector('#free-hero-title')!.textContent = `The ${h.name} is yours`;
      wrap.querySelector('.free-actions')!.innerHTML = `
        <button type="button" class="btn primary" data-act="play">▶ Descend as the ${name}<small>Endless: no daily limit, as deep as you can go</small></button>
        <button type="button" class="tester-link" data-act="later">Later</button>`;
      wrap.querySelector<HTMLButtonElement>('[data-act="play"]')?.focus();
    }
  });
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(wrap);
  wrap.querySelector<HTMLButtonElement>('[data-act="free"]')?.focus();
  const watch = window.setInterval(() => {
    if (!wrap.isConnected) return window.clearInterval(watch);
    if (!o.stillHere()) close();
  }, 400);
}
