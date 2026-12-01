// Yesterday's Daily as a TikTok: every run together on floor 1, where everyone fell, the top five
// and the longest streaks, then the end card (scripts/recap/recap.html draws it).
//
//   node scripts/recap/make-recap.mjs <dir with data.json> [music]   (any second argument: with sound)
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
  // The sound: the crypt's own score with its full drum kit (steady and in key, unlike the
  // Night Shift's frantic boss music), and a few of the game's sounds on the big moments,
  // rendered offline and mixed to the picture (scripts/recap/mix.py).
  const snd = `${dir}/sounds`;
  mkdirSync(snd, { recursive: true });
  const b2 = await chromium.launch(BROWSER);
  const pg = await b2.newPage();
  await pg.goto('http://localhost:5199/privacy.html');
  const render = async (spec, file) => {
    const wav = await pg.evaluate(async (spec) => {
      const a = await import('/src/audio.ts');
      const buf = spec.kind === 'music' ? await a.renderCrypt(spec.seconds, 3) : await a.renderSfx(spec.name, [], spec.seconds);
      const n = buf.length, ch = buf.numberOfChannels;
      const data = new DataView(new ArrayBuffer(44 + n * ch * 2));
      const str = (o, s) => [...s].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
      str(0, 'RIFF'); data.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
      data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, ch, true);
      data.setUint32(24, buf.sampleRate, true); data.setUint32(28, buf.sampleRate * ch * 2, true);
      data.setUint16(32, ch * 2, true); data.setUint16(34, 16, true); str(36, 'data'); data.setUint32(40, n * ch * 2, true);
      const chans = [...Array(ch)].map((_, c) => buf.getChannelData(c));
      for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < ch; c++, o += 2) data.setInt16(o, Math.max(-1, Math.min(1, chans[c][i])) * 32767, true);
      let s = '';
      const bytes = new Uint8Array(data.buffer);
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(s);
    }, spec);
    writeFileSync(file, Buffer.from(wav, 'base64'));
  };
  await render({ kind: 'music', seconds: total / 30 + 0.5 }, `${snd}/music.wav`);
  for (const name of ['stairs', 'relic', 'crit', 'kill', 'toll', 'bossDown', 'death']) await render({ kind: 'sfx', name, seconds: 3 }, `${snd}/${name}.wav`);
  await b2.close();
  const mixed = `${dir}/sound.wav`;
  execFileSync('python3', [new URL('./mix.py', import.meta.url).pathname, `${dir}/events.json`, `${snd}/music.wav`, mixed, String(total / 30), snd]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', silent, '-i', mixed, '-shortest', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', `${dir}/recap.mp4`]);
}
console.log(`wrote ${dir}/recap${music ? '' : '-no-music'}.mp4`);
