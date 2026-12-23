// The relic icons: 24x24 pixel art, all in one small image (built by scripts/icons/build.mjs),
// drawn as an inline element the size of the text around it. Shared text (copied results,
// toasts) keeps the emoji; anything drawn on screen uses these.
import atlas from './assets/relic-icons.png?inline';
import { ICON_COUNT, ICON_INDEX } from './relic-icon-index';
import { RELICS } from './relics';
import { FRAMES, FRAME_MS, framesOf, type Grid } from './icon-motion';

let styled = false;
function ensureStyle() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `.ri{display:inline-block;width:1.2em;height:1.2em;vertical-align:-0.25em;background-image:url(${atlas});background-size:${ICON_COUNT * 100}% 100%;background-repeat:no-repeat;image-rendering:pixelated;flex:none}`;
  document.head.appendChild(s);
}

// ---- icons in motion ----
// A relic's loop (icon-motion.ts) is drawn the first time its icon is shown, a few at a time while
// the page is idle, and until then (and under Calm motion) the still icon stands in.
const strips = new Map<string, HTMLCanvasElement>();
/** All of a relic's frames side by side, 24 pixels each, or null until the icons have loaded. */
export function motionStrip(id: string): HTMLCanvasElement | null {
  const had = strips.get(id);
  if (had) return had;
  const icon = iconCanvas(`m:${id}`);
  if (!icon) return null;
  const px = icon.getContext('2d')!.getImageData(0, 0, 24, 24).data;
  const still: Grid = new Int32Array(576);
  for (let k = 0; k < 576; k++) still[k] = px[k * 4 + 3] > 120 ? (px[k * 4] << 16) | (px[k * 4 + 1] << 8) | px[k * 4 + 2] : -1;
  const c = document.createElement('canvas');
  c.width = 24 * FRAMES;
  c.height = 24;
  const g = c.getContext('2d')!;
  const img = g.createImageData(c.width, 24);
  framesOf(id, still).forEach((frame, i) => {
    for (let k = 0; k < 576; k++) {
      if (frame[k] < 0) continue;
      const o = (Math.floor(k / 24) * c.width + i * 24 + (k % 24)) * 4;
      img.data[o] = frame[k] >> 16;
      img.data[o + 1] = (frame[k] >> 8) & 255;
      img.data[o + 2] = frame[k] & 255;
      img.data[o + 3] = 255;
    }
  });
  g.putImageData(img, 0, 0);
  strips.set(id, c);
  return c;
}

const asked = new Set<string>();
const waiting: string[] = [];
let moving: HTMLStyleElement | null = null;
const idle = (f: () => void) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 600 }) : setTimeout(f, 30));
function nextStrip() {
  const id = waiting.shift();
  if (id === undefined) return;
  const c = motionStrip(id);
  if (!c) {
    // (the icons are still loading)
    waiting.unshift(id);
    window.setTimeout(nextStrip, 200);
    return;
  }
  const url = c.toDataURL();
  const img = new Image();
  img.src = url;
  const add = () => {
    if (!moving) {
      moving = document.createElement('style');
      moving.textContent = `@keyframes ri-move{from{background-position:0 0}to{background-position:${((FRAMES / (FRAMES - 1)) * 100).toFixed(4)}% 0}}
.tag .ri,.desc .ri,.grant-chip .ri,.relic-strip .ri,.ri.away{animation-play-state:paused!important}`; // (tiny ones beside words keep still)
      document.head.appendChild(moving);
    }
    moving.sheet?.insertRule(`html:not(.calm) .ri[data-m="${id}"]{background-image:url(${url});background-size:${FRAMES * 100}% 100%;animation:ri-move ${FRAMES * FRAME_MS}ms steps(${FRAMES}) infinite}`, moving.sheet.cssRules.length);
  };
  // (ready to paint before it's used, so the icon never blinks out)
  img.decode().then(add, () => undefined).finally(() => idle(nextStrip));
}
/** On a long list, only the icons in view move. */
export function restOffScreen(root: ParentNode) {
  if (typeof IntersectionObserver === 'undefined') return;
  const seen = new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle('away', !e.isIntersecting)));
  root.querySelectorAll('.ri[data-m]').forEach((el) => {
    el.classList.add('away');
    seen.observe(el);
  });
}
function move(id: string) {
  if (asked.has(id) || typeof window === 'undefined' || typeof document === 'undefined') return;
  asked.add(id);
  waiting.push(id);
  if (waiting.length === 1) idle(nextStrip);
}

/** An icon by key ('m:fang', 'n:spikes', 'nf:cleaver', 'b:edge', 'bl:might', 'p:hunger'), or '' if there's none. */
export function icon(key: string, title = '', live = false): string {
  const i = ICON_INDEX[key];
  if (i === undefined) return '';
  ensureStyle();
  const x = ICON_COUNT > 1 ? (i / (ICON_COUNT - 1)) * 100 : 0;
  const id = live && key.startsWith('m:') ? key.slice(2) : '';
  if (id) move(id);
  return `<i class="ri"${id ? ` data-m="${id}"` : ''} style="background-position:${x.toFixed(4)}% 0"${title ? ` title="${title.replace(/"/g, '&quot;')}"` : ''} aria-hidden="true"></i>`;
}

/** The icon if there is one, else the emoji it replaces. */
export const iconOr = (key: string, emoji: string) => icon(key) || emoji;
/** Main-game relics and fusions, Abyss boons, Night Shift relics, fusions, blessings and pacts. */
/** (Main-game relics move; in long lists of small ones, `still` keeps them quiet.) */
export const relicIcon = (id: string, emoji = '', still = false) => icon(`m:${id}`, '', !still) || emoji;
export const boonIcon = (id: string, emoji = '') => iconOr(`b:${id}`, emoji);
export const nightIcon = (id: string, emoji = '') => iconOr(`n:${id}`, emoji);
export const nightFusionIcon = (id: string, emoji = '') => iconOr(`nf:${id}`, emoji);
export const blessingIcon = (id: string, emoji = '') => iconOr(`bl:${id}`, emoji);
export const pactIcon = (id: string, emoji = '') => iconOr(`p:${id}`, emoji);

// The atlas as an image too, for canvases (the Soul Forge's fusion).
let sheet: HTMLImageElement | null = null;
if (typeof Image !== 'undefined') {
  sheet = new Image();
  sheet.src = atlas;
}
/** One icon on its own small canvas (24x24), or null if it isn't ready. */
export function iconCanvas(key: string): HTMLCanvasElement | null {
  const i = ICON_INDEX[key];
  if (i === undefined || !sheet || !sheet.complete || !sheet.naturalWidth) return null;
  const c = document.createElement('canvas');
  c.width = c.height = 24;
  c.getContext('2d')!.drawImage(sheet, i * 24, 0, 24, 24, 0, 0, 24, 24);
  return c;
}

/**
 * A relic list saved as emoji (leaderboard rows, old results) drawn as icons: each emoji is
 * matched to the relic that uses it. Anything unknown stays as it was.
 */
let EMOJI_TO_RELIC: Map<string, string> | null = null;
export function iconsFromEmoji(text: string): string {
  if (!text) return '';
  if (!EMOJI_TO_RELIC) {
    EMOJI_TO_RELIC = new Map();
    for (const r of RELICS) {
      if (!EMOJI_TO_RELIC.has(r.emoji)) EMOJI_TO_RELIC.set(r.emoji, r.id);
      const bare = r.emoji.replace(/\uFE0F/g, '');
      if (!EMOJI_TO_RELIC.has(bare)) EMOJI_TO_RELIC.set(bare, r.id);
    }
  }
  const byEmoji = EMOJI_TO_RELIC;
  type Seg = { segment(t: string): Iterable<{ segment: string }> };
  const Segmenter = (Intl as unknown as { Segmenter?: new (l: undefined, o: { granularity: string }) => Seg }).Segmenter;
  const parts = Segmenter ? [...new Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment) : [...text];
  return parts.map((ch) => {
    const id = byEmoji.get(ch) ?? byEmoji.get(ch.replace(/️/g, ''));
    return id ? relicIcon(id, ch, true) : ch.replace(/[<>&"]/g, '');
  }).join('');
}
