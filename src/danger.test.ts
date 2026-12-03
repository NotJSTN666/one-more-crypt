import { describe, expect, it } from 'vitest';
import { HEROES, type HeroId } from './content';
import { Game, W, fullPool, type Pos } from './game';

const DIRS: Pos[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

/** Attack if a foe is beside you, else walk toward the nearest foe or the open stairs. */
function botStep(g: Game) {
  const p = g.player;
  for (const d of DIRS) if (g.enemyAt(p.x + d.x, p.y + d.y)) return g.act(d.x, d.y);
  const goals = g.stairsOpen ? [g.stairs] : g.alive.map((e) => ({ x: e.x, y: e.y }));
  let best: Pos | null = null;
  let bestD = Infinity;
  for (const goal of goals) {
    const dist = g.distanceMap(goal, false);
    for (const d of DIRS) {
      const nx = p.x + d.x;
      const ny = p.y + d.y;
      if (!g.inBounds(nx, ny) || g.isWall(nx, ny)) continue;
      const v = dist[ny * W + nx];
      if (v >= 0 && v < bestD) {
        bestD = v;
        best = d;
      }
    }
  }
  if (best && g.act(best.x, best.y)) return true;
  return g.act(0, 0);
}

// Damage that comes from something other than the foes and tiles the warning looks at.
const OUTSIDE = new Set(['an exploding foe', 'your Hellfire Pact', 'the spikes', 'the lava']);

describe('dangerNext', () => {
  it('never promises less than standing still actually costs', () => {
    let checked = 0;
    let hurtTurns = 0;
    const heroes = HEROES.map((h) => h.id as HeroId);
    for (let seed = 1; seed <= 1500; seed++) {
      const g = new Game('endless', seed * 7919, 0, { hero: heroes[seed % heroes.length], pool: fullPool() });
      for (let i = 0; i < 2500 && g.phase !== 'dead'; i++) {
        if (g.phase === 'choose') g.choose(g.offer?.relics.length ? 0 : -1);
        else if (g.phase === 'event') g.resolveEvent(i % 2 === 0);
        else if (i % 3 === 0 && g.alive.length) {
          // Stand still and compare what the warning said with what landed.
          const report = g.dangerNext();
          g.events.length = 0;
          g.act(0, 0);
          let took = 0;
          for (const ev of g.events) if (ev.t === 'hurt' && !OUTSIDE.has(ev.src ?? '')) took += ev.amount;
          if (took > report.total) {
            throw new Error(`seed ${seed} turn ${g.turns}: took ${took}, warned ${report.total} (${JSON.stringify(report.dangers)}) ${JSON.stringify(g.events.filter((e) => e.t === 'hurt'))}`);
          }
          checked++;
          if (took) hurtTurns++;
        } else botStep(g);
        g.events.length = 0;
      }
    }
    expect(checked).toBeGreaterThan(2000);
    expect(hurtTurns).toBeGreaterThan(100);
  });

  it('is quiet when nothing is near', () => {
    const g = new Game('endless', 42, 0, { hero: 'knight', pool: fullPool() });
    for (const e of g.alive) e.frozen = 5;
    expect(g.dangerNext()).toMatchObject({ total: 0, lethal: false });
  });
});
