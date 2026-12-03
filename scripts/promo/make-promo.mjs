// The pixelfx promo (scripts/promo/pixelfx.html): One More Crypt's art and a real Daily run, with
// effects from pixelfx (github.com/patch-gg/pixelfx, MIT) on top, filmed a frame at a time.
//
//   node scripts/promo/make-promo.mjs <recap dir with data.json> [out dir]
// Uses that recap's deepest run (its data.json needs deepLog). Needs the dev server on port 5199,
// and numpy and scipy for the score. Writes promo.mp4 and promo-no-music.mp4. SAMPLE=30,120 writes stills.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const BROWSER = existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {};
const from = process.argv[2];
const dir = process.argv[3] ?? 'out/promo/pixelfx';
if (!existsSync('out/vendor/pixelfx/src/core/index.js')) {
  mkdirSync('out/vendor', { recursive: true });
  execFileSync('git', ['clone', '--depth', '1', 'https://github.com/patch-gg/pixelfx.git', 'out/vendor/pixelfx'], { stdio: 'inherit' });
}
const data = JSON.parse(readFileSync(`${from}/data.json`, 'utf8'));
const frames = `${dir}/frames`;
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
const b = await chromium.launch(BROWSER);
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
p.on('pageerror', (e) => console.error('page error:', e.message));
await p.addInitScript((d) => { window.DATA = d; }, { daily: data.daily, deepLog: data.deepLog });
await p.goto('http://localhost:5199/scripts/promo/pixelfx.html');
await p.waitForFunction(() => window.promoReady === true, null, { timeout: 120000 });
const total = await p.evaluate(() => window.TOTAL);
const only = process.env.SAMPLE ? process.env.SAMPLE.split(',').map(Number) : null;
for (let i = 0; i < total; i++) {
  // (every frame is drawn, even when only a few are kept, so the run and its effects play out in order)
  const url = await p.evaluate((i) => { window.frame(i); return document.getElementById('c').toDataURL('image/png'); }, i);
  if (only && !only.includes(i)) continue;
  writeFileSync(`${frames}/${String(i).padStart(5, '0')}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
writeFileSync(`${dir}/score.json`, JSON.stringify(await p.evaluate(() => window.SCORE)));
await b.close();
if (only) process.exit(0);
const silent = `${dir}/promo-no-music.mp4`;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '30', '-i', `${frames}/%05d.png`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', silent]);
execFileSync('python3', [new URL('./score-promo.py', import.meta.url).pathname, `${dir}/score.json`, `${dir}/sound.wav`]);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', silent, '-i', `${dir}/sound.wav`, '-shortest', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', `${dir}/promo.mp4`]);
console.log(`wrote ${dir}/promo.mp4`);
