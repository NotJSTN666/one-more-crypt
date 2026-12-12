import { PORTAL } from './portal';
// Builds the post people share to X after a run. Every share is an ad for the game,
// so it should read well in a feed and fit easily under the character limit.

import type { RunResult } from './storage';

export const GAME_NAME = 'ONE MORE CRYPT';

/** The game's public address. The itch.io build sets VITE_PUBLIC_URL, since it runs in itch's frame. */
export function siteUrl(): string {
  return import.meta.env.VITE_PUBLIC_URL || location.origin + location.pathname;
}

/** Play time as "4:05" or "1:02:03". */
export function playTime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/** Wordle-style strip: one square per floor, a skull per boss slain, blood where you fell. */
export function descentStrip(floor: number, max = 12): string {
  const cells: string[] = [];
  for (let f = 1; f <= floor; f++) {
    if (f === floor) cells.push('🩸');
    else if (f % 5 === 0) cells.push('💀');
    else cells.push('🟪');
  }
  if (cells.length > max) return '…' + cells.slice(-max).join('');
  return cells.join('');
}

export function shareText(r: RunResult, label: string, beat: number | null = null): string {
  return [
    `${GAME_NAME} · ${label} 🕯️`,
    `${descentStrip(r.floor)}`,
    `Fell on floor ${r.floor}${r.hero ? ` as the ${r.hero}` : ''} to ${r.killedBy} · ${r.kills} kills`,
    ...(beat != null ? [`Beat ${beat}% of today's delvers`] : []),
    r.relics ? `Relics: ${r.relics}` : 'No relics. Pure skill.',
    ...(r.combos ? [`Combos: ${r.combos}`] : []),
    `How deep can you go? @${X_HANDLE}`,
  ].join('\n');
}

export const X_HANDLE = 'OneMoreCrypt';

/** The short note a Message button sends: how deep, a dare, and the link (tagged, so these visits count). */
export function messageText(r: RunResult, daily: boolean): string {
  const where = daily ? "today's One More Crypt Daily" : 'One More Crypt';
  return `I made it to floor ${r.floor} in ${where}. Think you can go deeper? 🕯️\n${siteUrl()}?ref=sms`;
}

/**
 * A link that opens the phone's Messages app with the note filled in, ready to pick a contact.
 * ("sms:?&body=" is read by both iPhones, which want "&body", and Android, which wants "?body".)
 */
export function messageHref(body: string): string {
  return `sms:?&body=${encodeURIComponent(body)}`;
}

/** Only phones and tablets get a Message button: a computer has no Messages app to open, or picks the wrong one. */
export function canMessage(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

/** "Follow us on X" link for the title and results screens. */
export const followXHtml = PORTAL ? '' : `<a class="follow-x" href="https://x.com/${X_HANDLE}" target="_blank" rel="noopener">𝕏 Follow @${X_HANDLE}</a>`;

export const KOFI_URL = 'https://ko-fi.com/onemorecrypt';
/** The merch shop (Fourthwall). Never linked on game portals. */
export const SHOP_URL = 'https://shop.onemorecrypt.com/';
/** The shop's launch code: the link applies it at checkout. Shown in the merch pop-up until `until` (the end of 2026, Central). */
export const PROMO = { code: 'FIRSTFLOOR', off: 15, uses: 10, url: 'https://shop.onemorecrypt.com/promo/FIRSTFLOOR', until: Date.UTC(2027, 0, 1, 6) };
export const DISCORD_URL = 'https://discord.gg/V454sdbTQH';
export const TIKTOK_URL = 'https://www.tiktok.com/@onemorecrypt';

/** The TikTok account, beside the X link. Never linked on game portals. */
export const followTikTokHtml = PORTAL ? '' : `<a class="follow-x tiktok" href="${TIKTOK_URL}" target="_blank" rel="noopener">♪ TikTok</a>`;

/** The community server: results, deep runs, bugs and ideas. */
export const discordHtml = `<a class="follow-x discord" href="${DISCORD_URL}" target="_blank" rel="noopener">💬 Join the Discord</a>`;

/** The tip jar: free, no ads, tips keep the domain and servers running. */
export const kofiHtml = PORTAL ? '' : `<a class="follow-x kofi" href="${KOFI_URL}" target="_blank" rel="noopener">❤️ Keep the crypt open</a>`;
export const merchHtml = PORTAL ? '' : `<a class="follow-x merch" id="foot-merch" href="${SHOP_URL}" target="_blank" rel="noopener">👕 Merch</a>`;

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
