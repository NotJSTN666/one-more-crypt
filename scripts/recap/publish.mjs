// Puts a finished recap on the site: a lighter copy of the video for the web, a poster frame and
// recap/latest.json (which the title's "Yesterday's results" button reads), uploaded to the
// GitHub release tagged `recap`. The site's deploy copies that release into recap/, so the video
// never goes into the repo. Then it starts a deploy.
//
//   node scripts/recap/publish.mjs out/recap/<n>            (upload and deploy)
//   node scripts/recap/publish.mjs out/recap/<n> --local    (copy to public/recap/ for the dev server only)
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const REPO = 'NotJSTN666/one-more-crypt';
const BRANCH = 'claude/browser-roguelite-game-idea-4wj55j';
const TAG = 'recap';

const dir = process.argv[2];
const local = process.argv.includes('--local');
const data = JSON.parse(readFileSync(`${dir}/data.json`, 'utf8'));
const n = data.daily;
const web = `${dir}/recap-${n}.mp4`, poster = `${dir}/recap-${n}.jpg`, json = `${dir}/latest.json`;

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
const files = [web, poster, json];
console.log(files.map((f) => `${f} ${(readFileSync(f).length / 1e6).toFixed(1)} MB`).join('\n'));

if (local) {
  mkdirSync('public/recap', { recursive: true });
  for (const f of files) copyFileSync(f, `public/recap/${f.split('/').pop()}`);
  console.log('copied to public/recap/ (not committed)');
  process.exit(0);
}

const gh = (args, input) => execFileSync('gh', ['api', ...args], { encoding: 'utf8', input, maxBuffer: 1 << 26 });
let release;
try {
  release = JSON.parse(gh([`repos/${REPO}/releases/tags/${TAG}`]));
} catch {
  release = JSON.parse(gh(['-X', 'POST', `repos/${REPO}/releases`, '-f', `tag_name=${TAG}`, '-f', `target_commitish=${BRANCH}`, '-f', 'name=Daily recap', '-F', 'prerelease=true',
    '-f', 'body=The latest Daily recap film, which the site serves at onemorecrypt.com/recap/. Replaced every night; made by scripts/recap.']));
}
// only the newest recap is kept
for (const a of release.assets ?? []) gh(['-X', 'DELETE', `repos/${REPO}/releases/assets/${a.id}`]);
const types = { mp4: 'video/mp4', jpg: 'image/jpeg', json: 'application/json' };
for (const f of files) {
  const name = f.split('/').pop();
  gh(['-X', 'POST', `https://uploads.github.com/repos/${REPO}/releases/${release.id}/assets?name=${name}`, '-H', `Content-Type: ${types[name.split('.').pop()]}`, '--input', f]);
  console.log(`uploaded ${name}`);
}
gh(['-X', 'POST', `repos/${REPO}/actions/workflows/deploy.yml/dispatches`, '-f', `ref=${BRANCH}`]);
console.log('deploy started: the recap is on the site in a few minutes');
