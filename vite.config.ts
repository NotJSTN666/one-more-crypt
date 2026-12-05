import { execFileSync } from 'node:child_process';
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

/** The day (YYYY-MM-DD) these paths last changed in git, or today when git can't say. */
function changed(...paths: string[]): string {
  try {
    const day = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...paths], { encoding: 'utf8' }).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
  } catch {
    // (no git here)
  }
  return new Date().toISOString().slice(0, 10);
}

/**
 * The sitemap, with the day each page last changed, so search engines come back for a page
 * when it has something new (the deploy checks out the full history for this).
 */
function sitemap(site: string): string {
  const pages: [string, string, string, string][] = [
    ['', changed('.'), 'daily', '1.0'],
    ['guide/', changed('src/guide-page.ts', 'src/relics.ts', 'src/content.ts'), 'weekly', '0.8'],
    ['press/', changed('public/press'), 'monthly', '0.5'],
  ];
  const urls = pages.map(([path, day, freq, pri]) => `  <url><loc>${site}${path}</loc><lastmod>${day}</lastmod><changefreq>${freq}</changefreq><priority>${pri}</priority></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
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
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(siteUrl()) });
      },
    },
  ],
}));
