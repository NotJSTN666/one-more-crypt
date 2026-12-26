// Crypt Race: up to four players in the same crypt at the same time, each watching the others.
//
// The open race: anyone who taps "Join a race" stands in one shared lobby. As soon as two are
// there a short timer starts so others can pile in, then everyone waiting is dealt the same
// crypt (a seed and a run header: hero, relic pool, rules) and starts on the same countdown.
// Whoever has waited longest runs the lobby; if they leave, the next longest takes over.
//
// From then on each racer sends their run's input log, and the others redraw that run on a
// small board from the log alone (the game is deterministic). Deepest floor when the five
// minutes are up wins.
//
// There is also a private room (a code and a link, for a friend), and a ghost race: a real
// player's recorded Endless run played back beside you, for when nobody is about.
//
// Getting people there: whoever waits in the open race says so to everyone online, and they get
// a small pop-up ("Rowley wants to race · Join"), wherever they are in the game. A waiting player
// can also go and play while they wait (the lobby keeps their place and calls them when someone
// comes), invite anyone online by name, and, if they're signed in and alone, buzz the phones of
// players who turned race alerts on (the server keeps that rare).
//
// A race run is its own thing: never saved, never on a leaderboard, no feats. It pays a few
// Souls at the end. Nothing here needs a table: it's all one live channel per room.

import { HERO_BY_ID, type HeroId } from './content';
import { Game } from './game';
import { codeSeed, ghostOrder, ghostPace, ghostSchedule, MOVE_MS, movesBy, RACE_MS, raceTarget } from './ghost-match';
import { ONLINE, callForRacers, ghostBySeed, ghostsOf, playersEarned, livePlayers as onlinePlayers, onLiveCall as onlineCall, onLivePlayers as onlinePlayersChange, raceGhosts, raceLink, refreshLiveTag, sendLiveCall as onlineSend, setLiveTag, type LivePlayer, type RaceGhost, type RaceLink } from './online';
import { askLevels, knownBadgeHtml, levelBadgeHtml, levelResultHtml } from './levels-ui';
import { outfitFor } from './meta';
import { newLook } from './new-look';
import { LANES, Shafts, StartHall, type Runner } from './race-scene';
import { Renderer } from './render';
import { copyText, siteUrl } from './share';
import { esc, hideOverlay, on, overlay, showOverlay, toast } from './ui';

/** How long a race runs. */
export { RACE_MS };
const COUNTDOWN_MS = 4000;
/** The open lobby: how many race together. A full lobby starts at once; otherwise when everyone there is ready. */
const MAX_RACERS = 4;
const LOBBY = 'LOBBY';
/** Off playing while waiting in the open race: given up after this long with nobody coming. */
const AWAY_MS = 15 * 60 * 1000;
/** Alone in the open race this long: players with race alerts on are buzzed (if the server agrees). */
const CALL_AFTER_MS = 12_000;
/** Souls for finishing a race: against players, and against a ghost. */
const PAY = { live: { win: 150, other: 50 }, ghost: { win: 75, other: 25 } };

/** What the game gives the race to work with (main registers this). */
export interface RaceHost {
  me(): { id: string; name: string };
  /** A fresh Endless crypt as this player would start one. */
  newCrypt(): { seed: number; head: string };
  /** Start the run on that crypt and return it. */
  start(seed: number, head: string): Game;
  /** The run on screen right now. */
  game(): Game;
  /** Stop the run (time is up, or the race was decided): no results screen of the game's own. */
  stop(): void;
  /** Pay out a finished race: Souls and Laurels, and whatever prizes those unlocked. */
  reward(live: boolean, won: boolean, souls: number, floor: number): { laurels: number; total: number; unlocked: { emoji: string; name: string; what: string }[]; next: { name: string; at: number } | null; level: { before: number; after: number } };
  /** This player's lifetime Souls, for the level badge. */
  earned(): number;
  /** The prize ladder, for the race menu. */
  prizes(): { laurels: number; list: { emoji: string; name: string; what: string; at: number; owned: boolean }[] };
  showTitle(): void;
  backToMenu(): void;
  /** The player picked as this player's rival ('' for none), whose ghost the menu offers. */
  rival(): string;
  /** This player's deepest Endless floor (0 if none), to pick a ghost near their level. */
  bestEndless(): number;
  /** The deepest floor this player has reached in a race (0 if none). */
  bestRace(): number;
  /** In a run right now: 'saved' if it can be continued after a race, 'lost' if leaving ends it; null between runs. */
  busy(): 'saved' | 'lost' | null;
  /** A short sound for a race call. */
  ping(): void;
}

interface Result { floor: number; kills: number; dead: boolean }

/** Another racer: their run redrawn here from their inputs. */
interface Rival {
  id: string;
  name: string;
  game: Game | null;
  renderer: Renderer | null;
  el: HTMLElement | null;
  /** Their inputs so far (without the header), how many are applied, and when the next one may be. */
  log: string;
  applied: number;
  nextAt: number;
  /** A ghost's inputs are let out at the pace of the recorded run (0 for a live racer): when each is due, ms into the race, and the even pace past those. */
  ghostEvery: number;
  ghostAt: number[];
  done: Result | null;
  goneAt: number;
}

interface Race {
  code: string;
  kind: 'live' | 'ghost';
  role: 'lobby' | 'host' | 'guest' | 'ghost';
  link: RaceLink | null;
  seed: number;
  head: string;
  rivals: Rival[];
  phase: 'lobby' | 'countdown' | 'run' | 'watch' | 'over';
  startAt: number;
  mine: Result | null;
  lastSent: number;
  lastSentLen: number;
  timer: number;
  /** The open lobby: who is waiting (by id), and when the race is called. */
  since: number;
  waiting: Map<string, { name: string; since: number; seen: number; ready: boolean; away: boolean }>;
  /** Whether I've readied up. */
  ready: boolean;
  /** The open lobby: off playing while I wait (the lobby keeps my place and calls me when someone comes). */
  away: boolean;
  /** The open lobby: whether I've asked the server to buzz players with race alerts on (and whether it did). */
  called: boolean;
  calledOut: boolean;
  /** Who I've invited from here, and when (and whether they said not now). */
  invited: Map<string, { at: number; no: boolean }>;
  /** The colour each of the others in the lobby stands in. */
  lanes: Map<string, number>;
  /** Things to stop when this race, room or lobby is left. */
  cleanup: (() => void)[];
}

let host: RaceHost | null = null;
let race: Race | null = null;

export function setRaceHost(h: RaceHost) {
  host = h;
}

/** Whether a race is being run (the game then leaves saving, feats and its own results alone). */
export const raceOn = () => Boolean(race && (race.phase === 'run' || race.phase === 'watch' || race.phase === 'countdown'));

const raceUrl = (code: string) => `${siteUrl()}?race=${code}&ref=race`;
const newCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
const newRival = (id: string, name: string): Rival => ({ id, name: name.slice(0, 24) || 'A rival', game: null, renderer: null, el: null, log: '', applied: 0, nextAt: 0, ghostEvery: 0, ghostAt: [], done: null, goneAt: 0 });
const fell = (g: Game | null) => (g?.phase as string | undefined) === 'dead';

function blank(code: string, kind: Race['kind'], role: Race['role']): Race {
  return {
    code, kind, role, link: null, seed: 0, head: '', rivals: [], phase: 'lobby', startAt: 0, mine: null,
    lastSent: 0, lastSentLen: -1, timer: 0, since: Date.now(), waiting: new Map(), ready: false,
    away: false, called: false, calledOut: false, invited: new Map(), lanes: new Map(), cleanup: [],
  };
}

// ---------- who's online, and race calls between them: the shared online channel, or (testing on
// one machine, with omc:race-local set) this browser's own tabs ----------

const raceLocal = () => {
  try {
    return localStorage.getItem('omc:race-local') === '1';
  } catch {
    return false;
  }
};

interface LocalLive { ch: BroadcastChannel; peers: Map<string, LivePlayer & { at: number }>; calls: ((m: Record<string, unknown>) => void)[]; change: (() => void)[] }
let localLive: LocalLive | null = null;

function openLocalLive(tag: () => { id: string; name: string } | null) {
  const l: LocalLive = { ch: new BroadcastChannel('omc-live'), peers: new Map(), calls: [], change: [] };
  localLive = l;
  l.ch.onmessage = (e) => {
    const m = e.data as Record<string, unknown>;
    if (m?.t === '_here' && typeof m.id === 'string') {
      const fresh = !l.peers.has(m.id);
      l.peers.set(m.id, { id: m.id, name: String(m.name), doing: String(m.doing ?? ''), at: Date.now() });
      if (fresh) l.change.forEach((f) => f());
    } else if (m) l.calls.forEach((f) => f(m));
  };
  window.setInterval(() => {
    const me = raceCallsOn() ? tag() : null;
    if (me) l.ch.postMessage({ t: '_here', ...me, doing: 'title' });
    for (const [id, p] of l.peers) if (Date.now() - p.at > 4000) l.peers.delete(id);
  }, 1000);
}

const livePlayers = (): LivePlayer[] => (localLive ? [...localLive.peers.values()].map(({ id, name, doing }) => ({ id, name, doing })) : onlinePlayers());
const onLivePlayers = (f: () => void): (() => void) => {
  const l = localLive;
  if (!l) return onlinePlayersChange(f);
  l.change.push(f);
  return () => (l.change = l.change.filter((g) => g !== f));
};
const sendLiveCall = (m: Record<string, unknown>) => (localLive ? localLive.ch.postMessage(m) : onlineSend(m));

// ---------- the room link: the live channel, or (with no server, as on a dev machine) this browser's own ----------

async function openLink(code: string, id: string, onMsg: (from: string, msg: Record<string, unknown>) => void, onPeers: (ids: string[]) => void): Promise<RaceLink> {
  let local = !ONLINE;
  try {
    local ||= localStorage.getItem('omc:race-local') === '1';
  } catch {
    // no storage: the live channel it is
  }
  if (!local) return raceLink(code, id, onMsg, onPeers);
  // Tabs of one browser talk straight to each other. Presence is a heartbeat.
  const ch = new BroadcastChannel(`omc-race-${code}`);
  const seen = new Map<string, number>();
  ch.onmessage = (e) => {
    const p = e.data as { from: string; msg: Record<string, unknown> };
    if (!p || p.from === id) return;
    seen.set(p.from, Date.now());
    if (p.msg.t !== 'beat') onMsg(p.from, p.msg);
  };
  const beat = window.setInterval(() => {
    ch.postMessage({ from: id, msg: { t: 'beat' } });
    for (const [k, at] of seen) if (Date.now() - at > 4000) seen.delete(k);
    onPeers([id, ...seen.keys()]);
  }, 1000);
  return {
    send: (msg) => ch.postMessage({ from: id, msg }),
    leave: () => {
      window.clearInterval(beat);
      ch.close();
    },
  };
}

// ---------- the menu ----------

// ---------- the pictures (race-scene.ts), from December 26, 2026 ----------

let hall: StartHall | null = null;
let shafts: Shafts | null = null;
const HALL_SLOT = '<div id="race-stage"></div>';
const hallOnly = () => (newLook() ? HALL_SLOT : '');

/** Draw the starting hall where the slot is. */
function standAt(runners: (Runner | null)[], hero: HeroId | null = null, left: (() => number) | null = null) {
  const slot = document.getElementById('race-stage');
  if (!slot) return;
  hall ??= new StartHall('The starting hall');
  hall.show(runners, hero, left);
  hall.mount(slot);
}

const heroOf = (head: string) => Game.parseLog(head).config.hero;
/** How I dress the hero a race was dealt. */
const mine = (hero: HeroId) => ({ look: outfitFor(hero).look, head: outfitFor(hero).head });

/** Everyone in this race: me first, in gold, then the rivals in the order their boards are in. */
function runnersOf(r: Race, me: Result, live: boolean): Runner[] {
  const hero = heroOf(r.head);
  const all = [{ res: me, me: true, ghost: false }, ...r.rivals.map((v) => ({ res: standing(v), me: false, ghost: r.kind === 'ghost' }))];
  const best = all.map((a) => a.res).reduce((a, b) => (better(b, a) ? b : a));
  return all.map((a, i) => ({ me: a.me, ghost: a.ghost, lane: i, floor: a.res.floor, dead: a.res.dead, won: !live && !better(best, a.res), ...(a.me ? mine(hero) : {}) }));
}

function showShafts(r: Race, me: Result, live: boolean) {
  const slot = document.getElementById('race-shafts') ?? (live ? shafts?.canvas.isConnected && shafts.canvas : null);
  if (!slot) return;
  if (slot !== shafts?.canvas) shafts = new Shafts(live ? 'How deep everyone is' : 'How deep everyone got');
  shafts!.show(runnersOf(r, me, live), heroOf(r.head), live);
  if (slot !== shafts!.canvas) shafts!.mount(slot);
}

/** The race menu: join the open race, race a ghost, or make a private room. */
export function showRaceMenu() {
  if (!host) return;
  // Waiting in the open race while playing: the race button brings the lobby back.
  if (raceWaiting()) return comeBack();
  leaveRace();
  showOverlay('race', `
    <button class="btn back-top" id="back">← Back</button>
    <h2>⚔️ Crypt Race</h2>
    ${hallOnly()}
    <p class="sub">Up to four players, the same crypt, the same random hero, at the same time. You see each other play. Deepest floor in five minutes wins.</p>
    <button class="btn primary" id="race-join-open">⚔️ Join a race<small>Jump in with whoever is waiting. It starts when everyone is ready, or when four are in.</small></button>
    <button class="btn" id="race-ghost">👻 Race a ghost<small>A real player's run, played back beside you. Always ready.</small></button>
    ${host.rival() ? `<button class="btn" id="race-rival">🎯 Race ${esc(host.rival())}'s ghost<small>Your rival's deepest Endless run, played back beside you</small></button>` : ''}
    <form class="race-join" id="race-ghost-code">
      <input id="race-ghost-input" type="text" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="RACE CODE" aria-label="Race code" />
      <button class="btn" type="submit">👻 Race it</button>
    </form>
    <p class="fine race-code-hint">Every Endless run gets a race code (under More from this run, after it ends). Type one here to race that run's ghost.</p>
    <details class="race-private">
      <summary>Race a friend privately</summary>
      <button class="btn" id="race-open">🚪 Open a private room<small>Get a link and send it to a friend</small></button>
      <form class="race-join" id="race-join">
        <input id="race-code" type="text" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ROOM CODE" aria-label="Room code" />
        <button class="btn" type="submit">Join</button>
      </form>
    </details>
    <p class="fine">A race is its own run: it isn't saved and doesn't touch the leaderboards. Winning pays ${PAY.live.win} Souls (${PAY.ghost.win} against a ghost).</p>
    <h3 class="shop-head">🌿 Race prizes <small>${host.prizes().laurels} Laurels</small></h3>
    <p class="fine">Racing earns Laurels: 3 for winning against players, 1 for finishing a race, 1 for beating a ghost. They unlock trails and finishers you can't get anywhere else.</p>
    <ul class="race-prizes">${host.prizes().list.map((z) => `<li class="${z.owned ? 'got' : ''}"><span>${z.owned ? '✓' : z.at}</span>${z.emoji} <b>${esc(z.name)}</b><small>${z.what}</small></li>`).join('')}</ul>`);
  standAt([0, 1, 2, 3].map((lane) => ({ me: lane === 0, lane })));
  on('#back', () => host!.backToMenu());
  on('#race-join-open', () => void joinLobby());
  on('#race-open', () => void openRoom());
  on('#race-ghost', () => void startGhostRace());
  on('#race-rival', () => void raceGhostOf(host!.rival()));
  overlay.querySelector<HTMLFormElement>('#race-ghost-code')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const typed = overlay.querySelector<HTMLInputElement>('#race-ghost-input')?.value ?? '';
    const seed = codeSeed(typed);
    if (seed === null) toast('Type the race code from the end of an Endless run.');
    else void startGhostRace({ seed });
  });
  overlay.querySelector<HTMLFormElement>('#race-join')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = (overlay.querySelector<HTMLInputElement>('#race-code')?.value ?? '').trim().toUpperCase();
    if (code.length >= 4 && code !== LOBBY) void joinRoom(code);
    else toast('Type the room code your friend sent you.');
  });
}

// ---------- the open race: one lobby, everyone welcome ----------

/** Stand in the open lobby until a race is called. */
async function joinLobby() {
  if (!host) return;
  leaveRace();
  const me = host.me();
  const r = (race = blank(LOBBY, 'live', 'lobby'));
  drawLobby();
  try {
    r.link = await openLink(LOBBY, me.id, onMessage, () => undefined);
  } catch (e) {
    if (race === r) {
      toast((e as Error).message);
      showRaceMenu();
    }
    return;
  }
  if (race !== r) return r.link.leave();
  // A heartbeat says who is here (and, from whoever runs the lobby, when the race is called).
  let beats = 0;
  const beat = () => {
    if (race !== r || r.phase !== 'lobby') return;
    const now = Date.now();
    for (const [id, w] of r.waiting) if (now - w.seen > 3500) r.waiting.delete(id);
    const order = lobbyOrder(r, me.id);
    // Only those actually in the lobby race: anyone off playing while they wait is called first.
    const present = order.filter((p) => !p.away);
    const lead = present[0]?.id === me.id;
    // Whoever runs the lobby calls the race: at once when it's full, or when the two or more
    // who are here have all readied up.
    if (lead && (present.length >= MAX_RACERS || (present.length >= 2 && present.every((p) => p.ready)))) return callRace(present.slice(0, MAX_RACERS));
    // Nobody came after a while: off playing, it ends by itself.
    if (r.away && now - r.since > AWAY_MS) {
      leaveRace();
      toast('Stopped looking for a race. Nobody came by in 15 minutes.');
      return;
    }
    r.link?.send({ t: 'here', name: me.name, since: r.since, ready: r.ready, away: r.away });
    // Everyone online hears that someone is waiting, every few seconds.
    if (beats++ % 5 === 0) sendLiveCall({ t: 'lobby', id: me.id, name: me.name, since: r.since });
    // Alone for a while: players with race alerts on get a buzz (the server keeps it rare).
    if (!r.called && order.length < 2 && now - r.since > CALL_AFTER_MS) {
      r.called = true;
      void callForRacers().then((ok) => {
        r.calledOut = ok;
      });
    }
    drawLobby();
    drawPill();
    r.timer = window.setTimeout(beat, 1000);
  };
  beat();
}

/** Everyone in the lobby, longest-waiting first (that one runs it). */
function lobbyOrder(r: Race, myId: string): { id: string; name: string; since: number; ready: boolean; away: boolean }[] {
  const all = [{ id: myId, name: host!.me().name, since: r.since, ready: r.ready, away: r.away }, ...[...r.waiting].map(([id, w]) => ({ id, name: w.name, since: w.since, ready: w.ready, away: w.away }))];
  return all.sort((a, b) => a.since - b.since || (a.id < b.id ? -1 : 1));
}

/** A racer's level badge ('' until it's known; the lobby is redrawn every second, so it follows). */
const lobbyBadge = (mine: boolean, name: string) => (mine ? levelBadgeHtml(host!.earned()) : knownBadgeHtml('name', name));

/** Who stands at each gate: the longest waiting first. Me in gold; the others keep the next colours. */
function atGates(r: Race, racers: { id: string; ready: boolean; away: boolean }[], myId: string): (Runner | null)[] {
  const lanes = laneOf(r, racers.filter((p) => p.id !== myId).map((p) => p.id));
  return [0, 1, 2, 3].map((i) => {
    const p = racers[i];
    return p ? { me: p.id === myId, lane: p.id === myId ? 0 : lanes.get(p.id)!, ready: p.ready, away: p.away } : null;
  });
}

/** The colour each of the others has, kept for as long as they're here. */
function laneOf(r: Race, ids: string[]): Map<string, number> {
  for (const id of r.lanes.keys()) if (!ids.includes(id)) r.lanes.delete(id);
  for (const id of ids) if (!r.lanes.has(id)) r.lanes.set(id, [1, 2, 3].find((n) => ![...r.lanes.values()].includes(n)) ?? 3);
  return r.lanes;
}

/** A plate under each gate: who is there, their level, and whether they're ready. */
function lanesHtml(r: Race, racers: { id: string; name: string; ready: boolean; away: boolean }[], myId: string, all: number): string {
  const at = atGates(r, racers, myId);
  const plates = at.map((g, i) => {
    const p = racers[i];
    if (!g || !p) return '<li class="free"><b>·</b><em>Open gate</em></li>';
    return `<li class="${g.me ? 'me' : ''} ${p.ready ? 'ready' : ''}" style="--lane:${LANES[g.lane]}"><b class="${g.me ? '' : 'pname'}">${g.me ? 'You' : esc(p.name)}</b>${lobbyBadge(g.me, p.name)}<em>${p.away ? 'Playing' : p.ready ? '✓ Ready' : 'Not ready'}</em></li>`;
  });
  return `<ul class="race-lanes">${plates.join('')}</ul>${all > MAX_RACERS ? `<p class="race-more">+${all - MAX_RACERS} waiting for the next one</p>` : ''}`;
}

function drawLobby() {
  const r = race;
  if (!r || !host || r.role !== 'lobby' || r.phase !== 'lobby' || r.away) return;
  const me = host.me();
  const order = lobbyOrder(r, me.id);
  const waited = Math.floor((Date.now() - r.since) / 1000);
  const racers = order.slice(0, MAX_RACERS);
  const here = racers.filter((p) => !p.away);
  const notReady = here.filter((p) => !p.ready).length;
  const alone = order.length < 2;
  askLevels('name', racers.filter((p) => p.id !== me.id).map((p) => p.name), playersEarned);
  // (redrawn every second: keep the page where the player has scrolled it, and don't steal a tap mid-press)
  const top = overlay.scrollTop;
  showOverlay('race', `
    <h2>⚔️ The open race</h2>
    <p class="race-wait"><i></i>${here.length < 2 ? (alone ? 'Waiting for another racer…' : 'Waiting for the others to come back…') : notReady ? `${here.length} here · waiting on ${notReady} to ready up` : 'Everyone is ready!'}</p>
    ${newLook() ? HALL_SLOT + lanesHtml(r, racers, me.id, order.length) : `<ul class="race-list">${racers.map((p) => `<li class="${p.id === me.id ? 'me' : ''} ${p.ready ? 'ready' : ''}"><span>${esc(p.id === me.id ? `${p.name} (you)` : p.name)}${lobbyBadge(p.id === me.id, p.name)}</span><em>${p.away ? 'Playing · called when needed' : p.ready ? '✓ Ready' : 'Not ready'}</em></li>`).join('')}${order.length > MAX_RACERS ? `<li class="more">+${order.length - MAX_RACERS} waiting for the next one</li>` : ''}</ul>`}
    <button class="btn ${r.ready ? '' : 'primary'}" id="race-ready">${r.ready ? '↩ Not ready<small>Wait for more racers to join</small>' : '✅ Ready up<small>The race starts when everyone here is ready</small>'}</button>
    ${here.length < 2 ? '<button class="btn" id="race-away">🎮 Play while you wait<small>Your place is kept. We\'ll call you the moment someone joins.</small></button>' : ''}
    <p class="fine">${alone ? (r.calledOut ? 'Players with race alerts on have been told you\'re waiting.' : waited >= 20 ? 'Quiet down here right now. Invite someone below, play while you wait, or race a ghost.' : 'Everyone online has been told you\'re here. Ready up now, or hold off to let more join.') : `Want more racers? Hold off readying up. With ${MAX_RACERS} here it starts straight away.`}</p>
    ${inviteListHtml(r)}
    ${alone ? '<button class="btn" id="race-ghost">👻 Race a ghost instead</button>' : ''}
    <button class="btn" id="back">Leave</button>`);
  overlay.scrollTop = top;
  standAt(atGates(r, racers, me.id));
  wireInvites(r);
  on('#race-away', () => goAway(r));
  on('#race-ready', () => {
    r.ready = !r.ready;
    // (said at once, not on the next heartbeat)
    r.link?.send({ t: 'here', name: me.name, since: r.since, ready: r.ready });
    drawLobby();
  });
  on('#back', showRaceMenu);
  on('#race-ghost', () => void startGhostRace());
}

/** Whoever runs the lobby deals the crypt to everyone waiting (up to four) and sends them off. */
function callRace(players: { id: string; name: string }[]) {
  const r = race;
  if (!r || !host) return;
  const crypt = host.newCrypt();
  const code = newCode();
  r.link?.send({ t: 'match', code, seed: crypt.seed, head: crypt.head, players, goIn: COUNTDOWN_MS });
  enterMatch(code, crypt.seed, crypt.head, players, COUNTDOWN_MS);
}

/** Leave the lobby for the race's own room and start the countdown. */
function enterMatch(code: string, seed: number, head: string, players: { id: string; name: string }[], goIn: number) {
  const old = race;
  if (!old || !host) return;
  const me = host.me();
  window.clearTimeout(old.timer);
  for (const f of old.cleanup.splice(0)) f();
  dropPill();
  if (old.role === 'lobby') sendLiveCall({ t: 'lobby', id: me.id, off: true });
  const lobby = old.link;
  const r = (race = blank(code, 'live', 'guest'));
  r.seed = seed;
  r.head = head;
  r.rivals = players.filter((p) => p.id !== me.id).map((p) => newRival(p.id, p.name));
  countdown(goIn);
  // (the match message has to get out before the lobby's line is dropped)
  window.setTimeout(() => lobby?.leave(), 600);
  void openLink(code, me.id, onMessage, onPeers)
    .then((link) => {
      if (race === r) r.link = link;
      else link.leave();
    })
    .catch(() => undefined);
}

/**
 * Listen in on the open lobby without standing in it, to say how many are waiting (the race
 * button on the title shows it). Returns a way to stop listening.
 */
export function watchLobby(onCount: (n: number) => void): () => void {
  if (!host) return () => undefined;
  let stopped = false;
  let link: RaceLink | null = null;
  const seen = new Map<string, number>();
  const tell = () => {
    const now = Date.now();
    for (const [id, at] of seen) if (now - at > 3500) seen.delete(id);
    onCount(seen.size);
  };
  const timer = window.setInterval(tell, 1000);
  void openLink(LOBBY, `${host.me().id}#watch`, (from, msg) => {
    if (msg.t === 'here') seen.set(from, Date.now());
    else if (msg.t === 'match') for (const p of (Array.isArray(msg.players) ? msg.players : []) as { id: string }[]) seen.delete(p?.id);
    tell();
  }, () => undefined)
    .then((l) => {
      if (stopped) l.leave();
      else link = l;
    })
    .catch(() => undefined);
  return () => {
    stopped = true;
    window.clearInterval(timer);
    link?.leave();
  };
}

// ---------- getting people there: race calls, playing while you wait, invites ----------

const CALLS_KEY = 'omc:race-calls';

/** Whether this player wants race calls: the pop-up when someone is waiting, and invites. On unless turned off. */
export function raceCallsOn(): boolean {
  try {
    return localStorage.getItem(CALLS_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setRaceCalls(on: boolean) {
  try {
    localStorage.setItem(CALLS_KEY, on ? '1' : '0');
  } catch {
    /* this visit only */
  }
  if (!on) hideCall();
  // (no longer on the list of who can be invited, or back on it)
  refreshLiveTag();
}

/** Waiting in the open race while off playing something else (the title leaves the lobby alone then). */
export const raceWaiting = () => Boolean(race && race.role === 'lobby' && race.phase === 'lobby' && race.away);

/** Who is standing in the open race right now, as everyone online has been told (by id). */
const waiters = new Map<string, { name: string; seen: number }>();
/** When each waiter was last called out to this player, so nobody is called about twice in a row. */
const calledAbout = new Map<string, number>();
/** Invites heard, by who sent them, so one player can't keep popping them up. */
const invitesFrom = new Map<string, number>();
let lastCallAt = 0;

/** Start listening for race calls (main calls this once, when the game is online). */
export function startRaceCalls() {
  if (!host || !ONLINE) return;
  // Who this player is to the others online, so they can be invited (not when calls are off).
  const tag = () => (raceCallsOn() && host ? host.me() : null);
  if (raceLocal()) {
    openLocalLive(tag);
    localLive!.calls.push(heardCall);
    return;
  }
  setLiveTag(tag);
  onlineCall(heardCall);
}

const str = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');

function heardCall(msg: Record<string, unknown>) {
  if (!host) return;
  const me = host.me();
  const now = Date.now();
  for (const [id, w] of waiters) if (now - w.seen > 12000) waiters.delete(id);
  switch (msg.t) {
    // ---- someone is waiting in the open race ----
    case 'lobby': {
      const id = str(msg.id, 80);
      if (!id || id === me.id) return;
      if (msg.off) {
        waiters.delete(id);
        if (callFor === id) hideCall();
        return;
      }
      const name = str(msg.name, 24) || 'A racer';
      const fresh = !waiters.has(id);
      waiters.set(id, { name, seen: now });
      // A pop-up for the first word of them (not again for a while), when I'm free to go and
      // haven't just had one. Not while I'm in a race, room or lobby of my own.
      if (!fresh || race || !raceCallsOn() || document.hidden) return;
      if (now - lastCallAt < 60_000 || now - (calledAbout.get(id) ?? 0) < 10 * 60_000) return;
      calledAbout.set(id, now);
      host.ping();
      showCall({
        head: `⚔️ <b class="pname">${esc(name)}</b> wants to race`,
        sub: 'The open Crypt Race: same crypt, same hero, five minutes.',
        yes: '⚔️ Join',
        onYes: () => void joinLobby(),
        about: id,
        ms: 15000,
      });
      return;
    }
    // ---- an invite, for me ----
    case 'invite': {
      if (str(msg.to, 80) !== me.id || !raceCallsOn()) return;
      const from = str(msg.from, 80);
      const name = str(msg.name, 24) || 'A racer';
      const room = str(msg.room, 9).toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!from || from === me.id || room.length < 4) return;
      // (one sender at most every 45 seconds, and nobody gets more than one pop-up every 15)
      if (now - (invitesFrom.get(from) ?? 0) < 45_000 || now - lastCallAt < 15_000) return;
      invitesFrom.set(from, now);
      const no = () => sendLiveCall({ t: 'no', to: from, from: me.id, name: me.name });
      // Racing already: they're told, and I'm not bothered.
      if (raceOn()) return no();
      if (room === LOBBY && race?.role === 'lobby' && !race.away) return;
      host.ping();
      showCall({
        head: `⚔️ <b class="pname">${esc(name)}</b> invited you to race`,
        sub: room === LOBBY ? 'They\'re waiting in the open race now.' : 'A private room: just the two of you.',
        yes: '⚔️ Join',
        onYes: () => (room === LOBBY ? (raceWaiting() ? comeBack() : void joinLobby()) : void joinRoom(room)),
        no: 'Not now',
        onNo: no,
        ms: 30000,
      });
      return;
    }
    // ---- an invite I sent, turned down ----
    case 'no': {
      if (str(msg.to, 80) !== me.id) return;
      const r = race;
      const from = str(msg.from, 80);
      const sent = r?.invited.get(from);
      if (!r || !sent || r.phase !== 'lobby') return;
      sent.no = true;
      toast(`${str(msg.name, 24) || 'They'} can't race right now.`);
      const box = document.getElementById('race-invites');
      if (box) {
        box.innerHTML = inviteListHtml(r);
        wireInvites(r);
      }
      return;
    }
  }
}

// ---- the pop-up: small, at the top, gone by itself after a while ----

let callEl: HTMLElement | null = null;
let callTimer = 0;
/** The waiter the pop-up is about (it goes when they stop waiting). */
let callFor = '';

function hideCall() {
  window.clearTimeout(callTimer);
  callFor = '';
  const el = callEl;
  callEl = null;
  if (!el) return;
  el.classList.remove('open');
  window.setTimeout(() => el.remove(), 250);
}

interface Call {
  head: string;
  sub: string;
  yes: string;
  onYes: () => void;
  no?: string;
  onNo?: () => void;
  about?: string;
  ms: number;
}

function showCall(c: Call) {
  if (!host) return;
  callEl?.remove();
  window.clearTimeout(callTimer);
  lastCallAt = Date.now();
  callFor = c.about ?? '';
  const el = document.createElement('div');
  el.className = 'race-call';
  el.setAttribute('role', 'alert');
  const draw = (head: string, sub: string, yes: string, no: string) => {
    el.innerHTML = `<div class="race-call-text"><span class="race-call-head">${head}</span><span class="race-call-sub">${sub}</span></div>
      <div class="race-call-btns"><button class="btn primary race-call-yes">${yes}</button><button class="btn race-call-no">${no}</button></div>`;
  };
  const ask = () => {
    draw(c.head, c.sub, c.yes, c.no ?? '✕');
    el.querySelector('.race-call-yes')!.addEventListener('click', yes);
    el.querySelector('.race-call-no')!.addEventListener('click', () => {
      hideCall();
      c.onNo?.();
    });
  };
  // In a run that leaving would end (a story chapter, say): ask first. A Daily or Endless run
  // is saved, and waits on the title for after the race.
  const yes = () => {
    const busy = host!.busy();
    if (busy === 'lost' && !el.classList.contains('sure')) {
      el.classList.add('sure');
      window.clearTimeout(callTimer);
      draw('Leave this run to race?', 'It won\'t be saved: this one starts over.', '⚔️ Leave and race', 'Stay');
      el.querySelector('.race-call-yes')!.addEventListener('click', yes);
      el.querySelector('.race-call-no')!.addEventListener('click', hideCall);
      return;
    }
    hideCall();
    if (busy === 'saved') toast('Your run is saved. Continue it after the race.');
    c.onYes();
  };
  ask();
  document.body.appendChild(el);
  callEl = el;
  requestAnimationFrame(() => el.classList.add('open'));
  callTimer = window.setTimeout(hideCall, c.ms);
}

// ---- playing while you wait ----

/** Leave the lobby screen but keep my place: the game goes on, and a pill says a race is being looked for. */
function goAway(r: Race) {
  if (race !== r || !host) return;
  r.away = true;
  r.ready = false;
  r.link?.send({ t: 'here', name: host.me().name, since: r.since, ready: false, away: true });
  host.backToMenu();
  drawPill();
  toast('Looking for a race. We\'ll call you.');
}

/** Back from playing to the lobby, still waiting. */
function comeBack() {
  const r = race;
  if (!r || !host || !raceWaiting()) return;
  hideCall();
  r.away = false;
  dropPill();
  r.link?.send({ t: 'here', name: host.me().name, since: r.since, ready: r.ready, away: false });
  drawLobby();
}

/** The pill while off playing: how long I've waited, a way back to the lobby, and a way to stop. */
function drawPill() {
  const r = race;
  if (!r || !raceWaiting()) return dropPill();
  let pill = document.getElementById('race-pill');
  if (!pill) {
    pill = document.createElement('div');
    pill.id = 'race-pill';
    pill.innerHTML = '<button class="race-pill-open" aria-label="Back to the open race">⚔️ Looking for a race <b></b></button><button class="race-pill-x" aria-label="Stop looking for a race">✕</button>';
    pill.querySelector('.race-pill-open')!.addEventListener('click', () => {
      const busy = host?.busy();
      // (back to the lobby from a run: it's waiting under the lobby, and kept if it can be)
      if (busy === 'saved') toast('Your run is saved. Continue it after.');
      comeBack();
    });
    pill.querySelector('.race-pill-x')!.addEventListener('click', () => {
      leaveRace();
      toast('Stopped looking for a race.');
    });
    document.body.appendChild(pill);
  }
  // In a run it sits in the page under the board, clear of the arrows; elsewhere it floats at the bottom.
  const tip = document.getElementById('tip');
  const inRun = !document.body.classList.contains('menu') && Boolean(tip?.offsetParent);
  if (inRun && pill.nextElementSibling !== tip) tip!.before(pill);
  else if (!inRun && pill.parentElement !== document.body) document.body.appendChild(pill);
  pill.classList.toggle('in-run', inRun);
  const s = Math.floor((Date.now() - r.since) / 1000);
  pill.querySelector('b')!.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function dropPill() {
  document.getElementById('race-pill')?.remove();
}

// ---- inviting someone online ----

const DOING: Record<string, string> = {
  title: 'on the title', daily: 'in the Daily', practice: 'practicing', endless: 'in Endless', story: 'in the story', horde: 'in the Horde',
  nightshift: 'on the Night Shift', raid: 'at the Bell', race: 'in the race menu', death: 'between runs', chat: 'in the chat',
};

/** The players online who could be invited to this lobby or room (not me, not anyone already in it). */
function invitable(r: Race) {
  if (!host) return [];
  const me = host.me().id;
  return livePlayers()
    .filter((p) => p.id !== me && !r.waiting.has(p.id) && !r.rivals.some((v) => v.id === p.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 8);
}

function inviteListHtml(r: Race): string {
  if (!ONLINE || !host) return '';
  const list = invitable(r);
  const now = Date.now();
  askLevels('name', list.map((p) => p.name), playersEarned, () => {
    // (a private room's list is only redrawn when someone comes or goes; the open lobby's every second)
    const box = document.getElementById('race-invites');
    if (race !== r || r.phase !== 'lobby' || !box) return;
    box.innerHTML = inviteListHtml(r);
    wireInvites(r);
  });
  return `<h3 class="shop-head race-invite-head">📨 Invite someone online</h3>${
    list.length
      ? `<ul class="race-invite">${list.map((p) => {
          const sent = r.invited.get(p.id);
          const state = sent?.no ? 'Not now' : sent && now - sent.at < 60_000 ? 'Invited ✓' : 'Invite';
          return `<li><span><b><span class="pname">${esc(p.name)}</span>${lobbyBadge(false, p.name)}</b><small>${esc(DOING[p.doing] ?? 'in the crypt')}</small></span><button class="btn" data-invite="${esc(p.id)}" data-name="${esc(p.name)}" ${state === 'Invite' ? '' : 'disabled'}>${state}</button></li>`;
        }).join('')}</ul>`
      : '<p class="fine">Nobody else who can be invited is online right now. Everyone online still hears that you\'re waiting.</p>'
  }`;
}

function wireInvites(r: Race) {
  for (const b of overlay.querySelectorAll<HTMLButtonElement>('[data-invite]')) {
    b.addEventListener('click', () => {
      if (race !== r || !host) return;
      const id = b.dataset.invite ?? '';
      const me = host.me();
      sendLiveCall({ t: 'invite', to: id, from: me.id, name: me.name, room: r.role === 'lobby' ? LOBBY : r.code });
      r.invited.set(id, { at: Date.now(), no: false });
      b.disabled = true;
      b.textContent = 'Invited ✓';
      toast(`Invited ${b.dataset.name ?? 'them'}.`);
    });
  }
}

/** A race alert tapped (onemorecrypt.com/?race=open, or the open game told so): into the open race. */
export function joinOpenRace() {
  if (raceOn()) return;
  if (raceWaiting()) return comeBack();
  void joinLobby();
}

// ---------- a private room, for a friend ----------

async function openRoom() {
  if (!host) return;
  leaveRace();
  const me = host.me();
  const r = (race = blank(newCode(), 'live', 'host'));
  Object.assign(r, host.newCrypt());
  const url = raceUrl(r.code);
  showOverlay('race', `
    <h2>⚔️ Private room ${esc(r.code)}</h2>
    <p class="sub">Send this link to a friend. The race starts the moment they open it.</p>
    <div class="invite-link"><input type="text" readonly value="${esc(url)}" aria-label="The link to this race" /></div>
    <button class="btn primary" id="race-share">📤 Share the link</button>
    <button class="btn" id="race-copy">📋 Copy link</button>
    <p class="race-wait" id="race-wait"><i></i>Opening the room…</p>
    <div id="race-invites">${inviteListHtml(r)}</div>
    <button class="btn" id="back">Close the room</button>`);
  wireInvites(r);
  // (the list of who's online keeps itself current while the room waits)
  r.cleanup.push(onLivePlayers(() => {
    const box = document.getElementById('race-invites');
    if (race !== r || r.phase !== 'lobby' || !box) return;
    box.innerHTML = inviteListHtml(r);
    wireInvites(r);
  }));
  on('#back', showRaceMenu);
  on('#race-copy', async () => toast((await copyText(url)) ? 'Link copied!' : 'Copy failed'));
  on('#race-share', async () => {
    const text = `Race me in One More Crypt: same crypt, same hero, five minutes. Room ${r.code}:`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'One More Crypt', text, url });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    toast((await copyText(`${text} ${url}`)) ? 'Copied! Paste it to a friend.' : 'Copy failed');
  });
  try {
    r.link = await openLink(r.code, me.id, onMessage, onPeers);
  } catch (e) {
    if (race === r) {
      toast((e as Error).message);
      showRaceMenu();
    }
    return;
  }
  if (race !== r) return r.link.leave();
  const wait = document.getElementById('race-wait');
  if (wait) wait.innerHTML = '<i></i>Waiting for your friend…';
}

/** Join a friend's private room from its code or link. */
export async function joinRoom(code: string) {
  if (!host) return;
  leaveRace();
  const me = host.me();
  const r = (race = blank(code, 'live', 'guest'));
  showOverlay('race', `
    <h2>⚔️ Private room ${esc(code)}</h2>
    <p class="race-wait"><i></i>Knocking on the door…</p>
    <button class="btn" id="back">Leave</button>`);
  on('#back', showRaceMenu);
  try {
    r.link = await openLink(code, me.id, onMessage, onPeers);
  } catch (e) {
    if (race === r) {
      toast((e as Error).message);
      showRaceMenu();
    }
    return;
  }
  if (race !== r) return r.link.leave();
  // Say hello until the host answers; give up after a while.
  let tries = 0;
  const hello = () => {
    if (race !== r || r.phase !== 'lobby') return;
    if (++tries > 8) {
      showOverlay('race', `
        <h2>⚔️ Private room ${esc(code)}</h2>
        <p class="sub">Nobody is waiting in that room. It closes when the player who opened it leaves.</p>
        <button class="btn primary" id="race-join-open">⚔️ Join the open race</button>
        <button class="btn" id="back">Back</button>`);
      on('#back', showRaceMenu);
      on('#race-join-open', () => void joinLobby());
      return;
    }
    r.link?.send({ t: 'hello', name: me.name });
    r.timer = window.setTimeout(hello, 1200);
  };
  hello();
}

// ---------- a ghost ----------

/** Race a recorded run by a real player. */
/** Race the ghost of one player's deepest Endless run (a rival's, or from their Hall). */
export function raceGhostOf(name: string) {
  return startGhostRace({ name });
}

/**
 * Race a ghost: by default one near the player's level; or a particular run, by its race code
 * (`seed`); or a particular player's deepest run (`name`).
 */
async function startGhostRace(want: { seed?: number; name?: string } = {}) {
  if (!host) return;
  leaveRace();
  const r = (race = blank('', 'ghost', 'ghost'));
  showOverlay('race', '<h2>👻 Race a ghost</h2><p class="race-wait"><i></i>Waking a ghost…</p><button class="btn" id="back">Back</button>');
  on('#back', showRaceMenu);
  let all: RaceGhost[];
  if (want.seed !== undefined) all = await ghostBySeed(want.seed).then((g) => (g ? [g] : []));
  else if (want.name) all = await ghostsOf(want.name);
  else {
    // Those that get about as far in five minutes as the player does (a touch further) first, so
    // it's a close race. The server's list is a guess from each run's totals; the shortlist is
    // then walked for real to where each ghost stands at 5:00.
    const target = raceTarget(host.bestEndless(), host.bestRace());
    const list = await raceGhosts(target);
    all = ghostOrder(list.map((g) => ({ g, timed: g.splits.length > 0, reach: planGhost(g)?.reach ?? 0 })), target).map((x) => x.g);
  }
  if (race !== r) return;
  // Only a run this version of the game replays to the floor it was recorded at will do.
  let pick: RaceGhost | null = null;
  for (const g of all.slice(0, 12)) {
    try {
      if (Game.replay('endless', g.seed, 0, g.log).floor === g.floor) {
        pick = g;
        break;
      }
    } catch {
      // an old log this version can't play: try another
    }
  }
  if (!pick) {
    const why =
      want.seed !== undefined
        ? (all.length ? 'That run was played on an older version of the crypt, so its ghost can\'t walk it any more.' : 'No Endless run has that race code. Check it and try again (the run has to have been saved online).')
        : want.name
          ? `${esc(want.name)} has no Endless run that can be raced yet.`
          : 'No ghost answered. Try again in a moment, or join the open race.';
    showOverlay('race', `<h2>👻 Race a ghost</h2><p class="sub">${why}</p><button class="btn primary" id="back">Back</button>`);
    on('#back', showRaceMenu);
    return;
  }
  const { inputs } = Game.parseLog(pick.log);
  r.seed = pick.seed;
  r.head = pick.log.slice(0, pick.log.length - inputs.length);
  const ghost = newRival('ghost', pick.name);
  ghost.log = inputs;
  const plan = planGhost(pick);
  ghost.ghostEvery = plan?.every ?? ghostPace(pick.seconds, inputs.length);
  ghost.ghostAt = plan?.at ?? [];
  r.rivals = [ghost];
  countdown(COUNTDOWN_MS);
}

// ---------- the room's messages ----------

function onPeers(ids: string[]) {
  const r = race;
  if (!r || r.kind !== 'live' || r.phase === 'lobby' || r.phase === 'over') return;
  // A racer who has gone gets a few seconds to come back, then their run stands as it is.
  for (const v of r.rivals) {
    if (ids.includes(v.id)) v.goneAt = 0;
    else if (!v.goneAt) v.goneAt = Date.now();
  }
}

function onMessage(from: string, msg: Record<string, unknown>) {
  const r = race;
  if (!r || !host || r.kind !== 'live') return;
  const me = host.me();
  const rival = r.rivals.find((v) => v.id === from);
  switch (msg.t) {
    // ---- the open lobby ----
    case 'here': {
      if (r.role !== 'lobby' || r.phase !== 'lobby') return;
      const was = r.waiting.get(from);
      const name = String(msg.name ?? '').slice(0, 24) || 'A racer';
      const away = Boolean(msg.away);
      r.waiting.set(from, { name, since: Number(msg.since) || Date.now(), seen: Date.now(), ready: Boolean(msg.ready), away });
      // Off playing while I wait, and someone has come (or come back): call me.
      if (r.away && (!was || (was.away && !away))) {
        host.ping();
        showCall({
          head: `⚔️ <b class="pname">${esc(name)}</b> ${away ? 'is waiting for a race too' : 'is here to race'}`,
          sub: 'Your place in the open race is kept. Go now?',
          yes: '⚔️ Go',
          onYes: () => comeBack(),
          ms: 25000,
        });
      }
      break;
    }
    case 'match': {
      if (r.role !== 'lobby' || r.phase !== 'lobby') return;
      const players = (Array.isArray(msg.players) ? msg.players : []) as { id: string; name: string }[];
      // Dealt in: off to the race (but not out of a run of my own, while I was off playing).
      // Not dealt in (it was full): those racers are gone from here.
      if (players.some((p) => p?.id === me.id) && !(r.away && host.busy())) enterMatch(String(msg.code), Number(msg.seed), String(msg.head ?? ''), players.slice(0, MAX_RACERS), Math.max(1500, Math.min(COUNTDOWN_MS, Number(msg.goIn) || COUNTDOWN_MS)));
      else for (const p of players) r.waiting.delete(p?.id);
      break;
    }
    // ---- a private room ----
    case 'hello':
      // The first to knock is the rival; anyone after is told the room is taken.
      if (r.role !== 'host') return;
      if (r.phase === 'lobby') {
        r.rivals = [newRival(from, String(msg.name ?? ''))];
        r.link?.send({ t: 'room', seed: r.seed, head: r.head, name: me.name, guest: from, goIn: COUNTDOWN_MS });
        countdown(COUNTDOWN_MS);
      } else r.link?.send({ t: 'room', guest: r.rivals[0]?.id });
      break;
    case 'room':
      if (r.role !== 'guest' || r.phase !== 'lobby') return;
      window.clearTimeout(r.timer);
      if (msg.guest !== me.id) {
        showOverlay('race', `<h2>⚔️ Private room ${esc(r.code)}</h2><p class="sub">That race is already under way with someone else.</p><button class="btn primary" id="back">Back</button>`);
        on('#back', showRaceMenu);
        return;
      }
      r.seed = Number(msg.seed);
      r.head = String(msg.head ?? '');
      r.rivals = [newRival(from, String(msg.name ?? ''))];
      countdown(Math.max(1500, Math.min(COUNTDOWN_MS, Number(msg.goIn) || COUNTDOWN_MS)));
      break;
    // ---- the race ----
    case 'log': {
      if (!rival) return;
      const s = String(msg.s ?? '');
      // Their log only ever grows. One that doesn't carry on from what's been played means
      // something was lost: start their board again from the top.
      if (!s.startsWith(rival.log.slice(0, rival.applied))) resetRival(r, rival);
      if (s.length >= rival.log.length || !s.startsWith(rival.log)) rival.log = s;
      break;
    }
    case 'done':
      if (!rival) return;
      rival.done = { floor: Number(msg.floor) || 1, kills: Number(msg.kills) || 0, dead: Boolean(msg.dead) };
      if (typeof msg.s === 'string' && msg.s.length >= rival.log.length) rival.log = msg.s;
      break;
  }
}

// ---------- the race ----------

const names = (r: Race) => r.rivals.map((v) => v.name).join(', ').replace(/, ([^,]*)$/, ' and $1');

function countdown(ms: number) {
  const r = race;
  if (!r || !host) return;
  r.phase = 'countdown';
  r.startAt = Date.now() + ms;
  const tick = () => {
    if (race !== r || r.phase !== 'countdown') return;
    const left = r.startAt - Date.now();
    if (left <= 0) return begin();
    const n = Math.ceil(left / 1000);
    showOverlay('race', `
      <h2>⚔️ You <small>vs</small> ${esc(names(r))}</h2>
      ${newLook() ? `<div class="race-off">${HALL_SLOT}<p class="race-count">${n > 3 ? 'Ready' : n}</p></div>` : ''}
      <p class="sub">${r.kind === 'ghost' ? 'A recorded run by a real player. ' : ''}Same crypt, same hero. Deepest floor in five minutes wins.</p>
      <p class="race-hero">${r.kind === 'ghost' ? 'Their hero' : 'This race\'s hero'}: <b>${esc(raceHero(r.head))}</b></p>
      ${newLook() ? '' : `<p class="race-count">${n > 3 ? 'Ready' : n}</p>`}`);
    if (newLook()) {
      const hero = heroOf(r.head);
      standAt([{ me: true, lane: 0, ...mine(hero) }, ...r.rivals.map((_, i) => ({ me: false, lane: i + 1, ghost: r.kind === 'ghost' }))], hero, () => Math.max(0, r.startAt - Date.now()));
    }
    window.setTimeout(tick, 200);
  };
  tick();
}

/** The hero a race was dealt, by name. */
function raceHero(head: string): string {
  return HERO_BY_ID[Game.parseLog(head).config.hero]?.name ?? 'Knight';
}

function resetRival(r: Race, v: Rival) {
  v.game = new Game('endless', r.seed, 0, Game.parseLog(r.head).config);
  v.applied = 0;
  v.renderer?.setGame(v.game);
  v.renderer?.consume(v.game.events.splice(0));
}

function begin() {
  const r = race;
  if (!r || !host) return;
  r.phase = 'run';
  r.startAt = Date.now();
  hideOverlay();
  host.start(r.seed, r.head);
  // the rivals' boards, side by side
  const rack = document.createElement('aside');
  rack.id = 'race-rivals';
  rack.dataset.n = String(r.rivals.length);
  const fresh = newLook();
  rack.classList.toggle('lanes', fresh);
  rack.innerHTML = `<div class="race-boards"></div>${fresh ? `<div class="race-track" id="race-track" aria-hidden="true">${[...r.rivals.map((_, i) => i + 1), 0].map((i) => `<i data-lane="${i}" style="--lane:${LANES[i]}"></i>`).join('')}</div>` : ''}<p class="race-clock">${fresh ? '<span id="race-place"></span>' : ''}<span id="race-clock">5:00</span></p>`;
  document.body.appendChild(rack);
  for (const [i, v] of r.rivals.entries()) {
    v.el = document.createElement('div');
    v.el.className = 'race-rival';
    v.el.style.setProperty('--lane', LANES[i + 1]);
    v.el.innerHTML = `<p class="race-name"><b>${esc(v.name)}</b><span>floor 1</span></p><canvas></canvas>`;
    rack.querySelector('.race-boards')!.appendChild(v.el);
    v.renderer = new Renderer(v.el.querySelector('canvas')!, true);
    resetRival(r, v);
    v.nextAt = Date.now() + 400;
  }
  sizeRivals();
}

/** One rival gets a big board; more share the space (smaller still on a phone). */
function sizeRivals() {
  const r = race;
  const rack = document.getElementById('race-rivals');
  if (!r || !rack) return;
  const desk = matchMedia('(min-width: 1000px) and (min-height: 560px)').matches;
  const big = rack.classList.contains('big');
  const n = r.rivals.length;
  const size = n === 1 ? (desk || big ? 224 : 112) : desk && !big ? (n === 2 ? 150 : 112) : n === 2 || big ? 112 : 80;
  for (const v of r.rivals) {
    v.renderer?.resize(size);
    // (the board fits to whole pixels, so the name above it takes the board's real width)
    const c = v.el?.querySelector('canvas');
    const name = v.el?.querySelector<HTMLElement>('.race-name');
    if (c && name) name.style.maxWidth = c.style.width;
  }
}
window.addEventListener('resize', sizeRivals);

const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
const standing = (v: Rival): Result => v.done ?? { floor: v.game?.floor ?? 1, kills: v.game?.kills ?? 0, dead: fell(v.game) };

/** Called every frame by the game: the rivals' boards are fed and drawn, and the race is judged. */
export function raceFrame(dt: number) {
  const r = race;
  if (!r || !host || (r.phase !== 'run' && r.phase !== 'watch')) return;
  const now = Date.now();
  const left = RACE_MS - (now - r.startAt);
  for (const v of r.rivals) {
    if (!v.game || !v.renderer) continue;
    // ---- their inputs, one at a time so the board moves like a played game ----
    const have = v.ghostEvery ? movesBy(v.ghostAt, v.ghostEvery, now - r.startAt, v.log.length) : v.log.length;
    if (v.applied < have && now >= v.nextAt && !fell(v.game)) {
      // (far behind, as after a hiccup on the line: catch up quickly)
      const n = have - v.applied > 12 ? 4 : 1;
      for (let i = 0; i < n && v.applied < have && !fell(v.game); i++) v.game.applyInput(v.log[v.applied++]);
      v.renderer.consume(v.game.events.splice(0));
      v.nextAt = now + 110;
    }
    v.renderer.frame(dt);
    // a ghost is done when its run is: it fell, or its recording ran out
    if (v.ghostEvery && !v.done && (fell(v.game) || v.applied >= v.log.length)) v.done = { floor: v.game.floor, kills: v.game.kills, dead: fell(v.game) };
    // a racer who dropped off the line for good: their run stands where it stopped
    if (!v.ghostEvery && !v.done && v.goneAt && now - v.goneAt > 8000) v.done = { floor: v.game.floor, kills: v.game.kills, dead: true };
    const st = standing(v);
    const label = v.el?.querySelector('.race-name span');
    if (label) label.textContent = st.dead ? `fell on ${st.floor}` : `floor ${st.floor}`;
    v.el?.classList.toggle('down', st.dead);
  }
  const cl = document.getElementById('race-clock');
  if (cl) {
    cl.textContent = clock(Math.max(0, left));
    cl.parentElement!.classList.toggle('late', left < 30000);
  }
  // ---- my own run, sent as it grows (a few times a second at most) ----
  const g = host.game();
  if (r.phase === 'run' && r.link && g.log.length !== r.lastSentLen && now - r.lastSent > 250) {
    r.lastSent = now;
    r.lastSentLen = g.log.length;
    r.link.send({ t: 'log', s: g.log });
  }
  // ---- is it over? ----
  const all = r.rivals.map(standing);
  if (newLook()) track(r, r.mine ?? { floor: g.floor, kills: g.kills, dead: false }, all);
  if (r.phase === 'run') {
    // Time's up; or every rival is down and I've gone deeper than any of them got.
    if (left <= 0 || (all.length > 0 && all.every((s) => s.dead && g.floor > s.floor))) {
      host.stop();
      raceRunEnded(false);
    }
  } else {
    // I'm down: it ends when everyone has passed me or fallen, or the clock runs out.
    const mine = r.mine!;
    if (left <= 0 || all.every((s) => s.dead || s.floor > mine.floor)) finish();
    else updateWatch();
  }
}

/** The strip under the boards: everyone's floor, left to right, and my place in it all. */
function track(r: Race, me: Result, all: Result[]) {
  const box = document.getElementById('race-track');
  if (!box) return;
  const key = [me, ...all].map((s) => `${s.floor}${s.dead ? 'x' : ''}:${s.kills}`).join(' ');
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  const deep = Math.max(5, me.floor + 1, ...all.map((s) => s.floor + 1));
  box.style.setProperty('--floors', String(deep - 1));
  [me, ...all].forEach((s, i) => {
    const dot = box.querySelector<HTMLElement>(`[data-lane="${i}"]`)!;
    const was = dot.dataset.floor;
    dot.style.left = `${((s.floor - 1) / (deep - 1)) * 100}%`;
    dot.classList.toggle('down', s.dead);
    dot.dataset.floor = String(s.floor);
    // (a rival gone deeper: their board flashes in their colour)
    if (i && was && was !== String(s.floor)) flash(r.rivals[i - 1].el);
  });
  all.forEach((s, i) => r.rivals[i].el?.classList.toggle('lead', better(s, me) && all.every((o, j) => j === i || better(s, o))));
  const place = 1 + all.filter((s) => better(s, me)).length;
  const at = document.getElementById('race-place')!;
  at.textContent = `${place}/${all.length + 1}`;
  at.classList.toggle('first', place === 1);
}

function flash(el: HTMLElement | null) {
  if (!el) return;
  el.classList.remove('deeper');
  void el.offsetWidth;
  el.classList.add('deeper');
}

/** The game says my run has ended: I fell (or gave up), or the race stopped it. */
export function raceRunEnded(abandoned: boolean) {
  const r = race;
  if (!r || !host || r.phase !== 'run') return;
  const g = host.game();
  r.mine = { floor: g.floor, kills: g.kills, dead: g.phase === 'dead' || abandoned };
  r.link?.send({ t: 'done', floor: r.mine.floor, kills: r.mine.kills, dead: r.mine.dead, s: g.log });
  if (abandoned) {
    // Walking out forfeits: no result, no Souls.
    leaveRace();
    host.showTitle();
    toast('You left the race.');
    return;
  }
  const left = RACE_MS - (Date.now() - r.startAt);
  const mine = r.mine;
  // Fell with time on the clock and someone still going who hasn't passed me: watch until it's settled.
  if (mine.dead && left > 0 && r.rivals.map(standing).some((s) => !s.dead && s.floor <= mine.floor)) {
    r.phase = 'watch';
    window.setTimeout(() => race === r && r.phase === 'watch' && showWatch(), 1500);
    return;
  }
  window.setTimeout(() => race === r && finish(), mine.dead ? 1500 : 300);
}

function showWatch() {
  const r = race;
  if (!r || !r.mine) return;
  showOverlay('race', `
    <h2 class="dead">You have fallen</h2>
    <p class="sub">On floor ${r.mine.floor}. ${r.rivals.length === 1 ? `${esc(r.rivals[0].name)} is still going: if they pass floor ${r.mine.floor}, they win.` : 'The others are still going.'}</p>
    ${newLook() ? '<div id="race-shafts"></div>' : ''}
    <div id="race-watch"></div>
    <p class="race-watch-line" id="race-watch-line"></p>
    <button class="btn primary" id="race-now">See the result now</button>
    <button class="btn" id="race-leave">Leave the race</button>`);
  // Their boards move up into the middle of the screen.
  const rack = document.getElementById('race-rivals');
  if (rack) {
    rack.classList.add('big');
    document.getElementById('race-watch')!.appendChild(rack);
    sizeRivals();
  }
  on('#race-now', finish);
  on('#race-leave', () => {
    leaveRace();
    host!.showTitle();
  });
  updateWatch();
}

function updateWatch() {
  const r = race;
  const line = document.getElementById('race-watch-line');
  if (!r || !line) return;
  if (newLook()) showShafts(r, r.mine!, true);
  const going = r.rivals.filter((v) => !standing(v).dead && v.game);
  line.textContent = going.map((v) => `${v.name}: floor ${v.game!.floor} · ${v.game!.player.hp}/${v.game!.player.maxHp} HP`).join('   ');
}

/** Deeper is better; level on floors, more kills. */
const better = (a: Result, b: Result) => (a.floor !== b.floor ? a.floor > b.floor : a.kills > b.kills);
const level = (a: Result, b: Result) => a.floor === b.floor && a.kills === b.kills;

/**
 * Where a ghost will stand when the clock runs out. Its run is a recording, so it can be played
 * ahead: "See the result now" judges it on its whole race, not on the floor it had reached so far.
 */
/**
 * How a recorded run's ghost will race: when each move is due (each floor at its real speed, where
 * the run kept its floor times) and the floor it stands on when the race ends. The run is walked
 * only as far as the race can take it. Null if this version can't walk its log.
 */
function planGhost(g: RaceGhost): { at: number[]; every: number; reach: number } | null {
  try {
    const { inputs, config } = Game.parseLog(g.log);
    const every = ghostPace(g.seconds, inputs.length);
    const run = new Game('endless', g.seed, 0, config);
    // The first move made on each floor; floors skipped by a fall share one.
    const starts = [0];
    const cap = Math.ceil(RACE_MS / MOVE_MS.min);
    let walked = 0;
    while (walked < inputs.length && walked < cap && !fell(run)) {
      run.applyInput(inputs[walked++]);
      while (starts.length < run.floor) starts.push(walked);
      // A floor this run reached well after the bell: the race is over by then (the slack covers
      // idle time the schedule leaves out; anything past what's walked goes at the even pace).
      const began = g.splits[run.floor - 2];
      if (began !== undefined && began * 1000 > RACE_MS + 120_000) break;
      if (!g.splits.length && walked * every > RACE_MS) break;
    }
    const total = fell(run) ? walked : inputs.length;
    const at = ghostSchedule(starts, walked, total, g.splits, g.seconds, every);
    const n = movesBy(at, every, RACE_MS, total);
    let floor = 1;
    while (floor < starts.length && starts[floor] <= n) floor++;
    return { at, every, reach: floor };
  } catch {
    return null;
  }
}

function ghostEnd(r: Race, v: Rival): Result {
  const reach = movesBy(v.ghostAt, v.ghostEvery, RACE_MS, v.log.length);
  const g = new Game('endless', r.seed, 0, Game.parseLog(r.head).config);
  for (let i = 0; i < reach && !fell(g); i++) g.applyInput(v.log[i]);
  return { floor: g.floor, kills: g.kills, dead: fell(g) };
}

function finish() {
  const r = race;
  if (!r || !host || !r.mine || r.phase === 'over') return;
  r.phase = 'over';
  for (const v of r.rivals) if (v.ghostEvery && !v.done) v.done = ghostEnd(r, v);
  const mine = r.mine;
  const rows = [{ name: 'You', res: mine, me: true, lane: 0 }, ...r.rivals.map((v, i) => ({ name: v.name, res: standing(v), me: false, lane: i + 1 }))].sort((a, b) => (better(a.res, b.res) ? -1 : better(b.res, a.res) ? 1 : 0));
  // My place: one more than the number who did better. Sharing first place is a draw.
  const place = 1 + r.rivals.filter((v) => better(standing(v), mine)).length;
  const tied = r.rivals.some((v) => level(standing(v), mine));
  const won = place === 1 && !tied;
  const pay = PAY[r.kind][won ? 'win' : 'other'];
  const got = host.reward(r.kind === 'live', won, pay, mine.floor);
  const ordinal = ['1st', '2nd', '3rd', '4th'][place - 1];
  const title = won ? '🏆 You won the race' : place === 1 ? 'A dead heat' : r.rivals.length === 1 ? 'You lost the race' : `You came ${ordinal}`;
  let rank = 0;
  showOverlay('race', `
    <h2 class="${place > 1 ? 'dead' : ''}">${title}</h2>
    <p class="sub">${r.kind === 'ghost' ? `Against the ghost of ${esc(r.rivals[0].name)}.` : `Against ${esc(names(r))}.`}</p>
    ${newLook() ? '<div id="race-shafts"></div>' : ''}
    <ol class="race-result ${newLook() ? 'lanes' : ''}">${rows.map((row, i) => {
      if (i === 0 || better(rows[i - 1].res, row.res)) rank = i + 1;
      return `<li class="${row.me ? 'me' : ''} ${rank === 1 ? 'won' : ''}" style="--lane:${LANES[row.lane]}"><i>${rank}</i><b>${esc(row.name)}</b><span class="race-big">Floor ${row.res.floor}</span><small>${row.res.kills} kills · ${row.res.dead ? 'fell' : 'still standing'}</small></li>`;
    }).join('')}</ol>
    <p class="earned-line"><b>+${pay} Souls</b>${got.laurels ? `<b class="laurels">+${got.laurels} 🌿 ${got.laurels === 1 ? 'Laurel' : 'Laurels'}</b>` : ''}</p>
    ${levelResultHtml(got.level.before, got.level.after)}
    ${got.unlocked.map((u) => `<p class="race-prize-won">${u.emoji} <b>${esc(u.name)}</b> unlocked<small>A new ${u.what}. Find it in the Wardrobe.</small></p>`).join('')}
    <p class="fine">${got.next ? `🌿 ${got.total} Laurels · ${got.next.at - got.total} more for <b>${esc(got.next.name)}</b>` : `🌿 ${got.total} Laurels · every race prize is yours`}${got.laurels ? '' : r.kind === 'ghost' ? ' · beat the ghost to earn one' : ''}</p>
    <button class="btn primary" id="race-again">⚔️ Race again</button>
    <button class="btn" id="race-title">Title</button>`);
  if (newLook()) showShafts(r, mine, false);
  const again = r.kind;
  on('#race-again', () => {
    leaveRace();
    if (again === 'ghost') void startGhostRace();
    else void joinLobby();
  });
  on('#race-title', () => {
    leaveRace();
    host!.showTitle();
  });
  document.getElementById('race-rivals')?.remove();
}

/** Drop out of whatever race, room or lobby is open. */
export function leaveRace() {
  const r = race;
  race = null;
  dropPill();
  if (!r) return;
  window.clearTimeout(r.timer);
  for (const f of r.cleanup.splice(0)) f();
  // (everyone online stops being told I'm waiting)
  if (r.role === 'lobby' && r.phase === 'lobby' && host) sendLiveCall({ t: 'lobby', id: host.me().id, off: true });
  r.link?.leave();
  document.getElementById('race-rivals')?.remove();
}

/** A race link (?race=CODE), tidied out of the address bar. */
export function raceFromLink(): string | null {
  try {
    const u = new URL(location.href);
    if (!u.searchParams.has('race')) return null;
    const code = (u.searchParams.get('race') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    u.searchParams.delete('race');
    u.searchParams.delete('ref');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
    return code.length >= 4 && code !== LOBBY ? code : null;
  } catch {
    return null;
  }
}
