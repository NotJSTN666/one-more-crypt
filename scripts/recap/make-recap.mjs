// Yesterday's Daily as a short dark film for TikTok: the count, every run together on floor 1,
// the fall past a grave for each player, the deepest five, the longest streaks, then the end card
// (scripts/recap/recap.html draws it; scripts/recap/score.py writes the music).
//
//   node scripts/recap/make-recap.mjs <dir with data.json> [music]   (any second argument: with sound)
//
// data.json: { daily, date, deepLog, runs: [[name, floor, ranger outfit|null, ink, first inputs]...]
// sorted deepest first, streaks: [[name, days, outfit]...] }. Writes <dir>/recap.mp4 (and
// recap-no-music.mp4, which keeps no sound at all). Needs the dev server on port 5199, and numpy and scipy for
// the music. SAMPLE=40,300 writes only those frames. WIDE=1 makes the 16:9 cut for X and Discord
// (recap-wide.mp4, recap-wide-no-music.mp4, and recap-wide-discord.mp4: 720p, under Discord's 10 MB).
// STYLE=look=midwinter,hook=2,cut=wipe,frame=round,camera=pull,sky=bottom picks any of the day's
// choices by hand; whatever it leaves out stays the day's own.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const BROWSER = existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {};
const dir = process.argv[2];
const music = process.argv[3];
const data = JSON.parse(readFileSync(`${dir}/data.json`, 'utf8'));
const WIDE = Boolean(process.env.WIDE);
const sfx = WIDE ? '-wide' : '';
const frames = `${dir}/frames${sfx}`;
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
const b = await chromium.launch(BROWSER);
const p = await b.newPage({ viewport: WIDE ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 } });
p.on('pageerror', (e) => console.error('page error:', e.message));
await p.addInitScript((d) => { window.DATA = d; }, data);
// STYLE=look=midwinter,hook=2,... picks the look and the day's other choices by hand (see recap.html)
const q = new URLSearchParams();
if (WIDE) q.set('wide', '');
if (process.env.STYLE) q.set('style', process.env.STYLE);
await p.goto(`http://localhost:5199/scripts/recap/recap.html${q.size ? `?${q}` : ''}`);
await p.waitForFunction(() => window.recapReady === true, null, { timeout: 120000 });
const total = await p.evaluate(() => window.TOTAL);
writeFileSync(`${dir}/score.json`, JSON.stringify(await p.evaluate(() => window.SCORE)));
const only = process.env.SAMPLE ? process.env.SAMPLE.split(',').map(Number).filter((n) => n > 1) : null;
for (let i = 0; i < total; i++) {
  const url = await p.evaluate((i) => { window.frame(i); return document.getElementById('c').toDataURL('image/png'); }, i);
  if (only && !only.includes(i)) continue;
  writeFileSync(`${frames}/${String(i).padStart(5, '0')}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
if (only) process.exit(0);
const silent = `${dir}/recap${sfx}-no-music.mp4`;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '30', '-i', `${frames}/%05d.png`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', silent]);
if (music) {
  // The sound: a dark score written to the picture (scripts/recap/score.py), with the game's
  // own bell toll, rendered offline here, laid over its two tolls.
  const snd = `${dir}/sounds`;
  mkdirSync(snd, { recursive: true });
  const b2 = await chromium.launch(BROWSER);
  const pg = await b2.newPage();
  await pg.goto('http://localhost:5199/privacy.html');
  const render = async (spec, file) => {
    const wav = await pg.evaluate(async (spec) => {
      const a = await import('/src/audio.ts');
      const buf = await a.renderSfx(spec.name, [], spec.seconds);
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
  await render({ name: 'toll', seconds: 4 }, `${snd}/toll.wav`);
  await b2.close();
  const mixed = `${dir}/sound${sfx}.wav`;
  execFileSync('python3', [new URL('./score.py', import.meta.url).pathname, `${dir}/score.json`, mixed, snd]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', silent, '-i', mixed, '-shortest', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', `${dir}/recap${sfx}.mp4`]);
  // Discord takes files up to 10 MB without Nitro: a 720p copy of the wide cut that fits.
  if (WIDE) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${dir}/recap-wide.mp4`, '-vf', 'scale=1280:720:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-b:v', '2700k', '-maxrate', '3000k', '-bufsize', '6000k', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', `${dir}/recap-wide-discord.mp4`]);
}
console.log(`wrote ${dir}/recap${sfx}${music ? '' : '-no-music'}.mp4`);
