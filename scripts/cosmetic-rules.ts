// What every cosmetic takes to earn, for the server's check on saved progress (supabase/schema.sql,
// profiles_sane_meta): the part of each unlock the server can see for itself. Writes
// supabase/cosmetic-rules.sql, which refills public.cosmetic_rules; run it after adding cosmetics.
// (src/cosmetic-rules.test.ts fails while the file is out of date.)
//
//   npx vite-node scripts/cosmetic-rules.ts
import { writeFileSync } from 'node:fs';
import { AURAS, DECOR, HEADS, HERO_CLOAKS, LOOKS } from '../src/progression';
import { DEPTH_INKS, EFFECTS, INKS, type StyleDef } from '../src/name-style';

/** kind: what the server checks; n: the amount. 'trust' is an unlock only the player's own device knows. */
export type Rule = { id: string; slot: 'look' | 'head' | 'aura' | 'decor' | 'ink' | 'fx'; kind: string; n: number };

type AnyUnlock = Record<string, unknown> | undefined;
function rule(id: string, slot: Rule['slot'], u: AnyUnlock): Rule {
  if (!u) return { id, slot, kind: 'trust', n: 0 };
  if ('cost' in u) return { id, slot, kind: 'cost', n: Number(u.cost) };
  if ('floor' in u) return { id, slot, kind: 'floor', n: Number(u.floor) };
  if ('streak' in u) return { id, slot, kind: 'streak', n: Number(u.streak) };
  if ('rank' in u) return { id, slot, kind: 'rank', n: Number(u.rank) };
  if ('level' in u) return { id, slot, kind: 'level', n: Number(u.level) };
  if ('patron' in u) return { id, slot, kind: 'patron', n: 0 };
  if ('wins' in u) return { id, slot, kind: 'wins', n: Number(u.wins) };
  if ('podium' in u) return { id, slot, kind: 'podium', n: Number(u.podium) };
  return { id, slot, kind: 'trust', n: 0 };
}
function style(s: StyleDef, slot: 'ink' | 'fx'): Rule {
  const k = s.need.kind;
  if (k === 'dailies' || k === 'floor' || k === 'streak') return { id: s.id, slot, kind: k, n: s.need.n };
  if (k === 'champion') return { id: s.id, slot, kind: 'wins', n: 1 };
  return { id: s.id, slot, kind: 'trust', n: 0 };
}

export function rules(): Rule[] {
  return [
    ...LOOKS.map((l) => rule(l.id, 'look', l.unlock as AnyUnlock)),
    ...HERO_CLOAKS.map((l) => rule(l.id, 'look', l.unlock as AnyUnlock)),
    ...HEADS.map((h) => rule(h.id, 'head', h.unlock as AnyUnlock)),
    ...AURAS.map((a) => rule(a.id, 'aura', a.unlock as AnyUnlock)),
    ...DECOR.map((d) => ({ id: d.id, slot: 'decor' as const, kind: 'cost', n: d.cost })),
    ...[...INKS, ...DEPTH_INKS].map((s) => style(s, 'ink')),
    ...EFFECTS.map((s) => style(s, 'fx')),
  ];
}

export function sql(): string {
  const rows = rules().map((r) => `  ('${r.id}', '${r.slot}', '${r.kind}', ${r.n})`);
  return `-- Written by scripts/cosmetic-rules.ts from the game's own cosmetic lists: don't edit by hand.
create table if not exists public.cosmetic_rules (id text not null, slot text not null, kind text not null, n int not null default 0, primary key (slot, id));
alter table public.cosmetic_rules enable row level security;
begin;
delete from public.cosmetic_rules;
insert into public.cosmetic_rules (id, slot, kind, n) values
${rows.join(',\n')}
on conflict do nothing;
commit;
`;
}

if (!process.env.VITEST) {
  writeFileSync(new URL('../supabase/cosmetic-rules.sql', import.meta.url), sql());
  const by = rules().reduce<Record<string, number>>((m, r) => ((m[r.kind] = (m[r.kind] ?? 0) + 1), m), {});
  console.log(`${rules().length} cosmetics:`, by);
}
