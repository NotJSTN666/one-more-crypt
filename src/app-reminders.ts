// Reminders in the Google Play app. Its built-in browser can't receive web notifications, so the
// app keeps the Daily's reminders itself (android/.../Reminders.java): 8 AM when a new crypt is
// open, and 7 PM if it hasn't been played. The game turns them on and off through window.OMCApp,
// which app versions from before 1.1.0 don't have. push.ts uses this wherever it's there.
import { t } from './i18n';

interface AppBridge {
  state(): string;
  set(morning: boolean, evening: boolean): void;
  played(daily: number): void;
  texts(json: string): void;
  openSettings(): void;
}

export interface AppReminders {
  morning: boolean;
  evening: boolean;
  /** Whether the phone lets the app show notifications. */
  allowed: boolean;
}

const bridge = (): AppBridge | undefined => (window as unknown as { OMCApp?: AppBridge }).OMCApp;

/** What the app has switched on, or null outside an app that can remind. */
export function appReminders(): AppReminders | null {
  try {
    const s = JSON.parse(bridge()?.state() ?? 'null') as Partial<AppReminders> | null;
    return s && typeof s.morning === 'boolean' ? { morning: s.morning, evening: s.evening === true, allowed: s.allowed === true } : null;
  } catch {
    return null;
  }
}

/** Android said no, and won't ask again by itself: only its settings can turn them back on. */
export class RemindersBlocked extends Error {}

/** Choose the reminders. Android asks the player first if it hasn't yet; rejects if they say no. */
export function setAppReminders(morning: boolean, evening: boolean): Promise<void> {
  const app = bridge();
  if (!app) return Promise.reject(new Error('This app cannot show reminders yet. Update it on Google Play.'));
  return new Promise((resolve, reject) => {
    const answered = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== 'set') return;
      window.removeEventListener('omc-app', answered);
      const now = appReminders();
      if (now && now.morning === morning && now.evening === evening && (now.allowed || (!morning && !evening))) resolve();
      else reject(new RemindersBlocked('Notifications are off for One More Crypt. Turn them on in your phone\'s settings.'));
    };
    window.addEventListener('omc-app', answered);
    app.set(morning, evening);
  });
}

export function openAppNotificationSettings() {
  bridge()?.openSettings();
}

let told = '';
/** Tell the app which Daily is done, so it stays quiet about it, and its reminders' words in the player's language. */
export function tellAppPlayed(lastDaily: number) {
  const app = bridge();
  if (!app || !appReminders()) return;
  try {
    if (lastDaily > 0) app.played(lastDaily);
    const words = JSON.stringify({
      morning: `${t('Daily #{0} is open')} 🕯️`,
      morning_body: t('Same crypt for everyone, one try. How deep can you go?'),
      closing: t('Daily #{0} closes in {1}h'),
      waiting: t('Daily #{0} is still waiting'),
      evening_body: t("You haven't gone down yet today. One try before it's gone."),
    });
    if (words !== told) app.texts((told = words));
  } catch {
    // the app's own words and yesterday's answer do
  }
}

// ---------- the pop-up ----------
// Over the title screen, once a player has a run behind them: what the reminders are, before
// Android's own question (which it stops asking after two noes). "Not now" waits a week, and after
// three of those it doesn't come back; the switches stay in Settings.

const ASK_KEY = 'omc:app-remind-ask';
const ASK_EVERY_DAYS = 7;
const ASK_TIMES = 3;

function asked(): { day: number; times: number } {
  try {
    const [day, times] = (localStorage.getItem(ASK_KEY) ?? '').split(':').map(Number);
    return { day: day || 0, times: times || 0 };
  } catch {
    return { day: 0, times: 0 };
  }
}

function noteAsked(today: number) {
  try {
    localStorage.setItem(ASK_KEY, `${today}:${asked().times + 1}`);
  } catch {
    // no storage: it asks again next time
  }
}

/** Whether to ask now: in an app that can remind, reminders off, a run played, and not asked lately. */
export function appReminderAskDue(runs: number, today: number): boolean {
  const s = appReminders();
  if (!s || ((s.morning || s.evening) && s.allowed) || runs < 1) return false;
  const { day, times } = asked();
  return times < ASK_TIMES && (!day || today - day >= ASK_EVERY_DAYS);
}

/** The pop-up. `playedToday` picks the crypt its example shows; `say` is the game's toast. */
export function showAppReminderAsk(today: number, playedToday: boolean, say: (text: string) => void) {
  if (document.getElementById('remind-pop')) return;
  noteAsked(today);
  const back = document.activeElement as HTMLElement | null;
  const pop = document.createElement('div');
  pop.id = 'remind-pop';
  pop.className = 'remind-pop';
  pop.innerHTML = `
    <div class="remind-pop-card" role="dialog" aria-modal="true" aria-labelledby="remind-pop-title">
      <div class="remind-pop-note" aria-hidden="true">
        <img src="icons/icon-192.png" alt="" width="34" height="34" />
        <div><b>Daily #${playedToday ? today + 1 : today} is open</b><span>Same crypt for everyone, one try. How deep can you go?</span></div>
        <time>8:00</time>
      </div>
      <h3 id="remind-pop-title">Know when the next crypt opens</h3>
      <p class="remind-pop-text" role="status">One notification at 8 AM when a new crypt is ready, and one at 7 PM if you haven't played it.</p>
      <button type="button" class="btn primary" data-act="on">🔔 Turn on notifications</button>
      <button type="button" class="btn" data-act="later">Not now</button>
      <p class="fine">You can change this any time in Settings.</p>
    </div>`;
  const status = pop.querySelector<HTMLElement>('[role=status]')!;
  const yes = pop.querySelector<HTMLButtonElement>('[data-act=on]')!;
  const close = () => {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('omc-app', onReturn);
    pop.remove();
    back?.focus?.();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopImmediatePropagation();
      close();
    } else if (!pop.contains(document.activeElement)) yes.focus();
    else e.stopPropagation();
  };
  const done = () => {
    close();
    say('🔔 Reminders on');
  };
  const turnOn = async () => {
    yes.disabled = true;
    try {
      await setAppReminders(true, true);
      done();
    } catch (e) {
      yes.disabled = false;
      status.textContent = (e as Error).message;
      yes.textContent = 'Open phone settings';
      yes.dataset.act = 'settings';
    }
  };
  // Back from the phone's settings with notifications allowed: finish what they asked for.
  const onReturn = (e: Event) => {
    if ((e as CustomEvent<string>).detail === 'back' && yes.dataset.act === 'settings' && appReminders()?.allowed) void turnOn();
  };
  pop.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'later' || e.target === pop) close();
    else if (act === 'settings') openAppNotificationSettings();
    else if (act === 'on') void turnOn();
  });
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('omc-app', onReturn);
  document.body.appendChild(pop);
  yes.focus({ preventScroll: true });
}
