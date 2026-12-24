import { describe, expect, it } from 'vitest';
import { Game, fullPool } from './game';
import { HordeHall, type HallFx } from './horde-hall';

const fx: HallFx = { puff: () => undefined, shake: () => undefined, flare: () => undefined };
const start = (seed = 77) => new Game('horde', seed, 74, { hero: 'knight', pool: fullPool(), mercy: true, boons: true, surge: true, waves: true, magnet: true, armory: true, arsenal: true, volley: true });

/** Wait until the first wave has come in. */
function firstWave(g: Game) {
  for (let i = 0; i < 6 && !g.events.some((e) => e.t === 'wave'); i++) g.act(0, 0);
  expect(g.horde.wave).toBe(1);
}

describe("the Horde's hall", () => {
  it('brings each foe of a wave in from the edge, and the next move hurries them', () => {
    const g = start();
    const hall = new HordeHall(g);
    firstWave(g);
    hall.wave(g, 0.1, true);
    for (const e of g.alive) expect(hall.coming(e.id)?.hidden).toBe(true);
    // halfway in, they're on the way: off their own tile, and never inside the room
    hall.tick(g, 0.15, fx);
    const first = g.alive.map((e) => ({ e, c: hall.coming(e.id) })).find(({ c }) => c && !c.hidden)!;
    expect(Math.abs(first.c!.dx) + Math.abs(first.c!.dy)).toBeGreaterThan(0.1);
    if (first.c!.dx) expect(Math.sign(first.c!.dx)).toBe(first.e.x === 0 ? -1 : 1);
    hall.hurry();
    for (const e of g.alive) expect(hall.coming(e.id)).toBeNull();
  });

  it('holds nobody up with Calm motion on', () => {
    const g = start();
    const hall = new HordeHall(g);
    firstWave(g);
    hall.wave(g, 0.1, false);
    for (const e of g.alive) expect(hall.coming(e.id)).toBeNull();
  });

  it('changes nothing in the run', () => {
    const g = start();
    const twin = start();
    const hall = new HordeHall(g);
    for (let i = 0; i < 30 && g.phase === 'play'; i++) {
      g.act(0, 0);
      twin.act(0, 0);
      if (g.events.some((e) => e.t === 'wave')) hall.wave(g, 0, true);
      if (g.events.some((e) => e.t === 'wavecleared')) hall.held(true);
      hall.tick(g, 0.2, fx);
      g.events.splice(0);
      twin.events.splice(0);
    }
    expect(JSON.stringify(g)).toBe(JSON.stringify(twin));
  });
});
