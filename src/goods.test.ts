import { describe, expect, it } from 'vitest';
import { DIGS_A_DAY, GOODS_DAILY, GOODS_SETS, SPARE_SOULS, canTrade, cleanGoods, collected, dig, digsLeft, emptyGoods, giveSpare, goodsEarned, goodsWeek, held, mergeGoods, receivePiece, settleSpares, spare, spares, trade } from './goods';
import { acceptPiece, digGoods, headUnlocked, lookUnlocked, mergeMeta, meta, settleGoods } from './meta';
import { HEAD_BY_ID, LOOK_BY_ID } from './progression';
import { ICON_INDEX } from './relic-icon-index';

const captain = GOODS_SETS[0];
/** The same piece every time: the first of whatever is dug from. */
const first = () => 0;

describe('grave goods', () => {
  it('run Saturday to Friday from Daily #74, a set a week', () => {
    expect(goodsWeek(GOODS_DAILY - 1)).toBe(null);
    expect(goodsWeek(GOODS_DAILY)).toMatchObject({ set: captain, week: 0, daysLeft: 7 });
    expect(goodsWeek(GOODS_DAILY + 6)).toMatchObject({ set: captain, daysLeft: 1 });
    expect(goodsWeek(GOODS_DAILY + 7)).toMatchObject({ set: GOODS_SETS[1], daysLeft: 7 });
    expect(goodsWeek(GOODS_DAILY + 21)!.set).toBe(captain);
  });

  it('every set has six pieces with art, a cloak and headwear', () => {
    for (const s of GOODS_SETS) {
      expect(s.pieces.length).toBe(6);
      for (const p of s.pieces) expect(Object.keys(ICON_INDEX)).toContain(`g:${p.id}`);
      expect(LOOK_BY_ID[s.look].unlock).toEqual({ gift: `goods:${s.id}:3` });
      expect(HEAD_BY_ID[s.head].unlock).toEqual({ gift: `goods:${s.id}:6` });
    }
  });

  it('one dig a day finishes a set in six days, whatever the luck', () => {
    for (const rnd of [first, () => 0.999, Math.random]) {
      const g = emptyGoods();
      for (let d = 0; d < 6; d++) expect(dig(g, GOODS_DAILY + d, 3, rnd)!.fresh).toBe(true);
      expect(collected(g, captain)).toBe(6);
      expect(goodsEarned(g)).toEqual(['goods:captain:3', 'goods:captain:6']);
    }
  });

  it('needs floor 3 and stops after three digs a day', () => {
    const g = emptyGoods();
    expect(dig(g, GOODS_DAILY - 1, 20)).toBe(null);
    expect(dig(g, GOODS_DAILY, 2)).toBe(null);
    expect(digsLeft(g, GOODS_DAILY)).toBe(DIGS_A_DAY);
    for (let i = 0; i < DIGS_A_DAY; i++) expect(dig(g, GOODS_DAILY, 9, first)).not.toBe(null);
    expect(dig(g, GOODS_DAILY, 9, first)).toBe(null);
    expect(digsLeft(g, GOODS_DAILY + 1)).toBe(DIGS_A_DAY);
  });

  it('gives and trades spares, never the last copy', () => {
    const g = emptyGoods();
    for (let i = 0; i < 3; i++) receivePiece(g, 'g:captain:pearl');
    expect(spare(g, captain, 'pearl')).toBe(2);
    expect(trade(g, captain, 'pearl')).toBe(false);
    expect(trade(g, captain, 'cutlass')).toBe(true);
    expect([held(g, captain, 'pearl'), held(g, captain, 'cutlass')]).toEqual([1, 1]);
    expect(canTrade(g, captain)).toBe(false);
    expect(giveSpare(g, captain, 'pearl')).toBe(false);
    expect(receivePiece(g, 'g:captain:nonsense')).toBe(null);
  });

  it("turns an old week's spares into Souls once, and keeps this week's", () => {
    const g = emptyGoods();
    for (let i = 0; i < 4; i++) receivePiece(g, 'g:captain:pearl');
    receivePiece(g, 'g:jester:ball');
    receivePiece(g, 'g:jester:ball');
    expect(settleSpares(g, GOODS_DAILY + 7)).toBe(3);
    expect(settleSpares(g, GOODS_DAILY + 7)).toBe(0);
    expect([held(g, captain, 'pearl'), spares(g, GOODS_SETS[1])]).toEqual([1, 1]);
  });

  it('merges two devices without doubling, and drops nonsense', () => {
    const a = emptyGoods();
    dig(a, GOODS_DAILY, 5, first);
    const b = cleanGoods(JSON.parse(JSON.stringify(a)));
    dig(b, GOODS_DAILY + 1, 5, first);
    const m = mergeGoods(a, b);
    expect(collected(m, captain)).toBe(2);
    expect([m.day, m.digs]).toEqual([GOODS_DAILY + 1, 1]);
    expect(cleanGoods({ found: { 'captain:pearl': -4, 'x:y': 3, 'captain:compass': '2' }, day: 'no' })).toEqual({ found: { 'captain:compass': 2 }, gone: {}, day: 0, digs: 0 });
  });

  it('hands over the cloak at three pieces and the headwear at six, and pays the spares', () => {
    meta.goods = emptyGoods();
    meta.gifts = [];
    expect(digGoods(GOODS_DAILY, 5)!.won).toEqual([]);
    digGoods(GOODS_DAILY + 1, 5);
    expect(lookUnlocked(LOOK_BY_ID[captain.look])).toBe(false);
    expect(digGoods(GOODS_DAILY + 2, 5)!.won).toEqual(['goods:captain:3']);
    expect(lookUnlocked(LOOK_BY_ID[captain.look])).toBe(true);
    for (const p of captain.pieces) acceptPiece(`g:captain:${p.id}`);
    expect(headUnlocked(HEAD_BY_ID[captain.head])).toBe(true);
    const souls = meta.souls;
    expect(settleGoods(GOODS_DAILY + 3)).toBe(0);
    expect(settleGoods(GOODS_DAILY + 7)).toBe(3 * SPARE_SOULS);
    expect(meta.souls).toBe(souls + 3 * SPARE_SOULS);
    mergeMeta({ goods: emptyGoods() });
    expect(collected(meta.goods, captain)).toBe(6);
  });
});
