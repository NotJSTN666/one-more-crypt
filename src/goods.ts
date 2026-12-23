// Grave Goods: each week the crypt gives up one lost person's belongings, six pieces of them. Finish
// a Daily or Endless run (floor 3 or deeper) and you dig one up. The day's first dig is always a
// piece you don't have, so playing six days of the seven completes the set without any luck; two more digs
// a day can turn up anything, spares included. A spare can go to another player who is missing it,
// be traded two for one, or be left to turn into Souls when the week ends.
//
// Three pieces earn the set's cloak and all six its headwear: looks only. Weeks run Saturday to
// Friday, counted from the Daily's number. The sets take turns, and what you dug up last time stays
// yours, so an unfinished set can be finished when it comes round again.
//
// The state is one record in the saved progress (meta.goods), kept as pieces ever found and pieces
// ever given up, so it merges between devices like the purse does: the most of each.

export interface GoodsPiece { id: string; name: string; note: string }
export interface GoodsSet {
  id: string;
  name: string;
  /** Whose belongings these were. */
  tale: string;
  pieces: GoodsPiece[];
  /** What three pieces and all six earn: a cloak (LOOKS) and headwear (HEADS). */
  look: string;
  head: string;
  /** The set's colour, for its card. */
  tint: string;
}

export const GOODS_SETS: GoodsSet[] = [
  {
    id: 'captain', name: 'The Drowned Captain', look: 'drownedcoat', head: 'drownedtricorn', tint: '#5fb8c8',
    tale: 'He went down with his ship, forty miles from any sea. Nobody has explained that.',
    pieces: [
      { id: 'spyglass', name: "Captain's Spyglass", note: 'It only shows water.' },
      { id: 'compass', name: 'Salt-Eaten Compass', note: 'The needle points down.' },
      { id: 'tricorn', name: "Captain's Tricorn", note: 'Still wet.' },
      { id: 'bottle', name: 'Ship in a Bottle', note: 'The crew waves back.' },
      { id: 'cutlass', name: 'Broken Cutlass', note: 'The other half is in someone.' },
      { id: 'pearl', name: 'Pearl Earring', note: 'His wife has its twin.' },
    ],
  },
  {
    id: 'jester', name: 'The Last Jester', look: 'motley', head: 'capandbells', tint: '#c08af0',
    tale: 'The king died laughing. The court did not see the funny side.',
    pieces: [
      { id: 'capbells', name: 'Cap and Bells', note: 'It rings when nobody moves.' },
      { id: 'marotte', name: 'The Talking Stick', note: 'It has notes on your last run.' },
      { id: 'ball', name: 'Juggling Ball', note: 'One of three. The other two are still in the air.' },
      { id: 'mask', name: 'Cracked Mask', note: 'It smiles on the good side.' },
      { id: 'lute', name: 'Three-String Lute', note: 'It knows one song, and you will hate it.' },
      { id: 'card', name: 'The Fool Card', note: 'It turned up in every hand he played.' },
    ],
  },
  {
    id: 'clockmaker', name: 'The Clockmaker', look: 'clockapron', head: 'brassloupe', tint: '#e8b04a',
    tale: 'She built a clock that could hold off Death. It ran four minutes slow.',
    pieces: [
      { id: 'watch', name: 'Stopped Watch', note: 'Right twice a day, wrong about you.' },
      { id: 'gear', name: 'Brass Gear', note: 'It was the important one.' },
      { id: 'windkey', name: 'Winding Key', note: 'It fits something large.' },
      { id: 'loupe', name: "Jeweller's Spectacles", note: 'You can see the seconds.' },
      { id: 'bird', name: 'Clockwork Bird', note: 'It sings the hour of your death, early.' },
      { id: 'sandglass', name: 'Last Hourglass', note: 'Three grains left.' },
    ],
  },
];

/** The first week starts with this Daily (#74, Saturday December 26 2026). */
export const GOODS_DAILY = 74;
/** Digs a day, and the floor a run has to reach for one. */
export const DIGS_A_DAY = 3;
export const DIG_FLOOR = 3;
/** Pieces for the set's cloak (all of them earn its headwear). */
export const HALF_SET = 3;
/** Spares traded for one missing piece, and the Souls a spare left over at the week's end turns into. */
export const TRADE = 2;
export const SPARE_SOULS = 25;

export interface GoodsState {
  /** 'captain:pearl' -> pieces ever dug up or received, and pieces ever given, traded or turned to Souls. */
  found: Record<string, number>;
  gone: Record<string, number>;
  /** The Daily number of the last dig, and the digs made that day. */
  day: number;
  digs: number;
}

export const emptyGoods = (): GoodsState => ({ found: {}, gone: {}, day: 0, digs: 0 });

const KEYS = new Set(GOODS_SETS.flatMap((s) => s.pieces.map((p) => `${s.id}:${p.id}`)));

export function cleanGoods(v: unknown): GoodsState {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  const whole = (n: unknown, max: number) => Math.max(0, Math.min(max, Math.floor(Number(n) || 0)));
  const counts = (c: unknown) => {
    const out: Record<string, number> = {};
    if (c && typeof c === 'object') for (const [k, n] of Object.entries(c as Record<string, unknown>)) if (KEYS.has(k) && whole(n, 9999)) out[k] = whole(n, 9999);
    return out;
  };
  return { found: counts(o.found), gone: counts(o.gone), day: whole(o.day, 1e7), digs: whole(o.digs, 99) };
}

/** Two devices' goods: the most of each count, and the later day's digs. */
export function mergeGoods(a: GoodsState, b: GoodsState): GoodsState {
  const most = (x: Record<string, number>, y: Record<string, number>) => {
    const out = { ...x };
    for (const [k, n] of Object.entries(y)) out[k] = Math.max(out[k] ?? 0, n);
    return out;
  };
  const day = Math.max(a.day, b.day);
  return { found: most(a.found, b.found), gone: most(a.gone, b.gone), day, digs: Math.max(a.day === day ? a.digs : 0, b.day === day ? b.digs : 0) };
}

/** Whether Grave Goods has begun, and the set, week and days left on a given Daily. */
export function goodsWeek(dailyNo: number): { set: GoodsSet; week: number; daysLeft: number } | null {
  const n = dailyNo - GOODS_DAILY;
  if (n < 0) return null;
  const week = Math.floor(n / 7);
  return { set: GOODS_SETS[week % GOODS_SETS.length], week, daysLeft: 7 - (n % 7) };
}

/** How many of a piece you hold. */
export const held = (g: GoodsState, set: GoodsSet, piece: string) => Math.max(0, (g.found[`${set.id}:${piece}`] ?? 0) - (g.gone[`${set.id}:${piece}`] ?? 0));
/** Copies past the first: those can be given or traded, the first never. */
export const spare = (g: GoodsState, set: GoodsSet, piece: string) => Math.max(0, held(g, set, piece) - 1);
export const missing = (g: GoodsState, set: GoodsSet) => set.pieces.filter((p) => !held(g, set, p.id));
export const collected = (g: GoodsState, set: GoodsSet) => set.pieces.length - missing(g, set).length;
export const spares = (g: GoodsState, set: GoodsSet) => set.pieces.reduce((n, p) => n + spare(g, set, p.id), 0);

const add = (g: GoodsState, side: 'found' | 'gone', set: GoodsSet, piece: string, n = 1) => {
  const k = `${set.id}:${piece}`;
  g[side][k] = (g[side][k] ?? 0) + n;
};

/** Digs still to be had today. */
export const digsLeft = (g: GoodsState, dailyNo: number) => (goodsWeek(dailyNo) ? Math.max(0, DIGS_A_DAY - (g.day === dailyNo ? g.digs : 0)) : 0);

export interface Dig { set: GoodsSet; piece: GoodsPiece; fresh: boolean; have: number; left: number }

/**
 * A finished run digs one piece up (changes `g`). Null when there's nothing to dig: before the first
 * week, a run that didn't get to DIG_FLOOR, or today's digs already used.
 */
export function dig(g: GoodsState, dailyNo: number, floor: number, rnd: () => number = Math.random): Dig | null {
  const w = goodsWeek(dailyNo);
  if (!w || floor < DIG_FLOOR || !digsLeft(g, dailyNo)) return null;
  const first = g.day !== dailyNo;
  const lost = missing(g, w.set);
  const from = first && lost.length ? lost : w.set.pieces;
  const piece = from[Math.min(from.length - 1, Math.floor(rnd() * from.length))];
  const fresh = !held(g, w.set, piece.id);
  add(g, 'found', w.set, piece.id);
  g.digs = first ? 1 : g.digs + 1;
  g.day = dailyNo;
  return { set: w.set, piece, fresh, have: collected(g, w.set), left: digsLeft(g, dailyNo) };
}

/** A spare given away. False if there isn't one. */
export function giveSpare(g: GoodsState, set: GoodsSet, piece: string): boolean {
  if (!spare(g, set, piece)) return false;
  add(g, 'gone', set, piece);
  return true;
}

/** Whether TRADE spares can be swapped for a piece still missing. */
export const canTrade = (g: GoodsState, set: GoodsSet) => spares(g, set) >= TRADE && missing(g, set).length > 0;

/** Swap TRADE spares (from the pieces you have most of) for one missing piece. */
export function trade(g: GoodsState, set: GoodsSet, piece: string): boolean {
  if (!canTrade(g, set) || held(g, set, piece) || !set.pieces.some((p) => p.id === piece)) return false;
  for (let i = 0; i < TRADE; i++) {
    const most = set.pieces.slice().sort((a, b) => spare(g, set, b.id) - spare(g, set, a.id))[0];
    add(g, 'gone', set, most.id);
  }
  add(g, 'found', set, piece);
  return true;
}

/** A piece another player sent, as 'g:<set>:<piece>'. Null if this game doesn't know it. */
export function receivePiece(g: GoodsState, item: string): { set: GoodsSet; piece: GoodsPiece; fresh: boolean } | null {
  const [, s, p] = /^g:([a-z]+):([a-z]+)$/.exec(item) ?? [];
  const set = GOODS_SETS.find((x) => x.id === s);
  const piece = set?.pieces.find((x) => x.id === p);
  if (!set || !piece) return null;
  const fresh = !held(g, set, piece.id);
  add(g, 'found', set, piece.id);
  return { set, piece, fresh };
}

/** Once a set's week is over, its spares turn into Souls. Returns how many there were. */
export function settleSpares(g: GoodsState, dailyNo: number): number {
  const now = goodsWeek(dailyNo)?.set.id;
  let n = 0;
  for (const set of GOODS_SETS) {
    if (set.id === now) continue;
    for (const p of set.pieces) {
      const s = spare(g, set, p.id);
      if (s) add(g, 'gone', set, p.id, s);
      n += s;
    }
  }
  return n;
}

/** The unlocks a set's pieces have earned: 'goods:captain:3' for the cloak, 'goods:captain:6' for the headwear. */
export function goodsEarned(g: GoodsState): string[] {
  return GOODS_SETS.flatMap((s) => {
    const n = collected(g, s);
    return [...(n >= HALF_SET ? [`goods:${s.id}:3`] : []), ...(n >= s.pieces.length ? [`goods:${s.id}:6`] : [])];
  });
}
