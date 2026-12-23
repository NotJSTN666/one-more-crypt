import { beforeAll, describe, expect, it, vi } from 'vitest';

let t: (s: string) => string;

beforeAll(async () => {
  const kept: Record<string, string> = { 'omc:lang': 'es' };
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => (kept[k] = v) });
  vi.stubGlobal('navigator', { languages: ['en-US'], language: 'en-US' });
  const words = await import('./i18n');
  await words.ready;
  t = words.t;
});

describe('translating to Spanish', () => {
  it('finds exact text and keeps the space around it', () => {
    expect(t('Settings')).toBe('Ajustes');
    expect(t('  Resume ')).toBe('  Continuar ');
  });
  it('fills in numbers', () => {
    expect(t('Floor 41')).toBe('Piso 41');
    expect(t('Heal 2 HP (5/10)')).toBe('Cura 2 PV (5/10)');
    expect(t('+1,250 Souls')).toBe('+1,250 Almas');
  });
  it('fills in names', () => {
    expect(t('Ghoul hit you for 3')).toBe('Necrófago te pegó 3');
    expect(t("Today's hero: the Necromancer. One attempt.")).toBe('Héroe de hoy: el Nigromante. Un intento.');
  });
  it('matches text in capitals', () => {
    expect(t('FLOOR 3')).toBe('PISO 3');
    expect(t('THE LICH KING RISES')).toBe('SE ALZA: EL REY LICHE');
  });
  it('translates around icons, lists and labels', () => {
    expect(t('📳 Screen shake')).toBe('📳 Temblor de pantalla');
    expect(t('Daily #52 · slain by a Ghoul')).toBe('Diario n.º 52 · abatido por: Necrófago');
    expect(t('New cloak: Bone White')).toBe('Capa nueva: Blanco hueso');
    expect(t('New cloak: Wobblecrest')).toBe('Capa nueva: Wobblecrest');
    expect(t("7 HP · Shadowstep: Every 3rd step is free: foes don't act (Death still does). 15% dodge.")).toBe('7 PV · ' + t('Shadowstep') + ': ' + t("Every 3rd step is free: foes don't act (Death still does). 15% dodge."));
    expect(t("Shadowstep: Every 3rd step is free: foes don't act (Death still does). 15% dodge.")).not.toContain('Every');
  });
  it('leaves what it does not know alone', () => {
    expect(t('Mortimer')).toBe('Mortimer');
    expect(t('12')).toBe('12');
  });
});

describe('the table', () => {
  it('only uses numbers and names the English has, and leaves out at most one', async () => {
    const { STRINGS } = await import('./i18n-strings');
    const marks = (s: string) => new Set(s.match(/\{[0-9a-e]\}/g) ?? []);
    for (const [en, row] of Object.entries(STRINGS)) {
      const want = marks(en);
      for (const tr of row) {
        const got = marks(tr);
        for (const m of got) expect(want.has(m), `${en} → ${tr}`).toBe(true);
        expect(want.size - got.size, `${en} → ${tr}`).toBeLessThanOrEqual(1);
      }
    }
  });
});
