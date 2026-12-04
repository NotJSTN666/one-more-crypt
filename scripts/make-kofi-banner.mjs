// Renders scripts/kofi-banner.html and kofi-avatar.html into out/kofi/: midwinter-banner.png (3200x800),
// midwinter-banner-1600.png (1600x400) and midwinter-avatar.png (1000x1000). Needs the dev server on 5199 and a screenshot of a snowy crypt:
//   node scripts/make-kofi-banner.mjs out/itch/media-2026-11-28/04-winter-crypt.png
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const BROWSER = existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {};
const bg = `data:image/png;base64,${readFileSync(process.argv[2]).toString('base64')}`;
mkdirSync('out/kofi', { recursive: true });
const b = await chromium.launch(BROWSER);
const p = await b.newPage({ viewport: { width: 1600, height: 400 } });
await p.addInitScript((src) => { window.BG = src; }, bg);
await p.goto('http://localhost:5199/scripts/kofi-banner.html');
await p.waitForFunction(() => window.bannerReady === true);
const data = await p.evaluate(() => document.getElementById('banner').toDataURL('image/png'));
await b.close();
const out = 'out/kofi/midwinter-banner.png';
writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
execFileSync('python3', ['-c', `
from PIL import Image
im = Image.open('${out}').convert('RGB')
im.save('${out}', optimize=True)
im.resize((1600, 400), Image.LANCZOS).save('out/kofi/midwinter-banner-1600.png', optimize=True)
`]);
console.log(`wrote ${out} and out/kofi/midwinter-banner-1600.png`);

// and the matching profile picture, 1000x1000
{
  const b2 = await chromium.launch(BROWSER);
  const p2 = await b2.newPage({ viewport: { width: 1000, height: 1000 } });
  await p2.addInitScript((src) => { window.BG = src; }, bg);
  await p2.goto('http://localhost:5199/scripts/kofi-avatar.html');
  await p2.waitForFunction(() => window.avatarReady === true);
  const png = await p2.evaluate(() => document.getElementById('avatar').toDataURL('image/png'));
  await b2.close();
  writeFileSync('out/kofi/midwinter-avatar.png', Buffer.from(png.split(',')[1], 'base64'));
  console.log('wrote out/kofi/midwinter-avatar.png');
}
