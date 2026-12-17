// Turns what scripts/recap/recap.sql returns (saved as <dir>/raw.json) into <dir>/data.json for
// make-recap.mjs: the date, every run deepest first, and the look each player is shown in.
//
//   node scripts/recap/build-data.mjs out/recap/<n>
import { readFileSync, writeFileSync } from 'node:fs';

const dir = process.argv[2];
const raw = JSON.parse(readFileSync(`${dir}/raw.json`, 'utf8'));
const R = raw.recap ?? raw;

// Daily #1 was 2026-10-14 (src/daily.ts).
const day = new Date(Date.UTC(2026, 9, 14) + (R.daily - 1) * 86_400_000);
const date = day.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }).replace(',', '');

// the day's hero: given by daily_recap, or read from the deepest run's log header (#version|hero|...)
const played = R.hero ?? R.deep.split('|')[1];
const score = (o) => (o.look ? 2 : 0) + (o.head ? 2 : 0) + (o.aura ? 1 : 0);
/** The look to show: the hero they played (or their main) if dressed, else their best-dressed hero. */
function pick(main, fits, hero = played) {
  if (!fits || !Object.keys(fits).length) return null;
  for (const h of [hero, main]) {
    const o = fits[h];
    if (o && (o.look || o.head)) return { hero: h, ...o };
  }
  const [bestHero, best] = Object.entries(fits).sort((a, b) => score(b[1]) - score(a[1]))[0];
  if (!score(best)) return null;
  if (!best.look && !best.head) return { hero, aura: best.aura, head: '', look: '' };
  return { hero: bestHero, ...best };
}

// The maker's own account (JSTN) is left out of the film: its runs and its streak.
const MAKER = 'jstn';
const notMaker = (row) => String(row[0] ?? '').trim().toLowerCase() !== MAKER;
R.runs = (R.runs ?? []).filter(notMaker);
R.streaks = (R.streaks ?? []).filter(notMaker);
if (!R.runs.length) throw new Error(`Daily #${R.daily}: no runs to film once the maker's are left out`);

const data = {
  daily: R.daily,
  date,
  deepLog: R.deep ?? '',
  runs: R.runs.map(([name, floor, main, fits, head]) => [name, floor, pick(main, fits), '', head ?? '']),
  streaks: (R.streaks ?? []).map(([name, days, main, fits]) => [name, days, pick(main, fits, main)]),
};
writeFileSync(`${dir}/data.json`, JSON.stringify(data));
console.log(`Daily #${data.daily} (${date}): ${data.runs.length} runs, deepest ${data.runs[0][0]} F${data.runs[0][1]}; streaks ${data.streaks.map((s) => `${s[0]} ${s[1]}`).join(', ')}`);
