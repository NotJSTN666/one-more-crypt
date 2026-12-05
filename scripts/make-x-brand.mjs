// Renders the profile picture and cover images from scripts/x-brand.html into brand/:
//   profile.png        800x800, for X, Instagram, Discord (server icon) and itch.io
//   x-header.png       1500x500, the X header
//   discord-banner.png 960x540, the Discord server banner
//   itch-cover.png     630x500, the itch.io cover image
//   facebook-cover.png 1640x856, the Facebook group cover
//   play-feature.png   1024x500, the Google Play feature graphic
//   youtube-avatar.png 800x800, the YouTube profile picture (knight drawn larger, for a small circle)
//   youtube-banner.png 2560x1440, the YouTube banner (title and knight inside the 1546x423 phone area)
// Usage: npx vite --port 5199 &  then  node scripts/make-x-brand.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

mkdirSync('brand', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 2600, height: 5200 } });
await page.goto('http://localhost:5199/scripts/x-brand.html');
await page.waitForFunction(() => window.brandReady === true);
for (const [id, file] of [['avatar', 'profile'], ['header', 'x-header'], ['discord', 'discord-banner'], ['itch', 'itch-cover'], ['facebook', 'facebook-cover'], ['play', 'play-feature'], ['ytavatar', 'youtube-avatar'], ['ytbanner', 'youtube-banner']]) {
  await page.locator(`#${id}`).screenshot({ path: `brand/${file}.png` });
}
await browser.close();
console.log('wrote brand/profile.png, x-header.png, discord-banner.png, itch-cover.png, facebook-cover.png play-feature.png, youtube-avatar.png and youtube-banner.png');
