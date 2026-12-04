// Plans the edit of a clean take (scripts/tiktok/showcase.mjs with CLEAN=1) and lays its sound.
//
//   node scripts/promo/remotion/prep.mjs <take dir> [--no-deaths]
//
// Writes <take>/edit.json for the Remotion composition: for every frame of the finished video,
// which frame of the take it shows (fractional in slow motion: the two neighbours are blended),
// the camera (zoom and centre), the fade to black and the pixelation, and which clip it's in.
// Every frame of the footage is real play; the edit only reframes, slows and labels it.
//
// The sound follows the new timing: the take's marks are moved onto the edit's clock and handed
// to showcase-sound.mjs (CALM=1, the quiet score), and the mixed track is kept as <take>/mix.m4a.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const dir = process.argv[2];
const NO_DEATHS = process.argv.includes('--no-deaths');
const FPS = 30, W = 1920, H = 1080;
const marks = JSON.parse(readFileSync(`${dir}/marks.json`, 'utf8'));
const N = Math.round(marks.total * FPS);
const track = (f) => marks.track[Math.min(N - 1, Math.max(0, Math.floor(f)))] ?? {};

// ---- the clips, named from their words ----
const KINDS = [
  ['every day', 'title', ''], ['Bump into foes', 'fight', 'The Daily'], ['claim a relic', 'offer', 'Relics'], ['Soul Forge', 'forge', 'Soul Forge'],
  ['leaderboard', 'boards', 'Leaderboard'], ['Crypt Race', 'race', 'Crypt Race'], ['Every death', 'deaths', 'Every run ends'], ['Death himself', 'reaper', 'Floor 150+'],
  ['Horde', 'horde', 'Horde'], ['Night Shift', 'night', 'The Night Shift'], ['ultimate', 'ult', 'The Night Shift'], ['story', 'story', 'Story'],
  ['8 heroes', 'heroes', 'Heroes'], ['just for looks', 'wardrobe', 'Wardrobe'], ['own isle', 'isle', 'Your isle'],
];
const clips = [];
marks.cuts.forEach((c, i) => {
  const a = Math.round(c * FPS), b = i + 1 < marks.cuts.length ? Math.round(marks.cuts[i + 1] * FPS) : N;
  const cap = marks.caps[i];
  if (cap === null) { clips[clips.length - 1].parts.push([a, b]); return; } // (the four deaths share one caption)
  const k = cap === '' ? ['', 'end', ''] : KINDS.find(([w]) => cap.includes(w)) ?? ['', 'other', ''];
  // "<b>Horde:</b> hold one crypt…": the name goes up as the kicker, the rest stays the caption
  const lead = /^<b>([^<]+):<\/b>\s*/.exec(cap ?? '');
  clips.push({ key: k[1], kicker: k[2], caption: lead ? cap.slice(lead[0].length).replace(/^./, (m) => m.toUpperCase()) : cap, parts: [[a, b]] });
});
const plan = clips.filter((c) => !(NO_DEATHS && c.key === 'deaths'));

// ---- slow motion: the big moments, played slower (in take frames, from the clip's start) ----
const sfxIn = (name, a, b) => (marks.sfx ?? []).filter((s) => s.name === name && s.t * FPS >= a && s.t * FPS < b).map((s) => Math.round(s.t * FPS));
function zones(clip, a, b) {
  const z = [];
  if (clip.key === 'forge') for (const f of marks.fuses ?? []) z.push([Math.round(f * FPS) + 4, Math.round(f * FPS) + 34, 0.55]);
  if (clip.key === 'ult') z.push([a + 2, a + 40, 0.5]);
  if (clip.key === 'deaths') z.push([a + 3, a + 22, 0.42]);
  if (clip.key === 'fight' || clip.key === 'horde' || clip.key === 'race') {
    let last = -99;
    for (const t of sfxIn('crit', a, b)) if (t - last > 30 && t > a + 12 && t < b - 15) { z.push([t - 2, t + 10, 0.45]); last = t; }
  }
  return z.filter(([s, e]) => s >= a && e <= b);
}

// ---- the timeline: take frame for each output frame ----
const out = []; // { s, clip, part, k (frame within the clip), n (clip length) }
const forward = []; // take frame -> output frame, for moving the sounds
plan.forEach((clip, ci) => {
  const start = out.length;
  clip.parts.forEach(([a, b], pi) => {
    // the end card holds a little longer than the take's
    const z = zones(clip, a, b);
    const speedAt = (s) => (clip.key === 'end' ? 0.8 : (z.find(([zs, ze]) => s >= zs && s < ze)?.[2] ?? 1));
    for (let s = a; s < b; s += speedAt(s)) {
      forward[Math.floor(s)] ??= out.length;
      out.push({ s, clip: ci, part: pi });
    }
  });
  for (let i = start; i < out.length; i++) { out[i].k = i - start; out[i].n = out.length - start; }
  clip.outStart = start;
  clip.outEnd = out.length;
});
const T = out.length;
const toOut = (sec) => {
  const f = Math.floor(sec * FPS);
  for (let g = f; g < N; g++) if (forward[g] != null) return forward[g] / FPS;
  return null;
};

// ---- the camera, the fades and the pixelation ----
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const mid = (r) => (r ? [r[0] + r[2] / 2, r[1] + r[3] / 2] : null);
let cx = W / 2, cy = H / 2;
for (let i = 0; i < T; i++) {
  const f = out[i], clip = plan[f.clip], tr = track(f.s), k = f.k, n = f.n, p = k / Math.max(1, n - 1);
  let scale = 1, aim = [W / 2, H / 2], follow = 0.08;
  const board = mid(tr.board);
  switch (clip.key) {
    case 'title': scale = 1 + 0.06 * p; break;
    case 'fight': scale = 1 + 0.32 * ease(k / 36); aim = tr.hero && board ? [board[0] * 0.55 + tr.hero[0] * 0.45, board[1] * 0.55 + tr.hero[1] * 0.45] : board ?? aim; break;
    case 'offer': scale = 1 + 0.08 * ease(k / 40); aim = mid(tr.offer) ?? aim; follow = 0.05; break;
    case 'forge': {
      const fu = Math.round((marks.fuses?.[0] ?? 0) * FPS);
      const sinceFuse = f.s - fu;
      scale = sinceFuse < 0 ? 1.18 : sinceFuse < 40 ? 1.18 + 0.22 * ease(sinceFuse / 10) : 1.4 - 0.25 * ease((sinceFuse - 40) / 30);
      aim = tr.hero ?? board ?? aim;
      break;
    }
    case 'boards': scale = 1 + 0.14 * ease(k / 50); aim = mid(tr.row) ?? aim; follow = 0.04; break;
    case 'race': scale = 1.08; aim = board ?? aim; break;
    case 'deaths': {
      const local = out.slice(clip.outStart, i + 1).filter((o) => o.part === f.part).length - 1;
      scale = 1.15 + 0.4 * ease((local - 2) / 8);
      aim = tr.hero ?? board ?? aim;
      follow = 1;
      break;
    }
    case 'reaper': scale = 1.28; aim = tr.reaper && tr.hero ? [(tr.reaper[0] + tr.hero[0]) / 2, (tr.reaper[1] + tr.hero[1]) / 2] : board ?? aim; follow = 0.05; break;
    case 'horde': scale = 1.18; aim = tr.hero && board ? [board[0] * 0.6 + tr.hero[0] * 0.4, board[1] * 0.6 + tr.hero[1] * 0.4] : board ?? aim; break;
    case 'night': scale = 1 + 0.08 * p; break;
    case 'ult': scale = 1 + 0.22 * ease(k / 8) - 0.12 * ease((k - 40) / 30); break;
    case 'heroes': scale = 1.02; follow = 0.06; break;
    case 'wardrobe': scale = 1 + 0.16 * ease(k / 40); aim = mid(tr.ward) ?? aim; follow = 0.05; break;
    case 'story': case 'isle': scale = 1.04 + 0.06 * p; break;
    case 'end': scale = 1.06; break;
  }
  // over the board, sit it a little high, clear of the caption along the bottom
  if (['fight', 'forge', 'race', 'reaper', 'horde'].includes(clip.key)) aim = [aim[0], aim[1] + 50];
  // the first frame of a clip jumps there; after that the camera glides
  const a = k === 0 || follow === 1 ? 1 : follow;
  cx += (aim[0] - cx) * a;
  cy += (aim[1] - cy) * a;
  // never past the edge of the footage
  const hw = W / (2 * scale), hh = H / (2 * scale);
  cx = Math.min(W - hw, Math.max(hw, cx));
  cy = Math.min(H - hh, Math.max(hh, cy));
  f.cam = [+scale.toFixed(4), Math.round(cx * 10) / 10, Math.round(cy * 10) / 10];

  // black between clips (out over 7 frames, in over 10); the four deaths cut on a pixel burst
  const fromStart = k, toEnd = n - 1 - k;
  let dark = 0, pix = 1;
  if (clip.key !== 'end') {
    if (clip.outStart > 0 && plan[f.clip - 1]?.key !== 'end') dark = Math.max(dark, 1 - fromStart / 10);
    if (plan[f.clip + 1]?.key !== 'end') dark = Math.max(dark, 1 - toEnd / 7);
  }
  if (i < 16) { dark = Math.max(dark, 1 - i / 16); pix = Math.max(pix, Math.round(24 * (1 - i / 16)) || 1); }
  if (clip.key === 'deaths') {
    const local = out.slice(clip.outStart, i + 1).filter((o) => o.part === f.part).length - 1;
    const partLen = out.slice(clip.outStart, clip.outEnd).filter((o) => o.part === f.part).length;
    if (f.part > 0 && local < 6) pix = Math.max(pix, Math.round(16 * (1 - local / 6)) || 1);
    if (f.part < clip.parts.length - 1 && partLen - local < 5) pix = Math.max(pix, Math.round(16 * (1 - (partLen - local) / 5)) || 1);
  }
  if (clip.key === 'end') pix = Math.max(1, Math.round(1 + 13 * ease(k / 20)));
  f.dark = +Math.min(1, dark).toFixed(3);
  f.pix = pix;
}

const edit = {
  fps: FPS, width: W, height: H, frames: T,
  clips: plan.map((c) => ({ key: c.key, kicker: c.kicker, caption: c.caption, start: c.outStart, end: c.outEnd })),
  out: out.map((f) => ({ s: +f.s.toFixed(3), c: f.clip, k: f.k, cam: f.cam, d: f.dark, p: f.pix })),
};
writeFileSync(`${dir}/edit.json`, JSON.stringify(edit));
console.log(`edit: ${T} frames (${(T / FPS).toFixed(1)}s) from ${N} take frames, ${plan.length} clips: ${plan.map((c) => c.key).join(' ')}`);

// ---- the sound, on the edit's clock ----
const snd = `${dir}/sound`;
rmSync(snd, { recursive: true, force: true });
mkdirSync(`${snd}/frames`, { recursive: true });
for (let i = 0; i < T; i++) symlinkSync(resolve(dir, 'frames/00000.jpg'), `${snd}/frames/${String(i).padStart(5, '0')}.jpg`);
const moved = {
  cuts: plan.map((c) => c.outStart / FPS),
  fuses: (marks.fuses ?? []).map(toOut).filter((x) => x != null),
  ults: (marks.ults ?? []).map(toOut).filter((x) => x != null),
  end: (plan.find((c) => c.key === 'end')?.outStart ?? T) / FPS,
  total: T / FPS,
  sfx: (marks.sfx ?? []).map((s) => ({ ...s, t: toOut(s.t) })).filter((s) => s.t != null),
};
writeFileSync(`${snd}/marks.json`, JSON.stringify(moved));
execFileSync('node', ['scripts/tiktok/showcase-sound.mjs', snd, `${snd}/sound.mp4`], { stdio: 'inherit', env: { ...process.env, CALM: '1' } });
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${snd}/sound.mp4`, '-vn', '-c:a', 'copy', `${dir}/mix.m4a`]);
console.log(`sound: ${dir}/mix.m4a`);
