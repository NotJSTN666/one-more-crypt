// The Grimoire as a book: five ribbons mark its chapters, the relics are grouped by their path,
// what you've yet to find is only a sketch in ink, and the pages turn (tap the corners, or swipe).
// A phone shows a page at a time; a wide screen shows the two that face each other.

import { sfx } from './audio';
import { ACHIEVEMENTS, COMBOS } from './content';
import { lang } from './i18n';
import { codexRelics, meta, pathsLive, relicDiscovered } from './meta';
import { DUNCE_AT, SHAME } from './progression';
import { relicIcon, restOffScreen } from './relic-icons';
import { ASCEND_FLOOR, FUSIONS, RELIC_BY_ID, SCHOOLS, SCHOOL_OF, type RelicDef, type RelicId } from './relics';
import { calmMotion, esc, on, overlay, screen, showOverlay } from './ui';

export type BookTab = 'relics' | 'combos' | 'fusions' | 'achievements' | 'shame';

interface Page {
  title: string;
  icon?: string;
  /** Found and in all, on these pages. */
  count?: [number, number];
  note?: string;
  html: string;
  /** Small pages of icons keep a note at the foot for the one that's tapped. */
  plates?: boolean;
}

const chunk = <T>(list: T[], n: number): T[][] => Array.from({ length: Math.max(1, Math.ceil(list.length / n)) }, (_, i) => list.slice(i * n, i * n + n));

/** One relic on its plate: drawn in full once found, a sketch until then. */
function plate(r: RelicDef): string {
  const seen = relicDiscovered(r.id);
  return `<button type="button" class="plate ${seen ? '' : 'unknown'}" data-relic="${r.id}" aria-pressed="false"><span class="plate-art">${relicIcon(r.id, r.emoji, !seen)}</span><span class="plate-name">${seen ? r.name : '???'}</span></button>`;
}

function relicPages(): Page[] {
  const all = codexRelics();
  const found = (list: RelicDef[]): [number, number] => [list.filter((r) => relicDiscovered(r.id)).length, list.length];
  const groups: { title: string; icon?: string; list: RelicDef[]; note?: string }[] = [];
  if (pathsLive()) {
    for (const s of SCHOOLS) groups.push({ title: `${s.name} path`, icon: s.emoji, note: groups.length ? undefined : 'The first relic you take from a path puts you on it. You can follow two, and the rest close for the run (Daily and Endless).', list: all.filter((r) => SCHOOL_OF[r.id] === s.id) });
    groups.push({ title: 'On no path', list: all.filter((r) => !SCHOOL_OF[r.id]) });
  } else groups.push({ title: 'Relics', list: all });
  return groups
    .filter((g) => g.list.length)
    .flatMap((g) => chunk(g.list, 9).map((list) => ({ title: g.title, icon: g.icon, note: g.note, count: found(g.list), plates: true, html: `<div class="plates">${list.map(plate).join('')}</div>` })));
}

const bits = (ids: RelicId[], all = false) => ids.map((id) => (all || relicDiscovered(id) ? relicIcon(id, RELIC_BY_ID[id].emoji) : '<b class="blank">?</b>')).join('<i class="plus">+</i>');

const entry = (seen: boolean, art: string, name: string, desc: string, extra = '') =>
  `<div class="entry ${seen ? '' : 'unknown'}"><span class="entry-art">${art}</span><span class="entry-info"><span class="name">${name}</span>${extra}<span class="desc">${desc}</span></span></div>`;

export function pagesOf(tab: BookTab): Page[] {
  if (tab === 'relics') return relicPages();
  if (tab === 'combos') {
    const n = COMBOS.filter((c) => meta.combos[c.id]).length;
    return chunk(COMBOS, 5).map((list) => ({
      title: 'Combos',
      count: [n, COMBOS.length],
      note: 'Hold them all in one run to discover a combo.',
      html: list.map((c) => {
        const seen = Boolean(meta.combos[c.id]);
        return entry(seen, seen ? c.emoji : '<b class="blank">?</b>', seen ? c.name : '???', seen ? c.desc : '', `<span class="recipe">${bits(c.relics)}</span>`);
      }).join(''),
    }));
  }
  if (tab === 'fusions') {
    const page = (list: typeof FUSIONS, title: string, note: string) =>
      chunk(list, 5).map((part) => ({
        title,
        count: [list.filter((f) => meta.fusions[f.id]).length, list.length] as [number, number],
        note,
        html: part.map((f) => {
          const seen = Boolean(meta.fusions[f.id]);
          const r = RELIC_BY_ID[f.id];
          return entry(seen, `<span class="plate-art">${relicIcon(f.id, r.emoji, !seen)}</span>`, seen ? r.name : '???', seen ? r.desc(1) : '', `<span class="recipe">${bits(f.from, seen)}</span>`);
        }).join(''),
      }));
    return [
      ...page(FUSIONS.filter((f) => f.tier !== 2), 'Fusions', 'Fuse two relics at the Soul Forge, found on the floor after each boss.'),
      ...page(FUSIONS.filter((f) => f.tier === 2), 'Ascended', `From floor ${ASCEND_FLOOR}, the forge can fuse two fused relics into one.`),
    ];
  }
  if (tab === 'shame') {
    const got = SHAME.filter((d) => meta.shame[d.id]).length;
    return chunk(SHAME, 6).map((list) => ({
      title: 'Deaths of Shame',
      count: [got, SHAME.length],
      note: `Silly ways to fall. Each one pays 25 Souls and a title to wear. Collect ${DUNCE_AT} for the Dunce Cap.`,
      html: list.map((d) => {
        const when = meta.shame[d.id];
        return entry(Boolean(when), when ? d.emoji : '🪦', esc(d.title), esc(d.how), when ? `<time>${new Date(when).toLocaleDateString(lang(), { month: 'short', day: 'numeric' })}</time>` : '');
      }).join(''),
    }));
  }
  const feats = ACHIEVEMENTS.filter((a) => meta.achievements[a.id]).length;
  return chunk(ACHIEVEMENTS, 7).map((list) => ({
    title: 'Achievements',
    count: [feats, ACHIEVEMENTS.length],
    html: list.map((a) => {
      const got = Boolean(meta.achievements[a.id]);
      return entry(got, `<span class="seal ${got ? 'got' : ''}"></span>`, a.name, a.desc, `<span class="worth">💀 ${a.souls}</span>`);
    }).join(''),
  }));
}

const RIBBONS: { id: BookTab; label: string; icon: string; tint: string }[] = [
  { id: 'relics', label: 'Relics', icon: '💍', tint: '#a8323c' },
  { id: 'combos', label: 'Combos', icon: '🔗', tint: '#2f6f8a' },
  { id: 'fusions', label: 'Fusions', icon: '⚒️', tint: '#b0601c' },
  { id: 'achievements', label: 'Achievements', icon: '🏅', tint: '#4f7a3a' },
  { id: 'shame', label: 'Deaths of Shame', icon: '🪦', tint: '#6b4a8a' },
];

/** Where the book was left in each chapter, for as long as the page is open. */
const marks: Partial<Record<BookTab, number>> = {};
const wide = () => window.matchMedia('(min-width: 860px) and (min-height: 560px)').matches;

/** Old paper: a few hundred flecks on a warm sheet, made once. */
let paper = '';
function parchment(): string {
  if (paper) return paper;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e6d3a8';
  ctx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 420; i++) {
    const r = (k: number) => {
      const n = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
      return n - Math.floor(n);
    };
    ctx.fillStyle = r(3) > 0.5 ? `rgba(255,240,205,${0.25 * r(4)})` : `rgba(140,98,52,${0.16 * r(4)})`;
    ctx.fillRect(Math.floor(r(1) * 64), Math.floor(r(2) * 64), 1 + Math.floor(r(5) * 3), 1);
  }
  return (paper = `url(${c.toDataURL()})`);
}

export function showSpellbook(back: () => void, tab: BookTab = 'relics') {
  const opening = screen !== 'grimoire' || overlay.hidden;
  const found: Record<BookTab, string> = {
    relics: `${codexRelics().filter((r) => relicDiscovered(r.id)).length}/${codexRelics().length}`,
    combos: `${COMBOS.filter((c) => meta.combos[c.id]).length}/${COMBOS.length}`,
    fusions: `${FUSIONS.filter((f) => meta.fusions[f.id]).length}/${FUSIONS.length}`,
    achievements: `${ACHIEVEMENTS.filter((a) => meta.achievements[a.id]).length}/${ACHIEVEMENTS.length}`,
    shame: `${SHAME.filter((d) => meta.shame[d.id]).length}/${SHAME.length}`,
  };
  const pages = pagesOf(tab);
  showOverlay('grimoire', `
    <h2>Grimoire</h2>
    <div class="ribbons" role="tablist">${RIBBONS.map((r) => `<button role="tab" data-tab="${r.id}" aria-selected="${r.id === tab}" style="--tint:${r.tint}"><span class="ribbon-icon">${r.icon}</span><span class="ribbon-name">${r.label}</span><small>${found[r.id]}</small></button>`).join('')}</div>
    <div class="book ${opening && !calmMotion() ? 'opening' : ''}" style="--paper:${parchment()}">
      <div class="spread"></div>
      <div class="book-foot">
        <button type="button" class="turn" id="page-back" aria-label="Previous page">‹</button>
        <span class="folio no-tr"></span>
        <button type="button" class="turn" id="page-on" aria-label="Next page">›</button>
      </div>
    </div>
    <button class="btn primary" id="back">Back</button>`);
  const panel = overlay.querySelector<HTMLElement>('.panel')!;
  panel.classList.add('spellbook');
  const spread = panel.querySelector<HTMLElement>('.spread')!;
  if (opening) sfx.page();

  let at = 0;
  let per = 1;
  const draw = (i: number) => {
    const p = pages[i];
    if (!p) return '<section class="page bare"></section>';
    return `<section class="page" data-page="${i}">
      <header>${p.icon ? `<span class="page-icon">${p.icon}</span>` : ''}<h3>${p.title}</h3>${p.count ? `<span class="page-count"><b class="no-tr">${p.count[0]}/${p.count[1]}</b></span>` : ''}</header>
      ${p.note ? `<p class="page-note">${p.note}</p>` : ''}
      <div class="page-body">${p.html}</div>
      ${p.plates ? '<div class="margin-note" aria-live="polite"></div>' : ''}
    </section>`;
  };
  /** Write what's known of a relic in the note at the foot of its page. */
  const read = (page: HTMLElement, id: RelicId | null, loud = false) => {
    const note = page.querySelector<HTMLElement>('.margin-note');
    if (!note) return;
    page.querySelectorAll<HTMLElement>('.plate').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.relic === id)));
    if (loud) sfx.step();
    if (!id) return void (note.innerHTML = '<p class="desc">Tap a relic to read about it.</p>');
    const r = RELIC_BY_ID[id];
    note.innerHTML = relicDiscovered(id)
      ? `<p class="name">${r.name}</p><p class="desc">${r.desc(1)}</p><p class="taken">taken ${meta.codex[id]}×</p>`
      : '<p class="name">???</p><p class="desc">Claim this relic to record it.</p>';
  };
  const settle = () => {
    if ((wide() ? 2 : 1) !== per) spread.style.minHeight = '';
    per = wide() ? 2 : 1;
    panel.classList.toggle('two', per === 2);
    at = Math.min(Math.max(0, at), pages.length - 1);
    at -= at % per;
    marks[tab] = at;
    spread.innerHTML = Array.from({ length: per }, (_, k) => draw(at + k)).join('');
    spread.querySelectorAll<HTMLElement>('.page').forEach((page) => {
      const first = page.querySelector<HTMLElement>('.plate:not(.unknown)')?.dataset.relic as RelicId | undefined;
      read(page, first ?? null);
      page.querySelectorAll<HTMLButtonElement>('.plate').forEach((b) => b.addEventListener('click', () => read(page, b.dataset.relic as RelicId, true)));
    });
    const last = Math.min(pages.length, at + per);
    panel.querySelector('.folio')!.textContent = `${per === 2 && last > at + 1 ? `${at + 1}–${last}` : at + 1} / ${pages.length}`;
    panel.querySelector<HTMLButtonElement>('#page-back')!.disabled = at === 0;
    panel.querySelector<HTMLButtonElement>('#page-on')!.disabled = at + per >= pages.length;
    restOffScreen(spread);
    // (the tallest page so far sets the size, so the corners don't move under your thumb)
    spread.style.minHeight = `${Math.max(parseFloat(spread.style.minHeight) || 0, spread.offsetHeight)}px`;
  };
  const turn = (by: 1 | -1) => {
    const to = at + by * per;
    if (to < 0 || to >= pages.length || spread.querySelector('.leaf')) return;
    sfx.page();
    const held = [...spread.querySelectorAll('.page')];
    // the leaf that lifts: the page being left going on, the one coming back going back
    const leaf = document.createElement('div');
    leaf.className = `leaf ${by > 0 ? 'on' : 'back'}`;
    leaf.setAttribute('aria-hidden', 'true');
    if (by > 0) leaf.append(held[held.length - 1].cloneNode(true));
    at = to;
    settle();
    if (calmMotion()) return;
    if (by < 0) leaf.append(spread.querySelector('.page')!.cloneNode(true));
    leaf.addEventListener('animationend', () => leaf.remove());
    window.setTimeout(() => leaf.remove(), 700);
    spread.append(leaf);
  };
  at = marks[tab] ?? 0;
  settle();

  on('#page-on', () => turn(1));
  on('#page-back', () => turn(-1));
  let from: { x: number; y: number } | null = null;
  spread.addEventListener('pointerdown', (e) => (from = { x: e.clientX, y: e.clientY }));
  spread.addEventListener('pointerup', (e) => {
    if (!from) return;
    const dx = e.clientX - from.x;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(e.clientY - from.y) * 1.6) turn(dx < 0 ? 1 : -1);
    from = null;
  });
  spread.addEventListener('pointercancel', () => (from = null));
  // (a phone turned on its side, or a window pulled wide, changes how many pages show)
  const resized = () => {
    if (!spread.isConnected) return window.removeEventListener('resize', resized);
    if ((wide() ? 2 : 1) !== per) settle();
  };
  window.addEventListener('resize', resized);
  panel.querySelectorAll<HTMLButtonElement>('.ribbons button').forEach((b) =>
    b.addEventListener('click', () => {
      if (b.dataset.tab === tab) return;
      sfx.page();
      showSpellbook(back, b.dataset.tab as BookTab);
    }),
  );
  on('#back', back);
}
