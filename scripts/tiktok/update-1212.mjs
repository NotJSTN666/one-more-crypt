// The Dec 12 update Short ("They walk through walls now"): one take, recorded in edit order, each
// beat exactly its length, so frame N of the take is frame N of the finished video. No words and no
// address here: out/shorts-2026-12-12/update/edit.html draws those over the frames.
//   1. a Phasing elite walks through a wall (floor 64)       54 frames
//   2. floors 61, 70 and 80, a hit on each                   48
//   3. Miasma: one hit splashes every other foe              48
//   4. the Endless board, ▶ tapped                           48
//   5. the replay at 4x, the floor slider                    48
//   6. the replay paused on a relic pick                     48
//   7. the results: the level bar fills, level up            54
//   8. the Crypt Hall's Levels road                          42
//   9. (end card: held frames for the compositor)            48
//
//   node scripts/tiktok/update-1212.mjs <out dir> <replay.json>
//   ONLY=miasma node scripts/tiktok/update-1212.mjs <out dir> <replay.json>   (beat 3 alone, to splice in)
//
// <replay.json> is { seed, log, floor, turns, kills, hero }: an honest bot run (nothing changed
// mid-run), so the replay player can rebuild it from the seed and the inputs. The board around it
// uses made-up names. Needs the dev server pointed at a stand-in server:
//   VITE_SUPABASE_URL=https://test.supabase.co VITE_SUPABASE_ANON_KEY=test npx vite --port 5199
// Writes <out>/frames/*.jpg at 30 a second and <out>/marks.json for trailer-sound.mjs.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const BROWSER = existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {};
const OUT = process.argv[2];
const REPLAY = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const FPS = 30;
const PAGE = 'http://localhost:5199/';
const ONLY = process.env.ONLY ?? '';
rmSync(`${OUT}/frames`, { recursive: true, force: true });
mkdirSync(`${OUT}/frames`, { recursive: true });

const b = await chromium.launch(BROWSER);
const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });

// ---- the stand-in server: made-up players; row 1 is the bot's run ----
const NAMES = ['Nightgrave', 'Hollowmoth', 'PyreQueen', 'Rimewalker', 'Ashfern', 'Mossbell', 'Tallowtom', 'Sablecat'];
const EARNED = [31000, 12500, 6200, 4600, 2100, 900, 450, 120];
const HEROES = [REPLAY.hero, 'rogue', 'mage', 'paladin', 'ranger', 'necro', 'barbarian', 'knight'];
const STYLES = [['starless', 'starfall'], ['reaper', 'shadow'], ['pyre', 'flame'], ['wisp', 'frost'], ['blood', 'drip'], ['moss', ''], ['gold', 'gilded'], ['hex', 'haunted']];
const row = (i) => {
  const floor = i === 0 ? REPLAY.floor : Math.max(5, Math.round(REPLAY.floor * (1 - 0.09 * i)));
  return {
    user_id: `00000000-0000-0000-0000-00000000000${i}`, name: NAMES[i], floor, kills: i === 0 ? REPLAY.kills : floor * 8, turns: i === 0 ? REPLAY.turns : floor * 15,
    relics: '', killed_by: 'Death', rank: i + 1, title: i === 1 ? 'level:50' : null, earned: EARNED[i], hero: HEROES[i], seconds: 900 + i * 60,
    outfit_look: '', outfit_head: '', outfit_aura: '',
  };
};
await ctx.route('**/test.supabase.co/**', async (r) => {
  const url = decodeURIComponent(r.request().url());
  const json = (body, headers = {}) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-expose-headers': 'content-range', ...headers } });
  if (url.includes('/rpc/replay_run')) return json({ seed: REPLAY.seed, log: REPLAY.log });
  if (url.includes('endless_board') || url.includes('leaderboard_endless')) {
    if (url.includes('user_id=eq')) return json(null);
    const rows = NAMES.map((_, i) => row(i));
    return json(rows, { 'content-range': `0-${rows.length - 1}/${rows.length}` });
  }
  if (url.includes('/rest/v1/profiles') && url.includes('style')) {
    const m = /name=in\.\(([^)]*)\)/.exec(url);
    const names = m ? m[1].split(',').map((n) => n.replace(/^"|"$/g, '')) : [];
    return json(names.map((name) => ({ name, style: NAMES.includes(name) ? { ink: STYLES[NAMES.indexOf(name)][0], fx: STYLES[NAMES.indexOf(name)][1] } : null })));
  }
  if (url.includes('/auth/v1/')) return r.fulfill({ status: 400, contentType: 'application/json', body: '{}' });
  return json([]);
});

const p = await ctx.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(String(e)));
await p.addInitScript({ path: new URL('./shim.js', import.meta.url).pathname });
for (let i = 0; i < 40; i++) {
  try {
    await p.goto(PAGE);
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 500));
  }
}
/** A returning player: tutorial done, news read, every achievement earned (no pop-ups), all heroes. */
const seed = (earned) => p.evaluate(async (earned) => {
  const { ACHIEVEMENTS } = await import('/src/content.ts');
  localStorage.clear();
  localStorage.setItem('cryptfall:v1', JSON.stringify({ seenLogin: true, seenOnlineLogin: true, tutorialDone: true, name: 'Gravekeeper', totals: { runs: 40, kills: 900, bestDaily: 212 }, bestEndless: 212 }));
  for (const [k, v] of [['omc:news-read-day', '2099-01-01'], ['omc:news', 'story-act1'], ['omc:news-bell', '1'], ['omc:ns-intro', '1'], ['omc:news-midwinter-2026', '1'], ['omc:delve-clip', '1']]) localStorage.setItem(k, v);
  localStorage.setItem('wardenfall:meta', JSON.stringify({ gifts: ['keepersfavour'],
    heroes: ['knight', 'rogue', 'necro', 'paladin', 'ranger', 'mage', 'barbarian', 'bellringer'], hero: 'knight', souls: 4200, earned,
    achievements: Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, 1])), dailyTotal: 18, deepest: 212, streak: { best: 9, count: 3, last: 0 },
    welcome: { claimed: 7, last: 0 },
  }));
}, earned);

const HIDE = '#tip, #relic-bar, #toast, .back-top, .install-bar, .tester-ask, .invite-ask, #theme-fx, #sound-hint, .screen-tip { display: none !important; }';
/** Load the game afresh and take hold of its clock. */
const stage = async () => {
  await p.goto(PAGE);
  await p.waitForTimeout(2500);
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => window.__freeze());
  await p.addStyleTag({ content: HIDE });
};

// ---- the clock: game time and CSS animations both move one frame at a time ----
const STEP = 1000 / FPS;
const tick = async (n = 1) => {
  for (let i = 0; i < n; i++) {
    await p.evaluate((dt) => {
      window.__advance(dt);
      for (const a of document.getAnimations()) {
        if (!a.__v) { a.pause(); a.__v = 1; }
        const end = a.effect?.getComputedTiming?.().endTime;
        const ct = (a.currentTime || 0) + dt;
        if (Number.isFinite(end) && ct >= end) a.finish(); else a.currentTime = ct;
      }
    }, STEP);
  }
};
const click = (sel) => p.evaluate((s) => document.querySelector(s)?.click(), sel);
const has = (sel) => p.evaluate((s) => !!document.querySelector(s), sel);
const press = async (sel) => {
  for (let i = 0; i < 300; i++) {
    if (await has(sel)) return click(sel);
    await tick(2);
    await p.waitForTimeout(20);
  }
  throw new Error(`never found ${sel}`);
};
const sure = async (fn, what, arg) => {
  for (let i = 0; i < 400; i++) {
    if (await p.evaluate(fn, arg)) return;
    await tick(2);
    await p.waitForTimeout(20);
  }
  await p.screenshot({ path: `${OUT}/stuck.png` }).catch(() => {});
  throw new Error(`the game never reached ${what}`);
};

let frame = 0;
const marks = { beats: [], focus: [], floors: [] };
const shot = async () => {
  await p.evaluate((rec) => { window.__rec = rec; }, frame / FPS);
  await tick();
  await p.screenshot({ path: `${OUT}/frames/${String(frame++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
};
/** Start a beat: note where it starts and where (in page pixels) the compositor should zoom. */
const beat = (focusY) => { marks.beats.push(frame / FPS); marks.focus.push(focusY); };

// ---- the sound: every effect the game asks for, noted with its time ----
const sounds = [];
const hookSfx = () => p.evaluate(() => {
  const sfx = window.omcSfx;
  window.__sfx = [];
  for (const name of Object.keys(sfx)) {
    const real = sfx[name];
    if (typeof real !== 'function' || real.__hooked) continue;
    const f = (...args) => { window.__sfx.push({ name, args, t: window.__rec ?? 0 }); return real(...args); };
    f.__hooked = true;
    sfx[name] = f;
  }
});
const keepSfx = async () => sounds.push(...(await p.evaluate(() => window.__sfx?.splice(0) ?? [])));

// ---- the run helpers ----
const guard = () => p.evaluate(() => {
  const g = window.cryptfall?.game;
  if (!g) return;
  g.player.maxHp = Math.max(g.player.maxHp, 3000);
  g.player.hp = g.player.maxHp;
  g.abyssDamage = () => 0;
  if (g.reaperIn < 60) g.reaperIn = 99;
  if (g.reaper && !g.reaper.waiting) g.reaper = null;
});
const botDir = () => p.evaluate(() => {
  const g = window.cryptfall?.game;
  if (!g || g.phase !== 'play') return null;
  const W = 7, H = 7, P = g.player, key = (x, y) => y * W + x;
  const foes = g.enemies.filter((e) => !e.dead && !e.ally);
  if (!foes.length) return null;
  const tset = new Set(foes.map((e) => key(e.x, e.y)));
  const start = key(P.x, P.y), prev = new Map([[start, -1]]), q = [[P.x, P.y]];
  while (q.length) {
    const [x, y] = q.shift();
    const k = key(x, y);
    if (tset.has(k) && k !== start) {
      let c = k;
      while (prev.get(c) !== start) c = prev.get(c);
      return [(c % W) - P.x, Math.floor(c / W) - P.y];
    }
    if (tset.has(k) && k !== start) continue;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const nk = key(nx, ny);
      if (prev.has(nk) || g.isWall(nx, ny) || g.isLava?.(nx, ny)) continue;
      prev.set(nk, k);
      q.push([nx, ny]);
    }
  }
  return null;
});
const KEY = { '0,-1': 'ArrowUp', '1,0': 'ArrowRight', '0,1': 'ArrowDown', '-1,0': 'ArrowLeft' };
/** Start an Endless run (from the title), off camera. */
const startEndless = async () => {
  await press('#delve'); await tick(40);
  await p.evaluate(() => { window.__was = window.cryptfall.game; });
  await press('#endless'); await tick(60);
  await press('.hero-card.selected');
  await tick(120);
  await sure(() => { const g = window.cryptfall.game; return g !== window.__was && g.phase === 'play' && document.querySelector('#overlay')?.hidden; }, 'the Endless run to start');
};
const toFloor = (f) => p.evaluate((f) => {
  const g = window.cryptfall.game, r = window.cryptfall.renderer;
  g.enterFloor(f);
  window.cryptfall.act(0, 0);
  // (no zone cut or zone banner: this cut is about the foes, and the words go on top)
  r.zoneTrans = null; r.bannerText = null; r.bannerQueue = [];
}, f);
/** The board's top edge and tile size on the page, for zooming on a tile. */
const tileY = (y) => p.evaluate((y) => { const c = document.querySelector('#board'); const r = c.getBoundingClientRect(); return r.top + (y + 0.5) * (r.height / 7); }, y);

// ============ the replay's board first (off camera, nothing to film yet) ============
await seed(27370);
await stage();
await hookSfx();

if (!ONLY) {
// ============ 1. Phasing: through the wall ============
await startEndless();
await hookSfx();
await toFloor(64);
await guard();
const lane = await p.evaluate(() => {
  const g = window.cryptfall.game;
  const free = (x, y) => x >= 0 && y >= 0 && x < 7 && y < 7 && !g.isWall(x, y) && !g.isLava?.(x, y) && !g.isWater?.(x, y) && !g.spikes?.[y * 7 + x] && !(g.stairs && g.stairs.x === x && g.stairs.y === y);
  g.enemies = [];
  g.stairsOpen = false;
  // hero, an open tile, a wall, then open floor beyond it: in a row or a column, middle of the board first
  const order = [[3, 3], [3, 2], [3, 4], [2, 3], [4, 3], [2, 2], [4, 4], [2, 4], [4, 2], [1, 3], [5, 3], [3, 1], [3, 5]];
  for (const [x, y] of [...order, ...Array.from({ length: 49 }, (_, i) => [i % 7, Math.floor(i / 7)])]) {
    if (!free(x, y)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
      if (free(x + dx, y + dy) && g.isWall(x + 2 * dx, y + 2 * dy) && free(x + 3 * dx, y + 3 * dy)) {
        g.player.x = x; g.player.y = y;
        // (a Brute rests between steps, so it stands inside the wall for a moment)
        const e = g.makeEnemy('brute', x + 3 * dx, y + 3 * dy);
        e.elite = 'phasing';
        e.hp = e.maxHp = 400;
        e.rest = 0;
        return { x, y, dx, dy, wy: y + 2 * dy };
      }
    }
  }
  return null;
});
if (!lane) throw new Error('no wall to walk through on floor 64');
await p.evaluate(() => { const g = window.cryptfall.game; const e = g.enemies[0]; if (e) e.asleep = false; });
// (let the floor's opening words fade first)
await tick(60);
beat(await tileY(lane.wy));
{
  // wait: the brute steps into the wall, rests there, then steps out next to the hero, who strikes it
  for (let i = 0; i < 54; i++) {
    if (i === 4 || i === 18 || i === 32 || i === 44) {
      const next = await p.evaluate(() => { const g = window.cryptfall.game, P = g.player, e = g.enemies.find((x) => !x.dead); return e && Math.abs(e.x - P.x) + Math.abs(e.y - P.y) === 1 ? [e.x - P.x, e.y - P.y] : null; });
      await p.keyboard.press(next ? KEY[next.join(',')] : ' ');
    }
    await shot();
  }
}

// ============ 2. tougher every floor ============
// (no boss floors, every 5th: their names would cover the board; and all in the Burning Depths, lit)
for (const f of [62, 71, 78]) {
  await guard();
  await toFloor(f);
  // a foe right next to the hero, so a hit lands inside the cut
  await p.evaluate(() => {
    const g = window.cryptfall.game, P = g.player;
    const foes = g.enemies.filter((e) => !e.dead && !e.ally);
    const near = foes.find((e) => Math.abs(e.x - P.x) + Math.abs(e.y - P.y) === 1);
    if (near || !foes.length) return;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = P.x + dx, y = P.y + dy;
      if (x >= 0 && y >= 0 && x < 7 && y < 7 && !g.isWall(x, y) && !g.isLava?.(x, y) && !g.enemies.some((e) => !e.dead && e.x === x && e.y === y)) { foes[0].x = x; foes[0].y = y; foes[0].asleep = false; return; }
    }
  });
  await tick(2);
  marks.floors.push({ t: frame / FPS, floor: f });
  beat(await p.evaluate(() => { const r = document.querySelector('#board').getBoundingClientRect(); return r.top + r.height / 2; }));
  for (let i = 0; i < 16; i++) {
    if (i === 2 || i === 10) {
      const d = await botDir();
      await p.keyboard.press(d ? KEY[d.join(',')] : ' ');
    }
    await shot();
  }
}

}

// ============ 3. Miasma ============
if (ONLY) {
  await startEndless();
  await hookSfx();
  await guard();
}
await toFloor(66);
await guard();
await tick(60);
const ring = await p.evaluate(() => {
  const g = window.cryptfall.game, P = g.player;
  // big hits, so the share every other foe takes reads at a glance (4 copies: a fifth of each blow)
  g.relics = { ...g.relics, miasma: 4, whetstone: 55 };
  for (const e of g.enemies) e.dead = true;
  g.enemies = [];
  const free = (x, y) => x >= 0 && y >= 0 && x < 7 && y < 7 && !(x === P.x && y === P.y) && !g.isWall(x, y) && !g.isLava?.(x, y) && !g.isWater?.(x, y) && !(g.stairs && x === g.stairs.x && y === g.stairs.y);
  // all of it in the board's lower rows: the words cover the top two
  for (const [x, y] of [[3, 4], [2, 4], [4, 4], [3, 5]]) if (free(x, y) || (x === P.x && y === P.y)) { P.x = x; P.y = y; break; }
  const near = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([dx, dy]) => [P.x + dx, P.y + dy]).find(([x, y]) => free(x, y));
  // the rest spread out, none next to the hero, so only the one in front is struck
  const far = [[-2, 0], [2, 0], [-2, 2], [2, 2], [0, 2], [-3, 1], [3, 1], [-2, -1], [2, -1], [-1, 2], [1, 2], [-3, -1], [3, -1]]
    .map(([dx, dy]) => [P.x + dx, P.y + dy]).filter(([x, y]) => y >= 3 && free(x, y)).slice(0, 5);
  const kinds = ['ghoul', 'brute', 'archer', 'wraith', 'imp', 'bat'];
  [near, ...far].filter(Boolean).forEach(([x, y], i) => {
    const e = g.makeEnemy(kinds[i % kinds.length], x, y);
    e.asleep = false;
    e.elite = null;
    e.hp = e.maxHp = 5000;
    // (makeEnemy puts it on the board already)
  });
  g.stairsOpen = false;
  // (the foes stay put for the shot: nothing hits back)
  g.enemyAct = () => {};
  return near ? { dx: near[0] - P.x, dy: near[1] - P.y, py: P.y, n: far.length } : { dx: 0, dy: 0, py: P.y, n: far.length };
});
console.log('miasma: foes besides the target', ring.n);
await p.evaluate(() => window.cryptfall.renderer.consume?.(window.cryptfall.game.events.splice(0)));
await tick(4);
beat(await tileY(ring.py));
for (let i = 0; i < 48; i++) {
  if ((i === 4 || i === 20 || i === 36) && (ring.dx || ring.dy)) await p.keyboard.press(KEY[`${ring.dx},${ring.dy}`]);
  await shot();
}
await keepSfx();
if (ONLY) {
  marks.sfx = sounds;
  marks.total = frame / FPS;
  writeFileSync(`${OUT}/marks.json`, JSON.stringify(marks));
  console.log(JSON.stringify({ frames: frame, focus: marks.focus }), errs.length ? `errors: ${errs.slice(0, 3).join(' | ')}` : '');
  await b.close();
  process.exit(0);
}

// ============ 4. the board, ▶ ============
await stage();
await hookSfx();
await press('#leaderboard');
await tick(20);
await press('#overlay [data-tab="endless"]');
await sure(() => !!document.querySelector('.watch-btn'), 'the board');
await tick(20);
beat(await p.evaluate(() => document.querySelector('.watch-btn').getBoundingClientRect().top + 14));
for (let i = 0; i < 48; i++) {
  if (i === 24) await click('.watch-btn');
  await shot();
}

// ============ 5. replay: 4x and the slider ============
await sure(() => !!document.getElementById('rp-canvas'), 'the replay player');
beat(await p.evaluate(() => { const r = document.getElementById('rp-canvas').getBoundingClientRect(); return r.top + r.height / 2; }));
for (let i = 0; i < 48; i++) {
  if (i === 4) await click('[data-speed="4"]');
  if (i === 30) {
    await p.evaluate((target) => {
      const s = document.getElementById('rp-scrub');
      if (s.disabled) return;
      s.value = String(Math.min(Number(s.max), target));
      s.dispatchEvent(new Event('input', { bubbles: true }));
      s.dispatchEvent(new Event('change', { bubbles: true }));
    }, Math.max(2, Math.round(REPLAY.floor * 0.6)));
  }
  await shot();
}

// ============ 6. replay: the pick ============
// play on (off camera) until the next offer is up, then pause on it
await sure(() => !document.getElementById('rp-offer').hidden, 'a relic offer in the replay');
await click('#rp-play');
await tick(3);
beat(await p.evaluate(() => { const el = document.querySelector('#rp-offer .selected') || document.getElementById('rp-offer'); const r = el.getBoundingClientRect(); return r.top + r.height / 2; }));
for (let i = 0; i < 48; i++) await shot();
await keepSfx();

// ============ 7. level up ============
await seed(27370);
await stage();
await hookSfx();
await startEndless();
await hookSfx();
await toFloor(4);
await p.evaluate(() => {
  const g = window.cryptfall.game;
  g.player.maxHp = 10; g.player.hp = 1;
  g.reaperIn = 0;
});
for (let i = 0; i < 300; i++) {
  const dead = await p.evaluate(() => { const g = window.cryptfall.game; if (g.phase === 'dead') return true; g.player.hp = 1; if (g.phase === 'choose') window.cryptfall.pickRelic(0); else window.cryptfall.act(0, 0); return g.phase === 'dead'; });
  if (dead) break;
  await tick(3);
}
await sure(() => !!document.querySelector('.level-bar'), 'the level bar on the results');
await p.evaluate(() => {
  const bar = document.querySelector('.level-bar');
  const ov = document.getElementById('overlay');
  const r = bar.getBoundingClientRect();
  ov.scrollTop += r.top + r.height / 2 - innerHeight * 0.42;
  // run the bar's animations again from the start, now that it's in view
  for (const a of bar.getAnimations({ subtree: true })) { a.currentTime = 0; a.__v = 0; }
});
await tick(1);
const levelText = await p.evaluate(() => document.querySelector('.lv-up span')?.textContent ?? '(no level up)');
beat(await p.evaluate(() => { const r = document.querySelector('.level-bar').getBoundingClientRect(); return r.top + r.height / 2; }));
for (let i = 0; i < 54; i++) await shot();
await keepSfx();

// ============ 8. the Levels road ============
await press('#hall');
await tick(30);
await p.evaluate(() => { const t = [...document.querySelectorAll('#overlay [data-tab]')].find((b) => /levels/i.test(b.dataset.tab)); t?.click(); });
await tick(20);
const road = await p.evaluate(() => {
  const ov = document.getElementById('overlay');
  const steps = [...document.querySelectorAll('.lv-step')];
  const at = steps.find((s) => s.classList.contains('next')) || steps[Math.min(10, steps.length - 1)];
  if (!at) return null;
  const start = ov.scrollTop + at.getBoundingClientRect().top - innerHeight * 0.55;
  ov.scrollTop = Math.max(0, start);
  return { from: ov.scrollTop, by: Math.round(innerHeight * 0.35) };
});
beat(320);
for (let i = 0; i < 42; i++) {
  if (road) await p.evaluate(([from, by, u]) => { document.getElementById('overlay').scrollTop = from + by * (1 - (1 - u) ** 2); }, [road.from, road.by, i / 41]);
  await shot();
}
await keepSfx();

// ============ 9. the end card (drawn by the compositor) ============
marks.end = frame / FPS;
beat(320);
for (let i = 0; i < 48; i++) await shot();
marks.total = frame / FPS;
marks.fps = FPS;
marks.levelUp = levelText;
await keepSfx();
marks.sfx = sounds;
writeFileSync(`${OUT}/marks.json`, JSON.stringify(marks));
console.log(JSON.stringify({ frames: frame, total: marks.total, beats: marks.beats, levelUp: levelText, sounds: sounds.length }), errs.length ? `errors: ${errs.slice(0, 3).join(' | ')}` : '');
await b.close();
