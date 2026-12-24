// The Crypt Hall's screen: the hall to walk along (great-hall.ts), a card about whatever was tapped
// under it, and the tabs. Used for your own Hall and for anyone else's you visit.

import { ACHIEVEMENTS, COMBOS, HERO_BY_ID, type HeroId } from './content';
import { dailyNumber } from './daily';
import { ENEMY_INFO, type EnemyKind } from './game';
import { GreatHall, LONG, STOPS, VIEW, greatHallOpen } from './great-hall';
import { titleFill, titleName, type HallData } from './hall';
import { heroPortrait } from './hero';
import { lang, t as tr } from './i18n';
import { meta, outfitFor } from './meta';
import { DECOR_BY_ID, FEAT_DECOR_BY_ID, RAID_DECOR_BY_ID, TITLE_FX, rankFor } from './progression';
import { RELICS, type RelicId } from './relics';
import { relicIcon } from './relic-icons';
import { sprites } from './sprites';
import { calmMotion, esc, overlay } from './ui';

export { greatHallOpen };

let hall: GreatHall | null = null;
let whose = '';
/** Set by the Decorate tab: walk to this piece once the screen is drawn. */
let bound = '';

/** The hall, the arrows under it and the card. `mountHall` brings it to life. */
export const hallStageHtml = (name: string, mine: boolean) => `<div class="hall-view">
    <div id="hall-stage"></div>
    <div id="hall-walk" tabindex="0" role="group" aria-label="${mine ? 'Your Crypt Hall' : 'Crypt Hall'}"><i></i></div>
  </div>
  <div class="hall-nav">
    <button id="hall-left" aria-label="Walk left">◀</button>
    <span id="hall-place"></span>
    <button id="hall-right" aria-label="Walk right">▶</button>
  </div>
  <div id="hall-card" class="hall-card" aria-live="polite" data-name="${esc(name)}"></div>`;

/** Walk to a decoration that's about to go up. */
export const walkTo = (id: string) => (bound = id);

export function mountHall(d: HallData, mine: boolean) {
  const again = hall && whose === d.name && Boolean(document.getElementById('hall-stage'));
  if (!again) {
    hall = new GreatHall(mine ? 'Your Crypt Hall' : 'Crypt Hall');
    whose = d.name;
    // Drawn before the fonts were in: carve the words again.
    const h = hall;
    void Promise.all([document.fonts?.load('20px "Pirata One"'), document.fonts?.load('16px Silkscreen')]).then(() => h.paint()).catch(() => undefined);
  }
  const stage = hall!;
  const name = titleName(d.title);
  stage.show(d, { hero: meta.hero, ...outfitFor(meta.hero), aura: outfitFor(meta.hero).aura ?? '', pet: meta.pet ?? '' }, name ? { text: tr(name).toLocaleUpperCase(lang()), fill: (ctx, t) => titleFill(ctx, TITLE_FX[d.title], t, LONG) } : null);
  stage.mount(document.getElementById('hall-stage'));

  const walk = document.getElementById('hall-walk') as HTMLElement;
  const place = document.getElementById('hall-place') as HTMLElement;
  const max = LONG - VIEW;
  const width = () => walk.clientWidth / VIEW;
  const go = (x: number, smooth = true) => walk.scrollTo({ left: Math.max(0, Math.min(max, x - VIEW / 2)) * width(), behavior: smooth && !calmMotion() ? 'smooth' : 'auto' });
  const here = () => stage.cam + VIEW / 2;
  const stop = () => STOPS.reduce((a, s, i) => (Math.abs(s.x + LONG / 2 - here()) < Math.abs(STOPS[a].x + LONG / 2 - here()) ? i : a), 0);
  const [left, right] = [document.getElementById('hall-left'), document.getElementById('hall-right')] as HTMLButtonElement[];
  const sign = () => {
    const i = stop();
    if (place.dataset.at !== String(i)) {
      place.dataset.at = String(i);
      place.innerHTML = `<b>${STOPS[i].name}</b><i>${STOPS.map((_, j) => `<u${j === i ? ' class="on"' : ''}></u>`).join('')}</i>`;
    }
    left.disabled = stage.cam < 4;
    right.disabled = stage.cam > max - 4;
  };
  walk.scrollLeft = stage.cam * width();
  sign();
  walk.addEventListener('scroll', () => {
    if (!walk.clientWidth) return;
    stage.cam = Math.max(0, Math.min(max, walk.scrollLeft / width()));
    sign();
  }, { passive: true });
  const stepTo = (by: number) => {
    // to the next place that way, from wherever a swipe has left them
    const at = here() - LONG / 2;
    const next = by > 0 ? STOPS.find((s) => s.x > at + 12) : [...STOPS].reverse().find((s) => s.x < at - 12);
    go((next?.x ?? (by > 0 ? LONG : -LONG)) + LONG / 2);
  };
  left.addEventListener('click', () => stepTo(-1));
  right.addEventListener('click', () => stepTo(1));
  walk.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();
    stepTo(e.key === 'ArrowLeft' ? -1 : 1);
  });

  // A mouse can drag the hall along, the way a finger does.
  let from: { x: number; at: number; moved: boolean } | null = null;
  walk.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button === 0) from = { x: e.clientX, at: walk.scrollLeft, moved: false };
  });
  walk.addEventListener('pointermove', (e) => {
    if (!from) return;
    if (!from.moved && Math.abs(e.clientX - from.x) < 5) return;
    if (!from.moved) walk.setPointerCapture(e.pointerId);
    from.moved = true;
    walk.scrollLeft = from.at - (e.clientX - from.x);
  });
  const drop = () => window.setTimeout(() => (from = null), 0);
  walk.addEventListener('pointerup', drop);
  walk.addEventListener('pointercancel', drop);

  const card = document.getElementById('hall-card') as HTMLElement;
  const tell = () => (card.innerHTML = cardHtml(d, stage.picked, mine));
  walk.addEventListener('click', (e) => {
    if (from?.moved) return;
    const r = walk.getBoundingClientRect();
    const s = stage.hit((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    stage.picked = s && s.id !== stage.picked ? s.id : '';
    tell();
    if (s && stage.picked) go(s.x);
  });
  if (!again) stage.picked = '';
  tell();
  if (bound) {
    const id = bound;
    bound = '';
    stage.picked = d.decor.includes(id) ? `decor:${id}` : '';
    tell();
    go(GreatHall.whereIs(id));
  }
}

const when = (at: number) => (at > 0 ? new Date(at).toLocaleDateString(lang(), { day: 'numeric', month: 'long', year: 'numeric' }) : '');

function cardHtml(d: HallData, id: string, mine: boolean): string {
  const [kind, what = ''] = id.split(':');
  const card = (art: string, title: string, lines: string[], extra = '') =>
    `<span class="hc-art">${art}</span><div><b>${title}</b>${lines.filter(Boolean).map((l) => `<span>${l}</span>`).join('')}${extra}</div>`;
  const img = (url: string, dark = false) => `<img src="${url}" alt="" width="48" height="48"${dark ? ' class="dark"' : ''} />`;
  if (kind === 'hero') {
    const hero = what as HeroId;
    const run = d.best[hero];
    const name = esc(HERO_BY_ID[hero].name);
    if (!run) return card(img(heroPortrait(hero, {}, [], 4), true), name, ['No run yet. The statue goes up after their first one.']);
    const relics = RELICS.filter((r) => run.relics[r.id]).sort((a, b) => run.relics[b.id] - run.relics[a.id]);
    const more = relics.length - 10;
    return card(
      img(heroPortrait(hero, run.relics, run.log as RelicId[], 4, run.look, run.head ?? '')),
      name,
      [`<em>Floor ${run.floor}</em> · <span>${run.kills.toLocaleString()} foes slain</span> · <span>${run.mode === 'daily' ? 'Daily Descent' : 'Endless Descent'}</span>`, when(run.at) ? `<small class="no-tr">${esc(when(run.at))}</small>` : ''],
      relics.length ? `<span class="hc-relics">${relics.slice(0, 10).map((r) => `<span title="${esc(r.name)}">${relicIcon(r.id, r.emoji, true)}${run.relics[r.id] > 1 ? `<small>${run.relics[r.id]}</small>` : ''}</span>`).join('')}${more > 0 ? `<small>+${more}</small>` : ''}</span>` : '',
    );
  }
  if (kind === 'boss') {
    const k = what as EnemyKind;
    const n = d.bestiary[k] ?? 0;
    const won = n > 0 || Boolean(d.bossFeats[k]);
    return card(img(sprites()[k].normal.toDataURL(), !won), esc(ENEMY_INFO[k].name), [n ? `<em>${n.toLocaleString()} slain</em>` : won ? 'Slain' : 'Not beaten yet. Its lamp is lit when it falls.']);
  }
  if (kind === 'feats') return card('🏅', 'Achievements', [`<em>${d.feats}/${ACHIEVEMENTS.length}</em>`, 'The banner counts every one earned.']);
  if (kind === 'combos') return card('✨', 'Combos', [`<em>${d.combos}/${COMBOS.length}</em>`, 'Relics that do more together. The banner counts every one found.']);
  if (kind === 'podiums') {
    const row = (r: readonly number[], label: string, first: string) => (r.some(Boolean) ? `<span class="hc-cups">${r.map((n, i) => (n ? `<em>${[first, '🥈', '🥉'][i]}×${n}</em>` : '')).join(' ')} <span>${label}</span></span>` : '');
    return card('🏆', 'Top three finishes', [], row(d.podiums, 'Daily podiums', '🥇') + row(d.weekly, 'Weekly Endless', '🥇'));
  }
  if (kind === 'streak') return card('🕯️', 'Streak candles', [`<em>${d.streak.current}</em> <span>day streak</span>${d.streak.best > d.streak.current ? ` · <span>best ${d.streak.best}</span>` : ''}`, 'One is lit for every Daily in a row, up to twelve. From thirty they burn blue.']);
  if (kind === 'rank') {
    const r = rankFor(d.earned);
    return card('👑', `<span style="color:${r.color}">${esc(r.name)}</span>`, [`<em>${d.earned.toLocaleString()} Souls</em>`, 'The window takes the colour of the Soul Rank, and the hall is rebuilt in finer stone as it rises.']);
  }
  if (kind === 'bare') return card('📦', 'Room for more', [mine ? 'Decorations come from the Ossuary, the World Boss and the Night Shift.' : 'Nothing up here yet.']);
  if (kind === 'decor') {
    const def = DECOR_BY_ID[what] ?? RAID_DECOR_BY_ID[what] ?? FEAT_DECOR_BY_ID[what];
    if (what === 'greatbell') return card('🔔', 'The Great Bell', ['Hung for finishing every quest of Act I.']);
    if (what === 'throne' && !d.decor.includes('throne')) return card('🪑', 'A stone seat', [mine && !d.ownedDecor.includes('throne') ? 'It does the job. The Ossuary sells a Bone Throne.' : 'It does the job.']);
    if (def) {
      const raid = RAID_DECOR_BY_ID[what];
      return card(def.emoji, esc(def.name), [esc(def.desc), raid ? `<small>${raid.raid} world bosses felled</small>` : FEAT_DECOR_BY_ID[what] ? '<small>Earned in the Night Shift</small>' : '']);
    }
  }
  return `<div class="hc-hint"><b>${mine ? 'Walk your Hall' : 'Take a look around'}</b><span>Swipe to walk. Tap anything to see how it was won.</span></div>`;
}

/** The whole hall as one picture, with the address under it. */
export function hallPicture(d: HallData): HTMLCanvasElement | null {
  if (!hall || whose !== d.name) return null;
  const c = hall.picture();
  const ctx = c.getContext('2d')!;
  ctx.font = '24px Silkscreen, ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.fillText('ONEMORECRYPT.COM', c.width / 2, c.height - 22);
  ctx.fillStyle = '#9a8fa8';
  ctx.font = '16px Silkscreen, ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`DAILY #${dailyNumber()}`, 20, c.height - 24);
  ctx.textAlign = 'right';
  ctx.fillText(`${d.relics}/${RELICS.length} RELICS`, c.width - 20, c.height - 24);
  return c;
}

/** Keep the hall in sight while its pieces go up and down. */
export const markHall = (tab: string) => overlay.querySelector('.panel')?.classList.add('great-hall', `on-${tab}`);
