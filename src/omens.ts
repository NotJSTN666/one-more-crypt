// Omens: from Daily #74 (December 26 2026) every Daily has one twist, the same for everyone. Each
// gives something and takes something. After finishing today's Daily, players choose tomorrow's omen
// from two, and the crypt goes with the majority.
//
// The two on offer come from a formula on the Daily's number, so nothing has to be set up each day.
// The server only counts votes for the first or the second (omen_votes in supabase/schema.sql); which
// one won is fetched with the Daily's seed and kept here. The run's log names its omen (log version
// 34), so a run always replays under the omen it was played with.
import { hashSeed, mulberry32 } from './rng';

export type OmenId = 'drywells' | 'bloodmoon' | 'crackedhalls' | 'hotforge' | 'crowdedgraves' | 'elitecourt' | 'cursedbargains' | 'firstfrost';

export interface OmenDef {
  id: OmenId;
  name: string;
  /** What it gives, and what it takes. */
  boon: string;
  bane: string;
  /** The card's line of fortune-telling. */
  line: string;
  /** The card's colours: the sky behind the picture, top and bottom, and its glow. */
  sky: [string, string];
  glow: string;
}

/** The first Daily with an omen. */
export const OMENS_DAILY = 74;
/** The first one is set by the crypt: nobody has voted yet. */
export const FIRST_OMEN: OmenId = 'crackedhalls';

export const OMENS: OmenDef[] = [
  { id: 'drywells', name: 'Dry Wells', boon: 'Chests hold two relics, and more floors have one', bane: 'No potions anywhere', line: 'The buckets come up empty.', sky: ['#1a2436', '#5a4630'], glow: '#d8a860' },
  { id: 'bloodmoon', name: 'Blood Moon', boon: 'You hit 1 harder', bane: 'So does everything else', line: 'It rose red, and it stayed.', sky: ['#1a0610', '#7a1a2a'], glow: '#ff5a66' },
  { id: 'crackedhalls', name: 'Cracked Halls', boon: 'Most floors hide a secret vault', bane: 'One relic fewer to choose from', line: 'Something knocks inside the walls.', sky: ['#14101e', '#4a3e62'], glow: '#c8b0ff' },
  { id: 'hotforge', name: 'Hot Forge', boon: 'The Soul Forge opens twice as often', bane: 'No resting instead of a relic', line: 'The anvil was warm before dawn.', sky: ['#1c0a08', '#8a3a18'], glow: '#ffb347' },
  { id: 'crowdedgraves', name: 'Crowded Graves', boon: 'One more relic to choose from', bane: 'More foes on every floor', line: 'They have run out of room below.', sky: ['#0a1612', '#2e5a44'], glow: '#7ee0a8' },
  { id: 'elitecourt', name: 'Elite Court', boon: 'Slain elites drop a potion', bane: 'Twice as many elites', line: 'The dead have dressed for you.', sky: ['#120a24', '#4a2a80'], glow: '#ffd76a' },
  { id: 'cursedbargains', name: 'Cursed Bargains', boon: 'Start with 5 more max HP', bane: 'One relic in every offer is cursed', line: 'Read what you sign.', sky: ['#0e0716', '#5a1e56'], glow: '#ff8ad8' },
  { id: 'firstfrost', name: 'First Frost', boon: 'Foes start each floor frozen for 2 turns', bane: 'They have a quarter more life', line: 'The doors had to be broken open.', sky: ['#0a1830', '#4a88b0'], glow: '#bfe8ff' },
];
export const OMEN_BY_ID = Object.fromEntries(OMENS.map((o) => [o.id, o])) as Record<OmenId, OmenDef>;
export const isOmen = (id: unknown): id is OmenId => OMENS.some((o) => o.id === id);

/** The omens in the draw for a round. (One added later must join from a round that hasn't begun, or past pairs would change.) */
const deck = (_round: number): OmenId[] => OMENS.map((o) => o.id);

/** A round of pairs: the whole deck shuffled, so each omen comes up once a round. */
function roundOf(round: number): OmenId[] {
  const first = (r: number, salt: number) => {
    const rng = mulberry32(hashSeed('omens', r, salt));
    const ids = deck(r).slice();
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    return ids;
  };
  // Nothing from the end of the last round may open this one: the same omen never comes twice running.
  let last: OmenId[] = [FIRST_OMEN];
  let out: OmenId[] = [];
  for (let r = 0; r <= round; r++) {
    let salt = 0;
    do out = first(r, salt++);
    while (out.slice(0, 2).some((id) => last.includes(id)));
    last = out.slice(-2);
  }
  return out;
}

/** The two omens voted on for Daily `dailyNo`, or null before there's a vote (up to #74 itself). */
export function omenChoices(dailyNo: number): [OmenId, OmenId] | null {
  const n = dailyNo - OMENS_DAILY - 1;
  if (n < 0) return null;
  const per = deck(0).length / 2;
  const round = roundOf(Math.floor(n / per));
  const at = (n % per) * 2;
  return [round[at], round[at + 1]];
}

// ---------- which omen a Daily has ----------

const KEY = 'omc:omens';
/** Whether this build has a server to count votes (the same test as online.ts's ONLINE). */
const SERVER = Boolean(import.meta.env?.VITE_SUPABASE_URL && import.meta.env?.VITE_SUPABASE_ANON_KEY);
interface Kept { pick: 0 | 1; a: number; b: number }

/** Also kept here, for a browser that blocks storage. */
const fresh: Record<string, Kept> = {};

function read(): Record<string, Kept> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown;
    return { ...(v && typeof v === 'object' ? (v as Record<string, Kept>) : {}), ...fresh };
  } catch {
    return { ...fresh };
  }
}

/** Keep the vote's result for a Daily, as the server gave it (the last week's worth). */
export function rememberOmen(dailyNo: number, r: Kept) {
  fresh[dailyNo] = r;
  const all = read();
  for (const k of Object.keys(all)) if (Number(k) < dailyNo - 7) delete all[k];
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Storage blocked: it's fetched again next time.
  }
}

/** The omen of Daily `dailyNo` if it's known here. Null: none (before #74), or not fetched yet (see omenKnown). */
export function omenFor(dailyNo: number, online = SERVER): OmenId | null {
  if (dailyNo < OMENS_DAILY) return null;
  const two = omenChoices(dailyNo);
  if (!two) return FIRST_OMEN;
  if (!online) return two[0];
  const r = read()[dailyNo];
  return r ? two[r.pick === 1 ? 1 : 0] : null;
}

/** Whether this Daily can be set up: it has no omen, or its omen is known. */
export const omenKnown = (dailyNo: number, online = SERVER) => dailyNo < OMENS_DAILY || omenFor(dailyNo, online) !== null;

/** How the vote went, for "the crypt chose it": the winner's share and the votes, or null if nobody voted. */
export function omenVerdict(dailyNo: number): { share: number; votes: number } | null {
  const r = read()[dailyNo];
  if (!r || r.a + r.b < 1) return null;
  return { share: Math.round(((r.pick === 1 ? r.b : r.a) / (r.a + r.b)) * 100), votes: r.a + r.b };
}

/** The share of each side, adding up to 100. */
export function omenShares(a: number, b: number): [number, number] {
  if (a + b < 1) return [50, 50];
  const left = Math.round((a / (a + b)) * 100);
  return [left, 100 - left];
}
