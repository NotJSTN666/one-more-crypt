import { describe, expect, it } from 'vitest';
import { Game, fullPool } from './game';
import { finishRunMeta, mergeMeta, meta, spendSouls } from './meta';
import { HERO_CLOAKS, MASTERY_SOULS, SOUL_RANKS, soulSurge, TITLES, TITLE_BY_ID, betterRun, masteryRank, rankFor, rankProgress } from './progression';
import { HEROES } from './content';

describe('Soul Ranks', () => {
  it('climb with lifetime Souls', () => {
    expect(rankFor(0).name).toBe('Grave Digger');
    expect(rankFor(199).name).toBe('Grave Digger');
    expect(rankFor(200).name).toBe('Bone Collector');
    expect(rankFor(10_000_000).name).toBe(SOUL_RANKS[SOUL_RANKS.length - 1].name);
    expect(rankProgress(400)).toMatchObject({ needed: 200, fraction: 0.5 });
    expect(rankProgress(20_000).next?.name).toBe('Soulreaver');
    expect(rankProgress(200_000).next).toBeNull();
  });

  it('every title has a unique id and a name', () => {
    expect(new Set(TITLES.map((t) => t.id)).size).toBe(TITLES.length);
    for (const t of TITLES) expect(TITLE_BY_ID[t.id].name).toBeTruthy();
  });
});

describe('best runs', () => {
  const run = (floor: number, kills: number) => ({ floor, kills, mode: 'endless' as const, relics: {}, log: [], look: '', at: 0 });
  it('keep the deeper run, then more kills', () => {
    expect(betterRun(run(5, 10), run(6, 1))?.floor).toBe(6);
    expect(betterRun(run(6, 10), run(6, 11))?.kills).toBe(11);
    expect(betterRun(undefined, run(3, 1))?.floor).toBe(3);
  });
});

describe('the Bestiary', () => {
  it('counts kills by kind and pays out milestones once', () => {
    const g = new Game('endless', 1, 0, { hero: 'knight', pool: fullPool() });
    g.stats.kinds = { ghoul: 30, boss: 1 };
    g.floor = 6;
    const before = meta.earned;
    const reward = finishRunMeta(g, 0);
    expect(meta.bestiary.ghoul).toBe(30);
    expect(meta.bestiaryTier.ghoul).toBe(1);
    expect(meta.bestiaryTier.boss).toBe(1);
    expect(reward.unlocks.some((u) => u.title.includes('25'))).toBe(true);
    expect(meta.best.knight?.floor).toBe(6);
    // A second run below the next milestone pays nothing more.
    const g2 = new Game('endless', 2, 0, { hero: 'knight', pool: fullPool() });
    g2.stats.kinds = { ghoul: 5 };
    const again = finishRunMeta(g2, 0);
    expect(again.unlocks.filter((u) => u.title.startsWith('Bestiary'))).toHaveLength(0);
    expect(meta.bestiary.ghoul).toBe(35);
    expect(meta.earned).toBeGreaterThan(before);
  });
});

describe('per-hero records', () => {
  it('are rebuilt from past runs by replaying them', async () => {
    const { backfillHeroes } = await import('./meta');
    const g = new Game('endless', 77, 0, { hero: 'rogue', pool: fullPool() });
    for (let i = 0; i < 400 && g.phase !== 'dead'; i++) {
      if (g.phase === 'choose') g.choose(0);
      else if (g.phase === 'event') g.resolveEvent(false);
      else g.act(0, i % 2 ? -1 : 1);
    }
    meta.heroBackfill = 0;
    await backfillHeroes([{ mode: 'endless', daily_no: null, seed: 77, floor: g.floor, kills: g.kills, log: g.header() + g.log }]);
    expect(meta.heroStats.rogue?.floor).toBe(g.floor);
    expect(meta.heroStats.rogue?.runs).toBe(1);
    expect(meta.heroBackfill).toBe(2);
    expect(meta.best.rogue?.floor).toBe(g.floor);
  });
});

describe('the Wardrobe', () => {
  it('gives each hero their own costumes, earned their own way', async () => {
    const { equipOutfit, outfitFor, finishRunMeta, costumeUnlocked } = await import('./meta');
    meta.outfits = {};
    meta.heroUnlocks = {};
    meta.heroStats = { knight: { floor: 12, souls: 0, runs: 3 } };
    // Knight: the Great Helm comes from reaching floor 10 as the Knight.
    expect(costumeUnlocked('greathelm')).toBe(true);
    equipOutfit('knight', 'head', 'greathelm');
    expect(outfitFor('knight').head).toBe('greathelm');
    // Another hero's piece can't be worn, even once earned.
    equipOutfit('knight', 'head', 'horns');
    expect(outfitFor('knight').head).toBe('greathelm');
    // Barbarian: Demon Horns need 10 kills at 3 HP or less in one run.
    expect(costumeUnlocked('horns')).toBe(false);
    const g = new Game('endless', 3, 0, { hero: 'barbarian', pool: fullPool() });
    g.stats.lowHpKills = 10;
    const reward = finishRunMeta(g, 0);
    expect(costumeUnlocked('horns')).toBe(true);
    expect(reward.unlocks.some((u) => u.title.includes('Demon Horns'))).toBe(true);
    equipOutfit('barbarian', 'head', 'horns');
    expect(outfitFor('barbarian').head).toBe('horns');
    // Locked pieces stay off.
    equipOutfit('barbarian', 'look', 'bloodrage');
    expect(outfitFor('barbarian').look).toBe('');
  });
});

describe('enemy art', () => {
  it('every frame is 12x12 and uses known colours', async () => {
    const { ENEMY_ART } = await import('./enemy-art');
    const known = new Set('.kbBrRgGpPsSywcCnvVoLlDhemqxuNafjYOztiEAHIJK'.split(''));
    for (const [kind, art] of Object.entries(ENEMY_ART)) {
      for (const frame of [...art.idle, art.attack]) {
        expect(frame, kind).toHaveLength(12);
        for (const row of frame) {
          expect(row, kind).toHaveLength(12);
          for (const ch of row) expect(known.has(ch), `${kind}: ${ch}`).toBe(true);
        }
      }
    }
  });
});

describe('daily podium', () => {
  it('pays each finish once and unlocks its exclusive headwear and title', async () => {
    const { grantPodium, headUnlocked, mergeMeta, podiumCount, titleUnlocked } = await import('./meta');
    const { HEAD_BY_ID, PODIUM } = await import('./progression');
    meta.podiums = {};
    const souls = meta.souls;
    expect(headUnlocked(HEAD_BY_ID.champcrown)).toBe(false);
    expect(titleUnlocked('podium:1')).toBe(false);

    expect(grantPodium(41, 1, PODIUM[0].souls, PODIUM[0].head)).toBe(true);
    expect(grantPodium(41, 1, PODIUM[0].souls, PODIUM[0].head)).toBe(false);
    expect(meta.souls).toBe(souls + 300);
    expect(headUnlocked(HEAD_BY_ID.champcrown)).toBe(true);
    expect(headUnlocked(HEAD_BY_ID.silvercirclet)).toBe(false);
    expect(titleUnlocked('podium:1')).toBe(true);

    // Another device's finishes join in; a better place on the same day wins.
    mergeMeta({ podiums: { 42: 3, 41: 2 } });
    expect(meta.podiums).toEqual({ 41: 1, 42: 3 });
    expect([podiumCount(1), podiumCount(2), podiumCount(3)]).toEqual([1, 0, 1]);
  });
});

describe('top 10% and Heat week prizes', () => {
  it('pay each top-10% Daily once and crown the tenth with the Gilded Diadem', async () => {
    const { grantTop, headUnlocked, mergeMeta, titleUnlocked, topsCount } = await import('./meta');
    const { HEAD_BY_ID, TOP_TENTH } = await import('./progression');
    meta.tops = {};
    const souls = meta.souls;
    expect(titleUnlocked('tops:1')).toBe(false);
    expect(grantTop(100, 7, TOP_TENTH.souls)).toBe(true);
    expect(grantTop(100, 7, TOP_TENTH.souls)).toBe(false);
    expect(meta.souls).toBe(souls + TOP_TENTH.souls);
    expect(titleUnlocked('tops:1')).toBe(true);
    // A podium day counts toward the diadem but pays nothing twice.
    expect(grantTop(101, 2, 0)).toBe(true);
    expect(meta.souls).toBe(souls + TOP_TENTH.souls);
    for (let d = 102; d < 109; d++) grantTop(d, 5, TOP_TENTH.souls);
    expect(topsCount()).toBe(9);
    expect(headUnlocked(HEAD_BY_ID[TOP_TENTH.head])).toBe(false);
    mergeMeta({ tops: { 109: 4, 100: 3 } });
    expect(topsCount()).toBe(10);
    expect(meta.tops[100]).toBe(3);
    expect(headUnlocked(HEAD_BY_ID[TOP_TENTH.head])).toBe(true);
  });

  it('pay a Heat week once, with the Cinder Crown and Heatbearer for first', async () => {
    const { grantHeatWeekly, headUnlocked, mergeMeta, titleUnlocked } = await import('./meta');
    const { HEAD_BY_ID, HEAT_WEEKLY } = await import('./progression');
    meta.heatWeekly = {};
    const souls = meta.souls;
    expect(grantHeatWeekly('2026-11-23', 2, HEAT_WEEKLY[1].souls, HEAT_WEEKLY[1].head)).toBe(true);
    expect(grantHeatWeekly('2026-11-23', 2, HEAT_WEEKLY[1].souls, HEAT_WEEKLY[1].head)).toBe(false);
    expect(meta.souls).toBe(souls + 300);
    expect(headUnlocked(HEAD_BY_ID.cindercrown)).toBe(false);
    expect(titleUnlocked('heatweek:1')).toBe(false);
    mergeMeta({ heatWeekly: { '2026-11-30': 1 } });
    expect(headUnlocked(HEAD_BY_ID.cindercrown)).toBe(true);
    expect(titleUnlocked('heatweek:1')).toBe(true);
  });
});

describe('the Ossuary shop', () => {
  it('sells cosmetics and decorations once, for Souls', async () => {
    const { buyItem, headUnlocked, lookUnlocked, mergeMeta } = await import('./meta');
    const { DECOR, HEAD_BY_ID, LOOK_BY_ID, shopPrice } = await import('./progression');
    meta.bought = [];
    meta.souls = 1000;
    expect(lookUnlocked(LOOK_BY_ID.cinder)).toBe(false);
    expect(buyItem('cinder', shopPrice(LOOK_BY_ID.cinder.unlock))).toBe(true);
    expect(meta.souls).toBe(700);
    expect(lookUnlocked(LOOK_BY_ID.cinder)).toBe(true);
    expect(buyItem('cinder', 300)).toBe(false);
    expect(buyItem('pumpkin', 1500)).toBe(false); // can't afford
    expect(headUnlocked(HEAD_BY_ID.pumpkin)).toBe(false);
    mergeMeta({ bought: ['throne'] });
    expect(meta.bought).toEqual(['cinder', 'throne']);
    expect(DECOR.every((d) => d.cost > 0)).toBe(true);
  });
});

describe('hero mastery', () => {
  it('climbs five ranks with the Souls earned as a hero', () => {
    expect(masteryRank(0)).toBe(0);
    expect(masteryRank(499)).toBe(0);
    expect(masteryRank(500)).toBe(1);
    expect(masteryRank(4000)).toBe(3);
    expect(masteryRank(25000)).toBe(5);
    expect(masteryRank(999999)).toBe(5);
  });

  it('gives every hero a mastery cloak at rank 3 and a Master title', () => {
    for (const h of HEROES) {
      expect(HERO_CLOAKS.some((c) => c.hero === h.id && 'souls' in c.need && c.need.souls === MASTERY_SOULS[2])).toBe(true);
      expect(TITLE_BY_ID[`mastery:${h.id}`]).toBeTruthy();
    }
  });
});

describe('Soul Surge weekends', () => {
  it('fall on the second Saturday of the month and the Sunday after', () => {
    expect(soulSurge('2026-11-14')).toBe(true); // Saturday the 14th
    expect(soulSurge('2026-11-15')).toBe(true); // Sunday the 15th
    expect(soulSurge('2026-11-07')).toBe(false); // first Saturday
    expect(soulSurge('2026-11-13')).toBe(false); // Friday
    expect(soulSurge('2026-11-21')).toBe(false); // third Saturday
    expect(soulSurge('2026-08-08')).toBe(true); // a Saturday on the 8th
    expect(soulSurge('2026-08-09')).toBe(true);
  });
});

describe('two devices, one purse', () => {
  it('keeps what was spent on one device spent on the other', () => {
    meta.souls = 1000;
    meta.spent = 0;
    // The phone spent 700 of the same 1,000.
    mergeMeta({ souls: 300, spent: 700 });
    expect(meta.souls).toBe(300);
    // And back the other way: the phone's old copy doesn't refund it either.
    mergeMeta({ souls: 1000, spent: 0 });
    expect(meta.souls).toBe(300);
    expect(meta.spent).toBe(700);
  });
  it('still takes the Souls the other device won', () => {
    meta.souls = 300;
    meta.spent = 700;
    mergeMeta({ souls: 900, spent: 700 });
    expect(meta.souls).toBe(900);
  });
  it('takes the fuller purse from progress saved before spending was counted', () => {
    meta.souls = 400;
    meta.spent = 0;
    mergeMeta({ souls: 650 });
    expect(meta.souls).toBe(650);
  });
  it('counts every Soul spent', () => {
    meta.souls = 500;
    meta.spent = 0;
    expect(spendSouls(120)).toBe(true);
    expect([meta.souls, meta.spent]).toEqual([380, 120]);
  });
});
