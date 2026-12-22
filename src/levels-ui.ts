// Player levels on screen: the badge by a name, the bar on the results screen and the reward road
// in the Crypt Hall. The rules live in progression.ts (levelFor, levelReward).

import { meta } from './meta';
import {
  AURA_BY_ID, LEVEL_BADGES, LEVEL_MAX, LOOK_BY_ID, TITLE_BY_ID,
  levelBadge, levelFor, levelProgress, levelReward, levelText, nextLevelPiece, type LevelReward,
} from './progression';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The small level badge that sits after a name on boards. */
export function levelBadgeHtml(earned: unknown): string {
  const level = levelFor(Number(earned) || 0);
  return ` <span class="lv-badge lv-${levelBadge(level).id}" title="Level ${level}" aria-label="level ${level}">${levelText(level)}</span>`;
}

// ---- badges where the name comes without its Souls (the chat, a race lobby): looked up once and
// kept a few minutes. A player who can't be looked up (a guest) has no badge. ----

type By = 'id' | 'name';
const known = new Map<string, { earned: number | null; at: number }>();
const asking = new Set<string>();
const FRESH_MS = 5 * 60_000;

/** The badge of a player by account id or name, or '' until it has been looked up (see askLevels). */
export function knownBadgeHtml(by: By, key: string): string {
  const k = known.get(`${by}:${key}`);
  return k && k.earned !== null ? levelBadgeHtml(k.earned) : '';
}

/** Look up the players not looked up lately, and say when there's something new to show. */
export function askLevels(by: By, keys: string[], fetch: (by: By, keys: string[]) => Promise<Record<string, unknown>>, then: () => void = () => {}) {
  const now = Date.now();
  const ask = [...new Set(keys)].filter((k) => k && !asking.has(`${by}:${k}`) && !(now - (known.get(`${by}:${k}`)?.at ?? 0) < FRESH_MS)).slice(0, 100);
  if (!ask.length) return;
  for (const k of ask) asking.add(`${by}:${k}`);
  const keep = (found: Record<string, unknown>) => {
    for (const k of ask) {
      asking.delete(`${by}:${k}`);
      const n = Number(found[k]);
      // (a lookup that failed keeps what was known, and isn't tried again for a few minutes)
      known.set(`${by}:${k}`, { earned: k in found && Number.isFinite(n) ? n : known.get(`${by}:${k}`)?.earned ?? null, at: Date.now() });
    }
  };
  void fetch(by, ask).then((found) => {
    keep(found);
    then();
  }, () => keep({}));
}

/** What a reward brings beyond its Souls, in words: "Wickweave cloak", "title “Lamplighter”". */
export function rewardWords(r: LevelReward): string[] {
  const out: string[] = [];
  if (r.look && LOOK_BY_ID[r.look]) out.push(`${LOOK_BY_ID[r.look].name} cloak`);
  if (r.aura && AURA_BY_ID[r.aura]) out.push(`${AURA_BY_ID[r.aura].name} aura`);
  if (r.title && TITLE_BY_ID[r.title]) out.push(`title “${TITLE_BY_ID[r.title].name}”`);
  if (r.badge) out.push(`${r.badge} badge`);
  return out;
}

/** The level bar after a run: what was there, what this run added, and a level-up if there was one. */
export function levelResultHtml(before: number, after: number): string {
  const was = levelProgress(before);
  const now = levelProgress(after);
  const up = now.level > was.level;
  const from = up ? 0 : was.fraction;
  const gained = Math.max(0, after - before);
  return `<div class="level-bar ${up ? 'up' : ''}">
    ${up ? `<div class="lv-up"><b>Level up!</b><span>${levelText(was.level)} → ${levelText(now.level)}</span></div>` : ''}
    <div class="lv-head">${levelBadgeHtml(after)}<b>Level ${levelText(now.level)}</b><span>+${gained.toLocaleString()} Souls</span></div>
    <div class="lv-track"><i class="lv-old" style="width:${Math.round(from * 100)}%"></i><i class="lv-gain" style="left:${Math.round(from * 100)}%;--w:${Math.max(0, Math.round((now.fraction - from) * 100))}%"></i></div>
    ${nextLine(now.level, now.needed)}
  </div>`;
}

/** "190 Souls to level 15 · Next unlock at level 25: Lantern Wool cloak" */
function nextLine(level: number, needed: number): string {
  const next = nextLevelPiece(level);
  if (level >= LEVEL_MAX) return '<small><span>The top level. Your Souls keep counting.</span></small>';
  return `<small><span>${needed.toLocaleString()} Souls to level ${level + 1}</span>${next ? ` · <span>Next unlock at level ${next.level}:</span> <b class="lv-next">${esc(rewardWords(next).join(' · '))}</b>` : ''}</small>`;
}

/** A compact level bar, for the top of the Crypt Hall. */
export function levelHallHtml(earned: number): string {
  const p = levelProgress(earned);
  return `<div class="level-bar hall">
    <div class="lv-head">${levelBadgeHtml(earned)}<b>Level ${levelText(p.level)}</b><span>${earned.toLocaleString()} Souls</span></div>
    <div class="lv-track"><i class="lv-old" style="width:${Math.round(p.fraction * 100)}%"></i></div>
    ${nextLine(p.level, p.needed)}
  </div>`;
}

/** The Levels tab in the Crypt Hall: every level that brings more than Souls, and where you are. */
export function levelRoadHtml(): string {
  const level = levelFor(meta.earned);
  const steps: string[] = [];
  for (let l = 2; l <= LEVEL_MAX; l++) {
    const r = levelReward(l);
    const words = rewardWords(r);
    if (!words.length) continue;
    const got = level >= l;
    const next = !got && !steps.some((s) => s.includes('lv-step next'));
    steps.push(`<div class="lv-step ${got ? 'got' : next ? 'next' : ''}">
      <span class="lv-badge lv-${levelBadge(l).id}">${l}</span>
      <span class="lv-what">${esc(words.join(' · '))}<small>+${r.souls} Souls</small></span>
      <span class="lv-state">${got ? '✅' : '🔒'}</span>
    </div>`);
  }
  const frames = LEVEL_BADGES.map((b) => `<span class="lv-badge lv-${b.id}" title="${esc(b.name)}, from level ${b.from}">${b.from}</span>`).join('');
  return `<p class="fine">Your level rises with every Soul you earn, in every mode. Each level pays Souls when you reach it, every fifth level brings a cloak or an aura, every tenth a title, and your badge gets a new frame every twentieth. All just for looks: wear them from the Wardrobe and the Titles tab.</p>
    <div class="lv-frames">${frames}</div>
    <div class="level-road">${steps.join('')}</div>
    <p class="fine">Each level takes about a tenth more Souls than the last, so the early ones come fast and the last ones take a long while: level 92 is halfway to 99.</p>`;
}
