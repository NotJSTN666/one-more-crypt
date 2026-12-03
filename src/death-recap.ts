// How you fell: the last few turns before a death, told plainly on the death screen, with one
// line on why it happened, so a sudden death has an explanation instead of a mystery.
import { ELITES, type EliteMod } from './content';
import type { DeathInfo, GameEvent } from './game';

export interface FellBlow {
  src: string;
  amount: number;
  id?: number;
  elite?: EliteMod | null;
}

export interface FellTurn {
  turn: number;
  /** Health when the turn's first blow landed, and after the turn. */
  hpStart: number;
  hpEnd: number;
  blows: FellBlow[];
  dodged: number;
  blocked: number;
  healed: number;
  revived: boolean;
}

/** Turns kept: enough to see a death coming, few enough to read at a glance. */
const KEEP = 3;

/** Turns where something touched your health, newest last. */
export class FallRecord {
  turns: FellTurn[] = [];

  reset() {
    this.turns = [];
  }

  /** After a batch of events: `turn` is the game's turn count, `hp` the hero's health now. */
  note(turn: number, events: GameEvent[], hp: number) {
    const blows: FellBlow[] = [];
    let dodged = 0;
    let blocked = 0;
    let healed = 0;
    let revived = false;
    let start: number | null = null;
    for (const ev of events) {
      if (ev.t === 'hurt') {
        blows.push({ src: ev.src ?? 'something', amount: ev.amount, id: ev.id, elite: ev.elite });
        if (start === null) start = ev.before ?? null;
      } else if (ev.t === 'dodge') dodged++;
      else if (ev.t === 'block') blocked++;
      else if (ev.t === 'heal' && ev.amount > 0) healed += ev.amount;
      else if (ev.t === 'revive') revived = true;
    }
    if (!blows.length && !dodged && !blocked) return;
    const last = this.turns[this.turns.length - 1];
    if (last && last.turn === turn) {
      last.blows.push(...blows);
      last.dodged += dodged;
      last.blocked += blocked;
      last.healed += healed;
      last.revived ||= revived;
      last.hpEnd = hp;
      return;
    }
    const hurt = blows.reduce((a, b) => a + b.amount, 0);
    this.turns.push({ turn, hpStart: start ?? hp + hurt - healed, hpEnd: hp, blows, dodged, blocked, healed, revived });
    if (this.turns.length > KEEP) this.turns.shift();
  }
}

/** "Swift Wraith", or just "Ghoul". */
export function blowName(b: FellBlow): string {
  return b.elite ? `${ELITES[b.elite].name} ${b.src}` : b.src;
}

/** "the Ghoul", "the Bone Warden": a name as it reads mid-sentence. */
function the(name: string): string {
  return /^the /i.test(name) ? `the ${name.slice(4)}` : `the ${name}`;
}

/** One turn in words: "Swift Wraith hit you twice (2 + 2) · you dodged a Ghoul". */
export function turnWords(t: FellTurn): string {
  const groups = new Map<string, number[]>();
  for (const b of t.blows) {
    const key = `${b.id ?? b.src}|${blowName(b)}`;
    groups.set(key, [...(groups.get(key) ?? []), b.amount]);
  }
  const parts = [...groups].map(([key, hits]) => {
    const name = key.split('|')[1];
    const who = /^(the |your |an? )/.test(name) ? name[0].toUpperCase() + name.slice(1) : name;
    return hits.length > 1 ? `${who} hit you ${hits.length === 2 ? 'twice' : `${hits.length} times`} (${hits.join(' + ')})` : `${who} hit you for ${hits[0]}`;
  });
  if (t.blocked) parts.push(`your shield blocked ${t.blocked === 1 ? 'a blow' : `${t.blocked} blows`}`);
  if (t.dodged) parts.push(`you dodged ${t.dodged === 1 ? 'a blow' : `${t.dodged} blows`}`);
  if (t.healed) parts.push(`you healed ${t.healed}`);
  if (t.revived) parts.push('you rose again');
  return parts.join(' · ');
}

/** Why it happened, in one line, or null when the turns say it all. */
export function fellWhy(turns: FellTurn[], info: DeathInfo | null): string | null {
  if (!info) return null;
  const cause = info.cause;
  if (cause === 'Death') return "Death's touch ends any run, whatever your health. Stay ahead of him and take the stairs.";
  if (cause === 'an exploding foe') return 'Explosive foes burst when they die and hurt everything around them, you included. Finish them while you can spare 2 HP.';
  if (cause === 'the spikes') return 'Spikes hurt whoever steps on them, you too. Lure foes across them instead.';
  if (cause === 'the lava') return 'Lava burns whoever steps in it. Go around.';
  if (cause === 'the plague mist') return 'The plague mist bites every 3rd turn you stay in it. Keep moving, or carry a candle.';
  if (info.telegraphed) return 'That blow was aimed a turn ahead: red or glowing tiles are struck next turn. Step off them.';
  const fatal = turns[turns.length - 1];
  const killer = fatal?.blows.find((b) => b.id !== undefined && b.id === info.by) ?? fatal?.blows[fatal.blows.length - 1];
  if (killer?.elite === 'swift') return `Swift foes act twice each turn: ${the(killer.src)} could step in and strike at once, or strike twice.`;
  const foes = new Set(fatal?.blows.filter((b) => b.id !== undefined).map((b) => b.id));
  if (foes.size >= 2) return `${foes.size} foes struck on the same turn. Ending a turn beside several of them adds up fast.`;
  if (info.hpBefore >= info.maxHp && killer) return `One blow from ${the(blowName(killer))} was more than your whole health.`;
  if (killer?.elite === 'vampiric') return 'Vampiric foes heal each time they wound you, so a long trade favours them.';
  return null;
}
