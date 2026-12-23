// The game in other languages. The screens are written in English; as they go up, this swaps
// each piece of text for the chosen language's from the table in i18n-strings.ts, so no screen's
// code has to change. Text drawn on the board's canvas goes through `t()` the same way.
//
// Lookup, for a piece of text: the exact English; then with its numbers stood in for ({0}, {1}:
// "Floor 41" finds "Floor {0}"); then without a leading icon or symbol ("📳 Screen shake"); then
// each part of a "·" list on its own. Anything not in the table stays in English.
//
// Spanish, Portuguese and French share one table (i18n-strings.ts); the languages after them each
// have a file of their own (i18n-de.ts and so on). Either is fetched only by players who chose it,
// and the page waits for it before showing, so nothing flashes up in English first.
import { NAMES } from './i18n-names';

export type Lang = 'en' | 'es' | 'pt' | 'fr' | 'de' | 'it' | 'pl' | 'tr' | 'id';

/** The languages on offer, each named in itself. */
export const LANGS: { id: Lang; name: string; flag: string }[] = [
  { id: 'en', name: 'English', flag: '🇬🇧' },
  { id: 'es', name: 'Español', flag: '🇪🇸' },
  { id: 'pt', name: 'Português', flag: '🇧🇷' },
  { id: 'fr', name: 'Français', flag: '🇫🇷' },
  { id: 'de', name: 'Deutsch', flag: '🇩🇪' },
  { id: 'it', name: 'Italiano', flag: '🇮🇹' },
  { id: 'pl', name: 'Polski', flag: '🇵🇱' },
  { id: 'tr', name: 'Türkçe', flag: '🇹🇷' },
  { id: 'id', name: 'Bahasa Indonesia', flag: '🇮🇩' },
];

const KEY = 'omc:lang';
type Table = Record<string, string>;
/** One language's words out of the table Spanish, Portuguese and French share. */
const column = (i: 0 | 1 | 2) => () => import('./i18n-strings').then((m) => ({ default: Object.fromEntries(Object.entries(m.STRINGS).map(([k, r]) => [k, r[i]])) }));
const FILES: Partial<Record<Lang, () => Promise<{ default: Table }>>> = {
  es: column(0),
  pt: column(1),
  fr: column(2),
  de: () => import('./i18n-de'),
  it: () => import('./i18n-it'),
  pl: () => import('./i18n-pl'),
  tr: () => import('./i18n-tr'),
  id: () => import('./i18n-id'),
};

/** The language chosen in Settings, or else the browser's own if it's one of ours, or English. */
function detect(): Lang {
  try {
    const kept = localStorage.getItem(KEY);
    if (kept && LANGS.some((l) => l.id === kept)) return kept as Lang;
  } catch {
    // no storage: go by the browser
  }
  for (const tag of navigator.languages ?? [navigator.language]) {
    const two = String(tag || '').slice(0, 2).toLowerCase();
    if (LANGS.some((l) => l.id === two)) return two as Lang;
  }
  return 'en';
}

let current: Lang = detect();
/** English → the chosen language; null in English, and until a language's own file has come. */
let table: Table | null = null;
/** Settles once the chosen language's words are here (straight away in English). */
export const ready: Promise<void> = (() => {
  const file = FILES[current];
  if (!file) return Promise.resolve();
  return file()
    .then((m) => void (table = m.default))
    .catch(() => undefined);
})();

export const lang = (): Lang => current;

/** Change language. The page reloads so every screen comes up in it. */
export function setLang(l: Lang) {
  try {
    localStorage.setItem(KEY, l);
  } catch {
    // this visit only
  }
  if (l === current) return;
  current = l;
  location.reload();
}

const NUM = /\d+(?:[.,]\d{3})*(?:\.\d+)?/g;
const cache = new Map<string, string | null>();
let lower: Map<string, string> | null = null;
const nameRe: (RegExp | null)[] = [null, null, null];
const upper = (s: string) => s.toLocaleUpperCase(current);

/** This English in the chosen language, matching any case when the text is in capitals ("FLOOR 3"). */
function row(key: string, caps: boolean): string | undefined {
  const hit = table![key];
  if (hit || !caps) return hit;
  if (!lower) lower = new Map(Object.entries(table!).map(([k, v]) => [k.toLowerCase(), v]));
  return lower.get(key.toLowerCase());
}

/** The text with its numbers as {0}, {1} and, if `names`, the names it holds as {a}, {b}. */
function template(core: string, caps: boolean, names: 0 | 1 | 2): string | null {
  const nums: string[] = [];
  const found: string[] = [];
  let key = core.replace(NUM, (m) => `{${nums.push(m) - 1}}`);
  if (names) {
    // with names = 2, a "the" in front goes with the name ("The Lich King" has its own row)
    const alt = [...NAMES].sort((a, b) => b.length - a.length).map((n) => n.replace(/[-.]/g, '\\$&')).join('|');
    const re = (nameRe[names] ??= new RegExp(`\\b${names === 2 ? '[Tt]he ' : ''}(?:${alt})\\b`, 'gi'));
    key = key.replace(re, (m) => (caps || NAMES.includes(m.replace(/^the /i, '')) ? `{${String.fromCharCode(97 + found.push(m) - 1)}}` : m));
    if (!found.length) return null;
  } else if (!nums.length) return null;
  const r = row(key, caps);
  if (!r) return null;
  return r
    .replace(/\{(\d)\}/g, (_, k: string) => nums[Number(k)] ?? '')
    .replace(/\{([a-e])\}/g, (_, k: string) => {
      const n = found[k.charCodeAt(0) - 97] ?? '';
      const tr = row(n, caps) ?? row(n.replace(/^the /i, ''), caps) ?? n;
      return caps ? upper(tr) : tr;
    });
}

function look(core: string): string | null {
  if (!table) return null;
  const hit = cache.get(core);
  if (hit !== undefined) return hit;
  const caps = core === core.toUpperCase() && /[A-Z]{2}/.test(core);
  let out: string | null = row(core, caps) ?? null;
  if (out == null) out = template(core, caps, 0) ?? template(core, caps, 2) ?? template(core, caps, 1);
  if (out != null && caps) out = upper(out);
  // a " · " list: each part on its own (before the fallbacks below take the first part's number or icon as a prefix)
  if (out == null && core.includes(' · ')) {
    const parts = core.split(' · ');
    const done = parts.map((p) => look(p.trim()));
    if (done.some((d) => d != null)) out = parts.map((p, i) => done[i] ?? p).join(' · ');
  }
  if (out == null) {
    // an icon, arrow or number in front: translate the words after it
    const m = /^([^A-Za-zÀ-ÿ]+)([A-Za-zÀ-ÿ].*)$/s.exec(core);
    if (m) {
      const rest = look(m[2]);
      if (rest != null) out = m[1] + rest;
    }
  }
  // "New cloak: Bone White": a known label in front (a name counts too: "Shadowstep: Every 3rd step..."),
  // then the rest; whole matches win here, before the fallbacks below can settle for half a line
  const lm = out == null ? /^([^:·]{2,40}?:)\s+(.+)$/s.exec(core) : null;
  const head = lm && (row(lm[1], caps) ?? row(lm[1].slice(0, -1), caps)?.concat(':'));
  const label = lm && head ? [head, lm[2]] : null;
  if (label) {
    const rest = look(label[1]);
    if (rest != null) out = `${label[0]} ${rest}`;
  }
  if (out == null) {
    // a trailing icon or mark
    const m = /^(.*[A-Za-zÀ-ÿ.!?)])(\s*[^A-Za-zÀ-ÿ\s.!?]+)$/s.exec(core);
    if (m) {
      const front = look(m[1]);
      if (front != null) out = front + m[2];
    }
  }
  if (out == null) {
    // a closing ! or . the table's row doesn't have ("INFERNO!", a pitch ended with a full stop)
    const m = /^(.*[A-Za-zÀ-ÿ])([.!]+)$/s.exec(core);
    if (m) {
      const front = look(m[1]);
      if (front != null) out = front.replace(/[.!]+$/, '') + m[2];
    }
  }
  // (a label with untranslated text after it, as a last resort)
  if (out == null && label) out = `${label[0]} ${label[1]}`;
  cache.set(core, out);
  return out;
}

/** This English text in the chosen language (unchanged when there's no translation). */
export function t(s: string): string {
  if (!table || !s) return s;
  const core = s.trim();
  if (!core || !/[A-Za-z]/.test(core)) return s;
  const out = look(core);
  return out == null ? s : s.replace(core, out);
}

// ---------- the page ----------

/** Text that's never translated: what players typed, their names, and anything marked so. */
const SKIP = 'script, style, textarea, input, [contenteditable], [data-pname], .pname, .chat-line, .no-tr';
const ATTRS = ['placeholder', 'title', 'aria-label'];
const setText = new WeakMap<Node, string>();
const setAttr = new WeakMap<Element, Record<string, string>>();

/** The pixel font draws every letter as a capital, but Turkish's ı and i (İ in capitals) aren't
 *  among them: Turkish set in it is written in capitals here, the Turkish way, before it's drawn. */
const inCapsFont = (el: Element) => current === 'tr' && /Silkscreen/i.test(getComputedStyle(el).fontFamily);

function doText(n: Node) {
  const v = n.nodeValue ?? '';
  if (setText.get(n) === v) return;
  const el = n.parentElement;
  if (!el || el.closest(SKIP)) return;
  let out = t(v);
  if (out !== v && inCapsFont(el)) out = upper(out);
  if (out !== v) {
    setText.set(n, out);
    n.nodeValue = out;
  }
}

function doAttr(el: Element, name: string) {
  const v = el.getAttribute(name);
  if (!v) return;
  const mine = setAttr.get(el) ?? {};
  if (mine[name] === v || el.closest(SKIP.replace(', input', ''))) return;
  const out = t(v);
  if (out !== v) {
    mine[name] = out;
    setAttr.set(el, mine);
    el.setAttribute(name, out);
  }
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return doText(root);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const el = root as Element;
  for (const a of ATTRS) if (el.hasAttribute(a)) doAttr(el, a);
  for (const e of el.querySelectorAll('[placeholder], [title], [aria-label]')) for (const a of ATTRS) if (e.hasAttribute(a)) doAttr(e, a);
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) doText(n);
}

/** Start translating the page as it changes. Does nothing in English. */
export function startTranslating() {
  document.documentElement.lang = current;
  if (current === 'en') return;
  if (!table) {
    // a language in a file of its own: keep the page hidden until it's here (or a few seconds pass)
    const root = document.documentElement;
    root.style.visibility = 'hidden';
    const show = () => {
      root.style.visibility = '';
      if (table) startTranslating();
    };
    const late = setTimeout(show, 4000);
    void ready.then(() => {
      clearTimeout(late);
      if (root.style.visibility) show();
      else if (table) startTranslating();
    });
    return;
  }
  walk(document.body);
  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') doText(r.target);
      else if (r.type === 'attributes') doAttr(r.target as Element, r.attributeName!);
      else for (const n of r.addedNodes) walk(n);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
