// Small DOM helpers shared by every screen.

import { screenTip } from './screen-tips';

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export const overlay = $('overlay');
// (scrolled: a strip fades in behind the Back button, so the page doesn't run through it)
overlay.addEventListener('scroll', () => overlay.classList.toggle('scrolled', overlay.scrollTop > 20), { passive: true });

/** Which overlay is showing, so background updates only redraw the screen they belong to. */
export let screen = '';

/** When the current overlay appeared, so a key held from gameplay can't press its buttons. */
export let overlayShownAt = 0;

/** Screens shown during a run keep the board visible behind them; the rest are menus. */
const RUN_SCREENS = ['choose', 'event', 'pause', 'fused', 'build', 'pad-edit'];

/** Long screens get a small Back pinned at the top, so leaving doesn't mean scrolling to the end. */
/** Screens that bring their own way out (a play area's bar, or no way back at all). */
const OWN_EXIT = ['title', 'hollow', 'nightshift', 'pad-edit-menu'];

/**
 * The button a screen's top-left Back presses: its Back, or else its Title (or a sign-in's Skip). Every menu screen
 * gets the same ← Back in the same place, so there's always one spot to look for the way out.
 */
function exitButton(): HTMLElement | null {
  const back = overlay.querySelector<HTMLElement>('#back');
  if (back && /^\s*(←\s*)?back\b/i.test(back.textContent ?? '')) return back;
  return overlay.querySelector<HTMLElement>('#title') ?? overlay.querySelector<HTMLElement>('#skip');
}

/** When the last finger or mouse button went down. */
let lastPointerDownAt = 0;
window.addEventListener('pointerdown', () => (lastPointerDownAt = performance.now()), true);

/**
 * A tap that began before this screen appeared. On phones, holding an arrow can open a
 * conversation, and lifting that same finger would otherwise press whatever button now
 * sits under it.
 */
export function staleTap(e: Event, shownAt: number): boolean {
  return e instanceof MouseEvent && e.detail > 0 && lastPointerDownAt < shownAt;
}

overlay.addEventListener(
  'click',
  (e) => {
    if (!staleTap(e, overlayShownAt)) return;
    e.stopPropagation();
    e.preventDefault();
  },
  true,
);

const CALM_KEY = 'omc:calm';

/**
 * Calm motion, chosen in Settings: skips the forge's fusion and softens movement. Off unless the
 * player turns it on. The device's reduce-motion setting is ignored: many computers have it on
 * without anyone choosing it (Windows' "Animation effects"), and it hid the game's effects.
 */
export function calmChosen(): boolean {
  try {
    return localStorage.getItem(CALM_KEY) === '1';
  } catch {
    return false;
  }
}

export function setCalm(on: boolean) {
  try {
    localStorage.setItem(CALM_KEY, on ? '1' : '0');
  } catch {
    /* this visit only */
  }
  document.documentElement.classList.toggle('calm', on);
}
// (the stylesheet stills its own small animations, like name effects, under .calm)
document.documentElement.classList.toggle('calm', calmChosen());

/** Soften movement: only when the player chose Calm motion in Settings. */
export const calmMotion = () => calmChosen();

/**
 * Leave a copy of the screen that's going away, animating out on top, so screens hand over
 * instead of snapping. With `veil`, the dark backdrop fades too (nothing new is coming).
 */
function ghostOut(veil: boolean) {
  const panel = overlay.querySelector<HTMLElement>(':scope > .panel');
  if (calmMotion() || overlay.hidden || !panel) return;
  const rect = panel.getBoundingClientRect();
  const ghost = document.createElement('div');
  ghost.className = `overlay-ghost ${veil ? 'veil' : ''} ${overlay.classList.contains('menu') ? 'menu' : 'run'} screen-${screen}`;
  ghost.setAttribute('aria-hidden', 'true');
  const copy = panel.cloneNode(true) as HTMLElement;
  // (a cloned canvas comes out blank: carry its picture across)
  const drawn = panel.querySelectorAll('canvas');
  copy.querySelectorAll('canvas').forEach((c, i) => drawn[i].width && drawn[i].height && c.getContext('2d')?.drawImage(drawn[i], 0, 0));
  copy.style.cssText = `position:fixed;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;margin:0`;
  ghost.appendChild(copy);
  document.body.appendChild(ghost);
  window.setTimeout(() => ghost.remove(), 650);
}

export function showOverlay(name: string, html: string) {
  // The same screen drawn again (a count ticking up, a tab switched) updates in place.
  const fresh = name !== screen || overlay.hidden;
  if (fresh) ghostOut(false);
  screen = name;
  overlayShownAt = performance.now();
  const menu = !RUN_SCREENS.includes(name);
  document.body.classList.toggle('menu', menu);
  overlay.classList.toggle('menu', menu);
  // The same screen drawn again (a tab, a purchase): no entrance, so it doesn't blink. Menus
  // drop the entrance; run screens keep their dimmed, blurred backdrop (taking it away makes
  // phones repaint the screen in a flash) and only stop the panel animating in again.
  if (!fresh) {
    if (menu) overlay.classList.remove('enter');
    else overlay.classList.add('again');
  } else overlay.classList.remove('again');
  const keepScroll = fresh ? 0 : overlay.scrollTop;
  overlay.dataset.screen = name;
  overlay.innerHTML = `<div class="panel">${html}</div>`;
  const exit = menu && !OWN_EXIT.includes(name) && !overlay.querySelector('.back-top') ? exitButton() : null;
  if (exit) {
    const top = document.createElement('button');
    top.className = 'back-top';
    top.setAttribute('data-top-back', '');
    top.setAttribute('aria-label', exit.id === 'title' ? 'Back to the title screen' : 'Back');
    top.textContent = '← Back';
    top.addEventListener('click', () => exit.click());
    overlay.querySelector('.panel')!.prepend(top);
  }
  const tip = screenTip(name, fresh);
  if (tip) {
    const panel = overlay.querySelector('.panel')!;
    const head = panel.querySelector(':scope > h2');
    if (head) head.after(tip);
    else panel.prepend(tip);
  }
  overlay.hidden = false;
  overlay.scrollTop = keepScroll;
  if (fresh) {
    // Restart the entrance: a reveal for run screens, a gentle rise for menus. (A redraw of
    // the same screen drops it, above, so it never replays; it stays put otherwise, since run
    // screens keep their backdrop and glows from it.)
    overlay.classList.remove('enter');
    void overlay.offsetWidth;
    overlay.classList.add('enter');
  }
}

export function hideOverlay() {
  ghostOut(true);
  screen = '';
  document.body.classList.remove('menu');
  overlay.classList.remove('menu');
  overlay.hidden = true;
  overlay.innerHTML = '';
}

export function on(selector: string, fn: () => void) {
  overlay.querySelector(selector)?.addEventListener('click', fn);
}

export function onSubmit(selector: string, fn: (form: HTMLFormElement) => void) {
  const form = overlay.querySelector<HTMLFormElement>(selector);
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    fn(form);
  });
}

export function field(form: HTMLFormElement, name: string): string {
  return (form.elements.namedItem(name) as HTMLInputElement).value.trim();
}

/** Show an inline error (or clear it) and re-enable the form's buttons. */
export function formStatus(form: HTMLFormElement, message: string, busy = false) {
  const status = form.querySelector('.form-status');
  if (status) status.textContent = message;
  form.querySelectorAll('button').forEach((b) => (b.disabled = busy));
}

export function esc(s: string | number): string {
  return String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

let toastTimer = 0;
export function toast(msg: string) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.hidden = true), 2000);
}
