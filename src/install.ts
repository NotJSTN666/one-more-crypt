import { PORTAL } from './portal';
// Installing the game as an app: the browser's own install prompt where there is one
// (Chrome, Edge, Android), instructions for iPhone and iPad (Safari has no prompt), and
// nothing when the game is already installed or runs inside another page (itch.io).
import { noteInstall } from './online';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
let listeners: (() => void)[] = [];

export const framed = (() => {
  try {
    return window.top !== window.self;
  } catch {
    return true;
  }
})();

function standalone(): boolean {
  return matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

function ios(): boolean {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

/** What the install button should do right now. */
export function installMode(): 'prompt' | 'ios' | null {
  if (framed || standalone()) return null;
  if (deferred) return 'prompt';
  return ios() ? 'ios' : null;
}

/** Call back when the install option appears or goes away (the browser decides when). */
export function onInstallChange(cb: () => void) {
  listeners.push(cb);
}

/** Show the browser's install prompt. Resolves true if the player installed. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  await e.prompt();
  const { outcome } = await e.userChoice;
  listeners.forEach((cb) => cb());
  return outcome === 'accepted';
}

export function setupInstall() {
  if (framed) return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    listeners.forEach((cb) => cb());
  });
  window.addEventListener('appinstalled', () => {
    void noteInstall();
    bannerDone();
    deferred = null;
    listeners.forEach((cb) => cb());
  });
  if (!PORTAL && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  }
}

// ---------- the install banner ----------
// A slim bar across the top of the title, like other sites show, offering to put the game on the
// home screen. It waits until the player has finished a run or come back on another day, hides
// for two weeks when waved away, and for good once the game is installed.

const BANNER_KEY = 'omc:install-banner';
const FIRST_DAY_KEY = 'omc:first-day';
export const BANNER_SNOOZE_DAYS = 14;
const DAY_MS = 86_400_000;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode: the banner may come back next visit, which is harmless.
  }
}

/** The Daily number of the player's first visit on this device, noted the first time it's asked. */
export function firstDay(today: number): number {
  const seen = Number(read(FIRST_DAY_KEY));
  if (Number.isInteger(seen) && seen > 0 && seen <= today) return seen;
  write(FIRST_DAY_KEY, String(today));
  return today;
}

/**
 * Whether the banner should show: something to offer (`canOffer`), a player who has finished a
 * run or come back on a later day, and not waved away in the last two weeks or already installed.
 */
export function bannerDue(canOffer: boolean, runs: number, today: number, now = Date.now()): boolean {
  if (!canOffer) return false;
  const state = read(BANNER_KEY);
  if (state === 'installed') return false;
  const until = Number(state);
  if (Number.isFinite(until) && until > now) return false;
  return runs >= 1 || today > firstDay(today);
}

/** Hide the banner for two weeks (the ✕, a dismissed prompt, or the iPhone steps opened). */
export function snoozeBanner(now = Date.now()) {
  write(BANNER_KEY, String(now + BANNER_SNOOZE_DAYS * DAY_MS));
}

/** Hide the banner for good. */
export function bannerDone() {
  write(BANNER_KEY, 'installed');
}
