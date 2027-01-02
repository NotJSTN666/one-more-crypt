// Canvas renderer. Reads game state every frame and turns game events into
// short-lived effects (damage numbers, particles, screen shake).

import { t as tr } from './i18n';
import { HordeHall, hallLook, type HallFx } from './horde-hall';
import { Belfry, belfryLook } from './belfry';
import { RAID_TURNS } from './raid';
import { newLook } from './new-look';
import { drawAura as drawAuraFx } from './aura';
import { companionFrames } from './companion-art';
import { ELITES, type HeroId } from './content';
import { ENEMY_INFO, Game, H, HORDE_SPARK, ORBIT_RING, W, isBoss, type EnemyKind, type GameEvent, type MagnetPull, type Pos } from './game';
import { hashSeed, mulberry32 } from './rng';
import { heroSprite, relicColor, type HeroSprite } from './hero';
import { LOOK_BY_ID, liveHead, seasonDress, type Outfit } from './progression';
import { centralDate } from './daily';
import { RELIC_BY_ID, MAUL_EVERY, jarCap, type RelicId } from './relics';
import { SPRITE_SIZE, enemyFrames, sprites } from './sprites';
import { deepLook, zoneAt, zoneLook, zoneTitle, type Weather } from './zones';
import { boardBack, gradeGround, theme, themedDark, themedLight, type ThemeWeather } from './themes';
import { hasBoardArt, paintBoard } from './theme-art';
import { COL_H, COL_W, SHAFT, depthAt, depthY, paintColumn } from './depth';
import { calmMotion } from './ui';
import { BUSY, busyScore } from './turn-note';

export const TILE = 16;
/** Blend two #rrggbb colours: 0 gives a, 1 gives b. */
function mixColor(a: string, b: string, t: number): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** The strongest screen shake anything can cause (in board pixels); it fades in about a quarter second. */
const SHAKE_MAX = 7;
/** The most floating words and numbers, and sparks, on the board at once. */
const MAX_FLOATERS = 14;
const MAX_PARTICLES = 450;
/** How long the Thunder Maul's hammer takes to fall before the bolts strike (seconds). */
const MAUL_HIT = 0.16;
/** The Phoenix Feather's firebird, wings up and wings down ('#' body, 'X' wing). */
const PHOENIX_UP = ['X...........X', 'XX.........XX', '.XX...#...XX.', '..XXX###XXX..', '....X###X....', '.....###.....', '....#.#.#....'];
const PHOENIX_DOWN = ['......#......', '.....###.....', '....X###X....', '..XXX###XXX..', '.XX..###..XX.', 'XX...#.#...XX', 'X...........X'];
const MAX_FLARES = 14;
const MAX_BOLTS = 16;
/** Each kind of blow lights the dark in its own colour (r,g,b). */
const HIT_LIGHT: Record<string, string> = {
  melee: '255,235,200', burn: '255,140,50', bolt: '160,225,255', burst: '255,90,70', hellfire: '255,100,40',
  claw: '255,80,90', orbit: '210,170,255', miasma: '160,220,110', mask: '150,200,100', ally: '130,230,140',
};
const BOARD_W = W * TILE;
const BOARD_H = H * TILE;
const PAD = (TILE - SPRITE_SIZE) / 2;

/** `drop`: a small number behind a drop of blood, for HP the hero spends rather than loses to a blow. */
interface Floater { x: number; y: number; text: string; color: string; t: number; life: number; drop?: boolean }
interface Particle { x: number; y: number; vx: number; vy: number; color: string; t: number; life: number; size: number; grav?: number; floor?: number; wait?: number }
/** A flash of light: a blow, a kill or a spell lights up the dark round it for a moment. */
type MarkKind = 'ember' | 'rune' | 'frost' | 'snowrune' | 'grave' | 'diamond' | 'hammer' | 'phoenix' | 'bat' | 'rod';
interface Flare { x: number; y: number; r: number; rgb: string; t: number; life: number }
/** Forked lightning, in board pixels. It re-forks every few frames, so it crackles. */
interface Bolt { x1: number; y1: number; x2: number; y2: number; t: number; life: number; pts: number[]; fork: number[]; next: number; k: number; strands: number; extra: number[][] }
interface Candle { x: number; y: number; phase: number }
interface Mote { x: number; y: number; vx: number; vy: number; t: number; life: number }
interface Line { from: Pos; to: Pos; t: number; life: number; color: string }
interface Corpse { kind: EnemyKind; x: number; y: number; t: number }
/** How each kind of foe dies (bosses, and any kind not listed, shatter into pixels). */
type DeathStyle = 'collapse' | 'dissolve' | 'spiral' | 'melt' | 'burst' | 'topple';
const DEATH_STYLE: Partial<Record<EnemyKind, DeathStyle>> = {
  archer: 'collapse', boneknight: 'collapse', thrall: 'collapse',
  wraith: 'dissolve', voideye: 'dissolve', lich: 'dissolve',
  bat: 'spiral',
  ghoul: 'melt', drowned: 'melt',
  imp: 'burst',
  brute: 'topple', hound: 'topple', monk: 'topple', abbot: 'topple',
};
/** A death playing out on the board: (x, y) is the sprite's top-left, in board pixels. */
interface Death { kind: EnemyKind; style: DeathStyle; x: number; y: number; face: number; t: number; puffed?: boolean }
interface Lunge { dx: number; dy: number; t: number }
/** A blade's arc across a struck foe, and the ring of a blow landing. */
interface Slash { x: number; y: number; ang: number; t: number; crit: boolean; color?: string }
interface Impact { x: number; y: number; t: number; life: number; color: string; r: number }

const PLAYER_ID = 0;
/** The cosmetic companion that trails the hero outside the story. */
const PET_ID = -1;
const REAPER_ID = -2;

const pixelCache = new Map<string, { x: number; y: number; c: string }[]>();

/** The coloured pixels of a foe's sprite, for shattering it on death. */
function spritePixels(kind: EnemyKind | HTMLCanvasElement): { x: number; y: number; c: string }[] {
  const key = typeof kind === 'string' ? kind : '';
  let px = key ? pixelCache.get(key) : undefined;
  if (px) return px;
  px = [];
  const img = typeof kind === 'string' ? sprites()[kind].normal : kind;
  const data = img.getContext('2d')!.getImageData(0, 0, img.width, img.height).data;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * 4;
      if (data[i + 3] < 128) continue;
      px.push({ x, y, c: `rgb(${data[i]},${data[i + 1]},${data[i + 2]})` });
    }
  }
  if (key) pixelCache.set(key, px);
  return px;
}

/** How long a Grave Magnet pull takes to fly in (seconds). */
const FLIGHT_S = 0.5;

/**
 * The Brightness setting, for screens where the crypt reads too dark: each level thins the dark
 * laid over the board (`dark`, a share of its usual strength) and brightens the board as a whole
 * (`lift`, a CSS brightness on the canvas). Level 0 is the crypt as made.
 */
export const BRIGHTNESS = [
  { name: 'Normal', dark: 1, lift: 1 },
  { name: 'Bright', dark: 0.72, lift: 1.1 },
  { name: 'Brighter', dark: 0.5, lift: 1.2 },
  { name: 'Brightest', dark: 0.3, lift: 1.32 },
] as const;
export function brightLevel(n: number) {
  return BRIGHTNESS[Math.max(0, Math.min(BRIGHTNESS.length - 1, Math.floor(n) || 0))];
}

/**
 * A tile's own random numbers for the board's decoration. Every tile draws from its own stream,
 * so when the board changes mid-floor (a bone pile breaks, a secret wall opens) and the
 * background is redrawn, the tiles after it keep their look and their candles stay put.
 */
function tileRng(g: Game, pass: string, x: number, y: number) {
  return mulberry32(hashSeed(g.seed, pass, g.lookFloor, x, y));
}

/** Each boss's colour: its light as it rises, its name across the board, and the light that breaks out of it. */
const BOSS_LIGHT: Partial<Record<EnemyKind, string>> = { boss: '#f2e6c4', abbot: '#9be36a', lich: '#b98cff', guest: '#9fe8ff' };
const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',');
/** How long the hero's weapon takes to come round. */
const SWING = 0.24;
/** A boss's entrance, in seconds: it has risen by `up`, the lights come back from `out`, and it's over at `end`. */
const RISE = { from: 0.3, up: 0.95, out: 1.5, end: 2.1 };
/** How long a slain boss cracks apart before it bursts. */
export const BOSS_FALL = 0.8;

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private scale = 1;
  private game: Game | null = null;
  private bg: HTMLCanvasElement | null = null;
  /** Bumped when the phone may have wiped the cached floor, so it's drawn again. */
  private bgEpoch = 0;

  /** Redraw everything cached: the app was in the background. */
  invalidate() {
    this.bgEpoch++;
  }
  private bgKey = '';
  private disp = new Map<number, Pos>();
  /** Foes that could finish the hero next turn, marked on the board (see Game.dangerNext). */
  private danger = new Set<number>();
  /** After a death: the foe that struck the last blow, picked out in the light for a moment. */
  private spot: { id?: number; x: number; y: number; name: string; t: number } | null = null;
  private flashes = new Map<number, number>();
  private lunges = new Map<number, Lunge>();
  /** Seconds into the hero's weapon swing (past SWING: at rest), and left of the pose they take when hit. */
  private swing = 9;
  private ouch = 0;
  /** Which foot the hero leads with, tile by tile. */
  private step = 0;
  private stepWas = 0;
  /** Knock-back: a struck body is shoved away from the blow and springs back. */
  private recoils = new Map<number, Lunge>();
  /** Seconds since Death's touch ended the run (-1 when it hasn't): his scythe sweeps and the colour drains away. */
  private reaped = -1;
  /**
   * How the hero is dying, when it isn't Death's doing: each cause has its own second on the board
   * (run through, shot, burned, impaled, blown apart, taken by the plague, broken by a boss).
   */
  private dying: { kind: 'slain' | 'arrow' | 'lava' | 'spikes' | 'blast' | 'plague' | 'boss'; t: number; x: number; y: number; face: number; dir: Pos; img: HTMLCanvasElement; tint: HTMLCanvasElement | null; cracks: number[][]; broke: boolean } | null = null;
  /** 0..1 as the hero goes down the stairs. */
  private sink = 0;
  /** How long each foe holds its attack pose. */
  private strikes = new Map<number, number>();
  private floaters: Floater[] = [];
  /** Kills in a row: each within two turns of the one before. Read by the kill sound. */
  chain = 0;
  private chainTurn = -99;
  private particles: Particle[] = [];
  private slashes: Slash[] = [];
  private impacts: Impact[] = [];
  /** A white flash over the board for crits and big kills. */
  private critFlash = 0;
  /** Bone Dice rolling up off a foe after a lucky hit. */
  private dice: { x: number; y: number; t: number }[] = [];
  /** Pickups the Grave Magnet is pulling in, flying from where they lay to the hero. */
  private flying: { kind: MagnetPull['kind']; x0: number; y0: number; x1: number; y1: number; t: number }[] = [];

  /** Bone Quiver darts in flight. */
  private darts: { x0: number; y0: number; x1: number; y1: number; t: number; hit: boolean }[] = [];
  /** Where the Whirling Skulls are drawn on their ring, catching up with the game's step. */
  private orbitShown = 0;

  /** Milliseconds until every pickup the magnet is pulling has landed. */
  pullingMs(): number {
    return Math.max(0, ...this.flying.map((f) => (1 - f.t) * FLIGHT_S * 1000));
  }
  private lines: Line[] = [];
  private flares: Flare[] = [];
  private bolts: Bolt[] = [];
  /** A quick zoom toward a big moment (a crit, a boss falling), and where it centres. Off with Calm motion or shake off. */
  private punch = { k: 0, x: 0, y: 0 };
  /** Seconds of slow motion left after a boss falls. */
  private slowmo = 0;
  /** Glowing marks left on the floor: Ember Trail's burning footprints, the Barrow Sigil's rune. */
  private marks: { kind: MarkKind; x: number; y: number; t: number; life: number; n?: number; burst?: boolean }[] = [];
  /** Kindling: how long each burning foe's fire stays stoked up after a hit. */
  private stoke = new Map<number, number>();
  /** Hex Doll: how long each cursed foe's pins stay driven in after the curse bites. */
  private jabs = new Map<number, number>();
  /** Bolts that wait for the Thunder Maul to land before they strike (seconds). */
  private boltDelay = 0;
  /** Where the hero stood last frame (Ember Trail leaves prints as they walk). */
  private heroTile: Pos | null = null;
  /** Legion Banner: the hero's standard brightens when a thrall rises. */
  private bannerPulse = 0;
  /** Display-only things waiting to happen a moment from now. */
  /** A boss making its entrance: the lights go out and it rises. Anything the player does cuts it short. */
  private bossIntro: { id: number; kind: EnemyKind; t: number; landed?: boolean; wave?: number; world?: boolean } | null = null;
  /** Slain bosses coming apart: light breaks through the cracks, then `burst`. */
  private bossFalls: { kind: EnemyKind; x: number; y: number; face: number; t: number; burst: () => void }[] = [];
  private pending: { t: number; fn: () => void }[] = [];
  /** Columns of gold light rising from the stairs as they open. */
  private beams: { x: number; y: number; t: number }[] = [];
  /** The edges of the board glow in the combo's colour as a chain climbs. */
  private comboGlow = { t: 1, color: '#f2c14e' };
  /** The Bell-Ringer's tolls: rings spreading out from the hero. */
  private rings: { x: number; y: number; t: number }[] = [];
  private corpses: Corpse[] = [];
  private deaths: Death[] = [];
  /** The Horde's own hall, once the new look is on. */
  private hall: HordeHall | null = null;
  private hallFx: HallFx = {
    puff: (x, y, vx, vy, color, life, size = 1, grav = 0, floor) => this.particles.push({ x, y, vx, vy, color, t: 0, life, size, grav, floor }),
    shake: (n) => (this.shake = Math.max(this.shake, n)),
    flare: (tx, ty, r, rgb, life) => this.flare(tx, ty, r, rgb, life),
  };
  /** The world boss's bell tower (belfry.ts). `tower` says who's in it, and is set before the fight is. */
  private belfry: Belfry | null = null;
  tower: EnemyKind | null = null;
  /** The multiplier last shown, so it's called out as it climbs. */
  private multWas = 1;
  private bannerText: { text: string; color: string; t: number; row?: number } | null = null;
  /** Crossing into a new zone: a cut down the depth column, from where the last zone began to here (then the zone's banner). */
  private zoneTrans: { from: number; to: number; t: number; title: string; color: string; banner: { text: string; color: string; t: number } } | null = null;
  /** The depth-map cut into a new zone is playing: the board is hidden, so input waits. */
  get cutting(): boolean {
    return this.zoneTrans !== null;
  }
  /** Banners waiting their turn, so two at once (a key's two boons) are both read. */
  private bannerQueue: { text: string; color: string; t: number }[] = [];
  private shake = 0;
  /**
   * How much of each effect this turn gets: 1 normally, less on a busy turn (a chain reaction of fire,
   * spikes and bursting corpses), so the board stays readable. See turn-note.ts.
   */
  private fx = 1;
  /** Player settings: screen shake on or off, the high-contrast board, and how far the dark is lifted (a BRIGHTNESS level). */
  shakeOn = true;
  contrast = false;
  brightness = 0;
  private hurtFlash = 0;
  private healFlash = 0;
  private time = 0;
  /** Which way each unit faces (-1 left, 1 right), how far it still has to travel, and landing squash. */
  private facing = new Map<number, number>();
  private remain = new Map<number, number>();
  private landing = new Map<number, number>();
  /** Brief freeze on big hits, so they land with weight. */
  private hitStop = 0;
  /** 0..1 while the darkness opens onto a new floor. */
  private enter = 1;
  private candles: Candle[] = [];
  private motes: Mote[] = [];
  /** The player's costume for this run: cloak look and headwear ('' for none). */
  outfit: Outfit = { look: '', head: '', aura: '' };
  /** A companion that follows the hero in the daily and Endless: looks only, it never fights. */
  pet = '';
  /** Quicksilver's afterimages: the hero's sprite where they just stood, fading. */
  private afterimages: { x: number; y: number; t: number; img: HTMLCanvasElement; face: number }[] = [];
  private lastHeroImg: HTMLCanvasElement | null = null;
  private rangThisStep = false;
  /** Crypt Race prizes being worn: what the hero leaves behind as they walk, and how a slain foe bursts ('' for none). */
  trail = '';
  finisher = '';
  private petAt: Pos | null = null;
  private heroAt: Pos | null = null;

  /** Quiet renderers (background ghosts) skip text and screen shake. */
  constructor(private canvas: HTMLCanvasElement, private quiet = false) {
    this.ctx = canvas.getContext('2d')!;
  }

  /** Fit the board into a CSS box, keeping pixels crisp with an integer scale. */
  resize(cssSize: number) {
    const dpr = window.devicePixelRatio || 1;
    this.scale = Math.max(1, Math.floor((cssSize * dpr) / BOARD_W));
    this.canvas.width = BOARD_W * this.scale;
    this.canvas.height = BOARD_H * this.scale;
    this.canvas.style.width = `${(BOARD_W * this.scale) / dpr}px`;
    this.canvas.style.height = `${(BOARD_H * this.scale) / dpr}px`;
  }

  setGame(game: Game) {
    this.game = game;
    // Every crypt takes the season, like the Hollow above: leaves for the Harvest Feast, snow for Midwinter.
    const dress = seasonDress(centralDate());
    this.seasonWeather = dress === 'midwinter' ? 'snow' : dress === 'harvest' ? 'leaves' : null;
    this.harvest = dress === 'harvest';
    this.midwinter = dress === 'midwinter';
    this.petAt = null;
    this.heroAt = null;
    this.disp.clear();
    this.facing.clear();
    this.remain.clear();
    this.landing.clear();
    this.recoils.clear();
    this.sink = 0;
    this.reaped = -1;
    this.bossIntro = null;
    this.bossFalls = [];
    this.dying = null;
    this.enter = 0;
    this.floaters = [];
    this.chain = 0;
    this.chainTurn = -99;
    this.bannerQueue = [];
    this.particles = [];
    this.lines = [];
    this.corpses = [];
    this.deaths = [];
    this.bgKey = '';
    this.hall = game.mode === 'horde' && newLook() ? new HordeHall(game) : null;
    this.belfry = this.tower ? new Belfry(this.tower) : null;
    this.multWas = game.mode === 'horde' ? game.hordeMult() : 1;
  }

  /** The Horde begins: the hall is barred before the first wave, with nothing else on the board to read. */
  barHall() {
    this.hall?.bar(!this.quiet && !calmMotion());
    this.floaters = [];
    this.bannerText = null;
    this.bannerQueue = [];
  }

  /** The world boss rises: those who fought it before you stand with you, and nothing else is written on the board. */
  raiseBoss(crowd: HeroId[]) {
    if (!this.belfry) return;
    this.belfry.crowd = crowd.map((h) => heroSprite(h, {}, []).normal);
    this.belfry.strike(1.4);
    this.floaters = [];
    this.bannerText = null;
    this.bannerQueue = [];
    if (this.bossIntro) this.bossIntro.world = true;
  }

  /** Another player's blow lands on the world boss while you fight it. */
  allyBlow(hero: HeroId, name: string, dmg: number) {
    this.belfry?.ally(heroSprite(hero, {}, []).normal, name, dmg);
  }

  /** The world boss's shared bar has run out. */
  bossBroken() {
    this.belfry?.crack();
  }

  /** Map a client point to a board tile. */
  tileAt(clientX: number, clientY: number): Pos | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = Math.floor(((clientX - rect.left) / rect.width) * W);
    const y = Math.floor(((clientY - rect.top) / rect.height) * H);
    if (x < 0 || y < 0 || x >= W || y >= H) return null;
    return { x, y };
  }

  consume(events: GameEvent[]) {
    const g = this.game;
    if (!g) return;
    // Which way the last foe to strike was swinging, so the hero is knocked that way.
    let struck: Pos | null = null;
    // Where the last shot to land came from, for a hero felled by an arrow.
    let shotFrom: Pos | null = null;
    const claimed: RelicId[] = [];
    // Pickups the Grave Magnet pulled this turn pop when they land, not where they lay.
    let pulled = false;
    // A busy turn: fewer sparks, one damage number per foe (the hits summed), no repeat flashes.
    // A new turn clears the last one's leftovers: its numbers and words fade within a quarter
    // second, so a chain reaction never leaves the board buried in text after the player moves on.
    if (events.length) for (const f of this.floaters) if (f.t > 0.2) f.life = Math.min(f.life, f.t + 0.25);
    const score = this.quiet ? 0 : busyScore(events);
    const busy = score >= BUSY;
    this.fx = busy ? Math.max(0.3, BUSY / score) : 1;
    const sums = new Map<number, { amount: number; crit: boolean }>();
    if (busy) for (const ev of events) if (ev.t === 'hit') {
      const s = sums.get(ev.id) ?? { amount: 0, crit: false };
      s.amount += ev.amount;
      s.crit ||= Boolean(ev.crit);
      sums.set(ev.id, s);
    }
    let kills = 0;
    let chainNote: Floater | null = null;
    this.boltDelay = 0;
    // The fight has begun: a boss still making its entrance is there already.
    if (this.bossIntro && events.length && !events.some((e) => e.t === 'floor')) this.bossIntro.t = Math.max(this.bossIntro.t, RISE.out);
    if (events.length) this.hall?.hurry();
    for (const ev of events) {
      switch (ev.t) {
        case 'floor':
          this.enter = 0;
          this.disp.clear();
          this.remain.clear();
          this.corpses = [];
          this.flying = [];
          this.darts = [];
          this.slashes = [];
          this.impacts = [];
          this.lines = [];
          this.floaters = [];
          this.flares = [];
          this.bolts = [];
          this.beams = [];
          this.marks = [];
          this.heroTile = null;
          this.pending = [];
          this.stoke.clear();
          this.jabs.clear();
          {
            const boss = g.enemies.find((e) => isBoss(e));
            const title = boss ? ENEMY_INFO[boss.kind].name.replace(/^The /, '').toUpperCase() : `FLOOR ${ev.floor}`;
            this.bossFalls = [];
            this.bossIntro = newLook() && boss && !this.quiet && g.mode !== 'horde' ? { id: boss.id, kind: boss.kind, t: -0.3 } : null;
            // The Horde has its own title card and wave banners, and a boss its own entrance.
            if (g.mode !== 'horde' && !this.bossIntro) this.say(this.floater(3, 3, title, '#f2c14e', 1.6));
            // Crossing into a new depth zone gets its name across the board.
            const zone = zoneAt(ev.floor);
            if (zone.start === ev.floor && ev.floor > 1) {
              const banner = { text: zoneTitle(zone).toUpperCase(), color: zoneLook(zone).color, t: -0.35 };
              if (!this.quiet && !calmMotion() && g.mode !== 'story' && g.mode !== 'horde') {
                this.zoneTrans = { from: Math.max(1, ev.floor - 20), to: ev.floor, t: 0, title: zoneTitle(zone).toUpperCase(), color: zoneLook(zone).color, banner };
              } else this.bannerText = banner;
            }
          }
          break;
        case 'pattack':
          this.lunges.set(PLAYER_ID, { dx: ev.dir.x, dy: ev.dir.y, t: 0 });
          this.swing = 0;
          break;
        case 'crumble':
          this.shake = Math.max(this.shake, ev.open ? 6 : 3);
          this.burstParticles(ev.x, ev.y, ev.what === 'bones' ? '#e8dcc4' : '#8a7f9a', ev.open ? 22 : 10, 1.2);
          if (ev.what === 'crack' && !ev.open) this.say(this.floater(ev.x, ev.y, 'CRACK', '#c9b99a', 0.8));
          if (ev.open) {
            this.banner('SECRET VAULT!', '#f2c14e');
            this.burstParticles(ev.x, ev.y, '#f2c14e', 16, 1.4);
          }
          break;
        case 'vault':
          this.burstParticles(ev.x, ev.y, '#f2c14e', 24, 1.6);
          this.burstParticles(ev.x, ev.y, '#fff2c0', 10, 1);
          break;
        case 'lava':
          this.burstParticles(ev.x, ev.y, '#ff8a2a', 10, 1);
          this.burstParticles(ev.x, ev.y, '#ffd27a', 4, 0.6);
          break;
        case 'eattack':
          this.lunges.set(ev.id, { dx: ev.dir.x, dy: ev.dir.y, t: 0 });
          this.strikes.set(ev.id, 0.3);
          struck = ev.dir;
          break;
        case 'hit': {
          this.flashes.set(ev.id, 0.12);
          {
            const kx = Math.sign(ev.x - g.player.x);
            const ky = Math.sign(ev.y - g.player.y);
            if (kx || ky) this.recoils.set(ev.id, { dx: kx, dy: ky, t: 0 });
          }
          const colors: Record<string, string> = {
            melee: '#ffffff', burn: '#ff8a2a', thorns: '#7f9a52', bolt: '#9fe8ff',
            burst: '#d23a46', pierce: '#ffffff', whirl: '#c9d1e0', hellfire: '#ff5a2a',
            spike: '#c9d1e0', mask: '#7f9a52', ally: '#7ee081', claw: '#ff4d5a',
            orbit: '#d3b0ff', dart: '#e8dcc4', miasma: '#9fd36a',
          };
          // Your own blows cut a visible arc across the foe, angled from where you stand.
          if (ev.kind === 'melee' || ev.kind === 'pierce' || ev.kind === 'whirl') {
            const ang = Math.atan2(ev.y - g.player.y, ev.x - g.player.x);
            this.slashes.push({ x: ev.x, y: ev.y, ang, t: 0, crit: Boolean(ev.crit) });
          }
          // (on a busy turn, only your own blows and crits get a ring)
          if (!busy || ev.crit || ev.kind === 'melee' || ev.kind === 'pierce')
            this.impacts.push({ x: ev.x, y: ev.y, t: 0, life: ev.crit ? 0.32 : 0.2, color: ev.crit ? '#f2c14e' : colors[ev.kind] ?? '#ffffff', r: ev.crit ? 13 : 8 });
          if (ev.kind === 'thorns') this.thornsAt(g.player, ev);
          // Miasma: a wisp of green rises off every foe it reaches
          if (ev.kind === 'miasma') this.burstParticles(ev.x, ev.y, Math.random() < 0.5 ? '#9fd36a' : '#b48aff', 3, 0.6);
          const hexTick = ev.kind === 'mask' && (g.enemies.find((e) => e.id === ev.id)?.hex ?? 0) > 0 && (!g.r('mask') || Math.max(Math.abs(ev.x - g.player.x), Math.abs(ev.y - g.player.y)) > 1);
          if (hexTick) {
            // Hex Doll: the curse bites: the pins in the foe are driven deeper and it flinches
            if (ev.id !== undefined) this.jabs.set(ev.id, 0.15);
            const hx = ev.x * TILE + TILE / 2, hy = ev.y * TILE + TILE / 2;
            for (let i = 0; i < 4; i++) {
              const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
              this.particles.push({ x: hx + Math.cos(a) * 9, y: hy + Math.sin(a) * 9, vx: -Math.cos(a) * 45, vy: -Math.sin(a) * 45, color: i % 2 ? '#c38cff' : '#f0dcff', t: 0, life: 0.2, size: 1, grav: 0 });
            }
            if (!busy) this.flare(ev.x, ev.y, 16, '190,120,255', 0.25);
          } else if (ev.kind === 'mask') {
            // a puff of plague rolls off the hero onto the foe
            const dx = ev.x - g.player.x;
            const dy = ev.y - g.player.y;
            for (let i = 0; i < Math.ceil(7 * this.fx); i++) {
              this.particles.push({
                x: g.player.x * TILE + TILE / 2 + dx * 4, y: g.player.y * TILE + TILE / 2 + dy * 4,
                vx: dx * (40 + Math.random() * 25) + (Math.random() - 0.5) * 14, vy: dy * (40 + Math.random() * 25) + (Math.random() - 0.5) * 14 - 4,
                color: Math.random() < 0.5 ? '#7f9a52' : '#b5e07a', t: 0, life: 0.4, size: Math.random() < 0.4 ? 2 : 1,
              });
            }
          }
          // A busy turn shows each foe's hits as one number, at the first of them.
          const sum = sums.get(ev.id);
          if (sum) sums.delete(ev.id);
          if (!busy || sum) {
            const n = sum ?? { amount: ev.amount, crit: Boolean(ev.crit) };
            this.say(this.floater(ev.x, ev.y, `${n.amount}${n.crit ? '!' : ''}`, n.crit ? '#f2c14e' : hexTick ? '#c38cff' : colors[ev.kind], 0.8));
          }
          if (ev.crit) {
            this.shake = Math.max(this.shake, busy ? 3 : 4);
            this.hitStop = Math.max(this.hitStop, 0.08);
            this.critFlash = Math.max(this.critFlash, busy ? 0.3 : 0.5);
            this.flare(ev.x, ev.y, 46, '255,215,120', 0.35);
            if (!busy) this.punchAt(ev.x, ev.y, 0.05);
            // a star of gold streaks thrown out from the blow
            if (this.motion()) for (let i = 0; i < 8; i++) {
              const a = (i / 8) * Math.PI * 2 + Math.random() * 0.3;
              this.particles.push({ x: ev.x * TILE + TILE / 2, y: ev.y * TILE + TILE / 2, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, color: i % 2 ? '#ffe9a8' : '#f2c14e', t: 0, life: 0.22, size: 2, grav: 0 });
            }
          } else if (!busy && HIT_LIGHT[ev.kind]) this.flare(ev.x, ev.y, 20, HIT_LIGHT[ev.kind], 0.2);
          // Legion Banner: the thralls strike under the banner, in red and gold
          if (ev.kind === 'ally' && g.r('banner') && !busy) {
            this.impacts.push({ x: ev.x, y: ev.y, t: 0, life: 0.25, color: '#ff5a5a', r: 10 });
            this.burstParticles(ev.x, ev.y, '#f2c14e', 5, 1.2);
            this.flare(ev.x, ev.y, 22, '255,110,80', 0.25);
          }
          this.burstParticles(ev.x, ev.y, ev.kind === 'burn' ? '#ff8a2a' : '#d23a46', 4);
          break;
        }
        case 'kill': {
          const d = this.disp.get(ev.id) ?? { x: ev.x, y: ev.y };
          // A boss cracks apart first, then bursts; everything else is gone at once.
          const slow = newLook() && isBoss(ev) && !ev.ally && !this.quiet && this.motion();
          const gone = () => {
            this.corpses.push({ kind: ev.kind, x: d.x, y: d.y, t: 0 });
            this.dieFx(ev.kind, d, face, isBoss(ev));
          };
          const face = this.facing.get(ev.id) ?? 1;
          if (!slow) gone();
          this.burstParticles(ev.x, ev.y, ev.ally ? '#7ee081' : ev.kind === 'wraith' ? '#9fe8ff' : '#e8dcc4', 6);
          if (!ev.ally && !this.quiet) this.finish(ev.x, ev.y, isBoss(ev));
          // Combos: kills close together build a chain, shown over the hero from the second.
          if (!ev.ally && !this.quiet) {
            this.chain = g.turns - this.chainTurn <= 2 ? this.chain + 1 : 1;
            this.chainTurn = g.turns;
            // (the Horde calls out its own multiplier instead: two numbers would fight)
            if (this.chain >= 2) {
              const hue = ['#f2c14e', '#ffb04a', '#ff8a3c', '#ff5d4a', '#ff4dd2', '#b07cff'][Math.min(this.chain - 2, 5)];
              const f = this.floater(g.player.x, g.player.y - 0.55, `x${this.chain}`, hue, 0.9 + Math.min(this.chain, 6) * 0.08);
              // A busy turn shows only where the chain ends, not every step up to it.
              if (this.hall) chainNote = null;
              else if (busy) chainNote = f;
              else this.say(f);
              if (this.chain >= 4 && !busy) this.critFlash = Math.max(this.critFlash, 0.25);
              if (this.chain >= 3) this.comboGlow = { t: 0, color: hue };
              if (this.chain >= 5 && !busy) this.punchAt(g.player.x, g.player.y, 0.03);
            }
          }
          // Every kill lands with a blink of stillness; a boss gets a long one.
          if (!ev.ally && !this.quiet) this.hitStop = Math.max(this.hitStop, 0.045);
          if (isBoss(ev)) {
            this.hitStop = Math.max(this.hitStop, 0.18);
            this.critFlash = Math.max(this.critFlash, 0.8);
          }
          // The foe's soul rises out of it, and a ring of force rolls outward (the first few, on a busy turn).
          if (!busy || ++kills <= 3 || isBoss(ev)) this.impacts.push({ x: ev.x, y: ev.y, t: 0, life: 0.35, color: ev.elite ? ELITES[ev.elite].color : '#e8dcc4', r: isBoss(ev) ? 26 : 14 });
          if (!ev.ally && !this.quiet) {
            const sx = ev.x * TILE + TILE / 2;
            const sy = ev.y * TILE + TILE / 2;
            for (let i = 0; i < (isBoss(ev) ? 10 : Math.ceil(4 * this.fx)); i++) {
              this.particles.push({ x: sx + (Math.random() - 0.5) * 6, y: sy - 2, vx: (Math.random() - 0.5) * 6, vy: -14 - Math.random() * 10, color: Math.random() < 0.5 ? '#9fe8ff' : '#e8fbff', t: 0, life: 0.8 + Math.random() * 0.5, size: 1, grav: this.hall && this.motion() ? -1.1 : -0.15 });
            }
          }
          if (ev.elite) this.burstParticles(ev.x, ev.y, ELITES[ev.elite].color, 14, 1.5);
          this.shake = Math.max(this.shake, isBoss(ev) ? 6 : 1.5);
          // The kill lights the room for a blink and the foe breaks into chunks of itself.
          if (!ev.ally && !this.quiet) {
            if (isBoss(ev)) {
              const burst = () => {
                this.flare(d.x, d.y, 150, '255,235,190', 1.1);
                this.debris(ev.kind, d, 34);
                this.punchAt(d.x, d.y, 0.14);
                for (const r of [18, 30, 44]) this.impacts.push({ x: ev.x, y: ev.y, t: -r / 120, life: 0.55, color: r === 30 ? '#ffffff' : '#f2c14e', r });
              };
              if (slow) {
                this.slowmo = BOSS_FALL;
                this.bossFalls.push({
                  kind: ev.kind, x: d.x, y: d.y, face, t: 0,
                  burst: () => {
                    gone();
                    burst();
                    this.shake = Math.max(this.shake, 6);
                    this.critFlash = Math.max(this.critFlash, 0.9);
                    // everything it had taken goes free: a fountain of souls, in its own colour
                    const c = BOSS_LIGHT[ev.kind] ?? '#f2c14e';
                    for (let i = 0; i < 34; i++) {
                      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
                      const v = 40 + Math.random() * 70;
                      this.particles.push({ x: d.x * TILE + TILE / 2, y: d.y * TILE + TILE / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: [c, '#ffffff', '#9fe8ff'][i % 3], t: 0, life: 1 + Math.random() * 0.8, size: i % 5 ? 1 : 2, grav: 0.25 });
                    }
                  },
                });
              } else {
                burst();
                if (this.motion()) this.slowmo = 0.8;
              }
            } else if (!busy || kills <= 3) {
              this.flare(d.x, d.y, ev.elite ? 40 : 28, '255,225,180', 0.3);
              this.debris(ev.kind, d, (ev.elite ? 14 : 8) * this.fx);
            }
          }
          break;
        }
        case 'eblock':
          this.say(this.floater(ev.x, ev.y, 'BLOCK', '#9fe8ff', 0.8));
          this.burstParticles(ev.x, ev.y, '#9fe8ff', 8);
          break;
        case 'raise':
          this.burstParticles(ev.x, ev.y, '#7ee081', 16, 1.2);
          this.flare(ev.x, ev.y, 28, '130,230,140', 0.4);
          if (g.r('banner')) {
            this.impacts.push({ x: ev.x, y: ev.y, t: -0.05, life: 0.4, color: '#d23a46', r: 14 });
            this.bannerPulse = 0.6;
          }
          this.say(this.floater(ev.x, ev.y, 'RISE', '#7ee081', 1));
          break;
        case 'teleport':
          this.burstParticles(ev.from.x, ev.from.y, '#9b6bd6', 14);
          this.burstParticles(ev.to.x, ev.to.y, '#9b6bd6', 14);
          this.disp.set(ev.id, { x: ev.to.x, y: ev.to.y });
          break;
        case 'spike':
          this.burstParticles(ev.x, ev.y, '#c9d1e0', 6);
          break;
        case 'shadow':
          this.say(this.floater(g.player.x, g.player.y, 'UNSEEN', '#9aa3b5', 0.7));
          break;
        case 'hurt':
          // HP you spend yourself (the Sanguine Blade's price, a chest's) isn't a blow: a drop of
          // blood and a small number, with no flash, shake or flinch.
          if (ev.cost) {
            const f = this.floater(g.player.x, g.player.y, `-${ev.amount}`, '#ff7d8c', 1);
            this.say({ ...f, x: f.x + 3, y: Math.max(14, f.y - 5), drop: true });
            if (this.motion()) {
              const px = g.player.x * TILE + TILE / 2, py = g.player.y * TILE + TILE / 2;
              for (let i = 0; i < 3; i++) this.particles.push({ x: px - 4 + i * 4, y: py + (i % 2) * 2, vx: (i - 1) * 5, vy: -8, color: i % 2 ? '#c22f45' : '#8a1626', t: 0, life: 0.55, size: 1, grav: 90, floor: py + 10 });
            }
            break;
          }
          this.flashes.set(PLAYER_ID, 0.15);
          this.ouch = 0.36;
          this.hurtFlash = 1;
          if (struck) this.recoils.set(PLAYER_ID, { dx: struck.x, dy: struck.y, t: 0 });
          // The world holds for a blink when you're hit, so you feel it.
          if (!this.quiet) this.hitStop = Math.max(this.hitStop, 0.05);
          // Bigger hits shake harder, up to a limit, so a huge late hit never blinds the board.
          this.shake = Math.max(this.shake, Math.min(SHAKE_MAX, 2 + ev.amount * 0.5));
          this.say(this.floater(g.player.x, g.player.y, `-${ev.amount}`, '#ff4d5a', 0.9));
          this.flare(g.player.x, g.player.y, 26, '255,60,70', 0.25);
          // Spite: the pain is kept: red sparks are drawn into the hero to wait for the next blow
          if (g.r('spite') && this.motion()) {
            const px = g.player.x * TILE + TILE / 2, py = g.player.y * TILE + TILE / 2;
            for (let i = 0; i < 8; i++) {
              const a = (i / 8) * Math.PI * 2;
              this.particles.push({ x: px + Math.cos(a) * 16, y: py + Math.sin(a) * 16, vx: -Math.cos(a) * 55, vy: -Math.sin(a) * 55, color: i % 2 ? '#ff3b4a' : '#7a0f1c', t: 0, life: 0.26, size: 2, grav: 0, wait: 0.06 });
            }
          }
          break;
        case 'heal':
          this.healFlash = 0.6;
          this.say(this.floater(g.player.x, g.player.y, `+${ev.amount}`, '#7ee081', 0.9));
          this.flare(g.player.x, g.player.y, 30, '120,230,130', 0.45);
          break;
        case 'maxhp':
          this.say(this.floater(g.player.x, g.player.y - 0.4, `+${ev.amount} MAX`, '#7ee081', 1.1));
          break;
        case 'dodge':
          this.say(this.floater(g.player.x, g.player.y, 'DODGE', '#c9d1e0', 0.8));
          break;
        case 'block':
          this.say(this.floater(g.player.x, g.player.y, 'BLOCK', '#9fe8ff', 0.8));
          this.burstParticles(g.player.x, g.player.y, '#9fe8ff', 8);
          // a shield cracks away: bright shards thrown wide
          this.burstParticles(g.player.x, g.player.y, '#ffffff', 6, 1.6);
          break;
        case 'shatter':
          // the ice breaks: shards flung out, white and pale blue
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
            const v = 55 + Math.random() * 45;
            this.particles.push({ x: ev.x * TILE + TILE / 2, y: ev.y * TILE + TILE / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 15, color: i % 3 ? '#9fe8ff' : '#ffffff', t: 0, life: 0.45, size: 2 });
          }
          this.impacts.push({ x: ev.x, y: ev.y, t: 0, life: 0.25, color: '#9fe8ff', r: 12 });
          this.say(this.floater(ev.x, ev.y, 'SHATTER', '#9fe8ff', 0.9));
          this.flare(ev.x, ev.y, 38, '170,230,255', 0.4);

          break;
        case 'echo': {
          // the blow rings again: a second, violet slash across the first
          const ang = Math.atan2(ev.y - g.player.y, ev.x - g.player.x) + Math.PI / 2;
          this.slashes.push({ x: ev.x, y: ev.y, ang, t: 0, crit: false });
          this.impacts.push({ x: ev.x, y: ev.y, t: 0, life: 0.3, color: '#d3b0ff', r: 11 });
          this.say(this.floater(ev.x, ev.y, '×2', '#d3b0ff', 0.9));
          break;
        }
        case 'dice':
          // a lucky roll: a little die tumbles up off the foe
          this.dice.push({ x: ev.x, y: ev.y, t: 0 });
          break;
        case 'drain':
          // life drawn from the slain back to the hero: a red stream, and drops along it
          this.lines.push({ from: { x: ev.x, y: ev.y }, to: { x: g.player.x, y: g.player.y }, t: 0, life: 0.35, color: '#d23a46' });
          for (let i = 0; i < 6; i++) {
            const f = i / 6;
            const sx = (ev.x + (g.player.x - ev.x) * f) * TILE + TILE / 2;
            const sy = (ev.y + (g.player.y - ev.y) * f) * TILE + TILE / 2;
            this.particles.push({ x: sx, y: sy, vx: (g.player.x - ev.x) * 30, vy: (g.player.y - ev.y) * 30 - 4, color: i % 2 ? '#d23a46' : '#ff7a85', t: 0, life: 0.35 + f * 0.1, size: 1 });
          }
          break;
        case 'revive':
          this.say(this.floater(g.player.x, g.player.y, 'DEATH DENIED', '#f2c14e', 1.4));
          this.burstParticles(g.player.x, g.player.y, '#f2c14e', 20);
          this.punchAt(g.player.x, g.player.y, 0.1);
          for (const r of [14, 26]) this.impacts.push({ x: g.player.x, y: g.player.y, t: -r / 150, life: 0.5, color: '#fff2c0', r });
          if (!events.some((e) => e.t === 'pathfx' && e.id === 'phoenix')) this.flare(g.player.x, g.player.y, 90, '255,225,150', 0.8);
          break;
        case 'bolt':
          this.bolt(ev.from, ev.to);
          break;
        case 'dart':
          this.darts.push({ x0: ev.from.x, y0: ev.from.y, x1: ev.to.x, y1: ev.to.y, t: 0, hit: ev.hit });
          break;
        case 'shot':
          if (ev.hit) shotFrom = ev.from;
          this.lines.push({ from: ev.from, to: ev.to, t: 0, life: 0.18, color: '#e8dcc4' });
          break;
        case 'missile':
          // The Mage's Magic Missile: a violet streak and a burst where it lands.
          this.lines.push({ from: ev.from, to: ev.to, t: 0, life: 0.3, color: '#c9a6ff' });
          this.burstParticles(ev.to.x, ev.to.y, '#b07cff', 12, 1.3);
          this.burstParticles(ev.from.x, ev.from.y, '#e3d0ff', 6, 0.8);
          this.flare(ev.to.x, ev.to.y, 30, '190,140,255', 0.3);
          break;
        case 'burst':
          this.burstParticles(ev.x, ev.y, '#d23a46', 16, 1.8);
          if (!busy) this.flare(ev.x, ev.y, 30, '255,90,60', 0.3);
          break;
        case 'summon':
          this.burstParticles(ev.x, ev.y, '#7f9a52', 12);
          break;
        case 'stairs':
          this.burstParticles(g.stairs.x, g.stairs.y, '#f2c14e', 18);
          this.say(this.floater(g.stairs.x, g.stairs.y, 'DESCEND', '#f2c14e', 1.2));
          if (!this.quiet) this.beams.push({ x: g.stairs.x, y: g.stairs.y, t: 0 });
          this.flare(g.stairs.x, g.stairs.y, 44, '255,215,120', 0.9);
          break;
        case 'potion':
          if (pulled) break;
          this.burstParticles(g.player.x, g.player.y, '#ff4d5a', 14);
          break;
        case 'magnet':
          // Each pickup lifts off and flies to the hero; its pop plays when it lands.
          pulled = true;
          for (const f of ev.from) {
            this.flying.push({ kind: f.kind, x0: f.x, y0: f.y, x1: ev.x, y1: ev.y, t: 0 });
            this.burstParticles(f.x, f.y, '#c9a8ff', 6, 0.7);
          }
          break;
        case 'spark':
          if (pulled) break;
          this.burstParticles(ev.x, ev.y, '#5fe3ff', 14);
          this.say(this.floater(ev.x, ev.y, `+${HORDE_SPARK} SURGE`, '#5fe3ff', 0.9));
          break;
        case 'timestop':
          // It comes round every few turns: a word over the hero, not a banner across the board.
          this.say(this.floater(g.player.x, g.player.y - 0.6, 'TIME STOPS', '#9fe8ff', 1));
          break;
        case 'wave': {
          if (!this.hall || this.quiet) break;
          const boss = ev.boss ? g.alive.find((e) => isBoss(e)) : null;
          if (boss) this.bossIntro = { id: boss.id, kind: boss.kind, t: 0, wave: ev.wave };
          // (a boss has the hall to itself for a moment before its dead follow it in)
          this.hall.wave(g, boss ? RISE.out : 0.12, this.motion());
          break;
        }
        case 'wavecleared':
          if (!this.hall || this.quiet) break;
          this.hall.held(this.motion());
          this.edgeGlow('#7ee081');
          break;
        case 'surge':
          if (!this.hall || this.quiet) break;
          // The bar is full: it comes down on the hero in lightning.
          for (const k of [-2.2, 0, 2.2]) this.bolt({ x: g.player.x + k, y: -1.5 }, g.player);
          for (const r of [16, 30, 46]) this.impacts.push({ x: g.player.x, y: g.player.y, t: -r / 200, life: 0.5, color: r === 30 ? '#ffffff' : '#5fe3ff', r });
          this.burstParticles(g.player.x, g.player.y, '#9fe8ff', 22, 1.7);
          this.flare(g.player.x, g.player.y, 60, '120,220,255', 0.7);
          this.punchAt(g.player.x, g.player.y, 0.06);
          break;
        case 'reaperrise':
          this.banner('DEATH HAS COME FOR YOU', '#d3b0ff');
          if (!this.quiet) this.shake = 6;
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2;
            this.particles.push({ x: ev.x * TILE + TILE / 2, y: ev.y * TILE + TILE / 2, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30, color: i % 2 ? '#2a1640' : '#d3b0ff', t: 0, life: 0.8, size: 2 });
          }
          break;
        case 'ring':
          this.rings.push({ x: ev.x * TILE + TILE / 2, y: ev.y * TILE + TILE / 2, t: 0 });
          if (!this.quiet) this.shake = Math.max(this.shake, 2);
          break;
        case 'wake':
          this.say(this.floater(ev.x, ev.y - 0.4, ev.alarm ? '!' : 'AWAKE', '#ff8a5a', 0.8));
          break;
        case 'toll':
          this.say(this.floater(g.player.x, g.player.y - 0.6, 'THE BELL TOLLS', '#f2c14e', 1));
          if (!this.quiet) this.shake = Math.max(this.shake, 3);
          break;
        case 'death': {
          this.danger.clear();
          const by = g.deathInfo?.by;
          const killer = by === undefined ? undefined : g.enemies.find((e) => e.id === by);
          if (killer && !this.quiet) {
            const at = this.disp.get(killer.id) ?? killer;
            this.spot = { id: killer.id, x: at.x, y: at.y, name: (killer.elite ? `${ELITES[killer.elite].name} ` : '') + ENEMY_INFO[killer.kind].name.replace(/^The /, ''), t: 0 };
          }
          this.shake = 8;
          this.hitStop = 0.25;
          const d = this.disp.get(PLAYER_ID) ?? g.player;
          const img = heroSprite(g.hero, g.relics, g.relicLog, this.outfit.look, this.outfit.head).normal;
          const face = this.facing.get(PLAYER_ID) ?? 1;
          if (g.killedBy === 'Death' || this.quiet) {
            // Death's own ending (and the quiet boards behind the menus): the hero simply breaks apart.
            if (g.killedBy === 'Death') this.reaped = 0;
            this.shatter(img, d, face, 1.3);
            this.burstParticles(g.player.x, g.player.y, '#d23a46', 30, 2);
            break;
          }
          const info = g.deathInfo;
          const cause = info?.cause ?? '';
          const kind = cause === 'the lava' ? 'lava'
            : cause === 'the spikes' ? 'spikes'
            : cause === 'an exploding foe' ? 'blast'
            : cause === 'the plague mist' ? 'plague'
            : info?.kind && isBoss({ kind: info.kind }) ? 'boss'
            : shotFrom || info?.telegraphed ? 'arrow'
            : 'slain';
          // Which way the blow came from (toward the hero).
          const from: Pos | null = shotFrom ?? null;
          const dir: Pos = from ? { x: Math.sign(g.player.x - from.x), y: Math.sign(g.player.y - from.y) } : struck ? { x: Math.sign(struck.x), y: Math.sign(struck.y) } : { x: -face, y: 0 };
          let tint: HTMLCanvasElement | null = null;
          if (kind === 'lava' || kind === 'plague' || kind === 'spikes') {
            tint = document.createElement('canvas');
            tint.width = img.width;
            tint.height = img.height;
            const tc = tint.getContext('2d')!;
            tc.drawImage(img, 0, 0);
            tc.globalCompositeOperation = 'source-atop';
            tc.fillStyle = kind === 'lava' ? 'rgba(255, 120, 30, 0.7)' : kind === 'plague' ? 'rgba(110, 210, 80, 0.65)' : 'rgba(120, 120, 135, 0.7)';
            tc.fillRect(0, 0, img.width, img.height);
          }
          // A boss's blow cracks the whole board: jagged lines running out from the hero.
          const cracks: number[][] = [];
          if (kind === 'boss') {
            const cx = d.x * TILE + TILE / 2;
            const cy = d.y * TILE + TILE / 2;
            for (let i = 0; i < 8; i++) {
              let a = (i / 8) * Math.PI * 2 + Math.random() * 0.5;
              const line = [cx, cy];
              let x = cx;
              let y = cy;
              for (let j = 0; j < 7; j++) {
                a += (Math.random() - 0.5) * 0.9;
                x += Math.cos(a) * (8 + Math.random() * 8);
                y += Math.sin(a) * (8 + Math.random() * 8);
                line.push(x, y);
              }
              cracks.push(line);
            }
          }
          this.dying = { kind, t: 0, x: d.x, y: d.y, face, dir, img, tint, cracks, broke: false };
          if (kind === 'blast') {
            this.critFlash = 1;
            this.impacts.push({ x: g.player.x, y: g.player.y, t: 0, life: 0.5, color: '#fff2c0', r: 30 });
          } else if (kind === 'slain' || kind === 'arrow' || kind === 'spikes') this.burstParticles(g.player.x, g.player.y, '#d23a46', kind === 'slain' ? 30 : 14, 2);
          else if (kind === 'boss') this.critFlash = 0.9;
          break;
        }
        case 'relic':
          claimed.push(ev.id);
          break;
        case 'pathfx':
          this.pathFx(ev, busy);
          break;
      }
    }
    if (chainNote) this.say(chainNote);
    if (this.hall && events.length && !this.quiet) {
      const mult = g.hordeMult();
      if (mult > this.multWas) {
        this.say(this.floater(g.player.x, g.player.y - 0.9, `×${mult}`, '#f2c14e', 1));
        this.edgeGlow('#f2c14e');
      }
      this.multWas = mult;
    }
    this.fx = 1;
    // Handled last: claiming a relic also starts a new floor, which clears effects.
    claimed.forEach((id, i) => this.transform(id, i));
  }

  /** The board's edge lights up for a moment. */
  private edgeGlow(color: string) {
    this.comboGlow = { t: 0, color };
  }

  /** Big centred title, used for completed combos. */
  /** A short word floating up over the hero, for things that don't need a banner. */
  heroNote(text: string, color: string) {
    const g = this.game;
    if (g) this.say(this.floater(g.player.x, g.player.y - 0.4, text, color, 0.9));
  }

  banner(text: string, color: string) {
    const next = { text, color, t: 0 };
    // (in order from the update's opening on; a new wave makes any older wave still waiting old news)
    const inTurn = newLook();
    const wave = /\bWAVE \d/;
    if (inTurn && wave.test(text)) this.bannerQueue = this.bannerQueue.filter((b) => !wave.test(b.text));
    // Banners show in the order they came: one that's waiting goes before this one.
    if (this.bannerText && (this.bannerText.t < 0.9 || (inTurn && this.bannerQueue.length))) {
      if (this.bannerQueue.length < 3) this.bannerQueue.push(next);
    } else {
      this.bannerText = next;
    }
    this.shake = Math.max(this.shake, 4);
    for (let i = 0; i < 4; i++) this.burstParticles(1 + i * 1.6, 3, color, 10, 1.6);
  }

  private drawZoneTrans(dt: number) {
    const z = this.zoneTrans;
    const g = this.game;
    if (!z || !g) return;
    z.t += dt;
    const LIFE = 2.2;
    if (z.t > LIFE) {
      this.zoneTrans = null;
      this.bannerText = { ...z.banner, t: 0.1 };
      return;
    }
    const ctx = this.ctx;
    const a = z.t < 0.3 ? z.t / 0.3 : z.t > LIFE - 0.4 ? (LIFE - z.t) / 0.4 : 1;
    // the hero drops down the shaft from where the last zone began to the new one
    const p = Math.max(0, Math.min(1, (z.t - 0.3) / 1.2));
    const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const floor = Math.round(z.from + (z.to - z.from) * ease);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = '#07040b';
    ctx.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
    // the column, zoomed in and kept centred on the hero
    const s = (BOARD_W * 1.5) / COL_W;
    const ox = BOARD_W / 2 - (SHAFT + 1.5) * s;
    const oy = Math.min(0, Math.max(BOARD_H - 26 - COL_H * s, BOARD_H * 0.42 - depthY(floor) * s));
    ctx.beginPath();
    ctx.rect(0, 0, BOARD_W, BOARD_H - 24);
    ctx.clip();
    paintColumn(ctx, ox, oy, s, {
      floor,
      hero: heroSprite(g.hero, g.relics, g.relicLog, this.outfit.look, this.outfit.head),
      reaper: sprites().reaper.normal,
      theme: theme().id,
    });
    ctx.restore();
    // and under it, where you are now
    ctx.save();
    ctx.globalAlpha = a * Math.min(1, Math.max(0, (z.t - 1.1) / 0.3));
    ctx.textAlign = 'center';
    ctx.font = '5px Silkscreen, monospace';
    ctx.fillStyle = '#9a8fa8';
    ctx.fillText(tr(`ENTERING · ${depthAt(z.to).name.toUpperCase()}`), BOARD_W / 2, BOARD_H - 15);
    ctx.font = '11px "Pirata One", serif';
    const fit = Math.min(1, (BOARD_W - 8) / ctx.measureText(tr(z.title)).width);
    ctx.translate(BOARD_W / 2, BOARD_H - 4);
    ctx.scale(fit, fit);
    ctx.fillStyle = '#000';
    ctx.fillText(tr(z.title), 0.6, 0.6);
    ctx.fillStyle = z.color;
    ctx.fillText(tr(z.title), 0, 0);
    ctx.restore();
  }

  private drawBanner(dt: number) {
    const b = this.bannerText;
    if (!b || this.quiet) return;
    b.t += dt;
    const life = 1.3;
    if (b.t > (this.bannerQueue.length && newLook() ? 0.9 : life)) {
      this.bannerText = this.bannerQueue.shift() ?? null;
      return;
    }
    // A banner can wait a beat before it shows (zone names follow the floor's opening).
    if (b.t < 0) return;
    if (this.hall || this.belfry) return this.drawCard(b, life);
    const ctx = this.ctx;
    const grow = Math.min(1, b.t / 0.18);
    const fade = b.t > life - 0.4 ? (life - b.t) / 0.4 : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    // Small and along the top edge, so it never sits over the fight.
    ctx.translate(BOARD_W / 2, 11);
    ctx.font = '13px "Pirata One", serif';
    // Long names shrink to fit the board.
    const fit = Math.min(1, (BOARD_W - 6) / ctx.measureText(tr(b.text)).width);
    ctx.scale((0.6 + 0.4 * grow) * fit, (0.6 + 0.4 * grow) * fit);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(-BOARD_W / 2 / fit, -10, BOARD_W / fit, 15);
    ctx.fillStyle = '#000';
    ctx.fillText(tr(b.text), 1, 3);
    ctx.fillStyle = b.color;
    ctx.fillText(tr(b.text), 0, 2);
    ctx.restore();
  }

  /** The Horde's banners: a card drawn out across the emptiest row of the board, so it never covers you or the foes coming in. */
  private drawCard(b: { text: string; color: string; t: number; row?: number }, life: number) {
    const g = this.game!;
    // (a boss has its name across the board already, with its wave over it)
    if (this.bossIntro) return;
    b.row ??= this.quietRow(g);
    const ctx = this.ctx;
    const wide = this.calm ? 1 : 1 - (1 - Math.min(1, b.t / 0.22)) ** 3;
    const text = tr(b.text);
    ctx.save();
    ctx.globalAlpha = b.t > life - 0.35 ? (life - b.t) / 0.35 : 1;
    ctx.translate(BOARD_W / 2, b.row * TILE + TILE / 2);
    ctx.fillStyle = 'rgba(6, 2, 4, 0.72)';
    ctx.fillRect(-BOARD_W / 2, -8, BOARD_W, 16);
    ctx.fillStyle = b.color;
    for (const y of [-8, 7]) ctx.fillRect(-BOARD_W * 0.5 * wide, y, BOARD_W * wide, 1);
    ctx.beginPath();
    ctx.rect(-BOARD_W * 0.5 * wide, -8, BOARD_W * wide, 16);
    ctx.clip();
    ctx.textAlign = 'center';
    ctx.font = '14px "Pirata One", serif';
    const fit = Math.min(1, (BOARD_W - 8) / ctx.measureText(text).width);
    ctx.scale(fit, fit);
    ctx.fillStyle = '#000';
    ctx.fillText(text, 1, 5.5);
    ctx.fillStyle = b.color;
    ctx.fillText(text, 0, 4.5);
    ctx.restore();
  }

  /** The row with the least going on, nearest the top. */
  private quietRow(g: Game): number {
    let best = 1;
    let least = Infinity;
    for (let y = 1; y < H - 1; y++) {
      const things = [...g.alive, ...(g.potion ? [g.potion] : []), ...(g.feature && !g.feature.used ? [g.feature] : [])];
      const busy = things.filter((e) => e.y === y).length + (g.player.y === y ? 5 : 0) + y * 0.05;
      if (busy < least) [least, best] = [busy, y];
    }
    return best;
  }

  /** The moment a relic changes the hero: a flash, a burst in the relic's colour, and its name. */
  private transform(id: RelicId, i = 0) {
    const g = this.game!;
    this.flashes.set(PLAYER_ID, 0.35);
    this.burstParticles(g.player.x, g.player.y, relicColor(id), 24, 1.4);
    // A second relic at once (the skeleton key's) follows a beat later, below the hero, so both names read.
    const f = this.floater(g.player.x, g.player.y + (i % 2 ? 0.7 : -0.6), RELIC_BY_ID[id].name.toUpperCase(), relicColor(id), 1.6);
    f.t = -0.45 * i;
    this.say(f);
  }

  /** Ambient effects from the hero's relics, drawn around the player each frame. */
  private drawAura(g: Game, d: Pos) {
    const r = (id: RelicId) => g.r(id);
    const x = d.x * TILE + PAD;
    const y = d.y * TILE + PAD;
    const tipX = (this.facing.get(PLAYER_ID) ?? 1) < 0 ? x : x + 11;
    const tipY = y + 3 - Math.min(2, r('whetstone'));
    const emit = (chance: number, px: number, py: number, vy: number, color: string) => {
      if (Math.random() < chance) {
        this.particles.push({ x: px, y: py, vx: (Math.random() - 0.5) * 6, vy, color, t: 0, life: 0.5, size: 1 });
      }
    };
    // A cloak's faint motes, unless a proper aura is on.
    const aura = this.outfit.aura ? null : LOOK_BY_ID[this.outfit.look]?.aura;
    if (aura) emit(0.22, x + Math.random() * 12, y + 4 + Math.random() * 8, -8, aura);
    // The legendary mantle from the Ossuary trails embers. (The Halo of Skulls' skulls are drawn with the auras, in aura.ts.)
    if (this.outfit.look === 'inferno') emit(0.5, x + Math.random() * 12, y + 4 + Math.random() * 8, -18, Math.random() < 0.45 ? '#ff8a2a' : Math.random() < 0.6 ? '#ffd23f' : '#d23a46');
    // The Champion's Crown glints now and then.
    if (this.outfit.head === 'champcrown' && Math.sin(this.time * 2.2) > 0.9) emit(0.5, x + 3 + Math.random() * 6, y + Math.random() * 2, -5, Math.random() < 0.5 ? '#fff2c0' : '#f2c14e');
    if (r('ember') || r('wildfire')) emit(0.35, tipX, tipY + Math.random() * 3, -16, Math.random() < 0.5 ? '#ff8a2a' : '#f2c14e');
    if (r('frost')) emit(0.2, x + Math.random() * 12, y + Math.random() * 6, 6, '#9fe8ff');
    if (r('storm') && Math.random() < 0.06) {
      const sx = tipX + (Math.random() - 0.5) * 6;
      const sy = tipY + Math.random() * 4;
      this.lines.push({ from: { x: (sx - TILE / 2) / TILE, y: (sy - TILE / 2) / TILE }, to: { x: (tipX - TILE / 2) / TILE, y: (tipY - TILE / 2) / TILE }, t: 0, life: 0.08, color: '#9fe8ff' });
    }
    if (r('hellfire')) emit(0.15, x + 2 + Math.random() * 8, y + 11, -10, Math.random() < 0.5 ? '#d23a46' : '#701826');
    if (r('dust')) emit(0.12, x + Math.random() * 12, y + 8 + Math.random() * 4, -4, 'rgba(200,195,215,0.6)');
    if (r('phylactery') && Math.sin(this.time * 4) > 0.9) emit(0.5, x + 6, y + 6, -8, '#9fe8ff');
    const ctx = this.ctx;
    const cx = x + SPRITE_SIZE / 2;
    const cy = y + SPRITE_SIZE / 2;
    // Blood Pact awake (low on health): a red heartbeat swelling round the hero, and blood rising.
    if (r('pact') && g.pactAwake()) {
      const beat = Math.max(0, Math.sin(this.time * 7)) ** 3;
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 12 + beat * 4);
      glow.addColorStop(0, 'rgba(210, 58, 70, 0)');
      glow.addColorStop(0.45, `rgba(210, 58, 70, ${0.1 + 0.22 * beat})`);
      glow.addColorStop(1, 'rgba(210, 58, 70, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 16, cy - 16, 32, 32);
      ctx.strokeStyle = `rgba(210, 58, 70, ${0.35 + 0.4 * beat})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(x) - 1.5, Math.round(y) - 1.5, SPRITE_SIZE + 3, SPRITE_SIZE + 3);
      emit(0.25, x + Math.random() * 12, y + 10, -14, Math.random() < 0.5 ? '#d23a46' : '#701826');
    }
    // Crimson Rose: the blood shield is petals circling the hero, one for each eighth it holds.
    if (g.bloodShield > 0) {
      const petals = Math.max(1, Math.ceil((8 * g.bloodShield) / Math.max(1, g.bloodShieldCap())));
      const turn = this.motion() ? this.time * 1.3 : 0;
      for (let i = 0; i < petals; i++) {
        const a = turn + (i / 8) * Math.PI * 2;
        const px = Math.round(cx + Math.cos(a) * 10) - 1;
        const py = Math.round(cy + 1 + Math.sin(a) * 6) - 1;
        ctx.fillStyle = '#9e1b2c';
        ctx.fillRect(px, py, 3, 2);
        ctx.fillStyle = '#e0435a';
        ctx.fillRect(px, py, 2, 1);
        ctx.fillStyle = '#ff9aaa';
        ctx.fillRect(px, py, 1, 1);
      }
    }
    // Static Coil: small arcs of static jump about the hero, more with each coil.
    if (r('coil') && this.motion() && Math.random() < 0.035 * r('coil')) {
      const a = Math.random() * Math.PI * 2;
      const sx = (cx + Math.cos(a) * 7 - TILE / 2) / TILE, sy = (cy + Math.sin(a) * 7 - TILE / 2) / TILE;
      const ex = (cx + Math.cos(a + 0.9) * 8 - TILE / 2) / TILE, ey = (cy + Math.sin(a + 0.9) * 8 - TILE / 2) / TILE;
      this.lines.push({ from: { x: sx, y: sy }, to: { x: ex, y: ey }, t: 0, life: 0.08, color: '#9fe8ff' });
    }
    // Thunder Maul: five pips under the hero count the swings; on the fifth the hammer is raised and crackling.
    if (r('maul') && g.phase === 'play') {
      const charge = g.maulCharge;
      const ready = charge === MAUL_EVERY - 1;
      const pulse = this.motion() ? 0.5 + 0.5 * Math.sin(this.time * 12) : 1;
      for (let i = 0; i < MAUL_EVERY; i++) {
        const lit = i < charge || (ready && i === charge);
        ctx.fillStyle = ready ? (i === charge ? `rgba(255,255,255,${0.5 + 0.5 * pulse})` : '#bff2ff') : lit ? '#7fc8e8' : 'rgba(127,200,232,0.28)';
        ctx.fillRect(Math.round(x) + 1 + i * 2.5, Math.round(y) + SPRITE_SIZE + 1, 2, 1);
      }
      if (ready) emit(0.22, tipX + (Math.random() - 0.5) * 4, tipY + Math.random() * 3, -14, Math.random() < 0.5 ? '#bff2ff' : '#ffffff');
    }
    // Leyden Jar: a spark for every charge circles the hero's feet; full, they crackle.
    if (g.jarCharge > 0 && r('jar')) {
      const n = Math.min(12, g.jarCharge);
      const full = g.jarCharge >= jarCap(r('jar'));
      const turn = this.motion() ? this.time * (full ? 4.5 : 2.2) : 0;
      for (let i = 0; i < n; i++) {
        const a = turn + (i / n) * Math.PI * 2;
        const px = Math.round(cx + Math.cos(a) * 9), py = Math.round(cy + 5 + Math.sin(a) * 4);
        ctx.fillStyle = full ? '#ffffff' : '#bff2ff';
        ctx.fillRect(px, py, 1, 1);
        ctx.fillStyle = full ? 'rgba(159,232,255,0.8)' : 'rgba(110,190,255,0.45)';
        ctx.fillRect(px - 1, py, 1, 1);
        ctx.fillRect(px + 1, py, 1, 1);
        ctx.fillRect(px, py + 1, 1, 1);
      }
      if (full && this.motion() && Math.random() < 0.12) {
        const a = Math.random() * Math.PI * 2;
        const at = (q: number) => ({ x: (cx + Math.cos(q) * 9 - TILE / 2) / TILE, y: (cy + 5 + Math.sin(q) * 4 - TILE / 2) / TILE });
        this.lines.push({ from: at(a), to: at(a + 1.1), t: 0, life: 0.08, color: '#dff6ff' });
      }
    }
    // Spite: an anger mark over the hero, bigger and hotter the more is stored.
    if (g.spiteCharge > 0) {
      const k = Math.min(1, g.spiteCharge / Math.max(1, g.player.maxHp / 2));
      const big = k > 0.45 ? 2 : 1;
      const beat = this.motion() ? Math.max(0, Math.sin(this.time * (6 + 6 * k))) : 0.5;
      ctx.fillStyle = k > 0.7 ? '#ff2a3f' : '#e0435a';
      ctx.globalAlpha = 0.75 + 0.25 * beat;
      const mx = Math.round(x) + SPRITE_SIZE - 1;
      const my = Math.round(y) - 4 - big * 2;
      for (const [ox, oy] of [[1, 0], [3, 0], [0, 1], [1, 1], [3, 1], [4, 1], [0, 3], [1, 3], [3, 3], [4, 3], [1, 4], [3, 4]]) ctx.fillRect(mx + ox * big, my + oy * big, big, big);
      ctx.globalAlpha = 1;
      emit(0.06 + 0.2 * k, x + Math.random() * 12, y + 2 + Math.random() * 10, -12, Math.random() < 0.6 ? '#d23a46' : '#2a0610');
    }
    // Crimson Thirst, awake at half health or less: a little bat circles the hero, waiting to drink.
    if (r('thirst') && g.player.hp * 2 <= g.player.maxHp && g.phase === 'play') {
      const a = this.motion() ? this.time * 3.2 : 0.6;
      const bx = Math.round(cx + Math.cos(a) * 10);
      const by = Math.round(cy - 3 + Math.sin(a) * 5);
      const flap = this.motion() && Math.sin(this.time * 24) > 0;
      ctx.fillStyle = '#6b0f1a';
      ctx.fillRect(bx - 1, by, 3, 2);
      ctx.fillStyle = '#b3242f';
      ctx.fillRect(bx - 3, by + (flap ? -1 : 0), 2, 1);
      ctx.fillRect(bx + 2, by + (flap ? -1 : 0), 2, 1);
      ctx.fillStyle = '#ff7a85';
      ctx.fillRect(bx, by, 1, 1);
    }
    // Phoenix Feather: while it hasn't burned, a few embers drift up off the hero.
    if (g.phoenixReady) emit(0.08, x + 2 + Math.random() * 8, y + Math.random() * 6, -10, Math.random() < 0.5 ? '#ffd36a' : '#ff8a2a');
    // Plague Mask: a sickly green haze hangs round the hero, reaching into the tiles beside.
    if (r('mask')) {
      const haze = ctx.createRadialGradient(cx, cy + 2, 3, cx, cy + 2, TILE * 0.95);
      haze.addColorStop(0, `rgba(127, 154, 82, ${0.3 + 0.08 * Math.sin(this.time * 2)})`);
      haze.addColorStop(0.6, `rgba(127, 154, 82, ${0.14 + 0.05 * Math.sin(this.time * 2)})`);
      haze.addColorStop(1, 'rgba(127, 154, 82, 0)');
      ctx.fillStyle = haze;
      ctx.fillRect(cx - TILE, cy - TILE + 2, TILE * 2, TILE * 2);
      if (Math.random() < 0.4) {
        const a = Math.random() * Math.PI * 2;
        const d = 7 + Math.random() * 7;
        this.particles.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, vx: Math.cos(a) * 4, vy: -5, color: Math.random() < 0.5 ? 'rgba(127,154,82,0.8)' : 'rgba(181,224,122,0.7)', t: 0, life: 0.9, size: 1 });
      }
    }
    // Mirror Shield: a small pale shield over the head for every block left this floor.
    const wards = Math.min(5, g.wards);
    for (let i = 0; i < wards; i++) {
      const sx = Math.round(cx - (wards * 4 - 1) / 2 + i * 4);
      const sy = Math.round(y - 5 + Math.sin(this.time * 3 + i) * 0.6);
      ctx.fillStyle = '#0d0812';
      ctx.fillRect(sx - 1, sy - 1, 5, 5);
      ctx.fillStyle = '#9fe8ff';
      ctx.fillRect(sx, sy, 3, 3);
      ctx.fillRect(sx + 1, sy + 3, 1, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, sy, 1, 1);
    }
    // The curses show. Cursed Crown: dark wisps curl up off the head.
    if (r('crown')) emit(0.22, x + 3 + Math.random() * 6, y + 1, -9, Math.random() < 0.5 ? '#6b3a96' : '#3a1d55');
    // Blood Moon: the hero is washed red, beating slowly.
    if (r('moon')) {
      ctx.fillStyle = `rgba(210, 40, 60, ${0.2 + 0.1 * Math.sin(this.time * 2.5)})`;
      ctx.fillRect(Math.round(x), Math.round(y), SPRITE_SIZE, SPRITE_SIZE);
      emit(0.06, x + Math.random() * 12, y + Math.random() * 10, 6, '#d23a46');
    }
    // Wraith Shroud: a pale haze trails off the hero, and inside a wall they're half mist.
    if (r('shroud')) {
      emit(0.12, x + 1 + Math.random() * 10, y + 9 + Math.random() * 3, -4, Math.random() < 0.5 ? 'rgba(205,212,235,0.75)' : 'rgba(150,140,205,0.6)');
      if (g.isWall(g.player.x, g.player.y)) {
        ctx.fillStyle = `rgba(190, 200, 232, ${0.3 + 0.08 * Math.sin(this.time * 3)})`;
        ctx.fillRect(Math.round(x), Math.round(y), SPRITE_SIZE, SPRITE_SIZE);
      }
    }
    // Glass Skull: hairline cracks across the hero that catch the light.
    if (r('glass')) {
      const gx = Math.round(x);
      const gy = Math.round(y);
      const crack = [[2, 1], [3, 2], [3, 3], [4, 4], [5, 5], [5, 6], [6, 7], [7, 7], [8, 8], [8, 9], [9, 10], [4, 7], [3, 8], [2, 9], [8, 4], [9, 3], [10, 3]];
      ctx.fillStyle = 'rgba(13, 8, 18, 0.55)';
      for (const [px, py] of crack) ctx.fillRect(gx + px + 1, gy + py, 1, 1);
      ctx.fillStyle = `rgba(235, 248, 255, ${0.6 + 0.35 * Math.max(0, Math.sin(this.time * 1.7))})`;
      for (const [px, py] of crack) ctx.fillRect(gx + px, gy + py, 1, 1);
    }
  }

  /** Break a slain foe into its own pixels, which scatter and fall. */
  /** A foe dies its own way: bones collapse, spirits rise away, bats spiral down, the dead melt, imps burst, the big ones topple. */
  private dieFx(kind: EnemyKind, d: Pos, face: number, boss: boolean) {
    const style = boss ? undefined : DEATH_STYLE[kind];
    if (!style) return this.shatter(kind, d, face, boss ? 1.6 : 1);
    const x = d.x * TILE + PAD;
    const y = d.y * TILE + PAD;
    if (style === 'dissolve') {
      // the spirit lifts off pixel by pixel, top rows first, and thins to nothing
      for (const p of spritePixels(kind)) {
        if (this.fx < 1 && Math.random() > Math.max(0.5, this.fx)) continue;
        const px = x + (face < 0 ? SPRITE_SIZE - 1 - p.x : p.x);
        this.particles.push({ x: px, y: y + p.y, vx: (Math.random() - 0.5) * 5, vy: -10 - Math.random() * 10 - (SPRITE_SIZE - p.y) * 0.8, color: Math.random() < 0.35 ? '#e8fbff' : p.c, t: -p.y * 0.012, life: 0.9 + Math.random() * 0.5, size: 1, grav: -0.12 });
      }
      return;
    }
    if (style === 'burst') {
      // a flash, then the imp goes up in fire and embers
      this.shatter(kind, d, face, 1.3);
      this.burstParticles(d.x, d.y, '#ff8a2a', 14, 1.6);
      this.burstParticles(d.x, d.y, '#ffd36a', 8, 1.1);
      this.impacts.push({ x: d.x, y: d.y, t: 0, life: 0.25, color: '#ff8a2a', r: 12 });
      return;
    }
    this.deaths.push({ kind, style, x, y, face, t: 0 });
  }

  /** Where the boss is drawn now (it may still be gliding there). */
  private bossAt(g: Game): Pos | null {
    const e = g.enemies.find((q) => isBoss(q) && !q.dead);
    return e ? this.disp.get(e.id) ?? e : null;
  }

  /** The tower's lanterns: a small warm light in each. */
  private lampGlow() {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'lighter';
    for (const c of this.candles) {
      const r = 15 + (this.calm ? 0 : Math.sin(this.time * 3 + c.phase) * 1.5);
      const l = ctx.createRadialGradient(c.x + 1, c.y, 1, c.x + 1, c.y, r);
      l.addColorStop(0, 'rgba(255, 206, 130, 0.28)');
      l.addColorStop(1, 'rgba(255, 206, 130, 0)');
      ctx.fillStyle = l;
      ctx.fillRect(c.x + 1 - r, c.y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Whether a boss is making its entrance now. */
  bossRising(): boolean {
    return this.bossIntro !== null && this.motion();
  }

  /** How far a boss's entrance has the lights down (0-1). */
  private introDark(): number {
    const t = this.bossIntro?.t ?? 0;
    if (!this.bossIntro || t < 0) return 0;
    return t < 0.25 ? t / 0.25 : t < RISE.out ? 1 : Math.max(0, 1 - (t - RISE.out) / (RISE.end - RISE.out));
  }

  /** A boss on its way up: the Warden climbs out of the floor, the Abbot gathers out of plague, the Lich comes down in lightning, the Guest thaws out of ice. True while it stands in for the boss itself. */
  private drawRising(e: Game['enemies'][number], d: Pos): boolean {
    const b = this.bossIntro;
    if (!b || b.id !== e.id || b.t >= RISE.up) return false;
    const p = Math.max(0, Math.min(1, (b.t - RISE.from) / (RISE.up - RISE.from)));
    if (p <= 0) return true;
    const ctx = this.ctx;
    const img = sprites()[e.kind];
    const x = Math.round(d.x * TILE + PAD);
    const y = Math.round(d.y * TILE + PAD);
    const S = SPRITE_SIZE;
    const color = BOSS_LIGHT[e.kind] ?? '#f2c14e';
    const still = !this.motion();
    const puff = (px: number, py: number, vx: number, vy: number, c: string, life = 0.5, grav = 0) => this.particles.push({ x: px, y: py, vx, vy, color: c, t: 0, life, size: Math.random() < 0.3 ? 2 : 1, grav });
    ctx.save();
    if (still) {
      ctx.globalAlpha = p;
      ctx.drawImage(img.normal, x, y);
    } else if (e.kind === 'lich') {
      // down through the dark, with lightning finding the floor round it
      ctx.globalAlpha = Math.min(1, p * 1.6);
      ctx.drawImage(p < 0.75 ? img.white : img.normal, x, Math.round(y - (1 - p) ** 2 * 30));
      ctx.globalAlpha = 1;
      if (Math.random() < 0.3) {
        let bx = x + S / 2 + (Math.random() - 0.5) * 34;
        ctx.fillStyle = Math.random() < 0.5 ? '#ffffff' : color;
        for (let by = y - 40; by < y + S; by += 3) {
          bx += (Math.random() - 0.5) * 6;
          ctx.fillRect(Math.round(bx), by, 1, 3);
        }
        for (let i = 0; i < 3; i++) puff(bx, y + S, (Math.random() - 0.5) * 40, -20 - Math.random() * 20, color, 0.35, 1);
      }
    } else if (e.kind === 'abbot') {
      // out of a boil of plague, thickest at the feet
      ctx.globalAlpha = p * p;
      ctx.drawImage(img.normal, x, y);
      ctx.globalAlpha = 1;
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        const far = 16 * (1 - p) + 3;
        puff(x + S / 2 + Math.cos(a) * far, y + S / 2 + Math.sin(a) * far, -Math.cos(a) * 16, -Math.sin(a) * 16 - 4, ['#9be36a', '#5f8f3a', '#c9c36a'][i], 0.45);
      }
    } else if (e.kind === 'guest') {
      // standing in a block of ice that clears from the top
      ctx.drawImage(img.normal, x, y);
      ctx.fillStyle = 'rgba(159, 232, 255, 0.8)';
      const melt = Math.round(p * S);
      ctx.fillRect(x - 1, y - 1 + melt, S + 2, S + 2 - melt);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 2, y + melt, 1, Math.max(0, S - 4 - melt));
      if (Math.random() < 0.6) puff(x + Math.random() * S, y + melt, (Math.random() - 0.5) * 20, -10, '#e8fbff', 0.4, 0.8);
    } else {
      // hand over hand out of the floor, throwing up stone
      const up = Math.round((1 - (1 - p) ** 2) * S);
      ctx.fillStyle = '#07040b';
      ctx.fillRect(x - 1, y + S - 2, S + 2, 3);
      ctx.beginPath();
      ctx.rect(x - 4, y - 8, S + 8, S + 7);
      ctx.clip();
      ctx.drawImage(img.normal, x + (Math.random() < 0.4 ? 1 : 0), y + S - up);
      for (let i = 0; i < 2; i++) puff(x + Math.random() * S, y + S - 1, (Math.random() - 0.5) * 44, -26 - Math.random() * 30, ['#8a7f9a', '#5a5070', '#e8dcc4'][Math.floor(Math.random() * 3)], 0.5, 1);
    }
    ctx.restore();
    return true;
  }

  /** The dark of a boss's entrance, over the lit board: only the boss (and a little of the hero) shows. */
  private drawIntroDark(g: Game, realDt: number) {
    const b = this.bossIntro;
    if (!b) return;
    const boss = g.enemies.find((e) => e.id === b.id && !e.dead);
    // (a slow frame never skips the rise)
    b.t += Math.min(0.05, realDt);
    if (!boss || b.t >= RISE.end) {
      this.bossIntro = null;
      return;
    }
    const color = BOSS_LIGHT[b.kind] ?? '#f2c14e';
    if (!b.landed && b.t >= RISE.up) {
      b.landed = true;
      if (this.motion() && b.t < RISE.out) {
        this.shake = Math.max(this.shake, 5);
        this.punchAt(boss.x, boss.y, 0.08);
        for (const r of [14, 26, 40]) this.impacts.push({ x: boss.x, y: boss.y, t: -r / 160, life: 0.5, color: r === 26 ? '#ffffff' : color, r });
        this.burstParticles(boss.x, boss.y, color, 16, 1.6);
      }
    }
    const k = this.introDark();
    if (k <= 0) return;
    const ctx = this.ctx;
    const bx = boss.x * TILE + TILE / 2;
    const by = boss.y * TILE + TILE / 2;
    const seen = Math.max(0, Math.min(1, (b.t - RISE.from) / 0.3));
    // Calm motion only dims the board a little, and never fully.
    const deep = (this.motion() ? 0.93 : 0.55) * k;
    // one light, on the boss; the hero keeps the glint of their lantern
    const dark = ctx.createRadialGradient(bx, by, 5 + 7 * seen, bx, by, 22 + 26 * seen);
    dark.addColorStop(0, `rgba(4, 2, 8, ${deep * (1 - 0.95 * seen)})`);
    dark.addColorStop(1, `rgba(4, 2, 8, ${deep})`);
    ctx.fillStyle = dark;
    ctx.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
    ctx.globalCompositeOperation = 'lighter';
    const glow = (x: number, y: number, r: number, c: string, a: number) => {
      const l = ctx.createRadialGradient(x, y, 1, x, y, r);
      l.addColorStop(0, `rgba(${c}, ${a})`);
      l.addColorStop(1, `rgba(${c}, 0)`);
      ctx.fillStyle = l;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    glow(bx, by, 30, rgbOf(color), 0.34 * k * seen);
    const h = this.disp.get(PLAYER_ID) ?? g.player;
    glow(h.x * TILE + TILE / 2, h.y * TILE + TILE / 2, 13, '255, 190, 110', 0.3 * k);
    ctx.globalCompositeOperation = 'source-over';
    if (this.disp.has(PLAYER_ID) && this.motion()) {
      ctx.globalAlpha = 0.6 * k;
      ctx.drawImage(heroSprite(g.hero, g.relics, g.relicLog, this.outfit.look, liveHead(this.outfit.head), g.bowDown).normal, Math.round(h.x * TILE + PAD), Math.round(h.y * TILE + PAD));
      ctx.globalAlpha = 1;
      // the world boss: today's other fighters either side of you, there for a moment
      const crowd = this.belfry?.crowd ?? [];
      const free = [1, -1, 2, -2, 3, -3].map((d) => g.player.x + d).filter((x) => x >= 0 && x < W && !g.isWall(x, g.player.y));
      free.slice(0, crowd.length).forEach((x, i) => {
        const up = Math.max(0, Math.min(1, (b.t - 0.15 - i * 0.07) / 0.3));
        ctx.globalAlpha = 0.62 * k * up;
        ctx.drawImage(crowd[i], x * TILE + PAD, Math.round(g.player.y * TILE + PAD + (1 - up) * 4));
      });
      ctx.globalAlpha = 1;
    }
  }

  /** The boss's name, drawn out between two rules on the side of the board it isn't on. */
  private drawIntroName(g: Game) {
    const b = this.bossIntro;
    const boss = b && g.enemies.find((e) => e.id === b.id);
    if (!b || !boss || b.t < 0.55) return;
    const ctx = this.ctx;
    const grow = Math.min(1, (b.t - 0.55) / 0.35);
    const wide = 1 - (1 - grow) ** 3;
    let y = boss.y <= 3 ? BOARD_H * 0.73 : BOARD_H * 0.3;
    // (in the Horde the hero can be anywhere: the line goes where it covers neither of them)
    if (b.wave) y = [30, 62, 94].sort((p, q) => Math.min(...[boss.y, g.player.y].map((r) => Math.abs(r * TILE + 8 - q))) - Math.min(...[boss.y, g.player.y].map((r) => Math.abs(r * TILE + 8 - p))))[0];
    const name = tr(ENEMY_INFO[b.kind].name);
    ctx.save();
    ctx.globalAlpha = Math.min(1, (RISE.end - b.t) / 0.35);
    ctx.translate(BOARD_W / 2, y);
    ctx.fillStyle = 'rgba(4, 2, 8, 0.6)';
    ctx.fillRect(-BOARD_W / 2, -13, BOARD_W, 19);
    ctx.fillStyle = BOSS_LIGHT[b.kind] ?? '#f2c14e';
    for (const at of [-13, 5]) ctx.fillRect(-BOARD_W * 0.5 * wide, at, BOARD_W * wide, 1);
    ctx.beginPath();
    ctx.rect(-BOARD_W * 0.5 * wide, -13, BOARD_W * wide, 19);
    ctx.clip();
    ctx.textAlign = 'center';
    ctx.font = '16px "Pirata One", serif';
    const fit = Math.min(1, (BOARD_W - 10) / ctx.measureText(name).width);
    ctx.save();
    ctx.scale(fit, fit);
    ctx.fillStyle = '#000';
    ctx.fillText(name, 1, 2);
    ctx.fillStyle = '#fff6e0';
    ctx.fillText(name, 0, 1);
    ctx.restore();
    ctx.restore();
    if (!b.wave && !b.world) return;
    // the Horde: which wave it came with, over its name (or that it's the whole world's)
    ctx.save();
    ctx.globalAlpha = Math.min(1, (RISE.end - b.t) / 0.35) * grow;
    ctx.textAlign = 'center';
    ctx.font = '6px Silkscreen, monospace';
    const line = tr(b.world ? 'WORLD BOSS' : `BOSS WAVE ${b.wave}`);
    ctx.fillStyle = '#000';
    ctx.fillText(line, BOARD_W / 2 + 1, y - 15);
    ctx.fillStyle = BOSS_LIGHT[b.kind] ?? '#f2c14e';
    ctx.fillText(line, BOARD_W / 2, y - 16);
    ctx.restore();
  }

  /** A slain boss comes apart: it shudders, light breaks out through the cracks in turning rays, and it bursts. */
  private drawBossFalls(realDt: number) {
    if (!this.bossFalls.length) return;
    const ctx = this.ctx;
    for (const f of this.bossFalls) {
      f.t += Math.min(0.05, realDt);
      const p = Math.min(1, f.t / BOSS_FALL);
      const color = BOSS_LIGHT[f.kind] ?? '#f2c14e';
      const x = Math.round(f.x * TILE + PAD + (Math.random() - 0.5) * (1 + p * 3));
      const y = Math.round(f.y * TILE + PAD + (Math.random() - 0.5) * p * 2);
      const cx = f.x * TILE + TILE / 2;
      const cy = f.y * TILE + TILE / 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) {
        // (each ray breaks out in its turn)
        const out = Math.max(0, Math.min(1, p * 1.6 - (((i * 4) % 9) / 9) * 0.8));
        if (!out) continue;
        const a = (i / 9) * Math.PI * 2 + f.t * 0.9;
        const far = 14 + out * 62;
        const w = 0.05 + 0.07 * out;
        const ray = ctx.createRadialGradient(cx, cy, 2, cx, cy, far);
        ray.addColorStop(0, `rgba(${i % 3 ? rgbOf(color) : '255,255,255'}, ${0.7 * out})`);
        ray.addColorStop(1, `rgba(${rgbOf(color)}, 0)`);
        ctx.fillStyle = ray;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a - w) * far, cy + Math.sin(a - w) * far);
        ctx.lineTo(cx + Math.cos(a + w) * far, cy + Math.sin(a + w) * far);
        ctx.fill();
      }
      ctx.restore();
      ctx.save();
      if (f.face < 0) {
        ctx.translate(x * 2 + SPRITE_SIZE, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(sprites()[f.kind].normal, x, y);
      // the cracks: its own pixels going white, more of them every moment
      ctx.fillStyle = '#ffffff';
      spritePixels(f.kind).forEach((q, i) => {
        if (((i * 37) % 100) / 100 < p * p) ctx.fillRect(x + q.x, y + q.y, 1, 1);
      });
      ctx.restore();
    }
    const over = this.bossFalls.filter((f) => f.t >= BOSS_FALL);
    this.bossFalls = this.bossFalls.filter((f) => f.t < BOSS_FALL);
    for (const f of over) f.burst();
  }

  /** Deaths that play out over a moment (see dieFx). */
  private drawDeaths(dt: number) {
    if (!this.deaths.length) return;
    const ctx = this.ctx;
    const LIFE: Record<DeathStyle, number> = { collapse: 1.5, dissolve: 0, spiral: 0.55, melt: 1.4, burst: 0, topple: 1.2 };
    this.deaths = this.deaths.filter((d) => (d.t += dt) < LIFE[d.style]);
    for (const d of this.deaths) {
      const img = sprites()[d.kind].normal;
      const S = SPRITE_SIZE;
      // draw part of the sprite (rows sy..sy+sh), mirrored if it faced left
      const part = (sy: number, sh: number, x: number, y: number, w = S, h = sh) => {
        if (d.face < 0) {
          ctx.save();
          ctx.translate(x + w, y);
          ctx.scale(-1, 1);
          ctx.drawImage(img, 0, sy, S, sh, 0, 0, w, h);
          ctx.restore();
        } else ctx.drawImage(img, 0, sy, S, sh, x, y, w, h);
      };
      const fade = (from: number, life: number) => (d.t < from ? 1 : Math.max(0, 1 - (d.t - from) / (life - from)));
      if (d.style === 'collapse') {
        // the bones drop in three pieces and settle into a heap, then crumble away
        ctx.globalAlpha = fade(1.0, 1.5);
        const fall = (i: number) => Math.min(1, Math.max(0, (d.t - i * 0.04) / 0.32));
        const ends = [[-3 * d.face, 7], [2 * d.face, 5], [0, 0]];
        for (let i = 0; i < 3; i++) {
          const p = fall(i);
          const drop = ends[i][1] * p * p;
          const slide = ends[i][0] * p;
          part(i * 4, 4, Math.round(d.x + slide), Math.round(d.y + i * 4 + drop));
        }
        if (d.t > 0.32 && !d.puffed) {
          d.puffed = true;
          for (let k = 0; k < 6; k++) this.particles.push({ x: d.x + Math.random() * S, y: d.y + S - 1, vx: (Math.random() - 0.5) * 18, vy: -6 - Math.random() * 8, color: '#9a8f7a', t: 0, life: 0.4, size: 1 });
        }
      } else if (d.style === 'spiral') {
        // the bat tumbles, spinning smaller as it drops, and is gone in a puff
        const p = d.t / 0.55;
        ctx.save();
        ctx.globalAlpha = 1 - p * 0.6;
        ctx.translate(d.x + S / 2 + Math.sin(p * 9) * 2, d.y + S / 2 + p * p * 8);
        ctx.rotate(p * Math.PI * 3 * d.face);
        const sc = 1 - p * 0.75;
        ctx.scale(sc * (d.face < 0 ? -1 : 1), sc);
        ctx.drawImage(img, -S / 2, -S / 2);
        ctx.restore();
        if (p > 0.85 && !d.puffed) {
          d.puffed = true;
          for (let k = 0; k < 7; k++) this.particles.push({ x: d.x + S / 2, y: d.y + S / 2 + 7, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 20 - 6, color: Math.random() < 0.5 ? '#5a3a7a' : '#b07cff', t: 0, life: 0.35, size: 1 });
        }
      } else if (d.style === 'melt') {
        // the body slumps into the floor and leaves a puddle that dries away
        const p = Math.min(1, d.t / 0.5);
        const pool = d.kind === 'drowned' ? '58, 106, 122' : '74, 98, 46';
        ctx.globalAlpha = 0.55 * fade(0.6, 1.4);
        ctx.fillStyle = `rgb(${pool})`;
        ctx.beginPath();
        ctx.ellipse(d.x + S / 2, d.y + S - 1, 2 + p * 5, 1 + p * 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1 - p;
        if (p < 1) {
          const h = Math.max(1, Math.round(S * (1 - p)));
          const w = Math.round(S * (1 + p * 0.35));
          part(0, S, Math.round(d.x - (w - S) / 2), Math.round(d.y + S - h), w, h);
        }
      } else if (d.style === 'topple') {
        // it keels over sideways with a thud of dust, lies a moment, and fades
        const p = Math.min(1, d.t / 0.32);
        const ang = p * p * (Math.PI / 2) * -d.face;
        ctx.save();
        ctx.globalAlpha = fade(0.75, 1.2);
        const pivotX = d.x + (d.face < 0 ? S : 0);
        ctx.translate(pivotX, d.y + S);
        ctx.rotate(ang);
        if (d.face < 0) ctx.scale(-1, 1);
        ctx.drawImage(img, d.face < 0 ? 0 : 0, -S);
        ctx.restore();
        if (p >= 1 && !d.puffed) {
          d.puffed = true;
          this.shake = Math.max(this.shake, 1.2);
          for (let k = 0; k < 8; k++) this.particles.push({ x: d.x + (Math.random() - 0.5) * S * 1.5 + S / 2, y: d.y + S - 1, vx: (Math.random() - 0.5) * 24, vy: -4 - Math.random() * 6, color: '#8a7f6a', t: 0, life: 0.45, size: 1 });
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  private shatter(kind: EnemyKind | HTMLCanvasElement, d: Pos, face: number, power: number) {
    const px = spritePixels(kind);
    const x0 = d.x * TILE + PAD;
    const y0 = d.y * TILE + PAD;
    const cx = x0 + SPRITE_SIZE / 2;
    const cy = y0 + SPRITE_SIZE / 2;
    for (const p of px) {
      // (a busy turn breaks foes into fewer pieces)
      if (this.fx < 1 && Math.random() > Math.max(0.5, this.fx)) continue;
      const x = x0 + (face < 0 ? SPRITE_SIZE - 1 - p.x : p.x);
      const y = y0 + p.y;
      const dx = x - cx + (Math.random() - 0.5) * 2;
      const dy = y - cy - 2 + (Math.random() - 0.5) * 2;
      const v = (5 + Math.random() * 7) * power;
      this.particles.push({ x, y, vx: dx * v, vy: dy * v - 25 * power, color: p.c, t: 0, life: 0.5 + Math.random() * 0.45, size: 1, grav: 2.2 });
    }
  }

  /** Add a floating word or number. One landing on top of another waits a beat and takes the next line up (or down, at the top edge). */
  private say(f: Floater) {
    const LINE = 9;
    let dir = -1;
    for (let tries = 0; tries < 6; tries++) {
      const hit = this.floaters.some((o) => o.t < 0.4 && Math.abs(o.y - f.y) < LINE - 1 && Math.abs(o.x - f.x) < (o.text.length + f.text.length) * 4);
      if (!hit) break;
      if (f.y + dir * LINE < 9) dir = 1;
      f.y += dir * LINE;
      f.t -= 0.07;
    }
    this.floaters.push(f);
    // Never more than a board's worth of text: the oldest go first.
    if (this.floaters.length > MAX_FLOATERS) {
      this.floaters.sort((p, q) => q.t - p.t);
      this.floaters.splice(0, this.floaters.length - MAX_FLOATERS);
    }
  }

  private floater(x: number, y: number, text: string, color: string, life: number): Floater {
    return { x: x * TILE + TILE / 2, y: Math.max(14, y * TILE + 2), text, color, t: 0, life };
  }

  private burstParticles(tx: number, ty: number, color: string, n: number, speed = 1) {
    const cx = tx * TILE + TILE / 2;
    const cy = ty * TILE + TILE / 2;
    // The background ghosts throw a third as many sparks.
    if (this.quiet) n = Math.ceil(n / 3);
    else n = Math.ceil(n * this.fx);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (20 + Math.random() * 40) * speed;
      this.particles.push({
        x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20,
        color, t: 0, life: 0.35 + Math.random() * 0.35, size: Math.random() < 0.3 ? 2 : 1,
      });
    }
  }

  /** Effects that move the camera or fling things about: off on the quiet boards and with Calm motion. */
  private motion(): boolean {
    return !this.quiet && !this.calm;
  }
  /** Calm motion, read once a frame. */
  private calm = false;

  /** Light up the dark round a tile for a moment (r in board pixels, rgb as "r,g,b"). */
  private flare(tx: number, ty: number, r: number, rgb: string, life = 0.3) {
    if (this.quiet) return;
    if (this.flares.length >= MAX_FLARES) this.flares.shift();
    this.flares.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, r, rgb, t: 0, life });
  }

  /** A quick zoom toward a tile. */
  private punchAt(tx: number, ty: number, k: number) {
    if (!this.motion() || !this.shakeOn) return;
    if (k < this.punch.k) return;
    this.punch = { k, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
  }

  /** A slain foe breaks into chunks of its own colours that fall, bounce once and settle. */
  private debris(kind: EnemyKind, d: Pos, n: number) {
    if (!this.motion()) return;
    const px = spritePixels(kind);
    if (!px.length) return;
    const cx = d.x * TILE + TILE / 2;
    const cy = d.y * TILE + TILE / 2;
    for (let i = 0; i < Math.round(n); i++) {
      const c = px[Math.floor(Math.random() * px.length)];
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const v = 30 + Math.random() * 45;
      this.particles.push({
        x: cx + c.x - SPRITE_SIZE / 2, y: cy + c.y - SPRITE_SIZE / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10,
        color: c.c, t: 0, life: 0.8 + Math.random() * 0.5, size: 2, grav: 2.2, floor: cy + 4 + Math.random() * 5,
      });
    }
  }

  /** A bolt of lightning between two tiles (from can be off the board, for bolts out of the sky). */
  private bolt(from: Pos, to: Pos) {
    if (this.quiet) {
      this.lines.push({ from, to, t: 0, life: 0.25, color: '#9fe8ff' });
      return;
    }
    if (this.bolts.length >= MAX_BOLTS) this.bolts.shift();
    // Static Coil: each coil braids another strand into every bolt.
    const coil = this.game?.r('coil') ?? 0;
    const wait = this.boltDelay;
    const b: Bolt = { x1: from.x * TILE + TILE / 2, y1: from.y * TILE + TILE / 2, x2: to.x * TILE + TILE / 2, y2: to.y * TILE + TILE / 2, t: -wait, life: 0.32, pts: [], fork: [], next: 0, k: this.fx, strands: 1 + Math.min(2, coil), extra: [] };
    this.forkBolt(b);
    this.bolts.push(b);
    this.flare(to.x, to.y, 34 + coil * 6, '160,220,255', 0.35);
    this.flares[this.flares.length - 1].t = -wait;
    // white-hot sparks where it strikes
    const sx = b.x2, sy = b.y2;
    for (let i = 0; i < Math.ceil(7 * this.fx); i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 40 + Math.random() * 50;
      this.particles.push({ x: sx, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 15, color: i % 3 ? '#bff2ff' : coil ? '#fff6a0' : '#ffffff', t: 0, life: 0.25 + Math.random() * 0.2, size: Math.random() < 0.4 + coil * 0.15 ? 2 : 1, wait });
    }
    if (from.y < to.y - 1 && from.x === to.x) this.impacts.push({ x: to.x, y: to.y, t: -wait, life: 0.3, color: '#bff2ff', r: 14 });
  }

  /** A fresh jagged path for a bolt, and one short branch off it. */
  private forkBolt(b: Bolt) {
    const dx = b.x2 - b.x1, dy = b.y2 - b.y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const segs = Math.max(3, Math.min(9, Math.round(len / 9)));
    const amp = Math.min(9, len * 0.2);
    b.pts = [b.x1, b.y1];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const off = (Math.random() - 0.5) * 2 * amp * Math.sin(t * Math.PI);
      b.pts.push(b.x1 + dx * t + nx * off, b.y1 + dy * t + ny * off);
    }
    b.pts.push(b.x2, b.y2);
    const at = 1 + Math.floor(Math.random() * Math.max(1, segs - 2));
    let bx = b.pts[at * 2], by = b.pts[at * 2 + 1];
    const ang = Math.atan2(dy, dx) + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5);
    b.fork = [bx, by];
    for (let i = 0; i < 3; i++) {
      bx += Math.cos(ang + (Math.random() - 0.5) * 0.8) * len * 0.1;
      by += Math.sin(ang + (Math.random() - 0.5) * 0.8) * len * 0.1;
      b.fork.push(bx, by);
    }
    // braided strands that twist round the main one
    b.extra = [];
    for (let s = 1; s < b.strands; s++) {
      const pts = [b.x1, b.y1];
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const off = (i % 2 ? 1 : -1) * (s % 2 ? 1 : -1) * (2 + Math.random() * 3) * Math.sin(t * Math.PI);
        pts.push(b.pts[i * 2] + nx * off, b.pts[i * 2 + 1] + ny * off);
      }
      pts.push(b.x2, b.y2);
      b.extra.push(pts);
    }
  }

  private drawBolts(dt: number) {
    if (!this.bolts.length) return;
    const ctx = this.ctx;
    const crackle = this.motion();
    this.bolts = this.bolts.filter((b) => (b.t += dt) < b.life);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const b of this.bolts) {
      if (b.t < 0) continue;
      if (crackle && b.t >= b.next) {
        this.forkBolt(b);
        b.next = b.t + 0.05;
      }
      const p = b.t / b.life;
      // full strength for the first blink, then it flickers out
      const a = p < 0.2 ? 1 : (1 - p) * (crackle ? 0.65 + 0.35 * Math.random() : 1);
      const path = (pts: number[]) => {
        ctx.beginPath();
        ctx.moveTo(pts[0], pts[1]);
        for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
        ctx.stroke();
      };
      // (on a busy turn, a chain of many bolts, each glows less, so the board stays readable)
      for (const [w, color, k] of [[5, '90,170,255', 0.22 * b.k], [2.2, '159,232,255', 0.45 + 0.4 * b.k], [1, '255,255,255', 1]] as const) {
        ctx.lineWidth = w;
        ctx.strokeStyle = `rgba(${color},${a * k})`;
        path(b.pts);
        if (w < 5 && b.k >= 1) {
          ctx.lineWidth = Math.max(1, w * 0.6);
          path(b.fork);
        }
        if (w < 5) {
          ctx.lineWidth = Math.max(1, w * 0.5);
          for (const e of b.extra) path(e);
        }
      }
    }
    ctx.restore();
  }

  /** Each path relic's own moment when it goes off (see the 'pathfx' event). */
  private pathFx(ev: Extract<GameEvent, { t: 'pathfx' }>, busy: boolean) {
    const g = this.game;
    if (!g || this.quiet) return;
    const { x, y } = ev;
    const cx = x * TILE + TILE / 2;
    const cy = y * TILE + TILE / 2;
    const hero = g.player;
    const hx = hero.x * TILE + TILE / 2;
    const hy = hero.y * TILE + TILE / 2;
    const move = this.motion();
    const ring = (r: number, color: string, life = 0.35, delay = 0, at: Pos = { x, y }) => this.impacts.push({ x: at.x, y: at.y, t: -delay, life, color, r });
    const spray = (n: number, colors: string[], speed: number, opts: Partial<Particle> = {}) => {
      for (let i = 0; i < Math.ceil(n * this.fx); i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.5 + Math.random() * 0.7);
        this.particles.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: colors[i % colors.length], t: 0, life: 0.4 + Math.random() * 0.3, size: Math.random() < 0.5 ? 2 : 1, ...opts });
      }
    };
    // a lit fuse: sparks that wake one after another along a line
    const fuse = (from: Pos, to: Pos, colors: string[], dur: number, delay = 0, n = 10) => {
      const x0 = from.x * TILE + TILE / 2, y0 = from.y * TILE + TILE / 2 + 4;
      const x1 = to.x * TILE + TILE / 2, y1 = to.y * TILE + TILE / 2 + 4;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        this.particles.push({ x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, vx: (Math.random() - 0.5) * 10, vy: -12 - Math.random() * 14, color: colors[i % colors.length], t: 0, life: 0.32, size: i % 3 ? 1 : 2, grav: -0.2, wait: delay + k * dur });
      }
    };
    const frost = (tx: number, ty: number, delay = 0, life = 1.3) => {
      if (tx < 0 || ty < 0 || g.isWall(tx, ty)) return;
      this.marks.push({ kind: 'frost', x: tx, y: ty, t: -delay, life });
    };
    const foeAt = (tx: number, ty: number) => g.enemies.find((e) => !e.dead && !e.ally && e.x === tx && e.y === ty);
    const stoke = (id: number | undefined, delay = 0) => {
      if (id === undefined) return;
      this.later(delay, () => this.stoke.set(id, 0.55));
    };
    switch (ev.id) {
      case 'rod': {
        // Lightning Rod: a rod of silver rises over the hero and the sky answers: the bolt falls on whoever struck
        const from = ev.from ?? hero;
        this.marks.push({ kind: 'rod', x: from.x, y: from.y, t: 0, life: 0.55 });
        this.bolt({ x, y: y - 3 }, { x, y });
        this.flare(from.x, from.y, 22, '200,230,255', 0.3);
        break;
      }
      case 'maul':
        // Thunder Maul: a hammer of thunder drops on the foe; when it lands the bolts strike and the floor jumps
        this.marks.push({ kind: 'hammer', x, y, t: 0, life: 0.65 });
        this.boltDelay = MAUL_HIT;
        this.later(MAUL_HIT, () => {
          this.flare(x, y, 72, '170,220,255', 0.5);
          ring(TILE * 2.4, '#bff2ff', 0.45);
          ring(TILE * 1.4, '#ffffff', 0.35, 0.05);
          this.shake = Math.max(this.shake, 5);
          if (!busy) this.punchAt(x, y, 0.06);
          if (this.motion()) for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2;
            this.particles.push({ x: cx, y: cy + 5, vx: Math.cos(a) * 70, vy: Math.sin(a) * 30 - 6, color: i % 3 ? '#9a8f7a' : '#bff2ff', t: 0, life: 0.45, size: 2, grav: 0.6 });
          }
        });
        break;
      case 'jar': {
        // Leyden Jar: the sparks at your feet leap into the foe, harder the more were stored
        const k = Math.min(1, (ev.n ?? 1) / 9);
        this.flare(hero.x, hero.y, 20 + 16 * k, '170,225,255', 0.25);
        this.flare(x, y, 26 + 30 * k, '150,215,255', 0.4);
        ring(TILE * (0.6 + 0.7 * k), '#bff2ff', 0.3);
        spray(6 + 8 * k, ['#ffffff', '#bff2ff', '#f6c64e'], 70, { grav: 0.3, life: 0.3 });
        break;
      }
      case 'stormglass':
        // Stormglass: the charge bursts out of the foe under your blow, like glass breaking
        this.flare(x, y, busy ? 30 : 48, '190,160,255', 0.45);
        ring(TILE * 0.9, '#d8c8ff', 0.3);
        spray(busy ? 5 : 12, ['#ffffff', '#d8c8ff', '#9a7be0', '#bff2ff'], 85, { grav: 0.5, life: 0.4 });
        if (!busy) this.hitStop = Math.max(this.hitStop, 0.04);
        break;
      case 'rime': {
        // Rime Cloak: the cold runs back along the blow and ices over whoever struck
        const from = ev.from ?? hero;
        ring(10, '#dff6ff', 0.3, 0, from);
        fuse(from, { x, y }, ['#ffffff', '#cfefff', '#7fd0f0'], 0.14, 0, 8);
        frost(x, y, 0.12, 1.1);
        this.later(0.14, () => {
          this.flare(x, y, 26, '170,230,255', 0.4);
          this.burstParticles(x, y, '#e8fbff', busy ? 3 : 7, 0.6);
        });
        break;
      }
      case 'kindling': {
        // Kindling: the blow feeds the fire: it roars up tall and white-hot for a moment
        stoke(g.enemies.find((e) => e.x === x && e.y === y)?.id);
        if (move) for (let i = 0; i < Math.ceil(12 * this.fx); i++) this.particles.push({ x: cx - 5 + Math.random() * 10, y: cy + 4, vx: (Math.random() - 0.5) * 16, vy: -55 - Math.random() * 45, color: ['#ffffff', '#fff2c0', '#ffd36a', '#ff8a2a'][i % 4], t: 0, life: 0.45, size: Math.random() < 0.5 ? 2 : 1, grav: -0.2 });
        if (!busy) this.flare(x, y, 34, '255,170,70', 0.4);
        break;
      }
      case 'trail': {
        // Ember Trail: the foe you walked away from treads in your burning prints; the fire runs up to it
        const from = ev.from ?? { x, y };
        if (!this.marks.some((m) => m.kind === 'ember' && m.x === from.x && m.y === from.y)) this.marks.push({ kind: 'ember', x: from.x, y: from.y, t: 0, life: 1.6 });
        fuse(from, { x, y }, ['#ffd36a', '#ff8a2a'], 0.16, 0, 7);
        stoke(foeAt(x, y)?.id, 0.16);
        this.later(0.16, () => this.flare(x, y, 26, '255,130,40', 0.35));
        break;
      }
      case 'phoenix': {
        // Phoenix Feather: a firebird rises out of the hero and fire runs out to every foe on the floor
        this.marks.push({ kind: 'phoenix', x, y, t: 0, life: 1.4 });
        this.flare(x, y, 100, '255,140,50', 1.1);
        ring(TILE * 3, '#ff8a2a', 0.6);
        const foes = g.enemies.filter((e) => !e.dead && !e.ally).slice(0, 8);
        for (const e of foes) {
          fuse({ x, y }, e, ['#fff2c0', '#ffd36a', '#ff8a2a', '#ff5a2a'], 0.3, 0.25, 9);
          stoke(e.id, 0.55);
          this.later(0.55, () => this.flare(e.x, e.y, 22, '255,120,40', 0.4));
        }
        break;
      }
      case 'nova':
        // Winter's Breath: the death lets out one cold breath; frost creeps over the tiles round it
        if (move) for (let i = 0; i < Math.ceil(12 * this.fx); i++) {
          const a = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
          const v = 26 + Math.random() * 18;
          this.particles.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, color: i % 3 ? '#dff6ff' : '#a8e4ff', t: 0, life: 0.7, size: 3, grav: -0.05 });
        }
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) frost(x + dx, y + dy, (Math.abs(dx) + Math.abs(dy)) * 0.06);
        if (!busy) this.flare(x, y, 34, '170,230,255', 0.5);
        break;
      case 'still':
        // Stillness Rune: you hold still and a snowflake rune opens under you; frost crawls out to your four sides
        this.marks.push({ kind: 'snowrune', x, y, t: 0, life: 1.1 });
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          frost(x + dx, y + dy, 0.15);
          if (move) for (let i = 0; i < 4; i++) this.particles.push({ x: cx + dx * 4 * i, y: cy + 4 + dy * 4 * i, vx: dx * 20, vy: dy * 20, color: i % 2 ? '#cfefff' : '#ffffff', t: 0, life: 0.25, size: 1, grav: 0, wait: i * 0.04 });
        }
        this.flare(x, y, 30, '160,220,255', 0.6);
        break;
      case 'winter': {
        // Heart of Winter: the frozen foe bursts like a cut gem and its shards fly into everyone within two tiles
        this.marks.push({ kind: 'diamond', x, y, t: 0, life: 0.5 });
        this.flare(x, y, 60, '170,230,255', 0.5);
        spray(8, ['#ffffff', '#cfefff'], 60, { grav: 0.4, life: 0.35 });
        for (const e of g.enemies) {
          if (e.ally || (e.x === x && e.y === y) || Math.max(Math.abs(e.x - x), Math.abs(e.y - y)) > 2) continue;
          const tx = e.x * TILE + TILE / 2, ty = e.y * TILE + TILE / 2;
          for (let i = 0; i < 3; i++) this.particles.push({ x: cx, y: cy, vx: (tx - cx) / 0.16 + (Math.random() - 0.5) * 20, vy: (ty - cy) / 0.16 + (Math.random() - 0.5) * 20, color: i ? '#cfefff' : '#ffffff', t: 0, life: 0.16, size: 2, grav: 0, wait: i * 0.02 });
          this.later(0.16, () => {
            this.burstParticles(e.x, e.y, '#e8fbff', 5, 0.6);
            frost(e.x, e.y, 0, 0.9);
          });
        }
        break;
      }
      case 'thirst': {
        // Crimson Thirst: a bat's wings open on the hero and the blood arcs back from the foe
        this.marks.push({ kind: 'bat', x: hero.x, y: hero.y, t: 0, life: 0.7 });
        const mx = (cx + hx) / 2, my = Math.min(cy, hy) - TILE * 0.9;
        for (let i = 0; i < 12; i++) {
          const k = i / 11;
          const px = (1 - k) * (1 - k) * cx + 2 * (1 - k) * k * mx + k * k * hx;
          const py = (1 - k) * (1 - k) * cy + 2 * (1 - k) * k * my + k * k * hy;
          this.particles.push({ x: px, y: py, vx: 0, vy: 6, color: i % 3 ? '#d23a46' : '#ff7a85', t: 0, life: 0.18, size: 2, grav: 0, wait: k * 0.22 });
        }
        this.later(0.22, () => this.flare(hero.x, hero.y, 24, '230,50,70', 0.35));
        break;
      }
      case 'spite': {
        // Spite: everything you took comes back in one red blow
        const big = Math.min(1, (ev.n ?? 0) / Math.max(1, hero.maxHp / 2));
        const ang = Math.atan2(y - hero.y, x - hero.x);
        this.slashes.push({ x, y, ang, t: 0, crit: true, color: '#ff3b4a' });
        this.flare(x, y, 40 + big * 40, '255,40,60', 0.45);
        ring(14 + big * 14, '#ff3b4a', 0.35);
        ring(8 + big * 8, '#ffd0d5', 0.25, 0.04);
        this.shake = Math.max(this.shake, 3 + big * 3);
        this.hitStop = Math.max(this.hitStop, 0.06 + big * 0.04);
        if (!busy) this.punchAt(x, y, 0.04 + big * 0.05);
        if (move) for (let i = 0; i < 14; i++) {
          const a = ang + (Math.random() - 0.5) * 1.2;
          const v = 60 + Math.random() * 80;
          this.particles.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: i % 3 ? '#d23a46' : '#2a0610', t: 0, life: 0.45, size: 2, grav: 0.5 });
        }
        break;
      }
      case 'rose':
        if ((ev.n ?? 0) > 0) {
          // Crimson Rose: spilled-over healing gathers as petals and thickens the shield
          if (move) for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            this.particles.push({ x: cx + Math.cos(a) * 16, y: cy + Math.sin(a) * 16, vx: -Math.cos(a) * 34 - Math.sin(a) * 20, vy: -Math.sin(a) * 34 + Math.cos(a) * 20, color: i % 2 ? '#ff6b7d' : '#b3242f', t: 0, life: 0.45, size: 2, grav: 0, wait: i * 0.02 });
          }
          this.flare(x, y, 24, '230,60,80', 0.4);
        } else {
          // the shield takes the blow: petals are knocked off and flutter to the floor
          const lost = Math.max(1, Math.ceil((8 * -(ev.n ?? 0)) / Math.max(1, g.bloodShieldCap())));
          for (let i = 0; i < Math.min(8, lost) + 2; i++) {
            const a = Math.random() * Math.PI * 2;
            this.particles.push({ x: cx + Math.cos(a) * 10, y: cy + 1 + Math.sin(a) * 6, vx: Math.cos(a) * 30, vy: -20 - Math.random() * 20, color: ['#9e1b2c', '#e0435a', '#ff9aaa'][i % 3], t: 0, life: 0.8 + Math.random() * 0.3, size: 2, grav: 0.35, floor: cy + 7 });
          }
          ring(12, '#ff6b7d', 0.3);
          this.flare(x, y, 28, '255,70,90', 0.3);
        }
        break;
      case 'sigil':
        // Barrow Sigil: a rune burns on the floor and a gravestone heaves up before the dead climb out
        this.marks.push({ kind: 'rune', x, y, t: 0, life: 1.2 });
        this.marks.push({ kind: 'grave', x, y, t: 0, life: 0.9 });
        this.flare(x, y, 36, '130,230,140', 0.6);
        break;
      case 'hex': {
        // Hex Doll: the curse takes hold: pins drive in from four sides
        const id = g.enemies.find((e) => e.x === x && e.y === y)?.id;
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
          this.particles.push({ x: cx + Math.cos(a) * 14, y: cy + Math.sin(a) * 14, vx: -Math.cos(a) * 60, vy: -Math.sin(a) * 60, color: '#e0c4ff', t: 0, life: 0.18, size: 1, grav: 0 });
        }
        if (id !== undefined) this.later(0.16, () => this.jabs.set(id, 0.15));
        ring(9, '#c38cff', 0.3, 0.12);
        if (!busy) this.flare(x, y, 20, '190,120,255', 0.35);
        break;
      }
    }
  }

  /** Legion Banner: the hero carries a war standard, a red flag trimmed in gold that waves over their head. */
  private drawStandard(ax: number, ay: number) {
    const ctx = this.ctx;
    const px = Math.round(ax - SPRITE_SIZE / 2) - 1;
    const top = Math.round(ay - SPRITE_SIZE - 9);
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(px, top, 1, ay - 2 - top);
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(px - 1, top - 1, 3, 1);
    const pulse = this.bannerPulse > 0 ? this.bannerPulse / 0.6 : 0;
    const move = this.motion();
    for (let i = 0; i < 8; i++) {
      const wave = move ? Math.round(Math.sin(this.time * 6 - i * 0.8) * (i / 8) * 1.5) : 0;
      const fx = px + 1 + i;
      const h = 6 - Math.floor(i / 4);
      ctx.fillStyle = i % 2 ? '#a3182a' : '#c2203a';
      ctx.fillRect(fx, top + wave, 1, h);
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(fx, top + wave, 1, 1);
      if (i === 7) ctx.fillRect(fx, top + wave + 1, 1, h - 1);
    }
    if (pulse > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,120,90,${pulse * 0.6})`;
      ctx.fillRect(px - 1, top - 2, 11, 9);
      ctx.restore();
    }
  }

  /** Run something a moment from now (the maul landing, a fuse reaching its foe). Display only. */
  private later(wait: number, fn: () => void) {
    if (wait <= 0) fn();
    else this.pending.push({ t: wait, fn });
  }

  /** Marks on the floor for a moment: burning prints, runes, frost, a falling hammer, the firebird. */
  private drawMarks(dt: number) {
    if (!this.marks.length) return;
    const ctx = this.ctx;
    this.marks = this.marks.filter((m) => (m.t += dt) < m.life);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const move = this.motion();
    for (const m of this.marks) {
      if (m.t < 0) continue;
      const p = m.t / m.life;
      const cx = m.x * TILE + TILE / 2;
      const cy = m.y * TILE + TILE / 2;
      const fade = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
      switch (m.kind) {
        case 'ember': {
          // two small burning prints
          const a = (1 - p) * (0.75 + (move ? 0.25 * Math.sin(this.time * 20 + m.x) : 0));
          for (const [ox, oy] of [[-3, -1], [2, 3]]) {
            ctx.fillStyle = `rgba(255,120,40,${a * 0.5})`;
            ctx.fillRect(cx + ox - 1, cy + oy - 1, 4, 5);
            ctx.fillStyle = `rgba(255,220,130,${a})`;
            ctx.fillRect(cx + ox, cy + oy, 2, 3);
          }
          if (move && Math.random() < 0.15) this.particles.push({ x: cx - 3 + Math.random() * 6, y: cy + 2, vx: 0, vy: -16, color: '#ff8a2a', t: 0, life: 0.4, size: 1, grav: -0.2 });
          break;
        }
        case 'rune': {
          // a green ring with four marks, turning slowly as it fades
          const spin = move ? m.t * 1.5 : 0;
          ctx.strokeStyle = `rgba(126,224,129,${fade * 0.9})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(cx, cy + 3, 9, 5, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = `rgba(200,255,200,${fade})`;
          for (let i = 0; i < 4; i++) {
            const ang = spin + (i / 4) * Math.PI * 2;
            ctx.fillRect(Math.round(cx + Math.cos(ang) * 9) - 1, Math.round(cy + 3 + Math.sin(ang) * 5) - 1, 2, 2);
          }
          break;
        }
        case 'frost': {
          // the tile glazes over: a pale sheet with ice crystals at its corners
          const a = Math.min(1, m.t / 0.12) * (1 - p) ** 0.7;
          ctx.fillStyle = `rgba(120,200,255,${a * 0.22})`;
          ctx.fillRect(m.x * TILE + 1, m.y * TILE + 1, TILE - 2, TILE - 2);
          ctx.fillStyle = `rgba(230,250,255,${a * 0.9})`;
          const s = (m.x * 7 + m.y * 3) % 4;
          for (const [ox, oy] of [[3, 3], [TILE - 5, 4], [4, TILE - 5], [TILE - 6, TILE - 4]].slice(s % 2, s % 2 + 3)) {
            const bx = m.x * TILE + ox, by = m.y * TILE + oy;
            ctx.fillRect(bx - 1, by, 3, 1);
            ctx.fillRect(bx, by - 1, 1, 3);
          }
          break;
        }
        case 'snowrune': {
          // a six-armed snowflake opens under the hero's feet
          const grow = Math.min(1, m.t / 0.2);
          const r = 3 + grow * 8;
          const spin = move ? m.t * 0.8 : 0;
          ctx.strokeStyle = `rgba(170,230,255,${fade})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = spin + (i / 6) * Math.PI * 2;
            const ex = cx + Math.cos(a) * r, ey = cy + 4 + Math.sin(a) * r * 0.55;
            ctx.moveTo(cx, cy + 4);
            ctx.lineTo(ex, ey);
            const bx = cx + Math.cos(a) * r * 0.6, by = cy + 4 + Math.sin(a) * r * 0.6 * 0.55;
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(a + 0.9) * 3, by + Math.sin(a + 0.9) * 2);
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(a - 0.9) * 3, by + Math.sin(a - 0.9) * 2);
          }
          ctx.stroke();
          break;
        }
        case 'grave': {
          // a gravestone heaves up out of the floor, then crumbles away
          const rise = Math.min(1, m.t / 0.25);
          const a = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
          ctx.globalCompositeOperation = 'source-over';
          const h = Math.round(10 * rise);
          const top = cy + 6 - h;
          ctx.fillStyle = `rgba(122,132,120,${a})`;
          ctx.fillRect(cx - 4, top + 2, 8, h - 2);
          ctx.fillRect(cx - 3, top + 1, 6, 1);
          ctx.fillRect(cx - 2, top, 4, 1);
          ctx.fillStyle = `rgba(70,78,72,${a})`;
          if (h > 6) {
            ctx.fillRect(cx - 1, top + 3, 2, 5);
            ctx.fillRect(cx - 2, top + 4, 4, 1);
          }
          ctx.fillStyle = `rgba(160,200,150,${a * 0.6})`;
          ctx.fillRect(cx - 4, top + 2, 1, Math.max(0, h - 2));
          if (move && p > 0.7 && Math.random() < 0.5) this.particles.push({ x: cx - 4 + Math.random() * 8, y: top + Math.random() * h, vx: (Math.random() - 0.5) * 20, vy: -10, color: '#7a8478', t: 0, life: 0.35, size: 1, grav: 0.8 });
          ctx.globalCompositeOperation = 'lighter';
          break;
        }
        case 'diamond': {
          // the frozen foe breaks like a cut gem: a white diamond flashes out and is gone
          const r = 4 + p * 22;
          ctx.strokeStyle = `rgba(230,250,255,${1 - p})`;
          ctx.lineWidth = 2 - p;
          ctx.beginPath();
          ctx.moveTo(cx, cy - r);
          ctx.lineTo(cx + r * 0.8, cy);
          ctx.lineTo(cx, cy + r);
          ctx.lineTo(cx - r * 0.8, cy);
          ctx.closePath();
          ctx.stroke();
          ctx.fillStyle = `rgba(200,240,255,${(1 - p) * 0.35})`;
          ctx.fill();
          break;
        }
        case 'hammer': {
          // a hammer of thunder drops out of the dark onto the foe, then sits there as the thunder rolls
          const drop = Math.min(1, m.t / MAUL_HIT);
          const hy = cy - 6 - (1 - drop * drop) * TILE * 2.4;
          const a = m.t < MAUL_HIT ? 1 : Math.max(0, 1 - (m.t - MAUL_HIT) / (m.life - MAUL_HIT));
          const tilt = -0.9 * (1 - drop);
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = a;
          ctx.translate(Math.round(cx), Math.round(hy));
          ctx.rotate(tilt);
          ctx.fillStyle = '#1a1420';
          ctx.fillRect(-2, -16, 4, 13);
          ctx.fillRect(-8, -5, 16, 10);
          ctx.fillStyle = '#9a6a3a';
          ctx.fillRect(-1, -15, 2, 11);
          ctx.fillStyle = '#8fb8d8';
          ctx.fillRect(-7, -4, 14, 8);
          ctx.fillStyle = '#e8f8ff';
          ctx.fillRect(-7, -4, 14, 2);
          ctx.fillRect(-7, -4, 2, 8);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-1, -2, 2, 4);
          ctx.restore();
          if (drop < 1 && move) this.particles.push({ x: cx + (Math.random() - 0.5) * 10, y: hy - 4, vx: 0, vy: -20, color: '#bff2ff', t: 0, life: 0.15, size: 1, grav: 0 });
          break;
        }
        case 'rod': {
          // the Lightning Rod: a silver rod lifts over the hero's head and a white spark sits on its tip
          const up = Math.min(1, m.t / 0.08);
          const top = cy - TILE / 2 - 4 - up * 10;
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = `rgba(26,20,32,${fade})`;
          ctx.fillRect(cx + 4, top, 4, cy - TILE / 2 + 4 - top);
          ctx.fillStyle = `rgba(200,220,240,${fade})`;
          ctx.fillRect(cx + 5, top + 1, 2, cy - TILE / 2 + 2 - top);
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = `rgba(255,255,255,${fade})`;
          ctx.fillRect(cx + 4, top - 2, 4, 4);
          const glint = move ? 0.5 + 0.5 * Math.sin(this.time * 60) : 1;
          ctx.fillStyle = `rgba(190,240,255,${fade * glint})`;
          ctx.fillRect(cx, top - 1, 12, 2);
          ctx.fillRect(cx + 5, top - 6, 2, 12);
          break;
        }
        case 'phoenix': {
          // a firebird climbs out of the flames, wings beating
          const up = move ? Math.floor(m.t * 10) % 2 === 0 : true;
          const bird = up ? PHOENIX_UP : PHOENIX_DOWN;
          const C = 3;
          const bx = Math.round(cx - (13 * C) / 2);
          const by = Math.round(cy - 16 - m.t * 34);
          const a = fade;
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = a;
          // a dark edge first, so the bird reads even against the fire behind it
          ctx.fillStyle = '#2a0a06';
          for (let r = 0; r < bird.length; r++) for (let c = 0; c < bird[r].length; c++) if (bird[r][c] !== '.') ctx.fillRect(bx + c * C - 1, by + r * C - 1, C + 2, C + 2);
          for (let r = 0; r < bird.length; r++) {
            for (let c = 0; c < bird[r].length; c++) {
              const ch = bird[r][c];
              if (ch === '.') continue;
              const tip = Math.abs(c - 6) / 6;
              ctx.fillStyle = ch === '#' ? '#fff2c0' : tip > 0.7 ? '#ff5a2a' : tip > 0.35 ? '#ff8a2a' : '#ffd36a';
              ctx.fillRect(bx + c * C, by + r * C, C, C);
            }
          }
          ctx.restore();
          if (move && Math.random() < 0.7) this.particles.push({ x: cx + (Math.random() - 0.5) * 24, y: by + 18, vx: (Math.random() - 0.5) * 10, vy: 14, color: Math.random() < 0.5 ? '#ffd36a' : '#ff8a2a', t: 0, life: 0.45, size: Math.random() < 0.3 ? 2 : 1, grav: -0.1 });
          break;
        }
        case 'bat': {
          // Crimson Thirst: a bat's wings open behind the hero and beat once
          const open = Math.min(1, m.t / 0.12);
          const flap = move ? Math.sin(m.t * 18) * 2 : 0;
          const a = fade * 0.95;
          ctx.globalCompositeOperation = 'source-over';
          for (const side of [-1, 1]) {
            for (let i = 0; i < 8; i++) {
              const wx = cx + side * (3 + i * open);
              const wy = cy - 6 - flap + Math.abs(i - 3) * 0.6;
              const h = i % 3 === 2 ? 3 : 5;
              ctx.fillStyle = i === 7 || i % 3 === 2 ? `rgba(60,10,20,${a})` : `rgba(130,20,40,${a})`;
              ctx.fillRect(Math.round(wx), Math.round(wy), 1, h - (i === 7 ? 2 : 0));
            }
          }
          ctx.globalCompositeOperation = 'lighter';
          break;
        }
      }
    }
    ctx.restore();
  }

  /** The gold column of light over the stairs as they open. */
  private drawBeams(dt: number) {
    if (!this.beams.length) return;
    const ctx = this.ctx;
    const LIFE = 1.3;
    this.beams = this.beams.filter((b) => (b.t += dt) < LIFE);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.beams) {
      const p = b.t / LIFE;
      const rise = Math.min(1, b.t / 0.25);
      const a = (p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85) * 0.55;
      const cx = b.x * TILE + TILE / 2;
      const top = b.y * TILE + TILE - rise * TILE * 4;
      const w = TILE * (0.9 - p * 0.4);
      const g2 = ctx.createLinearGradient(0, b.y * TILE + TILE, 0, top);
      g2.addColorStop(0, `rgba(255,220,130,${a})`);
      g2.addColorStop(1, 'rgba(255,220,130,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(cx - w / 2, top, w, b.y * TILE + TILE - top);
      ctx.fillStyle = `rgba(255,250,220,${a * 0.9})`;
      ctx.fillRect(cx - 1, top, 2, b.y * TILE + TILE - top);
      if (this.motion() && Math.random() < dt * 30) {
        this.particles.push({ x: cx + (Math.random() - 0.5) * w, y: b.y * TILE + TILE - 2, vx: 0, vy: -30 - Math.random() * 30, color: Math.random() < 0.5 ? '#ffe9a8' : '#f2c14e', t: 0, life: 0.6, size: 1, grav: -0.2 });
      }
    }
    ctx.restore();
  }

  /** Board-edge glows: the combo's colour as a chain climbs, and a heartbeat when health runs low. */
  private drawEdgeGlows(g: Game, dt: number) {
    if (this.quiet) return;
    const ctx = this.ctx;
    const edge = (rgb: string, a: number, reach: number) => {
      const v = ctx.createRadialGradient(BOARD_W / 2, BOARD_H / 2, BOARD_W * reach, BOARD_W / 2, BOARD_H / 2, BOARD_W * 0.75);
      v.addColorStop(0, `rgba(${rgb},0)`);
      v.addColorStop(1, `rgba(${rgb},${a})`);
      ctx.fillStyle = v;
      ctx.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
    };
    this.comboGlow.t += dt;
    if (this.comboGlow.t < 0.6) {
      const c = this.comboGlow.color;
      const rgb = `${parseInt(c.slice(1, 3), 16)},${parseInt(c.slice(3, 5), 16)},${parseInt(c.slice(5, 7), 16)}`;
      edge(rgb, 0.4 * (1 - this.comboGlow.t / 0.6), 0.42);
    }
    const p = g.player;
    if (g.phase === 'play' && p.hp > 0 && p.hp * 4 <= p.maxHp) {
      // a double beat, about seventy a minute; held still with Calm motion
      const t = this.time % 0.85;
      const beat = this.motion() ? Math.max(Math.exp(-((t / 0.06) ** 2)), 0.7 * Math.exp(-(((t - 0.2) / 0.06) ** 2))) : 0.4;
      edge('200,20,40', 0.16 + 0.24 * beat, 0.46 - beat * 0.04);
    }
  }

  // ---------- frame ----------

  frame(realDt: number) {
    const g = this.game;
    if (!g) return;
    // The first frame can report a slightly negative time; never run the clock backwards.
    realDt = Math.max(0, realDt);
    this.calm = calmMotion();
    // Hit-stop: the world holds still for a beat on big hits; after a boss falls, it runs slow for a moment.
    const dt = this.hitStop > 0 ? 0 : this.slowmo > 0 ? realDt * 0.3 : realDt;
    if (this.hitStop <= 0) this.slowmo = Math.max(0, this.slowmo - realDt);
    this.hitStop = Math.max(0, this.hitStop - realDt);
    this.time += dt;
    const bgKey = `${g.seed}:${g.lookFloor}:${g.terrain}:${this.bgEpoch}:${this.contrast}:${theme().id}`;
    if (this.bgKey !== bgKey) {
      this.bg = this.buildBackground(g);
      // (a theme that rebuilds the board in its own materials needs no grade)
      if (this.contrast || !hasBoardArt(theme().id)) gradeGround(this.bg);
      this.bgKey = bgKey;
    }

    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = boardBack();
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);

    this.shake = Math.min(SHAKE_MAX, Math.max(0, this.shake - dt * 30));
    if (this.shake > 0 && !this.quiet && this.shakeOn) {
      ctx.translate(Math.round((Math.random() - 0.5) * this.shake), Math.round((Math.random() - 0.5) * this.shake));
    }
    // The camera punches in toward a big moment and eases back (it peaks while the world holds still).
    this.punch.k *= Math.exp(-realDt * (this.hitStop > 0 ? 2 : 9));
    if (this.punch.k > 0.002) {
      const { k, x, y } = this.punch;
      ctx.translate(x, y);
      ctx.scale(1 + k, 1 + k);
      ctx.translate(-x, -y);
    } else this.punch.k = 0;
    this.flares = this.flares.filter((f) => (f.t += dt) < f.life);
    for (const m of [this.stoke, this.jabs]) for (const [id, t] of m) (t - dt <= 0 ? m.delete(id) : m.set(id, t - dt));
    this.bannerPulse = Math.max(0, this.bannerPulse - dt);
    if (this.pending.length) {
      const due = this.pending.filter((q) => (q.t -= dt) <= 0);
      this.pending = this.pending.filter((q) => q.t > 0);
      for (const q of due) q.fn();
    }
    // Ember Trail: every step leaves burning prints behind.
    if (g.phase === 'play' && g.r('trail') && this.heroTile && (this.heroTile.x !== g.player.x || this.heroTile.y !== g.player.y) && !this.quiet) {
      const at = this.heroTile;
      if (!g.isWall(at.x, at.y)) this.marks.push({ kind: 'ember', x: at.x, y: at.y, t: 0, life: 1.4 });
      if (this.marks.length > 40) this.marks.shift();
    }
    this.heroTile = { x: g.player.x, y: g.player.y };

    if (this.bg) ctx.drawImage(this.bg, 0, 0);
    this.hall?.tick(g, dt, this.hallFx);
    if (this.hall) {
      this.hall.drawPlanks(ctx);
      this.hall.drawFires(ctx, this.candles, this.time, this.calm);
    } else if (this.belfry) {
      this.belfry.turn(RAID_TURNS - g.turns, this.motion());
      this.belfry.tick(dt, this.bossAt(g), this.hallFx, this.motion());
      if (!this.contrast) this.belfry.drawFloor(ctx, this.calm);
      this.lampGlow();
    } else this.drawCandles();
    this.drawStairs(g);
    this.drawSpikes(g);
    this.drawZoneGround(g);
    this.drawFeature(g);
    if (g.potion) {
      // A pulsing red glow and rising motes so potions read as magic, not fruit.
      const cx = g.potion.x * TILE + TILE / 2;
      const cy = g.potion.y * TILE + TILE / 2;
      const pulse = 0.45 + 0.22 * Math.sin(this.time * 3.2);
      const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, TILE * 0.95);
      glow.addColorStop(0, `rgba(235, 60, 80, ${pulse})`);
      glow.addColorStop(1, 'rgba(235, 60, 80, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - TILE, cy - TILE, TILE * 2, TILE * 2);
      const bob = Math.round(Math.sin(this.time * 4) * 1);
      ctx.drawImage(sprites().potion.normal, g.potion.x * TILE + PAD, g.potion.y * TILE + PAD + bob);
      // bubbles inside the vial
      const b = (this.time * 1.6) % 1;
      ctx.fillStyle = 'rgba(255, 210, 215, 0.85)';
      ctx.fillRect(g.potion.x * TILE + PAD + 5, Math.round(g.potion.y * TILE + PAD + 9 - b * 3) + bob, 1, 1);
      if (Math.random() < dt * 5) {
        this.particles.push({
          x: cx - 4 + Math.random() * 8, y: cy - 1, vx: (Math.random() - 0.5) * 4, vy: -10 - Math.random() * 6,
          color: Math.random() < 0.5 ? '#ff6b78' : '#ffb3ba', t: 0, life: 0.7, size: 1,
        });
      }
    }
    this.drawSparks(g, dt);
    this.drawTelegraphs(g);
    this.updateCorpses(dt);
    this.drawDeaths(dt);

    const k = 1 - Math.exp(-dt * 22);
    const seen = new Set<number>([PLAYER_ID]);
    const ents = [...g.enemies.filter((e) => !e.dead)].sort((a, b) => a.y - b.y);
    for (const e of ents) {
      seen.add(e.id);
      const at = this.smooth(e.id, e, k);
      const come = this.hall?.coming(e.id);
      if (come?.hidden) continue;
      const d = come ? { x: at.x + come.dx, y: at.y + come.dy } : at;
      // Act II: a foe in the plague mist is hidden until you're right beside it.
      if (!e.ally && g.inMist(e.x, e.y) && Math.max(Math.abs(e.x - g.player.x), Math.abs(e.y - g.player.y)) > 1) continue;
      this.drawEnemy(g, e, d, dt);
    }
    if (g.phase !== 'dead') this.drawPet(g, k, dt);
    if (g.phase === 'dead') this.drawDying(dt);
    if (g.phase !== 'dead') {
      const pd = this.smooth(PLAYER_ID, g.player, k);
      if (this.trail === 'quicksilver') this.lastHeroImg = heroSprite(g.hero, g.relics, g.relicLog, this.outfit.look, liveHead(this.outfit.head), g.bowDown).white;
      this.drawAfterimages(dt);
      this.drawTrail(pd, dt);
      // The rogue fades when the next step will go unseen.
      const ax = pd.x * TILE + PAD + SPRITE_SIZE / 2;
      const ay = pd.y * TILE + PAD + SPRITE_SIZE;
      drawAuraFx(this.ctx, this.outfit.aura, ax, ay, SPRITE_SIZE, this.time, 'back', this.outfit.head);
      if (g.r('banner')) this.drawStandard(ax, ay);
      // Taking the stairs: the hero walks down into them and out of sight.
      const down = (g.phase === 'choose' || g.phase === 'won') && g.player.x === g.stairs.x && g.player.y === g.stairs.y && pd.x === g.player.x && pd.y === g.player.y;
      this.sink = down ? Math.min(1, this.sink + dt / 0.32) : 0;
      if (this.sink > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(g.stairs.x * TILE, g.stairs.y * TILE - TILE, TILE, TILE * 2 - 2);
        ctx.clip();
        ctx.translate(0, Math.round(this.sink * (SPRITE_SIZE + 2)));
      }
      if (this.sink < 1) this.drawSprite(PLAYER_ID, heroSprite(g.hero, g.relics, g.relicLog, this.outfit.look, liveHead(this.outfit.head), g.bowDown), pd, dt, (g.shadowReady ? 0.55 : 1) * (1 - this.sink * 0.5));
      if (this.sink > 0) ctx.restore();
      drawAuraFx(this.ctx, this.outfit.aura, ax, ay, SPRITE_SIZE, this.time, 'front', this.outfit.head);
      this.drawAura(g, pd);
      if (g.phase === 'play' && g.missileReady) this.drawMissileReady(g, pd);
    }
    if (g.reaper) seen.add(REAPER_ID);
    for (const id of [...this.disp.keys()]) if (!seen.has(id)) this.disp.delete(id);

    this.drawDice(dt);
    this.drawOrbit(g, dt);
    this.drawDarts(dt);
    this.drawFlying(dt);
    this.drawMotes(dt);
    this.drawFog();
    this.drawLighting(g);
    if (!this.contrast) this.hall?.drawBeyond(ctx, g, this.time, this.calm);
    this.belfry?.drawOver(ctx, this.bossAt(g), this.time, this.calm, this.contrast);
    this.drawIntroDark(g, realDt);
    this.drawBossFalls(realDt);
    // Blows, bolts and sparks give off their own light, so they're drawn over the dark, not under it.
    this.drawMarks(dt);
    this.drawBeams(dt);
    this.drawLines(dt);
    this.drawBolts(dt);
    this.drawImpacts(dt);
    this.drawSlashes(dt);
    this.drawRings(dt);
    this.drawParticles(dt);
    // The plague mist goes over the dark, so you can see it anywhere on the board.
    this.drawMist(g);
    this.drawDanger(g);
    // Death is drawn over the dark: nothing dims him, and he dims everything near him.
    if (g.reaper) this.drawReaper(g, g.reaper, this.smooth(REAPER_ID, g.reaper, k * 0.5), dt, g.reaperIn);
    this.drawDread(g);
    this.drawWeather(g, dt);
    this.drawFloaters(dt);
    this.drawIntroName(g);
    this.drawZoneTrans(dt);
    this.drawBanner(dt);
    this.drawDeathWash();
    this.drawSpot(g, realDt);
    this.drawReaped(g, realDt);
    this.drawEnter(g, realDt);

    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 4);
    this.healFlash = Math.max(0, this.healFlash - dt * 2);
    if (this.hurtFlash > 0) {
      const edge = ctx.createRadialGradient(BOARD_W / 2, BOARD_H / 2, BOARD_W * 0.38, BOARD_W / 2, BOARD_H / 2, BOARD_W * 0.78);
      edge.addColorStop(0, 'rgba(200, 20, 40, 0)');
      edge.addColorStop(1, `rgba(220, 20, 40, ${this.hurtFlash * 0.45})`);
      ctx.fillStyle = edge;
      ctx.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
      ctx.fillStyle = `rgba(200, 20, 40, ${this.hurtFlash * 0.06})`;
      ctx.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
    }
    this.drawEdgeGlows(g, dt);
    this.critFlash = Math.max(0, this.critFlash - dt * 5);
    if (this.critFlash > 0 && !this.quiet) {
      ctx.fillStyle = `rgba(255, 245, 220, ${this.critFlash * 0.25})`;
      ctx.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
    }
    for (const [id, t] of this.flashes) {
      if (t - dt <= 0) this.flashes.delete(id);
      else this.flashes.set(id, t - dt);
    }
  }

  private smooth(id: number, target: Pos, k: number): Pos {
    let d = this.disp.get(id);
    if (!d) {
      d = { x: target.x, y: target.y };
      this.disp.set(id, d);
    }
    if (target.x !== d.x && Math.abs(target.x - d.x) > 0.05) this.facing.set(id, target.x > d.x ? 1 : -1);
    d.x += (target.x - d.x) * k;
    d.y += (target.y - d.y) * k;
    if (Math.abs(target.x - d.x) < 0.01) d.x = target.x;
    if (Math.abs(target.y - d.y) < 0.01) d.y = target.y;
    const left = Math.max(Math.abs(target.x - d.x), Math.abs(target.y - d.y));
    const before = this.remain.get(id) ?? 0;
    if (before > 0.02 && left <= 0.02) this.landing.set(id, 0.12);
    this.remain.set(id, left);
    return d;
  }

  /** The nearest light to a point (wall candles, and for foes the hero's own light): the way away from it, and how strongly it falls (0-1). */
  private lightNear(x: number, y: number, id: number): { ux: number; uy: number; k: number } | null {
    const REACH = 72;
    let best: { ux: number; uy: number; k: number } | null = null;
    const consider = (lx: number, ly: number, power = 1) => {
      const dx = x - lx;
      const dy = y - ly;
      const dist = Math.hypot(dx, dy);
      if (dist < 3 || dist > REACH) return;
      const k = (1 - dist / REACH) * power;
      if (!best || k > best.k) best = { ux: dx / dist, uy: dy / dist, k };
    };
    for (const c of this.candles) consider(c.x + 1, c.y + 2);
    if (id !== PLAYER_ID && this.game) {
      const h = this.disp.get(PLAYER_ID) ?? this.game.player;
      consider(h.x * TILE + TILE / 2, h.y * TILE + TILE / 2, 0.8);
    }
    return best;
  }

  private drawSprite(id: number, sprite: { normal: HTMLCanvasElement; white: HTMLCanvasElement }, d: Pos, dt: number, alpha: number, bob = 0, outline = false) {
    const ctx = this.ctx;
    // The hero has poses: a stride between tiles, a swing, and a flinch.
    const hero = newLook() && id === PLAYER_ID && 'pose' in sprite ? (sprite as HeroSprite) : null;
    let swinging = false;
    if (hero) {
      this.swing += dt;
      this.ouch = Math.max(0, this.ouch - dt);
      const go = Math.min(1, this.remain.get(id) ?? 0);
      if (go > this.stepWas + 0.2) this.step ^= 1;
      this.stepWas = go;
      swinging = this.swing < SWING && this.motion();
      if (swinging) sprite = hero.pose('strike');
      else if (this.ouch > 0) sprite = hero.pose('hurt');
      else if (go > 0.02) sprite = hero.pose(go > 0.5 === (this.step === 0) ? 'a' : 'b');
    }
    let ox = 0;
    let oy = 0;
    const lunge = this.lunges.get(id);
    // Leaning into a strike: the whole body tips toward the blow, and back.
    let tilt = 0;
    if (lunge) {
      lunge.t += dt;
      const p = lunge.t / 0.14;
      if (p >= 1) this.lunges.delete(id);
      else {
        const amt = Math.sin(p * Math.PI) * 5;
        ox = lunge.dx * amt;
        oy = lunge.dy * amt;
        tilt = Math.sin(p * Math.PI) * 0.32 * (lunge.dx || (this.facing.get(id) ?? 1));
      }
    }
    const recoil = this.recoils.get(id);
    if (recoil) {
      recoil.t += dt;
      const p = recoil.t / 0.2;
      if (p >= 1) this.recoils.delete(id);
      else {
        // out fast, back slow
        const amt = (p < 0.25 ? p / 0.25 : 1 - (p - 0.25) / 0.75) * 3;
        ox += recoil.dx * amt;
        oy += recoil.dy * amt;
      }
    }
    // A little hop while stepping between tiles, a squash on landing, and slow breathing at rest.
    const left = Math.min(1, this.remain.get(id) ?? 0);
    const hop = left > 0.02 ? Math.sin(left * Math.PI) * 3 : 0;
    let land = this.landing.get(id) ?? 0;
    if (land > 0) {
      land -= dt;
      if (land <= 0) this.landing.delete(id);
      else this.landing.set(id, land);
    }
    // The hero at rest breathes (the chest rises a pixel) and their cloak hem stirs; others squash.
    const idleHero = id === PLAYER_ID && !hop && !tilt && !swinging && this.ouch <= 0 && land <= 0 && !recoil && !this.quiet && !this.contrast;
    const breath = idleHero && Math.sin(this.time * 2.2) > 0.3 ? 1 : 0;
    const swayV = Math.sin(this.time * 1.4 + 0.6);
    const sway = idleHero ? (swayV > 0.75 ? 1 : swayV < -0.75 ? -1 : 0) : 0;
    const squash = idleHero ? 0 : land > 0 ? 1 : !hop && !bob && Math.sin(this.time * 2.6 + id * 1.7) > 0.55 ? 1 : 0;
    // Recoil: a hit shudders the sprite for a moment.
    if (this.flashes.has(id) && id !== PLAYER_ID) ox += Math.round((Math.random() - 0.5) * 2);
    const x = Math.round(d.x * TILE + PAD + ox);
    const y = Math.round(d.y * TILE + PAD + oy + bob - hop);
    // soft shadow, smaller while airborne
    const sw = SPRITE_SIZE - 3 - Math.round(hop) - (bob ? 2 : 0);
    const footX = Math.round(d.x * TILE + PAD + ox) + SPRITE_SIZE / 2;
    const footY = Math.round(d.y * TILE + PAD + oy) + SPRITE_SIZE - 0.5;
    // and a longer shadow thrown away from the nearest light (a wall candle, or the hero's own light)
    const lit = this.contrast || this.quiet ? null : this.lightNear(footX, footY, id);
    if (lit) {
      ctx.globalAlpha = 0.45 * lit.k * alpha;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(footX + lit.ux * (2 + 3 * lit.k), footY + lit.uy * (1 + 2 * lit.k), sw / 2 + 3 * lit.k, 1.4, Math.atan2(lit.uy, lit.ux), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.55 * alpha;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(footX, footY, sw / 2, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
    // (the background ghosts never blink white: a page of them flickering is hard on the eyes)
    const img = this.flashes.has(id) && !this.quiet ? sprite.white : sprite.normal;
    const face = this.facing.get(id) ?? 1;
    const w = SPRITE_SIZE + (land > 0 ? 2 : 0);
    const h = SPRITE_SIZE - squash;
    const dx = x - (w - SPRITE_SIZE) / 2;
    const dy = y + squash;
    // (rows sy..sy+sh of the sprite, nudged by ox3/oy3 and mirrored if it faces left)
    const rows = (image: HTMLCanvasElement, sy: number, sh: number, ox3: number, oy3: number) => {
      if (face < 0) {
        ctx.save();
        ctx.translate(dx + w, dy);
        ctx.scale(-1, 1);
        ctx.drawImage(image, 0, sy, SPRITE_SIZE, sh, -ox3, sy + oy3, SPRITE_SIZE, sh);
        ctx.restore();
      } else ctx.drawImage(image, 0, sy, SPRITE_SIZE, sh, dx + ox3, dy + sy + oy3, SPRITE_SIZE, sh);
    };
    const put = (image: HTMLCanvasElement, ox2 = 0, oy2 = 0) => {
      if (swinging && hero) {
        // the body leans in; the weapon goes back over the shoulder, then sweeps through
        const p = this.swing / SWING;
        const turn = p < 0.2 ? -0.7 * (p / 0.2) : p < 0.6 ? -0.7 + 2.5 * ((p - 0.2) / 0.4) : 1.8 * (1 - (p - 0.6) / 0.4);
        const arm = hero.weapon();
        ctx.save();
        ctx.translate(dx + w / 2 + ox2, dy + h + oy2);
        ctx.rotate(tilt);
        ctx.scale(face < 0 ? -1 : 1, 1);
        ctx.drawImage(image, -w / 2, -h, w, h);
        ctx.translate(10.5 - w / 2, 7.5 - h);
        ctx.rotate(turn);
        ctx.drawImage(image === sprite.white ? arm.white : arm.normal, -10.5, -7.5);
        ctx.restore();
        return;
      }
      if (idleHero) {
        // feet still; cloak hem swaying; head and chest rising with the breath (the gap filled by the chest's last row)
        rows(image, 10, 2, ox2, oy2);
        rows(image, 8, 2, ox2 + sway, oy2);
        if (breath) rows(image, 7, 1, ox2, oy2);
        rows(image, 0, 8, ox2, oy2 - breath);
        return;
      }
      if (tilt) {
        ctx.save();
        ctx.translate(dx + w / 2 + ox2, dy + h + oy2);
        ctx.rotate(tilt);
        ctx.scale(face < 0 ? -1 : 1, 1);
        ctx.drawImage(image, -w / 2, -h, w, h);
        ctx.restore();
      } else if (face < 0) {
        ctx.save();
        ctx.translate(dx + w + ox2, dy + oy2);
        ctx.scale(-1, 1);
        ctx.drawImage(image, 0, 0, w, h);
        ctx.restore();
      } else ctx.drawImage(image, dx + ox2, dy + oy2, w, h);
    };
    // High contrast: a crisp light rim round every foe.
    if (outline && this.contrast) {
      for (const [ox2, oy2] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) put(sprite.white, ox2, oy2);
    }
    // The hero's light: a small warm glow that flickers like a carried flame (under them, so their own colours stay true).
    if (id === PLAYER_ID && !this.quiet && !this.contrast) {
      const fl = 0.5 + 0.3 * Math.sin(this.time * 9.1) + 0.2 * Math.sin(this.time * 23.7);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1;
      const gx = dx + SPRITE_SIZE / 2;
      const gy = dy + SPRITE_SIZE / 2;
      const glow = ctx.createRadialGradient(gx, gy, 1, gx, gy, 10 + fl * 2);
      glow.addColorStop(0, `rgba(255, 170, 80, ${(0.16 + 0.07 * fl) * alpha})`);
      glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(gx - 14, gy - 14, 28, 28);
      ctx.restore();
    }
    // The hero always carries a thin pale rim, so the eye finds them first on dark stone.
    if (id === PLAYER_ID && !this.contrast && !this.quiet) {
      ctx.globalAlpha = 0.42 * alpha;
      for (const [ox2, oy2] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) put(sprite.white, ox2, oy2);
      ctx.globalAlpha = alpha;
    }
    put(img);
    // The hero blinks now and then (a hooded face with two bright eyes: they close for a moment).
    if (id === PLAYER_ID && !tilt && !hop && !swinging && this.ouch <= 0 && w === SPRITE_SIZE && img === sprite.normal && (this.time + 0.4) % 3.7 < 0.13) {
      ctx.fillStyle = '#0d0812';
      const ey = dy + (hero?.eyes ?? 4) - (squash ? 1 : 0) - breath;
      for (const ex of [5, 7]) ctx.fillRect(dx + (face < 0 ? SPRITE_SIZE - 1 - ex : ex), ey, 1, 1);
    }
    ctx.globalAlpha = 1;
    return { x, y };
  }

  /** Outside the story, an earned companion trots one step behind the hero. Looks only. */
  /** Death: drifting, dark-haloed, scythe in hand; pale while held still by a toll or stopped time. */
  private drawReaper(g: Game, r: { frozen: number; waiting?: boolean }, d: Pos, dt: number, turnsLeft: number) {
    const ctx = this.ctx;
    const cx = d.x * TILE + TILE / 2;
    const cy = d.y * TILE + TILE / 2;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 3);
    const awake = !r.waiting;
    // A pool of shadow spreads from him and swallows the candlelight around: the darkest thing on the board.
    if (!this.contrast) {
      const reach = TILE * (awake ? 2.7 + 0.15 * pulse : 1.5);
      const pool = ctx.createRadialGradient(cx, cy, 3, cx, cy, reach);
      pool.addColorStop(0, `rgba(3, 1, 8, ${awake ? 0.82 : 0.6})`);
      pool.addColorStop(0.55, `rgba(8, 3, 18, ${awake ? 0.5 : 0.3})`);
      pool.addColorStop(1, 'rgba(8, 3, 18, 0)');
      ctx.fillStyle = pool;
      ctx.fillRect(cx - reach, cy - reach, reach * 2, reach * 2);
    }
    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, TILE * 1.1);
    halo.addColorStop(0, `rgba(10, 4, 20, ${0.75 + 0.15 * pulse})`);
    halo.addColorStop(0.6, `rgba(140, 80, 220, ${0.26 + 0.16 * pulse})`);
    halo.addColorStop(1, 'rgba(140, 80, 220, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - TILE * 1.2, cy - TILE * 1.2, TILE * 2.4, TILE * 2.4);
    if (Math.random() < dt * (awake ? 16 : 8)) {
      this.particles.push({ x: cx - 6 + Math.random() * 12, y: cy + 5, vx: (Math.random() - 0.5) * 6, vy: -8 - Math.random() * 10, color: Math.random() < 0.5 ? '#3a1d55' : '#d3b0ff', t: 0, life: 0.9, size: 1 });
    }
    const bob = r.waiting ? 0 : Math.sin(this.time * 2) * 1.5;
    // Walking, he looms: drawn a third larger than anything else down here, standing on the same spot.
    const big = awake ? 1.35 : 1;
    const footX = d.x * TILE + TILE / 2;
    const footY = d.y * TILE + PAD + SPRITE_SIZE;
    ctx.save();
    ctx.translate(footX, footY);
    ctx.scale(big, big);
    ctx.translate(-footX, -footY);
    this.drawSprite(REAPER_ID, sprites().reaper, d, dt, r.waiting ? 0.5 + 0.1 * pulse : r.frozen > 0 ? 0.55 : 1, bob);
    ctx.restore();
    // Waiting: how many turns until he walks, over his head.
    if (r.waiting && turnsLeft > 0) {
      ctx.font = `${turnsLeft <= 3 ? 10 : 8}px Silkscreen, monospace`;
      ctx.textAlign = 'center';
      // Over his head, or under his feet when he waits on the top row.
      const ty = cy < TILE ? cy + 15 : cy - 8;
      ctx.fillStyle = '#000';
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ctx.fillText(String(turnsLeft), cx + ox, ty + oy);
      ctx.fillStyle = turnsLeft <= 3 ? '#ff4d5a' : '#d3b0ff';
      ctx.fillText(String(turnsLeft), cx, ty);
      ctx.textAlign = 'left';
    }
    // The way out calls to you while he walks: a column of gold light over the open stairs.
    if (awake && g.stairsOpen && g.phase === 'play') {
      const sx = g.stairs.x * TILE;
      const sy = g.stairs.y * TILE;
      const beat = 0.5 + 0.5 * Math.sin(this.time * 9);
      ctx.globalCompositeOperation = 'lighter';
      const beam = ctx.createLinearGradient(0, sy + TILE, 0, sy - TILE * 2);
      beam.addColorStop(0, `rgba(255, 214, 110, ${0.3 + 0.25 * beat})`);
      beam.addColorStop(1, 'rgba(255, 214, 110, 0)');
      ctx.fillStyle = beam;
      ctx.fillRect(sx + 2, sy - TILE * 2, TILE - 4, TILE * 3);
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = `rgba(255, 226, 140, ${0.5 + 0.5 * beat})`;
      ctx.lineWidth = 1;
      const grow = 1 + beat * 2;
      ctx.strokeRect(sx + 0.5 - grow, sy + 0.5 - grow, TILE - 1 + grow * 2, TILE - 1 + grow * 2);
    }
  }

  /**
   * The dread of the deep. On the floors Death walks, a countdown to his rising sits at the top of
   * the board; once he walks, the dark closes in from the edges the nearer he gets, in time with a heartbeat.
   */
  private drawDread(g: Game) {
    if (this.quiet || g.phase === 'dead') return;
    const ctx = this.ctx;
    const r = g.reaper;
    if (g.deathCountdown() > 0) {
      const urgent = g.reaperIn <= 3;
      const text = tr(`DEATH IN ${g.reaperIn}`);
      const beat = urgent ? 0.6 + 0.4 * Math.sin(this.time * 10) : 0.85;
      ctx.font = `${urgent ? 10 : 8}px Silkscreen, monospace`;
      ctx.textAlign = 'center';
      ctx.globalAlpha = beat;
      ctx.fillStyle = '#000';
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) ctx.fillText(text, BOARD_W / 2 + ox, 10 + oy);
      ctx.fillStyle = urgent ? '#ff4d5a' : '#d3b0ff';
      ctx.fillText(text, BOARD_W / 2, 10);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }
    if (!r || r.waiting || this.contrast) return;
    const d = this.disp.get(REAPER_ID) ?? r;
    const pd = this.disp.get(PLAYER_ID) ?? g.player;
    const dist = Math.abs(d.x - pd.x) + Math.abs(d.y - pd.y);
    const near = Math.max(0, Math.min(1, (7 - dist) / 6));
    if (near <= 0) return;
    // a double thump, quicker as he closes
    const ph = (this.time * (1 + near * 1.2)) % 1;
    const thump = Math.max(0, 1 - ph / 0.14) + Math.max(0, 1 - Math.abs(ph - 0.24) / 0.12) * 0.6;
    const s = near * (0.75 + 0.25 * Math.min(1, thump));
    const edge = ctx.createRadialGradient(BOARD_W / 2, BOARD_H / 2, BOARD_W * (0.6 - 0.32 * near), BOARD_W / 2, BOARD_H / 2, BOARD_W * 0.8);
    edge.addColorStop(0, 'rgba(18, 4, 34, 0)');
    edge.addColorStop(1, `rgba(18, 4, 34, ${0.85 * s})`);
    ctx.fillStyle = edge;
    ctx.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
  }

  /** The finisher being worn: a slain foe bursts in its own way (coins, bats, soul-fire, confetti). */
  private finish(tx: number, ty: number, boss: boolean) {
    if (!this.finisher) return;
    const cx = tx * TILE + TILE / 2;
    const cy = ty * TILE + TILE / 2;
    const many = boss ? 2.2 : this.fx;
    const add = (n: number, make: (i: number) => Particle) => {
      for (let i = 0; i < Math.round(n * many); i++) this.particles.push(make(i));
    };
    switch (this.finisher) {
      case 'coins':
        // a fountain of coins that arcs up and rains back down
        add(26, () => ({ x: cx, y: cy, vx: (Math.random() - 0.5) * 80, vy: -55 - Math.random() * 55, color: Math.random() < 0.3 ? '#fff2c0' : Math.random() < 0.5 ? '#f2c14e' : '#c99a2e', t: 0, life: 0.9 + Math.random() * 0.5, size: Math.random() < 0.7 ? 2 : 3, grav: 3.4 }));
        break;
      case 'bats':
        // bats break out of it and beat away upward, each on its own wobble
        add(12, (i) => ({ x: cx + (Math.random() - 0.5) * 6, y: cy, vx: (i % 2 ? 1 : -1) * (14 + Math.random() * 40), vy: -24 - Math.random() * 34, color: Math.random() < 0.5 ? '#7a4fc0' : '#b48cff', t: 0, life: 1 + Math.random() * 0.5, size: Math.random() < 0.5 ? 3 : 2, grav: -0.4 }));
        add(5, () => ({ x: cx, y: cy, vx: (Math.random() - 0.5) * 30, vy: -10, color: '#d3b0ff', t: 0, life: 0.4, size: 1 }));
        break;
      case 'soulfire':
        // a column of blue fire straight up, and a ring of it along the floor
        add(30, () => ({ x: cx + (Math.random() - 0.5) * 8, y: cy + 4, vx: (Math.random() - 0.5) * 6, vy: -40 - Math.random() * 70, color: Math.random() < 0.4 ? '#e8fbff' : Math.random() < 0.5 ? '#5fe3ff' : '#2f7fd6', t: 0, life: 0.6 + Math.random() * 0.5, size: Math.random() < 0.6 ? 2 : 1, grav: -0.3 }));
        this.impacts.push({ x: tx, y: ty, t: 0, life: 0.4, color: '#5fe3ff', r: boss ? 26 : 15 });
        break;
      case 'crowning': {
        // a little gold crown, made of sparks that rise together and fade
        const CROWN = [[0, 0], [3, 0], [6, 0], [0, 1], [1, 1], [3, 1], [5, 1], [6, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3]];
        const crowns = boss ? 3 : 1;
        for (let k = 0; k < crowns; k++) {
          const ox = cx - 3 + (k - (crowns - 1) / 2) * 10;
          const vx = (k - (crowns - 1) / 2) * 8;
          for (const [px, py] of CROWN) this.particles.push({ x: ox + px, y: cy - 6 + py, vx, vy: -16, color: py === 0 || (py === 2 && px % 3 === 0) ? '#fff2c0' : py === 1 && px === 3 ? '#ff4d5a' : '#f2c14e', t: 0, life: 1.1, size: 1 });
        }
        add(8, () => ({ x: cx, y: cy, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 30, color: '#fff2c0', t: 0, life: 0.5, size: 1 }));
        break;
      }
      case 'confetti': {
        const COLORS = ['#ff4d5a', '#f2c14e', '#7ee081', '#5fe3ff', '#d3b0ff', '#ffffff'];
        add(34, () => ({ x: cx, y: cy - 2, vx: (Math.random() - 0.5) * 100, vy: -45 - Math.random() * 65, color: COLORS[Math.floor(Math.random() * COLORS.length)], t: 0, life: 1 + Math.random() * 0.6, size: Math.random() < 0.7 ? 2 : 3, grav: 2.6 }));
        break;
      }
    }
  }

  /** Quicksilver: pale silhouettes of the hero where they just stood, fading out. */
  private drawAfterimages(dt: number) {
    if (!this.afterimages.length) return;
    const ctx = this.ctx;
    this.afterimages = this.afterimages.filter((gh) => (gh.t += dt) < 0.32);
    for (const gh of this.afterimages) {
      ctx.globalAlpha = 0.45 * (1 - gh.t / 0.32);
      const x = Math.round(gh.x * TILE + PAD);
      const y = Math.round(gh.y * TILE + PAD);
      if (gh.face < 0) {
        ctx.save();
        ctx.translate(x + SPRITE_SIZE, y);
        ctx.scale(-1, 1);
        ctx.drawImage(gh.img, 0, 0);
        ctx.restore();
      } else ctx.drawImage(gh.img, x, y);
    }
    ctx.globalAlpha = 1;
  }

  /** The trail being worn: something left at the hero's heels while they're on the move. */
  private drawTrail(d: Pos, dt: number) {
    if (!this.trail || this.quiet) return;
    // (while stepping, and for the blink of the landing after it)
    if ((this.remain.get(PLAYER_ID) ?? 0) < 0.04 && !(this.landing.get(PLAYER_ID) ?? 0)) return;
    const x = d.x * TILE + TILE / 2;
    const y = d.y * TILE + PAD + SPRITE_SIZE - 1;
    const some = (rate: number) => Math.random() < dt * rate;
    switch (this.trail) {
      case 'dust':
        if (some(220)) this.particles.push({ x: x + (Math.random() - 0.5) * 9, y, vx: (Math.random() - 0.5) * 16, vy: -4 - Math.random() * 10, color: Math.random() < 0.5 ? '#c9bfd6' : '#8a7f9a', t: 0, life: 0.5 + Math.random() * 0.35, size: Math.random() < 0.6 ? 2 : 3 });
        break;
      case 'ember':
        if (some(260)) this.particles.push({ x: x + (Math.random() - 0.5) * 9, y, vx: (Math.random() - 0.5) * 8, vy: -12 - Math.random() * 20, color: Math.random() < 0.3 ? '#fff2c0' : Math.random() < 0.5 ? '#ff8a2a' : '#d23a46', t: 0, life: 0.55 + Math.random() * 0.4, size: Math.random() < 0.5 ? 2 : 1, grav: -0.2 });
        break;
      case 'lightning':
        // short bright sparks that jump sideways and die at once
        if (some(320)) this.particles.push({ x: x + (Math.random() - 0.5) * 10, y: y - Math.random() * 6, vx: (Math.random() - 0.5) * 110, vy: (Math.random() - 0.5) * 60, color: Math.random() < 0.5 ? '#ffffff' : '#5fe3ff', t: 0, life: 0.18 + Math.random() * 0.2, size: Math.random() < 0.4 ? 2 : 1 });
        break;
      case 'quicksilver':
        // afterimages: the hero's silhouette left behind in silver, fading where they stood
        if (some(40) && this.lastHeroImg) this.afterimages.push({ x: d.x, y: d.y, t: 0, img: this.lastHeroImg, face: this.facing.get(PLAYER_ID) ?? 1 });
        if (some(140)) this.particles.push({ x: x + (Math.random() - 0.5) * 10, y: y - Math.random() * 10, vx: (Math.random() - 0.5) * 4, vy: 0, color: Math.random() < 0.5 ? '#ffffff' : '#c9d1e0', t: 0, life: 0.3, size: 1 });
        break;
      case 'bronze':
        // each landing rings out: a bronze ripple across the floor
        if ((this.landing.get(PLAYER_ID) ?? 0) > 0.06 && !this.rangThisStep) {
          this.rangThisStep = true;
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            this.particles.push({ x, y: y - 1, vx: Math.cos(a) * 34, vy: Math.sin(a) * 12, color: i % 2 ? '#c98a3a' : '#e8b06a', t: 0, life: 0.5, size: 2 });
          }
        }
        if ((this.remain.get(PLAYER_ID) ?? 0) > 0.3) this.rangThisStep = false;
        break;
      case 'royal':
        // a red carpet with a gold edge, unrolled under each step and slowly fading
        if (some(260)) {
          const across = (Math.random() - 0.5) * 10;
          const edge = Math.abs(across) > 3.6;
          this.particles.push({ x: x + across, y: y - 1 + (Math.random() - 0.5) * 2, vx: 0, vy: 0, color: edge ? '#f2c14e' : Math.random() < 0.5 ? '#a8182a' : '#c42a3a', t: 0, life: 1.1, size: 2 });
        }
        break;
      case 'stars':
        if (some(200)) this.particles.push({ x: x + (Math.random() - 0.5) * 14, y: y - 8 - Math.random() * 8, vx: (Math.random() - 0.5) * 8, vy: 6 + Math.random() * 12, color: Math.random() < 0.5 ? '#fff2c0' : Math.random() < 0.5 ? '#f2c14e' : '#ffffff', t: 0, life: 0.8 + Math.random() * 0.5, size: Math.random() < 0.45 ? 2 : 1 });
        break;
    }
  }

  /** How the hero is dying ('death' for Death's own touch), or '' while they live: the page tints itself to match. */
  dyingKind(): string {
    return this.reaped >= 0 ? 'death' : this.dying?.kind ?? '';
  }

  /**
   * Each death takes the whole board with it, the way Death's drains it of colour: blood closes
   * in from the edges, the dark irises shut round a shot hero, heat rises, the plague creeps in,
   * ash falls. (The colour itself is washed over the whole page, HUD and all, by the stylesheet.)
   */
  /** Mark the foes that could finish the hero next turn. */
  setDanger(ids: number[]) {
    this.danger = new Set(ids);
  }

  /** Red corner brackets, breathing, around each foe that could land a killing blow. */
  private drawDanger(g: Game) {
    if (!this.danger.size || g.phase !== 'play' || this.quiet) return;
    const ctx = this.ctx;
    const a = calmMotion() ? 0.85 : 0.6 + 0.3 * Math.sin(this.time * 6);
    ctx.fillStyle = `rgba(255, 77, 94, ${a})`;
    for (const e of g.enemies) {
      if (e.dead || !this.danger.has(e.id)) continue;
      const d = this.disp.get(e.id) ?? e;
      this.brackets(Math.round(d.x * TILE), Math.round(d.y * TILE), TILE);
    }
  }

  /** Four corner marks around a square. */
  private brackets(x: number, y: number, size: number) {
    const ctx = this.ctx;
    const L = 4;
    for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + size, y, -1, 1], [x, y + size, 1, -1], [x + size, y + size, -1, -1]]) {
      ctx.fillRect(sx > 0 ? cx : cx - L, sy > 0 ? cy : cy - 1, L, 1);
      ctx.fillRect(sx > 0 ? cx : cx - 1, sy > 0 ? cy : cy - L, 1, L);
    }
  }

  /** The killer, picked out over the death wash with its name, so the end has a face. */
  private drawSpot(g: Game, dt: number) {
    const S = this.spot;
    if (!S || this.quiet) return;
    S.t += dt;
    if (S.t > 1.8 || g.phase !== 'dead') {
      this.spot = null;
      return;
    }
    const ctx = this.ctx;
    const e = S.id === undefined ? undefined : g.enemies.find((f) => f.id === S.id && !f.dead);
    const d = e ? this.disp.get(e.id) ?? e : S;
    const fade = Math.min(1, S.t / 0.25) * (S.t > 1.5 ? 1 - (S.t - 1.5) / 0.3 : 1);
    ctx.save();
    ctx.globalAlpha = fade;
    // A pool of light under it, then the foe itself drawn again above the wash.
    const cx = d.x * TILE + TILE / 2;
    const cy = d.y * TILE + TILE / 2;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, TILE);
    glow.addColorStop(0, 'rgba(255, 220, 200, 0.35)');
    glow.addColorStop(1, 'rgba(255, 220, 200, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - TILE, cy - TILE, TILE * 2, TILE * 2);
    if (e) this.drawEnemy(g, e, d, 0);
    ctx.fillStyle = '#ff4d5e';
    this.brackets(Math.round(d.x * TILE) - 1, Math.round(d.y * TILE) - 1, TILE + 2);
    ctx.font = '8px Silkscreen, monospace';
    ctx.textAlign = 'center';
    const label = S.name.toUpperCase();
    const half = ctx.measureText(label).width / 2;
    const lx = Math.round(Math.min(BOARD_W - half - 1, Math.max(half + 1, cx)));
    const ly = Math.round(d.y * TILE - 3 < 8 ? d.y * TILE + TILE + 8 : d.y * TILE - 3);
    // On a dark plate, so it reads over the damage numbers rising from the hero.
    ctx.fillStyle = 'rgba(10, 4, 8, 0.85)';
    ctx.fillRect(Math.round(lx - half) - 2, ly - 7, Math.round(half * 2) + 4, 9);
    ctx.fillStyle = '#ffd7d2';
    ctx.fillText(label, lx, ly);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  private drawDeathWash() {
    const D = this.dying;
    if (!D || this.quiet) return;
    const ctx = this.ctx;
    const t = D.t;
    const cx = D.x * TILE + TILE / 2;
    const cy = D.y * TILE + TILE / 2;
    const far = Math.hypot(BOARD_W, BOARD_H);
    const all = () => ctx.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
    const p = Math.min(1, t / 1.1);
    const ease = 1 - Math.pow(1 - p, 2);
    switch (D.kind) {
      case 'slain': {
        // blood closes in from the edges until only the fallen hero is left in the light
        const r = far * (1 - 0.82 * ease);
        const g = ctx.createRadialGradient(cx, cy, Math.max(4, r * 0.45), cx, cy, Math.max(8, r));
        g.addColorStop(0, 'rgba(90, 4, 12, 0)');
        g.addColorStop(1, `rgba(90, 4, 12, ${0.85 * ease})`);
        ctx.fillStyle = g;
        all();
        break;
      }
      case 'arrow': {
        // the dark irises shut around them
        const r = Math.max(13, far * (1 - ease));
        ctx.fillStyle = `rgba(5, 3, 9, ${0.9 * Math.min(1, t / 0.25)})`;
        ctx.beginPath();
        ctx.rect(-10, -10, BOARD_W + 20, BOARD_H + 20);
        ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
        ctx.fill('evenodd');
        ctx.strokeStyle = `rgba(232, 220, 196, ${0.35 * (1 - ease)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'lava': {
        // heat rises through the whole floor, and embers lift off every tile
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(0, BOARD_H, 0, BOARD_H * (1 - 1.3 * ease));
        g.addColorStop(0, `rgba(255, 110, 20, ${0.55 * ease})`);
        g.addColorStop(1, 'rgba(255, 110, 20, 0)');
        ctx.fillStyle = g;
        all();
        ctx.globalCompositeOperation = 'source-over';
        if (t < 1.3 && Math.random() < 0.6) this.particles.push({ x: Math.random() * BOARD_W, y: BOARD_H - Math.random() * BOARD_H * ease, vx: (Math.random() - 0.5) * 6, vy: -14 - Math.random() * 14, color: Math.random() < 0.5 ? '#ff8a2a' : '#ffd27a', t: 0, life: 0.7 + Math.random() * 0.6, size: 1, grav: -0.1 });
        break;
      }
      case 'spikes': {
        // the board is shut like a trap: steel-dark bars close from above and below
        const h = BOARD_H * 0.3 * ease;
        ctx.fillStyle = 'rgba(8, 9, 14, 0.92)';
        ctx.fillRect(-10, -10, BOARD_W + 20, h + 10);
        ctx.fillRect(-10, BOARD_H - h, BOARD_W + 20, h + 10);
        ctx.fillStyle = '#c9d1e0';
        // teeth along both bars
        for (let x = 0; x < BOARD_W; x += 8) {
          for (let i = 0; i < 4; i++) {
            ctx.fillRect(x + i, Math.round(h) + i - 1, 8 - i * 2, 1);
            ctx.fillRect(x + i, Math.round(BOARD_H - h) - i, 8 - i * 2, 1);
          }
        }
        break;
      }
      case 'blast': {
        // white-out, then ash settling over everything
        const white = Math.max(0, 1 - t / 0.5);
        ctx.fillStyle = `rgba(255, 250, 240, ${0.8 * white})`;
        all();
        ctx.fillStyle = `rgba(20, 18, 24, ${0.45 * ease})`;
        all();
        if (t < 1.4 && Math.random() < 0.7) this.particles.push({ x: Math.random() * BOARD_W, y: -2, vx: (Math.random() - 0.5) * 8, vy: 22 + Math.random() * 26, color: Math.random() < 0.5 ? '#8a8494' : '#c9c4d0', t: 0, life: 1.6, size: Math.random() < 0.25 ? 2 : 1 });
        break;
      }
      case 'plague': {
        // the sickness creeps in from every edge, and spores rise across the board
        const g = ctx.createRadialGradient(BOARD_W / 2, BOARD_H / 2, BOARD_W * (0.75 - 0.7 * ease), BOARD_W / 2, BOARD_H / 2, BOARD_W * 0.8);
        g.addColorStop(0, 'rgba(40, 110, 30, 0)');
        g.addColorStop(1, `rgba(40, 110, 30, ${0.8 * ease})`);
        ctx.fillStyle = g;
        all();
        if (t < 1.3 && Math.random() < 0.6) this.particles.push({ x: Math.random() * BOARD_W, y: Math.random() * BOARD_H, vx: (Math.random() - 0.5) * 6, vy: -5 - Math.random() * 8, color: Math.random() < 0.5 ? '#7ee081' : '#3f8a3a', t: 0, life: 0.9, size: 1, grav: -0.1 });
        break;
      }
      case 'boss': {
        // the board throbs red with the blow, darker each beat
        const beat = 0.5 + 0.5 * Math.sin(t * 16);
        ctx.fillStyle = `rgba(150, 10, 20, ${0.28 * beat * (1 - p * 0.5) + 0.25 * ease})`;
        all();
        ctx.fillStyle = `rgba(5, 2, 8, ${0.4 * ease})`;
        all();
        break;
      }
    }
  }

  /** The hero's last second, by what killed them. */
  private drawDying(dt: number) {
    const D = this.dying;
    if (!D) return;
    D.t += dt;
    const t = D.t;
    const ctx = this.ctx;
    const S = SPRITE_SIZE;
    const px = D.x * TILE + PAD;
    const py = D.y * TILE + PAD;
    const cx = px + S / 2;
    const feet = py + S;
    const flip = D.face < 0;
    /** The hero's sprite, feet on (x, y): squashed, turned, faded, or cut off below a line. */
    const body = (img: HTMLCanvasElement, x: number, y: number, o: { sy?: number; rot?: number; alpha?: number } = {}) => {
      ctx.save();
      ctx.globalAlpha = o.alpha ?? 1;
      ctx.translate(Math.round(x), Math.round(y));
      if (o.rot) ctx.rotate(o.rot);
      ctx.scale(flip ? -1 : 1, o.sy ?? 1);
      ctx.drawImage(img, -S / 2, -S, S, S);
      ctx.restore();
    };
    const mote = (color: string, up: number, spread = S) =>
      this.particles.push({ x: cx - spread / 2 + Math.random() * spread, y: feet - Math.random() * S, vx: (Math.random() - 0.5) * 8, vy: -up - Math.random() * up, color, t: 0, life: 0.5 + Math.random() * 0.5, size: 1, grav: -0.1 });
    const breakUp = (power: number) => {
      if (D.broke) return;
      D.broke = true;
      this.shatter(D.img, { x: D.x, y: D.y }, D.face, power);
    };
    switch (D.kind) {
      case 'slain': {
        // Run through: a red cut across the hero, who folds to the floor and lies there.
        if (t < 0.22) {
          const p = t / 0.22;
          const a0 = Math.atan2(D.dir.y, D.dir.x) - 1.1;
          ctx.strokeStyle = '#ff4d5a';
          ctx.lineCap = 'round';
          ctx.lineWidth = 2.5 * (1 - p) + 0.5;
          ctx.beginPath();
          ctx.arc(cx - D.dir.x * 6, py + S / 2 - D.dir.y * 6, 9, a0, a0 + 2.2 * p);
          ctx.stroke();
          ctx.lineCap = 'butt';
        }
        const fold = Math.min(1, Math.max(0, (t - 0.12) / 0.3));
        const sy = 1 - 0.72 * fold * fold;
        body(D.img, cx + D.dir.x * 2 * fold, feet, { sy, alpha: t > 0.9 ? Math.max(0.45, 1 - (t - 0.9) * 2) : 1 });
        break;
      }
      case 'arrow': {
        // Shot: knocked a step back by the arrow, then down on their side.
        const back = Math.min(1, t / 0.14);
        const fall = Math.min(1, Math.max(0, (t - 0.22) / 0.3));
        const x = cx + D.dir.x * 4 * back;
        const y = feet + D.dir.y * 3 * back;
        const lean = (D.dir.x || -D.face) * (Math.PI / 2) * fall * fall;
        body(D.img, x, y, { rot: lean, alpha: t > 0.95 ? Math.max(0.4, 1 - (t - 0.95) * 2) : 1 });
        // the shaft, still in them
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y - S * 0.45));
        ctx.rotate(lean);
        ctx.fillStyle = '#e8dcc4';
        ctx.fillRect(-D.dir.x * 6 - (D.dir.x ? 0 : 0.5), -D.dir.y * 6 - (D.dir.y ? 0 : 0.5), D.dir.x ? D.dir.x * 6 : 1, D.dir.y ? D.dir.y * 6 : 1);
        ctx.fillStyle = '#d23a46';
        ctx.fillRect(-D.dir.x * 7 - 1, -D.dir.y * 7 - 1, 2, 2);
        ctx.restore();
        break;
      }
      case 'lava': {
        // Burned: glowing, the hero goes down into the lava and comes up as embers.
        const p = Math.min(1, t / 0.85);
        ctx.globalCompositeOperation = 'lighter';
        const glow = ctx.createRadialGradient(cx, feet - 4, 1, cx, feet - 4, TILE * 1.4);
        glow.addColorStop(0, `rgba(255, 150, 50, ${0.55 * (1 - p * 0.6)})`);
        glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(cx - TILE * 1.5, feet - TILE * 1.6, TILE * 3, TILE * 3);
        ctx.globalCompositeOperation = 'source-over';
        if (p < 1) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(D.x * TILE - 2, D.y * TILE - TILE, TILE + 4, TILE * 2 - 2);
          ctx.clip();
          body(D.tint ?? D.img, cx + Math.sin(t * 40) * 0.6, feet + p * (S + 1));
          ctx.restore();
          if (Math.random() < dt * 60) mote(Math.random() < 0.5 ? '#ff8a2a' : '#ffd27a', 16);
        }
        break;
      }
      case 'spikes': {
        // Impaled: the spikes punch up, the hero is lifted on them and goes grey.
        const up = Math.min(1, t / 0.1);
        const grey = Math.min(1, Math.max(0, (t - 0.3) / 0.4));
        body(D.img, cx, feet - 4 * up, { alpha: 1 - grey });
        if (D.tint && grey > 0) body(D.tint, cx, feet - 4 * up, { alpha: grey * (t > 1 ? Math.max(0.5, 1 - (t - 1)) : 1) });
        ctx.fillStyle = '#c9d1e0';
        for (const ox of [-4, 0, 4]) {
          const h = Math.round((9 + (ox ? 0 : 3)) * up);
          for (let i = 0; i < h; i++) ctx.fillRect(Math.round(cx + ox - (i < h * 0.5 ? 1 : 0.5)), feet + 1 - i, i < h * 0.5 ? 2 : 1, 1);
        }
        if (t > 0.15 && t < 0.9 && Math.random() < dt * 14) this.particles.push({ x: cx - 3 + Math.random() * 6, y: feet - 5, vx: 0, vy: 6, color: '#d23a46', t: 0, life: 0.4, size: 1, grav: 1.5 });
        break;
      }
      case 'blast':
        // Blown apart: a white flash, and what's left is thrown clear as ash.
        if (!D.broke) {
          breakUp(2.6);
          for (let i = 0; i < 26; i++) {
            const a = Math.random() * Math.PI * 2;
            const v = 30 + Math.random() * 70;
            this.particles.push({ x: cx, y: py + S / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, color: Math.random() < 0.6 ? '#8a8494' : '#3a3442', t: 0, life: 0.6 + Math.random() * 0.6, size: Math.random() < 0.3 ? 2 : 1, grav: 1.2 });
          }
        }
        break;
      case 'plague': {
        // Taken by the plague: sick green, shaking, and gone from the head down into the mist.
        const p = Math.min(1, Math.max(0, (t - 0.25) / 0.7));
        if (p < 1) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(px - 3, py + S * p, S + 6, S * (1 - p) + 1);
          ctx.clip();
          body(D.tint ?? D.img, cx + (Math.random() - 0.5) * (t < 0.25 ? 2 : 1), feet);
          ctx.restore();
          if (Math.random() < dt * 50) this.particles.push({ x: px + Math.random() * S, y: py + S * p, vx: (Math.random() - 0.5) * 10, vy: -6 - Math.random() * 10, color: Math.random() < 0.5 ? '#7ee081' : '#3f8a3a', t: 0, life: 0.8, size: 1, grav: -0.15 });
        }
        break;
      }
      case 'boss': {
        // Broken by a boss: the hero hangs white for a beat while the board cracks, then bursts.
        const grow = Math.min(1, t / 0.25);
        const fade = t > 0.8 ? Math.max(0, 1 - (t - 0.8) / 0.5) : 1;
        ctx.lineJoin = 'round';
        for (const [w, c] of [[2.5, `rgba(20, 4, 10, ${0.8 * fade})`], [1, `rgba(255, 77, 90, ${fade})`]] as [number, string][]) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w;
          for (const line of D.cracks) {
            const n = Math.max(1, Math.floor(((line.length - 2) / 2) * grow));
            ctx.beginPath();
            ctx.moveTo(line[0], line[1]);
            for (let j = 1; j <= n; j++) ctx.lineTo(line[j * 2], line[j * 2 + 1]);
            ctx.stroke();
          }
        }
        if (t < 0.3) {
          ctx.globalCompositeOperation = 'lighter';
          body(D.img, cx + (Math.random() - 0.5) * 2, feet);
          ctx.globalCompositeOperation = 'source-over';
          body(D.img, cx + (Math.random() - 0.5) * 2, feet);
        } else if (!D.broke) {
          breakUp(2);
          this.burstParticles(Math.round(D.x), Math.round(D.y), '#d23a46', 30, 2.2);
          this.shake = SHAKE_MAX;
        }
        break;
      }
    }
  }

  /** Death's touch: his scythe sweeps through where the hero stood, and the colour drains out of the world. */
  private drawReaped(g: Game, dt: number) {
    if (this.reaped < 0) return;
    this.reaped += dt;
    const t = this.reaped;
    const ctx = this.ctx;
    // the colour goes, then the light
    const drain = Math.min(1, t / 0.9);
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = `rgba(128, 128, 128, ${drain})`;
    ctx.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(6, 2, 12, ${0.45 * Math.min(1, t / 1.6)})`;
    ctx.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
    if (this.quiet) return;
    // the sweep: a wide pale crescent, bright at its leading edge
    const cx = g.player.x * TILE + TILE / 2;
    const cy = g.player.y * TILE + TILE / 2;
    const p = Math.min(1, t / 0.38);
    if (t < 0.75) {
      const fade = t < 0.38 ? 1 : 1 - (t - 0.38) / 0.37;
      const from = -Math.PI * 0.95;
      const to = from + Math.PI * 1.25 * (1 - Math.pow(1 - p, 3));
      ctx.lineCap = 'round';
      for (const [w, a, c] of [[7, 0.25, '#b48cff'], [4, 0.6, '#e6d6ff'], [1.5, 1, '#ffffff']] as [number, number, string][]) {
        ctx.globalAlpha = a * fade;
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(cx, cy + 2, TILE * 1.25, Math.max(from, to - 1.5), to);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.lineCap = 'butt';
    }
    // and one word for it
    if (t > 0.5) {
      const a = Math.min(1, (t - 0.5) / 0.4);
      ctx.font = '10px Silkscreen, monospace';
      ctx.textAlign = 'center';
      ctx.globalAlpha = a;
      // two lines, clear of where the hero stood
      const ty = cy < BOARD_H / 2 ? cy + TILE * 1.9 : cy - TILE * 2.1;
      [tr('DEATH'), tr('CLAIMS YOU')].forEach((line, i) => {
        const y = ty + i * 11;
        ctx.fillStyle = '#000';
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) ctx.fillText(line, BOARD_W / 2 + ox, y + oy);
        ctx.fillStyle = '#d3b0ff';
        ctx.fillText(line, BOARD_W / 2, y);
      });
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }
  }

  private drawPet(g: Game, k: number, dt: number) {
    if (!this.pet || g.mode === 'story') return;
    const here = { x: g.player.x, y: g.player.y };
    if (!this.heroAt || this.heroAt.x !== here.x || this.heroAt.y !== here.y) {
      // Follow into the tile the hero just left; a new floor starts it at their side.
      const stepped = this.heroAt && Math.abs(this.heroAt.x - here.x) + Math.abs(this.heroAt.y - here.y) === 1;
      this.petAt = stepped ? this.heroAt : { x: here.x + (here.x > 0 ? -1 : 1), y: here.y };
      if (!stepped) this.disp.delete(PET_ID);
      this.heroAt = here;
    }
    const at = this.petAt!;
    // Never stand on a foe, a wall or the hero: just stay out of sight that turn.
    if (!g.inBounds(at.x, at.y) || g.isWall(at.x, at.y) || g.unitAt(at.x, at.y) || (at.x === here.x && at.y === here.y)) return;
    if (at.x !== here.x) this.facing.set(PET_ID, here.x > at.x ? 1 : -1);
    const { frames, kind, plainHound } = companionFrames(this.pet);
    // (every companion but the story's own hound is drawn small, with a heart, so it never passes for a foe)
    const flying = !plainHound;
    const floats = kind === 'bat' || kind === 'imp' || kind === 'wraith' || kind === 'voideye';
    const bob = floats ? Math.round(Math.sin(this.time * 5) * 1.5) : 0;
    const d = this.smooth(PET_ID, at, k);
    // Drawn a little small, so it never passes for one of the foes it's modelled on.
    const fx = d.x * TILE + TILE / 2;
    const fy = d.y * TILE + PAD + SPRITE_SIZE;
    const ctx = this.ctx;
    ctx.save();
    if (flying) {
      ctx.translate(fx, fy);
      ctx.scale(0.8, 0.8);
      ctx.translate(-fx, -fy);
    }
    const { x, y } = this.drawSprite(PET_ID, frames[Math.floor(this.time * (kind === 'bat' || kind === 'imp' ? 7 : 2)) % 2], d, dt, 0.95, bob);
    ctx.restore();
    if (flying) {
      // and a tiny gold heart over it: yours
      const hx = Math.round(fx) - 2;
      const hy = Math.round(fy - (fy - y) * 0.8) - 6;
      void x;
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(hx, hy, 1, 1);
      ctx.fillRect(hx + 2, hy, 1, 1);
      ctx.fillRect(hx - 1, hy + 1, 5, 1);
      ctx.fillRect(hx, hy + 2, 3, 1);
      ctx.fillRect(hx + 1, hy + 3, 1, 1);
    }
  }

  /** Thorned Mail answering a blow: green thorns spike from the hero toward whoever struck. */
  private thornsAt(from: Pos, to: Pos) {
    const cx = from.x * TILE + TILE / 2;
    const cy = from.y * TILE + TILE / 2;
    const ang = Math.atan2(to.y - from.y, to.x - from.x);
    for (const off of [-0.45, 0, 0.45]) {
      const a = ang + off;
      const len = off ? 0.55 : 0.8;
      this.lines.push({ from: { x: from.x, y: from.y }, to: { x: from.x + Math.cos(a) * len, y: from.y + Math.sin(a) * len }, t: 0, life: 0.35, color: off ? '#7f9a52' : '#b5e07a' });
    }
    for (let i = 0; i < 9; i++) {
      const a = ang + (Math.random() - 0.5) * 1.1;
      const v = 50 + Math.random() * 40;
      this.particles.push({ x: cx + Math.cos(a) * 5, y: cy + Math.sin(a) * 5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: i % 2 ? '#7f9a52' : '#b5e07a', t: 0, life: 0.3, size: 2 });
    }
  }

  /** Bone Dice: a little white die (showing a six) tumbling up and fading. */
  private drawDice(dt: number) {
    const ctx = this.ctx;
    this.dice = this.dice.filter((d) => (d.t += dt) < 0.7);
    for (const d of this.dice) {
      const p = d.t / 0.7;
      const x = Math.round(d.x * TILE + TILE / 2 + 5 - 2);
      const y = Math.round(d.y * TILE + 2 - p * 10);
      ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      ctx.fillStyle = '#0d0812';
      ctx.fillRect(x - 1, y - 1, 7, 7);
      ctx.fillStyle = Math.floor(d.t * 12) % 2 ? '#e8dcc4' : '#ffffff';
      ctx.fillRect(x, y, 5, 5);
      ctx.fillStyle = '#d23a46';
      for (const [px, py] of [[0, 0], [0, 2], [0, 4], [4, 0], [4, 2], [4, 4]]) ctx.fillRect(x + px, y + py, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  /**
   * A foe set ablaze: a warm glow over it, tongues of flame licking up from its feet (taller
   * the more turns it has left to burn), embers rising and a wisp of smoke.
   */
  private drawAblaze(x: number, y: number, id: number, turns: number) {
    const ctx = this.ctx;
    const t = this.time;
    ctx.fillStyle = `rgba(255, 110, 30, ${0.1 + 0.05 * Math.sin(t * 13 + id)})`;
    ctx.fillRect(x, y, SPRITE_SIZE, SPRITE_SIZE);
    // Kindling stokes it: for a moment the fire roars twice as tall and white-hot at its heart.
    const stoked = this.stoke.get(id) ?? 0;
    const tall = Math.min(3, turns) + Math.round(stoked * 12);
    const base = y + SPRITE_SIZE;
    if (stoked > 0) {
      ctx.fillStyle = `rgba(255, 230, 150, ${stoked * 0.9})`;
      ctx.fillRect(x, y, SPRITE_SIZE, SPRITE_SIZE);
    }
    for (let i = 0; i < 4; i++) {
      const fx = x + 1 + i * 3;
      // each tongue flickers on its own, between short and tall
      const h = 2 + tall + Math.round(2 * Math.sin(t * (11 + i * 3) + id * 1.7 + i * 2));
      if (h <= 0) continue;
      ctx.fillStyle = '#d23a1e';
      ctx.fillRect(fx, base - h, 2, h);
      ctx.fillStyle = '#ff8a2a';
      ctx.fillRect(fx, base - h + 1, 2, Math.max(0, h - 2));
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(fx + (i % 2), base - Math.ceil(h / 2), 1, Math.ceil(h / 2) - 1);
      if (h >= 5) {
        ctx.fillStyle = '#fff3b0';
        ctx.fillRect(fx + (i % 2), base - h, 1, 1);
      }
    }
    if (Math.random() < 0.55) {
      this.particles.push({
        x: x + 1 + Math.random() * 10, y: y + 2 + Math.random() * 8, vx: (Math.random() - 0.5) * 6, vy: -22 - Math.random() * 10,
        color: Math.random() < 0.5 ? '#ff8a2a' : '#f2c14e', t: 0, life: 0.45, size: Math.random() < 0.25 ? 2 : 1,
      });
    }
    if (Math.random() < 0.06) {
      this.particles.push({ x: x + 3 + Math.random() * 6, y: y - 1, vx: 0, vy: -10, color: '#5d566a', t: 0, life: 0.8, size: 2 });
    }
  }

  private drawEnemy(g: Game, e: Game['enemies'][number], d: Pos, dt: number) {
    const ctx = this.ctx;
    if (this.bossIntro && this.drawRising(e, d)) return;
    // Foes turn to face the hero (thralls face whichever way they last walked).
    if (!e.ally && g.player.x !== e.x) this.facing.set(e.id, g.player.x < e.x ? -1 : 1);
    // Animation: an idle loop (bats beat their wings fast), and the attack pose while striking.
    const frames = enemyFrames(e.kind);
    const rate = e.kind === 'bat' || e.kind === 'imp' ? 7 : e.kind === 'wraith' || e.kind === 'voideye' ? 2.2 : isBoss(e) ? 1.6 : 2;
    const left = (this.strikes.get(e.id) ?? 0) - dt;
    if (left > 0) this.strikes.set(e.id, left);
    else this.strikes.delete(e.id);
    const striking = left > 0;
    // A summoned ghost is another player's hero, see-through and named.
    const spr = e.ghost
      ? heroSprite(e.ghost.hero as HeroId, {}, [], e.ghost.look, e.ghost.head)
      : striking ? frames.attack : frames.idle[Math.floor(this.time * rate + e.id * 0.37) % 2];
    const flying = e.kind === 'bat' || e.kind === 'wraith' || e.kind === 'imp' || e.kind === 'voideye' || Boolean(e.ghost);
    const bob = flying ? Math.round(Math.sin(this.time * (e.ghost ? 2 : 6) + e.id) * 1.5) : 0;
    const onWall = g.isWall(e.x, e.y);
    const alpha = e.ghost ? 0.62 : e.kind === 'wraith' ? (onWall ? 0.45 : 0.8) : 1;
    const { x, y } = this.drawSprite(e.id, spr, d, dt, alpha, bob, !e.ally);
    if (e.ghost) {
      ctx.fillStyle = '#9fe8ff';
      ctx.font = '5px Silkscreen, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(e.ghost.name.slice(0, 10), x + SPRITE_SIZE / 2, y - 2);
      ctx.textAlign = 'left';
      if (Math.random() < 0.15) this.particles.push({ x: x + 2 + Math.random() * 8, y: y + 10, vx: 0, vy: -8, color: '#9fe8ff', t: 0, life: 0.5, size: 1 });
    }
    if (e.elite) {
      ctx.strokeStyle = ELITES[e.elite].color;
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(this.time * 6 + e.id);
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 1.5, y - 1.5, SPRITE_SIZE + 3, SPRITE_SIZE + 3);
      ctx.globalAlpha = 1;
      if (e.shield > 0) {
        ctx.fillStyle = '#9fe8ff';
        ctx.fillRect(x - 2, y - 2, 3, 3);
      }
    }
    // Legion Banner: the thralls march in the banner's red, a glow at their feet.
    if (e.ally && g.r('banner')) {
      ctx.fillStyle = `rgba(210, 58, 70, ${0.3 + (this.motion() ? 0.1 * Math.sin(this.time * 4 + e.id) : 0)})`;
      ctx.beginPath();
      ctx.ellipse(x + SPRITE_SIZE / 2, y + SPRITE_SIZE, 6, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.ally && Math.random() < 0.08) {
      this.particles.push({ x: x + 4 + Math.random() * 4, y: y + 3, vx: 0, vy: -10, color: '#7ee081', t: 0, life: 0.4, size: 1 });
    }

    if (e.frozen > 0) {
      ctx.fillStyle = 'rgba(159, 232, 255, 0.45)';
      ctx.fillRect(x, y, SPRITE_SIZE, SPRITE_SIZE);
      ctx.strokeStyle = '#9fe8ff';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 0.5, y - 0.5, SPRITE_SIZE + 1, SPRITE_SIZE + 1);
    }
    if (e.burn > 0) this.drawAblaze(x, y, e.id, e.burn);
    // Hex Doll: pins stuck in a cursed foe, one for each doll; they jab when the curse bites.
    // Stormglass: a charged foe crackles until you hit it.
    if (e.charged && !e.dead) {
      const t = this.motion() ? Math.floor(this.time * 9 + e.id) : e.id;
      const bx = Math.round(x) + 1 + ((t * 5) % 11), by = Math.round(y) + 2 + ((t * 7) % 9);
      ctx.fillStyle = '#d8c8ff';
      for (const [ox, oy] of [[1, 0], [0, 1], [1, 2], [0, 3]]) ctx.fillRect(bx + ox, by + oy, 1, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx + 1, by + 1, 1, 1);
      // and a small bolt over its head
      const ox0 = Math.round(x) + SPRITE_SIZE - 3, oy0 = Math.round(y) - 3;
      ctx.fillStyle = '#1a1230';
      ctx.fillRect(ox0 - 1, oy0 - 1, 6, 8);
      ctx.fillStyle = '#c9b2ff';
      for (const [ox, oy, w] of [[2, 0, 2], [1, 1, 2], [0, 2, 4], [2, 3, 2], [1, 4, 2], [1, 5, 1]]) ctx.fillRect(ox0 + ox, oy0 + oy, w, 1);
    }
    if (e.hex > 0 && !e.dead) {
      const jab = this.jabs.get(e.id) ?? 0;
      const pins = Math.max(1, Math.min(3, e.hex - 1));
      for (let i = 0; i < pins; i++) {
        const px = Math.round(x) + SPRITE_SIZE - 4 - i * 4;
        const py = Math.round(y) - 1 + (i % 2) + (jab > 0 ? 2 : 0);
        ctx.fillStyle = '#d8d0e0';
        ctx.fillRect(px + 1, py + 2, 1, 1);
        ctx.fillRect(px + 2, py + 3, 1, 1);
        ctx.fillStyle = '#c38cff';
        ctx.fillRect(px, py, 2, 2);
        ctx.fillStyle = '#f0dcff';
        ctx.fillRect(px, py, 1, 1);
      }
      if (this.motion() && Math.random() < 0.05) this.particles.push({ x: x + 3 + Math.random() * 6, y: y + 4, vx: 0, vy: -9, color: '#9b6bd6', t: 0, life: 0.5, size: 1, grav: 0 });
    }
    if (e.asleep) {
      // Sleeping: a slow drift of z's.
      ctx.fillStyle = '#9aa3b5';
      ctx.font = '6px Silkscreen, monospace';
      const t = (this.time * 0.8 + e.id * 0.3) % 1;
      ctx.globalAlpha = 1 - t;
      ctx.fillText('z', x + SPRITE_SIZE - 2 + t * 3, y + 3 - t * 6);
      ctx.globalAlpha = 1;
    }
    if (e.rest > 0 && (e.kind === 'brute' || isBoss(e))) {
      ctx.fillStyle = '#9aa3b5';
      ctx.font = '6px Silkscreen, monospace';
      ctx.fillText('z', x + SPRITE_SIZE - 1, y + 2 - Math.sin(this.time * 3));
    }
    // health pips
    const pips = Math.min(e.maxHp, 6);
    const per = e.maxHp / pips;
    const total = pips * 2 + (pips - 1);
    const px = Math.round(d.x * TILE + (TILE - total) / 2);
    const py = Math.round(d.y * TILE + TILE - 1);
    for (let i = 0; i < pips; i++) {
      ctx.fillStyle = e.hp > i * per ? (e.ally ? '#7ee081' : '#d23a46') : '#2a1820';
      ctx.fillRect(px + i * 3, py, 2, 1);
    }
  }

  private drawTelegraphs(g: Game) {
    const ctx = this.ctx;
    const pulse = 0.25 + 0.2 * Math.sin(this.time * 10);
    // Boss attacks landing next turn: plague (green), bolts (violet) and the Guest's frost (ice blue).
    const WARN = {
      plague: { fill: '127, 154, 82', edge: '#b5e07a' },
      bolt: { fill: '155, 107, 214', edge: '#d3b0ff' },
      frost: { fill: '150, 205, 245', edge: '#e6f6ff' },
    };
    for (const w of g.warnings) {
      const px = w.x * TILE;
      const py = w.y * TILE;
      const c = WARN[w.kind];
      ctx.fillStyle = `rgba(${c.fill}, ${pulse + 0.1})`;
      ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = c.edge;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
      if (w.kind === 'frost') {
        // a snowflake forming in the middle of the tile
        ctx.fillStyle = c.edge;
        ctx.fillRect(px + 7, py + 4, 2, 8);
        ctx.fillRect(px + 4, py + 7, 8, 2);
        ctx.fillRect(px + 5, py + 5, 1, 1);
        ctx.fillRect(px + 10, py + 5, 1, 1);
        ctx.fillRect(px + 5, py + 10, 1, 1);
        ctx.fillRect(px + 10, py + 10, 1, 1);
      }
      if (Math.random() < 0.05) {
        this.particles.push({ x: px + 3 + Math.random() * 10, y: py + (w.kind === 'frost' ? 2 : 12), vx: 0, vy: w.kind === 'frost' ? 10 : -14, color: c.edge, t: 0, life: 0.4, size: 1 });
      }
    }
    for (const e of g.enemies) {
      if (e.dead || !e.aim) continue;
      for (const p of g.shotPath(e)) {
        ctx.fillStyle = `rgba(210, 58, 70, ${pulse})`;
        ctx.fillRect(p.x * TILE + 1, p.y * TILE + 1, TILE - 2, TILE - 2);
        ctx.fillStyle = 'rgba(255, 90, 100, 0.8)';
        const cx = p.x * TILE + TILE / 2;
        const cy = p.y * TILE + TILE / 2;
        if (e.aim.x) ctx.fillRect(cx - 3, cy, 6, 1);
        else ctx.fillRect(cx, cy - 3, 1, 6);
      }
    }
  }

  private drawSpikes(g: Game) {
    const ctx = this.ctx;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!g.isSpike(x, y)) continue;
        const px = x * TILE;
        const py = y * TILE;
        ctx.fillStyle = '#120c18';
        ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 3; j++) {
            const sx = px + 3 + i * 4;
            const sy = py + 4 + j * 4;
            ctx.fillStyle = '#5d667a';
            ctx.fillRect(sx, sy, 2, 2);
            ctx.fillStyle = '#c9d1e0';
            ctx.fillRect(sx, sy - 1, 1, 1);
          }
        }
      }
    }
  }

  /** Horde sparks: a spinning cyan shard that tops up the surge bar. */
  private drawSparks(g: Game, dt: number) {
    // Sparks still being pulled in are drawn in flight, not on the hero's tile.
    const landing = this.flying.filter((f) => f.kind === 'spark').length;
    let skip = landing;
    for (const p of g.sparks) {
      if (skip > 0 && p.x === g.player.x && p.y === g.player.y) {
        skip--;
        continue;
      }
      const cx = p.x * TILE + TILE / 2;
      const cy = p.y * TILE + TILE / 2 + Math.round(Math.sin(this.time * 4 + p.x) * 1);
      this.drawSparkAt(cx, cy, p.x + p.y, 1);
      if (Math.random() < dt * 4) {
        this.particles.push({ x: cx - 3 + Math.random() * 6, y: cy, vx: (Math.random() - 0.5) * 4, vy: -12 - Math.random() * 6, color: '#9fefff', t: 0, life: 0.6, size: 1 });
      }
    }
  }

  /** A spark: a glowing cyan diamond that narrows and widens as it turns. */
  private drawSparkAt(cx: number, cy: number, seed: number, size: number) {
    const ctx = this.ctx;
    const pulse = 0.4 + 0.2 * Math.sin(this.time * 5 + seed);
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, TILE * 0.85 * size);
    glow.addColorStop(0, `rgba(95, 227, 255, ${pulse})`);
    glow.addColorStop(1, 'rgba(95, 227, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - TILE, cy - TILE, TILE * 2, TILE * 2);
    const w = Math.max(1, Math.round(3 * size * Math.abs(Math.cos(this.time * 3 + seed))));
    const tall = Math.max(2, Math.round(4 * size));
    ctx.fillStyle = '#5fe3ff';
    for (let i = -tall; i <= tall; i++) {
      const half = Math.round(w * (1 - Math.abs(i) / (tall + 1)));
      ctx.fillRect(Math.round(cx) - half, Math.round(cy) + i, half * 2 || 1, 1);
    }
    ctx.fillStyle = '#e8fbff';
    ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 2, 1, 2);
  }

  /** Whirling Skulls: bone skulls with a violet glow, gliding round the hero two steps out. */
  private drawOrbit(g: Game, dt: number) {
    const n = g.r('orbit');
    if (!n) return;
    const ring = ORBIT_RING.length;
    // Glide toward the game's step, the short way round.
    const behind = (g.orbitStep - this.orbitShown + ring) % ring;
    this.orbitShown = behind < 0.02 ? g.orbitStep : (this.orbitShown + Math.min(behind, dt * 9)) % ring;
    const hero = this.disp.get(PLAYER_ID) ?? g.player;
    const ctx = this.ctx;
    for (let i = 0; i < n; i++) {
      const at = (this.orbitShown + Math.round((i * ring) / n)) % ring;
      const a = ORBIT_RING[Math.floor(at)];
      const b = ORBIT_RING[(Math.floor(at) + 1) % ring];
      const f = at - Math.floor(at);
      // Round the ring off into a circle so it reads as swirling.
      const ang = (p: Pos) => Math.atan2(p.y, p.x);
      let a0 = ang(a);
      let a1 = ang(b);
      if (a1 < a0 - Math.PI) a1 += Math.PI * 2;
      if (a0 < a1 - Math.PI) a0 += Math.PI * 2;
      const angle = a0 + (a1 - a0) * f;
      const r = 2.15 + 0.1 * Math.sin(this.time * 6 + i);
      const cx = (hero.x + Math.cos(angle) * r) * TILE + TILE / 2;
      const cy = (hero.y + Math.sin(angle) * r) * TILE + TILE / 2;
      const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, TILE * 0.7);
      glow.addColorStop(0, 'rgba(176, 124, 255, 0.55)');
      glow.addColorStop(1, 'rgba(176, 124, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - TILE, cy - TILE, TILE * 2, TILE * 2);
      const x = Math.round(cx) - 3;
      const y = Math.round(cy) - 3;
      ctx.fillStyle = '#e8dcc4';
      ctx.fillRect(x + 1, y, 5, 1);
      ctx.fillRect(x, y + 1, 7, 3);
      ctx.fillRect(x + 1, y + 4, 5, 1);
      ctx.fillRect(x + 2, y + 5, 3, 1);
      ctx.fillStyle = '#2a1640';
      ctx.fillRect(x + 1, y + 2, 2, 2);
      ctx.fillRect(x + 4, y + 2, 2, 2);
      ctx.fillStyle = '#b07cff';
      ctx.fillRect(x + 2, y + 2, 1, 1);
      ctx.fillRect(x + 5, y + 2, 1, 1);
      if (Math.random() < dt * 14) {
        this.particles.push({ x: cx + (Math.random() - 0.5) * 4, y: cy + (Math.random() - 0.5) * 4, vx: 0, vy: -4, color: Math.random() < 0.5 ? '#b07cff' : '#d3b0ff', t: 0, life: 0.45, size: 1 });
      }
    }
  }

  /** Bone Quiver: a pale dart streaking out, splintering on whatever stops it. */
  private drawDarts(dt: number) {
    const ctx = this.ctx;
    for (const d of this.darts) {
      const len = Math.max(1, Math.abs(d.x1 - d.x0), Math.abs(d.y1 - d.y0));
      d.t = Math.min(1, d.t + dt / (0.07 * len + 0.06));
      const x = (d.x0 + (d.x1 - d.x0) * d.t) * TILE + TILE / 2;
      const y = (d.y0 + (d.y1 - d.y0) * d.t) * TILE + TILE / 2;
      const dx = Math.sign(d.x1 - d.x0);
      const dy = Math.sign(d.y1 - d.y0);
      // A fading trail, then the shaft and a bright tip.
      for (let k = 1; k <= 7; k++) {
        ctx.fillStyle = `rgba(232, 220, 196, ${0.5 - k * 0.06})`;
        ctx.fillRect(Math.round(x - dx * k * 2) - 1, Math.round(y - dy * k * 2) - 1, 2, 2);
      }
      ctx.fillStyle = '#e8dcc4';
      ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(x + dx * 2), Math.round(y + dy * 2), 2, 2);
      if (d.t >= 1) this.burstParticles(d.x1, d.y1, d.hit ? '#e8dcc4' : '#8a7f9a', d.hit ? 10 : 4, d.hit ? 1.2 : 0.6);
    }
    this.darts = this.darts.filter((d) => d.t < 1);
  }

  /** Grave Magnet pulls: each pickup speeds up as it nears the hero, trailing light, then pops. */
  private drawFlying(dt: number) {
    const ctx = this.ctx;
    for (const f of this.flying) {
      f.t = Math.min(1, f.t + dt / FLIGHT_S);
      // Slow to leave, fast to arrive: the pull of the magnet.
      const e = f.t * f.t * f.t;
      // A little arc so it reads as flying, not sliding.
      const lift = Math.sin(Math.PI * f.t) * 0.6;
      const tx = f.x0 + (f.x1 - f.x0) * e;
      const ty = f.y0 + (f.y1 - f.y0) * e - lift;
      const cx = tx * TILE + TILE / 2;
      const cy = ty * TILE + TILE / 2;
      const color = f.kind === 'potion' ? '#ff6b78' : f.kind === 'spark' ? '#9fefff' : f.kind === 'shrine' ? '#d23a46' : f.kind === 'fountain' ? '#9fe8ff' : '#f2c14e';
      // The trail.
      if (Math.random() < 0.9) this.particles.push({ x: cx + (Math.random() - 0.5) * 4, y: cy + (Math.random() - 0.5) * 4, vx: 0, vy: 0, color, t: 0, life: 0.35, size: 1 });
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.35 * (1 - f.t * 0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(f.x0 * TILE + TILE / 2, f.y0 * TILE + TILE / 2);
      ctx.lineTo(cx, cy);
      ctx.stroke();
      ctx.restore();
      if (f.kind === 'spark') this.drawSparkAt(cx, cy, f.x0, 1);
      else if (f.kind === 'potion') ctx.drawImage(sprites().potion.normal, Math.round(cx - TILE / 2 + PAD), Math.round(cy - TILE / 2 + PAD));
      else {
        // A chest, shrine or fountain: a glowing block shrinking into the hero.
        const size = Math.round(TILE * (0.7 - 0.3 * e));
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(Math.round(cx - size / 2), Math.round(cy - size / 2), size, size);
        ctx.restore();
      }
      if (f.t >= 1) {
        this.burstParticles(f.x1, f.y1, color, 14, 1.2);
        if (f.kind === 'spark') this.say(this.floater(f.x1, f.y1, `+${HORDE_SPARK} SURGE`, '#5fe3ff', 0.9));
        if (f.kind === 'potion') this.healFlash = Math.max(this.healFlash, 0.5);
      }
    }
    this.flying = this.flying.filter((f) => f.t < 1);
  }

  private drawFeature(g: Game) {
    const f = g.feature;
    if (!f) return;
    // A chest or shrine the magnet is still pulling in shows in flight instead.
    if (this.flying.some((p) => p.kind === f.kind)) return;
    const ctx = this.ctx;
    const px = f.x * TILE;
    const py = f.y * TILE;
    const glow = f.used ? 0 : 0.4 + 0.3 * Math.sin(this.time * 3);
    const color = f.kind === 'shrine' ? '#d23a46' : f.kind === 'chest' ? '#f2c14e' : f.kind === 'forge' ? '#7fb4ff' : '#9fe8ff';
    if (!f.used) {
      ctx.fillStyle = color;
      ctx.globalAlpha = glow * 0.35;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = f.used ? 0.45 : 1;
    if (f.kind === 'shrine') {
      ctx.fillStyle = '#3a3346';
      ctx.fillRect(px + 4, py + 6, 8, 8);
      ctx.fillStyle = '#4b4259';
      ctx.fillRect(px + 3, py + 5, 10, 2);
      ctx.fillStyle = '#701826';
      ctx.fillRect(px + 6, py + 8, 4, 4);
      ctx.fillStyle = '#d23a46';
      ctx.fillRect(px + 7, py + 3, 2, 3);
    } else if (f.kind === 'chest') {
      ctx.fillStyle = '#5a3d22';
      ctx.fillRect(px + 3, py + 6, 10, 7);
      ctx.fillStyle = '#7a5532';
      ctx.fillRect(px + 3, py + 5, 10, 3);
      ctx.fillStyle = '#5d667a';
      ctx.fillRect(px + 3, py + 8, 10, 1);
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(px + 7, py + 8, 2, 2);
    } else if (f.kind === 'forge') {
      // an anvil over blue soulfire
      const flick = f.used ? 0 : Math.round(Math.sin(this.time * 9) * 1);
      ctx.fillStyle = '#1f4a63';
      ctx.fillRect(px + 4, py + 12, 8, 2);
      ctx.fillStyle = '#5fe3ff';
      ctx.fillRect(px + 5, py + 9 - flick, 2, 3 + flick);
      ctx.fillRect(px + 9, py + 10 + flick, 2, 2 - flick);
      ctx.fillStyle = '#5d667a';
      ctx.fillRect(px + 3, py + 4, 10, 3);
      ctx.fillRect(px + 6, py + 7, 4, 3);
      ctx.fillStyle = '#c9d1e0';
      ctx.fillRect(px + 3, py + 4, 10, 1);
      ctx.fillRect(px + 1, py + 5, 2, 1);
    } else {
      ctx.fillStyle = '#4b4259';
      ctx.fillRect(px + 2, py + 8, 12, 5);
      ctx.fillStyle = '#3e8db5';
      ctx.fillRect(px + 3, py + 9, 10, 2);
      ctx.fillStyle = '#9fe8ff';
      ctx.fillRect(px + 7, py + 3 + Math.round(Math.sin(this.time * 5)), 2, 5);
    }
    ctx.globalAlpha = 1;
  }

  private drawStairs(g: Game) {
    const ctx = this.ctx;
    const x = g.stairs.x * TILE;
    const y = g.stairs.y * TILE;
    if (g.stairsOpen) {
      const glow = 0.5 + 0.3 * Math.sin(this.time * 4);
      ctx.fillStyle = '#000';
      ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      const steps = ['#5a4a3a', '#43372b', '#2e251d', '#1a140f'];
      steps.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(x + 2 + i, y + 2 + i * 3, TILE - 4 - i * 2, 3);
      });
      ctx.strokeStyle = `rgba(242, 193, 78, ${glow})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
      ctx.globalCompositeOperation = 'lighter';
      const halo = ctx.createRadialGradient(x + TILE / 2, y + TILE / 2, 2, x + TILE / 2, y + TILE / 2, TILE * 1.3);
      halo.addColorStop(0, `rgba(242, 193, 78, ${0.25 * glow})`);
      halo.addColorStop(1, 'rgba(242, 193, 78, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(x - TILE, y - TILE, TILE * 3, TILE * 3);
      ctx.globalCompositeOperation = 'source-over';
      if (Math.random() < 0.15) {
        this.particles.push({ x: x + 2 + Math.random() * (TILE - 4), y: y + TILE - 3, vx: 0, vy: -14 - Math.random() * 8, color: Math.random() < 0.5 ? '#f2c14e' : '#fff2c0', t: 0, life: 0.7, size: 1, grav: -0.05 });
      }
    } else {
      ctx.fillStyle = '#1b1422';
      ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = '#2c2236';
      ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
      const glow = 0.35 + 0.25 * Math.sin(this.time * 2);
      ctx.fillStyle = `rgba(210, 58, 70, ${glow})`;
      // sealing rune
      ctx.fillRect(x + 7, y + 4, 2, 8);
      ctx.fillRect(x + 5, y + 6, 6, 1);
      ctx.fillRect(x + 5, y + 10, 6, 1);
    }
  }

  private updateCorpses(dt: number) {
    const ctx = this.ctx;
    this.corpses = this.corpses.filter((c) => (c.t += dt) < 0.09);
    for (const c of this.corpses) {
      const p = c.t / 0.09;
      ctx.globalAlpha = 1 - p;
      const spr = sprites()[c.kind];
      const x = Math.round(c.x * TILE + PAD);
      const y = Math.round(c.y * TILE + PAD + p * 4);
      ctx.drawImage(spr.white, x, y);
      ctx.globalAlpha = 1;
    }
  }

  /** Bronze shockwaves from the Bell-Ringer's toll, out past the tiles next door. */
  private drawRings(dt: number) {
    if (!this.rings.length) return;
    const ctx = this.ctx;
    this.rings = this.rings.filter((r) => (r.t += dt) < 0.6);
    for (const r of this.rings) {
      const p = r.t / 0.6;
      for (const [lag, color] of [[0, '#f2c14e'], [0.12, '#c9a24a']] as const) {
        const q = Math.max(0, p - lag);
        if (!q) continue;
        ctx.globalAlpha = (1 - q) * 0.9;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2 - q;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 4 + q * TILE * 1.6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Mage: two motes circle the hero while a Magic Missile is ready, and its target is marked. */
  private drawMissileReady(g: Game, pd: { x: number; y: number }) {
    const ctx = this.ctx;
    const cx = pd.x * TILE + TILE / 2;
    const cy = pd.y * TILE + TILE / 2;
    for (let i = 0; i < 2; i++) {
      const a = this.time * 3 + i * Math.PI;
      ctx.fillStyle = i ? '#e3d0ff' : '#b07cff';
      ctx.fillRect(Math.round(cx + Math.cos(a) * 6) - 1, Math.round(cy + Math.sin(a) * 3 - 2) - 1, 2, 2);
    }
    const t = g.missileTarget();
    if (!t) return;
    const d = this.disp.get(t.id) ?? t;
    const x = Math.round(d.x * TILE), y = Math.round(d.y * TILE);
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(this.time * 6);
    ctx.fillStyle = '#c9a6ff';
    for (const [ox, oy, w, h] of [[0, 0, 3, 1], [0, 0, 1, 3], [TILE - 3, 0, 3, 1], [TILE - 1, 0, 1, 3], [0, TILE - 1, 3, 1], [0, TILE - 3, 1, 3], [TILE - 3, TILE - 1, 3, 1], [TILE - 1, TILE - 3, 1, 3]]) ctx.fillRect(x + ox, y + oy, w, h);
    ctx.globalAlpha = 1;
  }

  private drawLines(dt: number) {
    const ctx = this.ctx;
    this.lines = this.lines.filter((l) => (l.t += dt) < l.life);
    for (const l of this.lines) {
      const a = 1 - l.t / l.life;
      const x1 = l.from.x * TILE + TILE / 2;
      const y1 = l.from.y * TILE + TILE / 2;
      const x2 = l.to.x * TILE + TILE / 2;
      const y2 = l.to.y * TILE + TILE / 2;
      ctx.strokeStyle = l.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      // jagged path for lightning
      const segs = 5;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const j = l.color === '#9fe8ff' ? (Math.random() - 0.5) * 6 : 0;
        ctx.lineTo(x1 + (x2 - x1) * t + j, y1 + (y2 - y1) * t + j);
      }
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  private drawParticles(dt: number) {
    const ctx = this.ctx;
    this.particles = this.particles.filter((p) => {
      // (a particle can wait a moment before it shows: a fuse burning along, a stream of drops)
      if (p.wait !== undefined && p.wait > 0) {
        p.wait -= dt;
        return true;
      }
      return (p.t += dt) < p.life;
    });
    // A cap on sparks, so the late floors' chain reactions can't swamp a slow machine (oldest go first).
    if (this.particles.length > MAX_PARTICLES) this.particles.splice(0, this.particles.length - MAX_PARTICLES);
    for (const p of this.particles) {
      if (p.wait !== undefined && p.wait > 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 90 * (p.grav ?? 1) * dt;
      p.vx *= 0.96;
      // chunks that land bounce once, low, and lie where they fall
      if (p.floor !== undefined && p.y > p.floor) {
        p.y = p.floor;
        p.vy = p.vy > 25 ? -p.vy * 0.3 : 0;
        p.vx *= 0.5;
      }
      ctx.globalAlpha = 1 - p.t / p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  private drawFloaters(dt: number) {
    if (this.quiet) {
      this.floaters = [];
      return;
    }
    const ctx = this.ctx;
    this.floaters = this.floaters.filter((f) => (f.t += dt) < f.life);
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      if (f.t < 0) continue;
      const p = f.t / f.life;
      // Numbers pop in big and settle; crits ("4!") stay larger.
      // Damage and healing read first: numbers are drawn larger than words.
      // (a combo, "x3", pops as big as a crit)
      const big = f.text.endsWith('!') || /^x\d+$/.test(f.text);
      const num = /^([+-]?\d+!?|x\d+)$/.test(f.text);
      const pop = f.t < 0.1 ? 1 + (1 - f.t / 0.1) * 0.7 : 1;
      const size = f.drop ? 8 : Math.round((num ? (big ? 13 : 11) : big ? 10 : 8) * pop);
      ctx.font = `${size}px Silkscreen, monospace`;
      const y = Math.round(f.y - p * 8 - (pop - 1) * 3);
      const half = ctx.measureText(tr(f.text)).width / 2;
      const x = Math.round(Math.min(BOARD_W - half - 1, Math.max(half + 1, f.x)));
      ctx.globalAlpha = p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1;
      ctx.fillStyle = '#000';
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) ctx.fillText(tr(f.text), x + ox, y + oy);
      ctx.fillStyle = f.color;
      ctx.fillText(tr(f.text), x, y);
      if (f.drop) {
        const dx = Math.round(x - half) - 7, dy = y - 7;
        for (const [grow, color] of [[1, '#000'], [0, '#b3233a']] as const) {
          ctx.fillStyle = color;
          for (const [ox, oy, w, h] of [[2, 0, 1, 2], [1, 2, 3, 1], [0, 3, 5, 3], [1, 6, 3, 1]]) ctx.fillRect(dx + ox - grow, dy + oy - grow, w + grow * 2, h + grow * 2);
        }
        ctx.fillStyle = '#ff8a98';
        ctx.fillRect(dx + 1, dy + 3, 1, 2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  /** Blade arcs: a bright crescent that sweeps across the foe and thins away. */
  private drawSlashes(dt: number) {
    const ctx = this.ctx;
    for (const s of this.slashes) {
      s.t += dt / (s.crit ? 0.22 : 0.16);
      const p = Math.min(1, s.t);
      const cx = s.x * TILE + TILE / 2;
      const cy = s.y * TILE + TILE / 2;
      // The arc sweeps across, perpendicular to the blow.
      const mid = s.ang + Math.PI / 2;
      const span = 1.6;
      const from = mid - span / 2 + p * 0.5;
      const to = from + span * Math.min(1, p * 2.2);
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = s.color ?? (s.crit ? '#ffe08a' : '#ffffff');
      ctx.lineWidth = s.crit ? 2.5 : 1.6;
      ctx.lineCap = 'round';
      ctx.shadowColor = s.color ?? (s.crit ? '#f2c14e' : '#ffffff');
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(cx - Math.cos(s.ang) * 3, cy - Math.sin(s.ang) * 3, s.crit ? 9 : 7, from, to);
      ctx.stroke();
      ctx.restore();
    }
    this.slashes = this.slashes.filter((s) => s.t < 1);
  }

  /** Rings of force where a blow lands or a foe falls. */
  private drawImpacts(dt: number) {
    const ctx = this.ctx;
    for (const im of this.impacts) {
      im.t += dt;
      // (a ring can wait a moment before it starts, for rings that follow one another out)
      if (im.t < 0) continue;
      const p = Math.min(1, im.t / im.life);
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.8;
      ctx.strokeStyle = im.color;
      ctx.lineWidth = Math.max(0.5, 2 * (1 - p));
      ctx.beginPath();
      ctx.arc(im.x * TILE + TILE / 2, im.y * TILE + TILE / 2, 2 + im.r * (1 - Math.pow(1 - p, 3)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    this.impacts = this.impacts.filter((im) => im.t < im.life);
  }

  /** Wall candles: flickering flames that throw a warm glow on the floor around them. */
  private drawCandles() {
    const ctx = this.ctx;
    for (const c of this.candles) {
      const f = Math.sin(this.time * 11 + c.phase) * 0.5 + Math.sin(this.time * 23 + c.phase * 2) * 0.3;
      const r = 26 + f * 4;
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(c.x + 1, c.y, 1, c.x + 1, c.y + 6, r);
      const fl = theme().flame;
      glow.addColorStop(0, `rgba(${fl?.glow ?? '255, 160, 70'}, 0.32)`);
      glow.addColorStop(1, `rgba(${fl?.glow ?? '255, 120, 40'}, 0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(c.x - r, c.y - r, r * 2, r * 2 + 6);
      ctx.globalCompositeOperation = 'source-over';
      const tall = f > 0.2 ? 1 : 0;
      ctx.fillStyle = fl?.flame ?? '#ff8a2a';
      ctx.fillRect(c.x, c.y - 1 - tall, 2, 2 + tall);
      ctx.fillStyle = fl?.tip ?? '#fff2c0';
      ctx.fillRect(c.x + (f > 0 ? 1 : 0), c.y, 1, 1);
      if (Math.random() < 0.02) {
        this.particles.push({ x: c.x + 1, y: c.y - 2, vx: (Math.random() - 0.5) * 3, vy: -8, color: fl?.spark ?? '#f2c14e', t: 0, life: 0.6, size: 1, grav: -0.1 });
      }
    }
  }

  /** Dust drifting through the light. */
  private drawMotes(dt: number) {
    if (this.quiet || this.contrast) return;
    const ctx = this.ctx;
    if (this.motes.length < 14 && Math.random() < dt * 4) {
      this.motes.push({ x: Math.random() * BOARD_W, y: Math.random() * BOARD_H, vx: (Math.random() - 0.5) * 3, vy: -1 - Math.random() * 2, t: 0, life: 4 + Math.random() * 4 });
    }
    this.motes = this.motes.filter((m) => (m.t += dt) < m.life);
    ctx.fillStyle = this.game ? zoneLook(this.game.zone).mote : '#e8dcc4';
    for (const m of this.motes) {
      m.x += (m.vx + Math.sin(this.time + m.life) * 1.5) * dt;
      m.y += m.vy * dt;
      ctx.globalAlpha = Math.sin((m.t / m.life) * Math.PI) * 0.35;
      ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  /** A new floor opens out of the dark, from the hero outward. */
  private drawEnter(g: Game, dt: number) {
    if (this.enter >= 1) return;
    this.enter = Math.min(1, this.enter + dt / 0.55);
    const ctx = this.ctx;
    const p = 1 - Math.pow(1 - this.enter, 3);
    const cx = g.player.x * TILE + TILE / 2;
    const cy = g.player.y * TILE + TILE / 2;
    const r = Math.max(1, 6 + p * Math.hypot(BOARD_W, BOARD_H));
    ctx.save();
    ctx.fillStyle = boardBack();
    ctx.beginPath();
    ctx.rect(-10, -10, BOARD_W + 20, BOARD_H + 20);
    ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.strokeStyle = `rgba(242, 193, 78, ${0.5 * (1 - p)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** Act II: green plague mist rolling over its tiles, thicker at the middle. */
  private drawMist(g: Game) {
    if (!g.config.story?.mist) return;
    const ctx = this.ctx;
    if (this.contrast) {
      // High contrast: the mist as a clear striped tile instead of soft fog.
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (!g.inMist(x, y)) continue;
          ctx.fillStyle = 'rgba(120, 220, 90, 0.28)';
          ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
          ctx.fillStyle = 'rgba(170, 240, 120, 0.7)';
          for (let k = -TILE; k < TILE; k += 4) {
            for (let j = 0; j < TILE; j++) {
              const xx = k + j;
              if (xx >= 0 && xx < TILE) ctx.fillRect(x * TILE + xx, y * TILE + j, 1, 1);
            }
          }
        }
      }
      return;
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!g.inMist(x, y)) continue;
        // a steady green haze over the whole tile, so its edges are plain to see
        ctx.fillStyle = `rgba(110, 200, 80, ${0.2 + 0.04 * Math.sin(this.time * 1.5 + x + y)})`;
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        ctx.fillStyle = 'rgba(170, 240, 120, 0.35)';
        const m = (a: number, b: number) => g.inBounds(a, b) && g.inMist(a, b);
        if (!m(x, y - 1)) ctx.fillRect(x * TILE, y * TILE, TILE, 1);
        if (!m(x, y + 1)) ctx.fillRect(x * TILE, y * TILE + TILE - 1, TILE, 1);
        if (!m(x - 1, y)) ctx.fillRect(x * TILE, y * TILE, 1, TILE);
        if (!m(x + 1, y)) ctx.fillRect(x * TILE + TILE - 1, y * TILE, 1, TILE);
        for (let i = 0; i < 3; i++) {
          const t = this.time * (0.5 + i * 0.17) + x * 1.3 + y * 0.7 + i * 2.1;
          const cx = x * TILE + TILE / 2 + Math.sin(t) * TILE * 0.22;
          const cy = y * TILE + TILE / 2 + Math.cos(t * 0.8) * TILE * 0.18;
          const r = TILE * (0.75 + 0.1 * Math.sin(t * 1.3));
          const a = 0.26 + 0.06 * Math.sin(t * 0.9);
          const fog = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
          fog.addColorStop(0, `rgba(130, 200, 90, ${a})`);
          fog.addColorStop(0.6, `rgba(100, 170, 70, ${a * 0.5})`);
          fog.addColorStop(1, 'rgba(90, 150, 60, 0)');
          ctx.fillStyle = fog;
          ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        }
        if (!this.quiet && Math.random() < 0.04) {
          this.particles.push({ x: x * TILE + Math.random() * TILE, y: y * TILE + TILE * 0.7, vx: (Math.random() - 0.5) * 4, vy: -5, color: '#9be36a', t: 0, life: 1.2, size: 1 });
        }
      }
    }
  }

  /** Low fog drifting across the floor in slow, soft banks. */
  private drawFog() {
    if (this.quiet || this.contrast) return;
    const ctx = this.ctx;
    for (let i = 0; i < 3; i++) {
      const t = this.time * (0.05 + i * 0.02) + i * 2.1;
      const x = ((Math.sin(t) * 0.5 + 0.5) * 1.4 - 0.2) * BOARD_W;
      const y = (0.3 + i * 0.25 + Math.sin(t * 1.7) * 0.08) * BOARD_H;
      const r = BOARD_W * (0.45 + i * 0.1);
      const fog = ctx.createRadialGradient(x, y, 0, x, y, r);
      fog.addColorStop(0, 'rgba(140, 125, 170, 0.045)');
      fog.addColorStop(1, 'rgba(140, 125, 170, 0)');
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, BOARD_W, BOARD_H);
    }
  }

  private drawLighting(g: Game) {
    const ctx = this.ctx;
    const d = this.disp.get(PLAYER_ID) ?? g.player;
    const cx = d.x * TILE + TILE / 2;
    const cy = d.y * TILE + TILE / 2;
    const flicker = Math.sin(this.time * 9) * 1.5 + Math.sin(this.time * 23) * 0.8;
    // The hero carries a little warm light of their own.
    if (!this.quiet) {
      ctx.globalCompositeOperation = 'lighter';
      const warm = ctx.createRadialGradient(cx, cy - 2, 1, cx, cy - 2, 30 + flicker);
      // (round the hero, not over them)
      warm.addColorStop(0, 'rgba(255, 180, 110, 0.03)');
      warm.addColorStop(0.24, 'rgba(255, 180, 110, 0.03)');
      warm.addColorStop(0.44, 'rgba(255, 176, 104, 0.13)');
      warm.addColorStop(1, 'rgba(255, 140, 60, 0)');
      ctx.fillStyle = warm;
      ctx.fillRect(cx - 40, cy - 40, 80, 80);
      ctx.globalCompositeOperation = 'source-over';
    }
    // Candles and lanterns push the darkness back.
    const light = Math.min(5, g.r('candle') + g.r('lantern'));
    const zone = this.hall ? hallLook(zoneLook(g.zone)) : this.belfry ? belfryLook(zoneLook(g.zone)) : zoneLook(g.zone);
    // In the Abyss the dark closes right in; candles and lanterns push it back.
    const dark = zone.id === 'abyss';
    const inner = dark ? 8 + light * 6 + flicker : 18 + light * 4 + flicker;
    const outer = dark ? 40 + light * 12 + flicker * 2 : 95 + light * 14 + flicker * 2;
    // The Abyss's darkness is part of its challenge, so it stays even in high contrast;
    // elsewhere the dark is softer, and gone in high contrast.
    // Where Death walks (floor 150 and down, 60 in the Daily's Hunt) the light reaches less far, so depth reads at a glance.
    const deathly = !dark && Boolean(g.config.reaper) && g.floor >= g.reaperFloor() && g.mode !== 'horde';
    if (dark || !this.contrast) this.drawLightMap(g, cx, cy, deathly ? inner * 0.8 : inner, deathly ? outer * 0.62 : outer, dark, [themedLight(zone.light[0]), themedDark(zone.light[1])]);
    if (this.contrast) return;
    if (deathly) {
      // and what light there is runs cold
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#b9bfe6';
      ctx.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
      ctx.globalCompositeOperation = 'source-over';
    }
    // A soft vignette, so the board sinks into the dark at its edges.
    const edge = 10;
    for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [
      [0, 0, 0, edge, 0, 0, BOARD_W, edge],
      [0, BOARD_H, 0, BOARD_H - edge, 0, BOARD_H - edge, BOARD_W, edge],
      [0, 0, edge, 0, 0, 0, edge, BOARD_H],
      [BOARD_W, 0, BOARD_W - edge, 0, BOARD_W - edge, 0, edge, BOARD_H],
    ]) {
      const v = ctx.createLinearGradient(x0, y0, x1, y1);
      v.addColorStop(0, `rgba(4, 2, 8, ${0.4 * brightLevel(this.brightness).dark})`);
      v.addColorStop(1, 'rgba(4, 2, 8, 0)');
      ctx.fillStyle = v;
      ctx.fillRect(rx, ry, rw, rh);
    }
    if (this.healFlash > 0) {
      ctx.fillStyle = `rgba(126, 224, 129, ${this.healFlash * 0.15})`;
      ctx.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
    }
  }

  /**
   * The dark, with every light cutting its own pool out of it: the hero's lantern, wall candles,
   * lava, the open stairs, potions, burning and frozen foes, bosses, and bolts in flight. Each
   * then adds a touch of its own colour.
   */
  private lightCanvas: HTMLCanvasElement | null = null;
  private drawLightMap(g: Game, cx: number, cy: number, inner: number, outer: number, dark: boolean, tones: [string, string]) {
    // (soft pools of light: half the board's detail looks the same and costs a quarter as much)
    const LS = 2;
    const cw = (BOARD_W + 20) * LS;
    const ch = (BOARD_H + 20) * LS;
    if (!this.lightCanvas || this.lightCanvas.width !== cw) {
      this.lightCanvas = document.createElement('canvas');
      this.lightCanvas.width = cw;
      this.lightCanvas.height = ch;
    }
    const lc = this.lightCanvas.getContext('2d')!;
    lc.setTransform(LS, 0, 0, LS, 10 * LS, 10 * LS);
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
    lc.fillStyle = dark ? 'rgba(3, 1, 8, 0.92)' : tones[1];
    lc.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
    // Lights: [x, y, radius, how much dark it lifts, colour to tint with (r,g,b), tint strength]
    type Light = [number, number, number, number, string, number];
    const lights: Light[] = [];
    const t = this.time;
    const fl = (k: number) => Math.sin(t * 9 + k) * 0.6 + Math.sin(t * 21 + k * 1.7) * 0.4;
    // The hero's own light, tinted by what they carry.
    const heroTint = g.r('ember') || g.r('wildfire') ? '255,140,60' : g.r('frost') ? '140,200,255' : g.r('storm') ? '180,210,255' : '255,180,110';
    lights.push([cx, cy, outer, 1, heroTint, 0.1]);
    const k = dark ? 0.6 : 1;
    for (const c of this.candles) lights.push([c.x + 1, c.y + 2, ((this.hall?.reach() ?? 30) + fl(c.phase) * 3) * k, 0.85, this.hall?.rgb() ?? (this.belfry && '255,206,130') ?? theme().flame?.glow.replace(/ /g, '') ?? '255,150,60', 0.12]);
    if (g.zone !== undefined) {
      let lava = 0;
      for (let y = 0; y < H && lava < 18; y++) {
        for (let x = 0; x < W && lava < 18; x++) {
          if (!g.isLava(x, y)) continue;
          lava++;
          lights.push([x * TILE + TILE / 2, y * TILE + TILE / 2, (20 + fl(x * 3 + y) * 2) * k, 0.7, '255,110,30', 0.14]);
        }
      }
    }
    if (g.stairsOpen) lights.push([g.stairs.x * TILE + TILE / 2, g.stairs.y * TILE + TILE / 2, 30 * k, 0.75, '242,193,78', 0.14]);
    if (g.potion) lights.push([g.potion.x * TILE + TILE / 2, g.potion.y * TILE + TILE / 2, 18 * k, 0.6, '235,60,80', 0.12]);
    if (g.vault) lights.push([g.vault.x * TILE + TILE / 2, g.vault.y * TILE + TILE / 2, 24 * k, 0.7, '242,193,78', 0.14]);
    for (const e of g.enemies) {
      if (e.dead || e.ally) continue;
      const d = this.disp.get(e.id) ?? e;
      const ex = d.x * TILE + TILE / 2;
      const ey = d.y * TILE + TILE / 2;
      if (isBoss(e)) lights.push([ex, ey, 34 * k, 0.55, '210,40,60', 0.16]);
      else if (e.burn > 0) lights.push([ex, ey, 18 * k, 0.6, '255,130,40', 0.16]);
      else if (e.frozen > 0) lights.push([ex, ey, 14 * k, 0.45, '150,210,255', 0.12]);
    }
    // Bolts, arrows and missiles light the way as they fly.
    for (const ln of this.lines) {
      const p = 1 - ln.t / ln.life;
      if (p <= 0) continue;
      const rgb = ln.color === '#c9a6ff' ? '190,140,255' : ln.color === '#9fe8ff' ? '160,230,255' : '255,240,210';
      lights.push([ln.to.x * TILE + TILE / 2, ln.to.y * TILE + TILE / 2, 30 * p, 0.8 * p, rgb, 0.2 * p]);
    }
    // Flashes of light from blows, kills and spells.
    for (const f of this.flares) {
      if (f.t < 0) continue;
      const a = (1 - f.t / f.life) ** 1.5;
      lights.push([f.x, f.y, f.r * (0.7 + 0.3 * a), 0.95 * a, f.rgb, 0.28 * a]);
    }
    // Cut each pool of light out of the dark.
    lc.globalCompositeOperation = 'destination-out';
    for (const [x, y, r, lift] of lights) {
      if (r <= 1) continue;
      const g2 = lc.createRadialGradient(x, y, 0, x, y, r);
      const isHero = x === cx && y === cy && r === outer;
      g2.addColorStop(0, `rgba(0,0,0,${lift})`);
      g2.addColorStop(isHero ? Math.min(0.9, inner / outer) : 0.35, `rgba(0,0,0,${lift * 0.85})`);
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g2;
      lc.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    // The Abyss's dark is part of its challenge, so the Brightness setting leaves it as it is.
    ctx.globalAlpha = dark ? 1 : 0.8 * brightLevel(this.brightness).dark;
    ctx.drawImage(this.lightCanvas, -10, -10, BOARD_W + 20, BOARD_H + 20);
    ctx.restore();
    // Each light's own colour, added on top.
    if (this.quiet) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, r, , rgb, tint] of lights) {
      if (tint <= 0.01 || r <= 1) continue;
      const g3 = ctx.createRadialGradient(x, y, 0, x, y, r * 0.7);
      // (the hero's own light falls round them, not on them: laid over, it turned their dark lines brown)
      const own = x === cx && y === cy && r === outer;
      g3.addColorStop(0, `rgba(${rgb},${own ? 0.02 : tint})`);
      if (own) {
        g3.addColorStop(Math.min(0.5, 7 / (r * 0.7)), `rgba(${rgb},0.02)`);
        g3.addColorStop(Math.min(0.7, 13 / (r * 0.7)), `rgba(${rgb},${tint * 0.8})`);
      }
      g3.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g3;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- background ----------

  /** High contrast: flat dark floors on a faint grid, and walls as light stone with bright edges. */
  private buildContrastBackground(g: Game): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = BOARD_W;
    c.height = BOARD_H;
    const ctx = c.getContext('2d')!;
    this.candles = [];
    const zone = zoneLook(g.zone);
    const wallAt = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && g.walls[y * W + x];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const px = x * TILE;
        const py = y * TILE;
        if (wallAt(x, y)) {
          ctx.fillStyle = mixColor(zone.wall.top, '#ffffff', 0.35);
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          for (let row = 0; row < 3; row++) ctx.fillRect(px + 2, py + 4 + row * 4, TILE - 4, 1);
          ctx.fillStyle = '#f6f0ff';
          if (!wallAt(x, y - 1)) ctx.fillRect(px, py, TILE, 1);
          if (!wallAt(x, y + 1)) ctx.fillRect(px, py + TILE - 1, TILE, 1);
          if (!wallAt(x - 1, y)) ctx.fillRect(px, py, 1, TILE);
          if (!wallAt(x + 1, y)) ctx.fillRect(px + TILE - 1, py, 1, TILE);
        } else {
          ctx.fillStyle = mixColor(zone.floor[0], '#000000', 0.35);
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = 'rgba(255,255,255,0.07)';
          ctx.fillRect(px, py, TILE, 1);
          ctx.fillRect(px, py, 1, TILE);
        }
      }
    }
    // water, lava and bone piles, as on the normal board
    this.drawStaticGround(ctx, g);
    return c;
  }

  private buildBackground(g: Game): HTMLCanvasElement {
    if (this.contrast) return this.buildContrastBackground(g);
    const c = document.createElement('canvas');
    c.width = BOARD_W;
    c.height = BOARD_H;
    const ctx = c.getContext('2d')!;
    let rng = mulberry32(hashSeed(g.seed, 'decor', g.lookFloor));
    this.candles = [];
    const boss = g.isBossFloor();
    const zone = this.hall ? hallLook(zoneLook(g.zone)) : this.belfry ? belfryLook(zoneLook(g.zone)) : zoneLook(g.zone);
    const floorTones = boss ? zone.bossFloor : zone.floor;
    const wall = zone.wall;
    // Real walls only: bone piles block like walls but are drawn as heaps.
    const wallAt = (x: number, y: number) => g.walls[y * W + x];

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        rng = tileRng(g, 'decor-floor', x, y);
        const px = x * TILE;
        const py = y * TILE;
        if (wallAt(x, y)) continue;
        ctx.fillStyle = floorTones[Math.floor(rng() * floorTones.length)];
        ctx.fillRect(px, py, TILE, TILE);
        if (zone.floorStyle === 'dirt') {
          // packed earth: no flagstones, just grit
          for (let k = 0; k < 5; k++) {
            ctx.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(255,240,210,0.05)';
            ctx.fillRect(px + Math.floor(rng() * 15), py + Math.floor(rng() * 15), 1, 1);
          }
        } else if (zone.floorStyle === 'boards') {
          // floorboards, with staggered joints
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          for (let b = 3; b < TILE; b += 4) ctx.fillRect(px, py + b, TILE, 1);
          for (let b = 0; b < 4; b++) ctx.fillRect(px + ((x * 5 + y * 3 + b * 7) % 13) + 1, py + b * 4, 1, 3);
          ctx.fillStyle = 'rgba(255,220,170,0.04)';
          ctx.fillRect(px, py, TILE, 1);
        } else {
          // Flagstones: one slab or two, each with a lit top-left edge, a shadowed
          // bottom-right edge, dark grout between, a little grit and a worn middle.
          const split = rng();
          const slabs: [number, number, number, number][] =
            split < 0.18 ? [[0, 0, TILE, 8], [0, 8, TILE, 8]] : split < 0.32 ? [[0, 0, 8, TILE], [8, 0, 8, TILE]] : [[0, 0, TILE, TILE]];
          for (const [sx, sy, sw, sh] of slabs) {
            const x0 = px + sx;
            const y0 = py + sy;
            // Each slab a shade lighter or darker than its neighbours.
            ctx.fillStyle = rng() < 0.4 ? `rgba(255,240,220,${0.01 + rng() * 0.025})` : `rgba(0,0,0,${0.06 + rng() * 0.14})`;
            ctx.fillRect(x0, y0, sw, sh);
            ctx.fillStyle = 'rgba(255,240,220,0.045)';
            ctx.fillRect(x0, y0, sw - 1, 1);
            ctx.fillRect(x0, y0 + 1, 1, sh - 2);
            ctx.fillStyle = 'rgba(0,0,0,0.28)';
            ctx.fillRect(x0 + 1, y0 + sh - 2, sw - 2, 1);
            ctx.fillRect(x0 + sw - 2, y0 + 1, 1, sh - 2);
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.fillRect(x0, y0 + sh - 1, sw, 1);
            ctx.fillRect(x0 + sw - 1, y0, 1, sh);
          }
          for (let k = 0; k < 4; k++) {
            ctx.fillStyle = rng() < 0.7 ? 'rgba(0,0,0,0.28)' : 'rgba(255,240,220,0.06)';
            ctx.fillRect(px + 1 + Math.floor(rng() * 13), py + 1 + Math.floor(rng() * 13), 1, 1);
          }
        }
        const r = rng();
        if (r < 0.12) {
          // crack
          ctx.fillStyle = 'rgba(0,0,0,0.5)';
          let cx = px + 3 + Math.floor(rng() * 8);
          let cy = py + 3 + Math.floor(rng() * 8);
          for (let i = 0; i < 4; i++) {
            ctx.fillRect(cx, cy, 1, 1);
            cx += rng() < 0.5 ? 1 : -1;
            cy += 1;
          }
        } else if (r < 0.18 && zone.id !== 'crypt') {
          this.zoneDecor(ctx, zone.id, px, py, rng);
        } else if (r < 0.18) {
          // scattered bones
          ctx.fillStyle = '#6d6455';
          const bx = px + 3 + Math.floor(rng() * 7);
          const by = py + 4 + Math.floor(rng() * 7);
          ctx.fillRect(bx, by, 4, 1);
          ctx.fillRect(bx - 1, by - 1, 1, 1);
          ctx.fillRect(bx + 4, by + 1, 1, 1);
        } else if (r < 0.21) {
          // blood stain
          ctx.fillStyle = 'rgba(112, 24, 38, 0.6)';
          const bx = px + 4 + Math.floor(rng() * 5);
          const by = py + 4 + Math.floor(rng() * 5);
          ctx.fillRect(bx, by, 3, 2);
          ctx.fillRect(bx + 1, by - 1, 2, 4);
        }
      }
    }
    // Ambient shade: floor darkens into the corners where it meets a wall at its side.
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (wallAt(x, y)) continue;
        const px = x * TILE;
        const py = y * TILE;
        const shade = (alpha: number, rx: number, ry: number, rw: number, rh: number) => {
          ctx.fillStyle = `rgba(0,0,0,${alpha})`;
          ctx.fillRect(rx, ry, rw, rh);
        };
        if (x > 0 && wallAt(x - 1, y)) {
          shade(0.32, px, py, 1, TILE);
          shade(0.18, px + 1, py, 1, TILE);
          shade(0.08, px + 2, py, 1, TILE);
        }
        if (x + 1 < W && wallAt(x + 1, y)) {
          shade(0.32, px + TILE - 1, py, 1, TILE);
          shade(0.18, px + TILE - 2, py, 1, TILE);
          shade(0.08, px + TILE - 3, py, 1, TILE);
        }
        if (y + 1 < H && wallAt(x, y + 1)) {
          shade(0.2, px, py + TILE - 1, TILE, 1);
          shade(0.08, px, py + TILE - 2, TILE, 1);
        }
      }
    }
    // walls drawn after floor so their drop shadows fall onto it
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        rng = tileRng(g, 'decor-wall', x, y);
        if (!wallAt(x, y)) continue;
        const px = x * TILE;
        const py = y * TILE;
        const open = y + 1 < H && !wallAt(x, y + 1);
        // drop shadow onto the floor below, fading out
        if (open) {
          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.fillRect(px, py + TILE, TILE, 2);
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(px, py + TILE + 2, TILE, 2);
        }
        ctx.fillStyle = wall.base;
        ctx.fillRect(px, py, TILE, TILE);
        // lit top edge (brighter where open floor lies behind it), and a darker front face where the wall meets open floor
        ctx.fillStyle = wall.top;
        ctx.fillRect(px, py, TILE, 1);
        if (y === 0 || !wallAt(x, y - 1)) {
          ctx.fillStyle = 'rgba(255,240,220,0.3)';
          ctx.fillRect(px, py, TILE, 1);
        }
        ctx.fillStyle = wall.face;
        ctx.fillRect(px, py + 1, TILE, 2);
        if (open) {
          ctx.fillStyle = wall.front;
          ctx.fillRect(px, py + TILE - 4, TILE, 4);
          ctx.fillStyle = wall.edge;
          ctx.fillRect(px, py + TILE - 1, TILE, 1);
        }
        ctx.fillStyle = wall.brick;
        if (zone.wallStyle === 'plank') {
          // upright boards with a nail or two
          for (let bx = px + 3; bx < px + TILE; bx += 4) ctx.fillRect(bx, py + 3, 1, open ? 9 : 13);
          ctx.fillStyle = '#a89a80';
          ctx.fillRect(px + 1 + (x % 2) * 4, py + 5, 1, 1);
          ctx.fillRect(px + 9 + (y % 2) * 4, py + 10, 1, 1);
        } else if (zone.wallStyle === 'rock') {
          // rough-hewn rock, no courses
          for (let k = 0; k < 4; k++) ctx.fillRect(px + Math.floor(rng() * 12), py + 4 + Math.floor(rng() * 8), 2 + Math.floor(rng() * 3), 1 + Math.floor(rng() * 2));
          ctx.fillStyle = wall.top;
          ctx.fillRect(px + 2 + Math.floor(rng() * 10), py + 4 + Math.floor(rng() * 6), 2, 1);
        } else {
          // bricks, each its own shade, with a lit top edge and the odd chip
          for (let row = 0; row < 3; row++) {
            const by = py + 4 + row * 4;
            const off = row % 2 ? 4 : 0;
            for (let bx = px + off - 8; bx < px + TILE; bx += 8) {
              const x0 = Math.max(px, bx + 1);
              const x1 = Math.min(px + TILE, bx + 8);
              if (x1 <= x0) continue;
              ctx.fillStyle = rng() < 0.5 ? `rgba(255,240,220,${rng() * 0.07})` : `rgba(0,0,0,${rng() * 0.18})`;
              ctx.fillRect(x0, by, x1 - x0, 3);
              ctx.fillStyle = 'rgba(255,240,220,0.06)';
              ctx.fillRect(x0, by, x1 - x0, 1);
              if (rng() < 0.12) {
                ctx.fillStyle = 'rgba(0,0,0,0.35)';
                ctx.fillRect(x0 + Math.floor(rng() * Math.max(1, x1 - x0 - 1)), by + 1, 1, 1);
              }
            }
            ctx.fillStyle = wall.brick;
            ctx.fillRect(px, by + 3, TILE, 1);
            for (let bx = px + off; bx < px + TILE; bx += 8) ctx.fillRect(bx, by, 1, 3);
          }
        }
        // The whole block a touch lighter than the floor around it, so walls read at a glance.
        ctx.fillStyle = 'rgba(255,240,220,0.06)';
        ctx.fillRect(px, py, TILE, TILE);
        // Sides that face open floor fall into shadow, so walls read as solid blocks.
        if (x > 0 && !wallAt(x - 1, y)) {
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(px, py + 1, 1, TILE - 1);
        }
        if (x + 1 < W && !wallAt(x + 1, y)) {
          ctx.fillStyle = 'rgba(0,0,0,0.4)';
          ctx.fillRect(px + TILE - 1, py + 1, 1, TILE - 1);
        }
        if (rng() < 0.25) {
          ctx.fillStyle = wall.moss;
          ctx.fillRect(px + 2 + Math.floor(rng() * 10), py + 3, 3, 2);
        }
        if (rng() < 0.15 && !this.hall && !this.belfry) {
          // wall candle; its flame and glow are drawn live
          const cx = px + 6 + Math.floor(rng() * 4);
          ctx.fillStyle = '#e8dcc4';
          ctx.fillRect(cx, py + 6, 2, 4);
          ctx.fillStyle = '#c9b99a';
          ctx.fillRect(cx, py + 9, 2, 1);
          this.candles.push({ x: cx, y: py + 5, phase: rng() * 10 });
        }
      }
    }
    // A theme with its own materials rebuilds the floors and walls, keeping a hint of the zone's colour.
    const art = theme().id;
    if (hasBoardArt(art)) {
      paintBoard(art, { ctx, w: W, h: H, tile: TILE, wallAt, rng: mulberry32(hashSeed(g.seed, 'theme', g.lookFloor)), tileRng: (pass, x, y) => tileRng(g, `theme-${pass}`, x, y), boss, candles: this.candles });
      if (zone.id !== 'crypt') {
        ctx.globalCompositeOperation = 'color';
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = zone.color;
        ctx.fillRect(0, 0, BOARD_W, BOARD_H);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    this.lavaGlow(ctx, g, wallAt);
    this.drawStaticGround(ctx, g);
    if (this.hall) {
      this.candles = HordeHall.paint(ctx, g, wallAt);
      return c;
    }
    if (this.belfry) {
      this.candles = this.belfry.paint(ctx, g, wallAt);
      return c;
    }
    this.deepDetail(ctx, g, wallAt);
    if (this.harvest) this.harvestDetail(ctx, g, wallAt);
    // (nothing stays frozen over lava)
    if (this.midwinter && !(newLook() && g.zone.def.id === 'burning')) this.winterDetail(ctx, g, wallAt);
    return c;
  }

  /**
   * The Harvest Feast, carried down from the Hollow: fallen leaves on the flagstones, drifts
   * banked against the walls, and pumpkins, gourds and sheaves of wheat tucked along them.
   */
  private harvestDetail(ctx: CanvasRenderingContext2D, g: Game, wallAt: (x: number, y: number) => boolean) {
    // Its own random stream, so the rest of the decoration stays as it was.
    let rng = mulberry32(hashSeed(g.seed, 'harvest', g.lookFloor));
    // (muted, so candlelight, the stairs and the hero stay the brightest things on the board)
    const LEAVES = ['#7a2f26', '#8a5a2a', '#8f6d2c', '#6e3f1c', '#5c2d14', '#93582a'];
    const leaf = (x: number, y: number) => {
      const c = LEAVES[Math.floor(rng() * LEAVES.length)];
      ctx.fillStyle = c;
      // a slanted leaf, one way or the other, with a dark stalk
      const flip = rng() < 0.5;
      ctx.fillRect(x + (flip ? 1 : 0), y, 2, 1);
      ctx.fillRect(x + (flip ? 0 : 1), y + 1, 2, 1);
      ctx.fillStyle = 'rgba(40, 20, 10, 0.6)';
      ctx.fillRect(x + (flip ? 3 : -1), y + (flip ? -1 : 2), 1, 1);
    };
    const pumpkin = (x: number, y: number) => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(x, y + 5, 7, 1);
      ctx.fillStyle = '#b8561a';
      ctx.fillRect(x, y + 1, 7, 4);
      ctx.fillRect(x + 1, y, 5, 6);
      ctx.fillStyle = '#e07a26';
      ctx.fillRect(x + 1, y + 1, 2, 3);
      ctx.fillRect(x + 4, y + 1, 2, 3);
      ctx.fillStyle = '#ffb35a';
      ctx.fillRect(x + 1, y + 1, 1, 1);
      ctx.fillStyle = '#4a6a2a';
      ctx.fillRect(x + 3, y - 1, 1, 2);
      ctx.fillRect(x + 4, y - 1, 1, 1);
    };
    const gourd = (x: number, y: number) => {
      const body = rng() < 0.5 ? '#d9b84a' : '#7a9a3a';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(x, y + 4, 4, 1);
      ctx.fillStyle = body;
      ctx.fillRect(x, y + 2, 4, 2);
      ctx.fillRect(x + 1, y, 2, 2);
      ctx.fillStyle = 'rgba(255, 250, 220, 0.4)';
      ctx.fillRect(x + 1, y + 2, 1, 1);
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(x + 2, y - 1, 1, 1);
    };
    const sheaf = (x: number, y: number) => {
      // ears fanned out at the top, stalks gathered at a twine tie, splayed at the foot
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(x, y + 8, 5, 1);
      ctx.fillStyle = '#ecd27a';
      ctx.fillRect(x - 1, y, 1, 2);
      ctx.fillRect(x + 1, y - 1, 1, 2);
      ctx.fillRect(x + 3, y - 1, 1, 2);
      ctx.fillRect(x + 5, y, 1, 2);
      ctx.fillStyle = '#c4a046';
      ctx.fillRect(x, y + 1, 1, 2);
      ctx.fillRect(x + 4, y + 1, 1, 2);
      ctx.fillRect(x + 1, y + 1, 3, 7);
      ctx.fillRect(x, y + 6, 1, 2);
      ctx.fillRect(x + 4, y + 6, 1, 2);
      ctx.fillStyle = '#9a7a2a';
      ctx.fillRect(x + 2, y + 1, 1, 7);
      ctx.fillStyle = '#7a3a1a';
      ctx.fillRect(x + 1, y + 4, 3, 1);
    };
    const stairs = g.stairs;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (wallAt(x, y) || g.isWater(x, y) || g.isLava(x, y) || g.bones[y * W + x]) continue;
        // each tile its own random numbers, so breaking a bone pile (which the background is redrawn
        // for) doesn't reshuffle the decoration on every tile after it
        rng = mulberry32(hashSeed(g.seed, 'harvest-tile', g.lookFloor, x, y));
        const px = x * TILE;
        const py = y * TILE;
        const onStairs = stairs && stairs.x === x && stairs.y === y;
        // leaves banked up against the wall behind
        if (y > 0 && wallAt(x, y - 1)) {
          for (let k = 0; k < 2; k++) leaf(px + 1 + Math.floor(rng() * 12), py + 1 + Math.floor(rng() * 2));
          // and now and then a pumpkin, a gourd or a sheaf leant on it
          const r = rng();
          if (!onStairs && r < 0.12) {
            const side = rng() < 0.5 ? 1 : 8;
            if (r < 0.06) pumpkin(px + side, py + 2);
            else if (r < 0.1) gourd(px + side + 1, py + 3);
            else sheaf(px + side + 1, py + 1);
          }
        }
        // a few leaves blown across the floor
        if (!onStairs && rng() < 0.14) {
          const n = 1;
          for (let k = 0; k < n; k++) leaf(px + 1 + Math.floor(rng() * 12), py + 2 + Math.floor(rng() * 11));
        }
      }
    }
  }

  /**
   * Midwinter in the crypt: icicles hanging from the front of the walls, snow drifted against
   * them, frost creeping in from the corners, sprigs of holly, and here and there a red candle
   * in a holly wreath. Muted, so the lit candles, the stairs and the hero still stand out.
   */
  private winterDetail(ctx: CanvasRenderingContext2D, g: Game, wallAt: (x: number, y: number) => boolean) {
    // Its own random stream, so the rest of the decoration stays as it was.
    let rng = mulberry32(hashSeed(g.seed, 'midwinter', g.lookFloor));
    const icicle = (x: number, y: number, len: number) => {
      ctx.fillStyle = 'rgba(200, 235, 255, 0.75)';
      ctx.fillRect(x, y, 2, Math.max(1, len - 2));
      ctx.fillStyle = 'rgba(230, 246, 255, 0.85)';
      ctx.fillRect(x, y + len - 2, 1, 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillRect(x, y, 1, 1);
    };
    const holly = (x: number, y: number) => {
      ctx.fillStyle = '#2e5a2e';
      ctx.fillRect(x, y + 1, 3, 1);
      ctx.fillRect(x + 1, y, 1, 3);
      ctx.fillStyle = '#3f7a3a';
      ctx.fillRect(x + 3, y + 2, 2, 1);
      ctx.fillRect(x + 4, y + 1, 1, 3);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(x + 2, y + 2, 1, 1);
      ctx.fillRect(x + 3, y + 3, 1, 1);
    };
    const wreathCandle = (x: number, y: number) => {
      // a ring of holly on the floor, a red candle standing in it (unlit: the board's own candles are the light)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(x, y + 8, 8, 1);
      ctx.fillStyle = '#2e5a2e';
      ctx.fillRect(x, y + 6, 8, 2);
      ctx.fillStyle = '#3f7a3a';
      ctx.fillRect(x + 1, y + 5, 6, 1);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(x + 1, y + 6, 1, 1);
      ctx.fillRect(x + 6, y + 7, 1, 1);
      ctx.fillRect(x + 4, y + 7, 1, 1);
      ctx.fillStyle = '#a0222a';
      ctx.fillRect(x + 3, y, 2, 6);
      ctx.fillStyle = '#d8483a';
      ctx.fillRect(x + 3, y, 1, 5);
      ctx.fillStyle = '#2a1e18';
      ctx.fillRect(x + 3, y - 1, 1, 1);
    };
    const flake = (x: number, y: number) => {
      ctx.fillStyle = 'rgba(220, 238, 250, 0.35)';
      ctx.fillRect(x, y + 1, 3, 1);
      ctx.fillRect(x + 1, y, 1, 3);
    };
    const stairs = g.stairs;
    // Snow lying along the tops of the walls, lumpy at the edge, with a few bright crystals.
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        rng = tileRng(g, 'midwinter-wall', x, y);
        if (!wallAt(x, y) || (y > 0 && wallAt(x, y - 1))) continue;
        const px = x * TILE;
        const py = y * TILE;
        ctx.fillStyle = 'rgba(225, 240, 252, 0.8)';
        ctx.fillRect(px, py, TILE, 2);
        for (let k = 0; k < TILE; k += 2) {
          const d = Math.floor(rng() * 3);
          if (d) ctx.fillRect(px + k, py + 2, 2, d);
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        for (let k = 0; k < 2; k++) ctx.fillRect(px + 1 + Math.floor(rng() * 14), py, 1, 1);
      }
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (wallAt(x, y) || g.isWater(x, y) || g.isLava(x, y) || g.bones[y * W + x]) continue;
        // each tile its own random numbers, so breaking a bone pile (which the background is redrawn
        // for) doesn't reshuffle the decoration on every tile after it
        rng = mulberry32(hashSeed(g.seed, 'midwinter-tile', g.lookFloor, x, y));
        const px = x * TILE;
        const py = y * TILE;
        const onStairs = stairs && stairs.x === x && stairs.y === y;
        if (y > 0 && wallAt(x, y - 1)) {
          // icicles hanging from the front of the wall behind
          for (let k = 0; k < 3; k++) if (rng() < 0.6) icicle(px + 1 + Math.floor(rng() * 13), py, 2 + Math.floor(rng() * 4));
          const r = rng();
          if (!onStairs && r < 0.05) wreathCandle(px + 4, py + 5);
          else if (!onStairs && r < 0.16) holly(px + 2 + Math.floor(rng() * 9), py + 6 + Math.floor(rng() * 3));
        }
        // snow blown in along the walls to either side
        if (!onStairs && ((x > 0 && wallAt(x - 1, y)) || (x < W - 1 && wallAt(x + 1, y))) && rng() < 0.5) {
          const left = x > 0 && wallAt(x - 1, y);
          ctx.fillStyle = 'rgba(220, 238, 250, 0.4)';
          ctx.fillRect(left ? px : px + TILE - 2, py + 3 + Math.floor(rng() * 6), 2, 4 + Math.floor(rng() * 4));
        }
        // a few flakes settled on the floor, and once in a while a lone sprig of holly
        if (!onStairs && rng() < 0.18) flake(px + 2 + Math.floor(rng() * 10), py + 3 + Math.floor(rng() * 9));
        if (!onStairs && rng() < 0.03) holly(px + 3 + Math.floor(rng() * 7), py + 4 + Math.floor(rng() * 7));
      }
    }
  }

  /** The deeper passes' own floor detail: roots, frost, blood, stars or gold. */
  private deepDetail(ctx: CanvasRenderingContext2D, g: Game, wallAt: (x: number, y: number) => boolean) {
    const look = deepLook(g.zone);
    if (!look) return;
    // Its own random stream, so the first pass's decoration stays exactly as it was.
    let rng = mulberry32(hashSeed(g.seed, 'deeplook', g.lookFloor));
    const px1 = (x: number, y: number, c: string, a = 1) => {
      ctx.globalAlpha = a;
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 1, 1);
    };
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        rng = tileRng(g, 'deeplook-tile', x, y);
        const px = x * TILE;
        const py = y * TILE;
        const wall = wallAt(x, y);
        const under = wall && y + 1 < H && !wallAt(x, y + 1);
        switch (look.weather) {
          case 'spores':
            if (!wall && rng() < 0.35) {
              // a root wandering across the stone, and now and then a pale mushroom
              let rx = px + Math.floor(rng() * TILE);
              let ry = py + Math.floor(rng() * 4);
              for (let i = 0; i < 9; i++) {
                px1(rx, ry, '#2f4a1c', 0.9);
                rx += rng() < 0.5 ? 1 : -1;
                ry += 1;
              }
            }
            if (!wall && rng() < 0.18) {
              const mx = px + 3 + Math.floor(rng() * 9);
              const my = py + 5 + Math.floor(rng() * 8);
              px1(mx, my + 1, '#c9c3b2');
              px1(mx - 1, my, '#b5e07a');
              px1(mx, my, '#d8f5a0');
              px1(mx + 1, my, '#b5e07a');
            }
            if (under) for (let i = 0; i < 3; i++) px1(px + 2 + Math.floor(rng() * 12), py + TILE - 1 + Math.floor(rng() * 3), '#4f7a2a', 0.8);
            break;
          case 'snow':
            if (!wall) {
              for (let i = 0; i < 4; i++) px1(px + Math.floor(rng() * TILE), py + Math.floor(rng() * TILE), '#e8f6ff', 0.25 + rng() * 0.3);
              if (rng() < 0.2) {
                // a frosted crack
                let fx = px + 3 + Math.floor(rng() * 8);
                let fy = py + 3 + Math.floor(rng() * 6);
                for (let i = 0; i < 5; i++) {
                  px1(fx, fy, '#c9f2ff', 0.7);
                  fx += rng() < 0.5 ? 1 : 0;
                  fy += rng() < 0.5 ? 1 : 0;
                }
              }
            }
            if (under) {
              // icicles hanging from the wall's front
              for (let ix = px + 1; ix < px + TILE; ix += 3) {
                const len = 1 + Math.floor(rng() * 3);
                for (let k = 0; k < len; k++) px1(ix, py + TILE + k, '#dff4ff', 0.85 - k * 0.2);
              }
            }
            if (wall) px1(px + Math.floor(rng() * TILE), py, '#ffffff', 0.9);
            break;
          case 'rain':
            if (!wall && rng() < 0.16) {
              // a dark pool with a bright rim
              const bx = px + 3 + Math.floor(rng() * 6);
              const by = py + 5 + Math.floor(rng() * 6);
              ctx.globalAlpha = 0.75;
              ctx.fillStyle = '#4a0d16';
              ctx.fillRect(bx, by, 5, 2);
              ctx.fillRect(bx + 1, by - 1, 3, 4);
              px1(bx + 1, by - 1, '#ff4d5a', 0.6);
            }
            if (under) for (let i = 0; i < 2; i++) {
              const dx = px + 2 + Math.floor(rng() * 12);
              const len = 1 + Math.floor(rng() * 3);
              for (let k = 0; k < len; k++) px1(dx, py + TILE - 2 + k, '#8a1f2c', 0.9);
            }
            break;
          case 'stars':
            if (!wall) {
              const n = 1 + Math.floor(rng() * 4);
              for (let i = 0; i < n; i++) px1(px + Math.floor(rng() * TILE), py + Math.floor(rng() * TILE), rng() < 0.3 ? '#b07cff' : '#ffffff', 0.35 + rng() * 0.5);
            }
            break;
          case 'sparks':
            if (!wall && rng() < 0.14) {
              // a little cluster of gold crystal
              const cx = px + 3 + Math.floor(rng() * 9);
              const cy = py + 6 + Math.floor(rng() * 7);
              px1(cx, cy - 2, '#fff2c0');
              px1(cx, cy - 1, '#ffd76a');
              px1(cx - 1, cy, '#b8860b');
              px1(cx, cy, '#ffd76a');
              px1(cx + 1, cy, '#b8860b');
              px1(cx + 2, cy - 1, '#ffd76a');
            }
            if (!wall && rng() < 0.2) px1(px + Math.floor(rng() * TILE), py + Math.floor(rng() * TILE), '#ffe9a8', 0.8);
            if (wall && rng() < 0.3) px1(px + 2 + Math.floor(rng() * 12), py + 4 + Math.floor(rng() * 8), '#ffd76a', 0.9);
            break;
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- the deeper passes' weather ----------

  private weather: { x: number; y: number; vx: number; vy: number; t: number; life: number; size: number }[] = [];
  private weatherKind: Weather | 'leaves' | ThemeWeather | null = null;
  private seasonWeather: 'snow' | 'leaves' | null = null;
  /** The Harvest Feast is on: leaf litter, drifts and gourds on the crypt floor. */
  private harvest = false;
  /** Midwinter: icicles, snow drifts, holly and festive candles in every crypt. */
  private midwinter = false;

  /** Spores, snow, red rain, twinkling stars or rising gold, over everything. */
  private drawWeather(g: Game, dt: number) {
    if (this.quiet || this.contrast) return;
    // (no snow or leaves over lava: the Burning Depths have embers of their own)
    const season = newLook() && this.seasonWeather && g.zone.def.id === 'burning' ? 'embers' : this.seasonWeather;
    // (the Horde's hall has a roof: only sparks from its fires)
    const kind = this.hall ? 'embers' : this.belfry ? (season === 'snow' ? season : null) : deepLook(g.zone)?.weather ?? season ?? theme().weather ?? null;
    if (!kind) {
      this.weather = [];
      this.weatherKind = null;
      return;
    }
    if (this.weatherKind !== kind) {
      this.weather = [];
      this.weatherKind = kind;
    }
    const ctx = this.ctx;
    const cap = { spores: 18, snow: 34, rain: 26, stars: 22, sparks: 16, leaves: 8, ash: 26, petals: 10, dust: 22, bubbles: 14, embers: 18, fireflies: 12, starlight: 26, neonrain: 30 }[kind];
    const rate = { spores: 4, snow: 12, rain: 30, stars: 6, sparks: 5, leaves: 4, ash: 7, petals: 4, dust: 6, bubbles: 4, embers: 6, fireflies: 3, starlight: 8, neonrain: 30 }[kind];
    if (this.weather.length < cap && Math.random() < dt * rate) {
      const r = Math.random;
      const p =
        kind === 'bubbles'
          ? { x: r() * BOARD_W, y: BOARD_H + 2, vx: 0, vy: -(8 + r() * 8), life: 30, size: r() < 0.3 ? 3 : 2 }
          : kind === 'embers'
            ? { x: r() * BOARD_W, y: BOARD_H + 2, vx: (r() - 0.5) * 4, vy: -(10 + r() * 12), life: 30, size: r() < 0.25 ? 2 : 1 }
          : kind === 'fireflies'
            ? { x: r() * BOARD_W, y: r() * BOARD_H, vx: (r() - 0.5) * 6, vy: (r() - 0.5) * 6, life: 4 + r() * 4, size: 1 }
          : kind === 'starlight'
            ? { x: r() * BOARD_W, y: r() * BOARD_H, vx: 0, vy: 0, life: 1.2 + r() * 2.2, size: r() < 0.2 ? 2 : 1 }
          : kind === 'neonrain'
            ? { x: r() * (BOARD_W + 30), y: -4, vx: -6, vy: 80 + r() * 30, life: 3, size: Math.floor(r() * 2) }
          : kind === 'snow'
          ? { x: r() * (BOARD_W + 20) - 10, y: -2, vx: -2 + r() * 4, vy: 6 + r() * 6, life: 30, size: r() < 0.25 ? 2 : 1 }
          : kind === 'leaves' || kind === 'petals'
            ? { x: r() * (BOARD_W + 20) - 20, y: -2, vx: 2 + r() * 4, vy: 5 + r() * 4, life: 40, size: Math.floor(r() * 4) }
          : kind === 'ash'
            ? { x: r() * (BOARD_W + 20) - 10, y: -2, vx: 1 + r() * 2, vy: 4 + r() * 4, life: 40, size: r() < 0.12 ? 0 : r() < 0.3 ? 2 : 1 }
          : kind === 'dust'
            ? { x: -4, y: r() * BOARD_H, vx: 6 + r() * 8, vy: (r() - 0.5) * 2, life: 40, size: r() < 0.3 ? 2 : 1 }
          : kind === 'rain'
            ? { x: r() * (BOARD_W + 30), y: -4, vx: -8, vy: 70 + r() * 30, life: 3, size: 3 }
            : kind === 'stars'
              ? { x: r() * BOARD_W, y: r() * BOARD_H, vx: 0, vy: 0, life: 1.5 + r() * 2.5, size: r() < 0.2 ? 2 : 1 }
              : { x: r() * BOARD_W, y: BOARD_H * (0.4 + r() * 0.6), vx: (r() - 0.5) * 3, vy: -(3 + r() * 4), life: 4 + r() * 3, size: 1 };
      this.weather.push({ ...p, t: 0 });
    }
    this.weather = this.weather.filter((p) => (p.t += dt) < p.life && p.y < BOARD_H + 6 && p.y > -8 && p.x < BOARD_W + 8);
    for (const p of this.weather) {
      const sway = kind === 'snow' || kind === 'spores' || kind === 'leaves' || kind === 'petals' || kind === 'ash' || kind === 'bubbles' || kind === 'embers' || kind === 'fireflies';
      p.x += (p.vx + (sway ? Math.sin(this.time * 1.3 + p.life * 7 + p.size) * (kind === 'leaves' || kind === 'petals' ? 5 : 2) : 0)) * dt;
      p.y += p.vy * dt;
      const fade = Math.sin(Math.min(1, p.t / p.life) * Math.PI);
      if (kind === 'bubbles') {
        // a bubble rising: a pale ring with a glint
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = '#bff8f0';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size / 2 + 0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(p.x - p.size / 4), Math.round(p.y - p.size / 4), 1, 1);
      } else if (kind === 'embers') {
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this.time * 9 + p.vx * 5);
        ctx.fillStyle = p.size === 2 ? '#ffd36a' : '#ff6a1a';
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      } else if (kind === 'fireflies') {
        // a firefly drifting, its light blinking on and off
        const on = Math.max(0, Math.sin(this.time * 2.4 + p.vx * 3 + p.vy * 2));
        ctx.globalAlpha = 0.25 + 0.75 * on;
        ctx.fillStyle = 'rgba(216,255,122,0.25)';
        ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
        ctx.fillStyle = '#eaffb0';
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      } else if (kind === 'starlight') {
        // stars that twinkle in and out, the bright ones with a cross of light
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.size === 2 ? '#e6c27a' : '#dfe6ff';
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        if (p.size === 2) {
          ctx.globalAlpha = fade * 0.6;
          ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y), 3, 1);
          ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, 1, 3);
        }
      } else if (kind === 'neonrain') {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = p.size ? '#ff3ad8' : '#3af0ff';
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 4);
      } else if (kind === 'petals') {
        // a rose petal, turning as it drifts down
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = ['#a3182e', '#c8263f', '#7a1020', '#e04a5e'][p.size];
        const flip = Math.sin(this.time * 4 + p.vx * 3) > 0;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), flip ? 2 : 1, flip ? 1 : 2);
      } else if (kind === 'ash') {
        // grey flakes, and now and then one still glowing
        ctx.globalAlpha = p.size === 0 ? 0.6 + 0.4 * Math.sin(this.time * 6 + p.vx) : 0.55;
        ctx.fillStyle = p.size === 0 ? '#ff8a3a' : p.size === 2 ? '#8f8a82' : '#bdb7ad';
        ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.max(1, p.size), 1);
      } else if (kind === 'dust') {
        // gold dust blowing through
        ctx.globalAlpha = 0.35 + 0.35 * Math.sin(this.time * 5 + p.y);
        ctx.fillStyle = p.size === 2 ? '#ffe39a' : '#d9a83a';
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      } else if (kind === 'leaves') {
        // a two-pixel leaf in autumn colours (its size picks the colour), flipping as it falls
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = ['#c0662a', '#a8391f', '#d9a03a', '#8a5a28'][p.size];
        const flip = Math.sin(this.time * 4 + p.vx * 3) > 0;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), flip ? 2 : 1, flip ? 1 : 2);
      } else if (kind === 'rain') {
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = '#ff4d5a';
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, p.size);
      } else if (kind === 'stars') {
        ctx.globalAlpha = fade * 0.9;
        ctx.fillStyle = p.life > 3 ? '#d0b8ff' : '#ffffff';
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      } else {
        ctx.globalAlpha = (kind === 'snow' ? 0.8 : fade * 0.7);
        ctx.fillStyle = kind === 'spores' ? (p.life > 5.5 ? '#d8f5a0' : '#8fc95a') : kind === 'sparks' ? (Math.sin(this.time * 12 + p.life) > 0 ? '#fff2c0' : '#ffd76a') : '#ffffff';
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
    }
    // The Starless dark flickers violet now and then.
    if (kind === 'stars') {
      const f = Math.max(0, Math.sin(this.time * 0.9) * Math.sin(this.time * 2.3) - 0.85) * 4;
      if (f > 0) {
        ctx.globalAlpha = f * 0.12;
        ctx.fillStyle = '#7b5cff';
        ctx.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** A little zone flavour on the odd floor tile. */
  private zoneDecor(ctx: CanvasRenderingContext2D, zone: string, px: number, py: number, rng: () => number) {
    const ox = px + 3 + Math.floor(rng() * 7);
    const oy = py + 4 + Math.floor(rng() * 7);
    if (zone === 'flooded') {
      // a shallow puddle catching the light
      ctx.fillStyle = 'rgba(95, 227, 255, 0.12)';
      ctx.fillRect(ox - 1, oy, 6, 2);
      ctx.fillStyle = 'rgba(160, 235, 255, 0.25)';
      ctx.fillRect(ox, oy, 2, 1);
    } else if (zone === 'ossuary') {
      // a skull
      ctx.fillStyle = '#c9b99a';
      ctx.fillRect(ox, oy, 4, 3);
      ctx.fillRect(ox + 1, oy + 3, 2, 1);
      ctx.fillStyle = '#201c18';
      ctx.fillRect(ox + 1, oy + 1, 1, 1);
      ctx.fillRect(ox + 3, oy + 1, 1, 1);
    } else if (zone === 'kennel') {
      // straw, and a paw print
      ctx.fillStyle = '#b8964a';
      ctx.fillRect(ox - 1, oy + 1, 4, 1);
      ctx.fillRect(ox + 2, oy, 3, 1);
      ctx.fillRect(ox, oy + 2, 2, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(ox + 5, oy + 3, 2, 2);
      ctx.fillRect(ox + 4, oy + 2, 1, 1);
      ctx.fillRect(ox + 7, oy + 2, 1, 1);
    } else if (zone === 'well') {
      // moss, and a drip pooling
      ctx.fillStyle = '#3f7a4a';
      ctx.fillRect(ox, oy, 3, 2);
      ctx.fillRect(ox + 1, oy - 1, 2, 1);
      ctx.fillStyle = 'rgba(150, 240, 210, 0.2)';
      ctx.fillRect(ox + 4, oy + 3, 3, 1);
    } else if (zone === 'mine') {
      // loose rubble, and now and then a lump of blue coal
      ctx.fillStyle = '#4a423b';
      ctx.fillRect(ox, oy + 2, 2, 2);
      ctx.fillRect(ox + 3, oy + 3, 1, 1);
      if (rng() < 0.4) {
        ctx.fillStyle = '#1f4a63';
        ctx.fillRect(ox + 4, oy, 3, 2);
        ctx.fillStyle = '#5fe3ff';
        ctx.fillRect(ox + 5, oy, 1, 1);
      }
    } else if (zone === 'cellar') {
      // a spilt-ale stain, or a lost cork
      if (rng() < 0.5) {
        ctx.fillStyle = 'rgba(168, 120, 31, 0.35)';
        ctx.fillRect(ox - 1, oy, 5, 2);
        ctx.fillRect(ox, oy - 1, 3, 4);
      } else {
        ctx.fillStyle = '#7a5532';
        ctx.fillRect(ox, oy, 2, 2);
      }
    } else if (zone === 'frozen') {
      // a drift of snow, frost feathers, or a crack in the ice
      const r = rng();
      if (r < 0.4) {
        ctx.fillStyle = 'rgba(230, 246, 255, 0.55)';
        ctx.fillRect(ox - 1, oy + 2, 6, 2);
        ctx.fillRect(ox, oy + 1, 4, 1);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.fillRect(ox + 1, oy + 1, 2, 1);
      } else if (r < 0.75) {
        ctx.fillStyle = 'rgba(190, 232, 255, 0.45)';
        ctx.fillRect(ox + 2, oy, 1, 5);
        ctx.fillRect(ox, oy + 2, 5, 1);
        ctx.fillRect(ox + 1, oy + 1, 1, 1);
        ctx.fillRect(ox + 3, oy + 3, 1, 1);
      } else {
        ctx.fillStyle = 'rgba(140, 200, 240, 0.35)';
        let cx = ox;
        for (let i = 0; i < 6; i++) {
          ctx.fillRect(cx, oy + i, 1, 1);
          cx += rng() < 0.5 ? 1 : -1;
        }
      }
    } else if (zone === 'burning') {
      // a seam of embers
      ctx.fillStyle = 'rgba(255, 110, 40, 0.55)';
      let cx = ox;
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(cx, oy + i, 1, 1);
        cx += rng() < 0.5 ? 1 : -1;
      }
    } else {
      // pinpricks of violet, like stars in a well
      ctx.fillStyle = 'rgba(176, 124, 255, 0.5)';
      ctx.fillRect(ox, oy, 1, 1);
      ctx.fillRect(ox + 3, oy + 2, 1, 1);
    }
  }

  /** Water, lava beds, bone piles and the cracked wall, baked into the background. */
  /** Walls beside lava catch its light: a hot glow on the sides that face it. */
  private lavaGlow(ctx: CanvasRenderingContext2D, g: Game, wallAt: (x: number, y: number) => boolean) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!wallAt(x, y)) continue;
        const px = x * TILE;
        const py = y * TILE;
        for (const [nx, ny] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const lx = x + nx;
          const ly = y + ny;
          if (lx < 0 || ly < 0 || lx >= W || ly >= H || !g.isLava(lx, ly)) continue;
          // a gradient from the lava side into the wall
          const x0 = nx > 0 ? px + TILE : nx < 0 ? px : px + TILE / 2;
          const y0 = ny > 0 ? py + TILE : ny < 0 ? py : py + TILE / 2;
          const x1 = nx ? px + TILE / 2 : x0;
          const y1 = ny ? py + TILE / 2 : y0;
          const grad = ctx.createLinearGradient(x0, y0, x1, y1);
          grad.addColorStop(0, 'rgba(255, 120, 40, 0.45)');
          grad.addColorStop(1, 'rgba(255, 90, 30, 0)');
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = grad;
          ctx.fillRect(px, py, TILE, TILE);
          ctx.globalCompositeOperation = 'source-over';
        }
      }
    }
  }

  private drawStaticGround(ctx: CanvasRenderingContext2D, g: Game) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const px = x * TILE;
        const py = y * TILE;
        const n = (dx: number, dy: number, test: (x: number, y: number) => boolean) => g.inBounds(x + dx, y + dy) && test(x + dx, y + dy);
        if (g.isWater(x, y)) {
          const wet = (a: number, b: number) => g.isWater(a, b);
          ctx.fillStyle = '#12384a';
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = '#185068';
          ctx.fillRect(px + 1, py + 2, TILE - 2, TILE - 4);
          // a lip of wet stone where the pool ends
          ctx.fillStyle = 'rgba(160, 235, 255, 0.35)';
          if (!n(0, -1, wet)) ctx.fillRect(px, py, TILE, 1);
          if (!n(-1, 0, wet)) ctx.fillRect(px, py, 1, TILE);
          if (!n(1, 0, wet)) ctx.fillRect(px + TILE - 1, py, 1, TILE);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          if (!n(0, 1, wet)) ctx.fillRect(px, py + TILE - 1, TILE, 1);
        }
        if (g.isLava(x, y)) {
          ctx.fillStyle = '#3a0d06';
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = '#7a1e08';
          ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
          ctx.fillStyle = '#c2410c';
          ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
          // a cooled crust
          ctx.fillStyle = '#2a0a05';
          ctx.fillRect(px + 2, py + 6, 4, 1);
          ctx.fillRect(px + 9, py + 10, 4, 1);
          ctx.fillRect(px + 10, py + 3, 2, 1);
        }
        if (g.bones[y * W + x]) {
          // a heap of bones and skulls
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fillRect(px + 1, py + 12, TILE - 2, 3);
          ctx.fillStyle = '#8a7d63';
          ctx.fillRect(px + 2, py + 8, 12, 5);
          ctx.fillRect(px + 4, py + 5, 8, 3);
          ctx.fillStyle = '#c9b99a';
          ctx.fillRect(px + 3, py + 9, 4, 1);
          ctx.fillRect(px + 9, py + 7, 4, 1);
          ctx.fillRect(px + 5, py + 11, 6, 1);
          ctx.fillStyle = '#e8dcc4';
          ctx.fillRect(px + 6, py + 4, 4, 3);
          ctx.fillRect(px + 2, py + 7, 3, 2);
          ctx.fillStyle = '#201c18';
          ctx.fillRect(px + 7, py + 5, 1, 1);
          ctx.fillRect(px + 9, py + 5, 1, 1);
          ctx.fillRect(px + 3, py + 8, 1, 1);
        }
        const sec = g.secret;
        if (sec && sec.x === x && sec.y === y) {
          // the crack that gives the vault away
          // pale chipped edges, then the dark split
          const cx = px + 7;
          ctx.fillStyle = 'rgba(255, 240, 210, 0.25)';
          ctx.fillRect(cx - 1, py + 2, 1, 7);
          ctx.fillRect(cx + 2, py + 5, 1, 4);
          ctx.fillStyle = '#0d0812';
          ctx.fillRect(cx, py + 2, 1, 3);
          ctx.fillRect(cx + 1, py + 5, 1, 2);
          ctx.fillRect(cx, py + 7, 1, 2);
          ctx.fillRect(cx - 1, py + 9, 1, 3);
          ctx.fillRect(cx + 2, py + 6, 2, 1);
          ctx.fillRect(cx - 3, py + 10, 2, 1);
          if (sec.hp < 2) {
            ctx.fillRect(cx + 3, py + 3, 1, 3);
            ctx.fillRect(cx - 4, py + 6, 2, 1);
            ctx.fillRect(cx + 1, py + 11, 3, 1);
          }
        }
      }
    }
  }

  /** The live layer of zone ground: shimmering water, seething lava, a draught at the crack, and the vault's prize. */
  private drawZoneGround(g: Game) {
    const ctx = this.ctx;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const px = x * TILE;
        const py = y * TILE;
        if (g.isWater(x, y)) {
          const t = this.time * 1.6 + x * 0.9 + y * 1.3;
          ctx.fillStyle = 'rgba(160, 235, 255, 0.35)';
          ctx.fillRect(px + 2 + Math.round((Math.sin(t) + 1) * 3), py + 5, 4, 1);
          ctx.fillRect(px + 7 + Math.round((Math.cos(t * 0.8) + 1) * 2), py + 10, 3, 1);
        }
        if (g.isLava(x, y)) {
          const pulse = 0.35 + 0.25 * Math.sin(this.time * 3 + x + y * 2);
          ctx.globalCompositeOperation = 'lighter';
          const glow = ctx.createRadialGradient(px + 8, py + 8, 1, px + 8, py + 8, TILE);
          glow.addColorStop(0, `rgba(255, 140, 40, ${pulse})`);
          glow.addColorStop(1, 'rgba(255, 80, 20, 0)');
          ctx.fillStyle = glow;
          ctx.fillRect(px - 8, py - 8, TILE * 2, TILE * 2);
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = '#ffb35a';
          ctx.fillRect(px + 5 + Math.round(Math.sin(this.time * 2 + x) * 2), py + 8, 2, 1);
          if (!this.quiet && Math.random() < 0.03) {
            this.particles.push({ x: px + 4 + Math.random() * 8, y: py + 6 + Math.random() * 6, vx: (Math.random() - 0.5) * 4, vy: -12 - Math.random() * 8, color: Math.random() < 0.5 ? '#ff8a2a' : '#ffd27a', t: 0, life: 0.6, size: 1, grav: -0.2 });
          }
        }
      }
    }
    const sec = g.secret;
    if (sec) {
      // Light from the vault seeps through the crack.
      const px = sec.x * TILE + 7;
      const py = sec.y * TILE;
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(this.time * 2.4);
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(px, py + 2, 1, 3);
      ctx.fillRect(px + 1, py + 5, 1, 2);
      ctx.fillRect(px, py + 7, 1, 2);
      ctx.fillRect(px - 1, py + 9, 1, 3);
      ctx.globalAlpha = 1;
    }
    if (sec && !this.quiet && Math.random() < 0.04) {
      // dust sighing out of the crack
      this.particles.push({ x: sec.x * TILE + 8, y: sec.y * TILE + 4 + Math.random() * 8, vx: (Math.random() - 0.5) * 6, vy: 4 + Math.random() * 4, color: '#8a7f9a', t: 0, life: 0.8, size: 1, grav: -0.3 });
    }
    const v = g.vault;
    if (v) {
      const px = v.x * TILE;
      const py = v.y * TILE;
      const pulse = 0.4 + 0.25 * Math.sin(this.time * 4);
      const glow = ctx.createRadialGradient(px + 8, py + 8, 1, px + 8, py + 8, TILE);
      glow.addColorStop(0, `rgba(242, 193, 78, ${pulse})`);
      glow.addColorStop(1, 'rgba(242, 193, 78, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(px - 8, py - 8, TILE * 2, TILE * 2);
      // a gilded reliquary
      const bob = Math.round(Math.sin(this.time * 3));
      ctx.fillStyle = '#7a5532';
      ctx.fillRect(px + 3, py + 7 + bob, 10, 6);
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(px + 3, py + 6 + bob, 10, 2);
      ctx.fillRect(px + 7, py + 8 + bob, 2, 3);
      ctx.fillStyle = '#fff2c0';
      ctx.fillRect(px + 4, py + 6 + bob, 2, 1);
      if (!this.quiet && Math.random() < 0.08) {
        this.particles.push({ x: px + 3 + Math.random() * 10, y: py + 6, vx: (Math.random() - 0.5) * 3, vy: -10, color: '#f2c14e', t: 0, life: 0.7, size: 1, grav: -0.1 });
      }
    }
  }
}
