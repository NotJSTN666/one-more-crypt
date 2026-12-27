import { describe, expect, it, vi } from 'vitest';

// The languages kept in files of their own: each file only holds lines the main table has, with
// the same numbers and names, and the game finds them once the file has come.
describe('the languages in their own files', () => {
  it('only uses English the main table has, and the numbers and names it holds', async () => {
    const { STRINGS } = await import('./i18n-strings');
    const marks = (s: string) => new Set(s.match(/\{[0-9a-e]\}/g) ?? []);
    for (const lang of ['de', 'it', 'pl', 'tr', 'id']) {
      const table = (await import(`./i18n-${lang}.ts`)).default as Record<string, string>;
      expect(Object.keys(table).length, lang).toBeGreaterThan(Object.keys(STRINGS).length * 0.9);
      for (const [en, tr] of Object.entries(table)) {
        expect(STRINGS[en], `${lang}: ${en}`).toBeDefined();
        const want = marks(en);
        const got = marks(tr);
        for (const m of got) expect(want.has(m), `${lang}: ${en} → ${tr}`).toBe(true);
        expect(want.size - got.size, `${lang}: ${en} → ${tr}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('translates to German once its file is here', async () => {
    vi.resetModules();
    const kept: Record<string, string> = { 'omc:lang': 'de' };
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => (kept[k] = v) });
    vi.stubGlobal('navigator', { languages: ['en-US'], language: 'en-US' });
    const { t, ready } = await import('./i18n');
    await ready;
    expect(t('Settings')).toBe('Einstellungen');
    expect(t('Floor 41')).toBe('Ebene 41');
    expect(t('FLOOR 3')).toBe('EBENE 3');
    expect(t('Ghoul hit you for 3')).toBe('Ghul traf dich für 3');
    expect(t('🩸 Sanguine Blade cost you 2 HP')).toBe('🩸 Die Sanguinische Klinge hat dich 2 LP gekostet');
    expect(t('🩸 The walls cost you 3 HP')).toBe('🩸 Die Mauern haben dich 3 LP gekostet');
    expect(t('📳 Screen shake')).toBe('📳 Bildschirmwackeln');
    vi.unstubAllGlobals();
  });

  it('writes Turkish capitals the Turkish way', async () => {
    vi.resetModules();
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'omc:lang' ? 'tr' : null), setItem: () => undefined });
    vi.stubGlobal('navigator', { languages: ['en-US'], language: 'en-US' });
    const { t, ready } = await import('./i18n');
    await ready;
    // a dotted i stays dotted in capitals ("sesi" → "SESİ")
    expect(t('WAVE 4')).toBe('DALGA 4');
    expect(t('NICE RUN!')).toBe('GÜZEL OYUN!');
    expect(t('TIME STOPS')).toBe('ZAMAN DURUYOR');
    expect(t('Toggle sound'.toUpperCase())).toBe('SESİ AÇ/KAPAT');
    vi.unstubAllGlobals();
  });
});
