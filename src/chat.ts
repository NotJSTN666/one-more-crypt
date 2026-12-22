// Live chat: one room for every player, kept going. It opens as a drawer over whatever is on
// screen (so a run can carry on beside it on a computer), loads the newest messages, and new ones
// arrive as they're sent. The 💬 button shows a dot when something new came in while it was shut.
// The server (send_chat) has the final say on what can be posted; chat-filter.ts answers first.
// "@Name" calls a player: a pop-up tells them if their game is open, or the next time it is.
import { chatProblem, CHAT_MAX, tidyChat } from './chat-filter';
import { atQuery, bodyHtml, mentions, pickName, suggest } from './chat-mentions';
import { chatIsMod, chatMentions, chatRecent, deleteChat, OnlineError, playersEarned, seenMentions, sendChat, watchChat, type ChatLine } from './online';
import { esc } from './ui';
import { pxi } from './pixel-icons';
import { sfx } from './audio';
import { chatTime } from './chat-time';
import { askLevels, knownBadgeHtml, levelBadgeHtml } from './levels-ui';
import { meta } from './meta';

interface ChatHost {
  /** The signed-in player's account id and chosen name, or null for a guest or nobody. */
  me(): { id: string; name: string } | null;
  /** Sign in or pick a name, then come back to the chat. */
  signIn(then: () => void): void;
}

let host: ChatHost | null = null;
let ready = false;
let lines: ChatLine[] = [];
let unread = 0;
let drawer: HTMLElement | null = null;
/** Moderators get a delete button on every message; the server checks again on each delete. */
let mod = false;
let modFor: string | null = null;
const MUTED_KEY = 'omc:chat-muted';
const READ_KEY = 'omc:chat-read';

function muted(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(MUTED_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function setMuted(list: string[]) {
  try {
    localStorage.setItem(MUTED_KEY, JSON.stringify(list.slice(-200)));
  } catch {
    // Private mode: the mute lasts until the page closes.
  }
}

function lastRead(): number {
  try {
    return Number(localStorage.getItem(READ_KEY)) || 0;
  } catch {
    return 0;
  }
}

function markRead() {
  unread = 0;
  try {
    if (lines.length) localStorage.setItem(READ_KEY, String(lines[lines.length - 1].id));
  } catch {
    // ignore
  }
  paintChip();
}

let pingedAt = 0;
/** A soft ping for someone else's message (at most one every couple of seconds, so a busy room doesn't chime). */
function ping() {
  const now = Date.now();
  if (now - pingedAt < 2000) return;
  pingedAt = now;
  sfx.ping();
}

/** Start listening (once the game has settled). The 💬 button appears only if the server has a chat. */
export async function startChat(h: ChatHost) {
  host = h;
  const recent = await chatRecent();
  if (!recent) return;
  lines = recent;
  ready = true;
  const seen = lastRead();
  const me = host.me()?.id;
  unread = seen ? lines.filter((l) => l.id > seen && l.user_id !== me && !muted().includes(l.user_id)).length : 0;
  paintChip();
  sayTyping = await watchChat((line) => {
    if (lines.some((l) => l.id === line.id)) return;
    if (typers.delete(line.user_id)) paintTyping();
    lines.push(line);
    if (lines.length > 200) lines = lines.slice(-200);
    const fromOther = line.user_id !== host?.me()?.id && !muted().includes(line.user_id);
    if (fromOther) ping();
    const me = host?.me();
    if (fromOther && me && mentions(line.body, me.name)) {
      // (told now, so it isn't told again next time)
      if (!drawer) showMentionPop(line.name, line.body);
      void seenMentions();
    }
    if (drawer) {
      addLine(line);
      markRead();
    } else if (fromOther) {
      unread++;
      paintChip();
    }
  }, (id, name) => {
    if (id === host?.me()?.id || muted().includes(id)) return;
    typers.set(id, { name, until: Date.now() + TYPING_MS });
    paintTyping();
    window.setTimeout(paintTyping, TYPING_MS + 50);
  }, dropLine);
  void missedMentions();
  // Opened from a notification ("someone mentioned you"): straight to the chat.
  if (new URLSearchParams(location.search).has('chat')) {
    const url = new URL(location.href);
    url.searchParams.delete('chat');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    openChat();
  }
}

// A notification tapped while the game is already open asks it to open the chat (see sw.js).
navigator.serviceWorker?.addEventListener('message', (e) => {
  if ((e.data as { open?: string } | null)?.open === 'chat') openChat();
});

/** Mentions from while the game was shut: one pop-up for them all. */
async function missedMentions() {
  if (!host?.me()) return;
  const hide = muted();
  const got = (await chatMentions()).filter((m) => !hide.includes(m.from_user));
  if (!got.length) return;
  const last = got[got.length - 1];
  if (!drawer) showMentionPop(last.from_name, last.body, got.length);
  void seenMentions();
}

// ---- the pop-up when someone @mentions you: small, at the top, gone by itself after a while ----
let pop: HTMLElement | null = null;
let popTimer = 0;

function hidePop() {
  window.clearTimeout(popTimer);
  const p = pop;
  pop = null;
  if (!p) return;
  p.classList.remove('open');
  window.setTimeout(() => p.remove(), 250);
}

function showMentionPop(from: string, body: string, count = 1) {
  if (pop) pop.remove();
  window.clearTimeout(popTimer);
  const quote = body.length > 90 ? `${body.slice(0, 88)}…` : body;
  const p = document.createElement('div');
  p.className = 'chat-at-pop';
  p.setAttribute('role', 'status');
  p.innerHTML = `<button class="chat-at-open">${
    count > 1 ? `<span class="chat-at-head">💬 ${count} mentions while you were away</span><span class="chat-at-quote no-tr"><b>${esc(from)}:</b> ${bodyHtml(quote, host?.me()?.name)}</span>` : `<span class="chat-at-head">💬 <b class="pname">${esc(from)}</b> mentioned you</span><span class="chat-at-quote no-tr">${bodyHtml(quote, host?.me()?.name)}</span>`
  }<small>Open chat</small></button><button class="chat-at-x" aria-label="Dismiss">✕</button>`;
  p.querySelector('.chat-at-open')!.addEventListener('click', () => {
    hidePop();
    openChat();
  });
  p.querySelector('.chat-at-x')!.addEventListener('click', hidePop);
  document.body.appendChild(p);
  pop = p;
  requestAnimationFrame(() => p.classList.add('open'));
  popTimer = window.setTimeout(hidePop, count > 1 ? 20000 : 12000);
}

/** A message a moderator deleted goes from every open chat. */
function dropLine(id: number) {
  lines = lines.filter((l) => l.id !== id);
  drawer?.querySelector(`.chat-line[data-id="${id}"]`)?.remove();
}

/** Ask the server once per account whether it moderates, and show the delete buttons if so. */
async function checkMod() {
  const me = host?.me()?.id ?? null;
  if (me === modFor) return;
  modFor = me;
  const was = mod;
  mod = me ? await chatIsMod() : false;
  if (mod !== was && drawer) {
    const list = drawer.querySelector<HTMLElement>('.chat-list')!;
    const top = list.scrollTop;
    const shown = visible();
    if (shown.length) list.innerHTML = shown.map(lineHtml).join('');
    list.scrollTop = top;
  }
}

// ---- who is typing: each keyboard tells the room at most every few seconds, and a name shows
// for a few seconds after the last word from it ----
const TYPING_MS = 4000;
const typers = new Map<string, { name: string; until: number }>();
let sayTyping: ((id: string, name: string) => void) | null = null;
let saidTypingAt = 0;

function typingNames(): string[] {
  const now = Date.now();
  for (const [id, t] of typers) if (t.until <= now) typers.delete(id);
  return [...typers.values()].map((t) => t.name);
}

function typingText(names: string[]): string {
  if (!names.length) return '';
  if (names.length === 1) return `${esc(names[0])} is typing`;
  if (names.length === 2) return `${esc(names[0])} and ${esc(names[1])} are typing`;
  return 'Several people are typing';
}

/** The 💬 button bobs with dots while someone types; the drawer names them. */
function paintTyping() {
  const names = typingNames();
  document.querySelectorAll('[data-chat]').forEach((b) => b.classList.toggle('typing', names.length > 0));
  const line = drawer?.querySelector<HTMLElement>('.chat-typing');
  if (line) line.innerHTML = names.length ? `${typingText(names)}<span class="typing-dots"><i></i><i></i><i></i></span>` : '';
}

function noteTyping() {
  const me = host?.me();
  if (!me || !sayTyping || Date.now() - saidTypingAt < 2500) return;
  saidTypingAt = Date.now();
  sayTyping(me.id, me.name);
}

/** The 💬 button for the title screen's top row (empty until the chat is known to be there). */
export function chatChipHtml(id = 'title-chat'): string {
  if (!ready) return '';
  const typing = typingNames().length > 0;
  return `<button class="account-chip mute-chip chat-chip${typing ? ' typing' : ''}" ${id ? `id="${id}" ` : ''}data-chat aria-label="Chat${unread ? `, ${unread} new` : ''}"><span class="chat-bubble">${pxi('chat')}</span><span class="typing-dots" aria-hidden="true"><i></i><i></i><i></i></span>${unread ? `<i class="news-dot"></i>` : ''}</button>`;
}

/** The 💬 button in a run's top bar, beside sound and the menu (empty until the chat is known to be there). */
function hudChatHtml(): string {
  if (!ready) return '';
  return `<button id="hud-chat" class="icon-btn hud-chat" data-chat aria-label="Chat${unread ? `, ${unread} new` : ''}">${pxi('chat')}${unread ? '<i class="news-dot"></i>' : ''}</button>`;
}

function paintChip() {
  // the run's top bar
  const hud = document.getElementById('hud-chat');
  if (hud) hud.outerHTML = hudChatHtml();
  else document.getElementById('mute')?.insertAdjacentHTML('beforebegin', hudChatHtml());
  const chips = document.querySelectorAll('#title-chat');
  chips.forEach((b) => (b.outerHTML = chatChipHtml()));
  // (the first time, the title screen is already up without one)
  if (!chips.length) document.querySelectorAll('#title-settings').forEach((b) => b.insertAdjacentHTML('beforebegin', chatChipHtml()));
  paintFab();
}

// ---- the 💬 button on other screens: a corner button over the menus, the Crypt Race lobby and
// the results, so the chat is never more than a tap away (not on the title, which has its own,
// and not over a run, the Night Shift or the story's world) ----
const NO_FAB = ['title', 'nightshift', 'hollow', 'choose', 'event', 'fused', 'build'];
let fab: HTMLElement | null = null;

function paintFab() {
  if (!ready) return;
  if (!fab) {
    fab = document.createElement('div');
    fab.id = 'chat-fab';
    document.body.appendChild(fab);
    const overlay = document.getElementById('overlay');
    if (overlay) new MutationObserver(placeFab).observe(overlay, { attributes: true, attributeFilter: ['hidden', 'data-screen'] });
  }
  fab.innerHTML = chatChipHtml('');
  placeFab();
}

function placeFab() {
  if (!fab) return;
  const overlay = document.getElementById('overlay');
  const shown = Boolean(overlay && !overlay.hidden && !NO_FAB.includes(overlay.dataset.screen ?? ''));
  fab.hidden = !shown;
}

document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest?.('[data-chat]')) {
    e.preventDefault();
    if (drawer) closeChat();
    else openChat();
  }
});

/** The full date and time, for a hover. */
const fullTime = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString([], { dateStyle: 'full', timeStyle: 'short' });
};

/** The level badge after a name: yours from this device, everyone else's once looked up. */
const badgeOf = (id: string) => (id === host?.me()?.id ? levelBadgeHtml(meta.earned) : knownBadgeHtml('id', id));

/** Look up the levels of everyone shown, and put them by their names when they arrive. */
function paintLevels() {
  if (!drawer) return;
  const me = host?.me()?.id;
  askLevels('id', visible().map((l) => l.user_id).filter((id) => id !== me), playersEarned, () => {
    const list = drawer?.querySelector<HTMLElement>('.chat-list');
    if (!list) return;
    list.querySelectorAll<HTMLElement>('.chat-lv').forEach((el) => (el.innerHTML = badgeOf(el.dataset.lv ?? '')));
  });
}

function lineHtml(l: ChatLine): string {
  const me = host?.me();
  const mine = l.user_id === me?.id;
  const atMe = !mine && Boolean(me && mentions(l.body, me.name));
  return `<li class="chat-line${mine ? ' mine' : ''}${atMe ? ' at-me' : ''}" data-id="${l.id}"><button class="chat-name" data-user="${esc(l.user_id)}" data-name="${esc(l.name)}" ${mine ? 'disabled' : ''}>${esc(l.name)}</button><span class="chat-lv" data-lv="${esc(l.user_id)}">${badgeOf(l.user_id)}</span><time datetime="${esc(l.created_at)}" title="${esc(fullTime(l.created_at))}">${chatTime(l.created_at)}</time>${mod ? `<button class="chat-del" data-del="${l.id}" aria-label="Delete message" title="Delete for everyone">✕</button>` : ''}<p>${bodyHtml(l.body, me?.name)}</p></li>`;
}

function visible(): ChatLine[] {
  const hide = muted();
  return lines.filter((l) => !hide.includes(l.user_id));
}

function addLine(l: ChatLine) {
  if (!drawer || muted().includes(l.user_id)) return;
  const list = drawer.querySelector('.chat-list')!;
  const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
  drawer.querySelector('.chat-empty')?.remove();
  list.insertAdjacentHTML('beforeend', lineHtml(l));
  while (list.children.length > 200) list.firstElementChild?.remove();
  if (atEnd || l.user_id === host?.me()?.id) list.scrollTop = list.scrollHeight;
  paintLevels();
}

function footHtml(): string {
  const me = host?.me();
  if (!me) return `<button class="btn primary chat-signin">Sign in to chat</button>`;
  return `<div class="chat-at-list" hidden></div><form class="chat-form"><input class="chat-input" maxlength="${CHAT_MAX}" placeholder="Say something nice…" autocomplete="off" enterkeyhint="send" aria-label="Message"><button class="btn primary chat-send" type="submit" aria-label="Send">➤</button></form><p class="chat-status" role="status"></p>`;
}

export function openChat() {
  if (!ready || drawer) return;
  hidePop();
  drawer = document.createElement('aside');
  drawer.className = 'chat-drawer';
  drawer.setAttribute('aria-label', 'Chat');
  const shown = visible();
  drawer.innerHTML = `
    <header><h2>💬 Crypt chat</h2><button class="chat-close" aria-label="Close chat">✕</button></header>
    <ul class="chat-list">${shown.length ? shown.map(lineHtml).join('') : '<li class="chat-empty">No one has said anything yet. Say hi!</li>'}</ul>
    <p class="chat-typing" aria-live="polite"></p>
    <p class="chat-rules">Be kind. No swearing, links or spam. Type @ and a name to call someone; tap a name to mention or mute them.</p>
    <div class="chat-foot">${footHtml()}</div>`;
  document.body.appendChild(drawer);
  const list = drawer.querySelector<HTMLElement>('.chat-list')!;
  list.scrollTop = list.scrollHeight;
  wire();
  markRead();
  paintTyping();
  void checkMod();
  paintLevels();
  requestAnimationFrame(() => drawer?.classList.add('open'));
}

export function closeChat() {
  const d = drawer;
  drawer = null;
  if (!d) return;
  d.classList.remove('open');
  window.setTimeout(() => d.remove(), 250);
}

/** Tapping a name's "@ Mention": add it to what's being typed. */
function mentionName(name: string) {
  const input = drawer?.querySelector<HTMLInputElement>('.chat-input');
  if (!input || !name) return;
  const v = input.value;
  input.value = `${v}${v && !v.endsWith(' ') ? ' ' : ''}@${name} `.slice(0, CHAT_MAX);
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
}

function wire() {
  if (!drawer) return;
  const d = drawer;
  d.querySelector('.chat-close')!.addEventListener('click', closeChat);
  // Keys typed here are for the chat, not the hero.
  d.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') closeChat();
  });
  d.querySelector('.chat-signin')?.addEventListener('click', () => {
    closeChat();
    host?.signIn(() => openChat());
  });
  d.querySelector('.chat-list')!.addEventListener('click', async (e) => {
    const del = (e.target as HTMLElement).closest<HTMLButtonElement>('.chat-del');
    if (del) {
      const id = Number(del.dataset.del);
      if (!mod || !id || !window.confirm('Delete this message for everyone?')) return;
      del.disabled = true;
      try {
        await deleteChat(id);
        dropLine(id);
      } catch (err) {
        del.disabled = false;
        const status = d.querySelector<HTMLElement>('.chat-status');
        if (status) status.textContent = err instanceof OnlineError ? err.message : 'Could not delete that. Check your connection.';
      }
      return;
    }
    const act = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-who]');
    if (act) {
      const li = act.closest('li');
      const name = li?.querySelector<HTMLElement>('.chat-name')?.dataset.name ?? '';
      const id = li?.querySelector<HTMLElement>('.chat-name')?.dataset.user ?? '';
      li?.querySelector('.chat-who')?.remove();
      if (act.dataset.who === 'mention') return mentionName(name);
      if (!id || !window.confirm(`Mute ${name}? You won't see their messages any more.`)) return;
      setMuted([...muted(), id]);
      d.querySelectorAll<HTMLElement>('.chat-name').forEach((n) => {
        if (n.dataset.user === id) n.closest('li')?.remove();
      });
      return;
    }
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.chat-name');
    if (!b || b.disabled) return;
    const li = b.closest('li')!;
    const open = li.querySelector('.chat-who');
    d.querySelectorAll('.chat-who').forEach((w) => w.remove());
    if (open) return;
    li.insertAdjacentHTML('beforeend', `<div class="chat-who">${host?.me() ? '<button class="btn" data-who="mention">@ Mention</button>' : ''}<button class="btn" data-who="mute">🔇 Mute</button></div>`);
  });
  const form = d.querySelector<HTMLFormElement>('.chat-form');
  const input = d.querySelector<HTMLInputElement>('.chat-input');
  const status = d.querySelector<HTMLElement>('.chat-status');
  if (!form || !input || !status) return;
  let sending = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending) return;
    const problem = chatProblem(input.value);
    status.textContent = problem ?? '';
    if (problem) return;
    sending = true;
    try {
      const line = await sendChat(tidyChat(input.value));
      input.value = '';
      if (!lines.some((l) => l.id === line.id)) {
        lines.push(line);
        addLine(line);
      }
      markRead();
    } catch (err) {
      status.textContent = err instanceof OnlineError ? err.message : 'Could not send that. Check your connection.';
    } finally {
      sending = false;
      input.focus();
    }
  });
  const picks = d.querySelector<HTMLElement>('.chat-at-list')!;
  const paintPicks = () => {
    const q = atQuery(input.value, input.selectionStart ?? input.value.length);
    const me = host?.me()?.name.toLowerCase();
    const hide = muted();
    // the people in the room, the latest to speak first
    const names = q ? suggest(q.query, [...lines].reverse().filter((l) => !hide.includes(l.user_id) && l.name.toLowerCase() !== me).map((l) => l.name)) : [];
    picks.hidden = !names.length;
    picks.innerHTML = names.map((n) => `<button type="button" class="chat-at-pick" data-name="${esc(n)}">@${esc(n)}</button>`).join('');
  };
  const pick = (name: string) => {
    const caret = input.selectionStart ?? input.value.length;
    const q = atQuery(input.value, caret);
    if (!q) return;
    const done = pickName(input.value, q.start, caret, name);
    input.value = done.text.slice(0, CHAT_MAX);
    input.focus();
    input.setSelectionRange(done.caret, done.caret);
    paintPicks();
  };
  picks.addEventListener('mousedown', (e) => e.preventDefault()); // (keep the keyboard up on a phone)
  picks.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.chat-at-pick');
    if (b?.dataset.name) pick(b.dataset.name);
  });
  input.addEventListener('keydown', (e) => {
    if (picks.hidden || (e.key !== 'Tab' && e.key !== 'Enter')) return;
    const first = picks.querySelector<HTMLElement>('.chat-at-pick')?.dataset.name;
    if (!first) return;
    e.preventDefault();
    pick(first);
  });
  input.addEventListener('input', () => {
    status.textContent = '';
    if (input.value.trim()) noteTyping();
    paintPicks();
  });
  input.addEventListener('click', paintPicks);
  form.addEventListener('submit', () => {
    picks.hidden = true;
  });
  if (window.matchMedia('(pointer: fine)').matches) input.focus();
}
