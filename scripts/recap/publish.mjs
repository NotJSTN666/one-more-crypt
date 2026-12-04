// Readies a finished recap for the site: lighter copies of the vertical video (for phones) and,
// if made, the wide one (for computers), the full-quality films for posting (saved from
// recap-files.html, which the Crypt Census links to), poster frames
// and latest.json (which the title's "Yesterday's results" button reads), in <dir>/site/. The
// nightly workflow (.github/workflows/recap.yml) keeps that folder as a build artifact, and every
// deploy copies the newest one in as recap/, so the video never goes into the repo.
//
//   node scripts/recap/publish.mjs out/recap/<n>            (writes <dir>/site/)
//   node scripts/recap/publish.mjs out/recap/<n> --local    (and copies it to public/recap/ for the dev server)
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const dir = process.argv[2];
const data = JSON.parse(readFileSync(`${dir}/data.json`, 'utf8'));
const n = data.daily;
const site = `${dir}/site`;
rmSync(site, { recursive: true, force: true });
mkdirSync(site, { recursive: true });
const web = `${site}/recap-${n}.mp4`, poster = `${site}/recap-${n}.jpg`, json = `${site}/latest.json`;

// 720p, gently denoised (the film grain is the costly part), and ready to stream from the start.
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${dir}/recap.mp4`, '-vf', 'hqdn3d=3:2:4:3,scale=720:1280:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', web]);
// the poster: the procession, halfway up the path
execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '4.6', '-i', `${dir}/recap.mp4`, '-frames:v', '1', '-vf', 'scale=720:1280', '-q:v', '4', poster]);
// the 16:9 cut, for computers, when it has been made (WIDE=1 make-recap.mjs)
const hasWide = existsSync(`${dir}/recap-wide.mp4`);
const webWide = `${site}/recap-${n}-wide.mp4`, posterWide = `${site}/recap-${n}-wide.jpg`;
if (hasWide) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${dir}/recap-wide.mp4`, '-vf', 'hqdn3d=3:2:4:3,scale=1280:720:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', webWide]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '4.6', '-i', `${dir}/recap-wide.mp4`, '-frames:v', '1', '-vf', 'scale=1280:720', '-q:v', '4', posterWide]);
}
// Full quality, for posting: the films as made, just moved so they start playing at once.
// (The 720p copies above double as the small ones for Discord and X.)
const full = `${site}/recap-${n}-full.mp4`, fullWide = `${site}/recap-${n}-wide-full.mp4`;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${dir}/recap.mp4`, '-c', 'copy', '-movflags', '+faststart', full]);
if (hasWide) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${dir}/recap-wide.mp4`, '-c', 'copy', '-movflags', '+faststart', fullWide]);
const streak = data.streaks[0];
writeFileSync(json, JSON.stringify({
  daily: n,
  date: data.date,
  runs: data.runs.length,
  deepest: { name: data.runs[0][0], floor: data.runs[0][1] },
  ...(streak ? { streak: { name: streak[0], days: streak[1] } } : {}),
  video: `recap/recap-${n}.mp4`,
  poster: `recap/recap-${n}.jpg`,
  ...(hasWide ? { videoWide: `recap/recap-${n}-wide.mp4`, posterWide: `recap/recap-${n}-wide.jpg` } : {}),
  full: `recap/recap-${n}-full.mp4`,
  ...(hasWide ? { fullWide: `recap/recap-${n}-wide-full.mp4` } : {}),
}));
const files = [web, poster, json, full, ...(hasWide ? [webWide, posterWide, fullWide] : [])];
for (const f of files) console.log(`${f} ${(readFileSync(f).length / 1e6).toFixed(1)} MB`);

if (process.argv.includes('--local')) {
  rmSync('public/recap', { recursive: true, force: true });
  mkdirSync('public/recap', { recursive: true });
  for (const f of files) copyFileSync(f, `public/recap/${f.split('/').pop()}`);
  console.log('copied to public/recap/ (not committed)');
}
