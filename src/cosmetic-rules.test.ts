import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rules, sql } from '../scripts/cosmetic-rules';
import { SOUL_RANKS } from './progression';

// The server's check on saved progress (profiles_sane_meta in supabase/schema.sql) reads what each
// cosmetic takes from public.cosmetic_rules, and the Soul Ranks from its own copy.
describe('server cosmetic rules', () => {
  it('supabase/cosmetic-rules.sql is up to date (npx vite-node scripts/cosmetic-rules.ts)', () => {
    expect(readFileSync(new URL('../supabase/cosmetic-rules.sql', import.meta.url), 'utf8')).toBe(sql());
  });

  it('has one rule per cosmetic', () => {
    const keys = rules().map((r) => `${r.slot}|${r.id}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("matches the schema's Soul Ranks", () => {
    const schema = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
    expect(schema).toContain(`ranks constant numeric[] := array[${SOUL_RANKS.map((r) => r.souls).join(', ')}];`);
    expect(schema).toContain(`rank_names constant text[] := array[${SOUL_RANKS.map((r) => `'${r.name}'`).join(', ')}];`);
  });
});
