import { beforeEach, describe, expect, it, vi } from 'vitest';

// A stand-in for the app's side (GameBridge.java): says yes or no to Android's question.
function fakeApp(answer: 'yes' | 'no', start = { morning: false, evening: false, allowed: false }) {
  const s = { ...start };
  const calls: string[] = [];
  const win = new EventTarget() as EventTarget & { OMCApp?: unknown };
  win.OMCApp = {
    state: () => JSON.stringify(s),
    set: (m: boolean, e: boolean) => {
      if (!m && !e) Object.assign(s, { morning: false, evening: false });
      else if (answer === 'yes') Object.assign(s, { morning: m, evening: e, allowed: true });
      queueMicrotask(() => win.dispatchEvent(new CustomEvent('omc-app', { detail: 'set' })));
    },
    played: (n: number) => calls.push(`played ${n}`),
    texts: (j: string) => calls.push(j),
    openSettings: () => calls.push('settings'),
  };
  vi.stubGlobal('window', win);
  return { s, calls };
}

describe("the Play app's reminders", () => {
  beforeEach(() => {
    const kept: Record<string, string> = {};
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => (kept[k] = v), removeItem: (k: string) => delete kept[k] });
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Linux; Android 14) OneMoreCryptAndroid/1.1.0', languages: ['en-US'], language: 'en-US' });
  });

  it('stays out of the way in a browser, an older app and before the page is trusted', async () => {
    const { appReminders, appReminderAskDue } = await import('./app-reminders');
    vi.stubGlobal('window', new EventTarget());
    expect(appReminders()).toBeNull();
    expect(appReminderAskDue(5, 71)).toBe(false);
    vi.stubGlobal('window', Object.assign(new EventTarget(), { OMCApp: { state: () => '{}' } }));
    expect(appReminders()).toBeNull();
    expect(appReminderAskDue(5, 71)).toBe(false);
  });

  it('asks after a run, waits a week after "Not now", and gives up after three', async () => {
    fakeApp('yes');
    const { appReminderAskDue } = await import('./app-reminders');
    expect(appReminderAskDue(0, 71)).toBe(false);
    expect(appReminderAskDue(1, 71)).toBe(true);
    localStorage.setItem('omc:app-remind-ask', '71:1');
    expect(appReminderAskDue(1, 77)).toBe(false);
    expect(appReminderAskDue(1, 78)).toBe(true);
    localStorage.setItem('omc:app-remind-ask', '90:3');
    expect(appReminderAskDue(1, 200)).toBe(false);
  });

  it('turns them on once Android agrees, through the same calls the profile uses', async () => {
    fakeApp('yes');
    const { appReminderAskDue } = await import('./app-reminders');
    const { enableReminders, reminderPrefs, remindersAvailable, disableReminders } = await import('./push');
    expect(remindersAvailable()).toBe(true);
    expect(reminderPrefs()).toBeNull();
    await enableReminders();
    expect(reminderPrefs()).toMatchObject({ morning: true, evening: true, rivals: false, mentions: false, races: false });
    expect(appReminderAskDue(3, 71)).toBe(false);
    // signing out leaves the phone's reminders alone
    await disableReminders();
    expect(reminderPrefs()?.morning).toBe(true);
    await enableReminders({ morning: false, evening: false, rivals: false, mentions: false, races: false });
    expect(reminderPrefs()).toBeNull();
  });

  it('says where to look when Android says no', async () => {
    fakeApp('no');
    const { enableReminders, reminderPrefs } = await import('./push');
    await expect(enableReminders()).rejects.toThrow("Turn them on in your phone's settings");
    expect(reminderPrefs()).toBeNull();
  });

  it('tells the app the last Daily and its words, the words only once', async () => {
    vi.resetModules();
    const { calls } = fakeApp('yes');
    const { tellAppPlayed } = await import('./app-reminders');
    tellAppPlayed(0);
    tellAppPlayed(71);
    expect(calls.filter((c) => c.startsWith('played'))).toEqual(['played 71']);
    const words = calls.filter((c) => c.startsWith('{'));
    expect(words).toHaveLength(1);
    expect(JSON.parse(words[0])).toMatchObject({ morning: 'Daily #{0} is open 🕯️', closing: 'Daily #{0} closes in {1}h' });
  });
});
