import { beforeEach, describe, expect, it, vi } from 'vitest';

let store: Record<string, string> = {};
const load = async () => {
  vi.resetModules();
  return import('./unseen');
};

describe('prizes wait until the player has seen them', () => {
  beforeEach(() => {
    store = {};
    vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => void (store[k] = v), removeItem: (k: string) => void delete store[k] });
  });

  it('is still there after the game is closed, and gone once seen', async () => {
    const a = await load();
    a.notePrize('me', { kind: 'heat', won: [{ week: '2026-12-21', place: 1, total: 9 }] });
    const b = await load();
    const p = b.nextPrize('me')!;
    expect(p).toEqual({ kind: 'heat', won: [{ week: '2026-12-21', place: 1, total: 9 }] });
    b.prizeSeen('me', p);
    expect(b.nextPrize('me')).toBeNull();
    expect((await load()).nextPrize('me')).toBeNull();
    expect(store).toEqual({});
  });

  it('shows a podium, a top tenth and a week one after another', async () => {
    const u = await load();
    u.notePrize('me', { kind: 'heat', won: [{ week: '2026-12-21', place: 2, total: 9 }] });
    u.notePrize('me', { kind: 'tenth', won: [{ dailyNo: 74, place: 5, total: 66, tenth: true }] });
    u.notePrize('me', { kind: 'weekly', won: [{ week: '2026-12-21', place: 1, total: 80 }] });
    u.notePrize('me', { kind: 'podium', won: [{ dailyNo: 75, place: 1, total: 67 }] });
    const order: string[] = [];
    for (let p = u.nextPrize('me'); p; p = u.nextPrize('me')) {
      order.push(p.kind);
      u.prizeSeen('me', p);
    }
    expect(order).toEqual(['podium', 'tenth', 'weekly', 'heat']);
  });

  it('puts finishes of one kind on one screen, each once', async () => {
    const u = await load();
    for (const n of [73, 74, 74]) u.notePrize('me', { kind: 'podium', won: [{ dailyNo: n, place: 2, total: 60 }] });
    const p = u.nextPrize('me')!;
    expect(p.won.length).toBe(2);
    // one found while that screen was up isn't marked seen with it
    u.notePrize('me', { kind: 'podium', won: [{ dailyNo: 75, place: 3, total: 60 }] });
    u.prizeSeen('me', p);
    expect(u.nextPrize('me')!.won).toEqual([{ dailyNo: 75, place: 3, total: 60 }]);
  });

  it("never shows another account's prizes", async () => {
    const u = await load();
    u.notePrize('me', { kind: 'podium', won: [{ dailyNo: 75, place: 1, total: 67 }] });
    expect(u.nextPrize('you')).toBeNull();
    u.prizeSeen('you', u.nextPrize('me')!);
    expect(u.nextPrize('me')).not.toBeNull();
  });

  it('leaves out anything the screens cannot draw', async () => {
    store['omc:prizes'] = JSON.stringify([
      { who: 'me', prizes: [{ kind: 'podium', won: [{ dailyNo: 75, place: 7, total: 67 }] }, { kind: 'crown', won: [{}] }, { kind: 'heat', won: [{ week: '<b>', place: 1, total: 3 }] }, null] },
      7,
    ]);
    expect((await load()).nextPrize('me')).toBeNull();
    store['omc:prizes'] = 'nonsense';
    expect((await load()).nextPrize('me')).toBeNull();
  });
});
