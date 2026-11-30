// Yesterday's Daily as a TikTok: every run together on floor 1, where everyone fell, the top five
// and the longest streaks, then the end card (scripts/recap/recap.html draws it).
//
//   node scripts/recap/make-recap.mjs <dir with data.json> [music.wav]
//
// data.json: { daily, date, deepLog, runs: [[name, floor, ranger outfit|null, ink, first inputs]...]
// sorted deepest first, streaks: [[name, days, outfit]...] }. Writes <dir>/recap.mp4 (and
// recap-no-music.mp4, which keeps no sound at all). Needs the dev server on port 5199. SAMPLE=1 writes a few stills only.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const BROWSER = existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {};
const dir = process.argv[2];
const music = process.argv[3];
const data = JSON.parse(readFileSync(`${dir}/data.json`, 'utf8'));
const frames = `${dir}/frames`;
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
const b = await chromium.launch(BROWSER);
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
p.on('pageerror', (e) => console.error('page error:', e.message));
await p.addInitScript((d) => { window.DATA = d; }, data);
await p.goto('http://localhost:5199/scripts/recap/recap.html');
await p.waitForFunction(() => window.recapReady === true, null, { timeout: 120000 });
const total = await p.evaluate(() => window.TOTAL);
writeFileSync(`${dir}/events.json`, JSON.stringify(await p.evaluate(() => window.EVENTS)));
const only = process.env.SAMPLE ? [20, 70, 130, 220, 290, 345, 400, 480, 600] : null;
for (let i = 0; i < total; i++) {
  const url = await p.evaluate((i) => { window.frame(i); return document.getElementById('c').toDataURL('image/png'); }, i);
  if (only && !only.includes(i)) continue;
  writeFileSync(`${frames}/${String(i).padStart(5, '0')}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
if (only) process.exit(0);
const silent = `${dir}/recap-no-music.mp4`;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '30', '-i', `${frames}/%05d.png`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', silent]);
if (music) {
  // the game's music under hits, whooshes and ticks timed to the picture (scripts/recap/mix.py)
  const mixed = `${dir}/sound.wav`;
  execFileSync('python3', [new URL('./mix.py', import.meta.url).pathname, `${dir}/events.json`, music, mixed, String(total / 30)]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', silent, '-i', mixed, '-shortest', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', `${dir}/recap.mp4`]);
}
console.log(`wrote ${dir}/recap${music ? '' : '-no-music'}.mp4`);
