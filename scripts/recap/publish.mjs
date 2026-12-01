// Readies a finished recap for the site: a lighter copy of the video for the web, a poster frame
// and latest.json (which the title's "Yesterday's results" button reads), in <dir>/site/. The
// nightly workflow (.github/workflows/recap.yml) keeps that folder as a build artifact, and every
// deploy copies the newest one in as recap/, so the video never goes into the repo.
//
//   node scripts/recap/publish.mjs out/recap/<n>            (writes <dir>/site/)
//   node scripts/recap/publish.mjs out/recap/<n> --local    (and copies it to public/recap/ for the dev server)
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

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
const streak = data.streaks[0];
writeFileSync(json, JSON.stringify({
  daily: n,
  date: data.date,
  runs: data.runs.length,
  deepest: { name: data.runs[0][0], floor: data.runs[0][1] },
  ...(streak ? { streak: { name: streak[0], days: streak[1] } } : {}),
  video: `recap/recap-${n}.mp4`,
  poster: `recap/recap-${n}.jpg`,
}));
for (const f of [web, poster, json]) console.log(`${f} ${(readFileSync(f).length / 1e6).toFixed(1)} MB`);

if (process.argv.includes('--local')) {
  rmSync('public/recap', { recursive: true, force: true });
  mkdirSync('public/recap', { recursive: true });
  for (const f of [web, poster, json]) copyFileSync(f, `public/recap/${f.split('/').pop()}`);
  console.log('copied to public/recap/ (not committed)');
}
