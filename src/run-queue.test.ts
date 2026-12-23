import { describe, expect, it } from 'vitest';
import type { RunSubmission } from './online';
import { sendRuns } from './run-queue';

const TODAY = 70;
const run = (mode: 'daily' | 'endless', floor: number, daily = TODAY) => ({ mode, daily_no: mode === 'daily' ? daily : null, floor }) as unknown as RunSubmission;

/** A queue and a server that answers each run with an error code, or takes it (null). */
function setup(pending: RunSubmission[], answer: (r: RunSubmission) => string | null) {
  const s = { pending, posted: [] as number[], refused: [] as number[], answer };
  const send = () =>
    sendRuns({
      queue: () => s.pending,
      drop: (r) => void (s.pending = s.pending.filter((x) => x !== r)),
      ready: () => true,
      submit: async (r) => {
        const code = s.answer(r);
        if (code !== null) throw Object.assign(new Error('no'), { code });
        s.posted.push(r.floor);
      },
      today: TODAY,
      refused: (n) => void s.refused.push(n),
    });
  return { s, send };
}

describe('posting finished runs', () => {
  it("doesn't let a Daily the server refused hold up the runs behind it", async () => {
    const { s, send } = setup([run('daily', 8), run('endless', 12), run('endless', 20)], (r) => (r.mode === 'daily' ? '42501' : null));
    await send();
    expect(s.posted).toEqual([12, 20]);
    expect(s.refused).toEqual([TODAY]);
    // It waits for another try, and goes up if the server will take it after all.
    expect(s.pending.map((r) => r.floor)).toEqual([8]);
    s.answer = () => null;
    await send();
    expect(s.posted).toEqual([12, 20, 8]);
    expect(s.pending).toEqual([]);
  });
  it('keeps every run, in order, when the connection is down', async () => {
    const { s, send } = setup([run('daily', 8), run('endless', 12)], () => '');
    await send();
    expect(s.pending.map((r) => r.floor)).toEqual([8, 12]);
    expect(s.refused).toEqual([]);
  });
  it('drops an Endless run the server refuses, and a Daily too old to post', async () => {
    const { s, send } = setup([run('endless', 5), run('daily', 9, TODAY - 2), run('daily', 7, TODAY - 1)], (r) => (r.mode === 'endless' ? '42501' : null));
    await send();
    expect(s.posted).toEqual([7]);
    expect(s.pending).toEqual([]);
  });
});
