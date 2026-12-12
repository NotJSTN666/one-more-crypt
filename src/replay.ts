// Watching a leaderboard run: the board drawn by the normal renderer, the run's own inputs played
// back at a chosen speed, with pause, step, a floor scrubber, and each relic offer shown with the
// pick lit up. Everything is rebuilt from the seed and the input log; nothing new is stored.
import { FEATURES, HERO_BY_ID, type HeroId } from './content';
import { BOON_BY_ID, Game, type Mode } from './game';
import { Renderer } from './render';
import { boonIcon, relicIcon } from './relic-icons';
import { esc, overlay, showOverlay } from './ui';
import { auraClass } from './aura';
import { levelBadgeHtml } from './levels-ui';
import { HEAD_BY_ID, LOOK_BY_ID, rankFor } from './progression';
import { heroPortrait } from './hero';

export interface ReplayInfo {
  mode: Mode;
  seed: number;
  dailyNo: number;
  log: string;
  /** Who played it, and how they look on the boards. */
  name: string;
  earned?: number | null;
  hero?: string | null;
  look?: string | null;
  head?: string | null;
  aura?: string | null;
  /** What the board calls it: "Daily #59", "Endless", "Horde #59". */
  label: string;
}

/** Milliseconds between inputs at 1x. */
const STEP_MS = 190;
/** How long a relic offer stays up, pick lit, at 1x. */
const OFFER_MS = 1400;
const SPEEDS = [0.5, 1, 2, 4];

/** Where each floor's inputs begin, and how the run ended, from one pass through the log. */
interface RunMap {
  starts: Record<number, number>;
  last: number;
  killedBy: string;
  won: boolean;
}

/** Plays the whole log once without drawing, a slice at a time so a long run doesn't freeze the page. */
async function mapRun(make: () => Game, inputs: string, progress: (floor: number) => void): Promise<RunMap> {
  const g = make();
  const starts: Record<number, number> = { [g.floor]: 0 };
  for (let i = 0; i < inputs.length; i++) {
    if (g.phase === 'dead') break;
    const before = g.floor;
    g.applyInput(inputs[i]);
    g.events.length = 0;
    if (g.floor !== before && starts[g.floor] === undefined) starts[g.floor] = i + 1;
    if (i % 400 === 399) {
      progress(g.floor);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  return { starts, last: g.floor, killedBy: g.killedBy, won: g.phase === 'won' };
}

export function replayHtml(info: ReplayInfo): string {
  const hero = (HERO_BY_ID[info.hero as HeroId] ? info.hero : 'knight') as HeroId;
  const aura = auraClass(info.aura ?? null);
  return `
    <button class="back-top" id="back-top" aria-label="Back">← Back</button>
    <div class="replay-head">
      <img class="board-hero ${aura.cls}" style="${aura.style}" src="${heroPortrait(hero, {}, [], 3, info.look && LOOK_BY_ID[info.look] ? info.look : '', info.head && HEAD_BY_ID[info.head] ? info.head : '')}" alt="" width="36" height="36" />
      <span class="who"><span data-pname="${esc(info.name)}" style="color:${rankFor(Number(info.earned) || 0).color}">${esc(info.name)}</span>${levelBadgeHtml(info.earned)}</span>
      <small>${esc(HERO_BY_ID[hero].name)} · ${esc(info.label)} · <span id="rp-floor">floor 1</span></small>
    </div>
    <div class="replay-board"><canvas id="rp-canvas"></canvas><div class="replay-offer" id="rp-offer" hidden></div><p class="replay-note" id="rp-note" hidden></p></div>
    <div class="replay-bar">
      <button class="btn small" id="rp-play" aria-label="Pause">⏸</button>
      <button class="btn small" id="rp-step" aria-label="Step forward">⏭</button>
      <span class="replay-speeds" role="group" aria-label="Speed">${SPEEDS.map((s) => `<button data-speed="${s}" aria-pressed="${s === 1}">${s}x</button>`).join('')}</span>
    </div>
    <label class="replay-scrub"><span id="rp-scrub-n">Floor 1</span><input type="range" id="rp-scrub" min="1" max="1" value="1" disabled /></label>
    <p class="fine" id="rp-end">Rebuilding the run…</p>
    <button class="btn primary" id="rp-back">Back to the board</button>`;
}

/** Opens the player on a run. `paint` dresses the name in its name style once it's on the page. */
export function showReplay(info: ReplayInfo, back: () => void, paint: (root: ParentNode) => void = () => undefined) {
  showOverlay('replay', replayHtml(info));
  const panel = overlay.querySelector<HTMLElement>('.panel')!;
  paint(panel);
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const canvas = $<HTMLCanvasElement>('rp-canvas');
  const renderer = new Renderer(canvas);
  renderer.outfit = { look: info.look ?? '', head: info.head ?? '', aura: info.aura ?? '' };
  const { config, inputs } = Game.parseLog(info.log, info.mode);
  const make = () => new Game(info.mode, info.seed, info.dailyNo, config);

  let game = make();
  let at = 0;
  let speed = 1;
  let paused = false;
  let nextAt = performance.now() + 600;
  let offerUp = false;
  let map: RunMap | null = null;
  let last = performance.now();
  let ended = false;
  renderer.setGame(game);
  renderer.consume(game.events.splice(0));

  const fit = () => renderer.resize(Math.min(panel.clientWidth - 8, 520, window.innerHeight * 0.55));
  fit();
  window.addEventListener('resize', fit);

  const note = (text: string) => {
    const el = $('rp-note');
    el.textContent = text;
    el.hidden = !text;
  };

  /** The offer on screen with the run's pick lit up. */
  const showOffer = (pick: string) => {
    const o = game.offer;
    if (!o) return;
    const chosen = pick === 'r' ? -1 : Number(pick);
    const cards = [
      ...o.relics.map((r, i) => ({ name: r.name, html: `<button class="${r.rarity}${chosen === i ? ' selected' : ''}" tabindex="-1"><span class="emoji">${relicIcon(r.id, r.emoji)}</span><span><span class="name">${esc(r.name)}</span><span class="tag">${r.rarity.toUpperCase()}</span></span></button>` })),
      ...o.boons.map((id, k) => ({ name: BOON_BY_ID[id].name, html: `<button class="boon${chosen === o.relics.length + k ? ' selected' : ''}" tabindex="-1"><span class="emoji">${boonIcon(id, BOON_BY_ID[id].emoji)}</span><span><span class="name">${esc(BOON_BY_ID[id].name)}</span><span class="tag">ABYSS BOON</span></span></button>` })),
    ].sort((a, b) => a.name.localeCompare(b.name));
    const el = $('rp-offer');
    el.innerHTML = `<p>${pick === 'q' ? 'Rerolled the offer' : pick === 'r' ? `Rested instead (+${o.restHeal} HP)` : 'Picked'}</p><div class="offer">${cards.map((c) => c.html).join('')}</div>`;
    el.hidden = false;
    offerUp = true;
  };
  const hideOffer = () => {
    $('rp-offer').hidden = true;
    offerUp = false;
  };

  const scrubLabel = (f: number) => ($('rp-scrub-n').textContent = map ? `Floor ${f} of ${map.last}` : `Floor ${f}`);
  /** How the run ends, in one line. */
  const endLine = (m: RunMap) => (m.won ? `Cleared on floor ${m.last}.` : m.killedBy ? `Ends on floor ${m.last}, to ${m.killedBy}.` : `Ends on floor ${m.last}.`);

  const status = () => {
    $('rp-floor').textContent = `floor ${game.floor} · ${game.player.hp}/${game.player.maxHp} HP`;
    scrubLabel(game.floor);
    const scrub = $<HTMLInputElement>('rp-scrub');
    if (document.activeElement !== scrub) scrub.value = String(game.floor);
  };

  const finish = () => {
    if (ended) return;
    ended = true;
    const end = $('rp-end');
    end.textContent = game.phase === 'won' ? `Cleared on floor ${game.floor}.` : game.phase === 'dead' ? (game.killedBy ? `Fell on floor ${game.floor} to ${game.killedBy}.` : `Fell on floor ${game.floor}.`) : `The run stops here, on floor ${game.floor}.`;
    $('rp-play').textContent = '↺';
    $('rp-play').setAttribute('aria-label', 'Watch again');
  };

  /** One input played, with what the board should show for it. */
  const advance = (draw = true) => {
    if (at >= inputs.length || game.phase === 'dead') return finish();
    const ch = inputs[at];
    if (game.phase === 'choose' && game.offer && !offerUp && draw) {
      showOffer(ch);
      return OFFER_MS;
    }
    if (game.phase === 'event' && game.feature && draw) note(`${FEATURES[game.feature.kind]?.name ?? 'Shrine'}: ${ch === 'a' ? 'taken' : ch === 'x' ? 'left' : 'used'}`);
    else note('');
    hideOffer();
    game.applyInput(ch);
    at++;
    if (draw) renderer.consume(game.events.splice(0));
    else game.events.length = 0;
    status();
    if (at >= inputs.length || (game.phase as string) === 'dead') finish();
    return STEP_MS;
  };

  /** Jump to the start of a floor: replayed from the top without drawing. */
  const jump = (floor: number) => {
    if (!map) return;
    const to = map.starts[floor] ?? 0;
    game = make();
    at = 0;
    while (at < to && game.phase !== 'dead') {
      game.applyInput(inputs[at++]);
      game.events.length = 0;
    }
    renderer.setGame(game);
    hideOffer();
    note('');
    ended = false;
    $('rp-end').textContent = endLine(map);
    setPlay(paused);
    status();
    nextAt = performance.now() + 300;
  };

  const setPlay = (p: boolean) => {
    paused = p;
    const b = $('rp-play');
    b.textContent = p ? '▶' : '⏸';
    b.setAttribute('aria-label', p ? 'Play' : 'Pause');
  };

  const frame = (now: number) => {
    if (overlay.dataset.screen !== 'replay' || !canvas.isConnected) {
      window.removeEventListener('resize', fit);
      window.removeEventListener('keydown', keys);
      return;
    }
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused && !ended && now >= nextAt) {
      const wait = advance();
      nextAt = now + (wait ?? STEP_MS) / speed;
    }
    renderer.frame(dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  const keys = (e: KeyboardEvent) => {
    if (overlay.dataset.screen !== 'replay') return;
    if (e.key === ' ') {
      e.preventDefault();
      $('rp-play').click();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      $('rp-step').click();
    }
  };
  window.addEventListener('keydown', keys);

  $('rp-play').addEventListener('click', () => {
    if (ended) return jump(Math.min(...Object.keys(map?.starts ?? { 1: 0 }).map(Number)));
    setPlay(!paused);
  });
  $('rp-step').addEventListener('click', () => {
    setPlay(true);
    advance();
  });
  panel.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) =>
    b.addEventListener('click', () => {
      speed = Number(b.dataset.speed) || 1;
      panel.querySelectorAll('[data-speed]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }),
  );
  const scrub = $<HTMLInputElement>('rp-scrub');
  scrub.addEventListener('input', () => scrubLabel(Number(scrub.value)));
  scrub.addEventListener('change', () => jump(Number(scrub.value)));
  $('rp-back').addEventListener('click', back);
  $('back-top').addEventListener('click', back);

  void mapRun(make, inputs, (f) => {
    const end = document.getElementById('rp-end');
    if (end && !map) end.textContent = `Rebuilding the run… floor ${f}`;
  }).then((m) => {
    map = m;
    if (!canvas.isConnected) return;
    const floors = Object.keys(m.starts).map(Number);
    scrub.min = String(Math.min(...floors));
    scrub.max = String(m.last);
    scrub.disabled = m.last <= Math.min(...floors);
    scrubLabel(game.floor);
    if (!ended) $('rp-end').textContent = endLine(m);
  });
}
