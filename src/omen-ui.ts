// The omens on screen: today's on the title, the card that turns over before a Daily, the reminder
// during a run, and the vote on tomorrow's.
import { sfx } from './audio';
import { dailyNumber } from './daily';
import { OMENS_DAILY, OMEN_BY_ID, omenChoices, omenFor, omenShares, omenVerdict, type OmenId } from './omens';
import { omenCanvas, runOmenCards } from './omen-card';
import { ONLINE, omenTally, voteOmen, type OmenTally } from './online';
import { icon } from './relic-icons';
import { calmMotion, esc, on, overlay, screen, showOverlay, toast } from './ui';

/** What it gives and what it takes, on two lines. */
const effects = (id: OmenId) => `<span class="omen-boon">${esc(OMEN_BY_ID[id].boon)}</span><span class="omen-bane">${esc(OMEN_BY_ID[id].bane)}</span>`;
export const omenIcon = (id: OmenId) => icon(`o:${id}`, OMEN_BY_ID[id].name);

/** Today's omen on the title, over the Daily's button: tap to read its card. Empty until it's known. */
export function omenTitleHtml(today: number): string {
  const id = omenFor(today);
  if (!id) return '';
  return `<button class="omen-strip" id="omen-today" style="--omen:${OMEN_BY_ID[id].glow}">
      <span class="omen-strip-icon">${omenIcon(id)}</span>
      <span class="omen-strip-text"><small>Today's omen</small><b>${esc(OMEN_BY_ID[id].name)}</b>${effects(id)}</span>
    </button>`;
}

/** One line on how it was chosen. */
function chosenLine(dailyNo: number): string {
  if (!omenChoices(dailyNo)) return 'The first omen. Finish today\'s Daily and you help choose the next.';
  const v = omenVerdict(dailyNo);
  return v ? `The crypt chose it: <b>${v.share}%</b> of ${v.votes.toLocaleString()} ${v.votes === 1 ? 'vote' : 'votes'}.` : 'Nobody voted, so the crypt picked it.';
}

/** The omen's card in full. With `enter`, it turns over first and leads into the Daily. */
export function showOmen(dailyNo: number, back: () => void, enter?: () => void) {
  const id = omenFor(dailyNo);
  if (!id) return enter ? enter() : back();
  const def = OMEN_BY_ID[id];
  const turn = Boolean(enter) && !calmMotion();
  showOverlay('omen', `
    <p class="omen-day"><span>Daily #${dailyNo}</span> · <span>Today's omen</span></p>
    <div class="omen-stage" style="--omen:${def.glow}">
      <div class="omen-turn ${turn ? 'turning' : 'turned'}">
        <div class="omen-side omen-back"><canvas class="omen-card" width="48" height="70" aria-hidden="true"></canvas></div>
        <div class="omen-side omen-front">${omenCanvas(id)}</div>
      </div>
    </div>
    <div class="omen-words ${turn ? 'late' : ''}">
      <h2 class="omen-name">${esc(def.name)}</h2>
      <p class="omen-line">${esc(def.line)}</p>
      <p class="omen-effects">${effects(id)}</p>
      <p class="fine">${chosenLine(dailyNo)}</p>
    </div>
    ${enter ? '<button class="btn primary" id="omen-enter">Enter the crypt</button>' : ''}
    <button class="btn" id="back">Back</button>`);
  runOmenCards(overlay, calmMotion());
  if (turn) window.setTimeout(() => screen === 'omen' && sfx.relic(), 620);
  if (enter) on('#omen-enter', enter);
  on('#back', back);
}

/** Under the heading of a relic choice, when the omen has changed it. */
export function omenOfferLine(id: OmenId | undefined): string {
  const says: Partial<Record<OmenId, string>> = {
    crackedhalls: 'one relic fewer to choose from',
    crowdedgraves: 'one more relic to choose from',
    hotforge: 'no resting today',
    cursedbargains: 'one of these is cursed',
  };
  return id && says[id] ? `<p class="omen-offer">${omenIcon(id)} ${esc(OMEN_BY_ID[id].name)}: ${says[id]}</p>` : '';
}

// ---------- the vote ----------

/** The vote as last heard, by the Daily it's for (so coming back to a screen shows it at once). */
const heard = new Map<number, OmenTally>();

/** The vote on tomorrow's omen: two cards. Empty before omens begin, or in a build with no server. */
export function omenVoteHtml(today = dailyNumber()): string {
  const two = today >= OMENS_DAILY && ONLINE ? omenChoices(today + 1) : null;
  if (!two) return '';
  return `<div class="omen-vote" data-for="${today + 1}">
      <b class="omen-vote-head">Choose tomorrow's omen</b>
      <div class="omen-pair">${two.map((id, i) => `
        <button class="omen-pick" data-pick="${i}" aria-pressed="false" style="--omen:${OMEN_BY_ID[id].glow}">
          ${omenCanvas(id)}
          <b>${esc(OMEN_BY_ID[id].name)}</b>
          ${effects(id)}
          <span class="omen-share" hidden><i></i><em></em></span>
          <span class="omen-seal" hidden>Your vote</span>
        </button>`).join('')}
      </div>
      <p class="fine omen-note">Tap a card to vote. The crypt goes with the majority at midnight Central.</p>
    </div>`;
}

/** Whether you've voted on tomorrow's omen, as far as this visit knows. */
export const omenVoted = (today = dailyNumber()) => (heard.get(today + 1)?.mine ?? null) !== null;

/** Show a tally on the two cards: before you vote nothing, after it the shares so far. */
function paint(box: HTMLElement, t: OmenTally) {
  const voted = t.mine !== null;
  const shares = omenShares(t.a, t.b);
  box.classList.toggle('voted', voted);
  box.querySelectorAll<HTMLButtonElement>('.omen-pick').forEach((b, i) => {
    const mine = t.mine === i;
    b.classList.toggle('mine', mine);
    b.setAttribute('aria-pressed', String(mine));
    b.querySelector<HTMLElement>('.omen-seal')!.hidden = !mine;
    const share = b.querySelector<HTMLElement>('.omen-share')!;
    share.hidden = !voted;
    share.querySelector('em')!.textContent = `${shares[i]}%`;
    // (from nothing to its share, once it's on screen)
    requestAnimationFrame(() => (share.querySelector('i')!.style.width = `${voted ? shares[i] : 0}%`));
  });
  const votes = t.a + t.b;
  const note = box.querySelector<HTMLElement>('.omen-note')!;
  if (voted) note.textContent = `${votes.toLocaleString()} ${votes === 1 ? 'vote' : 'votes'} so far. You can change yours until midnight Central.`;
}

/**
 * Make the vote inside `root` work, and fetch where it stands. A vote waits for `ready` first (the
 * server takes one only from a player whose Daily it has), and `cast` hears that you've voted.
 */
export function wireOmenVote(root: ParentNode = overlay, ready?: Promise<unknown>, cast?: () => void) {
  const box = root.querySelector<HTMLElement>('.omen-vote');
  if (!box) return;
  const n = Number(box.dataset.for);
  runOmenCards(box, calmMotion());
  const known = heard.get(n);
  if (known) paint(box, known);
  if (known && known.mine !== null) cast?.();
  void omenTally(n).then((t) => {
    if (!t || !box.isConnected || box.dataset.busy) return;
    heard.set(n, t);
    paint(box, t);
    if (t.mine !== null) cast?.();
  });
  box.querySelectorAll<HTMLButtonElement>('.omen-pick').forEach((b) =>
    b.addEventListener('click', async () => {
      const pick = Number(b.dataset.pick) as 0 | 1;
      if (box.dataset.busy || heard.get(n)?.mine === pick) return;
      box.dataset.busy = '1';
      b.classList.add('sending');
      try {
        // (but not forever, on a poor connection)
        await Promise.race([ready?.catch(() => undefined), new Promise((go) => window.setTimeout(go, ready ? 6000 : 0))]);
        const t = await voteOmen(n, pick);
        heard.set(n, t);
        sfx.relic();
        if (box.isConnected) {
          paint(box, t);
          cast?.();
        }
      } catch (e) {
        toast((e as Error).message || 'Your vote could not be sent.');
      }
      b.classList.remove('sending');
      delete box.dataset.busy;
    }),
  );
}
