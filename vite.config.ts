import { defineConfig } from 'vite';
import { guidePage } from './src/guide-page';

// Public address of the site, used for the link-preview tags in index.html.
// In GitHub Actions it follows the repo name (https://<owner>.github.io/<repo>/), so
// renaming the repo needs no code change. SITE_URL overrides it, e.g. for a custom domain.
function siteUrl(): string {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/?$/, '/');
  const repo = process.env.GITHUB_REPOSITORY; // "owner/name"
  if (repo) {
    const [owner, name] = repo.split('/');
    const host = `${owner.toLowerCase()}.github.io`;
    return name.toLowerCase() === host ? `https://${host}/` : `https://${host}/${name}/`;
  }
  return 'http://localhost:5173/';
}

// Relative base so the build works at any path (/<repo>/ on GitHub Pages, or a domain root).
export default defineConfig(({ mode }) => ({
  base: './',
  // (videos and builds written under out/ come and go by the thousand: the dev server ignores them)
  server: { watch: { ignored: ['**/out/**', '**/dist*/**'] } },
  // The CrazyGames build is flat (no folders), since their portal takes loose files only.
  build: { target: 'es2020', ...(mode === 'crazygames' ? { assetsDir: '' } : {}) },
  plugins: [
    {
      name: 'site-url',
      transformIndexHtml: (html: string) => {
        let out = html.replaceAll('__SITE_URL__', siteUrl());
        // The portal builds (itch.io, CrazyGames) carry no badges linking out to other sites.
        if (mode === 'itch' || mode === 'crazygames') out = out.replace(/\s*<!-- Sites the game is listed on[^\n]*\n\s*<div id="listing-badges"[\s\S]*?<\/div>/, '');
        // The CrazyGames build: their SDK first, and no app manifest (it isn't installable there).
        if (mode === 'crazygames') {
          out = out.replace(/<link rel="manifest"[^>]*>\s*/g, '');
          out = out.replace(/<link rel="apple-touch-icon"[^>]*>\s*/g, '');
          out = out.replace(/<meta (property|name)="(og|twitter):[^>]*>\s*/g, '');
          out = out.replace('</head>', '    <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n  </head>');
        }
        return out;
      },
    },
    {
      // The Guide (onemorecrypt.com/guide/), written from the game's own relic and hero lists on
      // every build. Only on the site: the portal builds stay the game alone.
      name: 'guide-page',
      apply: 'build',
      generateBundle() {
        if (mode === 'itch' || mode === 'crazygames') return;
        this.emitFile({ type: 'asset', fileName: 'guide/index.html', source: guidePage(siteUrl()) });
      },
    },
  ],
}));
