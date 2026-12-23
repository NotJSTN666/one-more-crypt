// Posting finished runs: they wait in a queue on this device until the server has each one.
import type { RunSubmission } from './online';

export interface RunQueue {
  /** The runs waiting, oldest first (read anew each time: a run can finish while others are going up). */
  queue: () => RunSubmission[];
  /** This run is done with: posted, too late, or never to be taken. */
  drop: (run: RunSubmission) => void;
  /** Whether there's an account to post to. */
  ready: () => boolean;
  /** Post one run. Throws, with the server's `code` if it answered, when it isn't taken. */
  submit: (run: RunSubmission) => Promise<void>;
  /** Today's Daily number. */
  today: number;
  /** The server refused this Daily. */
  refused: (dailyNo: number) => void;
}

/**
 * Send what's waiting, one at a time, until it's gone or the server can't be reached.
 *
 * Only a run the server refuses for itself (a value out of range, or an Endless run it won't
 * take) is dropped. Anything else (offline, a sign-in that needs refreshing, a hiccup) keeps it
 * queued for the next try. A refused Daily is kept too, until it's too old to post, in case it's
 * only this device's clock running ahead; the runs behind it go up without it.
 */
export async function sendRuns(q: RunQueue): Promise<void> {
  const refused = new Set<RunSubmission>();
  while (q.ready()) {
    const run = q.queue().find((r) => !refused.has(r));
    if (!run) return;
    // The server takes a Daily until the day after; one older than that is let go.
    const late = run.mode === 'daily' && (run.daily_no ?? 0) < q.today - 1;
    if (!late) {
      try {
        await q.submit(run);
      } catch (e) {
        const code = String((e as { code?: string } | null)?.code ?? '');
        if (code === '42501' && run.mode === 'daily') {
          refused.add(run);
          q.refused(run.daily_no ?? 0);
          continue;
        }
        if (!(code.startsWith('22') || code === '23514' || code === '42501')) return;
      }
    }
    q.drop(run);
  }
}
