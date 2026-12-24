// Grave Goods on screen: the dig on the results, the week's set on the title, and the whole set,
// with its spares to give or trade.
import { sfx } from './audio';
import { dailyNumber } from './daily';
import { DIG_FLOOR, DIGS_A_DAY, GOODS_SETS, HALF_SET, SPARE_SOULS, TRADE, canTrade, collected, digsLeft, giveSpare, goodsWeek, held, missing, spare, spares, trade, type GoodsPiece, type GoodsSet } from './goods';
import { GH, GW, Grave, SPOTS } from './grave-scene';
import { heroPortrait } from './hero';
import { t } from './i18n';
import { digGoods, keepGoods, meta, outfitFor } from './meta';
import { newLook } from './new-look';
import { ONLINE, sendPiece } from './online';
import { HEAD_BY_ID, LOOK_BY_ID } from './progression';
import { icon } from './relic-icons';
import { calmMotion, esc, on, overlay, screen, showOverlay, toast } from './ui';

type Dug = NonNullable<ReturnType<typeof digGoods>>;
const art = (p: GoodsPiece) => icon(`g:${p.id}`, p.name);

/** The six places of a set: pieces you have, and the shapes of those you don't. */
function slots(set: GoodsSet, now = ''): string {
  return `<span class="goods-slots">${set.pieces.map((p) => {
    const n = held(meta.goods, set, p.id);
    return `<span class="goods-slot ${n ? 'have' : 'lost'} ${p.id === now ? 'now' : ''}" title="${n ? esc(p.name) : 'Not found yet'}">${art(p)}${n > 1 ? `<em>×${n}</em>` : ''}</span>`;
  }).join('')}</span>`;
}

/** 'Yours now: The Drowned Captain's Coat', for a screen. */
const yours = (won: string[]) => `<span>Yours now:</span> ${won.map((x) => `<b>${esc(x)}</b>`).join(', ')}.`;

/** What a set has just earned, in words: 'The Drowned Captain's Coat'. */
function wonNames(won: string[]): string[] {
  return won.map((id) => {
    const [, s, n] = id.split(':');
    const set = GOODS_SETS.find((x) => x.id === s)!;
    return n === '3' ? LOOK_BY_ID[set.look].name : HEAD_BY_ID[set.head].name;
  });
}

/** Parts of a line, with a dot between (each its own piece of text, so each can be translated). */
const line = (...parts: string[]) => parts.filter(Boolean).join('<i class="dot"> · </i>');

/** What the next piece brings nearer. */
function nextLine(set: GoodsSet): string {
  const n = collected(meta.goods, set);
  const all = set.pieces.length;
  if (n >= all) return 'The set is whole. Spares can go to other players.';
  const need = n < HALF_SET ? HALF_SET - n : all - n;
  return `${need === 1 ? '1 more piece for' : `${need} more pieces for`} <b>${esc(n < HALF_SET ? LOOK_BY_ID[set.look].name : HEAD_BY_ID[set.head].name)}</b>`;
}

/** The dig, on the results screen. */
export function digHtml(d: Dug | null, floor: number): string {
  const w = goodsWeek(dailyNumber());
  if (!w) return '';
  if (!d) return floor < DIG_FLOOR && digsLeft(meta.goods, dailyNumber()) ? `<p class="fine goods-shallow">Reach floor ${DIG_FLOOR} to dig up a piece of this week's Grave Goods.</p>` : '';
  const won = wonNames(d.won);
  const more = d.left ? `${d.left} more ${d.left === 1 ? 'dig' : 'digs'} today` : '';
  return `<button class="goods-dig ${calmMotion() ? 'still' : ''}" id="goods-open" style="--tint:${d.set.tint}">
      <span class="dig-scene" aria-hidden="true"><i class="dig-rays"></i><i class="dig-piece">${art(d.piece)}</i><i class="dig-hole"></i><i class="dig-mound"></i><i class="dig-spade">${icon('m:spade')}</i>${'<b></b>'.repeat(7)}</span>
      <span class="dig-text">
        <small>You dug up</small>
        <b>${esc(d.piece.name)}${d.fresh ? '<span class="new-tag">NEW</span>' : '<span class="spare-tag">SPARE</span>'}</b>
        <span class="dig-note">${esc(d.piece.note)}</span>
      </span>
      ${slots(d.set, d.piece.id)}
      ${won.length ? `<span class="dig-won">${yours(won)} <span>Find it in the Wardrobe.</span></span>` : `<span class="dig-next">${line(`${d.have}/${d.set.pieces.length}`, nextLine(d.set), more)}</span>`}
    </button>`;
}

/** Start the dig once it's on screen, so scrolling down to it doesn't miss it. */
export function wireDig() {
  const box = overlay.querySelector<HTMLElement>('.goods-dig');
  if (!box) return;
  if (!('IntersectionObserver' in window)) return box.classList.add('go');
  const io = new IntersectionObserver((seen) => {
    if (!seen.some((e) => e.isIntersecting)) return;
    io.disconnect();
    box.classList.add('go');
  }, { threshold: 0.7 });
  io.observe(box);
}

/** This week's set on the title. */
export function goodsTitleHtml(today: number): string {
  const w = goodsWeek(today);
  if (!w) return '';
  const n = collected(meta.goods, w.set);
  const left = w.daysLeft === 1 ? 'last day' : `${w.daysLeft} days left`;
  return `<button class="t-row goods-btn" id="goods" style="--tint:${w.set.tint}">
      <span class="t-row-icon">${art(w.set.pieces[2])}</span>
      <span class="t-row-text"><b>Grave Goods</b><small>${line(esc(w.set.name), n >= w.set.pieces.length ? 'set complete' : left)}</small></span>
      <span class="goods-pips" aria-label="${n}/${w.set.pieces.length}">${w.set.pieces.map((p) => `<i class="${held(meta.goods, w.set, p.id) ? 'on' : ''}"></i>`).join('')}</span><i class="t-row-go" aria-hidden="true">›</i>
    </button>`;
}

let giveTo = '';

// ---------- the grave itself (grave-scene.ts), from December 26, 2026 ----------

let grave: Grave | null = null;

/** The open grave, a place to tap for each of the six, and the card about the one tapped. */
const graveHtml = (set: GoodsSet) => `<div class="grave" style="--tint:${set.tint}">
    <div id="grave-stage"></div>
    ${set.pieces.map((p, i) => `<button class="grave-spot" data-at="${i}" style="left:${(SPOTS[i][0] / GW) * 100}%;top:${(SPOTS[i][1] / GH) * 100}%" aria-label="${held(meta.goods, set, p.id) ? esc(p.name) : 'Still buried'}"></button>`).join('')}
  </div>
  <div id="grave-card" class="hall-card grave-card" aria-live="polite" style="--tint:${set.tint}"></div>`;

function graveCard(set: GoodsSet, i: number): string {
  const p = set.pieces[i];
  const n = collected(meta.goods, set);
  if (!p) {
    const all = set.pieces.length;
    return `<div class="hc-hint"><b>${n}/${all} pieces</b><span>${nextLine(set)}</span></div>`;
  }
  const c = held(meta.goods, set, p.id);
  return `<span class="hc-art ${c ? '' : 'lost'}">${art(p)}</span><div><b>${c ? esc(p.name) : '???'}${c > 1 ? ` <em>×${c}</em>` : ''}</b><span>${c ? esc(p.note) : 'Still buried'}</span></div>`;
}

function mountGrave(set: GoodsSet) {
  const slot = document.getElementById('grave-stage');
  const card = document.getElementById('grave-card');
  if (!slot || !card) return;
  grave ??= new Grave();
  const g = grave;
  const n = collected(meta.goods, set);
  const own = outfitFor(meta.hero);
  g.show({ set, have: set.pieces.map((p) => held(meta.goods, set, p.id) > 0), hero: { id: meta.hero, look: n >= HALF_SET ? set.look : own.look, head: n >= set.pieces.length ? set.head : own.head } });
  g.mount(slot);
  const spots = overlay.querySelectorAll<HTMLButtonElement>('.grave-spot');
  const tell = () => {
    card.innerHTML = graveCard(set, g.picked);
    spots.forEach((b, i) => b.setAttribute('aria-pressed', String(i === g.picked)));
  };
  spots.forEach((b, i) => b.addEventListener('click', () => {
    g.picked = g.picked === i ? -1 : i;
    tell();
  }));
  tell();
}

/** The whole set: whose it was, the pieces, what they earn, and the spares. */
export function showGoods(back: () => void) {
  const today = dailyNumber();
  const w = goodsWeek(today);
  if (!w) return back();
  const { set } = w;
  const g = meta.goods;
  const n = collected(g, set);
  const extra = spares(g, set);
  const lost = missing(g, set);
  const again = () => {
    const top = overlay.scrollTop;
    showGoods(back);
    overlay.scrollTop = top;
  };
  const prize = (need: number, name: string, look: string, head: string, what: string) => `
    <div class="goods-prize ${n >= need ? 'won' : ''}">
      <img src="${heroPortrait(meta.hero, {}, [], 5, look, head)}" alt="" width="60" height="60" />
      <span><b>${esc(name)}</b><small>${n >= need ? 'Yours. Wear it from the Wardrobe' : line(what, `${n}/${need} pieces`)}</small></span>
    </div>`;
  const next = GOODS_SETS[(w.week + 1) % GOODS_SETS.length];
  const others = GOODS_SETS.filter((s) => s !== set && collected(g, s) > 0);
  const spareRows = set.pieces.filter((p) => spare(g, set, p.id)).map((p) => `
    <div class="goods-spare"><span class="goods-slot have">${art(p)}</span><span><b>${esc(p.name)}</b><small>${spare(g, set, p.id)} spare</small></span>
    ${ONLINE ? `<button class="btn mini goods-give" data-piece="${p.id}">Give</button>` : ''}</div>`).join('');
  showOverlay('goods', `
    <p class="news-tag">${w.daysLeft === 1 ? 'Last day' : `${w.daysLeft} days left`}</p>
    <h2>${esc(set.name)}</h2>
    <p class="sub">${esc(set.tale)}</p>
    ${newLook() ? graveHtml(set) : `<div class="goods-grid" style="--tint:${set.tint}">${set.pieces.map((p) => {
      const c = held(g, set, p.id);
      return `<div class="goods-cell ${c ? 'have' : 'lost'}">${art(p)}${c > 1 ? `<em>×${c}</em>` : ''}<b>${c ? esc(p.name) : '???'}</b><small>${c ? esc(p.note) : 'Still buried'}</small></div>`;
    }).join('')}</div>`}
    <div class="goods-prizes">
      ${prize(HALF_SET, LOOK_BY_ID[set.look].name, set.look, '', 'Cloak')}
      ${prize(set.pieces.length, HEAD_BY_ID[set.head].name, set.look, set.head, 'Headwear')}
    </div>
    <p class="fine">Every Daily or Endless run that reaches floor ${DIG_FLOOR} digs up a piece, up to ${DIGS_A_DAY} a day. The first each day is always one you're missing.</p>
    ${extra ? `<div class="card goods-spares"><b class="goods-head">Your spares</b>${spareRows}
      ${ONLINE ? `<label class="goods-to">Give to <input id="goods-to" type="text" maxlength="16" placeholder="Player name" autocomplete="off" value="${esc(giveTo)}" /></label>` : ''}
      ${canTrade(g, set) ? `<div class="goods-trade"><small>Trade ${TRADE} spares for a piece you're missing:</small><span>${lost.map((p) => `<button class="goods-slot lost goods-want" data-piece="${p.id}" aria-label="Trade for a missing piece">${art(p)}</button>`).join('')}</span></div>` : ''}
      <p class="fine">Spares left when the week ends become ${SPARE_SOULS} Souls each.</p></div>` : ''}
    <p class="fine goods-later">Next Saturday: <b>${esc(next.name)}</b><br>Sets come round again, and you keep what you've found.${others.length ? `<br>${others.map((s) => `${esc(s.name)} ${collected(g, s)}/${s.pieces.length}`).join(' · ')}` : ''}</p>
    <button class="btn primary" id="back">Back</button>`);
  mountGrave(set);
  on('#back', back);
  overlay.querySelector<HTMLInputElement>('#goods-to')?.addEventListener('input', (e) => (giveTo = (e.currentTarget as HTMLInputElement).value));
  overlay.querySelectorAll<HTMLButtonElement>('.goods-give').forEach((b) =>
    b.addEventListener('click', async () => {
      const to = giveTo.trim();
      if (!to) {
        toast('Type the name of the player to give it to.');
        overlay.querySelector<HTMLInputElement>('#goods-to')?.focus();
        return;
      }
      if (!b.classList.contains('confirm')) {
        b.classList.add('confirm');
        b.textContent = t('To {name}?').replace('{name}', to);
        return;
      }
      b.disabled = true;
      const p = set.pieces.find((x) => x.id === b.dataset.piece)!;
      try {
        const name = await sendPiece(to, `g:${set.id}:${p.id}`);
        // (only gone from here once the server has it)
        giveSpare(g, set, p.id);
        keepGoods();
        sfx.relic();
        toast(t('{piece} is on its way to {name}.').replace('{piece}', t(p.name)).replace('{name}', name));
      } catch (e) {
        toast((e as Error).message || 'The piece could not be sent.');
      }
      if (screen === 'goods') again();
    }),
  );
  overlay.querySelectorAll<HTMLButtonElement>('.goods-want').forEach((b) =>
    b.addEventListener('click', () => {
      if (!trade(g, set, b.dataset.piece!)) return;
      const won = wonNames(keepGoods());
      const p = set.pieces.find((x) => x.id === b.dataset.piece)!;
      sfx.relic();
      toast(won.length ? `${t(p.name)}. ${t('Yours now:')} ${won.map(t).join(', ')}.` : `${t('Your two spares became:')} ${t(p.name)}.`);
      again();
    }),
  );
}

/** A piece from another player, waiting on the title. */
export function showPiece(from: string, got: { set: GoodsSet; piece: GoodsPiece; fresh: boolean; won: string[] }, back: () => void) {
  const won = wonNames(got.won);
  sfx.relic();
  showOverlay('gift', `
    <h2>${t('A parcel from {name}').replace('{name}', esc(from || t('a friend')))}</h2>
    <div class="goods-parcel" style="--tint:${got.set.tint}">${art(got.piece)}</div>
    <p class="sub"><b>${esc(got.piece.name)}</b><br>${esc(got.piece.note)}</p>
    <div style="--tint:${got.set.tint}">${slots(got.set, got.piece.id)}</div>
    <p class="fine">${got.fresh ? `${collected(meta.goods, got.set)}/${got.set.pieces.length} pieces` : 'You had one already, so this one is a spare.'}${won.length ? `<br>${yours(won)}` : ''}</p>
    <button class="btn primary" id="gift-ok">Thank you</button>
    <button class="btn" id="gift-goods">See the set</button>`);
  on('#gift-ok', back);
  on('#gift-goods', () => showGoods(back));
}
