import './style.css';
import './rooms.css';
import './belfry.css';
import './hall.css';
import './race.css';
import { levelBadgeHtml, levelResultHtml } from './levels-ui';
import { raceCode as runRaceCode } from './ghost-match';
import { relicIcon, boonIcon, iconCanvas, iconsFromEmoji, restOffScreen } from './relic-icons';
import { startEmojiIcons } from './emoji-icons';
import { installPixelIcons, pxi } from './pixel-icons';
import { THEMES, applyTheme, loadThemeFonts, onThemeMusic, savedTheme, setSeasonWeather, setThemeMusic, theme, themeMusicOn, type ThemeId } from './themes';
import { installThemeFx } from './theme-fx';
import { depthAt, shareCard, showColumn, type ColumnRun } from './depth';
import { earnedStyles, myNameStyle, styledName, styleName } from './name-style';
import './themes.css';
import { PORTAL, initPortal, portalHappy, portalLoaded, portalPlaying } from './portal';
import { GIVEAWAY_ID, GIVEAWAY_RULES_URL, dailyCounts, giveawayPhase, readGiveawayState, type GiveawayState } from './giveaway';
import { audioRunning, fusionSound, isMusicEnabled, isMuted, onAudioState, setMusicDepth, setMusicEnabled, setMusicMood, setMidwinterBells, setMusicStyle, setForgeStyle, setMuted, sfx, unlockAudio } from './audio';
import { centralDate, dailyNumber, dailyRunResumable, formatCountdown, msUntilNextDaily, weekStart } from './daily';
import { liveNews, unreadNews, type NewsGo } from './news';
import { TRIAL_SOULS, trialProgressText, weekTrial } from './trials';
import { ACHIEVEMENT_BY_ID, DAILY_TOTALS, ELITES, FEATURES, HERO_BY_ID, HEROES, dailyHero, hordeHero, type ComboDef, type HeroId } from './content';
import { heroPortrait, heroSprite } from './hero';
import { BOON_BY_ID, HEATS, HORDE_MAX_MULT, ENEMY_INFO, W, MIST_BITE, Game, fullPool, isBoss, type GameEvent, type GhostInfo, type Mode, type EnemyKind } from './game';
import { deepestFloor, podiumCount, topsCount, acceptQuest, checkRun, grantFeats, chooseStory, clearQuest, completeQuest, equipOutfit, finishRunMeta, heroUnlocked, noteBond, noteChallengeSeen, noteDeepest, noteHeatFloor, noteDuelWin, noteStreak, meta, readLore, saveMeta, noteFusion, noteRelic, outfitFor, readEpitaph, runConfig, runsPlayed, claimWelcome, claimMidwinter, midwinterOpened, midwinterWaiting, storyDone, welcomeNext, welcomeWaiting, noteRaidJoin, raidWins, settleRaid, unsettledRaids, noteInvitedBy, settleInvite, noteFriends, rerollCost, spendSouls, finishRace, racePrizeOwned, acceptPlayerGift, acceptPiece, digGoods, settleGoods, INVITE_SOULS, INVITE_PETS, type InviteGain, finishHordeMeta, receiveGift, equipTitle, FAIR_DAILY, LEAN_DAILY, MISSILE_DAILY, RETUNE_DAILY, nextUnlock, buyHero, type RunReward } from './meta';
import { drawGhosts, startGhosts, watching } from './ghosts';
import { zoneLook } from './zones';
import { hallLook } from './horde-hall';
import { hordeScene } from './horde-scene';
import { newLook } from './new-look';
import { setRunStone } from './run-stone';
import { ChoiceScene, RARITY_LIGHT, type SceneFocus, type SceneItem, type SceneOptions } from './choice-scene';
import { celebrate, celebrateNotes, holdCelebrations, setHallOpener, setOssuaryHost, showGrimoire, showHeroSelect, showOssuary } from './progress-ui';
import { ASCEND_FLOOR, FUSION_BY_ID, MAX_SCHOOLS, RELIC_BY_ID, SCHOOLS, SCHOOL_BY_ID, SCHOOL_OF, type FusedId, type RelicDef, type RelicId } from './relics';
import { hallFromLink, onVisitIsle, showHall, showPublicHall, soulRankHtml, titleName } from './hall';
import { onShowSupport, PATRON_AURA, PATRON_TITLE } from './patron';
import { AURA_BY_ID, BESTIARY_KINDS, COMMUNITY_GOAL, MASTERY_SOULS, soulSurge, beastPlural, bestiaryTiers, featCosmetics, marketPiece, masteryRank, GIFT_BY_ID, TITLE_BY_ID, HEAD_BY_ID, LOOK_BY_ID, liveHead, PODIUM, RAID_DECOR_BY_ID, RAID_KIND_LABEL, RAID_REWARDS, STORY_ALL, STREAK_HELMS, WEEKLY, HEAT_WEEKLY, TOP_TENTH, WELCOME, MIDWINTER_GIFTS, midwinterLabel, rankFor, levelFor, levelText, seasonOpen, titleFxClass, welcomeLabel, type WelcomeReward } from './progression';
import { BOSS_FALL, BRIGHTNESS, Renderer, brightLevel } from './render';
import { enemyFrames, resetCanvases, sprites } from './sprites';
import { bellOpen, bellStrikes, freshBlows } from './belfry';
import { BelfryScene, type Fighter } from './belfry-scene';
import { RAID_TURNS, currentRaid, nextRaid, raidBoss, raidBossName, raidConfig, raidHp, raidJoinable, type RaidSlot } from './raid';
import { hashSeed } from './rng';
import { knownDailySeed } from './daily-seed';
import { OMEN_BY_ID, omenKnown } from './omens';
import { notePractice, practiceOpen, readPractice } from './practice';
import { omenIcon, omenOfferLine, omenTitleHtml, omenVoted, omenVoteHtml, showOmen, wireOmenVote } from './omen-ui';
import { digHtml, goodsTitleHtml, showGoods, showPiece, wireDig } from './goods-ui';
import { makerReplies, replySeen, type MakerReply, X_LOGIN, signInWithX, patronNames, noteMerch, type MerchFrom, ONLINE, loadCloudRuns, saveCloudRuns, type CloudRuns, communityKills, loadHall, submitHorde, hordeBoard, claimInvite, myInvites, giveawayState, enterGiveaway, raidHit, raidPlayer, raidState, type RaidState, challengeBoard, type BoardRow, fetchDailySeed, fetchOmen, emailReminderOff, updateEmailsOff, sendFeedback, setEmailReminder, type FeedbackKind, challengeNews, createChallenge, dailyBoard, endlessBoard, getChallenge, mySummons, noteRun, noteSummon, pingActivity, setPresenceSource, setShowOnline, showOnline, startActivityPings, waitingGifts, claimGift, submitChallengeRun, type Challenge, type ChallengeRow } from './online';
import {
  ACT2_MAIN, ACT2_QUESTS, ACT2_TITLE, act2Open, ACT3_MAIN, ACT3_QUESTS, ACT3_TITLE, act3Open, ACT_TITLE, ACT1_QUESTS, LORE, LORE_COUNT, MAIN_QUESTS, QUESTS, QUEST_BY_N, SPEAKERS, conversation, facePortrait, houndStats, storyLevel, storyLevelLive, npcMarker, npcPresent, petName, questStatus,
  type Line, type NpcId, type Quest, type StoryState,
} from './story';
import { worldMapHtml, EPITAPHS, hollowKey, setHollowSpot, showHollow, showIsleVisit, type HollowHooks, type HollowPlace } from './hollow';
import { auraClass, drawAura } from './aura';
import { islePerks, type IsleState } from './isle';
import { FARM_SPAWN } from './graveshift';
import { showGraveRequests, showGraveShop } from './graveshift-ui';
import { dmgNumbers, nightPresence, setDmgNumbers, showNightShift } from './night';
import { showWardrobe } from './wardrobe';
import { IMPACT, animateReveal, playFusion, tintOf } from './fusefx';
import { howToHtml, startHowTo } from './howto';
import { RELIC_COACH, TUTORIAL } from './tutorial';
import { boxesMeet, padBox, padShape, padSizes, placePad, spotOf, stepAside, type Box, type PadPiece, type PadSpots, type PadView } from './pad-layout';
import { DISCORD_URL, KOFI_URL, canMessage, copyText, messageHref, messageText, discordHtml, followXHtml, followTikTokHtml, kofiHtml, merchHtml, SHOP_URL, PROMO, playTime, shareText, siteUrl } from './share';
import { bannerDone, bannerDue, installMode, onInstallChange, promptInstall, setupInstall, snoozeBanner } from './install';
import { bountiesHtml, bountyList, progressBounties } from './bounties';
import { appReminderAskDue, appReminders, setAppReminders, showAppReminderAsk, tellAppPlayed } from './app-reminders';
import { enableReminders, loadReminders, reminderPrefs, remindersAvailable, remindersNeedInstall, timeZone } from './push';
import { nextPrize, prizeSeen } from './unseen';
import { onAccountSynced, claimHeatWeekly, claimPodiums, claimWeekly, clearBeat, lastBeat, type PodiumFinish, type WeeklyFinish } from './social';
import { paintBoardNames, claimInlineHtml, wireClaimInline, keepNameHtml, wireKeepName, endlessRecord, ensureGuest, initSocial, needsName, unclaimed, playerName, rankLine, recordRun, session, showLeaderboard, onlineCountHtml, showLogin, showProfile, signedIn, syncNow } from './social';
import { loadSave, recordDaily, streakStats, WARD_EVERY, writeSave, type RunResult } from './storage';
import { flameView, runStreakFlame } from './streak-flame';
import { playScene } from './cutscenes';
import { loadRecap, loadShort, recapCut, recapFresh, shortEmbed, shortUrl, type Recap } from './recap';
import { paintGraveyardStrip, startTitleBackdrop, stripTorches } from './graveyard';
import { turnNote } from './turn-note';
import { FallRecord, fellWhy, turnWords } from './death-recap';
import { freeHeroDue, showFreeHero } from './free-hero';
import { $, calmChosen, calmMotion, esc, formStatus, hideOverlay, on, onSubmit, overlay, overlayShownAt, screen, setCalm, showOverlay, toast } from './ui';
import { PLAY_URL, inAndroidApp, playOffer, showTesterAsk, testerAskDue, testerOffer } from './testers';
import { PODIUM_PRIZES, RACE_PRIZES } from './race-prizes';
import { chatChipHtml, startChat } from './chat';
import { joinOpenRace, joinRoom, leaveRace, raceCallsOn, raceFrame, raceFromLink, raceOn, raceRunEnded, raceWaiting, setRaceCalls, setRaceHost, showRaceMenu, startRaceCalls, watchLobby } from './race';
import { inviteAskDue, noteDailyForInvite, showInviteAsk } from './invite-ask';
import { LANGS, lang, setLang, startTranslating, t } from './i18n';

const canvas = $<HTMLCanvasElement>('board');
const renderer = new Renderer(canvas);
const save = loadSave();
// The chosen language, swapped in as each screen goes up.
startTranslating();

// Fill in the Hall's streak from the dailies already played (saves from before streaks were tracked).
noteStreak(streakStats(save, dailyNumber()));
noteDeepest(save.bestEndless);
// Heat opens at floor 150 in Endless, for runs from before it existed too.
noteHeatFloor(save.bestEndless);
setMuted(save.muted);

/** Under the share button after a run, and on the title once the daily is done: the community server. */
/** The privacy policy, on the game's own site (the one outside link every build keeps). */
const PRIVACY_URL = 'https://onemorecrypt.com/privacy.html';
// Community links sit on the title only in the portal build.
const discordBtn = PORTAL ? '' : `<a class="btn discord" href="${DISCORD_URL}" target="_blank" rel="noopener">💬 Join the Discord<small>Post your result, compare builds, report bugs</small></a>`;

setMusicEnabled(!save.musicOff);
onThemeMusic(setMusicStyle, setForgeStyle);
applyTheme(savedTheme(), false);
installThemeFx(calmMotion, () => !overlay.hidden);
// Midwinter: snow over the menus (a theme with weather of its own keeps it), and the title dressed for it.
const MIDWINTER = seasonOpen('midwinter', centralDate());
if (MIDWINTER) {
  setSeasonWeather('snow');
  setMidwinterBells(true);
  document.body.classList.add('midwinter');
}

/** On-screen arrow sizes (k scales the arrows) and sides, for touch screens. Small and Hidden came
 *  later, so they go after Huge (the saved setting is an index). Hidden takes the arrows away for
 *  players who swipe or tap the board, leaving a slim Wait button; the isle's arrows stay Normal. */
const PAD_SIZES = [
  { name: 'Normal', k: 1, hide: false },
  { name: 'Large', k: 1.25, hide: false },
  { name: 'Huge', k: 1.5, hide: false },
  { name: 'Small', k: 0.8, hide: false },
  { name: 'Hidden', k: 1, hide: true },
] as const;
const PAD_SIDES = [
  { name: 'Center', justify: 'center' },
  { name: 'Left', justify: 'start' },
  { name: 'Right', justify: 'end' },
] as const;
const padSize = () => PAD_SIZES[save.padSize] ?? PAD_SIZES[0];
const padSide = () => PAD_SIDES[save.padSide] ?? PAD_SIDES[0];
/** Whether the player dragged the arrows and WAIT to spots of their own, and the Arrow position setting's name for it. */
const padMoved = () => Boolean(save.padSpots.tall || save.padSpots.wide);
const padSideName = () => (padMoved() ? 'Custom' : padSide().name);
/** The player's display settings, applied to the board. */
function applyDisplay() {
  renderer.shakeOn = !save.shakeOff;
  renderer.contrast = save.highContrast;
  renderer.brightness = save.brightness;
  const { lift } = brightLevel(save.brightness);
  canvas.style.filter = lift === 1 ? '' : `brightness(${lift})`;
  // the on-screen arrows (the crypt's and the isle's): bigger for bigger thumbs, and on either side
  const root = document.documentElement.style;
  root.setProperty('--pad-k', String(padSize().k));
  root.setProperty('--pad-justify', padSide().justify);
  document.documentElement.classList.toggle('pad-hidden', padSize().hide);
  // WAIT stands beside the arrows on the side facing the middle of the screen
  document.documentElement.classList.toggle('pad-right', padSide().justify === 'end');
}
applyDisplay();
const touchScreen = () => matchMedia('(pointer: coarse)').matches;
/** The arrow settings' next value, round and back to the first. */
function stepPad(what: 'padSize' | 'padSide') {
  if (what === 'padSide' && padMoved()) {
    // from the player's own spots, back to the first of the ready-made ones
    save.padSpots = {};
    save.padSide = 0;
  } else save[what] = ((save[what] || 0) + 1) % (what === 'padSize' ? PAD_SIZES : PAD_SIDES).length;
  writeSave(save);
  applyDisplay();
  fitBoard();
}

/** The screen as the arrows see it: everything under the HUD. */
const padView = (): PadView => ({ width: window.innerWidth, height: window.innerHeight, top: $('hud').offsetTop + $('hud').offsetHeight });

/** Put the arrows and WAIT where the player dragged them, if they did (see showPadEditor). Over the board they turn see-through. */
function placeCustomPad(spots = save.padSpots[padShape(window.innerWidth, window.innerHeight)]) {
  const free = Boolean(spots) && touchScreen();
  document.documentElement.classList.toggle('pad-free', free);
  if (!spots || !free) return null;
  const view = padView();
  const { k, hide } = padSize();
  const at = placePad(spots, k, hide, view);
  const { cw, ch } = padSizes(k, hide, view);
  const pad = $('dpad');
  const set = (name: string, v: number) => pad.style.setProperty(name, `${Math.round(v)}px`);
  set('--ax', at.arrows.left);
  set('--ay', at.arrows.top);
  set('--cw', cw);
  set('--ch', ch);
  set('--wx', at.wait.left);
  set('--wy', at.wait.top);
  set('--ww', at.wait.width);
  set('--wh', at.wait.height);
  const board = canvas.getBoundingClientRect();
  pad.classList.toggle('arrows-over', boxesMeet(at.arrows, board, -8));
  pad.classList.toggle('wait-over', boxesMeet(at.wait, board, -8));
  return at;
}

/** Drag the arrows and WAIT anywhere, on the real board. Each drop is kept. */
function showPadEditor(back: () => void, inRun: boolean) {
  const shape = () => padShape(window.innerWidth, window.innerHeight);
  showOverlay(inRun ? 'pad-edit' : 'pad-edit-menu', `
    <div class="pad-bar">
      <b>Move the controls</b>
      <p>Drag the arrows and WAIT where you want them.</p>
      <div class="row">
        <button class="btn" id="pad-edit-size">Arrow size: ${padSize().name}</button>
        <button class="btn" id="pad-edit-reset">Reset</button>
        <button class="btn primary" id="back">Done</button>
      </div>
    </div>`);
  const root = document.documentElement;
  root.classList.add('pad-editing');
  const bar = overlay.querySelector<HTMLElement>('.pad-bar')!;
  const view = padView;

  /** Where both pieces are now, whether they've been moved before or not. */
  const boxes = (): { arrows: Box; wait: Box } => {
    const kept = placeCustomPad();
    if (kept) return kept;
    const box = (els: Element[]): Box => {
      const r = els.map((el) => el.getBoundingClientRect()).filter((b) => b.width);
      if (!r.length) return { left: 0, top: 0, width: 0, height: 0 };
      const left = Math.min(...r.map((b) => b.left));
      const top = Math.min(...r.map((b) => b.top));
      return { left, top, width: Math.max(...r.map((b) => b.right)) - left, height: Math.max(...r.map((b) => b.bottom)) - top };
    };
    return {
      arrows: box([...document.querySelectorAll('#dpad button[data-dir]:not(.wait)')]),
      wait: box([padSize().hide ? $('wait-btn') : document.querySelector('#dpad .wait')!]),
    };
  };
  /** The bar goes wherever it covers the least of the two pieces: under the HUD, in the middle or at the bottom. */
  const moveBar = () => {
    const v = view();
    const h = bar.offsetHeight;
    const now = boxes();
    const covered = (top: number) => [now.arrows, now.wait].reduce((sum, b) => sum + Math.max(0, Math.min(top + h, b.top + b.height) - Math.max(top, b.top)), 0);
    const tops = [v.top + 8, (v.height - h) / 2, v.height - h - 8];
    bar.style.top = `${tops.reduce((best, top) => (covered(top) < covered(best) ? top : best))}px`;
  };

  let drag: { piece: PadPiece; id: number; dx: number; dy: number; spots: PadSpots; ok: PadSpots } | null = null;
  const down = (e: PointerEvent) => {
    if (drag || bar.contains(e.target as Node)) return;
    const now = boxes();
    const hit = (b: Box) => b.width > 0 && boxesMeet(b, { left: e.clientX, top: e.clientY, width: 0, height: 0 }, 10);
    const piece: PadPiece | null = hit(now.wait) ? 'wait' : hit(now.arrows) ? 'arrows' : null;
    if (!piece) return;
    e.preventDefault();
    overlay.setPointerCapture(e.pointerId);
    const v = view();
    const spots: PadSpots = { arrows: now.arrows.width ? spotOf(now.arrows, v) : { x: 0.5, y: 0.85 }, wait: spotOf(now.wait, v) };
    const mid = spots[piece];
    drag = { piece, id: e.pointerId, dx: mid.x * v.width - e.clientX, dy: mid.y * v.height - e.clientY, spots, ok: spots };
    bar.classList.add('away');
  };
  const move = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const v = view();
    const { k, hide } = padSize();
    const size = padSizes(k, hide, v);
    const box = padBox({ x: (e.clientX + drag.dx) / v.width, y: (e.clientY + drag.dy) / v.height }, size[drag.piece], v);
    const other: PadPiece = drag.piece === 'wait' ? 'arrows' : 'wait';
    // The other one steps aside when this one is dragged onto it (and back, if it moves on).
    const rest = padBox(drag.spots[other], size[other], v);
    const aside = hide ? rest : stepAside(box, rest, v);
    if (!aside) return;
    drag.ok = { ...drag.ok, [drag.piece]: spotOf(box, v), [other]: spotOf(aside, v) };
    placeCustomPad(drag.ok);
  };
  const up = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.ok !== drag.spots) {
      save.padSpots = { ...save.padSpots, [shape()]: drag.ok };
      writeSave(save);
      sfx.step();
    }
    drag = null;
    bar.classList.remove('away');
    moveBar();
  };
  const leave = new AbortController();
  const opts = { signal: leave.signal };
  overlay.addEventListener('pointerdown', down, opts);
  overlay.addEventListener('pointermove', move, opts);
  overlay.addEventListener('pointerup', up, opts);
  overlay.addEventListener('pointercancel', up, opts);
  window.addEventListener('resize', moveBar, opts);
  // Any way off this screen (Done, Back, another screen taking over) ends the editing.
  const watch = new MutationObserver(() => {
    if (bar.isConnected && !overlay.hidden) return;
    watch.disconnect();
    leave.abort();
    root.classList.remove('pad-editing');
    placeCustomPad();
  });
  watch.observe(overlay, { childList: true, attributes: true, attributeFilter: ['hidden'] });
  on('#pad-edit-size', () => {
    stepPad('padSize');
    overlay.querySelector('#pad-edit-size')!.textContent = `Arrow size: ${padSize().name}`;
    moveBar();
  });
  on('#pad-edit-reset', () => {
    const { [shape()]: _, ...rest } = save.padSpots;
    save.padSpots = rest;
    writeSave(save);
    fitBoard();
    moveBar();
  });
  on('#back', back);
  moveBar();
}
/** The Brightness setting's next level, round from Brightest back to Normal. */
function stepBrightness() {
  save.brightness = (BRIGHTNESS.indexOf(brightLevel(save.brightness)) + 1) % BRIGHTNESS.length;
  writeSave(save);
  applyDisplay();
}

let game: Game;
let lastResult: RunResult | null = null;
let lastReward: RunReward | null = null;
/** The Seven Nights gift claimed by the run that just ended, if any. */
let lastWelcome: { day: number; reward: WelcomeReward } | null = null;
/** The Midwinter gift the last run opened, if any (shown on its results). */
let lastDig: ReturnType<typeof digGoods> = null;
let lastMidwinter: { n: number; reward: WelcomeReward } | null = null;
/** Set when a race stops the run on screen (time up, or decided), so no more moves are taken. */
let raceHalt = false;
/** Stops listening for who is waiting in the open race lobby (the title screen's count). */
let stopLobbyWatch: () => void = () => undefined;
let lastLabel = '';
/** Whether the run just finished was a personal best (a guest is asked for a name then), and whether the results' extra section is open. */
let lastPersonalBest = false;
let moreRunOpen = false;
let overlayTimer = 0;
/** A newer version of the game is out (see checkForUpdate); it loads at the title screen. */
let updateReady = false;
/** Combos completed during the current run, for the results screen and share text. */
let runCombos: ComboDef[] = [];

// ---------- layout ----------

/** The guided first run. While it's on, nothing is saved or counted. */
let tutorial: { step: number; busy: boolean; then: () => void; label: string } | null = null;

/** A computer screen with room for the board between two side columns (see the desktop layout in style.css). */
const DESKTOP = '(min-width: 1000px) and (min-height: 560px)';

/** Room kept over the board for a mode's own line: the Horde's waves and score, or the world boss's shared bar. */
let warRoom = 0;

function fitBoard() {
  const app = $('app');
  const width = app.clientWidth - 24;
  const touch = matchMedia('(pointer: coarse)').matches;
  // On a computer the board sits between the side columns and takes the full height.
  const desk = matchMedia(DESKTOP).matches;
  // (bigger on-screen arrows take more of the height: three rows of 48px, grown by the Arrow size setting;
  // with the arrows hidden, only a slim Wait button is left under the board)
  const pad = padSize().hide ? 210 : 330 + Math.round(3 * 48 * (padSize().k - 1));
  const reserved = desk ? 48 : (touch ? pad : 190) + (tutorial ? 40 : 0) + warRoom;
  const room = desk ? $('stage').clientWidth - 8 : width;
  const size = Math.max(200, Math.min(room, window.innerHeight - reserved));
  renderer.resize(size);
  placeCustomPad();
}
window.addEventListener('resize', fitBoard);

// ---------- run lifecycle ----------


function newGame(mode: Mode) {
  const today = dailyNumber();
  // (startRun makes sure today's Daily seed is here first; see daily-seed.ts)
  const seed = mode === 'daily' ? knownDailySeed(today, ONLINE) ?? hashSeed('cryptfall-daily', today) : (Math.random() * 2 ** 32) >>> 0;
  const dailyNo = mode === 'daily' ? today : 0;
  showGame(new Game(mode, seed, dailyNo, runConfig(mode, dailyNo)));
}

function showGame(g: Game) {
  delete document.body.dataset.dying;
  raceHalt = false;
  game = g;
  $('practice-tag').hidden = !practice();
  portalPlaying(true);
  runCombos = [];
  turnLog = [];
  fall.reset();
  renderer.setDanger([]);
  $('stage').classList.remove('danger');
  renderer.outfit = outfitFor(game.hero);
  renderer.pet = meta.pet;
  renderer.trail = meta.race.trail;
  renderer.finisher = meta.race.finisher;
  const world = g.mode === 'story' && raidRun && bellOpen() ? raidRun : null;
  const line = newLook() && g.mode === 'horde' ? 29 : world ? (window.innerHeight <= 620 ? 12 : 30) : 0;
  if (warRoom !== line) {
    warRoom = line;
    fitBoard();
  }
  renderer.tower = world?.slot.kind ?? null;
  renderer.setGame(game);
  renderer.consume(game.events.splice(0));
  updateHud(true);
}

/**
 * Practice: today's Daily again, as often as you like, once the try that counts is done. Nothing
 * about it is saved, counted or sent (see practice.ts), and a saved Endless run is left as it was.
 */
let practiceGame: Game | null = null;
/** Whether the run on screen is practice (tied to that one game, as with the try-out below). */
const practice = () => Boolean(game) && game === practiceGame;

function startPractice() {
  // (past midnight there's a new Daily, and its real try comes first)
  if (!practiceOpen(dailyNumber(), save.daily)) return showTitle();
  if (knownDailySeed(dailyNumber(), ONLINE) === null || !omenKnown(dailyNumber())) {
    // A device that only knows the result (played on another): fetch the crypt first.
    void Promise.all([knownDailySeed(dailyNumber(), ONLINE) ?? fetchDailySeed(dailyNumber()), fetchOmen(dailyNumber())]).then(([seed, omen]) => {
      if (seed !== null && omen) startPractice();
      else toast("Today's crypt comes from the server, so it can't be opened without a connection.");
    });
    return;
  }
  challenge = null;
  unlockAudio();
  newGame('daily');
  practiceGame = game;
  $('practice-tag').hidden = false;
  startClock(0, null);
  setMusicDepth(game.floor, game.zone.def.key);
  setMusicMood(game.isBossFloor() ? 'boss' : 'crypt');
  hideOverlay();
  sfx.stairs();
}

/** Leave practice for the title, with nothing kept. */
function leavePractice() {
  practiceGame = null;
  hideOverlay();
  newGame('endless');
  showTitle();
}

/** How a practice run went, beside the Daily that counted. */
function showPracticeEnd(floor: number, day: ReturnType<typeof notePractice>) {
  portalPlaying(false);
  setMusicDepth(0);
  setMusicMood('fallen');
  const real = save.daily[game.dailyNo]?.floor ?? 0;
  const o = outfitFor(game.hero);
  const said = floor > real ? `${floor - real} ${floor - real === 1 ? 'floor' : 'floors'} deeper than your Daily` : floor === real ? 'As deep as your Daily' : `Your Daily is still ${real - floor} ${real - floor === 1 ? 'floor' : 'floors'} ahead`;
  showOverlay('practice', `
    <div class="death-head">
      <img class="hero-portrait" src="${heroPortrait(game.hero, game.relics, game.relicLog, 8, o.look, o.head)}" alt="Your hero" width="96" height="96" />
      <div>
        <h2 class="dead">You have fallen</h2>
        <p class="sub">${`Practice · Daily #${game.dailyNo}`} · slain by ${killedByPhrase(game.killedBy)}</p>
      </div>
    </div>
    <div class="big-stats practice-stats">
      <div><b>${floor}</b>THIS RUN</div>
      <div class="counts"><b>${real}</b>YOUR DAILY</div>
      ${day.goes > 1 ? `<div><b>${day.best}</b>PRACTICE BEST</div>` : ''}
    </div>
    <p class="practice-said">${said}</p>
    ${fellHtml({ floor, kills: game.kills, turns: game.turns, relics: '', killedBy: killedByPhrase(game.killedBy) } as RunResult)}
    ${practiceOpen(dailyNumber(), save.daily) && game.dailyNo === dailyNumber() ? '<button class="btn primary" id="practice-again">Practice again<small>Same crypt, same hero</small></button>' : ''}
    <button class="btn" id="title">Title</button>
    <p class="fine">Practice doesn't count: no board, Souls, streak or Grave Goods. Your first try stands.</p>`);
  on('#practice-again', startPractice);
  on('#title', leavePractice);
}

/** The way into practice, on the Daily's results and on the title once it's done. */
function practiceButtonHtml(): string {
  const today = dailyNumber();
  if (!practiceOpen(today, save.daily)) return '';
  const day = readPractice(today);
  return `<button class="btn practice-btn" id="practice">Practice today's crypt<small>${day.goes ? `Practice best: floor ${day.best}` : 'Only your first try counts'}</small></button>`;
}

/**
 * A try-out run (onemorecrypt.com/?deathtest): Endless from floor 151, where Death walks, with a
 * strong build and a shield nothing but Death gets through. Nothing about it is saved, counted or sent
 * to a leaderboard, and a saved Endless run is left as it was.
 */
let deathTestGame: Game | null = null;
/** Whether the run on screen is the try-out (tied to that one game, so a real run after it saves as usual). */
const deathTest = () => Boolean(game) && game === deathTestGame;

function startDeathTest() {
  unlockAudio();
  challenge = null;
  newGame('endless');
  deathTestGame = game;
  game.relics = { ember: 3, storm: 3, frost: 2, fang: 3, whetstone: 4, thorns: 2, whirl: 2, heart: 3 };
  game.relicLog = Object.keys(game.relics) as typeof game.relicLog;
  (game as unknown as { enterFloor(floor: number): void }).enterFloor(151);
  deathTestTurn();
  showGame(game);
  startClock();
  setMusicDepth(game.floor, game.zone.def.key);
  setMusicMood('crypt');
  hideOverlay();
  sfx.stairs();
  toast('Death test: floor 151. Nothing here is saved or counted.');
}

/**
 * Each turn of the try-out: the hero's shield is topped up (this deep a single blow kills, by
 * design) and the foes are cut down to size, so only Death can end it.
 */
function deathTestTurn() {
  if (game.phase === 'dead') return;
  (game as unknown as { shieldCharges: number }).shieldCharges = 99;
  game.player.hp = game.player.maxHp;
  for (const e of game.enemies) if (!e.ally) e.hp = Math.min(e.hp, 40);
  // He rises soon after you arrive, rather than after the floor's usual wait.
  if (game.reaper?.waiting && game.reaperIn > 6) game.reaperIn = 6;
}

/**
 * Today's Daily comes from the server (see daily-seed.ts): fetch its seed, then start it. Without
 * a connection it can't be opened, so say so and offer another try.
 */
function openDaily() {
  const today = dailyNumber();
  showOverlay('daily-seed', `<h2>Daily #${today}</h2><p class="sub">Opening today's crypt…</p>`);
  void Promise.all([knownDailySeed(today, ONLINE) ?? fetchDailySeed(today), fetchOmen(today)]).then(([seed, omen]) => {
    if (screen !== 'daily-seed') return;
    if (seed !== null && omen) return enterDaily();
    showOverlay('daily-seed', `
      <h2>Daily #${today}</h2>
      <p class="sub">Today's crypt comes from the server, so it can't be opened without a connection.</p>
      <p class="fine">Check your connection and try again. Endless and the Horde work offline.</p>
      <button class="btn primary" id="again">Try again</button>
      <button class="btn" id="back">Back</button>`);
    on('#again', openDaily);
    on('#back', showTitle);
  });
}

/** Into today's Daily: its omen turns over first (once omens have begun), then the run starts. */
function enterDaily() {
  const today = dailyNumber();
  if (updateReady && reloadForUpdate()) return;
  if (knownDailySeed(today, ONLINE) === null || !omenKnown(today)) return openDaily();
  showOmen(today, showTitle, () => startRun('daily'));
}

function startRun(mode: Mode) {
  // Today's Daily counts once: don't spend it on an old copy when a newer one is out.
  if (mode === 'daily' && updateReady && reloadForUpdate()) return;
  if (mode === 'daily' && (knownDailySeed(dailyNumber(), ONLINE) === null || !omenKnown(dailyNumber()))) return openDaily();
  challenge = null;
  unlockAudio();
  void pingActivity(true);
  newGame(mode);
  if (mode === 'daily' || mode === 'endless') noteRun(mode, 'start');
  startClock();
  saveRun();
  setMusicDepth(game.floor, game.zone.def.key);
  setMusicMood(game.isBossFloor() ? 'boss' : 'crypt');
  hideOverlay();
  sfx.stairs();
  // Yesterday's champion is heralded as everyone else enters today's crypt.
  if (mode === 'daily' && champion?.day === dailyNumber() && !champion.me) {
    window.setTimeout(() => game?.mode === 'daily' && game.floor === 1 && renderer.banner(`${champion!.row.name.toUpperCase()} REIGNS`, '#f2c14e'), 1700);
  }
}

// ---------- tutorial ----------

function startTutorial(then: () => void, label = 'Enter the crypt') {
  unlockAudio();
  noteRun('title', 'tutorial');
  // The tutorial's own funnel: started, the furthest step reached, and finished.
  noteRun('tutorial', 'start');
  tutorial = { step: 0, busy: false, then, label };
  game = new Game('endless', 7, 0, { hero: 'knight', pool: fullPool() });
  runCombos = [];
  document.body.classList.add('tutorial');
  $('coach').hidden = false;
  hideOverlay();
  fitBoard();
  stageTutorial();
  setMusicDepth(1);
  setMusicMood('crypt');
  sfx.stairs();
}

function stageTutorial() {
  if (!tutorial) return;
  const step = TUTORIAL[tutorial.step];
  game.stage(step.scene);
  renderer.setGame(game);
  updateHud(true);
  const legal = tutorial.step === 0
    ? `<span class="coach-legal">By playing you agree to our <a href="${PRIVACY_URL}" target="_blank" rel="noopener">Privacy Policy</a>.</span>`
    : '';
  const says = typeof step.coach === 'function' ? step.coach(matchMedia('(pointer: coarse)').matches) : step.coach;
  coach(`${tutorial.step + 1} / ${TUTORIAL.length} · ${step.title}`, says + legal);
  tutorial.busy = false;
  placeMoveHint();
  armTutorialDemo();
}

// Nobody has touched anything yet: after a few seconds the hero takes the first step alone, so
// the board moves, the ghoul closes in, and the pointer lands on it. Then it's the player's turn.
let demoTimer = 0;
function armTutorialDemo() {
  window.clearTimeout(demoTimer);
  if (!tutorial || tutorial.step !== 0 || tutorialTouched) return;
  demoTimer = window.setTimeout(() => {
    if (!tutorial || tutorial.step !== 0 || tutorialTouched || tutorial.busy || game.phase !== 'play' || !overlay.hidden) return;
    const foe = game.enemies[0];
    if (!foe) return;
    const dx = foe.x - game.player.x;
    const dy = foe.y - game.player.y;
    // (only ever a step toward it, never the blow itself: that one is theirs)
    if (Math.abs(dx) + Math.abs(dy) <= 1) return;
    const step = Math.abs(dy) >= Math.abs(dx) ? { x: 0, y: Math.sign(dy) } : { x: Math.sign(dx), y: 0 };
    if (game.act(step.x, step.y)) {
      processEvents();
      coach(`1 / ${TUTORIAL.length} · ${TUTORIAL[0].title}`, `Your turn! <b>${matchMedia('(pointer: coarse)').matches ? 'Tap the ghoul' : 'Walk into the ghoul'}</b> to strike it.`);
    }
    armTutorialDemo();
  }, 4500);
}

function coach(head: string, text: string) {
  $('coach-step').textContent = head;
  $('coach-text').innerHTML = text;
  const box = $('coach');
  box.classList.remove('pop');
  void box.offsetWidth;
  box.classList.add('pop');
}

function tutorialEvents(events: GameEvent[]) {
  if (!tutorial) return;
  updateHud();
  placeMoveHint();
  if (game.phase === 'dead') {
    tutorial.busy = true;
    toast('Fallen! Try that again.');
    window.setTimeout(stageTutorial, 1100);
    return;
  }
  if (!TUTORIAL[tutorial.step].done(game, events)) return;
  if (game.phase === 'choose') {
    coach(`${TUTORIAL.length} / ${TUTORIAL.length} · Relics`, RELIC_COACH);
    window.clearTimeout(overlayTimer);
    overlayTimer = window.setTimeout(showChoice, 280);
    return;
  }
  tutorial.busy = true;
  tutorial.step++;
  placeMoveHint();
  noteRun('tutorial', 'quit', tutorial.step);
  renderer.banner('NICELY DONE!', '#7ee081');
  window.setTimeout(() => sfx.relic(), 150);
  window.setTimeout(stageTutorial, 1100);
}

// A pointer over the tile to step onto, for the tutorial's first step: half of those who
// started it never made a move at all.
const moveHint = document.createElement('div');
moveHint.id = 'move-hint';
moveHint.hidden = true;
moveHint.innerHTML = '<i></i><span></span>';
document.body.appendChild(moveHint);
function placeMoveHint() {
  const foe = tutorial && tutorial.step === 0 && game.phase === 'play' ? game.enemies[0] : null;
  if (!foe) {
    moveHint.hidden = true;
    return;
  }
  const dx = foe.x - game.player.x;
  const dy = foe.y - game.player.y;
  const step = Math.abs(dy) >= Math.abs(dx) ? { x: 0, y: Math.sign(dy) } : { x: Math.sign(dx), y: 0 };
  const r = canvas.getBoundingClientRect();
  const ts = r.width / W;
  moveHint.style.cssText = `left:${r.left + (game.player.x + step.x) * ts}px;top:${r.top + (game.player.y + step.y) * ts}px;width:${ts}px;height:${ts}px`;
  moveHint.querySelector('span')!.textContent = matchMedia('(pointer: coarse)').matches ? '👆' : step.y < 0 ? '▲' : step.y > 0 ? '▼' : step.x < 0 ? '◀' : '▶';
  moveHint.hidden = false;
}
window.addEventListener('resize', () => placeMoveHint());

let tutorialTouched = false;
function endTutorial() {
  moveHint.hidden = true;
  tutorial = null;
  document.body.classList.remove('tutorial');
  $('coach').hidden = true;
  save.tutorialDone = true;
  writeSave(save);
  fitBoard();
}

function finishTutorial() {
  if (!tutorial) return;
  const { then, label } = tutorial;
  noteRun('tutorial', 'end', TUTORIAL.length + 1);
  endTutorial();
  // Straight on into the real crypt, with no stop in between (a replay from the title
  // still ends on its own screen).
  if (label !== 'Back to the title') {
    renderer.banner('NOW THE REAL CRYPT', '#f2c14e');
    toast('🕯️ Today\'s crypt: the same for everyone. How deep can you go?');
    window.setTimeout(then, 900);
    return;
  }
  showOverlay('tutorial-done', `
    <img class="hero-portrait ${auraClass(outfitFor(game.hero).aura).cls}" style="${auraClass(outfitFor(game.hero).aura).style}" src="${heroPortrait(game.hero, game.relics, game.relicLog, 8, outfitFor(game.hero).look, outfitFor(game.hero).head)}" alt="" width="96" height="96" />
    <h2>You're ready</h2>
    <p class="sub">That's all you need to know. Each floor gets meaner, so build well. Bosses wait on every 5th floor.</p>
    <button class="btn primary" id="go">${label}</button>
    <button class="link-btn" id="back">Back to the title</button>`);
  on('#go', then);
  on('#back', showTitle);
}

function skipTutorial() {
  if (!tutorial) return;
  const { then } = tutorial;
  // Skips are told apart from walking away: 100 + the step it was skipped on.
  noteRun('tutorial', 'quit', 100 + tutorial.step);
  endTutorial();
  then();
}
$('coach-skip').addEventListener('click', skipTutorial);

/** First time in the Android app: sign in to an account played elsewhere, or start fresh. */
function showAppWelcome(enter: () => void) {
  showOverlay('app-welcome', `
    <h2>Welcome to the app</h2>
    <p class="sub">Played in your browser before? Sign in first, so your streak, Souls and runs stay on your account.</p>
    <button class="btn primary" id="aw-signin">Sign in with email<small>The email you already play with</small></button>
    ${X_LOGIN ? '<button class="btn x" id="aw-x">Continue with 𝕏</button>' : ''}
    <button class="btn" id="aw-new">I'm new here<small>Start with a one-minute tutorial</small></button>
    <p class="fine legal">By playing you agree to our <a href="${PRIVACY_URL}" target="_blank" rel="noopener">Privacy Policy</a>.</p>`);
  const again = () => showAppWelcome(enter);
  on('#aw-signin', () => showLogin(() => (signedIn() || session.account ? showTitle() : again()), 'email', '', again));
  on('#aw-x', () => void signInWithX().catch((e) => toast((e as Error).message)));
  on('#aw-new', enter);
}

/** Never played, never signed in, never seen the crypt: a first visit. */
function firstVisit(): boolean {
  return !save.tutorialDone && save.totals.runs === 0 && !save.seenOnlineLogin && !save.seenLogin && !savedRun() && !session.account;
}

/** First run ever: offer the tutorial before the real thing. */
function withTutorialOffer(go: () => void, back?: () => void) {
  if (save.tutorialDone || save.totals.runs > 0) return go();
  showOverlay('tutorial-offer', `
    <h2>First time in the crypt?</h2>
    <p class="sub">Learn the basics in a minute: move, strike, dodge, descend.</p>
    <button class="btn primary" id="learn">Play the tutorial<small>About a minute</small></button>
    <button class="btn" id="skip">Skip, I know how to play</button>
    ${back ? '<button class="btn" id="back">Back</button>' : ''}
    <p class="fine legal">By playing you agree to our <a href="${PRIVACY_URL}" target="_blank" rel="noopener">Privacy Policy</a>.</p>`);
  if (back) on('#back', back);
  on('#learn', () => startTutorial(go));
  on('#skip', () => {
    save.tutorialDone = true;
    writeSave(save);
    go();
  });
}

// ---------- resuming an interrupted run ----------
// The game is deterministic, so a run is saved as its seed plus every input, and
// rebuilt by replaying them. Closing the tab (or the X in-app browser) loses nothing.

const RUN_KEY = 'wardenfall:run';

interface SavedRun {
  mode: Mode;
  seed: number;
  dailyNo: number;
  log: string;
  seconds?: number;
  /** Seconds of play when each floor from 2 on began (see `runSplits`). */
  splits?: number[];
  /** A challenge being played, so it carries on after a reload. */
  challenge?: Challenge;
}

/** The challenge the current run is playing (null for an ordinary run). */
let challenge: Challenge | null = null;
/** The challenge the last finished run played, for its results screen. */
let lastChallenge: Challenge | null = null;

// Time played this run. Each input adds the time since the last one, capped, so a
// run left open in a background tab doesn't count as play.
const IDLE_CAP_MS = 30_000;
let runSeconds = 0;
let lastInputAt = 0;
// The play clock when each floor from 2 on began, sent with the run so a race ghost can keep each
// floor's real speed. Null when they can't be trusted (a run resumed from a save made before they were kept).
let runSplits: number[] | null = [];

function startClock(seconds = 0, splits: number[] | null = []) {
  runSeconds = seconds;
  runSplits = splits;
  lastInputAt = performance.now();
}

/** Stamp the floors reached since the last input (stairs, or a fall through several). */
function noteSplits() {
  if (!game || !runSplits) return;
  while (runSplits.length < Math.min(game.floor - 1, 500)) runSplits.push(Math.round(runSeconds));
}

/** A saved run's floor times, if they cover every floor it has reached. */
function savedSplits(floor: number): number[] | null {
  try {
    const run = JSON.parse(localStorage.getItem(RUN_KEY) ?? 'null') as SavedRun | null;
    const s = Array.isArray(run?.splits) ? run.splits.map((x) => Math.max(0, Math.round(Number(x) || 0))) : [];
    return s.length === floor - 1 ? s : null;
  } catch {
    return null;
  }
}

function clockInput() {
  if (!game || tutorial) return;
  noteSplits();
  const now = performance.now();
  if (lastInputAt) runSeconds += Math.min(now - lastInputAt, IDLE_CAP_MS) / 1000;
  lastInputAt = now;
}

function savedSeconds(): number {
  try {
    const run = JSON.parse(localStorage.getItem(RUN_KEY) ?? 'null') as SavedRun | null;
    return Math.max(0, Number(run?.seconds) || 0);
  } catch {
    return 0;
  }
}

// ---------- runs kept on the account ----------
// While signed in (a guest account counts), an unfinished run is copied to the account every
// so often, so clearing the browser (or switching device) doesn't lose it.
const CLOUD_EVERY = 15000;
let cloudTimer = 0;
let cloudDirty: CloudRuns = {};
function cloudPush(slot: keyof CloudRuns, value: unknown, now = false) {
  if (!ONLINE || !session.account?.name) return;
  cloudDirty[slot] = value;
  if (now) return void flushCloud();
  if (!cloudTimer) cloudTimer = window.setTimeout(() => void flushCloud(), CLOUD_EVERY);
}
async function flushCloud() {
  window.clearTimeout(cloudTimer);
  cloudTimer = 0;
  const patch = cloudDirty;
  cloudDirty = {};
  const acc = session.account;
  if (!acc || !Object.keys(patch).length) return;
  await saveCloudRuns(acc.id, patch).catch(() => undefined);
}
window.addEventListener('visibilitychange', () => {
  if (document.hidden) void flushCloud();
});
window.addEventListener('pagehide', () => void flushCloud());

/** After signing in: an unfinished run on the account comes back if this browser has none (or an older one). */
onAccountSynced(() => {
  const acc = session.account;
  if (!acc) return;
  void loadCloudRuns(acc.id).then((remote) => {
    if (!remote) return;
    let restored = false;
    for (const [slot, key] of [['run', RUN_KEY], ['horde', HORDE_RUN_KEY]] as const) {
      const r = remote[slot] as { seed?: number; log?: string } | null | undefined;
      if (!r || typeof r.log !== 'string') continue;
      try {
        const raw = localStorage.getItem(key);
        const local = raw ? (JSON.parse(raw) as { seed?: number; log?: string }) : null;
        // Keep this browser's run unless the account's is the same run, further along.
        if (local && !(local.seed === r.seed && (local.log?.length ?? 0) < r.log.length)) continue;
        localStorage.setItem(key, JSON.stringify(r));
        restored = true;
      } catch {
        // storage blocked: nothing to restore into
      }
    }
    if (restored && (savedRun() || savedHorde())) {
      toast('☁️ Your unfinished run is back. Tap Continue to pick it up.');
      if (screen === 'title') showTitle();
    }
  });
});

function saveRun() {
  // Story chapters are short, and start over rather than resume.
  if (!game || game.phase === 'dead' || game.mode === 'story' || deathTest() || practice() || raceOn()) return;
  // A Horde run keeps its own slot, so it never overwrites a saved Endless or Daily run.
  if (game.mode === 'horde') {
    try {
      const run = { dailyNo: game.dailyNo, seed: game.seed, log: game.header() + game.log, seconds: Math.round(runSeconds) };
      localStorage.setItem(HORDE_RUN_KEY, JSON.stringify(run));
      cloudPush('horde', run);
    } catch {
      // Storage blocked: the run just can't be resumed.
    }
    return;
  }
  try {
    noteSplits();
    const run: SavedRun = { mode: game.mode, seed: game.seed, dailyNo: game.dailyNo, log: game.header() + game.log, seconds: Math.round(runSeconds), ...(runSplits ? { splits: runSplits } : {}), ...(challenge ? { challenge } : {}) };
    localStorage.setItem(RUN_KEY, JSON.stringify(run));
    cloudPush('run', run);
  } catch {
    // Storage blocked: the run just can't be resumed.
  }
}

const HORDE_RUN_KEY = 'omc:horde-run';

function clearHordeRun() {
  cloudPush('horde', null, true);
  try {
    localStorage.removeItem(HORDE_RUN_KEY);
  } catch {
    // ignore
  }
}

/** Today's unfinished Horde run, rebuilt from its log, and the time spent on it so far. */
function savedHorde(): { game: Game; seconds: number } | null {
  try {
    const raw = localStorage.getItem(HORDE_RUN_KEY);
    if (!raw) return null;
    const run = JSON.parse(raw) as { dailyNo: number; seed: number; log: string; seconds: number };
    if (run.dailyNo !== dailyNumber()) {
      clearHordeRun();
      return null;
    }
    const g = Game.replay('horde', run.seed, run.dailyNo, run.log);
    if (g.phase === 'dead') {
      clearHordeRun();
      return null;
    }
    return { game: g, seconds: Math.max(0, Number(run.seconds) || 0) };
  } catch {
    clearHordeRun();
    return null;
  }
}

function clearRun() {
  cloudPush('run', null, true);
  try {
    localStorage.removeItem(RUN_KEY);
  } catch {
    // ignore
  }
}

/** A saved run that can still be continued, rebuilt and ready to show. */
function savedRun(): Game | null {
  try {
    const raw = localStorage.getItem(RUN_KEY);
    if (!raw) return null;
    const run = JSON.parse(raw) as SavedRun;
    // Yesterday's Daily left unfinished over midnight can still be finished (and still counts).
    if (run.mode === 'daily' && !dailyRunResumable(run.dailyNo, dailyNumber(), Boolean(save.daily[run.dailyNo]))) {
      clearRun();
      return null;
    }
    const g = Game.replay(run.mode, run.seed, run.dailyNo, run.log);
    if (g.phase === 'dead') {
      clearRun();
      return null;
    }
    return g;
  } catch {
    clearRun();
    return null;
  }
}

/** The challenge a saved run was playing, if any. */
function savedChallenge(): Challenge | null {
  try {
    return (JSON.parse(localStorage.getItem(RUN_KEY) ?? 'null') as SavedRun | null)?.challenge ?? null;
  } catch {
    return null;
  }
}

function resumeRun(g: Game) {
  challenge = savedChallenge();
  unlockAudio();
  startClock(savedSeconds(), savedSplits(g.floor));
  showGame(g);
  if (g.mode === 'daily' || g.mode === 'endless') noteRun(g.mode, 'start');
  if (g.mode === 'daily' && g.dailyNo !== dailyNumber()) toast(`Yesterday's crypt, Daily #${g.dailyNo}. It still counts, and today's opens once you finish it.`);
  setMusicDepth(g.floor, g.zone.def.key);
  setMusicMood(g.isBossFloor() ? 'boss' : 'crypt');
  hideOverlay();
  sfx.stairs();
  if (g.phase === 'choose') showChoice();
  else if (g.phase === 'event') showEvent();
}

function killedByPhrase(name: string): string {
  return /^(the|their|a|an) /i.test(name) || name === 'Death' ? name : `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;
}

function finishRun(abandoned = false) {
  if (raceOn()) {
    // A race has its own ending: nothing is recorded, and the race decides what happens next.
    window.clearTimeout(overlayTimer);
    raceRunEnded(abandoned);
    return;
  }
  if (practice()) {
    const floor = game.floor;
    const day = notePractice(game.dailyNo, floor);
    window.clearTimeout(overlayTimer);
    overlayTimer = window.setTimeout(() => showPracticeEnd(floor, day), game.killedBy === 'Death' ? 2400 : 1500);
    return;
  }
  if (deathTest()) {
    // The try-out: watch the ending on the board, then back to the title with nothing recorded.
    deathTestGame = null;
    window.clearTimeout(overlayTimer);
    overlayTimer = window.setTimeout(() => {
      showTitle();
      toast('Death test over. Nothing was saved. Open the link again for another go.');
    }, abandoned ? 0 : game.killedBy === 'Death' ? 3200 : 1100);
    return;
  }
  const result: RunResult = {
    floor: game.floor,
    kills: game.kills,
    turns: game.turns,
    relics: game.relicEmojis(),
    killedBy: abandoned ? 'their own cowardice' : killedByPhrase(game.killedBy),
    hero: HERO_BY_ID[game.hero].name,
    combos: runCombos.map((c) => `${c.emoji} ${c.name}`).join(', ') || undefined,
    seconds: Math.round(runSeconds),
  };
  noteSplits();
  const splits = runSplits?.length ? runSplits.join(',') : undefined;
  clearRun();
  clearBeat();
  if (game.mode === 'daily' || game.mode === 'endless') noteRun(game.mode, 'end', game.floor, signedIn());
  // Record the daily first, so today counts toward the streak and its rewards.
  if (game.mode === 'daily') recordDaily(save, game.dailyNo, result);
  const stylesBefore = earnedStyles();
  const streak = streakStats(save, dailyNumber());
  noteStreak(streak);
  noteDeepest(result.floor);
  lastReward = finishRunMeta(game, streak.current);
  // New name inks and effects this run earned (Dailies played, depth, streak)
  for (const key of earnedStyles()) {
    if (!stylesBefore.includes(key)) lastReward.unlocks.push({ icon: '🖋️', title: `Name ${key.startsWith('ink:') ? 'ink' : 'effect'}: ${styleName(key)}`, detail: 'Wear it from the Name tab in your Hall' });
  }
  const bounty = progressBounties(game, dailyNumber());
  lastReward.souls += bounty.souls;
  lastReward.lines.push(...bounty.lines);
  lastReward.unlocks.push(...bounty.notes);
  // Seven Nights: one gift a day, for finishing any run.
  lastWelcome = claimWelcome(dailyNumber());
  if (lastWelcome) {
    const r = lastWelcome.reward;
    if ('souls' in r) {
      lastReward.souls += r.souls;
      lastReward.lines.push([`Seven Nights, day ${lastWelcome.day}`, r.souls]);
    } else {
      const label = welcomeLabel(r);
      lastReward.unlocks.push({ icon: label.icon, title: `Seven Nights, day ${lastWelcome.day}: ${label.name}`, detail: 'A gift for coming back. Wear it from the Wardrobe' });
    }
  }
  // The Twelve Gifts of Midwinter: one a day for finishing any run while the season is open.
  lastMidwinter = claimMidwinter(dailyNumber());
  if (lastMidwinter) {
    const r = lastMidwinter.reward;
    if ('souls' in r) {
      lastReward.souls += r.souls;
      lastReward.lines.push([`Midwinter gift ${lastMidwinter.n}`, r.souls]);
    } else {
      const label = midwinterLabel(r);
      lastReward.unlocks.push({ icon: label.icon, title: `Midwinter gift ${lastMidwinter.n}: ${label.name}`, detail: 'One of the Twelve Gifts. Wear it from the Wardrobe' });
    }
  }
  // Grave Goods: the run digs up a piece of this week's set (and last week's spares become Souls).
  const leftover = settleGoods(dailyNumber());
  if (leftover) {
    lastReward.souls += leftover;
    lastReward.lines.push(["Last week's spare grave goods", leftover]);
  }
  lastDig = digGoods(dailyNumber(), game.floor);
  // A challenge run: its own board, not the Endless leaderboard or your Endless best.
  const ch = challenge;
  challenge = null;
  lastChallenge = ch;
  if (ch && beats(result, ch) && ch.user_id !== session.account?.id) {
    const won = noteDuelWin(ch.code);
    if (won.souls) {
      lastReward.souls += won.souls;
      lastReward.lines.push(['Beat the challenge', won.souls]);
    }
    if (won.feat) lastReward.achievements.push(won.feat);
  }
  let best = false;
  // (a first Daily is a best too: that's the moment to offer a guest a name)
  lastPersonalBest = game.mode === 'daily' ? result.floor > save.totals.bestDaily : !ch && result.floor > save.bestEndless;
  moreRunOpen = false;
  if (game.mode === 'daily') {
    lastLabel = `Daily #${game.dailyNo}`;
  } else if (ch) {
    lastLabel = `Challenge vs ${ch.name}`;
  } else {
    if (result.floor > save.bestEndless) {
      best = save.bestEndless > 0;
      save.bestEndless = result.floor;
    }
    lastLabel = 'Endless';
  }
  save.totals.runs += 1;
  void claimInviteIfDue();
  save.totals.kills += result.kills;
  if (game.mode === 'daily') save.totals.bestDaily = Math.max(save.totals.bestDaily, result.floor);
  writeSave(save);
  lastResult = result;
  // (what the run earned is listed on the results themselves, not in banners over them)

  // Story chapters end in finishStory, so only daily and Endless runs get here.
  const mode = game.mode === 'daily' ? 'daily' : 'endless';
  const dailyNo = game.dailyNo;
  const uploaded = ch ? postChallengeRun(ch) : recordRun({
    mode,
    daily_no: mode === 'daily' ? dailyNo : null,
    seed: game.seed,
    floor: result.floor,
    kills: result.kills,
    turns: result.turns,
    relics: result.relics,
    killed_by: result.killedBy,
    log: game.header() + game.log,
    seconds: result.seconds,
    ...(splits ? { splits } : {}),
  });
  window.clearTimeout(overlayTimer);
  const results = () => {
    showDeath(result, best);
    if (ch) {
      void uploaded.then(() => fillChallengeBoard(ch));
      return;
    }
    void uploaded
      .then((ok) => (ok || (mode === 'daily' && !signedIn()) ? rankLine(mode, dailyNo, result.floor) : ''))
      .then((line) => setRank(line))
      .catch(() => setRank('Saved. It will upload when you are back online.'));
  };
  overlayTimer = window.setTimeout(() => {
    // The Daily is over: the vote on tomorrow's omen comes first, then how the run went.
    if (mode === 'daily' && omenVoteHtml() && !omenVoted()) showFallenVote(result, uploaded, results);
    else results();
  // Death's touch gets a longer beat on the board: his scythe sweeps and the colour drains before the results.
  // (and every other ending gets its own second: run through, shot, burned, impaled...)
  }, abandoned ? 0 : game.killedBy === 'Death' ? 2400 : 1500);
}

function setRank(text: string) {
  const el = document.getElementById('rank');
  if (el && screen === 'death') el.textContent = text;
}

// ---------- input ----------

function act(dx: number, dy: number) {
  unlockAudio();
  // (nor while the depth-map cut into a new zone covers the board: no moving blind)
  if (!game || game.phase !== 'play' || !overlay.hidden || tutorial?.busy || fusionPlaying || raceHalt || renderer.cutting) return;
  clockInput();
  // The first input of the tutorial, to tell "never touched it" from "tried and left".
  if (tutorial && !tutorialTouched) {
    tutorialTouched = true;
    noteRun('tutorial', 'tap');
  }
  if (game.act(dx, dy)) processEvents();
  else {
    sfx.bump();
    const x = game.player.x + dx;
    const y = game.player.y + dy;
    if (dx || dy) if (!game.inBounds(x, y) || game.isWall(x, y)) waitHint();
  }
}

// Development only: the running game, for browser checks (never in the built site).
if (import.meta.env.DEV) Object.assign(window as unknown as object, { __game: () => game, __renderer: () => renderer });

// ---------- walking to the stairs ----------
// Once a floor is clear, tapping the open stairs (or pressing Enter) walks the hero there, a
// step at a time, by the safest shortest way (Game.pathToStairs). Each step is an ordinary
// move, so the run records and replays as usual. Any touch or key stops it, and so does
// anything that changes the picture: a foe appearing, losing health, a screen opening.
const WALK_STEP_MS = 110;
let walk: { timer: number; hp: number; floor: number } | null = null;

function stopWalk() {
  if (!walk) return;
  window.clearTimeout(walk.timer);
  walk = null;
}

/** Starts the walk to the stairs; false when there's no clear floor or no safe way there. */
function walkToStairs(): boolean {
  if (!game || game.phase !== 'play' || !overlay.hidden || tutorial || raceHalt || !game.pathToStairs()) return false;
  stopWalk();
  walk = { timer: 0, hp: game.player.hp, floor: game.floor };
  const step = () => {
    if (!walk) return;
    const path = game.phase === 'play' && overlay.hidden && game.floor === walk.floor && game.player.hp >= walk.hp ? game.pathToStairs() : null;
    if (!path || renderer.cutting || fusionPlaying) return stopWalk();
    walk.hp = Math.max(walk.hp, game.player.hp);
    act(path[0].x, path[0].y);
    // (the last step lands on the stairs: the floor ends and the walk with it)
    if (walk && game.floor === walk.floor) walk.timer = window.setTimeout(step, WALK_STEP_MS);
    else stopWalk();
  };
  step();
  return true;
}

/** Walking into a wall doesn't pass the turn. The first few times, say how to wait. */
function waitHint() {
  let shown = 0;
  try {
    shown = Number(localStorage.getItem('omc:waitHint')) || 0;
    if (shown >= 3) return;
    localStorage.setItem('omc:waitHint', String(shown + 1));
  } catch {
    // Storage blocked: still show the hint.
  }
  toast(matchMedia('(pointer: coarse)').matches ? 'To wait a turn, tap WAIT or your hero' : 'To wait a turn, press Space');
}

function processEvents() {
  const events = game.events.splice(0);
  renderer.consume(events);
  // A death tints the whole page its own colour (see body[data-dying] in the stylesheet).
  if (events.some((e) => e.t === 'death')) document.body.dataset.dying = renderer.dyingKind();
  noteTurn(events);
  fall.note(game.turns, events, game.player.hp);
  showTurnNote(events);
  playSounds(events);
  if (tutorial) return tutorialEvents(events);
  if (events.some((e) => e.t === 'floor')) {
    setMusicDepth(game.floor, game.zone.def.key);
    setMusicMood(game.isBossFloor() ? 'boss' : 'crypt');
    if (renderer.bossRising()) sfx.bossRise();
    if (game.mode === 'story') storyFloor();
  }
  // Progress: codex entries, combos, fusions and achievements.
  for (const ev of events) {
    if (ev.t === 'reaperrise') sfx.toll();
    if (ev.t === 'wave') {
      const hall = newLook() && !ev.of;
      if (hall && ev.boss) sfx.bossRise();
      if (hall) {
        // the planks give, one foe after another; the music builds as the waves do
        sfx.breach(game.alive.length, ev.boss ? 1.5 : 0.12);
        setMusicDepth(Math.max(1, ev.wave), 0);
      }
      // (in the new hall a boss's name goes across the board instead)
      if (!hall || !ev.boss) renderer.banner(ev.of ? `VESPERS · WAVE ${ev.wave} OF ${ev.of}` : ev.boss ? `BOSS WAVE ${ev.wave}` : `WAVE ${ev.wave}`, ev.boss ? '#ff4d5a' : ev.of ? '#9be36a' : '#f2c14e');
      if (ev.boss && !hall) sfx.toll();
      else if (hall && !ev.boss) sfx.warHorn(ev.wave);
      setMusicMood(ev.boss ? 'boss' : 'crypt');
    }
    if (ev.t === 'surge') {
      renderer.banner('POWER SURGE!', '#5fe3ff');
      if (newLook()) sfx.surge();
    }
    if (ev.t === 'drop') renderer.banner(ev.kind === 'chest' ? 'A CHEST APPEARS' : ev.kind === 'shrine' ? 'A SHRINE RISES' : 'A FOUNTAIN SPRINGS UP', '#f2c14e');
    if (ev.t === 'wavecleared' && newLook()) sfx.held();
    if (ev.t === 'wavecleared') renderer.banner(`WAVE ${ev.wave} HELD +${ev.bonus}`, '#7ee081');
    if (ev.t === 'reaper' && game.floor === game.reaperFloor()) renderer.banner('DEATH WALKS THESE FLOORS', '#d3b0ff');
    if (ev.t === 'stir') renderer.banner('DEATH STIRS', '#d3b0ff');
    if (ev.t === 'boon') renderer.banner(`${BOON_BY_ID[ev.id].name.toUpperCase()}`, '#b07cff');
    if (ev.t === 'melt') {
      renderer.banner(`${RELIC_BY_ID[ev.id].name.toUpperCase()} MELTED`, '#ff9a4d');
      sfx.relic();
    }
    if (ev.t === 'fuse') {
      const def = RELIC_BY_ID[ev.id];
      renderer.banner(`${def.name.toUpperCase()}!`, def.rarity === 'ascended' ? '#fff2c0' : '#7fb4ff');
      fusedReveal = { id: ev.id, first: !practice() && noteFusion(ev.id) };
    }
    if (ev.t !== 'relic' || deathTest() || practice() || raceOn()) continue;
    const { achievements, combos } = noteRelic(game, ev.id);
    for (const c of combos) {
      runCombos.push(c);
      renderer.banner(`${c.name.toUpperCase()}!`, '#f2c14e');
    }
    celebrate(achievements, combos);
  }
  // (The Horde's depth isn't a floor reached, so floor feats don't count there.)
  if (deathTest()) deathTestTurn();
  if (game.phase !== 'dead' && game.mode !== 'horde' && !deathTest() && !practice() && !raceOn()) celebrate(checkRun(game));
  updateHud();
  if (raidRun && bellOpen() && game.phase === 'play') {
    const left = RAID_TURNS - game.turns;
    if (bellStrikes(left)) sfx.greatBell(left <= 5 ? 1 : 0.6);
    if (left === 10) renderer.banner('10 TURNS LEFT', '#ff8a6a');
  }
  if (raidRun && (game.phase === 'dead' || game.phase === 'won' || game.turns >= RAID_TURNS)) {
    if (game.phase === 'dead') setMusicMood('silent');
    return finishRaid(game.phase === 'dead');
  }
  // Let anything the Grave Magnet is pulling land before an offer covers the board.
  if (game.phase === 'choose') {
    window.clearTimeout(overlayTimer);
    // (and let a power surge strike before its relics do)
    const strike = game.mode === 'horde' && newLook() && !calmMotion() && events.some((e) => e.t === 'surge') ? 450 : 0;
    overlayTimer = window.setTimeout(showChoice, 150 + strike + renderer.pullingMs());
  } else if (game.phase === 'event') {
    window.clearTimeout(overlayTimer);
    overlayTimer = window.setTimeout(showEvent, 250 + renderer.pullingMs());
  } else if (game.phase === 'dead') {
    setMusicMood('silent');
    if (game.mode === 'horde') finishHorde();
    else if (game.mode === 'story') finishStory(false);
    else finishRun();
    return;
  } else if (game.phase === 'won') {
    finishStory(true);
    return;
  }
  saveRun();
}

/** On a busy turn, one line along the bottom of the board says what went off (see turn-note.ts). */
let turnNoteTimer = 0;
function showTurnNote(events: GameEvent[]) {
  const text = tutorial ? null : turnNote(events);
  if (!text) return;
  const el = $('turn-note');
  // Each part stays whole, so a narrow screen only wraps between them.
  el.replaceChildren(
    ...text.split(' · ').flatMap((part, i) => {
      const span = document.createElement('span');
      span.textContent = part;
      return i ? [' · ', span] : [span];
    }),
  );
  // Keep the hero in view: the note sits at whichever edge of the board they aren't near.
  el.classList.toggle('top', game.player.y >= 4);
  el.hidden = false;
  void el.offsetWidth;
  el.classList.add('on');
  window.clearTimeout(turnNoteTimer);
  turnNoteTimer = window.setTimeout(() => {
    el.classList.remove('on');
    turnNoteTimer = window.setTimeout(() => (el.hidden = true), 250);
  }, 2200);
}

function playSounds(events: GameEvent[]) {
  const has = (t: GameEvent['t']) => events.some((e) => e.t === t);
  if (has('death')) return sfx.death();
  if (events.some((e) => e.t === 'hit' && e.crit)) sfx.crit();
  else if (has('kill')) sfx.kill(renderer.chain);
  else if (has('hit')) sfx.hit();
  if (has('bolt')) sfx.zap();
  if (has('toll') || has('ring')) sfx.toll();
  if (has('timestop')) sfx.timestop();
  if (has('shot')) sfx.shot();
  if (has('missile')) sfx.zap();
  // (the crash comes as the boss bursts, a moment after the blow)
  if (newLook() && events.some((e) => e.t === 'kill' && !e.ally && isBoss(e))) window.setTimeout(sfx.bossDown, calmMotion() ? 0 : BOSS_FALL * 1000);
  if (has('dart')) sfx.shot();
  if (events.some((e) => e.t === 'hurt' && !e.cost)) sfx.hurt();
  else if (has('hurt')) sfx.spend();
  if (has('block') || has('dodge')) sfx.block();
  if (has('heal')) sfx.heal();
  if (has('stairs')) sfx.stairs();
  if (has('raise') || has('teleport')) sfx.zap();
  if (has('warn') || has('wake')) sfx.block();
  if (has('spike') || has('eblock') || has('lava')) sfx.hit();
  const crumble = events.find((e) => e.t === 'crumble');
  if (crumble) {
    sfx.crit();
    if (crumble.t === 'crumble' && crumble.open) sfx.relic();
  }
  if (has('vault')) sfx.relic();
  if (has('spark')) sfx.relic();
  if (!events.some((e) => e.t !== 'floor' && e.t !== 'pathfx')) sfx.step();
}

const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1], w: [0, -1], W: [0, -1], k: [0, -1],
  ArrowDown: [0, 1], s: [0, 1], S: [0, 1], j: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0], h: [-1, 0],
  ArrowRight: [1, 0], d: [1, 0], D: [1, 0], l: [1, 0],
  ' ': [0, 0], '.': [0, 0],
};
let lastRepeat = 0;

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (!overlay.hidden) {
    // The Night Shift reads the keys itself.
    if (screen === 'nightshift') return;
    if (screen === 'hollow' && hollowKey(e)) return;
    if ((screen === 'choose' && game?.phase === 'choose' && game.offer) || (screen === 'event' && game?.phase === 'event')) choiceKey(e);
    else menuKey(e);
    return;
  }
  if (e.key === 'Enter') {
    e.preventDefault();
    if (!e.repeat) walkToStairs();
    return;
  }
  stopWalk();
  if (e.key === 'b' || e.key === 'B') return toggleBow();
  const dir = KEYS[e.key];
  if (!dir) {
    if (e.key === 'Escape') showPause();
    return;
  }
  e.preventDefault();
  if (e.repeat) {
    const now = performance.now();
    if (now - lastRepeat < 140) return;
    lastRepeat = now;
  }
  act(dir[0], dir[1]);
});

// ---------- the phone's own Back ----------
// Android's back gesture (and the browser's Back) does what Escape does: closes a dialog,
// goes back a screen, or pauses a run, instead of leaving the game. A spare history entry
// catches it everywhere but the title screen, where Back leaves as usual.
const GUARD = 'omc-back';
const guarded = () => (history.state as { [GUARD]?: boolean } | null)?.[GUARD] === true;
let unguarding = false;
/** Whether this page load added the spare entry. One it finds already there (after a reload, or
 * coming Forward to the game) sits on top of an entry from another page load, so going back from
 * it would load the page again (or leave), and it's only marked as not needed instead. */
let guardedHere = false;
function unmarkGuard() {
  const state = { ...(history.state ?? {}) } as Record<string, unknown>;
  delete state[GUARD];
  history.replaceState(Object.keys(state).length ? state : null, '');
}
function guardBack() {
  if (screen !== 'title' && !guarded()) {
    // Not until the player has tapped or pressed something: browsers mark a page that adds
    // history entries before any input as one to skip, and going back from the spare entry then
    // skips right past the game and out of the site (what a brand-new visitor, or a private
    // window, ran into). The next screen change after their first tap sets it.
    const act = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (act && !act.hasBeenActive) return;
    history.pushState({ ...(history.state ?? {}), [GUARD]: true }, '');
    guardedHere = true;
  } else if (screen === 'title' && guarded() && !unguarding) {
    if (!guardedHere) return unmarkGuard();
    // Home again: drop the spare entry, so Back on the title screen leaves straight away.
    unguarding = true;
    guardedHere = false;
    history.back();
  }
}
window.addEventListener('popstate', () => {
  if (unguarding) {
    unguarding = false;
    return;
  }
  if (screen === 'title') return;
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  // Still somewhere with a way back: be ready for the next press.
  window.setTimeout(guardBack, 400);
});
new MutationObserver(() => window.setTimeout(guardBack, 0)).observe(overlay, { childList: true });

// ---------- menus from the keyboard ----------
// Arrows or WASD move between buttons, Enter or Space presses the highlighted one,
// Escape goes back, and R on the death screen starts a new run straight away.

const MENU_NAV: Record<string, number> = {
  ArrowUp: -1, ArrowLeft: -1, w: -1, W: -1, a: -1, A: -1,
  ArrowDown: 1, ArrowRight: 1, s: 1, S: 1, d: 1, D: 1,
};

function menuButtons(): HTMLElement[] {
  return [...overlay.querySelectorAll<HTMLElement>('button:not([disabled]), a.follow-x')].filter((el) => el.offsetParent !== null);
}

/** The button Enter presses before anything is highlighted. */
function defaultButton(list: HTMLElement[]): HTMLElement | undefined {
  const pick = screen === 'death' ? '#again' : screen === 'heroes' ? '.hero-card.selected' : screen === 'pause' ? '#resume' : '.btn.primary';
  return overlay.querySelector<HTMLElement>(pick) ?? list[0];
}

function menuKey(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
  const nav = MENU_NAV[e.key];
  const confirm = e.key === 'Enter' || e.key === ' ';
  if (nav || confirm) e.preventDefault();
  // Ignore keys still held from the run that just ended.
  if (e.repeat || performance.now() - overlayShownAt < 350) return;
  if (screen === 'death' && (e.key === 'r' || e.key === 'R')) return quickRestart();
  if (screen === 'practice' && (e.key === 'r' || e.key === 'R')) return startPractice();
  if (e.key === 'Escape') {
    if (screen === 'pause') hideOverlay();
    else (overlay.querySelector<HTMLElement>('#back') ?? overlay.querySelector<HTMLElement>('[data-top-back]'))?.click();
    return;
  }
  const list = menuButtons();
  if (!list.length || !(nav || confirm)) return;
  const at = list.indexOf(document.activeElement as HTMLElement);
  if (nav) {
    const from = at >= 0 ? at : Math.max(0, list.indexOf(defaultButton(list)!)) - nav;
    const next = list[(from + nav + list.length) % list.length];
    next.focus();
    next.scrollIntoView({ block: 'nearest' });
    sfx.step();
  } else if (at >= 0) {
    list[at].click();
  } else if (screen === 'death') {
    quickRestart();
  } else {
    // Nothing highlighted yet: highlight the default first, so a stray Enter can't, say,
    // spend today's daily attempt.
    defaultButton(list)?.focus();
  }
}

/** R on the death screen: straight back into Endless with the same hero. */
function quickRestart() {
  startRun('endless');
}

let touchStart: { x: number; y: number } | null = null;
canvas.addEventListener('pointerdown', (e) => {
  stopWalk();
  touchStart = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', (e) => {
  if (!touchStart) return;
  const dx = e.clientX - touchStart.x;
  const dy = e.clientY - touchStart.y;
  touchStart = null;
  if (Math.hypot(dx, dy) > 24) {
    if (Math.abs(dx) > Math.abs(dy)) act(Math.sign(dx), 0);
    else act(0, Math.sign(dy));
    return;
  }
  // Tap: step one tile toward the tapped spot, or wait when tapping yourself.
  const tile = renderer.tileAt(e.clientX, e.clientY);
  if (!tile || !game) return;
  // The open stairs on a clear floor: walk there (see walkToStairs).
  if (tile.x === game.stairs.x && tile.y === game.stairs.y && walkToStairs()) return;
  const tx = tile.x - game.player.x;
  const ty = tile.y - game.player.y;
  if (tx === 0 && ty === 0) act(0, 0);
  else if (Math.abs(tx) >= Math.abs(ty)) act(Math.sign(tx), 0);
  else act(0, Math.sign(ty));
});

$('wait-btn').addEventListener('click', () => act(0, 0));
$('bow-btn').addEventListener('click', () => toggleBow());
$('bow-pad').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  toggleBow();
});

document.querySelectorAll<HTMLButtonElement>('#dpad button[data-dir]').forEach((btn) => {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    stopWalk();
    const [dx, dy] = btn.dataset.dir!.split(',').map(Number);
    act(dx, dy);
  });
});

function toggleMute() {
  unlockAudio();
  setMuted(!isMuted());
  save.muted = isMuted();
  writeSave(save);
  updateMuteIcon();
}

$('mute').addEventListener('click', toggleMute);
// The title screen's mute button, beside your name (the screen redraws, so listen on the page).
document.addEventListener('click', (e) => {
  if (!(e.target as HTMLElement).closest?.('#title-mute')) return;
  toggleMute();
});
// The title screen's 📰 button: what's new.
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest?.('#title-news')) showWhatsNew(showTitle);
});

// ---------- what's new ----------

// The date of the newest day of notes this player has opened.
const NEWS_READ_KEY = 'omc:news-read-day';

function newsRead(): string | null {
  try {
    return localStorage.getItem(NEWS_READ_KEY);
  } catch {
    return null;
  }
}

/** Live updates this player hasn't opened What's new to see yet. */
function newsUnread(): number {
  return unreadNews(centralDate(), newsRead());
}

/** The day's heading: Today, Yesterday, or the date. */
function newsDay(date: string): string {
  const today = centralDate();
  if (date === today) return 'Today';
  const y = new Date(`${today}T12:00:00Z`);
  y.setUTCDate(y.getUTCDate() - 1);
  if (date === y.toISOString().slice(0, 10)) return 'Yesterday';
  return new Date(`${date}T12:00:00Z`).toLocaleDateString([], { weekday: 'short', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

const NEWS_GO: Record<NewsGo, string> = {
  horde: `${pxi('shield')} Play the Horde`, story: `${pxi('book')} Go to the story`, howto: `${pxi('help')} How to play`, settings: `${pxi('gear')} Settings`,
  wardrobe: `${pxi('cloak')} Wardrobe`, endless: `${pxi('infinity')} Play Endless`, daily: `${pxi('candle')} Today's crypt`, night: `${pxi('moon')} The Night Shift`,
};

/** What's new: patch notes for every day of updates, newest first. Opening it marks them read. */
function showWhatsNew(back: () => void) {
  const live = liveNews(centralDate());
  const unread = newsUnread();
  // Each line leads with its emoji; set it apart so the words line up beneath one another.
  const line = (l: string) => {
    const [, emoji = '', rest = l] = /^(\p{Extended_Pictographic}[\u{FE0F}\u{200D}\p{Extended_Pictographic}]*)\s*(.*)$/u.exec(l) ?? [];
    return `<li><span class="nl-emoji" aria-hidden="true">${emoji}</span><span>${esc(rest)}</span></li>`;
  };
  const days = live.map((d, i) => `
      <article class="news-update${i < unread ? ' unread' : ''}">
        <h3>${esc(d.title)}${i < unread ? ' <span class="news-new">NEW</span>' : ''}</h3>
        <p class="news-date">${esc(newsDay(d.date))}</p>
        <ul class="news-notes">${d.notes.map(line).join('')}</ul>
        ${d.fixes?.length ? `<p class="news-fixed"><b>Also fixed:</b> ${d.fixes.map((f) => esc(f.replace(/^\p{Extended_Pictographic}[\u{FE0F}\u{200D}\p{Extended_Pictographic}]*\s*/u, ''))).join(' ')}</p>` : ''}
        ${d.go?.length ? `<p class="news-gos">${d.go.map((g) => `<button type="button" class="link-btn news-go" data-go="${g}">${NEWS_GO[g]} →</button>`).join('')}</p>` : ''}
      </article>`).join('<div class="news-sep" aria-hidden="true">✦</div>');
  showOverlay('whats-new', `
    <h2>${pxi('scroll')} What's new</h2>
    <div class="news-feed">${days || '<p class="fine">Nothing yet.</p>'}</div>
    <p class="fine">Talk about it, report bugs and suggest ideas in the <a href="${DISCORD_URL}" target="_blank" rel="noopener">Discord</a> 💬</p>
    <button class="btn primary" id="back">Back</button>`);
  if (live[0]) {
    try {
      localStorage.setItem(NEWS_READ_KEY, live[0].date);
    } catch {
      // Private mode: the dot may show again, which is harmless.
    }
  }
  on('#back', back);
  overlay.querySelectorAll<HTMLButtonElement>('.news-go').forEach((b) =>
    b.addEventListener('click', () => {
      const go = b.dataset.go as NewsGo;
      if (go === 'horde') startHorde();
      else if (go === 'night') nightIntroSeen() ? showNightShift(showTitle) : showNightIntro();
      else if (go === 'story') playStory();
      else if (go === 'howto') showHelp(() => showWhatsNew(back));
      else if (go === 'settings') showSettings(() => showWhatsNew(back));
      else if (go === 'wardrobe') showWardrobe(() => showWhatsNew(back));
      else if (go === 'endless') showHeroSelect(() => startRun('endless'), () => showWhatsNew(back));
      else startRun('daily');
    }),
  );
}

// The title screen's ⚙️ button: sound, music and display settings.
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest?.('#title-settings')) showSettings(showTitle);
});

// The title screen's 🏆 button: the leaderboards, one tap from the top.
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest?.('#title-board')) showLeaderboard(showTitle);
});

/** A theme as the picker shows it: a strip of its colours, its name in its own lettering, and what it is. */
function themeOptionHtml(t: (typeof THEMES)[number], head: boolean): string {
  const chosen = t.id === theme().id;
  const look = `--pk-bg:${t.swatch[1]};--pk-acc:${t.swatch[2]};--pk-text:${t.swatch[3]};--pk-line:${t.vars['--line'] ?? '#3a2a4a'};--pk-font:${t.font?.family ?? "'Pirata One'"}`;
  const inner = `<span class="theme-swatch">${t.swatch.map((c) => `<i style="background:${c}"></i>`).join('')}</span><span class="theme-words"><b>${t.name}</b><small>${t.blurb}</small></span>`;
  if (head) return `<span class="theme-pick shut" style="${look}">${inner}</span>`;
  return `<button class="theme-pick${chosen ? ' on' : ''}" role="option" data-theme-id="${t.id}" aria-selected="${chosen}" style="${look}">${inner}${chosen ? '<em>✓</em>' : ''}</button>`;
}

const THEMES_SEEN_KEY = 'omc:themes-seen';
/** Whether this player has opened Settings since the themes came in (so the title stops pointing to them). */
function themesSeen(): boolean {
  try {
    return localStorage.getItem(THEMES_SEEN_KEY) === '2';
  } catch {
    return true;
  }
}
function noteThemesSeen() {
  try {
    localStorage.setItem(THEMES_SEEN_KEY, '2');
  } catch {
    /* asked again next visit */
  }
}

/** On the title, until Settings has been opened: there are themes, and where to find them. */
function themeNudgeHtml(): string {
  if (themesSeen() || tutorial || runsPlayed() < 1) return '';
  return `<button class="theme-nudge" id="theme-nudge"><span class="theme-nudge-swatch">${THEMES.slice(1, 6).map((t) => `<i style="background:${t.swatch[2]}"></i>`).join('')}</span><span><b>🎨 Reskin the crypt</b><small>${THEMES.length - 1} themes to choose from in Settings. Tap to try them</small></span></button>`;
}

/** Sound, music and display settings, saved on this device. */
function showSettings(back: () => void, openThemes = false) {
  loadThemeFonts();
  noteThemesSeen();
  const row = (id: string, icon: string, name: string, on: boolean, note: string) =>
    `<button class="btn setting-row ${on ? 'on' : ''}" id="${id}" aria-pressed="${on}"><span>${icon} ${name}</span><b>${on ? 'On' : 'Off'}</b><small>${note}</small></button>`;
  // In the Google Play app: its reminders of the Daily, which need no account.
  const reminders = appReminders();
  const remindOn = (kind: 'morning' | 'evening') => Boolean(reminders?.allowed && reminders[kind]);
  showOverlay('settings', `
    <h2>⚙️ Settings</h2>
    <p class="sub">Saved on this device.</p>
    <h3 class="shop-head">Language <small>The whole game changes, and it reloads</small></h3>
    <div class="lang-row no-tr" role="radiogroup" aria-label="Language">${LANGS.map((l) => `<button class="btn ${l.id === lang() ? 'on' : ''}" data-lang="${l.id}" role="radio" aria-checked="${l.id === lang()}" lang="${l.id}">${l.flag} ${l.name}</button>`).join('')}</div>
    <h3 class="shop-head">Theme <small>${THEMES.length} looks for the whole game</small></h3>
    <details class="theme-select" id="theme-select"${openThemes ? ' open' : ''}>
      <summary aria-label="Choose a theme">${themeOptionHtml(theme(), true)}<i aria-hidden="true">▾</i></summary>
      <div class="theme-list" role="listbox">${THEMES.map((t) => themeOptionHtml(t, false)).join('')}</div>
    </details>
    <h3 class="shop-head">Sound</h3>
    ${row('set-sound', '🔊', 'Sound effects', !isMuted(), 'Hits, steps, the bell and the rest')}
    ${row('set-music', '🎵', 'Music', isMusicEnabled(), 'The crypt\'s music, which changes with depth')}
    ${row('set-theme-music', '🎼', 'Theme music', themeMusicOn(), 'Each theme plays the crypt\'s music, and the Soul Forge, in its own style')}
    <h3 class="shop-head">Display</h3>
    ${row('set-shake', '📳', 'Screen shake', !save.shakeOff, 'A short shake on big hits')}
    ${row('set-contrast', '🔲', 'High contrast', save.highContrast, 'Light walls with bright edges, a plain floor, outlined foes, no fog')}
    <button class="btn setting-row ${save.brightness ? 'on' : ''}" id="set-bright"><span>☀️ Brightness</span><b>${brightLevel(save.brightness).name}</b><small>Lifts the dark on the board, if the crypt is hard to see. Tap to change</small></button>
${touchScreen() ? `
    <button class="btn setting-row ${save.padSize ? 'on' : ''}" id="set-pad-size"><span>🎮 Arrow size</span><b>${padSize().name}</b><small>How big the on-screen arrows are, or Hidden to move by swiping or tapping the board. Tap to change</small></button>
    <button class="btn setting-row ${save.padSide || padMoved() ? 'on' : ''}" id="set-pad-side"><span>↔️ Arrow position</span><b>${padSideName()}</b><small>Which side of the screen the arrows sit on. Tap to change</small></button>
    <button class="btn setting-row" id="set-pad-move"><span>✋ Move the controls</span><small>Drag the arrows and WAIT anywhere on the screen</small></button>` : ''}
    ${row('set-calm', '🌀', 'Calm motion', calmChosen(), 'Skip the Soul Forge\'s fusion and soften movement')}
    ${row('set-dmg', '🔢', 'Damage numbers', dmgNumbers(), 'Show the damage over each hit in the Night Shift')}
    ${reminders ? `<h3 class="shop-head">Notifications</h3>
    ${row('set-rem-morning', '🔔', 'New Daily', remindOn('morning'), 'At 8 AM, when a new crypt is open')}
    ${row('set-rem-evening', '🌙', 'Evening reminder', remindOn('evening'), 'At 7 PM, if you haven\'t played the Daily yet')}` : ''}
    ${ONLINE ? `<h3 class="shop-head">Online</h3>
    ${row('set-online', '🟢', 'Show when I\'m online', showOnline(), 'A green dot by your name on the leaderboards while you play')}
    ${PORTAL ? '' : row('set-race-calls', '⚔️', 'Race calls', raceCallsOn(), 'A pop-up when someone is waiting for a live race, or invites you to one')}` : ''}
    <button class="btn" id="set-help">❔ How to play</button>
    <a class="btn" href="${PRIVACY_URL}" target="_blank" rel="noopener">🔒 Privacy Policy</a>
    <button class="btn primary" id="back">Back</button>`);
  const again = () => showSettings(back);
  overlay.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang as Parameters<typeof setLang>[0])));
  on('#set-sound', () => {
    toggleMute();
    again();
  });
  on('#set-music', () => {
    unlockAudio();
    setMusicEnabled(!isMusicEnabled());
    save.musicOff = !isMusicEnabled();
    writeSave(save);
    again();
  });
  on('#set-theme-music', () => {
    setThemeMusic(!themeMusicOn());
    again();
  });
  on('#set-shake', () => {
    save.shakeOff = !save.shakeOff;
    writeSave(save);
    applyDisplay();
    again();
  });
  on('#set-contrast', () => {
    save.highContrast = !save.highContrast;
    writeSave(save);
    applyDisplay();
    again();
  });
  on('#set-bright', () => {
    stepBrightness();
    again();
  });
  on('#set-pad-size', () => {
    stepPad('padSize');
    again();
  });
  on('#set-pad-side', () => {
    stepPad('padSide');
    again();
  });
  on('#set-pad-move', () => showPadEditor(again, false));
  on('#set-calm', () => {
    setCalm(!calmChosen());
    again();
  });
  on('#set-dmg', () => {
    setDmgNumbers(!dmgNumbers());
    again();
  });
  const setReminders = (morning: boolean, evening: boolean) =>
    void setAppReminders(morning, evening)
      .catch((e) => toast((e as Error).message))
      .then(() => {
        if (screen === 'settings') again();
      });
  on('#set-rem-morning', () => setReminders(!remindOn('morning'), remindOn('evening')));
  on('#set-rem-evening', () => setReminders(remindOn('morning'), !remindOn('evening')));
  on('#set-online', () => {
    setShowOnline(!showOnline());
    again();
  });
  on('#set-race-calls', () => {
    setRaceCalls(!raceCallsOn());
    again();
  });
  // A theme goes on at once, and the list stays open, so the next can be tried straight after.
  for (const pick of document.querySelectorAll<HTMLButtonElement>('.theme-list .theme-pick')) {
    pick.addEventListener('click', () => {
      applyTheme(pick.dataset.themeId as ThemeId);
      sfx.step();
      for (const other of document.querySelectorAll<HTMLButtonElement>('.theme-list .theme-pick')) {
        const chosen = other === pick;
        other.classList.toggle('on', chosen);
        other.setAttribute('aria-selected', String(chosen));
        other.querySelector('em')?.remove();
        if (chosen) other.insertAdjacentHTML('beforeend', '<em>✓</em>');
      }
      const shut = document.querySelector('#theme-select > summary');
      if (shut) shut.innerHTML = `${themeOptionHtml(theme(), true)}<i aria-hidden="true">▾</i>`;
    });
  }
  if (openThemes) {
    document.getElementById('theme-select')?.previousElementSibling?.scrollIntoView({ block: 'start' });
    overlay.scrollTop -= 56; // (clear of the Back button pinned at the top)
  }
  on('#set-help', () => showHelp(again));
  on('#back', back);
}

// The title screen's ❤️ button: a word about donations, then on to Ko-fi if they like.
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest?.('#title-kofi')) showSupport(showTitle);
  const merch = (e.target as HTMLElement).closest?.('#title-merch, #foot-merch');
  if (merch) {
    e.preventDefault();
    showMerch(showTitle, merch.id === 'title-merch' ? 'chip' : 'footer');
  }
});

/** The merch shop: what's in it, the launch code while it runs, and a button straight there. */
function showMerch(back: () => void, from: MerchFrom) {
  const promo = Date.now() < PROMO.until;
  noteMerch('open', from);
  showOverlay('merch', `
    <h2>${pxi('shirt')} Merch</h2>
    <p class="sub">Official One More Crypt gear, embroidered and made to order.</p>
    <p class="sub merch-why">${pxi('heart')} Every order helps keep the crypt open: the servers, the leaderboards and a new crypt every day, free and with no ads.</p>
    ${promo ? `<div class="merch-promo">
      <span class="mp-off">${PROMO.off}% off</span>
      <span class="mp-code">Code <b class="no-tr">${PROMO.code}</b></span>
      <small>The first ${PROMO.uses} orders get ${PROMO.off}% off with this code. The button below puts it in for you.</small>
    </div>` : ''}
    <ul class="merch-list">
      <li>${pxi('shirt')} Embroidered tee</li>
      <li>${pxi('cloak')} Embroidered hoodie</li>
      <li>${pxi('tophat')} Skull dad hat</li>
      <li>${pxi('snowflake')} Embroidered beanie</li>
      <li>${pxi('skull')} Pixel skull sticker</li>
    </ul>
    <button class="btn primary" id="merch-go">${pxi('shirt')} ${promo ? `Shop with ${PROMO.off}% off` : 'Visit the shop'}</button>
    <button class="btn" id="back">Back</button>`);
  on('#merch-go', () => {
    noteMerch('go', from);
    window.open(promo ? PROMO.url : SHOP_URL, '_blank', 'noopener');
  });
  on('#back', back);
}

function showSupport(back: () => void) {
  // What a supporter gets, shown on their own hero and name: the rainbow aura and the title.
  const hero = meta.hero;
  const o = outfitFor(hero);
  const prism = auraClass(PATRON_AURA);
  const name = playerName();
  const named = Boolean(name) && !/^Guest\d{5}$/.test(name);
  showOverlay('support', `
    <h2>${pxi('heart')} Keep the crypt open</h2>
    <p class="sub">One More Crypt is free to play, with no ads.</p>
    ${meta.patron ? '' : `<div class="patron-preview">
      <img class="hero-portrait ${prism.cls}" style="${prism.style}" src="${heroPortrait(hero, {}, [], 8, o.look, o.head)}" alt="" width="96" height="96" />
      <div class="pp-who">
        ${named ? `<span class="pp-name no-tr">${styledName(name, myNameStyle())}</span>` : ''}
        <em class="title-tag ${titleFxClass(PATRON_TITLE)}">${esc(titleName(PATRON_TITLE))}</em>
        <small>How you'd look on every leaderboard, with the rainbow Patron's Prism aura</small>
      </div>
    </div>`}
    <p class="fine">Donations are welcome and help keep the crypt open: the servers, the leaderboards and a new crypt every day. Supporters get the Patron of the Crypt title and the rainbow Patron's Prism aura as thanks.</p>
    ${meta.patron ? '<p class="fine">You already support the crypt. Thank you!</p>' : '<p class="fine">Put your name from the game in your Ko-fi message, so the thanks reach your account.</p>'}
    <button class="btn primary" id="kofi-go">${pxi('heart')} Donate on Ko-fi</button>
    <div class="patron-wall" id="patron-wall"${patronsKnown?.length ? '' : ' hidden'}>${patronWallHtml(patronsKnown ?? [])}</div>
    <button class="btn" id="back">Back</button>`);
  paintBoardNames(overlay);
  wirePatronWall(back);
  on('#kofi-go', () => window.open(KOFI_URL, '_blank', 'noopener'));
  on('#back', back);
  // (asked again at most every few minutes; the list shows once it's in, if this screen is still up)
  if (Date.now() - patronsAskedAt < 5 * 60_000) return;
  patronsAskedAt = Date.now();
  void patronNames().then((names) => {
    if (!names) return;
    patronsKnown = names;
    const wall = document.getElementById('patron-wall');
    if (!wall || screen !== 'support') return;
    wall.innerHTML = patronWallHtml(names);
    wall.hidden = !names.length;
    paintBoardNames(wall);
    wirePatronWall(back);
  });
}

// The thank-you list on the support screen: everyone who has supported, each name a way into their Hall.
let patronsKnown: string[] | null = null;
let patronsAskedAt = 0;

function patronWallHtml(names: string[]): string {
  if (!names.length) return '';
  return `<h3>${pxi('heart')} Thank you to everyone keeping the crypt open</h3>
    <p class="patron-names">${names.map((n) => `<button class="patron-name" data-hall="${esc(n)}"><span data-pname="${esc(n)}">${esc(n)}</span></button>`).join('')}</p>`;
}

function wirePatronWall(back: () => void) {
  document.querySelectorAll<HTMLButtonElement>('#patron-wall [data-hall]').forEach((b) =>
    b.addEventListener('click', () => showPublicHall(b.dataset.hall!, () => showSupport(back))),
  );
}
onShowSupport(showSupport);
$('menu-btn').addEventListener('click', () => showPause());

function updateMuteIcon() {
  $('mute').innerHTML = pxi(isMuted() ? 'mute' : 'sound');
  const chip = document.getElementById('title-mute');
  if (chip) {
    chip.innerHTML = pxi(isMuted() ? 'mute' : 'sound');
    chip.setAttribute('aria-label', isMuted() ? 'Sound off. Turn it on' : 'Sound on. Mute');
  }
}

// ---------- HUD ----------

let knownRelics = 0;
/** The relics the bar was last drawn with, so a fusion (same count, new set) redraws it. */
let knownSet = '';
let selectedRelic: RelicId | null = null;
/** The hero's perk chip is open in the tip line. */
let perkOpen = false;
/** The Rogue's unseen step was ready last turn (to say HIDING once when it comes ready). */
let wasHiding = false;
/** Heroes whose perk runs on a count, and the chip that shows it. */
const PERK_CHIP: Partial<Record<HeroId, string>> = { rogue: '👤', bellringer: '🔔', mage: '✨' };

/** The Ranger's bow button: shown only when the bow can be lowered, and saying which way it is. */
function updateBow() {
  const show = Boolean(game?.canLowerBow);
  const down = Boolean(game?.bowDown);
  for (const id of ['bow-btn', 'bow-pad']) {
    const el = $(id);
    el.hidden = !show;
    el.classList.toggle('down', down);
  }
  $('bow-btn').innerHTML = `🏹 Bow: ${down ? 'lowered' : 'ready'} <kbd>B</kbd>`;
  $('bow-pad').innerHTML = `🏹<small>${down ? 'LOWERED' : 'READY'}</small>`;
  // The Mage: waiting casts a Magic Missile when one is ready.
  // On the open stairs, waiting takes them instead.
  const onStairs = Boolean(game?.onOpenStairs());
  const missile = !onStairs && Boolean(game?.missileReady);
  const wait = $('wait-btn');
  wait.classList.toggle('missile', missile);
  wait.innerHTML = onStairs ? `🪜 Wait: go down the stairs <kbd>Space</kbd>` : missile ? '✨ Wait: cast Magic Missile <kbd>Space</kbd>' : '⏳ Wait a turn <kbd>Space</kbd>';
  const pad = document.querySelector<HTMLElement>('#dpad button.wait, button[data-dir="0,0"].wait');
  if (pad) {
    pad.classList.toggle('missile', missile);
    pad.textContent = onStairs ? 'DOWN' : missile ? '✨CAST' : 'WAIT';
  }
}

/** Lower or raise the Ranger's bow (no turn passes). */
function toggleBow() {
  if (!game || !overlay.hidden || tutorial || renderer.cutting || !game.toggleBow()) return;
  sfx.step();
  // A word over the hero, not a toast: a toast would cover the d-pad on phones.
  renderer.heroNote(game.bowDown ? 'BOW LOWERED' : 'BOW READY', game.bowDown ? '#9aa3b5' : '#7ee081');
  updateBow();
  saveRun();
}

/** What the HUD last showed, so a change can be animated: a jolt when hurt, a jump when a number moves. */
let hudWas = { hp: 0, floor: 0, atk: 0, kills: 0 };

/** Replay a one-shot CSS animation on an element. */
function replay(el: HTMLElement, cls: string) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/** On a computer: the foes still standing on this floor, by kind, with their health and how hard they hit. */
function updateFoes() {
  const box = $('foes');
  const desk = matchMedia(DESKTOP).matches;
  box.hidden = !desk;
  if (!desk) return;
  const foes = game.enemies.filter((e) => !e.dead && !e.ally && !e.ghost && !(game.inMist(e.x, e.y) && Math.max(Math.abs(e.x - game.player.x), Math.abs(e.y - game.player.y)) > 1));
  const groups = new Map<string, { kind: EnemyKind; n: number; hp: number; dmg: number; elite: string; boss: boolean }>();
  for (const e of foes) {
    const key = `${e.kind}:${e.elite ?? ''}`;
    const g = groups.get(key) ?? { kind: e.kind, n: 0, hp: 0, dmg: 0, elite: e.elite ? ELITES[e.elite].name : '', boss: isBoss(e) };
    g.n++;
    g.hp += e.hp;
    g.dmg = Math.max(g.dmg, e.dmg);
    groups.set(key, g);
  }
  const rows = [...groups.values()].sort((a, b) => Number(b.boss) - Number(a.boss) || Number(Boolean(b.elite)) - Number(Boolean(a.elite)) || b.dmg - a.dmg).slice(0, 7);
  const sig = rows.map((r) => `${r.kind}${r.elite}${r.n}:${r.hp}:${r.dmg}`).join('|') + `/${foes.length}`;
  if (box.dataset.sig === sig) return;
  box.dataset.sig = sig;
  box.innerHTML = '<h4>ON THIS FLOOR</h4>';
  if (!rows.length) {
    const p = document.createElement('p');
    p.className = 'foes-clear';
    p.textContent = game.mode === 'horde' ? 'A lull.' : 'Floor cleared.';
    box.appendChild(p);
    return;
  }
  for (const r of rows) {
    const row = document.createElement('div');
    row.className = `foe-row${r.elite ? ' elite' : ''}${r.boss ? ' boss' : ''}`;
    const c = document.createElement('canvas');
    const img = enemyFrames(r.kind).idle[0].normal;
    c.width = img.width;
    c.height = img.height;
    c.getContext('2d')!.drawImage(img, 0, 0);
    const name = document.createElement('span');
    name.className = 'foe-name';
    name.textContent = `${r.elite ? `${r.elite} ` : ''}${ENEMY_INFO[r.kind].name}`;
    if (r.n > 1) {
      const x = document.createElement('small');
      x.textContent = ` ×${r.n}`;
      name.appendChild(x);
    }
    const num = document.createElement('span');
    num.className = 'foe-num';
    num.innerHTML = `♥ ${r.hp} · ⚔ <b>${r.dmg}</b>`;
    num.title = `${r.hp} health left${r.n > 1 ? ' between them' : ''}, hits for ${r.dmg}`;
    row.append(c, name, num);
    box.appendChild(row);
  }
}

// ---------- the Horde's own line ----------
// Under the surge bar: the five waves up to a boss as a row of studs, the score, and the
// multiplier with the kills it needs to climb (it dims when one more quiet turn would break it).
let warShown = { score: 0, wave: 0, mult: 1, charge: 0, need: 0 };
let warRun = 0;

function updateWar(reset: boolean) {
  const el = $('war');
  el.hidden = !newLook();
  if (el.hidden) return;
  const h = game.horde;
  const mult = game.hordeMult();
  if (!el.firstChild) el.innerHTML = '<span class="war-studs" role="img"></span><span class="war-score"><b class="no-tr">0</b><small>points</small></span><span class="war-mult"><b class="no-tr">×1</b><i></i><i></i></span>';
  // the five waves of this stretch, the last of them a boss
  const from = Math.floor(Math.max(0, h.wave - 1) / 5) * 5;
  const studs = el.querySelector<HTMLElement>('.war-studs')!;
  studs.innerHTML = Array.from({ length: 5 }, (_, i) => {
    const n = from + i + 1;
    const state = n < h.wave || (n === h.wave && h.cleared) ? 'held' : n === h.wave ? 'now' : '';
    return `<i class="${i === 4 ? 'boss ' : ''}${state}">${i === 4 ? pxi('skull') : ''}</i>`;
  }).join('');
  studs.setAttribute('aria-label', `Wave ${h.wave}`);
  // the score counts up to where it is
  const score = el.querySelector<HTMLElement>('.war-score b')!;
  const run = ++warRun;
  const was = reset ? h.score : warShown.score;
  const start = performance.now();
  const count = (now: number) => {
    if (run !== warRun) return;
    const k = Math.min(1, Math.max(0, (now - start) / 450));
    score.textContent = Math.round(was + (h.score - was) * (1 - (1 - k) ** 2)).toLocaleString();
    if (k < 1) requestAnimationFrame(count);
  };
  if (was === h.score || calmMotion()) score.textContent = h.score.toLocaleString();
  else requestAnimationFrame(count);
  // the multiplier: two turns with a kill take it up a step
  const box = el.querySelector<HTMLElement>('.war-mult')!;
  const top = mult >= HORDE_MAX_MULT + (game.r('drum') ? 1 : 0);
  box.querySelector('b')!.textContent = `×${mult}`;
  box.dataset.heat = String(Math.min(5, mult));
  box.querySelectorAll('i').forEach((t, i) => t.classList.toggle('on', top || i < h.chain % 2));
  box.classList.toggle('cooling', h.chain > 0 && h.idle > (game.r('drum') ? 1 : 0));
  box.title = top ? 'Points for every kill are multiplied' : 'Kill something two turns in a row to raise it';
  if (!reset) {
    if (h.score > warShown.score) replay(score, 'bump');
    if (mult > warShown.mult) replay(box, 'bump');
    if (h.charge > warShown.charge || h.need !== warShown.need) replay($('surge-bar'), 'fed');
  }
  warShown = { score: h.score, wave: h.wave, mult, charge: h.charge, need: h.need };
}

/** What's coming, in the Horde's new hall: the turns to the next wave, whether or not this one is down. */
function hordeTip(): string {
  const h = game.horde;
  const boss = (h.wave + 1) % 5 === 0;
  if (game.reaper) return '☠️ Death walks here. Don\'t let him touch you.';
  if (game.alive.some((e) => isBoss(e))) return 'The next wave waits until the boss falls.';
  if (h.next <= 1) return boss ? 'A boss comes next turn.' : 'The next wave comes next turn.';
  return boss ? `A boss comes in ${h.next} turns.` : `The next wave comes in ${h.next} turns.`;
}

function updateHud(reset = false) {
  updateBow();
  setRunStone(zoneLook(game.zone));
  const p = game.player;
  const pct = Math.max(0, (p.hp / p.maxHp) * 100);
  const fill = $('hp-fill');
  const ghost = $('hp-ghost');
  fill.style.width = `${pct}%`;
  fill.classList.toggle('low', p.hp <= 3);
  $('hp-text').textContent = `${p.hp}/${p.maxHp}${game.bloodShield > 0 ? ` +${game.bloodShield}` : ''}`;
  const hpBox = fill.closest<HTMLElement>('.hp')!;
  if (reset) {
    // A fresh run or a restored one: nothing to animate.
    ghost.style.transition = 'none';
    ghost.style.width = `${pct}%`;
    void ghost.offsetWidth;
    ghost.style.transition = '';
    hpBox.classList.remove('hit', 'mend');
  } else {
    ghost.style.width = `${pct}%`;
    if (p.hp < hudWas.hp) replay(hpBox, 'hit');
    else if (p.hp > hudWas.hp) replay(hpBox, 'mend');
    if (p.hp !== hudWas.hp) hpBox.classList.remove(p.hp < hudWas.hp ? 'mend' : 'hit');
    if (game.floor !== hudWas.floor) replay($('floor'), 'bump');
    if (game.atk !== hudWas.atk) replay($('atk'), 'bump');
    if (game.kills !== hudWas.kills) replay($('kills'), 'bump');
  }
  hudWas = { hp: p.hp, floor: game.floor, atk: game.atk, kills: game.kills };
  updateFoes();
  // Horde: kills fill the surge bar toward the next relic.
  const surge = game.mode === 'horde' && Boolean(game.config.surge);
  $('surge-bar').hidden = !surge;
  if (surge) {
    const h = game.horde;
    const pct = Math.min(100, (h.charge / h.need) * 100);
    $('surge-fill').style.width = `${pct}%`;
    $('surge-bar').classList.toggle('near', pct >= 70);
    $('surge-label').textContent = `⚡ ${Math.min(h.charge, h.need)}/${h.need}`;
    updateWar(reset);
  }
  // In the Horde the floor counter shows the wave.
  const horde = game.mode === 'horde';
  $('floor').textContent = String(horde ? game.horde.wave : game.floor);
  if (horde) $('floor-icon').textContent = 'Wave';
  else $('floor-icon').innerHTML = pxi('stairs');
  $('floor-stat').title = horde ? 'Wave' : 'Floor';
  $('atk').textContent = String(game.atk);
  $('kills').textContent = String(game.kills);

  const boss = game.enemies.find((e) => isBoss(e) && !e.dead);
  $('boss-bar').hidden = !boss;
  const world = Boolean(boss && raidRun && bellOpen());
  $('boss-bar').classList.toggle('world', world);
  if (world) paintWorldBar();
  else if (boss && raidRun) {
    // A world boss: the shared bar, less what this fight has dealt so far.
    const st = raidStateFor(raidRun.slot.id);
    const mine = raidDamage(game, raidRun.slot.kind);
    const left = st ? (st.felled ? 0 : Math.max(0, st.hp - st.damage - mine)) : null;
    $('boss-name').textContent = `${ENEMY_INFO[boss.kind].name} · you ${mine} · ${Math.max(0, RAID_TURNS - game.turns)} turns left`;
    $('boss-fill').style.width = `${st ? (left! / st.hp) * 100 : 100}%`;
  } else if (boss) {
    $('boss-name').textContent = ENEMY_INFO[boss.kind].name;
    $('boss-fill').style.width = `${(boss.hp / boss.maxHp) * 100}%`;
  }

  const unique = [...new Set(game.relicLog)];
  if (reset || unique.join() !== knownSet) {
    const bar = $('relic-bar');
    bar.innerHTML = '';
    // First in the row: your build at a glance, and what happened in the last few turns.
    const build = document.createElement('button');
    build.className = 'relic-chip build-chip';
    build.textContent = '📜';
    build.setAttribute('aria-label', 'Your build and the last few turns');
    build.addEventListener('click', () => showBuild('build'));
    bar.appendChild(build);
    // An Endless run on Heat: its level, and what it adds when tapped.
    if (game.config.heat) {
      const heat = document.createElement('button');
      heat.className = 'relic-chip heat-run-chip';
      heat.textContent = '🔥';
      const level = document.createElement('span');
      level.className = 'count';
      level.textContent = String(game.config.heat);
      heat.appendChild(level);
      heat.setAttribute('aria-label', `Heat ${game.config.heat}`);
      heat.addEventListener('click', () => toast(`🔥 Heat ${game.config.heat}: ${HEATS.slice(0, game.config.heat).map((d) => d.name).join(', ')}`));
      bar.appendChild(heat);
    }
    // A Daily's omen, and what it does when tapped.
    if (game.config.omen) {
      const omen = OMEN_BY_ID[game.config.omen];
      const chip = document.createElement('button');
      chip.className = 'relic-chip omen-chip';
      chip.innerHTML = omenIcon(omen.id);
      chip.setAttribute('aria-label', `Omen: ${omen.name}`);
      chip.addEventListener('click', () => toast(`${t(omen.name)}: ${t(omen.boon)}. ${t(omen.bane)}.`));
      bar.appendChild(chip);
    }
    // Next: the hero's own timed perk, when it has one.
    if (PERK_CHIP[game.hero] && game.perkTimer()) {
      const perk = document.createElement('button');
      perk.className = 'relic-chip perk-chip';
      perk.dataset.perk = '1';
      perk.textContent = PERK_CHIP[game.hero]!;
      perk.setAttribute('aria-label', HERO_BY_ID[game.hero].perk);
      perk.addEventListener('click', () => {
        perkOpen = !perkOpen;
        selectedRelic = null;
        updateTip();
      });
      bar.appendChild(perk);
    }
    unique.forEach((id, i) => {
      const def = RELIC_BY_ID[id];
      const chip = document.createElement('button');
      chip.className = 'relic-chip';
      chip.dataset.relic = id;
      if (!reset && i >= knownRelics) chip.classList.add('new');
      chip.innerHTML = relicIcon(id, def.emoji);
      chip.setAttribute('aria-label', def.name);
      chip.addEventListener('click', () => {
        selectedRelic = selectedRelic === id ? null : id;
        perkOpen = false;
        updateTip();
      });
      const n = game.r(id);
      if (n > 1) {
        const c = document.createElement('span');
        c.className = 'count';
        c.textContent = `×${n}`;
        chip.appendChild(c);
      }
      bar.appendChild(chip);
    });
    // A new relic scrolls into view at the end of the row.
    if (!reset && unique.length > knownRelics) bar.scrollLeft = bar.scrollWidth;
    if (!reset) bar.querySelectorAll<HTMLElement>('.relic-chip.new').forEach((chip, k) => flyRelic(chip, k));
    knownRelics = unique.length;
    knownSet = unique.join();
    bar.classList.toggle('overflowing', bar.scrollWidth > bar.clientWidth + 1);
  } else {
    // counts may change without new relic types
    unique.forEach((id) => {
      const chip = $('relic-bar').querySelector(`[data-relic="${id}"]`);
      const n = game.own(id);
      let c = chip?.querySelector('.count');
      if (n > 1 && chip) {
        if (!c) {
          c = document.createElement('span');
          c.className = 'count';
          chip.appendChild(c);
        }
        c.textContent = `×${n}`;
      }
    });
  }
  if (reset) {
    selectedRelic = null;
    perkOpen = false;
  }
  updateTimers(reset);
  updateTip();
}

/** Countdowns on the relic row: turns (or kills, or hits) until each timed relic and perk fires. */
function updateTimers(reset: boolean) {
  const bar = $('relic-bar');
  const badge = (chip: Element | null, left: number | null) => {
    if (!chip) return;
    let b = chip.querySelector<HTMLElement>('.timer');
    if (left == null) return b?.remove();
    if (!b) {
      b = document.createElement('span');
      b.className = 'timer';
      chip.appendChild(b);
    }
    b.textContent = left === 0 ? '✓' : String(left);
    b.classList.toggle('soon', left <= 1);
    b.classList.toggle('still', calmMotion());
  };
  for (const chip of bar.querySelectorAll<HTMLElement>('[data-relic]')) badge(chip, game.relicTimer(chip.dataset.relic as RelicId)?.left ?? null);
  const perk = game.perkTimer();
  badge(bar.querySelector('[data-perk]'), perk ? perk.left : null);
  // The Rogue: say so over the hero the moment the next step will go unseen.
  const hiding = game.shadowReady && game.phase === 'play';
  if (hiding && !wasHiding && !reset) renderer.heroNote('HIDING', '#9aa3b5');
  wasHiding = hiding;
}

/** The tip line for the hero's perk chip. */
function perkTip(): string {
  const t = game.perkTimer();
  const def = HERO_BY_ID[game.hero];
  if (!t) return `<b>${def.perk}</b>: ${def.perkDesc}`;
  const when =
    game.hero === 'rogue' ? (t.left === 1 ? 'Your <b>next step</b> goes unseen.' : `Unseen step in <b>${t.left}</b> steps.`)
    : game.hero === 'bellringer' ? (t.left === 1 ? 'The bell tolls <b>next turn</b>.' : `The bell tolls in <b>${t.left}</b> turns.`)
    : t.left === 0 ? (game.missileReady ? '<b>Ready:</b> wait to cast.' : 'Ready, once a foe is in sight.') : `Ready in <b>${t.left}</b> turn${t.left === 1 ? '' : 's'}.`;
  return `<b>${game.hero === 'mage' ? 'Magic Missile' : def.perk}</b>: ${when} ${def.perkDesc}`;
}

/** The last turns that touched the hero's health, for "How you fell" on the death screen. */
const fall = new FallRecord();

/** "the Ghoul", "the Bone Warden". */
const theFoe = (name: string) => (/^the /i.test(name) ? `the ${name.slice(4)}` : `the ${name}`);

/**
 * When what can reach the hero next turn could finish them, say so and mark it: the board's edge
 * glows red, the foes get red brackets, and the tip line names them. Empty when there's no such danger.
 */
let deadlyBefore = false;

function dangerHtml(): string {
  const r = !tutorial && game.phase === 'play' ? game.dangerNext() : null;
  if (game.phase === 'play') deadlyBefore = Boolean(r?.lethal);
  const ids = r?.lethal ? r.dangers.flatMap((d) => (d.id === undefined ? [] : [d.id])) : r?.blast ? [r.blast.id] : [];
  renderer.setDanger(ids);
  $('stage').classList.toggle('danger', Boolean(r?.lethal));
  if (!r) return '';
  const hp = game.player.hp;
  if (r.lethal) {
    const names = r.dangers.map((d) => {
      if (d.id === undefined) return d.src === 'the plague mist' ? d.src : 'the glowing tile under you';
      const name = theFoe(`${d.elite ? `${ELITES[d.elite].name} ` : ''}${d.src.replace(/^The /, '')}`);
      return d.hits > 1 ? `${name} (twice)` : name;
    });
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
    return `☠️ <b>Deadly:</b> ${esc(list)} can hit you for <b>${r.total}</b> next turn, and you have <b>${hp}</b> HP. Move, or slay ${r.dangers.length > 1 ? 'one' : 'it'} first.`;
  }
  if (r.blast) {
    const foe = game.enemies.find((e) => e.id === r.blast!.id);
    const name = foe ? ENEMY_INFO[foe.kind].name.replace(/^The /, '') : 'foe';
    return `💥 <b>Careful:</b> the Explosive ${esc(name)} beside you bursts when slain, for <b>${r.blast.dmg}</b>. You have <b>${hp}</b> HP.`;
  }
  return '';
}

/** On the death screen: the last turns that cost health, and why the end came. */
function fellHtml(r: RunResult): string {
  if (game.phase !== 'dead' || r.killedBy === 'their own cowardice') return '';
  const reaped = game.killedBy === 'Death';
  const turns = reaped ? [] : fall.turns;
  const why = fellWhy(turns, game.deathInfo);
  if (!turns.length && !why) return '';
  const rows = turns.map((t, i) => `<li${i === turns.length - 1 ? ' class="fatal"' : ''}><span class="fell-hp">${t.revived ? '✨' : `❤️ ${t.hpStart} → ${t.hpEnd}`}</span><span>${esc(turnWords(t))}</span></li>`).join('');
  const warned = deadlyBefore && !reaped ? '<p class="fell-warned">☠️ The board was glowing red: what was beside you could finish you that turn.</p>' : '';
  return `<div class="fell"><h3>How you fell</h3>${rows ? `<ol>${rows}</ol>` : ''}${why ? `<p class="fell-why">💡 ${esc(why)}</p>` : ''}${warned}</div>`;
}

function updateTip() {
  const tip = $('tip');
  const deadly = dangerHtml();
  tip.classList.toggle('deadly', false);
  if (selectedRelic) {
    const def = RELIC_BY_ID[selectedRelic];
    const n = game.r(selectedRelic);
    const t = game.relicTimer(selectedRelic);
    const next = t ? ` <b>Next in ${t.left} ${t.unit}${t.left === 1 ? '' : 's'}.</b>` : '';
    tip.innerHTML = `<b>${def.name}${n > 1 ? ` ×${n}` : ''}</b>: ${relicText(def.desc(n))}${next}`;
    return;
  }
  if (perkOpen) {
    tip.innerHTML = perkTip();
    return;
  }
  if (deadly) {
    tip.innerHTML = deadly;
    tip.classList.add('deadly');
    return;
  }
  const elite = game.alive.find((e) => e.elite);
  const boss = game.alive.find((e) => isBoss(e));
  const feature = game.feature && !game.feature.used ? game.feature : null;
  if (game.mode === 'horde') {
    const h = game.horde;
    const mult = game.hordeMult();
    if (newLook()) tip.innerHTML = hordeTip();
    else tip.innerHTML = `🛡️ Wave <b>${h.wave}</b>${game.alive.length ? '' : ` · next in <b>${h.next}</b>`} · <b style="color:${mult > 1 ? '#f2c14e' : 'inherit'}">×${mult}</b> · <b>${h.score.toLocaleString()}</b> pts${game.reaper ? ' · ☠️ Death walks' : ''}`;
  } else if (game.reaper?.waiting) tip.innerHTML = `☠️ Death waits in the corner. He walks in <b>${game.reaperIn} turn${game.reaperIn === 1 ? '' : 's'}</b>. Don't touch him.`;
  else if (game.reaper) tip.innerHTML = game.stairsOpen ? '☠️ <b>Death is coming.</b> Run for the stairs!' : '☠️ <b>Death is coming.</b> His touch is the end. Clear the floor and reach the stairs.';
  else if (game.deathCountdown() > 0 && game.floor < game.reaperFloor())
    tip.innerHTML = `☠️ <b>Death stirs.</b> You've lingered: he rises in <b>${game.reaperIn} turn${game.reaperIn === 1 ? '' : 's'}</b>. ${game.stairsOpen ? 'Take the stairs.' : 'Finish the floor and go.'}`;
  else if (game.config.reaper && game.floor >= game.reaperFloor() && game.reaperIn > 0)
    tip.innerHTML = `☠️ Death rises in <b>${game.reaperIn} turn${game.reaperIn === 1 ? '' : 's'}</b>. Be gone before he does.`;
  else if (game.config.reaper && game.floor >= game.reaperFloor() - 5 && game.floor < game.reaperFloor()) tip.innerHTML = `You hear footsteps behind you… <b>Death walks from floor ${game.reaperFloor()}.</b>`;
  else if (game.holdout) tip.innerHTML = `<b>Vespers, wave ${game.holdout.wave} of ${game.holdout.of}.</b> Hold out: the stairs open after the last wave.`;
  else if (game.enemies.some((e) => e.asleep && !e.dead)) tip.innerHTML = 'The monks <b>sleep</b> and the stairs are open. Don\'t end a turn beside one.';
  else if (game.onOpenStairs()) tip.innerHTML = `You're on the stairs. <b>${matchMedia('(pointer: coarse)').matches ? 'Tap DOWN' : 'Press Space'}</b> to go down.`;
  else if (game.stairsOpen) tip.innerHTML = game.alive.length ? 'The seal is broken. <b>Take the stairs</b> to descend.' : `The seal is broken. <b>${matchMedia('(pointer: coarse)').matches ? 'Tap the stairs' : 'Click the stairs or press Enter'}</b> to walk there.`;
  else if (game.warnings.length)
    tip.innerHTML = '<b>Glowing tiles</b> will be struck next turn. Get clear!';
  else if (game.enemies.some((e) => e.aim && !e.dead))
    tip.innerHTML = '<b>Red tiles:</b> an arrow flies next turn. Step aside!';
  else if (boss?.kind === 'boss') tip.innerHTML = 'The <b>Bone Warden</b> raises ghouls every few turns. Strike fast.';
  else if (boss?.kind === 'abbot') tip.innerHTML = 'The <b>Plague Abbot</b> rains plague around you. Watch for green tiles.';
  else if (boss?.kind === 'guest') tip.innerHTML = 'The <b>Midwinter Guest</b> knocks, then frost falls on you and the tiles diagonal to you. Step <b>straight</b> out of the blue.';
  else if (boss?.kind === 'lich') tip.innerHTML = 'The <b>Lich King</b> blinks away and fires along its row and column.';
  else if (game.shadowReady) tip.innerHTML = '<b>Shadowstep:</b> your next step goes unseen. Foes won\'t act.';
  else if (game.inMist(game.player.x, game.player.y)) tip.innerHTML = `You're in the <b>plague mist</b>. Every ${MIST_BITE}rd turn in it costs 1 health.`;
  else if (elite) tip.innerHTML = `Glowing foes are elites. <b>${ELITES[elite.elite!].name}:</b> ${ELITES[elite.elite!].desc}`;
  else if (feature) tip.innerHTML = `Step onto the <b>${FEATURES[feature.kind].name}</b> to use it.`;
  else if (game.vault) tip.innerHTML = 'A <b>secret vault</b> lies open. Step in to claim its treasure.';
  else if (game.secret) tip.innerHTML = 'That <b>cracked wall</b> sounds hollow. Bump it twice to break through.';
  else if ((game.config.depths || game.config.story?.look) && zoneTip(game)) tip.innerHTML = zoneTip(game);
  else if (game.spikes.some(Boolean) && game.turns < 4) tip.innerHTML = '<b>Spikes</b> hurt anything that walks on them. Lure foes across.';
  else if (game.hero === 'mage' && game.config.missile && game.floor <= 2 && game.turns < 12)
    tip.innerHTML = `<b>Magic Missile:</b> ${matchMedia('(pointer: coarse)').matches ? 'tap WAIT (or your hero)' : 'press Space'} to stand still and cast at the nearest foe in sight, every other turn.`;
  else if (game.hero === 'ranger' && game.floor <= 2 && game.turns < 8)
    tip.innerHTML = `<b>Longbow:</b> move toward a foe 2-3 tiles away in a straight line to shoot it.${game.canLowerBow ? ' Lower the bow (🏹) to step instead.' : ''}`;
  else if (game.floor === 1 && game.turns < 6)
    tip.innerHTML = 'Move with arrows, WASD, swipe or tap. <b>Bump foes to strike.</b> They move when you do.';
  else if (game.floor <= 2 && game.turns < 14)
    tip.innerHTML = matchMedia('(pointer: coarse)').matches
      ? '<b>Tap WAIT</b> (or your hero) to pass a turn and let foes come to you.'
      : '<b>Press Space</b> to wait a turn and let foes come to you.';
  else if (game.relicLog.length && game.floor === 2 && game.turns < 40)
    tip.textContent = 'Tap a relic below to read it. Relics stack.';
  else tip.textContent = 'Slay every foe to unseal the stairs.';
}

/** The current zone's rule, on its first two floors (or while its ground is underfoot). */
function zoneTip(g: Game): string {
  const zone = g.zone;
  if (!zone.def.hint) return '';
  return g.floor - zone.start < 2 || g.turns % 40 < 6 ? zone.def.hint : '';
}

// ---------- overlays ----------

/**
 * A little scene under the logo: your hero, in their own look, holding a stretch of crypt
 * while the dead shamble in from either side and are cut down, over and over.
 */
let stripPainting: HTMLCanvasElement | null = null;
function titleScene() {
  const stripBackdrop = (stripPainting ??= paintGraveyardStrip());
  const c = overlay.querySelector<HTMLCanvasElement>('#title-scene');
  const ctx = c?.getContext('2d');
  const label = overlay.querySelector<HTMLElement>('#title-scene-name');
  if (!c || !ctx) return;
  // Every hero takes a turn, your own first, each fighting their own way.
  const order = [meta.hero as HeroId, ...HEROES.map((h) => h.id).filter((id) => id !== meta.hero)];
  const spriteOf = (id: HeroId) => {
    const fit = outfitFor(id);
    return heroSprite(id, {}, [], fit.look, fit.head);
  };
  const STYLE: Record<string, { reach: number; col: string; every: number }> = {
    knight: { reach: 13, col: '255,245,220', every: 0.3 },
    rogue: { reach: 34, col: '200,170,255', every: 0.3 },
    necro: { reach: 42, col: '120,255,170', every: 0.55 },
    paladin: { reach: 40, col: '255,240,170', every: 0.6 },
    ranger: { reach: 52, col: '216,184,132', every: 0.4 },
    mage: { reach: 48, col: '180,130,255', every: 0.6 },
    barbarian: { reach: 16, col: '255,120,70', every: 0.55 },
    bellringer: { reach: 30, col: '242,193,78', every: 0.9 },
  };
  const kinds: EnemyKind[] = ['ghoul', 'bat', 'wraith', 'archer', 'brute'];
  type Foe = { kind: EnemyKind; x: number; side: number; dead: number; doom: number };
  type Shot = { x: number; y: number; vx: number; target: Foe; kind: 'arrow' | 'orb' | 'skull' };
  let foes: Foe[] = [];
  let shots: Shot[] = [];
  let bits: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
  let fx: { kind: 'beam' | 'ring' | 'slam' | 'streak'; x: number; x2?: number; t: number }[] = [];
  let spawnIn = 0.4;
  let swing = 0;
  let face = 1;
  let n = 0;
  let at = 0;
  let turnT = 0;
  let swap = 0.5;
  let heroX = 60;
  let hero = spriteOf(order[0]);
  let last = performance.now();
  const HX = 60;
  // Only the in-game Calm motion setting stills it: many computers ask for reduced motion
  // without anyone choosing it, and the scene would freeze on its first frame.
  const still = calmChosen();
  const name = () => {
    if (label) label.textContent = `The ${HERO_BY_ID[order[at]].name}`;
  };
  name();
  const kill = (f: Foe, col: string) => {
    if (f.dead) return;
    f.dead = 0.001;
    for (let k = 0; k < 9; k++) bits.push({ x: f.x + 6, y: 12, vx: f.side * (10 + Math.random() * 30), vy: -20 - Math.random() * 30, life: 0.5, col });
  };
  const frame = (now: number) => {
    if (!c.isConnected) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    const id = order[at];
    const st = STYLE[id] ?? STYLE.knight;
    // the next hero steps in every few seconds, in a puff of light
    turnT += dt;
    swap = Math.max(0, swap - dt);
    if (turnT > 4.6 && swing <= 0 && !shots.length) {
      turnT = 0;
      at = (at + 1) % order.length;
      hero = spriteOf(order[at]);
      swap = 0.5;
      heroX = HX;
      name();
      for (let k = 0; k < 14; k++) bits.push({ x: HX + 6, y: 14, vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 50, life: 0.45, col: STYLE[order[at]]?.col ?? '255,255,255' });
    }
    spawnIn -= dt;
    if (spawnIn <= 0 && foes.filter((f) => !f.dead).length < 3) {
      const side = n % 2 ? -1 : 1;
      foes.push({ kind: kinds[n % kinds.length], x: side > 0 ? 134 : -14, side, dead: 0, doom: 0 });
      n++;
      spawnIn = 0.9 + Math.random() * 0.9;
    }
    swing = Math.max(0, swing - dt);
    heroX += (HX - heroX) * Math.min(1, dt * 6);
    for (const f of foes) {
      if (f.dead) {
        f.dead += dt;
        continue;
      }
      const stop = HX + f.side * 13;
      if ((f.side > 0 && f.x > stop) || (f.side < 0 && f.x < stop)) f.x -= f.side * (f.kind === 'bat' ? 26 : 15) * dt;
      if (f.doom) continue;
      const inReach = Math.abs(f.x - HX) <= st.reach && f.x > -6 && f.x < 126;
      if (!inReach || swing > 0 || swap > 0.2) continue;
      swing = st.every;
      face = f.side;
      if (id === 'ranger' || id === 'mage' || id === 'necro') {
        f.doom = 1;
        shots.push({ x: HX + 6 + face * 5, y: id === 'ranger' ? 13 : 12, vx: face * (id === 'ranger' ? 150 : 80), target: f, kind: id === 'ranger' ? 'arrow' : id === 'mage' ? 'orb' : 'skull' });
      } else if (id === 'paladin') {
        fx.push({ kind: 'beam', x: f.x + 6, t: 0 });
        kill(f, st.col);
      } else if (id === 'rogue') {
        // a blink through the foe, and back
        fx.push({ kind: 'streak', x: HX + 6, x2: f.x + 6 + f.side * 8, t: 0 });
        heroX = f.x + f.side * 8;
        kill(f, st.col);
      } else if (id === 'bellringer') {
        fx.push({ kind: 'ring', x: HX + 6, t: 0 });
        for (const o of foes) if (Math.abs(o.x - HX) <= st.reach + 6) kill(o, st.col);
      } else if (id === 'barbarian') {
        fx.push({ kind: 'slam', x: HX + 6 + face * 8, t: 0 });
        for (const o of foes) if (o.side === f.side && Math.abs(o.x - HX) <= st.reach + 10) kill(o, st.col);
      } else kill(f, '232,220,196');
    }
    foes = foes.filter((f) => f.dead < 0.3);
    ctx.clearRect(0, 0, c.width, c.height);
    // the graveyard behind them: the mausoleum, its torches, the moon (see graveyard.ts)
    ctx.drawImage(stripBackdrop, 0, 0);
    stripTorches(ctx, t);
    // the fight happens on the ground in front of the door
    ctx.save();
    ctx.translate(0, 12);
    // Midwinter: snow lying on the ground, and flakes drifting down through the scene
    if (MIDWINTER) {
      ctx.fillStyle = 'rgba(225, 240, 252, 0.55)';
      ctx.fillRect(0, 20, c.width, 2);
      ctx.fillStyle = 'rgba(240, 248, 255, 0.8)';
      for (let k = 0; k < 14; k++) {
        const fx = (k * 37 + Math.sin(t * 0.8 + k) * 4 + 132) % 132;
        const fy = ((k * 11 + t * (6 + (k % 4) * 2)) % 34) - 12;
        ctx.fillRect(Math.round(fx), Math.round(fy), 1, 1);
      }
    }
    // the floor, and a pool of torchlight round the hero
    ctx.fillStyle = 'rgba(255, 190, 110, 0.10)';
    ctx.beginPath();
    ctx.ellipse(HX + 6, 19, 30 + Math.sin(t * 7) * 1.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    for (const f of foes) ctx.fillRect(Math.round(f.x) + 2, 20, 8, 1);
    ctx.fillRect(Math.round(heroX) + 2, 20, 8, 1);
    for (const f of foes) {
      const fr = enemyFrames(f.kind);
      const img = f.dead ? fr.idle[0].white : fr.idle[Math.abs(Math.floor(t * 3 + f.x)) % 2].normal;
      const bob = f.kind === 'bat' || f.kind === 'wraith' ? Math.round(Math.sin(t * 5 + f.x) * 1.5) - 2 : 0;
      ctx.globalAlpha = f.dead ? 1 - f.dead / 0.3 : 1;
      ctx.save();
      ctx.translate(Math.round(f.x) + (f.side > 0 ? 12 : 0), 8 + bob);
      ctx.scale(f.side > 0 ? -1 : 1, 1);
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // each hero's own strike
    for (const e of fx) {
      e.t += dt;
      if (e.kind === 'beam') {
        const k = 1 - e.t / 0.35;
        ctx.fillStyle = `rgba(${st.col},${0.8 * k})`;
        ctx.fillRect(Math.round(e.x - 2 - k), 0, Math.round(4 + 2 * k), 20);
        ctx.fillStyle = `rgba(255,255,255,${k})`;
        ctx.fillRect(Math.round(e.x), 0, 1, 20);
      } else if (e.kind === 'ring') {
        const k = e.t / 0.5;
        ctx.strokeStyle = `rgba(${st.col},${1 - k})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(e.x, 16, 4 + k * 38, 2 + k * 9, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.kind === 'slam') {
        const k = e.t / 0.35;
        ctx.strokeStyle = `rgba(${st.col},${1 - k})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(e.x, 19, 3 + k * 20, 1 + k * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const k = 1 - e.t / 0.25;
        ctx.strokeStyle = `rgba(${st.col},${k})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(e.x, 13);
        ctx.lineTo(e.x2 ?? e.x, 13);
        ctx.stroke();
      }
    }
    fx = fx.filter((e) => e.t < (e.kind === 'ring' ? 0.5 : 0.35));
    for (const sh of shots) {
      sh.x += sh.vx * dt;
      const hit = sh.target.dead || (sh.vx > 0 ? sh.x >= sh.target.x + 4 : sh.x <= sh.target.x + 8);
      if (hit) {
        kill(sh.target, st.col);
        sh.vx = 0;
        continue;
      }
      if (sh.kind === 'arrow') {
        ctx.fillStyle = '#d8b884';
        ctx.fillRect(Math.round(sh.x) - (sh.vx > 0 ? 5 : 0), sh.y, 5, 1);
        ctx.fillStyle = '#e8eefc';
        ctx.fillRect(Math.round(sh.x) + (sh.vx > 0 ? 0 : -1), sh.y, 1, 1);
      } else {
        const col = sh.kind === 'orb' ? '180,130,255' : '120,255,170';
        ctx.fillStyle = `rgba(${col},0.35)`;
        ctx.fillRect(Math.round(sh.x) - 2, sh.y - 2, 5, 5);
        ctx.fillStyle = `rgb(${col})`;
        ctx.fillRect(Math.round(sh.x) - 1, sh.y - 1, 3, 3);
        ctx.fillStyle = sh.kind === 'skull' ? '#0d0812' : '#fff';
        ctx.fillRect(Math.round(sh.x), sh.y, 1, 1);
      }
    }
    shots = shots.filter((sh) => sh.vx !== 0);
    // the hero: breathing, and leaning into each strike (the Barbarian leaps)
    const p = swing > 0 ? Math.sin((1 - swing / st.every) * Math.PI) : 0;
    const breath = swing <= 0 && Math.sin(t * 2.6) > 0.55 ? 1 : 0;
    const melee = id === 'knight' || id === 'barbarian';
    ctx.save();
    ctx.globalAlpha = swap > 0 ? 1 - swap / 0.5 : 1;
    ctx.translate(Math.round(heroX) + 6 + face * p * (melee ? 5 : 2), 14 - (id === 'barbarian' ? p * 5 : 0));
    ctx.rotate(face * p * (melee ? 0.3 : 0.15));
    ctx.scale(face, 1);
    ctx.drawImage(hero.normal, -6, -6 + breath, 12, 12 - breath);
    ctx.restore();
    if (id === 'knight' && p > 0.2) {
      ctx.strokeStyle = `rgba(${st.col}, ${p})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(HX + 6 + face * 6, 14, 9, face > 0 ? -1.1 : Math.PI - 1.1, face > 0 ? 1.1 : Math.PI + 1.1);
      ctx.stroke();
    }
    for (const b of bits) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 120 * dt;
      b.life -= dt;
      ctx.fillStyle = `rgba(${b.col}, ${Math.max(0, b.life * 2)})`;
      ctx.fillRect(Math.round(b.x), Math.round(b.y), 1, 1);
    }
    bits = bits.filter((b) => b.life > 0);
    ctx.restore();
    if (!still) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** A claimed relic flies from the hero to its place in the relic row. */
function flyRelic(chip: HTMLElement, k: number) {
  if (calmMotion() || !chip.animate || tutorial) return;
  const board = canvas.getBoundingClientRect();
  const to = chip.getBoundingClientRect();
  if (!board.width || !to.width) return;
  const ts = board.width / W;
  // From its plinth on the relic screen, or from the hero for one found on the board.
  const stood = plinth && plinth.id === chip.dataset.relic ? plinth.rect : null;
  plinth = null;
  const from = stood ? { x: stood.left + stood.width / 2, y: stood.top + stood.height / 2 } : { x: board.left + (game.player.x + 0.5) * ts, y: board.top + (game.player.y + 0.5) * ts };
  const fly = document.createElement('div');
  fly.className = 'relic-fly';
  fly.innerHTML = chip.querySelector('.ri')?.outerHTML ?? chip.innerHTML;
  document.body.appendChild(fly);
  chip.style.visibility = 'hidden';
  const dx = to.left + to.width / 2 - from.x;
  const dy = to.top + to.height / 2 - from.y;
  const done = () => {
    fly.remove();
    chip.style.visibility = '';
    chip.classList.remove('new');
    void chip.offsetWidth;
    chip.classList.add('new');
  };
  fly.style.left = `${from.x}px`;
  fly.style.top = `${from.y}px`;
  const anim = fly.animate(
    [
      { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0 },
      { transform: 'translate(-50%, -150%) scale(2.2)', opacity: 1, offset: 0.3 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1)`, opacity: 1 },
    ],
    { duration: 650, delay: 150 + k * 180, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'both' },
  );
  anim.onfinish = done;
  anim.oncancel = done;
  window.setTimeout(done, 1600 + k * 180);
}

/** Results: the numbers count up, and the descent fills in floor by floor. */
function animateResults() {
  if (calmMotion()) return;
  overlay.querySelectorAll<HTMLElement>('.big-stats b[data-n]').forEach((el, i) => {
    const target = Number(el.dataset.n);
    if (!Number.isFinite(target) || target <= 0) return;
    const t0 = performance.now() + 250 + i * 140;
    const dur = Math.min(900, 300 + target * 12);
    el.textContent = '0';
    const tick = (now: number) => {
      if (!el.isConnected) return;
      const p = Math.max(0, Math.min(1, (now - t0) / dur));
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(tick);
      else el.classList.add('landed');
    };
    requestAnimationFrame(tick);
  });
}

const DRAWER_KEY = 'omc:title-more';
const CHALLENGES_KEY = 'omc:title-challenges';
function challengesOpen(): boolean {
  try {
    return localStorage.getItem(CHALLENGES_KEY) === '1';
  } catch {
    return false;
  }
}
function drawerOpen(): boolean {
  try {
    return localStorage.getItem(DRAWER_KEY) === '1';
  } catch {
    return false;
  }
}
function setDrawerOpen(open: boolean) {
  try {
    localStorage.setItem(DRAWER_KEY, open ? '1' : '0');
  } catch {
    // Storage blocked: it just starts closed next time.
  }
}

/** The other ways to play: Endless (or the Endless run waiting), Horde, the Night Shift, a race. */
function delveOptionsHtml(): string {
  const resumable = savedRun();
  const endlessBtn = resumable?.mode === 'endless'
    ? `<button class="btn primary" id="continue">${pxi('play')} Continue Endless<small>${HERO_BY_ID[resumable.hero].name} · floor ${resumable.floor} · ${resumable.player.hp}/${resumable.player.maxHp} HP</small></button>`
    : `<button class="btn" id="endless">${pxi('infinity')} Endless Descent<small>${save.bestEndless ? `Your best: floor ${save.bestEndless}<span class="endless-record"></span>` : 'Choose your hero. No limit, no daily reset.'}</small></button>`;
  return `${endlessBtn}
    ${hordeButtonHtml()}
    ${nightButtonHtml()}
    ${PORTAL ? '' : '<button class="btn race-btn" id="race">' + pxi('swords') + ' Crypt Race<span class="new-tag">NEW</span><small>Join a live race against other players · up to four at once</small></button>'}`;
}

/** Each way to play goes where it should; backing out of a hero choice or the Night Shift lands on Delve deeper. */
function wireDelveOptions() {
  const resumable = savedRun();
  on('#race', showRaceMenu);
  on('#continue', () => resumable?.mode === 'endless' && resumeRun(resumable));
  on('#endless', () => withTutorialOffer(() => showHeroSelect(() => startRun('endless'), showDelve), showDelve));
  wireHordeButton();
  on('#nightshift', () => (nightIntroSeen() ? showNightShift(showDelve) : showNightIntro()));
  showEndlessRecord();
}

/** "Delve deeper": the other ways to play, one tap from the title. */
function showDelve() {
  showOverlay('delve', `
    <button class="btn back-top" id="back">← Back</button>
    <h2>Delve deeper</h2>
    <p class="sub">Free play: no daily limit, so play as many runs as you like.</p>
    ${delveOptionsHtml()}
  `);
  on('#back', showTitle);
  wireDelveOptions();
}

/** In the Google Play app: keep its reminders up to date, and offer them in a pop-up over the title. */
function offerAppReminders(today: number, playedToday: boolean) {
  tellAppPlayed(Math.max(0, ...Object.keys(save.daily).map(Number)));
  if (!appReminderAskDue(save.totals.runs, today)) return;
  const shownAt = overlayShownAt;
  window.setTimeout(() => {
    if (screen === 'title' && overlayShownAt === shownAt && !overlay.hidden && appReminderAskDue(save.totals.runs, today)) showAppReminderAsk(today, playedToday, toast);
  }, 1200);
}

function showTitle() {
  delete document.body.dataset.dying;
  // (a race room left open is closed by going back to the title, but not the open race a
  // player is waiting in while they play)
  if (!raceOn() && !raceWaiting()) leaveRace();
  portalPlaying(false);
  // A newer version came out while the app sat open: load it now, between runs.
  if (updateReady && reloadForUpdate()) return;
  checkChallengeNews();
  setMusicDepth(0);
  setMusicMood('crypt');
  const today = dailyNumber();
  const done = save.daily[today];
  const resumable = savedRun();
  const raid = raidPhase();
  const heroToday = HERO_BY_ID[dailyHero(today)].name;
  const fitToday = outfitFor(dailyHero(today));
  const portraitToday = heroPortrait(dailyHero(today), {}, [], 5, fitToday.look, fitToday.head);
  // On a phone, a Message button opens the Messages app with the result and a link, to pick a friend.
  const textable = !PORTAL && canMessage();
  const dailyBlock = done
    ? `<div class="card daily-done">
        <div class="done-head"><img src="${portraitToday}" alt="" width="56" height="56" /><div>
        <b>Daily #${today} conquered</b>
        <div class="sub" style="margin:0">Floor ${done.floor} · ${esc(depthAt(done.floor).name)} · ${done.kills} kills</div></div></div>
        <div class="row ${textable ? 'grid3' : 'grid2'} share-row">
          ${textable ? `<a class="btn share-btn" id="text-daily" href="${esc(messageHref(messageText(done, true)))}">💬 Message</a>` : ''}
          <button class="btn share-btn" id="copy-daily">📋 Copy result</button>
          ${PORTAL ? '' : '<button class="btn share-btn" id="share-daily">📷 Share image</button>'}
        </div>
        <div class="sub" style="margin:6px 0 0">Next crypt opens in <span class="countdown">--:--:--</span></div>
        ${omenVoteHtml(today) ? '<button class="btn mini omen-ballot" id="omen-ballot">Choose tomorrow\'s omen</button>' : ''}
        ${practiceButtonHtml()}
      </div>`
    : resumable?.mode === 'daily'
      ? ''
      : `<div class="today"><button class="btn primary daily-btn" id="daily"><img src="${portraitToday}" alt="" width="56" height="56" /><span>Daily Descent #${today}<small>Today's hero: the ${heroToday}. One attempt.</small></span></button>${omenTitleHtml(today)}</div>`;
  // Once today's daily is done (and nothing is waiting to be continued), Endless is the next step.
  const endlessNext = Boolean(done) && !resumable;
  const continueBlock = resumable
    ? `<button class="btn primary" id="continue">▶ ${resumable.mode !== 'daily' ? 'Continue Endless' : resumable.dailyNo === today ? `Continue Daily #${today}` : `Finish yesterday's Daily #${resumable.dailyNo}`}<small>${HERO_BY_ID[resumable.hero].name} · floor ${resumable.floor} · ${resumable.player.hp}/${resumable.player.maxHp} HP</small></button>`
    : '';
  const ns = (n: number) => n.toLocaleString();
  // Today's crypt (or the run waiting) leads. Under it: every other way to play, what's on this
  // week, then the player's own crypt. What's rarely needed waits in the More drawer.
  const horde = savedHorde();
  const hordeBest = meta.horde.day === today ? meta.horde : null;
  const modes = `<div class="tiles modes">
      ${titleTile('endless', pxi('infinity'), 'Endless', resumable?.mode === 'endless' ? 'Continue' : save.bestEndless ? `Best: floor ${save.bestEndless}` : 'No limit', endlessNext ? 'lead' : '')}
      ${titleTile('horde', pxi('shield'), 'Horde', horde ? `Continue: wave ${horde.game.horde.wave}` : hordeBest ? `Best today: wave ${hordeBest.wave}` : HERO_BY_ID[hordeHero(today)].name)}
      ${titleTile('nightshift', pxi('moon'), 'Night Shift', 'Survive the night')}
      ${PORTAL || !ONLINE ? '' : `<button class="tile" id="race"><span class="tile-icon">${pxi('swords')}</span><span class="tile-name">Crypt Race</span><small id="race-waiting">Live, up to four</small></button>`}
      ${titleTile('story', pxi('book'), 'Story', storyProgress())}
      ${titleTile('hollow', pxi('map'), 'The Hollow', 'Graveyard & your isle')}
    </div>${horde ? '<button class="link-btn horde-new" id="horde-new">Start a new Horde run</button>' : ''}`;
  // The day's and week's goals fold away under Challenges, so the drawer opens on its doors.
  const bounties = bountyList(today);
  const bountiesDone = bounties.filter((b) => b.done).length;
  const trialDone = Boolean(meta.trial && meta.trial.week === weekStart() && meta.trial.done);
  const gift = welcomeWaiting(today);
  const challengeNotes = [
    `${bountiesDone}/${bounties.length} bounties`,
    trialDone ? 'trial done' : 'weekly trial',
    gift ? 'gift waiting' : '',
    soulSurge(centralDate()) ? 'Soul Surge' : '',
  ].filter(Boolean);
  const challenges = `<details class="title-challenges" id="title-challenges"${challengesOpen() ? ' open' : ''}>
      <summary class="t-row"><span class="t-row-icon">${pxi('target')}</span><span class="t-row-text"><b>Challenges</b><small>${challengeNotes.join(' · ')}</small></span>${gift ? '<span class="new-tag">GIFT</span>' : bountiesDone < bounties.length ? '<span class="row-dot"></span>' : ''}<i class="t-row-go" aria-hidden="true">›</i></summary>
      <div class="challenges-body">
        ${welcomeTitleHtml()}
        ${surgeHtml()}
        ${bountiesHtml(today)}
        ${trialHtml()}
        ${ONLINE ? '<div class="together" id="together" hidden></div><div class="rival-line" id="rival-line" hidden></div>' : ''}
      </div>
    </details>`;
  showOverlay('title', `
    ${installBannerHtml(today)}
    ${accountChip(streakChipHtml(today))}
    ${MIDWINTER ? '<div class="mw-garland" aria-hidden="true"><i></i></div>' : ''}
    <h1 class="logo">One More Crypt</h1>
    <canvas class="title-scene" id="title-scene" width="132" height="34" aria-hidden="true"></canvas>
    <div class="title-scene-name" id="title-scene-name" aria-hidden="true"></div>
    <p class="tagline">One crypt. One try a day. How deep can you go?</p>
    ${onlineCountHtml()}
    <div class="title-play">
    ${continueBlock}
    ${dailyBlock}
    </div>
    ${keepNameHtml(false)}
    <h2 class="title-section">Play</h2>
    ${modes}
    <h2 class="title-section">This week</h2>
    <div class="rows">
      ${goodsTitleHtml(today)}
      ${raidCardHtml(raid)}
      ${midwinterCardHtml()}
      ${giveawayCardHtml()}
      ${PORTAL || !ONLINE ? '' : '<div class="title-recap" id="title-recap" hidden></div>'}
      ${championHtml()}
      ${challenges}
    </div>
    <h2 class="title-section">Your crypt</h2>
    <div class="tiles own">
      ${titleTile('hall', pxi('castle'), 'Crypt Hall', `<span style="color:${rankFor(meta.earned).color}"><span>Lv ${levelText(levelFor(meta.earned))}</span> · <span>${esc(rankFor(meta.earned).name)}</span></span>`)}
      ${titleTile('ossuary', pxi('ossuary'), 'Ossuary', `<span>${ns(meta.souls)} Souls</span>${meta.bought.includes(marketPiece(today).id) ? '' : ` · <span>Today: ${esc(marketPiece(today).name)}</span>`}`)}
      ${titleTile('wardrobe', pxi('cloak'), 'Wardrobe', 'Dress your heroes')}
      ${titleTile('grimoire', pxi('book'), 'Grimoire', 'Relics, combos & achievements')}
    </div>
    <div class="rows">${titleDepthHtml(done)}</div>
    ${themeNudgeHtml()}
    <details class="title-drawer" id="title-drawer"${drawerOpen() ? ' open' : ''}>
      <summary>${pxi('menu')} More</summary>
      <div class="drawer-body">
      <div class="tiles own">
        ${ONLINE ? titleTile('leaderboard', pxi('trophy'), 'Leaderboards', 'Daily & Endless') : ''}
        ${ONLINE ? titleTile('invite', pxi('friends'), 'Bring a friend', meta.invite.friends ? `${meta.invite.friends} brought` : `You both get ${INVITE_SOULS} Souls`) : ''}
        ${titleTile('help', pxi('help'), 'How to play', 'The basics')}
        ${titleTile('feedback', pxi('chat'), 'Feedback', 'Bugs & ideas')}
        ${act3Open() ? titleTile('act3', pxi('snowflake'), 'Act III', 'The Long Night') : titleTile('act2', pxi('bell'), 'Act II', act2Open() ? 'Part 1 open' : 'Opens Friday')}
        ${PORTAL ? '' : titleTile('merch', pxi('shirt'), 'Merch', 'Embroidered tees, hoodies & hats')}
      </div>
      </div>
    </details>
    <div class="foot-links">${followXHtml}${followTikTokHtml}${discordHtml}${kofiHtml}${merchHtml}${PORTAL ? '' : `<a class="follow-x" href="./guide/" target="_blank" rel="noopener">${pxi('book')} Guide</a>`}<a class="follow-x privacy" href="${PRIVACY_URL}" target="_blank" rel="noopener">${pxi('lock')} Privacy</a></div>
    <p class="title-live" id="title-live" aria-hidden="true"><i></i><span></span></p>
    ${playOffer(PORTAL) ? `<a class="follow-x testers-link play-link" href="${PLAY_URL}" target="_blank" rel="noopener">${pxi('phone')} Get it on Google Play</a>` : ''}
    ${testerOffer(PORTAL) ? '<button type="button" class="follow-x testers-link" id="title-testers">' + pxi('phone') + ' Android testers needed</button>' : ''}
  `);
  on('#title-testers', () => showTesterAsk(() => screen === 'title' && !overlay.hidden));
  overlay.querySelector('#title-drawer')?.addEventListener('toggle', (e) => setDrawerOpen((e.currentTarget as HTMLDetailsElement).open));
  overlay.querySelector('#title-challenges')?.addEventListener('toggle', (e) => {
    try {
      localStorage.setItem(CHALLENGES_KEY, (e.currentTarget as HTMLDetailsElement).open ? '1' : '0');
    } catch {
      /* starts closed next time */
    }
  });
  on('#endless', () => (resumable?.mode === 'endless' ? resumeRun(resumable) : withTutorialOffer(() => showHeroSelect(() => startRun('endless'), showTitle))));
  on('#race', showRaceMenu);
  // How many are standing in the open lobby right now, on the race button (while the title is up).
  const waitingEl = overlay.querySelector<HTMLElement>('#race-waiting');
  // (waiting in it already: the lobby's own line is what's heard, and a second one would cut it)
  if (waitingEl && raceWaiting()) {
    waitingEl.textContent = 'You\'re in the open race';
    waitingEl.classList.add('hot');
  } else if (waitingEl) {
    stopLobbyWatch();
    stopLobbyWatch = watchLobby((n) => {
      if (!waitingEl.isConnected) return stopLobbyWatch();
      waitingEl.textContent = n ? `${n} waiting` : 'Live, up to four';
      waitingEl.classList.toggle('hot', n > 0);
    });
  }
  titleScene();
  offerAppReminders(today, Boolean(done));
  const flameCanvas = overlay.querySelector<HTMLCanvasElement>('#streak-flame');
  const flame = flameView(streakStats(save, today), today);
  if (flameCanvas && flame) runStreakFlame(flameCanvas, flame, calmMotion(), () => screen === 'title');
  // The streak details close on a tap anywhere else.
  const streakChip = overlay.querySelector<HTMLDetailsElement>('#streak-chip');
  if (streakChip) {
    const shut = (e: Event) => {
      if (!streakChip.isConnected) return document.removeEventListener('pointerdown', shut);
      if (streakChip.open && !streakChip.contains(e.target as Node)) streakChip.open = false;
    };
    document.addEventListener('pointerdown', shut);
  }
  const titleDepth = drawTitleDepth(done, today);
  wireChampion();
  on('#share-daily', () => {
    if (!done || !titleDepth) return;
    const hero = HERO_BY_ID[dailyHero(today)].name.toUpperCase();
    void shareDepth(done, `DAILY #${today} · THE ${hero}`, titleDepth(), lastLabel === `Daily #${today}` ? lastBeat : null);
  });
  // The runs playing behind the title are live: say what the one behind the logo is doing.
  const live = overlay.querySelector<HTMLElement>('#title-live');
  const tellLive = () => {
    if (!live?.isConnected) return window.clearInterval(liveTimer);
    const text = watching();
    live.querySelector('span')!.textContent = text ? `Live: ${text}` : '';
    live.style.visibility = text ? '' : 'hidden';
  };
  const liveTimer = window.setInterval(tellLive, 700);
  tellLive();
  on('#copy-daily', async () => {
    if (!done) return;
    const label = `Daily #${today}`;
    const text = shareText(done, label, lastLabel === label ? lastBeat : null) + (PORTAL ? '' : '\n' + siteUrl());
    toast((await copyText(text)) ? '📋 Copied! Paste it anywhere' : 'Copy failed');
  });
  on('#account', () => (unclaimed() ? showLogin(showTitle, 'claim') : showProfile(showTitle)));
  on('#theme-nudge', () => showSettings(showTitle, true));
  on('#leaderboard', () => showLeaderboard(showTitle));
  on('#daily', () => withTutorialOffer(enterDaily));
  on('#omen-today', () => showOmen(today, showTitle));
  on('#goods', () => showGoods(showTitle));
  on('#omen-ballot', () => showBallot(showTitle));
  on('#practice', startPractice);
  if (!PORTAL && ONLINE) void showRecapButton(today);
  wireGiveawayCard();
  on('#continue', () => resumable && resumeRun(resumable));
  on('#ossuary', () => showOssuary(showTitle));
  if (ONLINE) {
    void fillTogether();
    void fillRival(today);
  }
  wireKeepName(false);
  on('#grimoire', () => showGrimoire(showTitle));
  on('#hall', () => openHall(showTitle));
  on('#hollow', () => enterHollow());
  on('#nightshift', () => (nightIntroSeen() ? showNightShift(showTitle) : showNightIntro()));
  on('#graveshift', () => {
    if (!graveShiftOpen()) return toast('🌾 Grave Shift is coming soon: keep the old plot behind Gravesend.');
    setHollowSpot('farm', FARM_SPAWN.x, FARM_SPAWN.y + 1);
    enterHollow();
  });
  on('#story', () => playStory());
  on('#act2', () => showActTwo(showTitle));
  on('#act3', () => showActThree(showTitle));
  on('#midwinter', () => showMidwinter(showTitle));
  on('#raid', () => showRaid(showTitle));
  wireHordeButton();
  on('#invite', () => showInvite(showTitle));
  on('#help', () => showHelp(showTitle));
  on('#wardrobe', () => showWardrobe(showTitle));
  on('#feedback', () => showFeedback(showTitle));
  on('#merch', () => showMerch(showTitle, 'tile'));
  wireInstallBanner();
  on('#install', () => {
    if (installMode() === 'ios') return showInstallHelp(showTitle);
    void promptInstall().then((ok) => {
      if (ok) toast('Installed! Find One More Crypt on your home screen.');
      if (screen === 'title') showTitle();
    });
  });
  tickCountdowns();
  // The Keeper's Favour: every player's welcome gift from the Crypt Keeper, given once their first run is done.
  if (save.totals.runs >= 1 && !meta.gifts.includes('keepersfavour')) {
    receiveGift('keepersfavour');
    window.setTimeout(() => {
      if (screen === 'title') showGift('keepersfavour');
    }, 900);
    return;
  }
  void checkGifts();
  // Finished on yesterday's podium? Celebrate once the result is in.
  // A world boss you fought in fell (or got away) while you were gone.
  if (unsettledRaids().length) void checkRaidRewards();
  if (signedIn()) void checkFriends();
  void checkReplies();
  if (signedIn()) {
    // Prizes: any still unseen from before, then what's been won since (a Daily, a week of Endless
    // or Heat). What's found once the player has left the title waits for the next time they're
    // here. Then thanks for answered summons.
    void Promise.resolve().then(async () => {
      let shown = showNextPrize();
      for (const claim of [claimPodiums, claimWeekly, claimHeatWeekly]) {
        await claim();
        shown = showNextPrize() || shown;
      }
      if (!shown) await claimSummons();
    });
  }
}

/** On the title: the reward screen of the next prize the player hasn't seen. False if there's none, or they're elsewhere. */
function showNextPrize(): boolean {
  const who = session.account?.id;
  const prize = who && screen === 'title' ? nextPrize(who) : null;
  if (!who || !prize) return false;
  const back = () => {
    prizeSeen(who, prize);
    showTitle();
  };
  if (prize.kind === 'podium') showPodium(prize.won, back);
  else if (prize.kind === 'tenth') showTopTenth(prize.won, back);
  else if (prize.kind === 'weekly') showWeekly(prize.won, back);
  else showWeekly(prize.won, back, true);
  return true;
}

const ORDINAL = ['', '1st', '2nd', '3rd'];

/**
 * Yesterday's Daily champion, for everyone to see today: named on the title screen, and heralded
 * as each player enters today's crypt. Asked for once a day.
 */
let champion: { day: number; row: BoardRow; me: boolean } | null = null;
let championAsked = 0;

/**
 * Yesterday's Daily champion, on show on the title: their hero as they dress it (outfit and
 * aura), their name in its style, their title and how deep they went. Tap to visit their Hall.
 */
function championHtml(): string {
  const today = dailyNumber();
  if (ONLINE && championAsked !== today) {
    championAsked = today;
    void dailyBoard(today - 1, null, 1)
      .then((b) => {
        const top = b.rows[0];
        champion = top ? { day: today, row: top, me: top.user_id === session.account?.id } : null;
        // (shown once known, if the title is still up)
        const slot = document.getElementById('champion-line');
        if (slot && champion) {
          slot.outerHTML = championHtml();
          wireChampion();
        }
      })
      .catch(() => undefined);
  }
  if (!champion || champion.day !== today) return '<div class="champion-card" id="champion-line" hidden></div>';
  const r = champion.row;
  const hero = (r.hero && HERO_BY_ID[r.hero as HeroId] ? r.hero : dailyHero(today - 1)) as HeroId;
  const look = r.outfit_look && LOOK_BY_ID[r.outfit_look] ? r.outfit_look : '';
  const head = r.outfit_head && HEAD_BY_ID[r.outfit_head] ? r.outfit_head : '';
  const aura = auraClass(r.outfit_aura);
  return `<button class="t-row champion-card ${champion.me ? 'me' : ''}" id="champion-line" data-champ="${esc(r.name)}" aria-label="Yesterday's champion ${esc(r.name)}, floor ${r.floor}. Visit their Hall">
    <span class="t-row-icon"><img class="champ-hero ${aura.cls}" style="${aura.style}" src="${heroPortrait(hero, {}, [], 5, look, head)}" alt="" width="40" height="40" /></span>
    <span class="t-row-text">
      <small>${champion.me ? 'You won yesterday\'s crypt' : 'Yesterday\'s champion'}</small>
      <b><span class="champ-name" data-pname="${esc(r.name)}" style="color:${rankFor(Number(r.earned) || 0).color}">${esc(r.name)}</span></b>
    </span>
    <span class="t-row-end">Floor ${r.floor}</span><i class="t-row-go" aria-hidden="true">›</i>
  </button>`;
}

/** The champion card: their name in its style, and a tap to their Hall. */
function wireChampion() {
  const card = document.querySelector<HTMLElement>('#champion-line[data-champ]');
  if (!card) return;
  paintBoardNames(card);
  card.addEventListener('click', () => showPublicHall(card.dataset.champ!, showTitle));
}

/** The reward screen for finishing in the top 3 of a Daily Descent. */
function showPodium(won: PodiumFinish[], back: () => void) {
  const best = [...won].sort((a, b) => a.place - b.place || b.dailyNo - a.dailyNo)[0];
  const prize = PODIUM.find((p) => p.place === best.place)!;
  const head = HEAD_BY_ID[prize.head];
  const souls = won.reduce((n, w) => n + (PODIUM.find((p) => p.place === w.place)?.souls ?? 0), 0);
  const others = won.filter((w) => w !== best);
  // (their crown and their name on everyone's title screen last the day after the win)
  const reigns = best.place === 1 && best.dailyNo === dailyNumber() - 1;
  sfx.relic();
  showOverlay('podium', `
    <div class="podium-medal">${prize.medal}</div>
    <h2 class="podium-title">${esc(prize.name)}</h2>
    <p class="sub">Daily #${best.dailyNo} is over. You placed <b>${ORDINAL[best.place]}</b> of ${best.total}.</p>
    <img class="hero-portrait" src="${heroPortrait(meta.hero, {}, [], 8, outfitFor(meta.hero).look, prize.head)}" alt="Your hero wearing the ${esc(head.name)}" width="96" height="96" />
    <ul class="podium-rewards">
      <li>🎩 <b>${esc(head.name)}</b>: exclusive headwear for any hero, in the Wardrobe</li>
      ${best.place === 1 ? '<li>📜 <b>Crypt Champion</b>: a new title for your name, with a gold glow wherever it shows</li>' : ''}
      ${reigns ? '<li>👑 A crown by your name on the boards today</li>' : ''}
      ${PODIUM_PRIZES.filter((z) => z.podium === best.place).map((z) => `<li>${z.emoji} <b>${esc(z.name)}</b>: a ${z.kind} only the podium can wear. ${esc(z.desc)}</li>`).join('')}
      ${best.place === 1 && podiumCount(1) === 3 ? '<li>🎺 <b>Royal Procession</b>: three wins! A red carpet rolls out under your feet, wherever you go.</li>' : ''}
      ${reigns ? '<li>📯 <b>Everyone hears about it</b>: your name is on the title screen for every player today, and in their crypt.</li>' : ''}
      <li>💀 <b>+${souls} Souls</b></li>
      ${others.map((w) => `<li>${PODIUM.find((p) => p.place === w.place)!.medal} Also ${ORDINAL[w.place]} in Daily #${w.dailyNo}</li>`).join('')}
    </ul>
    <button class="btn primary" id="wear">Wear it now</button>
    <button class="btn" id="back">Continue</button>`);
  on('#wear', () => {
    equipOutfit(meta.hero, 'head', prize.head);
    toast(`Your ${HERO_BY_ID[meta.hero].name} wears the ${head.name}`);
    back();
  });
  on('#back', back);
}

/** The reward screen for finishing in the top 10% of a Daily Descent (off the podium). */
function showTopTenth(won: PodiumFinish[], back: () => void) {
  const best = [...won].sort((a, b) => a.place / a.total - b.place / b.total)[0];
  const n = topsCount();
  const diadem = HEAD_BY_ID[TOP_TENTH.head];
  const crowned = n >= TOP_TENTH.heads && won.length >= n - TOP_TENTH.heads + 1;
  const pct = Math.max(1, Math.ceil((best.place / best.total) * 100));
  sfx.relic();
  showOverlay('podium', `
    <div class="podium-medal">⭐</div>
    <h2 class="podium-title">Top ${pct}%</h2>
    <p class="sub">Daily #${best.dailyNo} is over. You placed <b>#${best.place}</b> of ${best.total}.</p>
    ${crowned ? `<img class="hero-portrait" src="${heroPortrait(meta.hero, {}, [], 8, outfitFor(meta.hero).look, TOP_TENTH.head)}" alt="Your hero wearing the ${esc(diadem.name)}" width="96" height="96" />` : ''}
    <ul class="podium-rewards">
      <li>💀 <b>+${TOP_TENTH.souls * won.length} Souls</b></li>
      ${n === won.length ? '<li>📜 <b>Gilded Delver</b>: a new title for your name</li>' : ''}
      ${crowned ? `<li>🎩 <b>${esc(diadem.name)}</b>: ${TOP_TENTH.heads} top-10% finishes! Exclusive headwear for any hero, in the Wardrobe</li>` : `<li>🎩 ${n} of ${TOP_TENTH.heads} top-10% finishes toward the <b>${esc(diadem.name)}</b></li>`}
      <li>🥇 Finish in the top 3 for a crown of your own.</li>
    </ul>
    ${crowned ? '<button class="btn primary" id="wear">Wear it now</button>' : ''}
    <button class="btn ${crowned ? '' : 'primary'}" id="back">Continue</button>`);
  on('#wear', () => {
    equipOutfit(meta.hero, 'head', TOP_TENTH.head);
    toast(`Your ${HERO_BY_ID[meta.hero].name} wears the ${diadem.name}`);
    back();
  });
  on('#back', back);
}

/** The reward screen for a top 3 finish on a week's Endless board (or, with `heat`, the Heat board). */
function showWeekly(won: WeeklyFinish[], back: () => void, heat = false) {
  const list = heat ? HEAT_WEEKLY : WEEKLY;
  const best = [...won].sort((a, b) => a.place - b.place)[0];
  const prize = list.find((p) => p.place === best.place)!;
  const head = prize.head ? HEAD_BY_ID[prize.head] : null;
  const souls = won.reduce((n, w) => n + (list.find((p) => p.place === w.place)?.souls ?? 0), 0);
  const when = new Date(`${best.week}T12:00:00Z`).toLocaleDateString([], { month: 'long', day: 'numeric', timeZone: 'UTC' });
  sfx.relic();
  showOverlay('podium', `
    <div class="podium-medal">${prize.medal}</div>
    <h2 class="podium-title">${esc(prize.name)}</h2>
    <p class="sub">The ${heat ? 'Heat' : 'Endless'} week of ${esc(when)} is over. You placed <b>${ORDINAL[best.place]}</b> of ${best.total}.</p>
    ${head ? `<img class="hero-portrait" src="${heroPortrait(meta.hero, {}, [], 8, outfitFor(meta.hero).look, prize.head)}" alt="Your hero wearing the ${esc(head.name)}" width="96" height="96" />` : ''}
    <ul class="podium-rewards">
      ${head ? `<li>🎩 <b>${esc(head.name)}</b>: exclusive headwear for any hero, in the Wardrobe</li>` : ''}
      ${heat && best.place === 1 ? '<li>📜 <b>Heatbearer</b>: a new title for your name</li>' : ''}
      <li>💀 <b>+${souls} Souls</b></li>
      <li>${heat ? '🔥' : '♾️'} A new week has begun. Defend your place.</li>
    </ul>
    ${head ? '<button class="btn primary" id="wear">Wear it now</button>' : ''}
    <button class="btn ${head ? '' : 'primary'}" id="back">Continue</button>`);
  on('#wear', () => {
    if (!head) return;
    equipOutfit(meta.hero, 'head', prize.head);
    toast(`Your ${HERO_BY_ID[meta.hero].name} wears the ${head.name}`);
    back();
  });
  on('#back', back);
}

/** Android players in a browser go to the Play Store once the app is public there. */
function playBanner(): boolean {
  return playOffer(PORTAL) && /android/i.test(navigator.userAgent);
}

/** The slim "install" bar across the top of the title (see bannerDue in install.ts for when). */
function installBannerHtml(today: number): string {
  if (PORTAL || !bannerDue(Boolean(installMode()) || playBanner(), save.totals.runs, today)) return '';
  const go = playBanner()
    ? `<a class="ib-go" id="install-banner-go" href="${PLAY_URL}" target="_blank" rel="noopener">Get it</a>`
    : `<button class="ib-go" id="install-banner-go">${installMode() === 'ios' ? 'Show me' : 'Install'}</button>`;
  return `<div class="install-banner" id="install-banner" role="region" aria-label="Install the app">
      <img class="ib-icon" src="./icons/icon-192.png" alt="" width="36" height="36" />
      <span class="ib-text">${playBanner() ? '<b>Now on Google Play</b><small>Free, keeps your progress</small>' : '<b>Install the app</b><small>Play from your home screen</small>'}</span>
      ${go}
      <button class="ib-x" id="install-banner-x" aria-label="Not now">✕</button>
    </div>`;
}

function wireInstallBanner() {
  const bar = overlay.querySelector<HTMLElement>('#install-banner');
  if (!bar) return;
  const close = () => {
    bar.classList.add('gone');
    window.setTimeout(() => bar.remove(), 250);
  };
  on('#install-banner-x', () => {
    snoozeBanner();
    close();
  });
  bar.querySelector('#install-banner-go')?.addEventListener('click', () => {
    if (playBanner()) {
      // (the Play Store opens in a new tab; nothing here can tell whether they installed)
      snoozeBanner();
      return close();
    }
    if (installMode() === 'ios') {
      // Safari can't say whether they added it, so ask again in two weeks at most.
      snoozeBanner();
      return showInstallHelp(showTitle);
    }
    void promptInstall().then((ok) => {
      if (ok) {
        bannerDone();
        toast('Installed! Find One More Crypt on your home screen.');
      } else snoozeBanner();
      if (screen === 'title') showTitle();
    });
  });
}

/** Safari can't prompt, so show how to add the game to the home screen by hand. */
function showInstallHelp(back: () => void) {
  showOverlay('install', `
    <h2>Install the app</h2>
    <p class="sub">Play One More Crypt from your home screen, full screen, like any other app.</p>
    <ol class="install-steps">
      <li>Tap the <b>Share</b> button <span aria-hidden="true">⬆️</span> in Safari's toolbar.</li>
      <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
      <li>Tap <b>Add</b>. The crypt is now on your home screen.</li>
    </ol>
    <button class="btn primary" id="back">Got it</button>`);
  on('#back', back);
}

/** Near the top of the title: yesterday's Daily as a short film, once it has been made. */
// ---------- the beanie giveaway ----------
// A card high on the title while it's open (then the winner's name until the claim deadline),
// a page on how to enter, and a line on the Daily's results. Entries are counted on the server.

let giveaway: GiveawayState | null = null;

function giveawayOn(): boolean {
  return ONLINE && !PORTAL && giveawayPhase() === 'open';
}

function giveawayCardHtml(): string {
  if (!ONLINE || PORTAL) return '';
  const phase = giveawayPhase();
  if (phase === 'soon' || phase === 'over') return '';
  return `<button class="giveaway-card" id="giveaway" type="button">
      <img src="./giveaway/beanie.jpg" alt="" width="52" height="56" />
      <span><b id="giveaway-head">${giveawayHead(phase, giveaway)}</b><small id="giveaway-sub">${giveawaySub(phase, giveaway)}</small></span>
      <i class="giveaway-go" aria-hidden="true">▶</i>
    </button>`;
}

function giveawayHead(phase: string, g: GiveawayState | null): string {
  if (g?.won) return 'You won the beanie!';
  if (phase === 'open') return 'Win the beanie';
  return g?.winner ? 'Beanie giveaway' : 'Giveaway closed';
}

function giveawaySub(phase: string, g: GiveawayState | null): string {
  if (g?.won) return 'Tap to claim it by January 8';
  if (phase === 'open') return g?.entered ? `Entries: ${g.entries} · ends Dec 24` : 'Free giveaway · ends Dec 24 · tap to enter';
  if (g?.winner) return `Won by <span class="no-tr">${esc(g.winner)}</span>`;
  return 'The winner is drawn on December 25';
}

function wireGiveawayCard() {
  const card = overlay.querySelector<HTMLButtonElement>('#giveaway');
  if (!card) return;
  card.addEventListener('click', () => showGiveaway(showTitle));
  void refreshGiveaway().then(() => {
    if (!card.isConnected) return;
    const phase = giveawayPhase();
    card.querySelector('#giveaway-head')!.innerHTML = giveawayHead(phase, giveaway);
    card.querySelector('#giveaway-sub')!.innerHTML = giveawaySub(phase, giveaway);
    card.classList.toggle('won', Boolean(giveaway?.won));
  });
}

async function refreshGiveaway(): Promise<GiveawayState | null> {
  try {
    const g = readGiveawayState(await giveawayState(GIVEAWAY_ID));
    if (g) giveaway = g;
  } catch {
    /* keep what we had */
  }
  return giveaway;
}

/** The line on the Daily's results: the entry it earned, or the way in. */
function giveawayResultHtml(): string {
  if (!giveawayOn() || !dailyCounts(dailyNumber())) return '';
  return giveaway?.entered
    ? `<button class="giveaway-line got" id="giveaway-result" type="button"><img src="./giveaway/beanie.jpg" alt="" width="26" height="28" /><span><b>+1 giveaway entry</b><small>See your entries for the beanie</small></span></button>`
    : `<button class="giveaway-line" id="giveaway-result" type="button"><img src="./giveaway/beanie.jpg" alt="" width="26" height="28" /><span><b>Win the beanie</b><small>Enter the free giveaway. Today's Daily counts.</small></span></button>`;
}

function showGiveaway(back: () => void) {
  const phase = giveawayPhase();
  const g = giveaway;
  const guest = !signedIn() || unclaimed();
  const open = phase === 'open';
  const yours = g?.entered
    ? `<div class="giveaway-tally">
        <small>Your entries</small>
        <b>${g.entries}</b>
        <span>1 for entering · ${g.dailies} from Dailies · ${g.friends} from friends</span>
      </div>`
    : '';
  const enter = !open || g?.entered
    ? ''
    : guest
      ? `<p class="fine">Entries go on your account, so pick a name first. No email needed.</p>
        <button class="btn primary" id="giveaway-name">Pick a name to enter</button>`
      : `<label class="check giveaway-ok"><input type="checkbox" id="giveaway-ok" /> <span>I'm 13 or older (under 18, with a parent's or guardian's OK), and I live in a country the shop ships to.</span></label>
        <button class="btn primary" id="giveaway-enter" disabled>Enter the giveaway</button>`;
  const won = g?.won
    ? `<div class="giveaway-won">
        <b>You won!</b>
        <p>Claim your beanie by January 8: the link takes you to the shop, where you put in your address. It's free, shipping too.</p>
        ${g.claim ? `<a class="btn primary" href="${esc(g.claim)}" target="_blank" rel="noopener">Claim the beanie</a>` : '<p class="fine">Your claim link is on its way. Check back here soon.</p>'}
      </div>`
    : '';
  const after = !open && !g?.won
    ? g?.winner
      ? `<div class="giveaway-tally"><small>The winner</small><b class="no-tr">${esc(g.winner)}</b><span>Thanks to everyone who entered.</span></div>`
      : '<p class="sub giveaway-status">Entries are closed. The winner is drawn on December 25 and shown here.</p>'
    : '';
  showOverlay('giveaway', `
    <h2>Win the beanie</h2>
    <img class="giveaway-photo" src="./giveaway/beanie.jpg" alt="A black beanie with the One More Crypt logo embroidered on the front" width="240" height="258" />
    <p class="sub">A black embroidered One More Crypt beanie from the merch shop, sent free to one winner.</p>
    ${open ? '<p class="sub giveaway-when">Open until December 24, 11:59 PM Central. Drawn on December 25.</p>' : ''}
    ${won}${after}
    ${yours}
    ${open ? `<h3 class="giveaway-how">How to get entries</h3>
    <ul class="giveaway-ways">
      <li><b>1</b><span>Enter here</span></li>
      <li><b>+1</b><span>For each Daily you finish, December 14 to 24 (one a day)</span></li>
      <li><b>+1</b><span>For each new player you bring with your invite link, once they finish a run</span></li>
    </ul>` : ''}
    ${enter}
    ${open && ONLINE ? `<button class="btn" id="giveaway-invite">${pxi('friends')} Bring a friend<small>Each new player is another entry</small></button>` : ''}
    <p class="fine giveaway-rules">Free to enter. Buying merch doesn't add entries. One account per person. <a href="${GIVEAWAY_RULES_URL}" target="_blank" rel="noopener">Full rules and countries</a></p>
    <button class="btn" id="back">Back</button>`);
  const ok = overlay.querySelector<HTMLInputElement>('#giveaway-ok');
  const go = overlay.querySelector<HTMLButtonElement>('#giveaway-enter');
  ok?.addEventListener('change', () => {
    if (go) go.disabled = !ok.checked;
  });
  on('#giveaway-enter', async () => {
    if (!ok?.checked || !go) return;
    go.disabled = true;
    go.textContent = 'Entering…';
    try {
      const next = readGiveawayState(await enterGiveaway(GIVEAWAY_ID, true));
      if (next) giveaway = next;
      toast('You\'re in! Good luck.');
      showGiveaway(back);
    } catch (e) {
      toast((e as Error).message || 'Could not enter. Try again in a moment.');
      go.disabled = false;
      go.textContent = 'Enter the giveaway';
    }
  });
  on('#giveaway-name', () => showLogin(() => showGiveaway(back), 'claim'));
  on('#giveaway-invite', () => showInvite(() => showGiveaway(back)));
  on('#back', back);
  // the count on the page is what we last heard; check again in case it moved
  if (ONLINE) {
    const before = JSON.stringify(giveaway);
    void refreshGiveaway().then((now) => {
      if (screen === 'giveaway' && JSON.stringify(now) !== before) showGiveaway(back);
    });
  }
}

async function showRecapButton(today: number) {
  const r = await loadRecap();
  const slot = overlay.querySelector<HTMLElement>('#title-recap');
  if (!slot || !recapFresh(r, today)) return;
  slot.innerHTML = `<button class="recap-btn" id="title-recap-btn">${pxi('candle')}<span><b>${r.daily === today - 1 ? "Yesterday's" : 'Daily'} results</b><small>Daily #${r.daily} · ${r.runs} went down · deepest floor ${r.deepest.floor}</small></span><i class="recap-play" aria-hidden="true">▶</i></button>`;
  slot.hidden = false;
  // the film's YouTube Short, when it's been posted, plays in place of the site's copy
  const short = loadShort(r.daily);
  slot.querySelector('button')!.addEventListener('click', async () => showRecap(r, showTitle, await short));
}

/** The recap film (its YouTube Short when there is one), with the game's music paused while it plays. */
function showRecap(r: Recap, back: () => void, short: string | null = null) {
  const today = dailyNumber();
  const played = Boolean(save.daily[today]);
  const cut = recapCut(r);
  showOverlay('recap', `
    <h2>Daily #${r.daily}</h2>
    <p class="sub">${esc(r.date)} · ${r.runs} went down · deepest: <b>${esc(r.deepest.name)}</b>, floor ${r.deepest.floor}${r.streak ? ` · longest streak: <b>${esc(r.streak.name)}</b>, ${r.streak.days} days` : ''}</p>
    ${short
      ? `<iframe class="recap-video recap-short" src="${esc(shortEmbed(short))}" title="Daily #${r.daily} results" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>${PORTAL ? '' : `<a class="link-btn recap-yt" href="${esc(shortUrl(short))}" target="_blank" rel="noopener">▶ Watch on YouTube</a>`}`
      : `<video class="recap-video${cut.wide ? ' wide' : ''}" src="${esc(cut.src)}" poster="${esc(cut.poster)}" controls playsinline preload="auto"></video>`}
    <div class="row grid2">
      ${played ? `<button class="btn primary" id="recap-delve">${pxi('sword')} Delve deeper</button>` : `<button class="btn primary" id="recap-daily">${pxi('candle')} Play Daily #${today}</button>`}
      <button class="btn" id="back">Back</button>
    </div>
    ${played ? `<div class="delve-pop" id="delve-pop" role="dialog" aria-modal="true" aria-labelledby="delve-pop-title" hidden>
      <div class="delve-pop-card">
        <button type="button" class="delve-pop-x" id="delve-pop-x" aria-label="Close">✕</button>
        <h3 id="delve-pop-title">${pxi('sword')} Delve deeper</h3>
        <p class="sub">Today's Daily is done. These are as many tries as you like.</p>
        ${delveOptionsHtml()}
      </div>
    </div>` : ''}`);
  const video = overlay.querySelector<HTMLVideoElement>('video.recap-video');
  const frame = overlay.querySelector<HTMLIFrameElement>('iframe.recap-video');
  /** Stops the film: the site's copy pauses, the Short's player is emptied. */
  const stop = () => {
    video?.pause();
    if (frame) frame.src = 'about:blank';
  };
  const wasMuted = isMuted();
  setMuted(true);
  void video?.play().catch(() => {});
  const leave = (then: () => void) => () => {
    stop();
    setMuted(wasMuted);
    then();
  };
  on('#back', leave(back));
  on('#recap-daily', leave(() => withTutorialOffer(() => startRun('daily'))));
  const pop = overlay.querySelector<HTMLElement>('#delve-pop');
  if (!pop) return;
  const shut = () => {
    pop.hidden = true;
    overlay.querySelector<HTMLElement>('#recap-delve')?.focus();
  };
  on('#recap-delve', () => {
    pop.hidden = false;
    pop.querySelector<HTMLElement>('.btn')?.focus();
  });
  pop.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === pop || t.closest('#delve-pop-x')) return shut();
    // Picking a mode leaves the film: stop it and give the sound back before the mode opens.
    if (t.closest('.btn, .link-btn')) {
      stop();
      setMuted(wasMuted);
    }
  }, true);
  pop.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      shut();
    }
  });
  wireDelveOptions();
}

/** The sound button from the title screen, for screens where people stay a while. */
function muteChipHtml(): string {
  return `<button class="account-chip mute-chip" id="title-mute" aria-label="${isMuted() ? 'Sound off. Turn it on' : 'Sound on. Mute'}">${pxi(isMuted() ? 'mute' : 'sound')}</button>`;
}

/** The chips along the top of the title. `lead` sits alone at the left (the streak candle). */
function accountChip(lead = ''): string {
  const mute = lead + muteChipHtml()
    + `<button class="account-chip mute-chip news-chip" id="title-news" aria-label="What's new${newsUnread() ? `, ${newsUnread()} unread` : ''}">${pxi('scroll')}${newsUnread() ? '<i class="news-dot"></i>' : ''}</button>`
    + chatChipHtml()
    + (ONLINE ? `<button class="account-chip mute-chip" id="title-board" aria-label="Leaderboards">${pxi('trophy')}</button>` : '')
    + (PORTAL ? '' : `<a class="account-chip mute-chip discord-chip" id="title-discord" href="${DISCORD_URL}" target="_blank" rel="noopener" aria-label="Join the Discord">${pxi('discord')}</a>`)
    + `<button class="account-chip mute-chip" id="title-settings" aria-label="Settings">${pxi('gear')}</button>`
    + (PORTAL ? '' : `<button class="account-chip mute-chip kofi-chip ${calmMotion() ? 'still' : ''}" id="title-kofi" aria-label="Support One More Crypt"><span class="kofi-heart" aria-hidden="true">${pxi('heart')}</span></button>`)
    + (PORTAL ? '' : `<button class="account-chip mute-chip merch-chip" id="title-merch" aria-label="Merch shop">${pxi('shirt')}</button>`)
    // Install, up top beside the sound, wherever the browser can add the game to the home screen.
    + (installMode() ? `<button class="account-chip install-chip" id="install" aria-label="Install the app">📲 Install</button>` : '');
  const name = playerName();
  const title = titleName(meta.title);
  // While the account loads, an invisible copy of the name chip holds its place, so the row
  // doesn't wrap onto a second line (and push the whole title down) a moment later.
  if (ONLINE && !session.ready) return `<div class="account-row">${mute}${name ? `<span class="account-chip" style="visibility:hidden" aria-hidden="true">👤 ${esc(name)}${title ? ` <small>${esc(title)}</small>` : ''}</span>` : ''}</div>`;
  // A guest on the boards under a placeholder is nudged to pick a real name.
  if (unclaimed()) return `<div class="account-row">${mute}<button class="account-chip claim-chip" id="account">✍️ Claim your name</button></div>`;
  return `<div class="account-row">${mute}<button class="account-chip" id="account" aria-label="${name ? `${esc(name)}: your name, title and profile` : 'Sign in'}">👤 ${name ? styledName(name, myNameStyle()) : 'Sign in'}${name && title ? ` <small class="${titleFxClass(meta.title)}">${esc(title)}</small>` : ''}</button></div>`;
}

// ---------- the Hollow ----------

function enterHollow() {
  setMusicDepth(0);
  setMusicMood('crypt');
  showHollow(hollowHooks());
}

/** Someone else's isle, from their Hall. */
function visitIsle(name: string, isle: IsleState, back: () => void) {
  setMusicDepth(0);
  setMusicMood('crypt');
  showIsleVisit(hollowHooks(), name, isle, back);
}
onVisitIsle(visitIsle);

function hollowHooks(): HollowHooks {
  return {
    enter: enterPlace,
    describe: describePlace,
    visit: (name) => showPublicHall(name, enterHollow),
    epitaph: (id) => {
      sfx.relic();
      const got = readEpitaph(id, Object.keys(EPITAPHS).length);
      if (got) celebrate([got]);
    },
    menu: showTitle,
    ghosts: async () => {
      if (!ONLINE) return [];
      const board = await dailyBoard(dailyNumber(), null, 5);
      return board.rows.map((r) => r.name).filter((n) => n !== playerName());
    },
    storyOpen,
    npcPresent: (id) => npcPresent(id, storyState()),
    npcMarker: (id) => npcMarker(id, storyState()),
    questDoor: (n) => Boolean(QUEST_BY_N[doorQuest(n)]) && questStatus(QUEST_BY_N[doorQuest(n)], storyState()) === 'active',
    talk: talkTo,
    dungeon: dungeonDoor,
    enterDungeon: (n) => QUEST_BY_N[doorQuest(n)] && beginDungeon(QUEST_BY_N[doorQuest(n)]),
    gate: (n) => ['active', 'cleared', 'done'].includes(questStatus(QUEST_BY_N[n], storyState())),
    peace: () => meta.story.done.includes(25),
    areaOpen: (id) => (id === 'farm' ? graveShiftOpen() : id === 'mere' ? meta.story.done.includes(41) : id !== 'cloister' || meta.story.done.includes(21)),
    lore: (id) => LORE[id] ?? null,
    readLore: (id) => {
      if (readLore(id)) sfx.relic();
    },
    loreRead: (id) => meta.story.journal.includes(id),
    pet: () => storyOpen() && meta.pet === 'hound' && houndJoined(),
    quests: () => showQuests(),
    sound: (what) => {
      if (what === 'door') sfx.door();
      else if (what === 'crow') sfx.crow();
      else sfx.tread(what);
    },
    graveOpen: graveShiftOpen,
    graveShop: () => showGraveShop(enterHollow),
    graveRequests: () => showGraveRequests(enterHollow),
    graveFx: (what) => {
      if (what === 'harvest' || what === 'settle') sfx.relic();
      else if (what === 'hit') sfx.hit();
      else if (what === 'hurt') sfx.hurt();
      else if (what === 'kill') sfx.kill();
      else if (what === 'faint') sfx.death();
      else if (what === 'fail') sfx.bump();
      else sfx.step();
    },
    built: (what) => {
      if (what === 'place') sfx.relic();
      else if (what === 'pickup') sfx.step();
      else if (what === 'land') sfx.fuse();
      else sfx.bump();
    },
  };
}

function describePlace(place: HollowPlace): string {
  const today = dailyNumber();
  const resumable = savedRun();
  switch (place) {
    case 'daily':
      if (resumable?.mode === 'daily') {
        return resumable.dailyNo === today
          ? `Your Daily #${today} run waits on floor ${resumable.floor}. Continue it?`
          : `Yesterday's Daily #${resumable.dailyNo} waits on floor ${resumable.floor}. Finish it and it still counts, then today's crypt opens.`;
      }
      if (save.daily[today]) return `You've faced Daily #${today}: floor ${save.daily[today].floor}. The next crypt opens in ${formatCountdown(msUntilNextDaily())}.`;
      return `Daily #${today}. Today's hero: the ${HERO_BY_ID[dailyHero(today)].name}. One attempt, the same crypt for everyone.`;
    case 'endless':
      return resumable?.mode === 'endless'
        ? `Your Endless run waits on floor ${resumable.floor}. Continue it?`
        : 'Choose a hero and descend as deep as you can.';
    case 'forge':
      return 'Read the fusions you have discovered, and the ones still hidden.';
    case 'ossuary':
      return `Trade Souls for heroes and forbidden relics. You have ${meta.souls}.`;
    case 'hall':
      return 'Your trophies, statues, titles and looks.';
    case 'grimoire':
      return 'Relics, combos, fusions and achievements.';
    case 'wardrobe':
      return 'Dress your heroes in cloaks and headwear. Outfits show in runs and on the leaderboards.';
    case 'ranks':
      return 'Names carved in stone: the daily and endless leaderboards.';
  }
}

function enterPlace(place: HollowPlace) {
  sfx.stairs();
  const today = dailyNumber();
  const resumable = savedRun();
  if (place === 'daily') {
    if (resumable?.mode === 'daily') return resumeRun(resumable);
    if (save.daily[today]) {
      toast(`You've faced Daily #${today}. The next crypt opens in ${formatCountdown(msUntilNextDaily())}.`);
      return enterHollow();
    }
    return withTutorialOffer(() => startRun('daily'), enterHollow);
  }
  if (place === 'endless') {
    if (resumable?.mode === 'endless') return resumeRun(resumable);
    return withTutorialOffer(() => showHeroSelect(() => startRun('endless'), enterHollow), enterHollow);
  }
  if (place === 'forge') return showGrimoire(enterHollow, 'fusions');
  if (place === 'ossuary') return showOssuary(enterHollow);
  if (place === 'hall') return openHall(enterHollow);
  if (place === 'grimoire') return showGrimoire(enterHollow);
  if (place === 'wardrobe') return showWardrobe(enterHollow, meta.hero);
  if (ONLINE) return showLeaderboard(enterHollow);
  toast('The obelisk is silent. Leaderboards need an online connection.');
  enterHollow();
}

function openHall(back: () => void) {
  showHall(playerName(), back, 'trophies', () => {
    if (game) renderer.outfit = outfitFor(game.hero);
  });
}

// ---------- feedback ----------

const FEEDBACK_KINDS: [FeedbackKind, string][] = [
  ['bug', '🐞 Bug'],
  ['idea', '💡 Idea'],
  ['balance', '⚖️ Balance'],
  ['love', '❤️ Love it'],
  ['other', '💬 Other'],
];

/** Tell us what to fix or make: goes straight to the maker's inbox. */
function showFeedback(back: () => void, preset?: FeedbackKind, prompt?: string) {
  if (!ONLINE) {
    showOverlay('feedback', `
      <h2>💬 Feedback</h2>
      <p class="sub">We'd love to hear it. Tell us on Discord.</p>
      ${discordBtn}
      <button class="btn" id="back">Back</button>`);
    on('#back', back);
    return;
  }
  let kind: FeedbackKind | null = null;
  showOverlay('feedback', `
    <div class="account-row">${muteChipHtml()}</div>
    <h2>💬 Feedback</h2>
    <p class="sub">Found a bug, have an idea, or something feels off? Every message is read.</p>
    <div class="fb-kinds" role="radiogroup" aria-label="What kind of feedback">
      ${FEEDBACK_KINDS.map(([k, label]) => `<button class="fb-kind" data-kind="${k}" role="radio" aria-checked="false">${label}</button>`).join('')}
    </div>
    <form id="fb-form" class="form">
      <textarea name="message" id="fb-text" maxlength="1000" rows="6" placeholder="${esc(prompt ?? 'What happened, or what would make the game better?')}"></textarea>
      <p class="fine fb-count"><span id="fb-count">0</span>/1000${session.account?.name ? ` · sent as ${esc(session.account.name)}` : ''}</p>
      <button class="btn primary" type="submit" id="fb-send" disabled>Send feedback</button>
      <p class="form-status" role="status"></p>
    </form>
    <p class="fine">Rather chat? ${discordHtml}</p>
    <button class="btn" id="back">Back</button>`);
  const text = $('fb-text') as HTMLTextAreaElement;
  const send = $('fb-send') as HTMLButtonElement;
  const ready = () => (send.disabled = !kind || text.value.trim().length < 3);
  overlay.querySelectorAll<HTMLButtonElement>('.fb-kind').forEach((b) =>
    b.addEventListener('click', () => {
      kind = b.dataset.kind as FeedbackKind;
      overlay.querySelectorAll<HTMLButtonElement>('.fb-kind').forEach((o) => {
        o.classList.toggle('on', o === b);
        o.setAttribute('aria-checked', String(o === b));
      });
      ready();
      if (!text.value) text.focus();
    }),
  );
  if (preset) overlay.querySelector<HTMLButtonElement>(`.fb-kind[data-kind="${preset}"]`)?.click();
  text.addEventListener('input', () => {
    $('fb-count').textContent = String(text.value.length);
    ready();
  });
  onSubmit('#fb-form', async (form) => {
    if (!kind) return;
    send.disabled = true;
    formStatus(form, 'Sending…', true);
    try {
      await sendFeedback(kind, text.value.trim(), {
        screen: `${innerWidth}x${innerHeight}`,
        ua: navigator.userAgent.slice(0, 160),
        runs: save.totals.runs,
        bestEndless: save.bestEndless,
        story: meta.story.done.length,
      });
      showOverlay('feedback', `
        <h2>Thank you! 🕯️</h2>
        <p class="sub">Your feedback is on its way. It really does shape what gets fixed and built next.</p>
        <p class="fine">If the maker writes back, you'll see it on the title screen.</p>
        <p class="fine">Want to see what happens with it, or talk it over? ${discordHtml}</p>
        <button class="btn primary" id="back">Back</button>`);
      on('#back', back);
    } catch (e) {
      formStatus(form, (e as Error).message);
      ready();
    }
  });
  on('#back', back);
}

function showHelp(back: () => void) {
  const fromTitle = back === showTitle;
  showOverlay('help', `
    <h2>How to play</h2>
    ${fromTitle ? '<button class="btn primary" id="tutorial">▶ Play the tutorial<small>Learn by doing, about a minute</small></button>' : ''}
    ${howToHtml({ discord: DISCORD_URL, kofi: KOFI_URL })}
    <button class="btn primary" id="back">Back</button>
  `);
  save.seenHelp = true;
  writeSave(save);
  on('#back', back);
  on('#tutorial', () => startTutorial(showTitle, 'Back to the title'));
  startHowTo(overlay);
}

/** The stage at the top of a run's choice screens (see choice-scene.ts), and what each card shows on it. */
const SCENE = '<canvas class="choice-scene" aria-hidden="true"></canvas>';
const stage = () => (newLook() ? SCENE : '');
let scene: ChoiceScene | null = null;
let sceneFocus: (b: HTMLButtonElement) => SceneFocus = () => ({});
/** Where the relic just taken stood, so it flies from its plinth to the relic row. */
let plinth: { id: string; rect: DOMRect } | null = null;

function setScene(o: Omit<SceneOptions, 'zone' | 'hero'>, focus: (b: HTMLButtonElement) => SceneFocus = () => ({})) {
  const el = overlay.querySelector<HTMLCanvasElement>('.choice-scene');
  sceneFocus = focus;
  const fit = outfitFor(game.hero);
  scene = el && new ChoiceScene(el, { ...o, zone: game.mode === 'horde' ? hallLook(zoneLook(game.zone)) : zoneLook(game.zone), hero: heroSprite(game.hero, game.relics, game.relicLog, fit.look, liveHead(fit.head)).normal });
}

function showChoice() {
  if (game.phase !== 'choose' || !game.offer) return;
  sfx.relic();
  const offer = game.offer;
  const low = game.player.hp * 10 <= game.player.maxHp * 4;
  // Shown in alphabetical order, so the same picks are always in the same place. Each card
  // keeps its index in the offer, which is what the run log records.
  const dealt: { name: string; i: number; show: SceneItem; html: string }[] = [
    ...offer.relics.map((r, i) => {
      const have = game.own(r.id);
      return { name: r.name, i, show: { icon: `m:${r.id}`, color: RARITY_LIGHT[r.rarity] ?? RARITY_LIGHT.common }, html: `<button class="${r.rarity}" data-i="${i}">
        <span class="emoji">${relicIcon(r.id, r.emoji)}</span>
        <span><span class="name">${r.name}</span><span class="tag">${r.rarity.toUpperCase()}${pathTag(r)}${have ? ` · OWNED ×${have}` : ''}</span>
        <span class="desc">${relicText(r.desc(game.r(r.id) + 1))}</span>${pathNote(r)}${offer.doubles?.[i] ? '<span class="pair-note">✨ This one comes as two: you get both.</span>' : ''}</span>
      </button>` };
    }),
    ...offer.boons.map((id, k) => {
      const b = BOON_BY_ID[id];
      const have = game.boons[id];
      return { name: b.name, i: offer.relics.length + k, show: { icon: `b:${id}`, color: RARITY_LIGHT.boon }, html: `<button class="boon" data-i="${offer.relics.length + k}">
        <span class="emoji">${boonIcon(id, b.emoji)}</span>
        <span><span class="name">${b.name}</span><span class="tag">ABYSS BOON${have ? ` · TAKEN ×${have}` : ''}${b.max ? ` · MAX ${b.max}` : ''}</span>
        <span class="desc">${b.desc}</span></span>
      </button>` };
    }),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const cards = dealt.map((c) => c.html).join('');
  const surge = game.mode === 'horde' && game.config.surge;
  const canForge = surge && game.forgeOptions().length > 0;
  // Endless (not a challenge or a world-boss fight, which must stay even): pay Souls for a fresh set.
  const rerollable = game.canReroll() && !challenge && !raidRun && !tutorial && !raceOn();
  const price = rerollCost(game.rerolls);
  const rerollBtn = rerollable
    ? `<button class="btn reroll-btn" id="reroll" ${meta.souls >= price || deathTest() ? '' : 'disabled'}>🎲 Reroll these relics<small>💀 ${price.toLocaleString()} Souls · you have ${meta.souls.toLocaleString()} · the price doubles each time this run</small></button>`
    : '';
  showOverlay('choose', `
    ${stage()}
    <h2>${surge ? '⚡ Power surge!' : game.mode === 'horde' ? `Wave ${game.horde.wave} held` : `Floor ${game.floor} cleared`}</h2>
    <p class="sub">${surge ? 'The souls of the slain gather. Claim a relic' : 'Claim a relic from the dead'}<span class="keys-hint"> · ↑↓ to choose, Enter to take, 1-${offer.relics.length + offer.boons.length} to pick, R to rest${canForge ? ', F for the forge' : ''}, Y for your relics</span></p>
    <p class="choice-hp ${low ? 'low' : ''}">❤ ${game.player.hp}/${game.player.maxHp} HP${low && game.canRest() ? ' · Low on health. Resting may be the smart pick.' : ''}</p>
    ${omenOfferLine(game.config.omen)}
    ${pathsLine()}
    ${tutorial ? `<div class="coach-inline"><span>${TUTORIAL.length} / ${TUTORIAL.length} · Relics</span>${RELIC_COACH}</div>` : ''}
    <div class="offer">${cards}</div>
    ${rerollBtn}
    ${canForge ? '<button class="btn forge-pick" id="to-forge">🔥 Soul Forge instead<small>Fuse two relics you hold into something greater</small></button>' : ''}
    ${game.canRest() ? `<button class="btn ${low ? 'rest-urge' : ''}" id="rest">🔥 Rest instead<small>${restLabel(offer.restHeal)}</small></button>` : ''}
    ${yourRelicsBtn()}
  `);
  setScene(
    { kind: 'relics', items: dealt.map((c) => c.show), fire: game.canRest() ? (low ? 'high' : 'low') : undefined, surge, onPick: (at) => overlay.querySelectorAll('.offer button')[at] && selectChoice(choiceButtons().indexOf(overlay.querySelectorAll<HTMLButtonElement>('.offer button')[at])) },
    (b) => ({ item: dealt.findIndex((c) => String(c.i) === b.dataset.i) }),
  );
  on('#see-build', () => showBuild('build', showChoice));
  overlay.querySelector<HTMLButtonElement>('#reroll')?.addEventListener('click', (e) => {
    if (strayTap(e) || !game.canReroll()) return;
    // (the Death try-out is never saved, so it rerolls for free)
    if (!deathTest() && !spendSouls(price)) return;
    clockInput();
    game.reroll();
    saveRun();
    showChoice();
  });
  overlay.querySelectorAll<HTMLButtonElement>('.offer button').forEach((b) => {
    b.addEventListener('click', (e) => !strayTap(e) && pickRelic(Number(b.dataset.i)));
  });
  // Resting skips the relic, so a tap on it asks twice, unless health is low enough
  // that the screen is already suggesting it.
  let restArmed = 0;
  overlay.querySelector<HTMLButtonElement>('#rest')?.addEventListener('click', (e) => {
    if (strayTap(e)) return;
    if (low || !e.detail || performance.now() - restArmed < 3000) return pickRelic(-1);
    restArmed = performance.now();
    const btn = e.currentTarget as HTMLButtonElement;
    btn.classList.add('confirm');
    btn.innerHTML = `🔥 Tap again to rest<small>You'll skip the relic${game.player.hp >= game.player.maxHp ? '. You are already at full health' : ''}</small>`;
    window.setTimeout(() => {
      if (!btn.isConnected || performance.now() - restArmed < 2900) return;
      btn.classList.remove('confirm');
      btn.innerHTML = `🔥 Rest instead<small>${restLabel(offer.restHeal)}</small>`;
    }, 3000);
  });
  on('#to-forge', () => {
    game.hordeForge();
    hideOverlay();
    processEvents();
  });
  choiceButtons().forEach((b, k) => b.addEventListener('mousemove', () => k !== choiceIndex && selectChoice(k)));
  // A button focused earlier (e.g. mute) would otherwise also react to Enter/Space.
  (document.activeElement as HTMLElement | null)?.blur();
  choiceShownAt = performance.now();
  selectChoice(0);
}

function restLabel(heal: number) {
  const { hp, maxHp } = game.player;
  return hp >= maxHp ? `Already at full health (${hp}/${maxHp})` : `Heal ${Math.min(heal, maxHp - hp)} HP (${hp}/${maxHp})`;
}

/** A tap that lands in the first moments of a relic screen was meant for the board. */
function strayTap(e: MouseEvent) {
  return e.detail > 0 && performance.now() - choiceShownAt < 300;
}

// Keyboard selection on the relic screen: arrows/WASD move, Enter/Space confirm.
const CHOICE_NAV: Record<string, number> = {
  ArrowUp: -1, ArrowLeft: -1, w: -1, W: -1, a: -1, A: -1, k: -1, h: -1,
  ArrowDown: 1, ArrowRight: 1, s: 1, S: 1, d: 1, D: 1, j: 1, l: 1,
};
let choiceIndex = 0;
let choiceShownAt = 0;

/** Everything on a relic or forge screen the arrow keys step through, top to bottom. */
function choiceButtons(): HTMLButtonElement[] {
  return [...overlay.querySelectorAll<HTMLButtonElement>('#leave-top, .offer button:not(:disabled), #to-forge, #rest, #see-build')];
}

function selectChoice(i: number) {
  const buttons = choiceButtons();
  if (!buttons.length) return;
  choiceIndex = (i + buttons.length) % buttons.length;
  buttons.forEach((b, k) => b.classList.toggle('selected', k === choiceIndex));
  buttons[choiceIndex].scrollIntoView({ block: 'nearest' });
  scene?.look(sceneFocus(buttons[choiceIndex]));
}

function choiceKey(e: KeyboardEvent) {
  const nav = CHOICE_NAV[e.key];
  const confirm = e.key === 'Enter' || e.key === ' ';
  if (nav || confirm) e.preventDefault();
  // Ignore keys held over from walking onto the stairs, so a held key can't skip the choice.
  if (e.repeat || performance.now() - choiceShownAt < 250) return;
  if (nav) {
    selectChoice(choiceIndex + nav);
    sfx.step();
  } else if (confirm) {
    choiceButtons()[choiceIndex]?.click();
  } else if (e.key === 'f' || e.key === 'F') {
    overlay.querySelector<HTMLButtonElement>('#to-forge')?.click();
  } else if (e.key === 'y' || e.key === 'Y') {
    overlay.querySelector<HTMLButtonElement>('#see-build')?.click();
  } else if (e.key === 'Escape') {
    // Back out of the Horde's forge to the relics.
    if (game.feature?.kind === 'forge' && game.config.surge) resolveEvent(false);
  } else {
    if (!game.offer) return;
    // 1-4 take the cards as they're shown (A to Z), not in offer order.
    const n = Number(e.key);
    const cards = [...overlay.querySelectorAll<HTMLButtonElement>('.offer button[data-i]')];
    if (n >= 1 && n <= cards.length) cards[n - 1].click();
    else if (e.key === 'r' || e.key === 'R') pickRelic(-1);
  }
}

function showForge(): void {
  if (game.meltOffer) return showMeltOffer();
  const options = game.forgeOptions();
  const deep = game.floor >= ASCEND_FLOOR;
  const cards = options
    .map((f, i) => {
      const out = RELIC_BY_ID[f.id];
      const known = Boolean(meta.fusions[f.id]);
      const [a, b] = f.from.map((id) => RELIC_BY_ID[id]);
      const ascend = f.tier === 2;
      return `<button class="${ascend ? 'ascended' : 'fused'}" data-i="${i}">
        <span class="emoji">${known ? relicIcon(f.id, out.emoji) : ascend ? '✨' : '❔'}</span>
        <span><span class="name">${known ? out.name : ascend ? 'Unknown ascension' : 'Unknown fusion'}</span><span class="tag">${relicIcon(a.id, a.emoji)} ${esc(a.name)} + ${relicIcon(b.id, b.emoji)} ${esc(b.name)}</span>
        <span class="desc">${known ? relicText(out.desc(1)) : 'Fuse them to discover what they become.'}</span></span>
      </button>`;
    })
    .join('');
  showOverlay('event', `
    ${stage()}
    <h2>Soul Forge</h2>
    <p class="sub">${FEATURES.forge.text}</p>
    ${deep ? '<p class="fine ascend-note">✨ This deep, the forge burns white-hot: two fused relics can <b>ascend</b> into one.</p>' : ''}
    ${options.length
      ? '<p class="fine">Fusing uses up one of each relic. You can fuse once here.</p>'
      : game.config.deep
        ? '<p class="fine">Nothing you hold will fuse. Stoke the fire instead, and the forge gives you an Abyss boon.</p>'
        : '<p class="fine">None of your relics answer the forge. Fusions need two particular relics held together, like 🔥 Ember Brand and ⚡ Storm Rune.</p>'}
    ${game.config.surge ? '<button class="btn" id="leave-top">↩️ Back to the relics<small>Pick a relic instead</small></button>' : ''}
    <div class="offer event-offer">
      ${cards}
      ${!options.length && game.config.deep ? '<button class="fused" id="stoke"><span class="emoji">🔥</span><span><span class="name">Stoke the forge</span><span class="desc">Gain a random Abyss boon.</span></span></button>' : ''}
      ${game.canMelt() ? '<button class="cursed" id="to-melt"><span class="emoji">🫗</span><span><span class="name">Melt a relic</span><span class="desc">Give one relic you hold to the fire, and pick another of its kind (or none). Once a forge.</span></span></button>' : ''}
      <button class="rare" id="leave"><span class="emoji">${game.config.surge ? '↩️' : '🚶'}</span><span><span class="name">${game.config.surge ? 'Back to the relics' : FEATURES.forge.leave}</span></span></button>
    </div>
    ${yourRelicsBtn()}`);
  setScene({ kind: 'forge' }, (b) => {
    const f = b.dataset.i ? options[Number(b.dataset.i)] : null;
    return f ? { icons: f.from.map((id) => `m:${id}`), color: f.tier === 2 ? RARITY_LIGHT.ascended : RARITY_LIGHT.fused } : {};
  });
  on('#to-melt', showMeltPick);
  on('#leave-top', () => resolveEvent(false));
  on('#see-build', () => showBuild('build', showForge));
  overlay.querySelectorAll<HTMLButtonElement>('.offer button[data-i]').forEach((b) => b.addEventListener('click', () => forgePick(Number(b.dataset.i))));
  on('#stoke', () => resolveEvent(true));
  on('#leave', () => resolveEvent(false));
  (document.activeElement as HTMLElement | null)?.blur();
  choiceShownAt = performance.now();
  // Start on the first fusion, not the Back button above it.
  selectChoice(game.config.surge && options.length ? 1 : 0);
}

/** What melting a relic does to max HP, for its card on the melt screen. */
function meltHpNote(id: RelicId): string {
  if (id === 'heart') return 'You lose the 3 max HP it gave.';
  if (id === 'crown') return 'You get back the 3 max HP it cost.';
  if (id === 'glass') return 'You get back the max HP it cut.';
  if (id === 'lantern') return game.own('lantern') > 1 ? 'You lose its share of the max HP your lanterns grew.' : 'You lose the max HP it grew.';
  return '';
}

/** Pick the relic to melt at the Soul Forge. Melting can't be undone, so a card asks for a second tap. */
function showMeltPick(): void {
  if (!game.canMelt()) return showForge();
  const cards = game
    .meltOptions()
    .map((id, i) => {
      const r = RELIC_BY_ID[id];
      const have = game.own(id);
      const hp = meltHpNote(id);
      return { name: r.name, html: `<button class="${r.rarity}" data-m="${i}">
        <span class="emoji">${relicIcon(r.id, r.emoji)}</span>
        <span><span class="name">${r.name}</span><span class="tag">${r.rarity.toUpperCase()}${have > 1 ? ` · ×${have}, melts one` : ''}</span>
        <span class="desc">${relicText(r.desc(have))}${hp ? ` <b>${hp}</b>` : ''}</span></span>
      </button>` };
    })
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => c.html)
    .join('');
  showOverlay('event', `
    ${stage()}
    <h2>Melt a relic</h2>
    <p class="sub">The fire takes one relic for good, then offers you up to three of the same kind. You can keep none of them.</p>
    <button class="btn" id="leave-top">↩️ Back to the forge<small>Melt nothing</small></button>
    <div class="offer event-offer melt-offer">${cards}</div>
    ${yourRelicsBtn()}`);
  const meltable = game.meltOptions();
  setScene({ kind: 'forge' }, (b) => (b.dataset.m ? { icons: [`m:${meltable[Number(b.dataset.m)]}`], color: RARITY_LIGHT.cursed } : {}));
  on('#leave-top', showForge);
  on('#see-build', () => showBuild('build', showMeltPick));
  overlay.querySelectorAll<HTMLButtonElement>('.offer button[data-m]').forEach((b) =>
    b.addEventListener('click', (e) => {
      if (strayTap(e)) return;
      if (b.classList.contains('confirm')) return meltPick(Number(b.dataset.m));
      overlay.querySelectorAll('.offer .confirm').forEach((o) => o.classList.remove('confirm'));
      b.classList.add('confirm');
      b.querySelector('.tag')!.textContent = 'TAP AGAIN TO MELT';
    }),
  );
  (document.activeElement as HTMLElement | null)?.blur();
  choiceShownAt = performance.now();
  selectChoice(1);
}

function meltPick(i: number) {
  if (!game.canMelt()) return;
  clockInput();
  game.melt(i);
  hideOverlay();
  processEvents();
}

/** After a melt: one of up to three relics of the melted one's rarity, or nothing. */
function showMeltOffer(): void {
  const offer = game.meltOffer;
  if (!offer) return showForge();
  const cards = offer
    .map((r, i) => {
      const have = game.own(r.id);
      return `<button class="${r.rarity}" data-i="${i}">
        <span class="emoji">${relicIcon(r.id, r.emoji)}</span>
        <span><span class="name">${r.name}</span><span class="tag">${r.rarity.toUpperCase()}${pathTag(r)}${have ? ` · OWNED ×${have}` : ''}</span>
        <span class="desc">${relicText(r.desc(game.r(r.id) + 1))}</span>${pathNote(r)}</span>
      </button>`;
    })
    .join('');
  showOverlay('event', `
    ${stage()}
    <h2>From the ashes</h2>
    <p class="sub">Take one relic in its place, or keep nothing.</p>
    <div class="offer event-offer">
      ${cards}
      <button class="rare" id="keep-none"><span class="emoji">🚫</span><span><span class="name">Keep nothing</span><span class="desc">Walk on lighter.</span></span></button>
    </div>
    ${yourRelicsBtn()}`);
  setScene(
    { kind: 'relics', items: offer.map((r) => ({ icon: `m:${r.id}`, color: RARITY_LIGHT[r.rarity] ?? RARITY_LIGHT.common })), onPick: (at) => selectChoice(at) },
    (b) => (b.dataset.i ? { item: Number(b.dataset.i) } : {}),
  );
  on('#see-build', () => showBuild('build', showMeltOffer));
  overlay.querySelectorAll<HTMLButtonElement>('.offer button[data-i]').forEach((b) => b.addEventListener('click', (e) => !strayTap(e) && meltTake(Number(b.dataset.i))));
  on('#keep-none', () => meltTake(-1));
  (document.activeElement as HTMLElement | null)?.blur();
  choiceShownAt = performance.now();
  selectChoice(0);
}

function meltTake(i: number) {
  if (!game.meltOffer) return;
  clockInput();
  fromPlinth(i, game.meltOffer[i]?.id);
  game.takeMelt(i);
  hideOverlay();
  processEvents();
}

function forgePick(i: number) {
  if (game.phase !== 'event') return;
  clockInput();
  game.forge(i);
  hideOverlay();
  fusedReveal = null;
  // Any banner this earns (a feat, a combo) waits until the fusion and its card are done.
  holdCelebrations(true);
  processEvents();
  // (Set by processEvents; TypeScript can't see that through the call.)
  const reveal = fusedReveal as { id: FusedId; first: boolean } | null;
  if (reveal) showFused(reveal.id, reveal.first);
  else holdCelebrations(false);
}

/** True while the full-screen fusion plays; the hero can't move under it. */
let fusionPlaying = false;

/** Set while processing a fusion, so the reveal can follow. */
let fusedReveal: { id: FusedId; first: boolean } | null = null;

/** What the forge just made: its effect, what it was made from and what it counts as. */
function showFused(id: FusedId, first: boolean) {
  const def = RELIC_BY_ID[id];
  const f = FUSION_BY_ID[id];
  const [a, b] = f.from.map((r) => RELIC_BY_ID[r]);
  // What it counts as, one chip each, so a name never wraps away from its icon.
  const grants = Object.entries(f.grants)
    .map(([gid, n]) => `<span class="grant-chip">${relicIcon(gid, RELIC_BY_ID[gid as RelicId].emoji)} ${esc(RELIC_BY_ID[gid as RelicId].name)}${(n ?? 0) > 1 ? ` <b>×${n}</b>` : ''}</span>`)
    .join('');
  const ascended = def.rarity === 'ascended';
  // Hide the forge screen while the fusion plays over the whole page. As its light fades the
  // card comes up underneath and the new relic glides onto it.
  hideOverlay();
  fusionSound(ascended, IMPACT);
  fusionPlaying = true;
  let carded = false;
  const card = (fromFx: boolean) => {
    if (carded) return;
    carded = true;
    fusedCard(id, first, grants, fromFx);
  };
  playFusion({
    id, a: a.emoji, b: b.emoji, out: def.emoji, name: def.name, ascended,
    aImg: iconCanvas(`m:${a.id}`), bImg: iconCanvas(`m:${b.id}`), outImg: iconCanvas(`m:${id}`),
    onHandoff: () => card(true),
    target: () => (overlay.querySelector('.fused-emoji .ri') ?? overlay.querySelector('.fused-emoji'))?.getBoundingClientRect() ?? null,
    nameTarget: () => {
      // the name's own letters on the card, not the full-width line they sit in
      const el = overlay.querySelector<HTMLElement>('.fused-name span');
      if (!el) return null;
      const cs = getComputedStyle(el);
      return { rect: el.getBoundingClientRect(), size: parseFloat(cs.fontSize) || 28, color: cs.color };
    },
    onDone: () => {
      fusionPlaying = false;
      // (skipped with a tap, or no animation at all: the card simply appears)
      card(false);
      overlay.querySelector('.fused-reveal')?.classList.remove('handoff');
    },
  });
}

function fusedCard(id: FusedId, first: boolean, grants: string, fromFx = false) {
  const def = RELIC_BY_ID[id];
  const [a, b] = FUSION_BY_ID[id].from.map((r) => RELIC_BY_ID[r]);
  const ascended = def.rarity === 'ascended';
  // The card glows in the relic's own colour, so each fusion looks like itself.
  const tint = tintOf(iconCanvas(`m:${id}`), ascended ? '#f2c14e' : '#7fb4ff');
  showOverlay('fused', `
    <div class="fused-reveal ${ascended ? 'ascended' : ''} ${fromFx ? 'from-fx handoff' : ''}" style="--fx:${tint}">
      <div class="fused-stage">
        <canvas class="fused-glow" width="240" height="160" aria-hidden="true"></canvas>
        <div class="fused-emoji">${relicIcon(id, def.emoji)}</div>
      </div>
      ${first ? '<p class="fused-new">✨ New discovery</p>' : ''}
      <p class="fused-kind">${ascended ? 'Ascended relic' : 'Fused relic'}</p>
      <h2 class="fused-name"><span>${esc(def.name)}</span></h2>
      <div class="fused-recipe" role="img" aria-label="Forged from ${esc(a.name)} and ${esc(b.name)}">
        <span class="fr-a" title="${esc(a.name)}">${relicIcon(a.id, a.emoji)}</span><span class="fr-op">+</span><span class="fr-b" title="${esc(b.name)}">${relicIcon(b.id, b.emoji)}</span><span class="fr-op">=</span><span class="fr-out">${relicIcon(id, def.emoji)}</span>
      </div>
      <p class="fused-desc">${esc(relicText(def.desc(1)))}</p>
      <p class="fused-counts">Counts as</p>
      <div class="fused-grants">${grants}</div>
      <button class="btn primary" id="fused-ok">Continue</button>
    </div>`);
  const glow = overlay.querySelector<HTMLCanvasElement>('.fused-glow');
  if (glow) animateReveal(glow, ascended, tint);
  on('#fused-ok', () => {
    hideOverlay();
    updateHud();
    holdCelebrations(false);
  });
  overlay.querySelector<HTMLElement>('#fused-ok')?.focus();
}

function showEvent() {
  if (game.phase !== 'event' || !game.feature) return;
  if (game.feature.kind === 'forge') return showForge();
  const f = FEATURES[game.feature.kind];
  const can = game.canAcceptEvent();
  const kind = game.feature.kind;
  const note =
    kind === 'shrine' && !can
      ? 'You have too little life left to offer.'
      : game.outOfRelics() && kind === 'shrine'
        ? `No relics are left to find down here. The shrine gives ${game.config.lean ? 'an Abyss boon' : 'two Abyss boons'} instead.`
        : game.outOfRelics() && kind === 'chest'
          ? `No relics are left to find down here. It holds ${game.r('key') ? 'two Abyss boons, and your Skeleton Key opens it cleanly' : 'an Abyss boon'} instead.`
          : kind === 'chest' && game.config.omen === 'drywells'
            ? `Dry Wells: it holds ${game.r('key') ? 'three relics, and your Skeleton Key opens it cleanly' : 'two relics'}.`
          : kind === 'chest' && game.r('key')
            ? 'Your Skeleton Key opens it cleanly, and it holds two relics.'
            : '';
  showOverlay('event', `
    ${stage()}
    <h2>${f.name}</h2>
    <p class="sub">${f.text}</p>
    ${note ? `<p class="fine">${note}</p>` : ''}
    <div class="offer event-offer">
      <button class="common" id="accept" ${can ? '' : 'disabled'}><span class="emoji">${game.feature.kind === 'shrine' ? '🩸' : game.feature.kind === 'chest' ? '🧰' : '⛲'}</span><span><span class="name">${game.feature.kind === 'chest' && game.r('key') ? 'Unlock it' : f.accept}</span></span></button>
      <button class="rare" id="leave"><span class="emoji">🚶</span><span><span class="name">${f.leave}</span></span></button>
    </div>`);
  setScene({ kind, key: Boolean(game.r('key')) });
  // The chest opens (the shrine drinks, the fountain glows) before the run goes on.
  let taken = false;
  on('#accept', () => {
    if (taken || game.phase !== 'event') return;
    taken = true;
    if (!scene) return resolveEvent(true);
    overlay.querySelector('.panel')?.classList.add('taking');
    if (kind === 'chest') sfx.hit();
    else sfx.relic();
    scene.accept(() => overlay.querySelector('.taking') && resolveEvent(true));
  });
  on('#leave', () => !taken && resolveEvent(false));
  (document.activeElement as HTMLElement | null)?.blur();
  choiceShownAt = performance.now();
  selectChoice(can ? 0 : 1);
}

function resolveEvent(accept: boolean) {
  if (game.phase !== 'event') return;
  clockInput();
  game.resolveEvent(accept);
  hideOverlay();
  processEvents();
}

/** Remember where the relic being taken stands on its plinth. */
function fromPlinth(i: number, id?: string) {
  const b = overlay.querySelector<HTMLButtonElement>(`.offer [data-i="${i}"]`);
  const at = b && sceneFocus(b).item;
  const rect = at !== null && at !== undefined ? scene?.rect(at) : null;
  plinth = id && rect ? { id, rect } : null;
}

function pickRelic(i: number) {
  if (game.phase !== 'choose' || (i < 0 && !game.canRest())) return;
  clockInput();
  // Mark the pick, so it can fly up as the screen leaves.
  overlay.querySelector(i < 0 ? '#rest' : `.offer [data-i="${i}"]`)?.classList.add('picked');
  fromPlinth(i, game.offer?.relics[i]?.id);
  game.choose(i);
  hideOverlay();
  sfx.stairs();
  if (tutorial) return finishTutorial();
  processEvents();
}

function showPause() {
  if (!game || game.phase !== 'play' || !overlay.hidden || tutorial || fusionPlaying) return;
  const daily = game.mode === 'daily';
  const story = game.mode === 'story' && storyRun;
  const raidFight = game.mode === 'story' && raidRun;
  const hordeFight = game.mode === 'horde';
  showOverlay('pause', `
    <h2>Paused</h2>
    <p class="sub">${practice() ? `Practice · Daily #${game.dailyNo}` : daily ? `Daily #${game.dailyNo}` : story ? esc(story.quest.dungeon.name) : raidFight ? 'The Bell Tolls' : hordeFight ? `Horde #${game.dailyNo}` : 'Endless'} · ${hordeFight ? `Wave ${game.horde.wave}` : `Floor ${game.floor}`}</p>
    ${onlineCountHtml()}
    <button class="btn primary" id="resume">Resume</button>
    <button class="btn" id="help">How to play</button>
    <button class="btn" id="music">🎵 Music: ${isMusicEnabled() ? 'On' : 'Off'}</button>
    <div class="row grid2">
      <button class="btn" id="shake">📳 Screen shake: ${save.shakeOff ? 'Off' : 'On'}</button>
      <button class="btn" id="contrast">🔲 High contrast: ${save.highContrast ? 'On' : 'Off'}</button>
    </div>
    <button class="btn" id="bright">☀️ Brightness: ${brightLevel(save.brightness).name}</button>
    ${touchScreen() ? `<div class="row grid2">
      <button class="btn" id="pad-size">🎮 Arrow size: ${padSize().name}</button>
      <button class="btn" id="pad-side">↔️ Arrows: ${padSideName()}</button>
    </div>
    <button class="btn" id="pad-move">✋ Move the controls</button>` : ''}
    <button class="btn" id="abandon">${hordeFight ? 'End the run<small>Your score so far still counts</small>' : raidFight ? 'End the fight<small>Your damage so far still counts</small>' : practice() ? 'End practice<small>Your first try still stands</small>' : `Abandon run<small>${daily ? "Counts as today's attempt" : story ? 'Back to Gravesend' : 'Back to the title'}</small>`}</button>
  `);
  portalPlaying(false);
  on('#resume', () => {
    portalPlaying(true);
    hideOverlay();
  });
  on('#music', () => {
    setMusicEnabled(!isMusicEnabled());
    save.musicOff = !isMusicEnabled();
    writeSave(save);
    const btn = overlay.querySelector('#music');
    if (btn) btn.textContent = `🎵 Music: ${isMusicEnabled() ? 'On' : 'Off'}`;
  });
  on('#shake', () => {
    save.shakeOff = !save.shakeOff;
    writeSave(save);
    applyDisplay();
    const btn = overlay.querySelector('#shake');
    if (btn) btn.textContent = `📳 Screen shake: ${save.shakeOff ? 'Off' : 'On'}`;
  });
  on('#contrast', () => {
    save.highContrast = !save.highContrast;
    writeSave(save);
    applyDisplay();
    const btn = overlay.querySelector('#contrast');
    if (btn) btn.textContent = `🔲 High contrast: ${save.highContrast ? 'On' : 'Off'}`;
  });
  on('#bright', () => {
    stepBrightness();
    const btn = overlay.querySelector('#bright');
    if (btn) btn.textContent = `☀️ Brightness: ${brightLevel(save.brightness).name}`;
  });
  on('#pad-size', () => {
    stepPad('padSize');
    const btn = overlay.querySelector('#pad-size');
    if (btn) btn.textContent = `🎮 Arrow size: ${padSize().name}`;
  });
  on('#pad-side', () => {
    stepPad('padSide');
    const btn = overlay.querySelector('#pad-side');
    if (btn) btn.textContent = `↔️ Arrows: ${padSideName()}`;
  });
  on('#pad-move', () => showPadEditor(() => {
    hideOverlay();
    showPause();
  }, true));
  on('#help', () => {
    hideOverlay();
    showHelp(() => {
      hideOverlay();
      showPause();
    });
  });
  on('#abandon', () => {
    if (raidFight) return finishRaid(false);
    if (hordeFight) {
      game.phase = 'dead';
      return finishHorde();
    }
    if (practice()) return leavePractice();
    clearRun();
    if (daily) {
      game.phase = 'dead';
      finishRun(true);
    } else if (story) {
      storyRun = null;
      hideOverlay();
      newGame('endless');
      enterHollow();
    } else {
      noteRun('endless', 'quit', game.floor);
      challenge = null;
      hideOverlay();
      newGame('endless');
      showTitle();
    }
  });
}

function showDeath(r: RunResult, best: boolean) {
  portalPlaying(false);
  if (best) portalHappy();
  const daily = game.mode === 'daily';
  const ch = daily ? null : lastChallenge;
  setMusicDepth(0);
  setMusicMood('fallen');
  // Guests are asked for a name when it means something: a personal best, or a challenge board.
  const guest = ONLINE && (!signedIn() || unclaimed());
  const askName = guest && (Boolean(ch) || lastPersonalBest);
  if (daily) tellAppPlayed(Math.max(0, ...Object.keys(save.daily).map(Number)));
  // (the Play app asks in a pop-up of its own, on the title)
  const remindAsk = ch || appReminders() ? '' : reminderAskHtml(r, daily);
  const claimText = ch ? 'Pick a name to post your run to the challenge board. No email needed.' : `${lastPersonalBest ? 'A new best! ' : ''}You're on ${daily ? "today's" : 'the'} board as ${unclaimed() ? esc(playerName()) : 'a guest'}. Type a name and your runs show under it. No email needed.`;
  // What this run earned, said once here instead of in banners over the result.
  const earned = lastReward
    ? [...lastReward.achievements.map((f) => `🏅 ${esc(f.name)}`), ...lastReward.unlocks.map((u) => `${u.icon} ${esc(u.title)}`)]
    : [];
  const seven = welcomeTrackHtml();
  // An Endless run saved online can be raced by its code (its seed).
  const raceable = ONLINE && !PORTAL && !ch && game.mode === 'endless' && signedIn() && r.floor >= 2;
  // The page, top to bottom: how it went, what it earned, the one thing to do next, then the
  // doors out. Everything else about the run folds away under "More from this run".
  showOverlay('death', `
    <div class="death-head">
      <img class="hero-portrait ${auraClass(outfitFor(game.hero).aura).cls}" style="${auraClass(outfitFor(game.hero).aura).style}" src="${heroPortrait(game.hero, game.relics, game.relicLog, 8, outfitFor(game.hero).look, outfitFor(game.hero).head)}" alt="Your hero's final form" width="64" height="64" />
      <div>
        <h2 class="dead">You have fallen</h2>
        <p class="sub">${lastLabel} · slain by ${r.killedBy}</p>
      </div>
    </div>
    <div class="big-stats">
      <div><b data-n="${r.floor}">${r.floor}</b>FLOOR</div>
      <div><b data-n="${r.kills}">${r.kills}</b>KILLS</div>
      <div><b data-n="${r.turns}">${r.turns}</b>TURNS</div>
      ${r.seconds ? `<div><b>${playTime(r.seconds)}</b>TIME</div>` : ''}
    </div>
    ${best ? '<p class="streak">New deepest descent!</p>' : ''}
    <div class="row ${!PORTAL && canMessage() ? 'grid3' : 'grid2'} share-row">
      ${!PORTAL && canMessage() ? `<a class="btn share-btn" id="text-result" href="${esc(messageHref(messageText(r, daily)))}">💬 Message</a>` : ''}
      <button class="btn share-btn" id="copy">📋 Copy result</button>
      ${PORTAL ? '' : '<button class="btn share-btn" id="share-img">📷 Share image</button>'}
    </div>
    ${ONLINE && !ch ? `<p class="rank-line ${daily ? 'daily-rank' : ''}" id="rank">${signedIn() ? 'Carving your name into the crypt…' : daily ? 'Counting the fallen…' : ''}</p>` : ''}
    ${fellHtml(r)}
    ${daily ? '' : ch ? '<button class="btn primary retry-btn" id="retry-challenge">↻ Retry<small>Same crypt, same hero</small></button>' : `<button class="btn primary retry-btn" id="again">↻ Retry<small>Straight back in as the ${esc(HERO_BY_ID[game.hero].name)}<span class="keys-hint"> · Enter or R</span></small></button>${remindAsk}`}
    ${lastReward ? `<div class="earned-box">
      <p class="earned-line"><b>+${lastReward.souls.toLocaleString()} Souls</b><span>💀 ${meta.souls.toLocaleString()} to spend</span></p>
      ${lastReward.level ? levelResultHtml(lastReward.level.before, lastReward.level.after) : ''}
      ${earned.length ? `<p class="earned-feats">${earned.slice(0, 3).map((e) => `<span>${e}</span>`).join('')}${earned.length > 3 ? `<span>+${earned.length - 3} more</span>` : ''}</p>` : ''}
      ${unlockHintHtml()}
    </div>` : ''}
    ${digHtml(lastDig, r.floor)}
    ${daily ? giveawayResultHtml() : ''}
    ${lastWelcome ? seven : ''}
    ${lastMidwinter ? midwinterTrackHtml() : ''}
    ${ch || remindAsk ? '' : tipMomentHtml(r, daily)}
    ${ch ? challengeResultHtml(r, ch) : ''}
    ${daily ? keepGoingHtml() : ''}
    <canvas class="depth-col" id="depth-col" role="img" aria-label="Floor ${r.floor}, ${esc(depthAt(r.floor).name)}"></canvas>
    ${daily ? `${tomorrowHtml()}${omenVoteHtml()}${remindAsk || reminderPromptHtml()}` : ''}
    ${askName ? claimInlineHtml(claimText) : ''}
    ${keepNameHtml()}
    ${ch ? (PORTAL ? '' : '<button class="btn" id="pass-challenge">' + pxi('letter') + ' Pass it on</button>') : ONLINE && !PORTAL ? '<button class="btn challenge-btn" id="challenge">' + pxi('sword') + ' Challenge a friend</button>' : ''}
    <div class="nav-row">
      ${ONLINE ? '<button class="btn" id="leaderboard">' + pxi('trophy') + '<span>Leaderboard</span></button>' : ''}
      <button class="btn" id="hall">${pxi('castle')}<span>Hall</span></button>
      <button class="btn" id="ossuary">${pxi('ossuary')}<span>Ossuary</span></button>
      <button class="btn" id="title">${pxi('menu')}<span>Title</span></button>
    </div>
    <details class="more-run" id="more-run">
      <summary>More from this run</summary>
      ${r.relics ? `<div class="strip relic-strip" style="font-size:18px">${game.relicLog.length ? [...new Set(game.relicLog)].map((id) => relicIcon(id, RELIC_BY_ID[id].emoji)).join('') : iconsFromEmoji(r.relics)}</div>` : ''}
      ${r.combos ? `<p class="combo-line">${esc(r.combos)}</p>` : ''}
      ${boonLine()}
      ${raceable ? `<p class="race-code-line">👻 Race code <b class="no-tr">${runRaceCode(game.seed)}</b><button class="btn mini" id="copy-race-code">Copy</button><small>Anyone can race this run's ghost: ⚔️ Race, then type the code.</small></p>` : ''}
      ${lastReward ? `<div class="souls-earned"><b>+${lastReward.souls} Souls</b><span>${lastReward.lines.map(([k, v]) => `${esc(k)} +${v}`).join(' · ')}</span></div>` : ''}
      ${earned.length > 3 ? `<p class="earned-feats">${earned.map((e) => `<span>${e}</span>`).join('')}</p>` : ''}
      ${lastWelcome ? '' : seven}
      ${nextGoalHtml()}
      ${trialHtml()}
      ${soulRankHtml()}
      ${daily ? `${ONLINE ? '<p class="podium-tease">🥇 Finish in the top 3 when the day ends to win exclusive headwear and Souls.</p>' : ''}` : remindAsk ? '' : reminderPromptHtml()}
      ${installNudgeHtml()}
      ${guest && !askName ? claimInlineHtml(claimText) : ''}
      ${discordBtn}
      ${ONLINE ? inviteButtonHtml() : ''}
      ${onlineCountHtml()}
      ${tipMomentFor === r ? '' : tipNoteHtml()}
      ${followXHtml}
    </details>
  `);
  // (opened once, it stays open when the screen is drawn again, as when coming back from the Hall)
  const more = overlay.querySelector<HTMLDetailsElement>('#more-run');
  if (more) {
    more.open = moreRunOpen;
    more.addEventListener('toggle', () => (moreRunOpen = more.open));
  }
  const backHere = () => showDeath(r, best);
  on('#leaderboard', () => showLeaderboard(backHere, daily ? 'today' : 'endless'));
  const afterJoin = () => {
    backHere();
    // Joining uploads the queued run; show where it landed.
    if (signedIn() && lastChallenge) {
      const c = lastChallenge;
      void postChallengeRun(c).then(() => fillChallengeBoard(c));
    } else if (signedIn()) {
      setRank('Carving your name into the crypt…');
      void syncNow()
        .then(() => rankLine(daily ? 'daily' : 'endless', game.dailyNo, r.floor))
        .then(setRank)
        .catch(() => setRank(''));
    }
  };
  wireClaimInline(afterJoin, () => showLogin(afterJoin, 'email'));
  wireKeepName();
  const beat = () => (daily ? lastBeat : null);
  on('#challenge', () => makeChallenge(r, backHere));
  on('#retry-challenge', () => ch && startChallenge(ch));
  on('#pass-challenge', () => ch && showChallengeShare(ch.code, `${ch.name} reached floor ${ch.floor}`, backHere, true));
  if (ch) void fillChallengeBoard(ch);
  animateResults();
  const depth = depthColumn(r, daily);
  on('#share-img', () => {
    const hero = HERO_BY_ID[game.hero].name.toUpperCase();
    void shareDepth(r, daily ? `DAILY #${game.dailyNo} · THE ${hero}` : `ENDLESS · THE ${hero}`, depth(), daily ? lastBeat : null);
  });
  on('#copy-race-code', async () => toast((await copyText(runRaceCode(game!.seed))) ? 'Race code copied' : 'Copy failed'));
  on('#copy', async () => toast((await copyText(shareText(r, lastLabel, beat()) + (PORTAL ? '' : '\n' + siteUrl()))) ? 'Copied!' : 'Copy failed'));
  on('#giveaway-result', () => showGiveaway(backHere));
  // After the Daily, Endless is a new choice (pick a hero); after Endless, Retry is straight back in.
  on('#again', () => (daily ? showHeroSelect(() => startRun('endless'), backHere) : quickRestart()));
  on('#goods-open', () => showGoods(backHere));
  wireDig();
  wireOmenVote();
  if (daily) wireHordeButton();
  on('#practice', startPractice);
  on('#keep-night', () => (nightIntroSeen() ? showNightShift(showTitle) : showNightIntro()));
  if (daily) showEndlessRecord();
  // A moment after the Daily's results land, one ask at most: bring a friend (every third Daily),
  // or else help test the Android app (where that makes sense).
  if (daily) noteDailyForInvite(dailyNumber());
  const freeHero = daily && lastReward ? freeHeroDue(nextUnlock(), HEROES.filter((h) => h.cost > 0 && heroUnlocked(h.id)).length, dailyNumber()) : null;
  if (freeHero) {
    // Enough Souls for a first hero, and none freed yet: that comes before any other ask.
    const shownAt = overlayShownAt;
    window.setTimeout(() => {
      if (screen === 'death' && overlayShownAt === shownAt) openFreeHero(freeHero, backHere);
    }, 1800);
  } else if (daily && ONLINE && inviteAskDue(PORTAL, dailyNumber()) && !testerAskDue(PORTAL, save.totals.runs)) {
    const shownAt = overlayShownAt;
    window.setTimeout(() => {
      if (screen === 'death' && overlayShownAt === shownAt) openInviteAsk(r.floor, () => screen === 'death' && !overlay.hidden, dailyNumber());
    }, 1800);
  } else if (daily && testerAskDue(PORTAL, save.totals.runs)) {
    const shownAt = overlayShownAt;
    window.setTimeout(() => {
      if (screen === 'death' && overlayShownAt === shownAt) showTesterAsk(() => screen === 'death' && !overlay.hidden);
    }, 1800);
  }
  on('#ossuary', () => showOssuary(backHere));
  on('#unlock-hint', () => showOssuary(backHere));
  on('#hall', () => openHall(backHere));
  on('#tip-support', () => showSupport(backHere));
  on('#invite', () => showInvite(backHere));
  on('#title', () => {
    newGame('endless');
    showTitle();
  });
  on('#remind', async () => {
    const btn = $('remind') as HTMLButtonElement;
    btn.disabled = true;
    const on = appReminders()
      ? '<p class="fine reminder-on">🔔 Reminders on: 8 AM when a new crypt opens, and 7 PM if you haven\'t played. Change them in Settings.</p>'
      : '<p class="fine reminder-on">🔔 Reminders on: 8 AM when a new crypt opens, 7 PM if you haven\'t played, when a rival passes you, and when someone @mentions you in the chat. Change them in your profile.</p>';
    try {
      if (!signedIn() && !appReminders()) {
        // Ask while we still have the tap, then make the account the reminders belong to.
        if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notifications are blocked. Allow them for this site in your browser settings.');
        return showLogin(() => {
          backHere();
          if (!signedIn()) return;
          void syncNow().catch(() => undefined);
          void enableReminders()
            .then(() => {
              const b = document.getElementById('remind');
              if (b) b.outerHTML = on;
              document.getElementById('remind-later')?.remove();
              toast('🔔 Reminders on');
            })
            .catch((e) => toast((e as Error).message));
        }, 'claim');
      }
      await enableReminders();
      btn.outerHTML = on;
      document.getElementById('remind-later')?.remove();
    } catch (e) {
      btn.disabled = false;
      toast((e as Error).message);
    }
  });
  on('#remind-install', () => showInstallHelp(backHere));
  on('#remind-later', () => {
    noteRemindAskDismissed();
    document.querySelector('.remind-ask')?.remove();
  });
  on('#remind-email', async () => {
    const btn = $('remind-email') as HTMLButtonElement;
    btn.disabled = true;
    try {
      await setEmailReminder(true, timeZone());
      noteEmailReminder(true);
      document.getElementById('remind-later')?.remove();
      btn.outerHTML = `<p class="fine reminder-on">📧 We'll email ${esc(session.account?.email ?? 'you')} at 8 AM when a new crypt opens. Turn it off in your profile or from any email.</p>`;
    } catch (e) {
      btn.disabled = false;
      toast((e as Error).message);
    }
  });
  on('#install-nudge', () => {
    if (installMode() === 'ios') return showInstallHelp(backHere);
    void promptInstall().then((ok) => {
      if (ok) toast('Installed! Find One More Crypt on your home screen.');
      backHere();
    });
  });
  tickCountdowns();
}

// ---------- how deep you went ----------

/** The run whose column has already played its drop (so coming back to the results doesn't replay it). */
let depthShown: RunResult | null = null;
/** Today's deepest run on the board for this mode, once fetched (and when). */
let todayDeepest: { key: string; floor: number; at: number } | null = null;

/** Today's deepest on a board, fetched at most every few minutes; `then` gets the floor. */
function fetchDeepest(key: string, load: () => Promise<{ rows: { floor: number }[] }>, then: (floor: number) => void) {
  if (!ONLINE || (todayDeepest?.key === key && Date.now() - todayDeepest.at < 3 * 60_000)) return;
  void load()
    .then((b) => {
      const floor = b.rows[0]?.floor ?? 0;
      todayDeepest = { key, floor: Math.max(floor, todayDeepest?.key === key ? todayDeepest.floor : 0), at: Date.now() };
      then(todayDeepest.floor);
    })
    .catch(() => undefined);
}

/** The title screen's column: today's Daily once it's done, or else your deepest descent. Empty before a first run. */
function titleDepthHtml(done: RunResult | undefined): string {
  const floor = done ? done.floor : deepestFloor();
  if (floor < 1) return '';
  const d = depthAt(floor);
  return `<details class="title-depth">
    <summary class="t-row"><span class="t-row-icon">${pxi('stairs')}</span><span class="t-row-text"><b>${done ? "Today's descent" : 'Your deepest descent'}</b><small>Floor ${floor} · ${esc(d.name)}</small></span><i class="t-row-go" aria-hidden="true">›</i></summary>
    <canvas class="depth-col" id="title-depth" role="img" aria-label="Floor ${floor}, ${esc(d.name)}"></canvas>
  </details>`;
}

function drawTitleDepth(done: RunResult | undefined, today: number): (() => ColumnRun) | null {
  const cv = document.getElementById('title-depth') as HTMLCanvasElement | null;
  if (!cv) return null;
  const hero = done ? dailyHero(today) : meta.hero;
  const fit = outfitFor(hero);
  const key = `daily:${today}`;
  let run: ColumnRun = {
    floor: done ? done.floor : deepestFloor(),
    best: done ? save.totals.bestDaily : undefined,
    deepest: todayDeepest?.key === key ? todayDeepest.floor : undefined,
    hero: heroSprite(hero, {}, [], fit.look, fit.head),
    reaper: sprites().reaper.normal,
    theme: theme().id,
  };
  const update = showColumn(cv, run, false);
  fetchDeepest(key, () => dailyBoard(today, null, 1), (floor) => {
    run = { ...run, deepest: floor };
    update({ deepest: floor });
  });
  return () => run;
}

/** The results screen's cross-section: the hero falls to where they died, beside your best and today's deepest. Returns the run as drawn. */
function depthColumn(r: RunResult, daily: boolean): () => ColumnRun {
  const fit = outfitFor(game.hero);
  let run: ColumnRun = {
    floor: r.floor,
    best: daily ? save.totals.bestDaily : save.bestEndless,
    hero: heroSprite(game.hero, game.relics, game.relicLog, fit.look, fit.head),
    reaper: sprites().reaper.normal,
    theme: theme().id,
  };
  const cv = document.getElementById('depth-col') as HTMLCanvasElement | null;
  if (!cv) return () => run;
  const key = daily ? `daily:${game.dailyNo}` : `endless:${dailyNumber()}`;
  if (todayDeepest?.key === key) run.deepest = todayDeepest.floor;
  // (it sits below the fold: the fall plays once it scrolls into view)
  let update = showColumn(cv, run, false);
  if (depthShown !== r && !calmMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((seen) => {
      if (!seen.some((e) => e.isIntersecting)) return;
      io.disconnect();
      depthShown = r;
      update = showColumn(cv, run, true);
    }, { threshold: 0.5 });
    io.observe(cv);
  }
  const dailyNo = game.dailyNo;
  fetchDeepest(key, () => (daily ? dailyBoard(dailyNo, null, 1) : endlessBoard(null, 1, 'day')), (floor) => {
    run = { ...run, deepest: Math.max(floor, r.floor) };
    update({ deepest: run.deepest });
  });
  return () => run;
}

/** Share the run as a picture: the column and the numbers, through the phone's share sheet or as a download. */
async function shareDepth(r: RunResult, kicker: string, run: ColumnRun, beat: number | null) {
  await document.fonts?.ready;
  const card = shareCard({
    ...run,
    kicker,
    stats: [`${r.kills} KILLS`, r.seconds ? playTime(r.seconds) : '', `SLAIN BY ${r.killedBy.toUpperCase()}`].filter(Boolean).join(' · '),
    beat,
    site: 'ONEMORECRYPT.COM',
  });
  const blob = await new Promise<Blob | null>((done) => card.toBlob(done, 'image/png'));
  if (!blob) return toast('Could not make the picture');
  const file = new File([blob], `one-more-crypt-floor-${r.floor}.png`, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: `Floor ${r.floor} · ${depthAt(r.floor).name} · One More Crypt\n${siteUrl()}` });
    } catch {
      /* closed the share sheet */
    }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Picture saved');
}

/** No word about the tip jar until a player has finished this many runs. */
const TIP_AFTER_RUNS = 5;

/** Now and then after a run (the 6th, then every 10th), a quiet thank-you with the tip jar. Never for patrons. */
function tipNoteHtml(): string {
  const runs = runsPlayed();
  if (meta.patron || PORTAL || runs <= TIP_AFTER_RUNS || runs % 10 !== 6) return '';
  return `<p class="fine tip-note">Thanks for playing. One More Crypt is free with no ads; if you're enjoying it, a <a href="${KOFI_URL}" target="_blank" rel="noopener">❤️ tip on Ko-fi</a> keeps the crypt open.</p>`;
}

// A word about the tip jar at a happy moment: a new personal best, or a Daily streak reaching a
// milestone. At most once every few days, never in a player's first five runs, never for patrons.
// (The run count already includes the run that just ended.)
const TIP_ASKED_KEY = 'omc:tip-asked';
const TIP_EVERY_DAYS = 5;
const STREAK_MOMENTS = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365];
let tipMomentFor: RunResult | null = null;

function tipMomentHtml(r: RunResult, daily: boolean): string {
  if (meta.patron || PORTAL || runsPlayed() <= TIP_AFTER_RUNS) return '';
  const today = dailyNumber();
  if (tipMomentFor !== r) {
    // (decided once per run, so coming back to this screen shows the same thing)
    let asked = 0;
    try {
      asked = Number(localStorage.getItem(TIP_ASKED_KEY)) || 0;
    } catch {
      // no storage: ask as if never asked
    }
    if (asked && today - asked < TIP_EVERY_DAYS) return '';
    const streak = daily ? streakStats(save, today).current : 0;
    if (!lastPersonalBest && !STREAK_MOMENTS.includes(streak)) return '';
    tipMomentFor = r;
    try {
      localStorage.setItem(TIP_ASKED_KEY, String(today));
    } catch {
      // ignore
    }
  }
  const streak = daily ? streakStats(save, today).current : 0;
  const cheer = lastPersonalBest ? 'Your best run yet!' : `${streak} days in a row!`;
  return `<div class="tip-moment"><p><b>${cheer}</b> <span>One More Crypt is free, with no ads. If it made your day, supporters keep the crypt open.</span></p><button class="btn" id="tip-support">${pxi('heart')} Keep the crypt open<small>See what supporters get</small></button></div>`;
}

// ---------- challenge links ----------
// Any Endless run becomes a link; friends play the exact same crypt and hero (the run's
// seed and header) and race its board. Challenge runs never touch the Endless leaderboard.

/** Did this result beat the challenge: deeper, or as deep with more kills, or fewer turns. */
function beats(r: { floor: number; kills: number; turns: number }, c: Challenge): boolean {
  return r.floor !== c.floor ? r.floor > c.floor : r.kills !== c.kills ? r.kills > c.kills : r.turns < c.turns;
}

const challengeUrl = (code: string) => `${siteUrl()}?c=${code}&ref=challenge`;

/** A challenge code from the page's link (?c=CODE), tidied out of the address bar. */
function challengeFromLink(): string | null {
  try {
    const u = new URL(location.href);
    const code = (u.searchParams.get('c') ?? '').toUpperCase();
    if (!u.searchParams.has('c')) return null;
    u.searchParams.delete('c');
    history.replaceState(history.state, '', u.toString());
    return /^[A-HJ-NP-Z2-9]{6}$/.test(code) ? code : null;
  } catch {
    return null;
  }
}

function challengeHero(c: Challenge): HeroId {
  return Game.parseLog(c.head).config.hero;
}

/** Someone's challenge, opened from a link: who, how deep, and the board so far. */
function openChallenge(code: string, back: () => void) {
  showOverlay('challenge', `<h2>${pxi('sword')} A challenge</h2><p class="sub">Opening the crypt…</p>`);
  // (today's Daily seed too, to tell a challenge on today's crypt)
  const todaySeed = knownDailySeed(dailyNumber(), ONLINE) ?? fetchDailySeed(dailyNumber());
  void Promise.all([getChallenge(code), todaySeed])
    .then(([c, daySeed]) => {
      if (screen !== 'challenge') return;
      if (!c) {
        showOverlay('challenge', `<h2>${pxi('sword')} A challenge</h2><p class="sub">That challenge doesn't exist. The link may be mistyped.</p><button class="btn primary" id="back">Back</button>`);
        on('#back', back);
        return;
      }
      // A challenge on today's Daily crypt would let you scout it first, so the Daily comes first.
      const today = dailyNumber();
      if (daySeed !== null && Number(c.seed) === daySeed && !save.daily[today]) {
        showOverlay('challenge', `
          <h2>${pxi('sword')} ${esc(c.name)} challenges you</h2>
          <p class="sub"><b>${esc(c.name)}</b> reached <b>floor ${c.floor}</b> in today's Daily crypt.</p>
          <p class="fine">Play your own Daily #${today} first, then open this link again to take them on.</p>
          <button class="btn primary" id="play-daily">Play Daily #${today}</button>
          <button class="btn" id="back">Not now</button>`);
        on('#play-daily', () => {
          const resumable = savedRun();
          if (resumable?.mode === 'daily') resumeRun(resumable);
          else withTutorialOffer(enterDaily);
        });
        on('#back', back);
        return;
      }
      const hero = challengeHero(c);
      const unfinished = savedRun();
      showOverlay('challenge', `
        <h2>${pxi('sword')} ${esc(c.name)} challenges you</h2>
        <img class="hero-portrait" src="${heroPortrait(hero, {}, [], 8)}" alt="" width="96" height="96" />
        <p class="sub"><b>${esc(c.name)}</b> reached <b>floor ${c.floor}</b> (${c.kills} kills) as the ${esc(HERO_BY_ID[hero].name)}.</p>
        <p class="fine">Same crypt, same hero, same relics on offer. Can you go deeper?${heroUnlocked(hero) ? '' : ` You'll borrow the ${esc(HERO_BY_ID[hero].name)} for this run.`}</p>
        <ol class="challenge-board" id="challenge-board"><li class="fine">Loading the board…</li></ol>
        <button class="btn primary" id="accept">${pxi('sword')} Accept the challenge<small>${c.players ? `${c.players} ${c.players === 1 ? 'player has' : 'players have'} tried` : 'Be the first to try'}</small></button>
        ${unfinished ? `<p class="fine">This replaces your unfinished run on floor ${unfinished.floor}.</p>` : ''}
        <button class="btn" id="back">Not now</button>`);
      on('#accept', () => startChallenge(c));
      on('#back', back);
      void fillChallengeBoard(c);
    })
    .catch((e) => {
      showOverlay('challenge', `<h2>${pxi('sword')} A challenge</h2><p class="sub">${esc((e as Error).message)}</p><button class="btn primary" id="back">Back</button>`);
      on('#back', back);
    });
}

function startChallenge(c: Challenge) {
  unlockAudio();
  void pingActivity(true);
  const { config } = Game.parseLog(c.head);
  challenge = c;
  showGame(new Game('endless', Number(c.seed), 0, config));
  noteRun('endless', 'start');
  startClock();
  saveRun();
  setMusicDepth(game.floor, game.zone.def.key);
  setMusicMood(game.isBossFloor() ? 'boss' : 'crypt');
  hideOverlay();
  sfx.stairs();
  renderer.banner(`BEAT FLOOR ${c.floor}`, '#f2c14e');
}

/** Post a finished challenge run to its board (signed-in players). True once it's there. */
async function postChallengeRun(c: Challenge): Promise<boolean> {
  if (!ONLINE || !signedIn() || !lastResult) return false;
  try {
    await submitChallengeRun(c.code, { floor: lastResult.floor, kills: lastResult.kills, turns: lastResult.turns, log: game.header() + game.log });
    return true;
  } catch (e) {
    toast((e as Error).message);
    return false;
  }
}

function challengeResultHtml(r: RunResult, c: Challenge): string {
  const won = beats(r, c);
  const gap = Math.abs(r.floor - c.floor);
  const line = won
    ? gap
      ? `You beat <b>${esc(c.name)}</b> by ${gap} floor${gap === 1 ? '' : 's'}!`
      : `You beat <b>${esc(c.name)}</b> on the same floor!`
    : gap
      ? `<b>${esc(c.name)}</b> still leads by ${gap} floor${gap === 1 ? '' : 's'}.`
      : `<b>${esc(c.name)}</b> edges it on the same floor.`;
  return `<div class="challenge-box ${won ? 'won' : ''}">${pxi('sword')} ${line}<small>Floor ${r.floor} vs ${c.floor}</small></div>
    <ol class="challenge-board" id="challenge-board"><li class="fine">Loading the board…</li></ol>`;
}

/** Fill the challenge board on whatever screen shows one. */
async function fillChallengeBoard(c: Challenge) {
  let rows: ChallengeRow[] = [];
  try {
    rows = await challengeBoard(c.code);
  } catch {
    rows = [];
  }
  const el = document.getElementById('challenge-board');
  if (!el) return;
  const me = session.account?.id;
  el.innerHTML = rows.length
    ? rows
        .slice(0, 10)
        .map(
          (row) => `<li class="${row.user_id === me ? 'me' : ''}"><span>${row.rank <= 3 ? ['🥇', '🥈', '🥉'][row.rank - 1] : `#${row.rank}`}</span>
            <span class="who"><span data-pname="${esc(row.name)}">${esc(row.name)}</span>${levelBadgeHtml(row.earned)}${row.creator ? ' <em class="title-tag">challenger</em>' : ''}</span>
            <span class="fl">F${row.floor}<small>${row.kills} kills</small></span></li>`,
        )
        .join('')
    : '<li class="fine">No board yet.</li>';
  paintBoardNames(el);
}

/** Make a challenge from the run just finished, then share it. */
function makeChallenge(r: RunResult, back: () => void) {
  if (!signedIn() || unclaimed()) {
    toast('Claim a name first, so your friends know who challenged them.');
    showLogin(back);
    return;
  }
  const btn = document.getElementById('challenge') as HTMLButtonElement | null;
  if (btn) btn.disabled = true;
  void createChallenge({ seed: game.seed, head: game.header(), floor: r.floor, kills: r.kills, turns: r.turns, log: game.log })
    .then((code) => showChallengeShare(code, `floor ${r.floor} as the ${HERO_BY_ID[game.hero].name}`, back))
    .catch((e) => {
      if (btn) btn.disabled = false;
      toast((e as Error).message);
    });
}

/** Share a challenge link: the phone's share sheet, copy, or X. */
function showChallengeShare(code: string, line: string, back: () => void, passing = false) {
  const url = challengeUrl(code);
  const text = passing
    ? `⚔️ ${line} in One More Crypt. Same crypt, same hero: can you beat it?`
    : `⚔️ I reached ${line} in One More Crypt. Same crypt, same hero: can you beat me?`;
  const native = typeof navigator.share === 'function';
  showOverlay('challenge-share', `
    <h2>${pxi('sword')} ${passing ? 'Pass it on' : 'Your challenge'}</h2>
    <p class="sub">Send this link. Whoever opens it plays the exact same crypt.</p>
    <input class="challenge-link" readonly value="${esc(url)}" aria-label="Challenge link" />
    ${native ? '<button class="btn primary" id="native-share">📤 Share</button>' : ''}
    <button class="btn ${native ? '' : 'primary'}" id="copy-link">🔗 Copy link</button>
    <p class="fine">You'll hear about it here when someone beats you.</p>
    <button class="btn" id="back">Back</button>`);
  on('#native-share', () => void navigator.share({ title: 'One More Crypt challenge', text, url }).catch(() => undefined));
  on('#copy-link', async () => toast((await copyText(`${text}\n${url}`)) ? 'Link copied!' : 'Copy failed'));
  on('#back', back);
}

let challengeNewsChecked = false;

/** Once a visit: who beat your challenges since you last looked. */
function checkChallengeNews() {
  if (challengeNewsChecked || !ONLINE || !signedIn()) return;
  challengeNewsChecked = true;
  const since = meta.challengeSeen || new Date(Date.now() - 7 * 86_400_000).toISOString();
  void challengeNews(since).then((rows) => {
    if (!rows.length) return;
    const first = rows[0];
    toast(
      rows.length === 1
        ? `⚔️ ${first.name} beat your challenge: floor ${first.floor} vs your ${first.my_floor}.`
        : `⚔️ ${rows.length} players beat your challenges, led by ${first.name} on floor ${first.floor}.`,
    );
    noteChallengeSeen(rows[0].at);
  });
}

/** After the daily: a look at tomorrow's crypt, to come back for. */
/**
 * The goal you're closest to, for one more run: the next depth feat, the hero's next mastery
 * rank, the nearest Bestiary milestone or the next Daily total, whichever is proportionally
 * nearest, with what it brings.
 */
function nextGoalHtml(): string {
  type Goal = { left: number; of: number; text: string; prize: string };
  const goals: Goal[] = [];
  const prizeFor = (feat: string) => {
    const c = featCosmetics([feat])[0];
    return c ? `${c.icon} ${c.title}` : `🏅 ${ACHIEVEMENT_BY_ID[feat]?.name ?? ''}`;
  };
  // depth
  const deepest = Math.max(meta.deepest ?? 0, ...Object.values(meta.best).map((b) => b?.floor ?? 0));
  const depth = ([[5, 'floor5'], [10, 'floor10'], [15, 'floor15'], [20, 'floor20'], [30, 'floor30'], [50, 'floor50']] as const).find(([n, id]) => !meta.achievements[id] && deepest < n);
  if (depth) goals.push({ left: depth[0] - deepest, of: depth[0], text: `Reach floor ${depth[0]}`, prize: prizeFor(depth[1]) });
  // mastery with this hero
  const souls = meta.heroStats[game.hero]?.souls ?? 0;
  const rank = masteryRank(souls);
  if (rank < MASTERY_SOULS.length) {
    const need = MASTERY_SOULS[rank];
    goals.push({ left: need - souls, of: need - (MASTERY_SOULS[rank - 1] ?? 0), text: `${(need - souls).toLocaleString()} more Souls as the ${HERO_BY_ID[game.hero].name}`, prize: rank + 1 === 3 ? '🧥 their mastery cloak' : rank + 1 === MASTERY_SOULS.length ? `👑 the title Master ${HERO_BY_ID[game.hero].name}` : `⭐ mastery rank ${rank + 1}` });
  }
  // the nearest Bestiary milestone among foes you've met
  for (const k of BESTIARY_KINDS) {
    const kills = meta.bestiary[k] ?? 0;
    const tier = bestiaryTiers(k).find((n) => n > kills);
    if (!kills || !tier) continue;
    goals.push({ left: tier - kills, of: tier, text: `Slay ${tier - kills} more ${beastPlural(k)}`, prize: '📜 a Bestiary milestone and Souls' });
  }
  // Dailies played in all
  const total = DAILY_TOTALS.find(([n, id]) => !meta.achievements[id] && (meta.dailyTotal ?? 0) < n);
  if (total) goals.push({ left: total[0] - (meta.dailyTotal ?? 0), of: total[0], text: `Play ${total[0] - (meta.dailyTotal ?? 0)} more Dailies`, prize: prizeFor(total[1]) });
  const best = goals.sort((a, b) => a.left / a.of - b.left / b.of)[0];
  return best ? `<p class="next-goal">🎯 <b>Next:</b> ${esc(best.text)} for ${esc(best.prize)}</p>` : '';
}

/** The vote on tomorrow's omen on its own, from the title once today's Daily is done. */
function showBallot(back: () => void) {
  showOverlay('omen', `
    ${omenVoteHtml()}
    <button class="btn" id="back">Back</button>`);
  wireOmenVote();
  on('#back', back);
}

/** Straight after the Daily ends: the vote on tomorrow's omen, and from there on to the results. */
function showFallenVote(r: RunResult, uploaded: Promise<unknown>, results: () => void) {
  portalPlaying(false);
  setMusicDepth(0);
  setMusicMood('fallen');
  showOverlay('omen', `
    <h2 class="dead">You have fallen</h2>
    <p class="sub">${lastLabel} · slain by ${r.killedBy}</p>
    ${omenVoteHtml()}
    <button class="btn" id="to-results" data-top-back>See your results</button>`);
  // (a tap that lands as the screen comes up was meant for the board)
  const shownAt = overlayShownAt;
  overlay.querySelector('.panel')!.addEventListener('click', (e) => {
    if ((e as MouseEvent).detail > 0 && performance.now() - shownAt < 600) e.stopPropagation();
  }, true);
  wireOmenVote(overlay, uploaded, () => overlay.querySelector('#to-results')?.classList.add('primary'));
  on('#to-results', results);
}

function tomorrowHtml(): string {
  const next = dailyNumber() + 1;
  const hero = dailyHero(next);
  const o = outfitFor(hero);
  return `<div class="tomorrow">
      <img src="${heroPortrait(hero, {}, [], 4, o.look, o.head)}" alt="" width="48" height="48" />
      <div><b>Tomorrow: Daily #${next}</b><span>The ${esc(HERO_BY_ID[hero].name)} descends. Opens in <span class="countdown">--:--:--</span></span>${streakShortHtml()}</div>
    </div>`;
}

/** What the streak earns next: a streak helm, else a Grave Ward. */
function streakGoal(current: number): string {
  const next = STREAK_HELMS.find(([n]) => n > meta.streak.best);
  return next ? `${next[0] - current} more for the ${esc(next[2])}` : current < WARD_EVERY ? `${WARD_EVERY - current} more for a Grave Ward` : 'keep it burning';
}

/**
 * The streak candle in the title's top-left corner: a small flame that grows with the streak and
 * the days in a row. Tapping it opens what today asks of it, the Grave Wards ready and the next
 * reward. Nothing for someone who has never played a Daily.
 */
function streakChipHtml(today: number): string {
  const v = flameView(streakStats(save, today), today);
  if (!v) return '';
  const wards = v.state === 'out'
    ? ''
    : v.wards
      ? `<span class="sf-wards">${v.wards > 3 ? `🛡️×${v.wards}` : '🛡️'.repeat(v.wards)} ${v.wards === 1 ? 'Grave Ward ready' : 'Grave Wards ready'}: each covers one missed day</span>`
      : `<span class="sf-wards none">🛡️ A Grave Ward in ${v.wardIn} ${v.wardIn === 1 ? 'day' : 'days'}: it covers one missed day</span>`;
  const goal = v.state === 'out' ? '' : `<span class="sf-goal">${streakGoal(v.days)}</span>`;
  const label = v.state === 'out' ? 'No streak' : `${v.days}-day streak`;
  return `<details class="streak-chip-wrap" id="streak-chip">
      <summary class="account-chip streak-chip ${v.state} tier-${v.tier}" aria-label="${label}. ${esc(v.line)}">
        <canvas id="streak-flame" width="20" height="30" aria-hidden="true"></canvas><b>${v.days}</b>
      </summary>
      <div class="streak-pop" role="status">
        <b class="sf-days">${label}</b>
        <span class="sf-line">${v.line}</span>
        ${goal}
        ${wards}
      </div>
    </details>`;
}

/** The streak in one line, for the Tomorrow card: where it stands and what coming back earns. */
function streakShortHtml(): string {
  const { current } = streakStats(save, dailyNumber());
  const goal = streakGoal(current);
  return `<span class="tomorrow-streak">🕯️ ${current <= 1 ? 'Day 1 of your streak' : `${current}-day streak`} · ${goal}</span>`;
}

/** After the daily: the streak, and how far off the next streak helm is. */
/** The Abyss boons a deep run gathered, if any. */
function boonLine(): string {
  const taken = (Object.entries(game.boons) as [keyof typeof game.boons, number][]).filter(([, n]) => n > 0);
  return taken.length ? `<p class="combo-line">Abyss boons: ${taken.map(([id, n]) => `${boonIcon(id, BOON_BY_ID[id].emoji)}×${n}`).join(' ')}</p>` : '';
}

/** Seven Nights on the results screen: the seven gifts, today's marked, and what tomorrow brings. */
function welcomeTrackHtml(): string {
  const w = meta.welcome;
  if (!lastWelcome && w.claimed >= WELCOME.length) return '';
  const slots = WELCOME.map((r, i) => {
    const day = i + 1;
    const state = day <= w.claimed ? (lastWelcome?.day === day ? 'today' : 'got') : day === w.claimed + 1 ? 'next' : '';
    return `<span class="wn-slot ${state}" title="Day ${day}: ${esc(welcomeLabel(r).name)}"><i>${day <= w.claimed ? '✓' : welcomeLabel(r).icon}</i><small>${day}</small></span>`;
  }).join('');
  const next = welcomeNext();
  const waiting = welcomeWaiting(dailyNumber());
  const line = waiting
    ? `Finish a run today to claim day ${waiting.day}: <b>${esc(welcomeLabel(waiting.reward).name)}</b>.`
    : next
      ? `Come back tomorrow for day ${next.day}: <b>${esc(welcomeLabel(next.reward).name)}</b>.`
      : 'All seven nights claimed. The crown and title are yours.';
  const head = lastWelcome ? `🎁 Seven Nights · day ${lastWelcome.day} claimed: ${esc(welcomeLabel(lastWelcome.reward).name)}` : '🎁 Seven Nights';
  return `<div class="welcome-track"><b>${head}</b><div class="wn-slots">${slots}</div><p>${line}</p></div>`;
}

/** The Twelve Gifts of Midwinter: twelve slots, today's opened (or waiting), and what's next. */
/** A gift as it really looks: your hero in the cloak, the headwear or the aura, or the Souls. */
function giftArt(r: (typeof MIDWINTER_GIFTS)[number]): string {
  const hero = meta.hero as HeroId;
  const img = (look: string, head: string, glow = { cls: '', style: '' }) =>
    `<img class="wn-art ${glow.cls}" style="${glow.style}" src="${heroPortrait(hero, {}, [], 2, look, head)}" alt="" width="32" height="32" />`;
  if ('look' in r) return img(r.look, '');
  if ('head' in r) return img('', r.head);
  if ('aura' in r) return img('', '', auraClass(r.aura));
  if ('souls' in r) return `<i class="wn-souls">${pxi('skull')}<em>${r.souls}</em></i>`;
  return `<i>${midwinterLabel(r).icon}</i>`;
}

function midwinterTrackHtml(): string {
  const opened = midwinterOpened();
  const slots = MIDWINTER_GIFTS.map((r, i) => {
    const n = i + 1;
    const state = n <= opened ? (lastMidwinter?.n === n ? 'today' : 'got') : n === opened + 1 ? 'next' : '';
    const got = n <= opened ? '<b class="wn-got" aria-label="Opened">✓</b>' : '';
    return `<span class="wn-slot gift ${state}" title="Gift ${n}: ${esc(midwinterLabel(r).name)}">${giftArt(r)}${got}<small>${n}</small></span>`;
  }).join('');
  const waiting = midwinterWaiting(dailyNumber());
  const next = opened < MIDWINTER_GIFTS.length ? MIDWINTER_GIFTS[opened] : null;
  const line = waiting
    ? `Finish any run today to open gift ${waiting.n}: <b>${esc(midwinterLabel(waiting.reward).name)}</b>.`
    : next
      ? `Come back tomorrow for gift ${opened + 1}: <b>${esc(midwinterLabel(next).name)}</b>.`
      : 'All twelve gifts opened. The Twelfth Crown and the title are yours.';
  const head = lastMidwinter ? `❄️ The Twelve Gifts · gift ${lastMidwinter.n} opened: ${esc(midwinterLabel(lastMidwinter.reward).name)}` : '❄️ The Twelve Gifts of Midwinter';
  return `<div class="welcome-track midwinter-track"><b>${head}</b><div class="wn-slots twelve">${slots}</div><p>${line}</p></div>`;
}

/** Free your first hero, over the Daily's results (see free-hero.ts). */
function openFreeHero(id: HeroId, back: () => void) {
  const o = outfitFor(id);
  showFreeHero({
    hero: id,
    souls: meta.souls,
    portrait: heroPortrait(id, {}, [], 8, o.look, o.head),
    dailyNo: dailyNumber(),
    buy: () => buyHero(id),
    play: () => {
      meta.hero = id;
      saveMeta();
      startRun('endless');
    },
    done: (freed) => {
      if (!freed || screen !== 'death') return;
      // The results still show the Souls from before: bring them up to date.
      document.querySelectorAll('.earned-line span').forEach((el) => (el.textContent = `💀 ${meta.souls.toLocaleString()} to spend`));
      const hint = document.getElementById('unlock-hint');
      if (hint) {
        hint.outerHTML = unlockHintHtml();
        on('#unlock-hint', () => showOssuary(back));
      }
    },
    stillHere: () => screen === 'death' && !overlay.hidden,
    sound: () => sfx.relic(),
    calm: calmMotion(),
  });
}

/** Under the Souls a run earned: what they can buy next in the Ossuary, a tap away. */
function unlockHintHtml(): string {
  const next = nextUnlock();
  if (!next) return '';
  const hero = next.kind === 'hero' ? HERO_BY_ID[next.id as HeroId] : null;
  const name = hero ? `the ${hero.name}` : RELIC_BY_ID[next.id as RelicId].name;
  // Say what they'd get: what the hero does, or that the relic joins what Endless can offer.
  const what = hero ? `: ${hero.pitch ?? hero.perk}` : ', a relic your Endless runs can find';
  const verb = hero ? 'free' : 'unlock';
  const line = next.ready
    ? `🔓 You can ${verb} <b>${esc(name)}</b> now${esc(what)}.`
    : `🔒 <b>${(next.cost - meta.souls).toLocaleString()} more Souls</b> to ${verb} <b>${esc(name)}</b>${esc(what)}.`;
  return `<button type="button" class="unlock-hint${next.ready ? ' ready' : ''}" id="unlock-hint">${line} <span class="unlock-go">Ossuary →</span></button>`;
}

/** The Midwinter card on the title: today's gift, and Act III. */
function midwinterCardHtml(): string {
  if (!MIDWINTER) return '';
  const opened = midwinterOpened();
  const waiting = midwinterWaiting(dailyNumber());
  const gift = waiting
    ? `Gift ${waiting.n} of 12 waiting: finish any run`
    : opened >= MIDWINTER_GIFTS.length ? 'All twelve gifts opened' : `${opened}/12 gifts · next one tomorrow`;
  return titleRow('midwinter', pxi('snowflake'), 'Midwinter', gift, waiting ? '<span class="new-tag">GIFT</span>' : '', '#9fd8ff');
}

/** Midwinter: the Twelve Gifts in full, and the way into Act III. */
function showMidwinter(back: () => void) {
  showOverlay('midwinter', `
    <p class="news-tag">❄️ Until January 6</p>
    <h2>${pxi('snowflake')} Midwinter</h2>
    <p class="sub">Snow on Gravesend for the first time in four hundred years. Every crypt is dressed for the season.</p>
    ${midwinterTrackHtml()}
    <p class="fine">One gift for each day you finish a run while Midwinter lasts, in any mode. Miss a day and the next gift simply waits. The cloaks, headwear and aura are yours to keep.</p>
    ${act3Open() ? `<button class="btn act2-btn act3-btn story-btn" id="mw-act3">${pxi('book')} Act III: The Long Night<small>${meta.story.done.includes(25) ? 'Something is knocking under the kettle' : 'Finish Act II to begin'}</small></button>` : ''}
    <button class="btn" id="mw-ossuary">🏛️ Midwinter in the Ossuary<small>Winter cloaks, headwear and Hall pieces, this season only</small></button>
    <button class="btn" id="back">Back</button>`);
  on('#mw-act3', () => showActThree(() => showMidwinter(back)));
  on('#mw-ossuary', () => showOssuary(() => showMidwinter(back)));
  on('#back', back);
}

/** Seven Nights on the title screen: a gift waiting today, or tomorrow's. */
/** Soul Surge weekend: double Souls, on the title screen while it's on. */
function surgeHtml(): string {
  return soulSurge(centralDate()) ? '<div class="surge">⚡ <b>Soul Surge weekend:</b> double Souls from every run, in every mode, until Sunday midnight.</div>' : '';
}

/** Everyone together this month, toward the Banner of the Many. */
async function fillTogether() {
  const month = centralDate().slice(0, 7);
  const kills = await communityKills(`${month}-01`).catch(() => null);
  const el = document.getElementById('together');
  if (kills === null || !el) return;
  const pct = Math.min(100, (kills / COMMUNITY_GOAL) * 100);
  const reached = kills >= COMMUNITY_GOAL;
  // Reached, and you played this month: the banner is yours.
  if (reached && meta.playedMonths?.includes(month)) {
    const won = grantFeats(['together']);
    if (won.length) {
      celebrate(won);
      celebrateNotes(featCosmetics(won.map((a) => a.id)));
    }
  }
  el.innerHTML = `🌍 <b>Everyone together this month:</b> ${kills.toLocaleString()} / ${COMMUNITY_GOAL.toLocaleString()} foes slain${reached ? ' · reached! Everyone who played this month gets the Banner of the Many.' : ' · reach it and everyone who played this month gets the Banner of the Many for their Hall.'}<span class="together-bar"><span style="width:${pct}%"></span></span>`;
  el.hidden = false;
}

/** Your rival: today's Daily and deepest descent, theirs against yours. */
async function fillRival(today: number) {
  const name = meta.rival;
  const el = document.getElementById('rival-line');
  if (!name || !el) return;
  try {
    const [board, hall] = await Promise.all([dailyBoard(today, null, 500).catch(() => null), loadHall(name).catch(() => null)]);
    const theirs = board?.rows.find((r) => r.name === name)?.floor;
    const mine = save.daily[today]?.floor;
    const deepest = (m: Record<string, unknown> | undefined) => Math.max(0, ...Object.values((m?.best as Record<string, { floor?: number }>) ?? {}).map((b) => Number(b?.floor) || 0));
    const theirDeep = deepest(hall?.meta);
    const myDeep = Math.max(meta.deepest ?? 0, ...Object.values(meta.best).map((b) => b?.floor ?? 0));
    const daily = theirs ? `today's Daily floor ${theirs} (you: ${mine ?? 'not yet'})` : `hasn't played today's Daily${mine ? ` (you: floor ${mine})` : ''}`;
    el.innerHTML = `🎯 <b>Rival ${esc(name)}:</b> ${daily} · deepest ${theirDeep} (you: ${myDeep})`;
    el.hidden = false;
  } catch {
    // Best effort.
  }
}

/** The Weekly Trial, on the title screen and after a run. */
function trialHtml(): string {
  const t = weekTrial();
  const s = meta.trial;
  const done = Boolean(s && s.week === weekStart() && s.done);
  return `<div class="trial ${done ? 'done' : ''}">${pxi('sword')} <b>Weekly Trial:</b> ${esc(t.text)}. ${done ? '✅ Done! New trial on Monday.' : `${trialProgressText(t, s)} · ${TRIAL_SOULS} Souls`}</div>`;
}

function welcomeTitleHtml(): string {
  const waiting = welcomeWaiting(dailyNumber());
  if (waiting) return `<div class="welcome-title">🎁 <b>Day ${waiting.day} gift waiting:</b> ${esc(welcomeLabel(waiting.reward).name)}. Finish any run to claim it.</div>`;
  const next = welcomeNext();
  if (next && meta.welcome.claimed > 0) return `<div class="welcome-title quiet">🎁 Tomorrow: day ${next.day} of Seven Nights, ${esc(welcomeLabel(next.reward).name)}</div>`;
  return '';
}

/** After a run: offer a reminder for tomorrow's crypt (anyone; reminders need an account, made on the way). */
function reminderPromptHtml(): string {
  if (PORTAL || !ONLINE || reminderPrefs()) return '';
  if (remindersAvailable()) return '<button class="btn remind-cta" id="remind">🔔 Remind me when tomorrow\'s crypt opens<small>8 AM your time. Skipped on days you\'ve played.</small></button>';
  // No notifications here (iPhone Safari, in-app browsers): email, for accounts that have one.
  if (session.account?.email && !emailReminderOn()) return '<button class="btn remind-cta" id="remind-email">📧 Email me when tomorrow\'s crypt opens<small>8 AM your time. Skipped on days you\'ve played.</small></button>';
  if (remindersNeedInstall()) return '<button class="link-btn" id="remind-install">📲 Install the app to get a reminder when the next crypt opens</button>';
  return '';
}

// After a good run early on, the reminder offer moves up from the end of the screen into a card of
// its own: few new players come back the next day without one. "Not now" puts it off for a few
// days, and after a few of those it stays where it was.
const REMIND_ASK_KEY = 'omc:remind-ask';
const REMIND_ASK_RUNS = 15;
const REMIND_ASK_EVERY_DAYS = 3;
const REMIND_ASK_TIMES = 3;
let remindAskFor: RunResult | null = null;

function remindAskState(): { day: number; times: number } {
  try {
    const [day, times] = (localStorage.getItem(REMIND_ASK_KEY) ?? '').split(':').map(Number);
    return { day: day || 0, times: times || 0 };
  } catch {
    return { day: 0, times: 0 };
  }
}

function noteRemindAskDismissed() {
  try {
    localStorage.setItem(REMIND_ASK_KEY, `${dailyNumber()}:${remindAskState().times + 1}`);
  } catch {
    // no storage: it just asks again next time
  }
}

function reminderAskHtml(r: RunResult, daily: boolean): string {
  const prompt = reminderPromptHtml();
  if (!prompt) return '';
  if (remindAskFor !== r) {
    // (decided once per run, so coming back to this screen shows the same thing)
    if (runsPlayed() > REMIND_ASK_RUNS) return '';
    if (!(daily ? r.floor >= 3 || lastPersonalBest : lastPersonalBest && r.floor >= 3)) return '';
    const { day, times } = remindAskState();
    if (times >= REMIND_ASK_TIMES || (day && dailyNumber() - day < REMIND_ASK_EVERY_DAYS)) return '';
    remindAskFor = r;
  }
  const cheer = lastPersonalBest ? 'Your best run yet!' : 'Nice run!';
  return `<div class="remind-ask"><p><b>${cheer}</b> <span>A new crypt opens every day, the same for everyone. Want a nudge when tomorrow's is ready?</span></p>${prompt}<button class="link-btn" id="remind-later">Not now</button></div>`;
}

/** App players come back far more often: after a run, suggest installing it. */
function installNudgeHtml(): string {
  if (PORTAL) return '';
  const mode = installMode();
  if (!mode) return '';
  return '<button class="btn" id="install-nudge">📲 Install One More Crypt<small>Play from your home screen, full screen, one tap a day</small></button>';
}

const EMAIL_REM_KEY = 'omc:email-reminders';
function emailReminderOn(): boolean {
  try {
    return localStorage.getItem(EMAIL_REM_KEY) === session.account?.id;
  } catch {
    return false;
  }
}
function noteEmailReminder(on: boolean) {
  try {
    if (on && session.account) localStorage.setItem(EMAIL_REM_KEY, session.account.id);
    else localStorage.removeItem(EMAIL_REM_KEY);
  } catch {
    // Private mode: the button may show again; turning it on twice is harmless.
  }
}

/** Fill in the endless record wherever a screen invites the player to try Endless. */
function showEndlessRecord() {
  void endlessRecord().then((rec) => {
    if (!rec) return;
    const text = rec.floor > save.bestEndless ? ` The record is floor ${rec.floor} (${rec.name}).` : '';
    overlay.querySelectorAll('.endless-tease .endless-record').forEach((el) => (el.textContent = text));
    overlay.querySelectorAll('#endless .endless-record').forEach((el) => (el.textContent = ` · Record: floor ${rec.floor}`));
  });
}

function tickCountdowns() {
  const text = formatCountdown(msUntilNextDaily());
  overlay.querySelectorAll('.countdown').forEach((el) => (el.textContent = text));
}
setInterval(tickCountdowns, 1000);

// ---------- The Bell Tolls (world boss) ----------
// Every day at midnight (Central) a boss rises for everyone and stays up all day. Each fight is a
// short arena (a story-mode game, so it's never saved or uploaded as a run); the damage dealt
// lands on one shared bar.

let raidRun: { slot: RaidSlot; broke?: boolean; first?: boolean } | null = null;
/** The shared bar for today's boss, as last fetched. */
let raidLive: { id: string; state: RaidState } | null = null;
let raidDaySeen = '';
let raidPolledAt = 0;

type RaidPhase = { slot: RaidSlot };

function raidPhase(now = Date.now()): RaidPhase {
  return { slot: currentRaid(now) };
}

/** Fought today's boss already (its card then moves into the More drawer). */
function raidFought(p: RaidPhase): boolean {
  return meta.raid.joined.includes(p.slot.id);
}

function raidStateFor(id: string): RaidState | null {
  return raidLive?.id === id ? raidLive.state : null;
}

/** The arena boss in your own fight. */
function raidDamage(g: Game, kind: RaidSlot['kind']): number {
  const boss = g.enemies.find((e) => e.kind === kind && !e.ally);
  return boss ? Math.max(0, boss.maxHp - Math.max(0, boss.hp)) : 0;
}

const raidLeft = (st: RaidState | null) => (st ? (st.felled ? 0 : Math.max(0, st.hp - st.damage)) : null);
const raidPct = (st: RaidState | null) => (st ? Math.round(((raidLeft(st) ?? 0) / st.hp) * 100) : 100);

/** How long until today's boss leaves (and tomorrow's rises). */
function raidClockText(p: RaidPhase, now = Date.now()): string {
  return formatCountdown(p.slot.end - now);
}

function raidPlayersText(st: RaidState | null): string {
  if (!st) return 'Gathering';
  if (!st.players) return 'No one has fought it yet';
  return st.players === 1 ? '1 has fought it' : `${st.players} have fought it`;
}

/** The title screen's card: today's boss and the shared bar. */
function raidCardHtml(p: RaidPhase): string {
  if (!ONLINE) return '';
  const name = esc(raidBossName(p.slot.kind));
  const st = raidStateFor(p.slot.id);
  const fought = raidFought(p);
  const felled = st?.felled;
  const line = felled
    ? fought ? 'Fallen. Your reward is yours.' : 'Fallen! Fight it today to share the reward'
    : `<span data-raid-players>${raidPlayersText(st)}</span> · leaves in <span data-raid-clock>${raidClockText(p)}</span>`;
  return titleRow('raid', pxi('bell'), felled ? `${name} has fallen!` : `World Boss: ${name}`, line, `<span class="raid-mini"><span data-raid-fill style="width:${raidPct(st)}%"></span></span>`, '#ff6a5e', fought || felled ? '' : 'live');
}

function raidFeedHtml(st: RaidState | null): string {
  if (!st?.feed.length) return '<li class="fine">No blows yet. Be the first.</li>';
  return st.feed.map((f) => `<li>${HERO_BY_ID[f.hero as HeroId] ? `<img src="${heroPortrait(f.hero as HeroId, {}, [], 2)}" alt="" width="24" height="24" />` : ''}<b>${esc(f.name)}</b> hit for <b>${f.damage}</b></li>`).join('');
}

function raidTopHtml(st: RaidState | null): string {
  if (!st?.top.length) return '';
  return st.top.map((t, i) => `<li><span>${['🥇', '🥈', '🥉', '4.', '5.'][i]} ${esc(t.name)}</span><b>${t.damage}</b></li>`).join('');
}

function raidBarHtml(st: RaidState | null): string {
  const left = raidLeft(st);
  return `<div class="raid-bar"><div data-raid-fill style="width:${raidPct(st)}%"></div><span data-raid-text>${st ? (st.felled ? 'FALLEN' : `${left} / ${st.hp}`) : '…'}</span></div>`;
}

/** The bell tower's picture, kept while its screen is redrawn. */
let bellScene: BelfryScene | null = null;

const raidHero = (h: string): HeroId | null => (HERO_BY_ID[h as HeroId] ? (h as HeroId) : null);

/** Put the tower up (or bring it up to date). `mine` is your own blow, on the results. */
function paintBelfry(st: RaidState | null, kind: RaidSlot['kind'], mine?: { dmg: number; lost: boolean }) {
  const slot = overlay.querySelector('#bell-slot');
  if (!slot && !bellScene?.canvas.isConnected) return;
  const fighters: Fighter[] = (st?.feed ?? []).flatMap((f) => {
    const h = raidHero(f.hero);
    return h && f.damage > 0 ? [{ img: heroSprite(h, {}, []).normal, name: f.name, dmg: f.damage }] : [];
  });
  if (mine) {
    // (your own blow heads the feed once it has landed)
    if (st && fighters[0]?.dmg === mine.dmg) fighters.shift();
    const fit = outfitFor(meta.hero);
    fighters.unshift({ img: heroSprite(meta.hero, {}, [], fit.look, fit.head).normal, name: playerName() || t('You'), dmg: mine.dmg, mine: true });
  }
  if (!bellScene || (slot && !bellScene.canvas.isConnected)) bellScene = new BelfryScene(raidBossName(kind));
  bellScene.show({ kind, left: st ? (raidLeft(st) ?? 0) / st.hp : 1, felled: Boolean(st?.felled), fighters: fighters.slice(0, 8), players: st?.players ?? 0, lost: mine?.lost });
  if (slot) bellScene.mount(slot);
}

/** The shared bar, big: what's left of it, quarter by quarter. `mine` is the piece you just took out. */
function bellBarHtml(st: RaidState | null, mine = 0): string {
  const left = raidLeft(st);
  const cut = st ? Math.min(100 - raidPct(st), (mine / st.hp) * 100) : 0;
  return `<div class="bell-bar"><div class="bell-track"><i data-raid-fill style="width:${raidPct(st)}%"></i>${cut ? `<u style="left:${raidPct(st)}%;width:${cut}%"></u>` : ''}</div>
    <p><b data-bell-left>${st ? (st.felled ? 'FALLEN' : `${left!.toLocaleString()} left`) : '…'}</b><span data-bell-of>${st ? `of ${st.hp.toLocaleString()}` : ''}</span></p></div>`;
}

/** The bar over the fight: the shared one with your own damage out of it in gold, and the bell's count of your turns. */
function paintWorldBar() {
  const run = raidRun!;
  const bar = $('boss-bar');
  if (!$('boss-name').nextElementSibling?.classList.contains('world-left')) {
    $('boss-name').insertAdjacentHTML('afterend', '<b class="world-left"></b>');
    $('boss-fill').insertAdjacentHTML('afterend', '<u></u>');
    bar.insertAdjacentHTML('beforeend', '<p class="world-line"><span class="world-you"></span><span class="world-bells" aria-hidden="true"></span><span class="world-turns"></span></p>');
  }
  const st = raidStateFor(run.slot.id);
  const mine = raidDamage(game, run.slot.kind);
  // (every new fighter adds their share to the bar, so your first fight of the day counts yours already)
  const hp = st ? Math.max(st.hp, raidHp(st.players + (run.first ? 1 : 0))) : 0;
  const left = st ? (st.felled ? 0 : Math.max(0, hp - st.damage - mine)) : null;
  const pct = st ? (left! / hp) * 100 : 100;
  $('boss-name').textContent = raidBossName(run.slot.kind);
  bar.querySelector('.world-left')!.textContent = left === null ? '' : left ? `${left.toLocaleString()} left` : 'FALLEN';
  $('boss-fill').style.width = `${pct}%`;
  const cut = bar.querySelector<HTMLElement>('.boss-track u')!;
  cut.style.left = `${pct}%`;
  cut.style.width = `${st && !st.felled ? Math.min(100 - pct, (mine / hp) * 100) : 0}%`;
  bar.querySelector('.world-you')!.textContent = `You dealt ${mine}`;
  const turns = Math.max(0, RAID_TURNS - game.turns);
  bar.querySelector('.world-turns')!.textContent = turns === 1 ? 'Last turn' : `${turns} turns left`;
  bar.querySelector('.world-bells')!.innerHTML = Array.from({ length: 5 }, (_, i) => {
    const full = Math.max(0, Math.min(1, (turns - i * 15) / 15));
    return `<i style="--full:${Math.round(full * 100)}%"></i>`;
  }).join('');
  bar.classList.toggle('late', turns <= 10);
  // Your own blows have taken it to nothing (it's settled when the fight ends and they land).
  if (left === 0 && st && !st.felled && !run.broke) {
    run.broke = true;
    renderer.bossBroken();
    renderer.banner('ITS HEALTH IS GONE!', '#f2c14e');
    sfx.bossDown();
  }
}

/** Fill in the live numbers wherever they're shown. */
function paintRaid() {
  const p = raidPhase();
  const st = raidStateFor(p.slot.id);
  overlay.querySelectorAll<HTMLElement>('[data-raid-clock]').forEach((el) => (el.textContent = raidClockText(p)));
  if (!st) return;
  overlay.querySelectorAll<HTMLElement>('[data-raid-fill]').forEach((el) => (el.style.width = `${raidPct(st)}%`));
  overlay.querySelectorAll<HTMLElement>('[data-raid-text]').forEach((el) => (el.textContent = st.felled ? 'FALLEN' : `${raidLeft(st)} / ${st.hp}`));
  overlay.querySelectorAll<HTMLElement>('[data-raid-players]').forEach((el) => (el.textContent = raidPlayersText(st)));
  overlay.querySelectorAll<HTMLElement>('[data-bell-left]').forEach((el) => (el.textContent = st.felled ? 'FALLEN' : `${raidLeft(st)!.toLocaleString()} left`));
  overlay.querySelectorAll<HTMLElement>('[data-bell-of]').forEach((el) => (el.textContent = `of ${st.hp.toLocaleString()}`));
  if (screen === 'raid' && bellOpen()) {
    paintBelfry(st, p.slot.kind);
    const feed = overlay.querySelector<HTMLElement>('[data-bell-feed]');
    const top = overlay.querySelector<HTMLElement>('[data-bell-top]');
    if (feed) feed.innerHTML = bellFeedHtml(st);
    if (top) {
      top.innerHTML = bellTopHtml(st);
      top.parentElement!.hidden = !st.top.length;
    }
  }
  overlay.querySelectorAll<HTMLElement>('[data-raid-feed]').forEach((el) => (el.innerHTML = raidFeedHtml(st)));
  overlay.querySelectorAll<HTMLElement>('[data-raid-top]').forEach((el) => (el.innerHTML = raidTopHtml(st)));
  if (raidRun && game) updateHud();
}

async function refreshRaid() {
  if (!ONLINE) return;
  const slot = currentRaid();
  raidPolledAt = Date.now();
  const st = await raidState(slot.id).catch(() => null);
  if (!st) return;
  const was = raidStateFor(slot.id);
  raidLive = { id: slot.id, state: st };
  // someone else's blow landed while you fight: it lands on your board too
  if (raidRun && was && bellOpen() && screen === '') {
    const fresh = freshBlows(was.feed, st.feed).filter((f) => f.damage > 0).slice(0, 3);
    for (const f of fresh.reverse()) renderer.allyBlow(raidHero(f.hero) ?? 'knight', f.name, f.damage);
    if (fresh.length) sfx.allyBlow();
  }
  paintRaid();
  // the first look, or the boss just fell: redraw the cards that depend on it
  if (!was || (st.felled && !was.felled)) {
    if (screen === 'title') showTitle();
    else if (screen === 'raid') showRaid(showTitle);
  }
}

/** Every second: clocks, a fresh look at the bar now and then, and a redraw when a new boss rises. */
function raidTick() {
  if (!ONLINE) return;
  const p = raidPhase();
  if (raidDaySeen && p.slot.id !== raidDaySeen) {
    raidLive = null;
    if (screen === 'title') showTitle();
    else if (screen === 'raid') showRaid(showTitle);
    void checkRaidRewards();
  }
  raidDaySeen = p.slot.id;
  paintRaid();
  // every few seconds while fighting or watching the bar, every minute on the title
  const every = screen === 'raid' || raidRun ? 5000 : screen === 'title' ? 60_000 : 0;
  if (every && Date.now() - raidPolledAt > every) void refreshRaid();
}
setInterval(raidTick, 1000);

/** The world boss panel: today's fight, the shared bar, and what it gives. */
function showRaid(back: () => void) {
  const p = raidPhase();
  const name = esc(raidBossName(p.slot.kind));
  const st = raidStateFor(p.slot.id);
  const wins = raidWins();
  const next = RAID_REWARDS[wins];
  const fought = raidFought(p);
  const tomorrow = esc(raidBossName(nextRaid().kind));
  if (bellOpen()) return showBelfry(back, p, st);
  const rewards = RAID_REWARDS.map((r) => `<li class="${r.n <= wins ? 'got' : r.n === wins + 1 ? 'next' : ''}" title="${esc(RAID_KIND_LABEL[r.kind])}"><span>${r.n <= wins ? '✓' : r.n === wins + 1 ? '▶' : '🔒'}</span>${esc(r.name)}<small>${esc(RAID_KIND_LABEL[r.kind])}</small></li>`).join('');
  showOverlay('raid', `
    <canvas class="raid-art" id="raid-art" width="320" height="150" aria-label="${name}"></canvas>
    <p class="act2-kicker">${st?.felled ? 'Fallen' : "Today's world boss"}</p>
    <h2 class="act2-title">The Bell Tolls</h2>
    <p class="sub">${name} rose at midnight and stays until the next. Everyone fights it, as often as they like, and every hit lands on one shared health bar. Bring it down together, and everyone who fought it today earns a reward.</p>
    ${raidBarHtml(st)}
    <p class="fine raid-meta"><span data-raid-players>${raidPlayersText(st)}</span> · leaves in <span data-raid-clock>${raidClockText(p)}</span></p>
    ${st?.felled ? `<p class="act2-ready">☠️ ${name} has fallen! ${fought ? 'Your reward is yours.' : 'Fight it before midnight to share the reward.'}</p>` : ''}
    <button class="btn primary" id="raid-join">${pxi('sword')} ${st?.felled ? (fought ? 'Fight it again' : 'Fight it for your share') : fought ? 'Fight again' : 'Join the fight'}<small>${RAID_TURNS} turns against ${name}. Your hero, 4 relics to start.</small></button>
    <p class="fine">Tomorrow: <b>${tomorrow}</b>.</p>
    <h3 class="shop-head">Latest blows</h3>
    <ul class="raid-feed" data-raid-feed>${raidFeedHtml(st)}</ul>
    <h3 class="shop-head">Top damage today</h3>
    <ol class="raid-top" data-raid-top>${raidTopHtml(st)}</ol>
    <h3 class="shop-head">Bell-Breaker rewards <small>${wins}/${RAID_REWARDS.length}</small></h3>
    <p class="fine">${next ? `Each boss that falls earns you the next one. Next up: <b>${esc(next.name)}</b> (${esc(RAID_KIND_LABEL[next.kind])}).` : 'You have every Bell-Breaker reward. The crypt bows.'}</p>
    <ul class="raid-rewards">${rewards}</ul>
    <button class="btn" id="back">Back</button>`);
  on('#raid-join', () => showHeroSelect(() => startRaid(p.slot), () => showRaid(back), `The Bell Tolls · ${raidBossName(p.slot.kind)}`));
  on('#back', back);
  drawRaidArt($('raid-art') as HTMLCanvasElement, p.slot.kind);
  void refreshRaid();
}

/** A Bell-Breaker reward as you'd wear it (or its Hall piece). */
function raidPieceHtml(r: (typeof RAID_REWARDS)[number], size: number): string {
  if (r.kind === 'decor') return `<span class="bell-piece">${RAID_DECOR_BY_ID[r.id]?.emoji ?? '🏰'}</span>`;
  const fit = outfitFor(meta.hero);
  const aura = r.kind === 'aura' ? auraClass(r.id) : auraClass('');
  return `<img class="bell-piece ${aura.cls}" style="${aura.style}" src="${heroPortrait(meta.hero, {}, [], 8, r.kind === 'look' ? r.id : fit.look, r.kind === 'head' ? r.id : fit.head)}" alt="" width="${size}" height="${size}" />`;
}

/** Today's best, each with a bar beside the day's top. */
function bellTopHtml(st: RaidState | null): string {
  if (!st?.top.length) return '';
  const most = Math.max(1, st.top[0].damage);
  return st.top.map((t, i) => `<li style="--of:${Math.round((t.damage / most) * 100)}%"><span class="no-tr">${['🥇', '🥈', '🥉', '4', '5'][i]}</span><b class="no-tr">${esc(t.name)}</b><em class="no-tr">${t.damage}</em></li>`).join('');
}

function bellFeedHtml(st: RaidState | null): string {
  if (!st?.feed.length) return '<li class="none">No blows yet. Be the first.</li>';
  return st.feed.map((f) => { const h = raidHero(f.hero); return `<li>${h ? `<img src="${heroPortrait(h, {}, [], 2)}" alt="" width="24" height="24" />` : ''}<b class="no-tr">${esc(f.name)}</b><em class="no-tr">${f.damage}</em></li>`; }).join('');
}

/** The World Boss's page in the bell tower. */
function showBelfry(back: () => void, p: RaidPhase, st: RaidState | null) {
  const name = esc(raidBossName(p.slot.kind));
  const wins = raidWins();
  const next = RAID_REWARDS[wins];
  const fought = raidFought(p);
  const came = screen !== 'raid';
  const after = nextRaid().kind;
  const all = RAID_REWARDS.map((r) => `<li class="${r.n <= wins ? 'got' : r.n === wins + 1 ? 'next' : ''}"><span>${r.n <= wins ? '✓' : r.n}</span>${esc(r.name)}<small>${esc(RAID_KIND_LABEL[r.kind])}</small></li>`).join('');
  const label = st?.felled ? (fought ? 'Fight it again' : 'Fight it for your share') : fought ? 'Fight again' : 'Join the fight';
  showOverlay('raid', `
    <div id="bell-slot"></div>
    <p class="act2-kicker">${st?.felled ? 'Fallen' : "Today's world boss"}</p>
    <h2 class="act2-title">${name}</h2>
    ${bellBarHtml(st)}
    <p class="fine raid-meta"><span data-raid-players>${raidPlayersText(st)}</span> · leaves in <span data-raid-clock>${raidClockText(p)}</span></p>
    <button class="btn primary" id="raid-join">${pxi('sword')} ${label}<small>${RAID_TURNS} turns, your hero, 4 relics to start</small></button>
    <p class="sub">${st?.felled ? (fought ? 'You all brought it down. Your reward is yours.' : 'It has fallen, but the day is not over. Fight it before midnight and the reward is yours too.') : 'Everyone fights it, and every hit comes off this one bar. If it falls before midnight, everyone who fought it earns a reward.'}</p>
    <div class="bell-prize">${next ? `${raidPieceHtml(next, 64)}<div><small>${!st?.felled ? 'If it falls' : fought ? 'Up next' : 'Your share'}</small><b>${esc(next.name)}</b><span>${esc(RAID_KIND_LABEL[next.kind])}</span></div>` : '<div><b>You have every Bell-Breaker reward. The crypt bows.</b></div>'}<em class="no-tr">${wins}/${RAID_REWARDS.length}</em></div>
    <details class="bell-all"><summary>All the Bell-Breaker rewards</summary><ul class="raid-rewards">${all}</ul></details>
    <div class="bell-lists">
      <section><h3 class="shop-head">Latest blows</h3><ul class="bell-feed" data-bell-feed>${bellFeedHtml(st)}</ul></section>
      <section${st?.top.length ? '' : ' hidden'}><h3 class="shop-head">Top damage today</h3><ol class="bell-top" data-bell-top>${bellTopHtml(st)}</ol></section>
    </div>
    <div class="bell-next"><img src="${sprites()[after].normal.toDataURL()}" alt="" width="48" height="48" /><div><small>Tomorrow</small><b>${esc(raidBossName(after))}</b></div></div>
    <button class="btn" id="back">Back</button>`);
  overlay.querySelector('.panel')?.classList.add('bell-page');
  paintBelfry(st, p.slot.kind);
  on('#raid-join', () => showHeroSelect(() => startRaid(p.slot), () => showRaid(back), `The Bell Tolls · ${raidBossName(p.slot.kind)}`));
  on('#back', back);
  if (came) sfx.greatBell(0.5);
  void refreshRaid();
}

/** The boss, big, under a swinging bell, with a red glow that pulses on the toll. */
function drawRaidArt(cv: HTMLCanvasElement, kind: RaidSlot['kind']) {
  const ctx = cv.getContext('2d')!;
  const spr = sprites()[kind].normal;
  const W = cv.width, H = cv.height;
  const t0 = performance.now();
  const frame = (now: number) => {
    if (screen !== 'raid' || !cv.isConnected) return;
    const t = (now - t0) / 1000;
    const toll = (t % 3) / 3;
    const bg = ctx.createRadialGradient(W / 2, H * 0.7, 10, W / 2, H * 0.7, W * 0.7);
    bg.addColorStop(0, `rgba(160,40,50,${0.55 + Math.max(0, 0.3 - toll)})`);
    bg.addColorStop(1, '#0b0710');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, 0);
    ctx.rotate(Math.sin(t * 2.1) * 0.1);
    ctx.fillStyle = '#c9a24a';
    ctx.fillRect(-2, 0, 4, 10);
    ctx.fillRect(-12, 10, 24, 6);
    ctx.fillRect(-16, 16, 32, 8);
    ctx.fillRect(-20, 24, 40, 6);
    ctx.restore();
    if (toll < 0.4) {
      ctx.strokeStyle = `rgba(242,193,78,${0.4 - toll})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(W / 2, 30, 20 + toll * 300, 6 + toll * 80, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.imageSmoothingEnabled = false;
    const s = 8;
    const bob = Math.round(Math.sin(t * 2) * 2);
    ctx.drawImage(spr, W / 2 - (spr.width * s) / 2, 44 + bob, spr.width * s, spr.height * s);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function startRaid(slot: RaidSlot) {
  if (!raidJoinable(slot)) {
    toast('That boss has gone. A new one has risen.');
    return showRaid(showTitle);
  }
  unlockAudio();
  const { seed, config } = raidConfig(slot, meta.hero);
  raidRun = { slot, first: !meta.raid.joined.includes(slot.id) };
  storyRun = null;
  challenge = null;
  noteRaidJoin(slot.id);
  showGame(new Game('story', seed, 0, config));
  startClock();
  setMusicDepth(game.floor);
  setMusicMood('boss');
  hideOverlay();
  if (bellOpen()) {
    renderer.raiseBoss((raidStateFor(slot.id)?.feed ?? []).flatMap((f) => raidHero(f.hero) ?? []).slice(0, 6));
    sfx.greatBell();
    if (renderer.bossRising()) sfx.bossRise();
  } else {
    sfx.stairs();
    renderer.banner(`${raidBossName(slot.kind).toUpperCase()} RISES`, '#f2c14e');
  }
  void refreshRaid();
}

/** The fight is over (fallen, out of turns, or walked away): land the damage on the shared bar. */
function finishRaid(fell: boolean) {
  const run = raidRun;
  if (!run) return showTitle();
  raidRun = null;
  const dmg = raidDamage(game, run.slot.kind);
  const streak = streakStats(save, dailyNumber());
  const reward = finishRunMeta(game, streak.current);
  celebrate(reward.achievements);
  celebrateNotes(reward.unlocks);
  setMusicMood(fell ? 'fallen' : 'crypt');
  window.clearTimeout(overlayTimer);
  const name = raidBossName(run.slot.kind);
  const show = (st: RaidState | null, err = '') => {
    const p = raidPhase();
    const again = p.slot.id === run.slot.id && !st?.felled;
    const bell = bellOpen();
    const share = st ? Math.min(100, Math.round((dmg / st.hp) * 100)) : 0;
    const head = bell
      ? `<div id="bell-slot"></div>
      <h2 class="podium-title">${st?.felled ? esc(`${name} has fallen!`) : fell ? 'You fell' : 'The bell rings you out'}</h2>
      <p class="bell-dealt"><b class="no-tr">${dmg}</b><span>damage dealt</span></p>
      ${err ? '' : st ? bellBarHtml(st, dmg) : '<p class="fine">Landing your blows…</p>'}
      ${st && !st.felled ? `<p class="fine raid-meta"><span>${share ? `You took ${share}% of its health` : 'Every hit counts'}</span> · <span data-raid-players>${raidPlayersText(st)}</span></p>` : ''}`
      : `
      <div class="podium-medal">${fell ? '💀' : '🔔'}</div>
      <h2 class="podium-title">${fell ? 'You fell' : 'The bell rings you out'}</h2>
      <p class="sub">You dealt <b>${dmg}</b> damage to ${esc(name)}.</p>`;
    showOverlay('raid-result', `
      ${head}
      ${again ? '<button class="btn primary retry-btn" id="raid-again">↻ Retry<small>Same boss. Every hit counts.</small></button>' : ''}
      <div class="souls-earned"><b>+${reward.souls} Souls</b><span>💀 ${meta.souls} to spend in the Ossuary</span></div>
      ${err ? `<p class="form-status">${esc(err)}</p>` : bell ? '' : st ? raidBarHtml(st) : '<p class="fine">Landing your blows…</p>'}
      ${bell ? (st?.felled ? '<p class="act2-ready">Everyone who fought it today earns a reward.</p>' : '') : st?.felled ? `<p class="act2-ready">☠️ ${esc(name)} has fallen! Everyone who fought it today earns a reward.</p>` : st ? `<p class="fine raid-meta"><span data-raid-players>${raidPlayersText(st)}</span> · the bar is shared, and it stays up until midnight</p>` : ''}
      <button class="btn" id="raid-watch">🔔 Watch the bar</button>
      <button class="btn" id="back">Back to the title</button>`);
    if (bell) {
      overlay.querySelector('.panel')?.classList.add('bell-page');
      paintBelfry(st, run.slot.kind, { dmg, lost: fell });
    }
    on('#raid-again', () => showHeroSelect(() => startRaid(run.slot), () => showRaid(showTitle), `The Bell Tolls · ${name}`));
    on('#raid-watch', () => showRaid(showTitle));
    on('#back', showTitle);
    if (st?.felled) void checkRaidRewards();
  };
  overlayTimer = window.setTimeout(() => show(null), fell ? 900 : 300);
  void raidHit(run.slot.id, raidPlayer(session.account?.id), playerName() || 'A wanderer', game.hero, dmg)
    .then((st) => {
      raidLive = { id: run.slot.id, state: st };
      window.clearTimeout(overlayTimer);
      show(st);
    })
    .catch((e: Error) => {
      window.clearTimeout(overlayTimer);
      show(null, e.message);
    });
}

let raidChecking = false;
/** Tolls you fought in that are now decided: a felled boss pays the next reward. */
async function checkRaidRewards() {
  if (!ONLINE || raidChecking) return;
  raidChecking = true;
  try {
    const live = currentRaid();
    for (const id of unsettledRaids()) {
      const st = raidStateFor(id) ?? (await raidState(id).catch(() => null));
      if (!st) continue;
      if (st.felled) {
        // In a run or on another screen? It stays unsettled until they're back at the title.
        if (!['title', 'raid', 'raid-result'].includes(screen)) return;
        const n = settleRaid(id, true);
        if (n) await new Promise<void>((done) => showRaidReward(n, done));
      } else if (live?.id !== id) settleRaid(id, false);
    }
  } finally {
    raidChecking = false;
  }
}

/** A world boss felled together: here's your piece. */
function showRaidReward(n: number, then: () => void) {
  const r = RAID_REWARDS[n - 1];
  const back = () => {
    then();
    if (screen === 'raid-reward') showTitle();
  };
  if (!r) {
    toast('☠️ The world boss has fallen! You hold every Bell-Breaker reward.');
    return then();
  }
  const fit = outfitFor(meta.hero);
  const aura = r.kind === 'aura' ? auraClass(r.id) : auraClass(fit.aura);
  const preview =
    r.kind === 'decor'
      ? `<div class="podium-medal">${RAID_DECOR_BY_ID[r.id]?.emoji ?? '🏰'}</div>`
      : `<img class="hero-portrait ${aura.cls}" style="${aura.style}" src="${heroPortrait(meta.hero, {}, [], 8, r.kind === 'look' ? r.id : fit.look, r.kind === 'head' ? r.id : fit.head)}" alt="" width="96" height="96" />`;
  const bell = bellOpen();
  sfx.relic();
  if (bell) sfx.greatBell();
  showOverlay('raid-reward', `
    ${bell ? '<div id="bell-slot"></div>' : '<div class="podium-medal">☠️</div>'}
    <h2 class="podium-title">The world boss has fallen!</h2>
    <p class="sub">You brought it down together. Bell-Breaker reward ${n} of ${RAID_REWARDS.length}:</p>
    ${preview}
    <p class="act2-ready"><b>${esc(RAID_KIND_LABEL[r.kind])}: ${esc(r.name)}</b></p>
    ${r.kind === 'decor' ? `<p class="fine">${esc(RAID_DECOR_BY_ID[r.id]?.desc ?? '')} It now stands in your Crypt Hall.</p>` : ''}
    ${r.kind === 'decor' ? '<button class="btn primary" id="raid-use">🏰 See your Hall</button>' : `<button class="btn primary" id="raid-use">Wear it now<small>On your ${esc(HERO_BY_ID[meta.hero].name)}</small></button>`}
    <button class="btn" id="back">Continue</button>`);
  if (bell) {
    overlay.querySelector('.panel')?.classList.add('bell-page');
    const day = meta.raid.won[n - 1] ?? currentRaid().id;
    const st = raidStateFor(day);
    paintBelfry(st ? { ...st, felled: true } : { damage: 1, hp: 1, players: 8, felled: true, feed: [], top: [] }, raidBoss(day));
  }
  on('#raid-use', () => {
    if (r.kind === 'decor') {
      then();
      return openHall(showTitle);
    }
    equipOutfit(meta.hero, r.kind, r.id);
    toast(`Your ${HERO_BY_ID[meta.hero].name} wears ${r.name}`);
    back();
  });
  on('#back', back);
}

// ---------- Horde ----------
// One arena a day, the same for everyone, with the day's hero. Waves pour in; kills on turn
// after turn build a multiplier. Unlimited tries: your best score of the day goes on the board.

// ---------- gifts from the Crypt Keeper ----------

// ---------- the maker's answers to feedback ----------

let replies: MakerReply[] = [];
let repliesFor = '';
let lastReplyCheck = 0;
/** Read this visit, in case the server couldn't be told. */
const repliesRead = new Set<string>();

/** On the title screen, now and then: has the maker answered something this player sent? */
async function checkReplies() {
  if (!ONLINE) return;
  const who = session.account?.id ?? '';
  if (who !== repliesFor) {
    repliesFor = who;
    replies = [];
    lastReplyCheck = 0;
  }
  if (Date.now() - lastReplyCheck > 60_000) {
    lastReplyCheck = Date.now();
    const got = await makerReplies().catch(() => null);
    if (repliesFor !== who) return;
    if (got) replies = got;
  } else await Promise.resolve();
  // Not on the title any more? It waits for the next time they're here.
  const next = replies.find((r) => !repliesRead.has(`${r.id} ${r.at}`));
  if (next && screen === 'title') showReply(next);
}

/** A letter back: what they wrote, and the answer. */
function showReply(r: MakerReply) {
  const kept = r.message.length > 220 ? `${r.message.slice(0, 220).trimEnd()}…` : r.message;
  const read = () => {
    repliesRead.add(`${r.id} ${r.at}`);
    void replySeen(r).catch(() => undefined);
  };
  sfx.relic();
  showOverlay('maker-reply', `
    <div class="letter-seal">${pxi('letter')}</div>
    <h2>The maker wrote back</h2>
    <figure class="letter-you"><figcaption>You wrote</figcaption><blockquote class="no-tr">${esc(kept)}</blockquote></figure>
    <div class="letter no-tr" dir="auto">${esc(r.reply)}</div>
    <button class="btn primary" id="reply-ok">Got it</button>
    <button class="btn" id="reply-back">Write back</button>`);
  on('#reply-ok', () => {
    read();
    showTitle();
  });
  on('#reply-back', () => {
    read();
    showFeedback(showTitle);
  });
}

let giftChecking = false;
let lastGiftCheck = 0;

/** On the title screen, now and then: has the Crypt Keeper sent this player something? */
async function checkGifts() {
  if (!ONLINE || giftChecking || screen !== 'title' || Date.now() - lastGiftCheck < 20_000) return;
  lastGiftCheck = Date.now();
  giftChecking = true;
  try {
    const waiting = await waitingGifts();
    // A gift from another player: yours as if bought (or Souls, if you already had it).
    const sent = waiting.find((g) => g.item.startsWith('p:'));
    if (sent && screen === 'title') {
      const got = acceptPlayerGift(sent.item);
      if (got) {
        void claimGift(sent.id);
        showPlayerGift(sent.from, got.gift.name, got.gift.kind, got.refund);
        return;
      }
    }
    // A Grave Goods piece another player had to spare.
    const parcel = waiting.find((g) => g.item.startsWith('g:'));
    const got = parcel && screen === 'title' ? acceptPiece(parcel.item) : null;
    if (parcel && got) {
      void claimGift(parcel.id);
      return showPiece(parcel.from, got, showTitle);
    }
    const gifts = waiting.filter((g) => GIFT_BY_ID[g.item]);
    if (!gifts.length || screen !== 'title') return;
    const item = gifts[0].item;
    receiveGift(item);
    // The same item sent twice is still one gift.
    for (const g of gifts.filter((x) => x.item === item)) void claimGift(g.id);
    showGift(item);
  } finally {
    giftChecking = false;
  }
}

/** A gift from another player: who sent it, what it is, and where to find it. */
function showPlayerGift(from: string, name: string, kind: 'look' | 'head' | 'aura' | 'pet', refund: number) {
  const what = { look: 'a cloak', head: 'headwear', aura: 'an aura', pet: 'a companion' }[kind];
  sfx.relic();
  showOverlay('gift', `
    <h2>🎁 A gift from ${esc(from || 'a friend')}</h2>
    <p class="sub">${esc(from || 'A friend')} sent you <b>${esc(name)}</b>, ${what}.</p>
    <p class="fine">${refund ? `You already own it, so it came as <b>${refund.toLocaleString()} Souls</b> instead.` : 'It is in your Wardrobe now.'}</p>
    ${refund ? '' : '<button class="btn primary" id="gift-wear">🎨 Open the Wardrobe</button>'}
    <button class="btn ${refund ? 'primary' : ''}" id="gift-ok">${refund ? 'Thank you' : 'Later'}</button>`);
  on('#gift-wear', () => showWardrobe(showTitle));
  on('#gift-ok', showTitle);
}

/** The surprise: your hero, wearing the gift, turning in its light. */
function showGift(item: string) {
  const gift = GIFT_BY_ID[item];
  const aura = gift.aura ? AURA_BY_ID[gift.aura] : null;
  const head = gift.head ? HEAD_BY_ID[gift.head] : null;
  const title = gift.title ? TITLE_BY_ID[gift.title] : null;
  const parts = [
    head ? `<li>🎩 <b>${esc(head.name)}</b>: headwear</li>` : '',
    aura ? `<li>✨ <b>${esc(aura.name)}</b>: an aura</li>` : '',
    title ? `<li>📜 <b>${esc(title.name)}</b>: a title for your name</li>` : '',
  ].join('');
  sfx.relic();
  showOverlay('gift', `
    <div class="gift-burst" aria-hidden="true"></div>
    <h2 class="gift-title">🎁 A gift from the Crypt Keeper</h2>
    <canvas id="gift-hero" class="gift-hero" width="160" height="176" aria-label="Your hero wearing ${esc(gift.name)}"></canvas>
    <p class="sub">You've been chosen. <b class="gift-name">${esc(gift.name)}</b> is yours.</p>
    <p class="fine">${esc(gift.why)}</p>
    ${head || title ? `<ul class="podium-rewards">${parts}</ul>` : ''}
    <p class="fine">Find it in the Wardrobe any time. Cosmetic only.</p>
    <button class="btn primary" id="wear">✨ Wear it now</button>
    <button class="btn" id="back">Later</button>`);
  const canvas = overlay.querySelector<HTMLCanvasElement>('#gift-hero');
  if (canvas) {
    const ctx = canvas.getContext('2d')!;
    const outfit = outfitFor(meta.hero);
    const giftHead = gift.head ?? outfit.head;
    const sprite = heroSprite(meta.hero, {}, [], outfit.look, liveHead(giftHead)).normal;
    const auraId = gift.aura ?? outfit.aura;
    const start = performance.now();
    const frame = () => {
      if (!canvas.isConnected) return;
      const t = (performance.now() - start) / 1000;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      drawAura(ctx, auraId, 80, 150, 96, t, 'back', giftHead);
      ctx.globalAlpha = 1;
      ctx.drawImage(sprite, 32, 54, 96, 96);
      drawAura(ctx, auraId, 80, 150, 96, t, 'front', giftHead);
      ctx.globalAlpha = 1;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  on('#wear', () => {
    if (gift.aura) equipOutfit(meta.hero, 'aura', gift.aura);
    if (gift.head) equipOutfit(meta.hero, 'head', gift.head);
    if (gift.title) equipTitle(gift.title);
    toast(`Your ${HERO_BY_ID[meta.hero].name} wears ${gift.name}`);
    showTitle();
  });
  on('#back', () => showTitle());
}

setInterval(() => {
  if (!document.hidden) void checkGifts();
}, 30_000);

// ---------- your build, and the last few turns ----------

/** What happened, turn by turn, for the report: the newest last. */
let turnLog: { turn: number; lines: string[] }[] = [];
const LOG_TURNS = 4;

const HIT_BY: Record<string, string> = {
  melee: 'You hit', pierce: 'Your shot hit', burn: 'Burning hurt', thorns: 'Thorns hit', bolt: 'Your wisp hit',
  burst: 'A bursting corpse hit', whirl: 'Your Whirling Blade hit', hellfire: 'Hellfire hit', spike: 'Spikes hit',
  mask: 'Your Plague Mask hit', ally: 'Your thrall hit', claw: 'A foe clawed', orbit: 'Your Whirling Skulls hit', dart: 'A bone dart hit',
};

function foeName(id: number, fallen: Map<number, string>): string {
  const e = game.enemies.find((x) => x.id === id);
  // Foes slain this turn are already cleared away: name them from their death.
  if (!e) return fallen.get(id) ?? 'a foe';
  const name = ENEMY_INFO[e.kind].name;
  if (e.ally) return `your thrall ${name}`;
  return e.elite ? `the ${ELITES[e.elite].name} ${name}` : name;
}

/** Turn this turn's events into plain lines for the report. */
function noteTurn(events: GameEvent[]) {
  const lines: string[] = [];
  const fallen = new Map<number, string>();
  for (const ev of events) if (ev.t === 'kill') fallen.set(ev.id, ENEMY_INFO[ev.kind].name);
  for (const ev of events) {
    if (ev.t === 'hit') lines.push(`⚔️ ${HIT_BY[ev.kind] ?? 'Hit'} ${foeName(ev.id, fallen)} for ${ev.amount}${ev.crit ? ' (critical, ×3)' : ''}`);
    else if (ev.t === 'kill') lines.push(`☠️ ${ev.ally ? 'Your thrall' : ENEMY_INFO[ev.kind].name} ${ev.ally ? 'fell' : 'was slain'}`);
    else if (ev.t === 'hurt' && ev.cost) lines.push(`🩸 ${(ev.src ?? 'Something').replace(/^your /, '').replace(/^the /, 'The ')} cost you ${ev.amount} HP`);
    else if (ev.t === 'hurt') lines.push(`💔 ${ev.src ? `${ev.src[0].toUpperCase()}${ev.src.slice(1)}` : 'Something'} hit you for ${ev.amount}`);
    else if (ev.t === 'dodge') lines.push(`💨 You dodged ${ev.src ?? 'a blow'}`);
    else if (ev.t === 'block') lines.push(`🛡️ Your shield blocked ${ev.src ?? 'a blow'}`);
    else if (ev.t === 'heal' && ev.amount > 0) lines.push(`💚 You healed ${ev.amount}`);
    else if (ev.t === 'revive') lines.push('✨ Death denied: you rose again');
    else if (ev.t === 'potion') lines.push('🧪 You drank a potion');
    else if (ev.t === 'timestop') lines.push('⏳ Time stopped: every foe frozen');
    else if (ev.t === 'summon') lines.push('🦴 A boss raised a minion');
    else if (ev.t === 'relic') lines.push(`🎁 Took ${RELIC_BY_ID[ev.id].name}`);
    else if (ev.t === 'melt') lines.push(`🔥 Melted ${RELIC_BY_ID[ev.id].name}`);
  }
  if (!lines.length) return;
  const last = turnLog[turnLog.length - 1];
  if (last && last.turn === game.turns) last.lines.push(...lines);
  else turnLog.push({ turn: game.turns, lines });
  if (turnLog.length > LOG_TURNS) turnLog = turnLog.slice(-LOG_TURNS);
}

/** Your build at a glance, or the last few turns blow by blow. */
/** A button to look over the relics and boons you hold, from a choice screen. */
function yourRelicsBtn(): string {
  const n = new Set(game.relicLog).size;
  return n ? `<button class="link-btn" id="see-build">📜 Your relics (${n})</button>` : '';
}

/** Your build and the last turns. From a relic or forge screen, `back` returns to it. */
function showBuild(tab: 'build' | 'log', back?: () => void) {
  if (game.phase !== 'play' && !back) return;
  const g = game;
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  const crit = Math.min(1, 0.15 * g.r('dice'));
  const healKill = g.r('fang') + g.boons.mend;
  const stat = (label: string, value: string, note = '') => `<div class="build-stat"><b>${value}</b><span>${label}</span>${note ? `<small>${note}</small>` : ''}</div>`;
  const stats = [
    stat('Attack', String(g.atk)),
    stat('Health', `${g.player.hp}/${g.player.maxHp}`),
    stat('Critical', crit ? pct(crit) : '–', crit ? '×3 damage' : ''),
    stat('Dodge', g.dodgeChance() ? pct(g.dodgeChance()) : '–'),
    stat('Hits on you', g.r('scale') || g.r('moon') ? `${g.r('scale') ? `−${g.r('scale')}${g.config.retune ? ` or −${g.r('scale') * 10}%` : ''}` : ''}${g.r('moon') ? ' +1' : ''}` : '–', g.r('scale') ? (g.config.retune ? 'whichever is more, never below 1' : 'never below 1') : ''),
    stat('Shields', `${g.shield}`, `${g.r('mirror') + g.boons.ward} a floor`),
    ...(g.r('rose') ? [stat('Blood shield', `${g.bloodShield}/${g.bloodShieldCap()}`, 'takes hits first')] : []),
    ...(g.spiteCharge ? [stat('Spite', `+${g.spiteCharge}`, 'on your next attack')] : []),
    stat('Heal per kill', healKill ? `+${healKill}` : '–'),
  ].join('');
  const hero = HERO_BY_ID[g.hero];
  // Your relics, ascended first, then fused, then the rest, each A to Z, so one is easy to find.
  const held = [...new Set(g.relicLog)].map((id) => RELIC_BY_ID[id]).sort((a, b) => a.name.localeCompare(b.name));
  const relicList = (defs: RelicDef[]) => defs.map((def) => {
    const n = g.r(def.id);
    return `<li><span class="build-emoji">${relicIcon(def.id, def.emoji)}</span><span><b>${esc(def.name)}${n > 1 ? ` ×${n}` : ''}</b><small>${esc(relicText(def.desc(n)))}</small></span></li>`;
  }).join('');
  const groups: [string, RelicDef[]][] = [
    ['Ascended relics', held.filter((d) => d.rarity === 'ascended')],
    ['Fused relics', held.filter((d) => d.rarity === 'fused')],
    ['Relics', held.filter((d) => d.rarity !== 'ascended' && d.rarity !== 'fused')],
  ];
  const owned = groups.filter(([, defs]) => defs.length).map(([title, defs]) => `<h3 class="shop-head">${title}</h3><ul class="build-list">${relicList(defs)}</ul>`).join('');
  const boons = (Object.keys(g.boons) as (keyof typeof g.boons)[]).filter((id) => g.boons[id] > 0).map((id) => {
    const b = BOON_BY_ID[id];
    return `<li><span class="build-emoji">${boonIcon(id, b.emoji)}</span><span><b>${esc(b.name)}${g.boons[id] > 1 ? ` ×${g.boons[id]}` : ''}</b><small>${esc(b.desc)}</small></span></li>`;
  }).join('');
  const log = turnLog.length
    ? [...turnLog].reverse().map((t) => `<div class="log-turn"><h4>Turn ${t.turn}${t.turn === g.turns ? ' · just now' : ''}</h4><ul>${t.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>`).join('')
    : '<p class="fine">Nothing has happened yet. Make a move.</p>';
  showOverlay('build', `
    <h2>📜 ${tab === 'build' ? 'Your build' : 'Last turns'}</h2>
    ${tab === 'log' ? '<p class="fine">The last few turns where something happened, newest first. Quiet steps are left out.</p>' : ''}
    <div class="tabs" role="tablist">
      <button role="tab" id="tab-build" aria-selected="${tab === 'build'}">Build</button>
      <button role="tab" id="tab-log" aria-selected="${tab === 'log'}">Last turns</button>
    </div>
    ${tab === 'build'
      ? `<div class="build-stats">${stats}</div>
    <p class="fine build-perk"><b>${esc(hero.name)}</b>: ${esc(hero.perkDesc)}</p>
    ${pathsLine()}
    ${owned || '<p class="fine">No relics yet.</p>'}
    ${boons ? `<h3 class="shop-head">Abyss boons</h3><ul class="build-list">${boons}</ul>` : ''}`
      : `<div class="build-log">${log}</div>`}
    <button class="btn primary" id="back">${back ? 'Back to the choice' : 'Back to the crypt'}</button>`);
  restOffScreen(overlay);
  on('#tab-build', () => showBuild('build', back));
  on('#tab-log', () => showBuild('log', back));
  on('#back', () => (back ? back() : hideOverlay()));
}


// ---------- relic paths ----------

/** A relic card's path, after its rarity: " · ⚡ STORM". */
function pathTag(r: RelicDef): string {
  const school = game.config.paths ? SCHOOL_OF[r.id] : undefined;
  return school ? ` · ${SCHOOL_BY_ID[school].emoji} ${SCHOOL_BY_ID[school].name.toUpperCase()}` : '';
}

/** Under a relic card: what taking it does to your paths, when it starts one. */
function pathNote(r: RelicDef): string {
  if (!game.startsPath(r)) return '';
  return `<span class="path-note">${game.schools.length + 1 >= MAX_SCHOOLS ? 'Your second path. The other three close for this run.' : 'Starts a new path.'}</span>`;
}

/** The run's paths, for the relic screen and the build screen (in pieces, so each can be translated). */
function pathsLine(): string {
  if (!game.config.paths) return '';
  const taken = game.schools.map((s) => `<b>${SCHOOL_BY_ID[s].emoji} ${SCHOOL_BY_ID[s].name}</b>`).join(' · ');
  const open = SCHOOLS.filter((s) => !game.schools.includes(s.id)).map((s) => s.emoji).join(' ');
  const rest = !game.schools.length
    ? `<span>The first relic you take from a path puts you on it, and you get two.</span> <span>${open}</span>`
    : game.schools.length < MAX_SCHOOLS
      ? `<span>One more to choose.</span> <span>${open}</span>`
      : '<span>The others are closed.</span>';
  return `<p class="choice-paths"><span>Paths:</span> ${taken || '<span>none yet.</span>'} · ${rest}</p>`;
}

/** Relic text for the run under way: in the Horde, what works floor by floor works wave by wave. */
function relicText(text: string): string {
  // Runs from before SCORCH_LOG_VERSION (and the Horde) keep the Hellfire Pact's flat sting.
  if (game && !game.config.scorch) text = text.replace(/ to all foes, plus \d+% of each foe's max health \(half on bosses\)\./g, ' to all foes.');
  if (game?.mode !== 'horde') return text;
  return text
    .replace(/when you enter a floor/g, 'when each wave starts')
    .replace(/Entering a floor deals (\d+) damage to all foes/g, 'Each new wave takes $1 damage as it arrives')
    .replace(/until the floor ends/g, 'until the next wave')
    .replace(/Every 3rd floor you enter/g, 'Every 3rd wave')
    .replace(/\bfloors\b/g, 'waves')
    .replace(/\bfloor\b/g, 'wave');
}

/** The Horde button wears a NEW badge until this date. */
const HORDE_NEW_UNTIL = Date.UTC(2026, 10, 17);

/** After the Daily: the three ways to keep playing, right under the run's stats. */
// ---------- the "Delve deeper" clip ----------
// A ten-second, silent look at Endless, Horde, the Night Shift and Story, shown once on the
function keepGoingHtml(): string {
  const n = dailyNumber();
  const saved = savedHorde();
  const h = meta.horde.day === n ? meta.horde : null;
  const horde = saved
    ? `Continue: wave ${saved.game.horde.wave}`
    : h ? `Best today: wave ${h.wave}` : HERO_BY_ID[hordeHero(n)].name;
  return `<div class="keep-going">
      <p class="endless-tease">Daily done. Keep going?${save.bestEndless ? ` Your Endless best: <b>floor ${save.bestEndless}</b>` : ''}<span class="endless-record"></span></p>
      <div class="keep-row">
        <button class="btn primary keep-btn" id="again">${pxi('infinity')} Endless<small>No limit<span class="keys-hint"> · Enter</span></small></button>
        <button class="btn keep-btn horde-btn" id="horde">${pxi('shield')} Horde #${n}<small>${horde}</small></button>
        <button class="btn keep-btn night-btn" id="keep-night">${pxi('moon')} Night Shift<small>Survive the night</small></button>
      </div>
      ${practiceButtonHtml()}
    </div>`;
}

function hordeButtonHtml(): string {
  const n = dailyNumber();
  const h = meta.horde.day === n ? meta.horde : null;
  const saved = savedHorde();
  if (saved) {
    const g = saved.game;
    return `<button class="btn horde-btn" id="horde">${pxi('shield')} Continue Horde #${n}<small>Wave ${g.horde.wave} · ${g.horde.score.toLocaleString()} pts · ${g.player.hp}/${g.player.maxHp} HP</small></button>
      <button class="link-btn horde-new" id="horde-new">Start a new Horde run</button>`;
  }
  // A "NEW" badge for the first weeks of the mode.
  const fresh = Date.now() < HORDE_NEW_UNTIL;
  return `<button class="btn horde-btn" id="horde">${fresh ? '<span class="new-badge">NEW</span>' : ''}${pxi('shield')} Horde #${n}<small>${
    h ? `Your best today: wave ${h.wave} · ${h.best.toLocaleString()} pts` : `Hold the crypt as the ${HERO_BY_ID[hordeHero(n)].name} · unlimited tries`
  }</small></button>`;
}

/** The Horde button (on the title and after the Daily): continue today's run, or start one. */
function wireHordeButton() {
  on('#horde', () => {
    const saved = savedHorde();
    if (saved) resumeHorde(saved.game, saved.seconds);
    else withTutorialOffer(() => startHorde());
  });
  on('#horde-new', () => {
    if (!window.confirm('Start over? Your unfinished Horde run will be lost.')) return;
    startHorde();
  });
}

function startHorde() {
  unlockAudio();
  clearHordeRun();
  const n = dailyNumber();
  challenge = null;
  storyRun = null;
  raidRun = null;
  showGame(new Game('horde', hashSeed('horde', n), n, { hero: hordeHero(n), pool: fullPool(), mercy: true, boons: true, surge: true, waves: true, magnet: true, armory: true, arsenal: true, volley: true, ...(n >= FAIR_DAILY ? { fair: true } : {}), ...(n >= LEAN_DAILY ? { lean: true } : {}), ...(n >= MISSILE_DAILY ? { missile: true } : {}), ...(n >= RETUNE_DAILY ? { retune: true } : {}) }));
  startClock();
  setMusicDepth(1);
  setMusicMood('crypt');
  hideOverlay();
  sfx.stairs();
  if (newLook()) {
    renderer.barHall();
    sfx.barDoors();
  }
  renderer.banner('HOLD THE CRYPT', '#f2c14e');
}

/** Back into today's Horde run, where it was left. */
function resumeHorde(g: Game, seconds: number) {
  unlockAudio();
  challenge = null;
  storyRun = null;
  raidRun = null;
  startClock(seconds);
  showGame(g);
  setMusicDepth(newLook() ? Math.max(1, g.horde.wave) : 1);
  setMusicMood('crypt');
  hideOverlay();
  sfx.stairs();
  renderer.banner(`WAVE ${g.horde.wave}`, '#f2c14e');
  if (g.phase === 'choose') showChoice();
  else if (g.phase === 'event') showEvent();
}

/** A results number that runs up to where it ended. */
function countUp(el: HTMLElement, to: number) {
  if (calmMotion() || to <= 0) return;
  const start = performance.now();
  const step = (now: number) => {
    if (!el.isConnected) return;
    const k = Math.min(1, Math.max(0, (now - start) / 900));
    el.textContent = Math.round(to * (1 - (1 - k) ** 3)).toLocaleString();
    if (k < 1) requestAnimationFrame(step);
  };
  el.textContent = '0';
  requestAnimationFrame(step);
}

/** The run is over: score, Souls, today's best, and the day's board. */
function finishHorde() {
  clearHordeRun();
  const g = game;
  const h = g.horde;
  const reward = finishHordeMeta(g.dailyNo, h.score, h.wave, g.kills, g.hordeFeats());
  celebrate(reward.feats);
  celebrateNotes([...featCosmetics(reward.feats.map((f) => f.id)), ...reward.unlocks]);
  setMusicMood('fallen');
  window.clearTimeout(overlayTimer);
  const share = `🛡️ One More Crypt · Horde #${g.dailyNo}\nWave ${h.wave} · ${h.score.toLocaleString()} pts · ×${h.bestMult} combo\nCan you hold the crypt longer?${PORTAL ? '' : `\n${siteUrl()}?ref=horde`}`;
  overlayTimer = window.setTimeout(() => {
    portalPlaying(false);
    if (reward.best) portalHappy();
    showOverlay('horde-results', `
      ${newLook() ? SCENE : '<div class="podium-medal">🛡️</div>'}
      <h2 class="podium-title">${reward.best ? 'New best!' : 'The crypt is overrun'}</h2>
      <p class="sub">Horde #${g.dailyNo} · the ${esc(HERO_BY_ID[g.hero].name)}${g.killedBy ? ` · slain by ${esc(killedByPhrase(g.killedBy))}` : ''}</p>
      <div class="horde-score"><b>${h.score.toLocaleString()}</b><span>points</span></div>
      <div class="run-stats">
        <div><b>${h.wave}</b><span>Wave</span></div>
        <div><b>${g.kills}</b><span>Kills</span></div>
        <div><b>×${h.bestMult}</b><span>Best combo</span></div>
      </div>
      <button class="btn primary retry-btn" id="horde-again">↻ Retry<small>Same arena, same hero</small></button>
      <p class="fine">Today's best: wave ${meta.horde.wave} · ${meta.horde.best.toLocaleString()} pts</p>
      <div class="souls-earned"><b>+${reward.souls} Souls</b><span>💀 ${meta.souls} to spend in the Ossuary</span></div>
      ${levelResultHtml(reward.level.before, reward.level.after)}
      ${ONLINE ? `<h3 class="shop-head">Today's Horde board</h3><p class="fine" id="horde-rank">Posting your run…</p><ol class="raid-top" id="horde-board"><li class="fine">Loading…</li></ol>` : ''}
      <button class="btn" id="horde-copy">Copy result</button>
      ${ONLINE && (!signedIn() || unclaimed()) ? claimInlineHtml(`You're on today's Horde board as ${unclaimed() ? esc(playerName()) : 'a guest'}. Type a name and your runs show under it.`) : ''}
      ${keepNameHtml()}
      <button class="btn" id="title">Title</button>`);
    const picture = overlay.querySelector<HTMLCanvasElement>('.choice-scene');
    if (picture) {
      // everything the run met, crowding in: the ones still standing first
      const fit = outfitFor(g.hero);
      const met: [EnemyKind, number][] = [['ghoul', 1], ['bat', 1], ['archer', 2], ['brute', 4], ['boss', 5], ['wraith', 6], ['abbot', 10], ['boneknight', 10], ['imp', 14], ['lich', 15], ['voideye', 18]];
      const kinds = [...g.alive.map((e) => e.kind), ...met.filter(([, from]) => h.wave >= from).reverse().map(([k]) => k), 'ghoul', 'ghoul', 'bat'] as EnemyKind[];
      hordeScene(picture, {
        hero: heroSprite(g.hero, g.relics, g.relicLog, fit.look, liveHead(fit.head)).normal,
        foes: kinds.slice(0, Math.min(10, 3 + Math.floor(h.wave / 2))).map((k) => enemyFrames(k).idle[0].normal),
        wave: h.wave,
        best: reward.best,
        death: Boolean(g.reaper),
      });
      countUp(overlay.querySelector<HTMLElement>('.horde-score b')!, h.score);
    }
    on('#horde-again', () => startHorde());
    on('#horde-copy', async () => toast((await copyText(share)) ? 'Copied!' : 'Copy failed'));
    // Once named, the board reloads with the new name on it, and the box goes.
    wireClaimInline(() => {
      // Named now: the box gives way to the prompt to keep that name.
      const claim = document.getElementById('claim-form');
      claim?.insertAdjacentHTML('afterend', keepNameHtml());
      claim?.remove();
      wireKeepName();
      if (ONLINE) void loadHordeBoard(g, false);
    }, () => showLogin(() => showTitle(), 'email'));
    wireKeepName();
    on('#title', () => {
      newGame('endless');
      showTitle();
    });
    if (ONLINE) void loadHordeBoard(g, reward.best);
  }, 900);
}

async function loadHordeBoard(g: Game, best: boolean) {
  const rank = document.getElementById('horde-rank');
  // Players without a name go on the board as a guest they can claim later.
  if (best && (signedIn() || (await ensureGuest()))) {
    const posted = await submitHorde({ daily_no: g.dailyNo, score: g.horde.score, wave: g.horde.wave, kills: g.kills, hero: g.hero, log: g.header() + g.log }).catch(() => null);
    if (rank?.isConnected) rank.textContent = posted ? `You're #${posted.rank} today.` : 'Could not post your run. Your best is saved here.';
  } else if (signedIn() && rank) rank.textContent = 'Only your best run of the day goes on the board.';
  const rows = await hordeBoard(g.dailyNo).catch(() => null);
  const list = document.getElementById('horde-board');
  if (!list) return;
  list.innerHTML = rows?.length
    ? rows.slice(0, 10).map((r, i) => {
        const hero = (HERO_BY_ID[r.hero as HeroId] ? r.hero : 'knight') as HeroId;
        const look = r.outfit_look && LOOK_BY_ID[r.outfit_look] ? r.outfit_look : '';
        const head = r.outfit_head && HEAD_BY_ID[r.outfit_head] ? r.outfit_head : '';
        const aura = auraClass(r.outfit_aura);
        return `<li><span>${['🥇', '🥈', '🥉'][i] ?? `${i + 1}.`} <img class="board-hero ${aura.cls}" style="${aura.style}" src="${heroPortrait(hero, {}, [], 2, look, head)}" alt="" width="20" height="20" /> <span class="no-tr">${esc(r.name)}</span>${levelBadgeHtml(r.earned)} <small>wave ${r.wave}</small></span><b>${r.score.toLocaleString()}</b></li>`;
      }).join('')
    : '<li class="fine">No one on the board yet. Be the first.</li>';
}

// ---------- Bring a friend ----------
// Each named player has a link (?invite=NAME). A new player who arrives through it and finishes a
// run counts for them: both get Souls, a random companion and the Kindred Cloak, and more friends bring more.

const INVITE_LADDER: { n: number; what: string }[] = [
  { n: 1, what: '🎨 Kindred Cloak (your friend gets one too)' },
  { n: 3, what: '✨ Kindred Flame, an aura' },
  { n: 5, what: '🎩 Lantern Hood, headwear' },
  { n: 10, what: '📜 The Crypt Crier, a golden title' },
];

const inviteUrl = (name: string) => `${siteUrl()}?invite=${encodeURIComponent(name)}&ref=invite`;

function inviteButtonHtml(): string {
  if (PORTAL) return '';
  const n = meta.invite.friends;
  return `<button class="btn invite-btn" id="invite">👥 Bring a friend<small>${n ? `${n} friend${n === 1 ? '' : 's'} brought · ` : ''}You both get ${INVITE_SOULS} Souls, a companion and a cloak</small></button>`;
}

/** ?invite=NAME: a friend sent you. Counted once you finish a run (new players only). */
function inviteFromLink() {
  try {
    const u = new URL(location.href);
    if (!u.searchParams.has('invite')) return;
    const name = (u.searchParams.get('invite') ?? '').trim().slice(0, 24);
    u.searchParams.delete('invite');
    history.replaceState(history.state, '', u.toString());
    if (!name || name.toLowerCase() === playerName().toLowerCase()) return;
    if (save.totals.runs > 2 || meta.invite.claimed || meta.invite.from) return;
    noteInvitedBy(name);
    window.setTimeout(() => toast(`👥 ${name} invited you! Finish a run: you both get ${INVITE_SOULS} Souls, a companion and a cloak.`), 1500);
  } catch {
    // A broken link: nothing to remember.
  }
}

/** After a run: if a friend invited you, this run counts for them (once). */
async function claimInviteIfDue() {
  const from = meta.invite.from;
  if (!ONLINE || !from || meta.invite.claimed) return;
  try {
    const name = await claimInvite(from);
    const gain = settleInvite(Boolean(name));
    if (name) {
      sfx.relic();
      toast(`👥 You and ${name} both earned ${gainText(gain)} and the Kindred Cloak! Find them in the Wardrobe.`);
      if (screen === 'death') document.querySelectorAll('.souls-earned span:last-child').forEach((el) => (el.textContent = `💀 ${meta.souls} to spend in the Ossuary`));
    }
  } catch {
    // Offline: try again after the next run.
  }
}

/** What an invite paid, in words: "500 Souls and the Belfry Bat". */
function gainText(g: InviteGain): string {
  const pets = g.pets.map((p) => `the ${p.name}`);
  return [g.souls ? `${g.souls} Souls` : '', ...pets].filter(Boolean).join(' and ') || 'a place by the fire';
}

/** Friends who've played since last time: say so, and what it unlocked. */
async function checkFriends() {
  const n = await myInvites().catch(() => null);
  if (n === null) return;
  const before = meta.invite.friends;
  const { fresh, gain } = noteFriends(n);
  if (!fresh) return;
  sfx.relic();
  const reward = [gainText(gain), ...INVITE_LADDER.filter((r) => r.n > before && r.n <= n).map((r) => r.what.replace(/ \(.*\)$/, ''))];
  toast(`👥 ${fresh === 1 ? 'A friend you invited' : `${fresh} friends you invited`} just played!${reward.length ? ` You got: ${reward.join(', ')}.` : ''}`);
  if (screen === 'title') showTitle();
}

/** The message a shared invite carries. With a floor, it's a dare. */
const inviteText = (floor = 0) =>
  floor > 1
    ? `I reached floor ${floor} in today's One More Crypt. One crypt, one try a day, free in your browser. Beat me:`
    : `I've been playing One More Crypt: a free daily roguelike in your browser. One crypt, one try a day. Come down with me:`;

/** Share (or copy) the player's invite link. False if they have no name yet to put on one. */
async function shareInvite(floor = 0): Promise<boolean> {
  const name = signedIn() && !unclaimed() ? playerName() : '';
  if (!name) return false;
  const url = inviteUrl(name);
  const text = inviteText(floor);
  if (navigator.share) {
    try {
      await navigator.share({ title: 'One More Crypt', text, url });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return true;
    }
  }
  toast((await copyText(`${text} ${url}`)) ? 'Invite copied! Paste it to a friend.' : 'Copy failed');
  return true;
}

/** The card over the Daily's results: what bringing a friend pays, and one button to send the link. */
function openInviteAsk(floor: number, stillHere: () => boolean, dailyNo = 0) {
  showInviteAsk({
    souls: INVITE_SOULS,
    floor,
    dailyNo,
    portrait: heroPortrait(meta.hero, {}, [], 6, 'kindred', outfitFor(meta.hero).head),
    pets: INVITE_PETS.map((p) => p.emoji).join(' '),
    stillHere,
    share: async () => {
      if (!(await shareInvite(floor))) showInvite(() => (lastResult ? showDeath(lastResult, false) : showTitle()));
    },
  });
}

/** Your link, what it earns, and how many friends it has brought. */
function showInvite(back: () => void) {
  // An invite link carries your name, so a guest picks one first.
  const name = signedIn() && !unclaimed() ? playerName() : '';
  const n = meta.invite.friends;
  const url = name ? inviteUrl(name) : '';
  const text = `I've been playing One More Crypt: a free daily roguelike in your browser. One crypt, one try a day. Come down with me:`;
  showOverlay('invite', `
    <h2>👥 Bring a friend</h2>
    <p class="sub">Send a friend your link. When they finish their first run, you both get ${INVITE_SOULS} Souls, a random companion to follow your hero, and the Kindred Cloak. Every friend you bring pays again and counts toward more.</p>
    <p class="invite-pets" aria-label="Companions you can find">${INVITE_PETS.map((p) => `<span class="${meta.pets.includes(p.id) ? 'got' : ''}" title="${esc(p.name)}">${p.emoji}</span>`).join('')}<small>${meta.pets.length}/${INVITE_PETS.length} companions found</small></p>
    <img class="hero-portrait aura-glow" style="--aura:#ffb35a" src="${heroPortrait(meta.hero, {}, [], 8, 'kindred', outfitFor(meta.hero).head)}" alt="Your hero in the Kindred Cloak" width="96" height="96" />
    <ul class="invite-ladder">
      ${INVITE_LADDER.map((r) => `<li class="${n >= r.n ? 'got' : ''}"><span>${n >= r.n ? '✓' : `${Math.min(n, r.n)}/${r.n}`}</span>${esc(r.what)}</li>`).join('')}
    </ul>
    ${name
      ? `<div class="invite-link"><input id="invite-url" type="text" readonly value="${esc(url)}" aria-label="Your invite link" /></div>
        <button class="btn primary" id="invite-share">📤 Share your link</button>
        <button class="btn" id="invite-copy">📋 Copy link</button>
        <p class="fine">Friends brought so far: <b>${n}</b>. A friend counts once they finish a run; it can take a moment to show up here. Only new players count.</p>
        ${giveawayOn() ? '<p class="fine giveaway-note">Until December 24, each new friend is also an extra entry in the beanie giveaway.</p>' : ''}`
      : `<p class="fine">Pick a name and sign in to get your own link, so friends know who sent them.</p>
        <button class="btn primary" id="invite-join">Get my link</button>`}
    <button class="btn" id="back">Back</button>`);
  on('#invite-join', () => showLogin(() => showInvite(back), 'claim'));
  on('#invite-copy', async () => toast((await copyText(url)) ? 'Link copied!' : 'Copy failed'));
  on('#invite-share', async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'One More Crypt', text, url });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    toast((await copyText(`${text} ${url}`)) ? 'Invite copied! Paste it to a friend.' : 'Copy failed');
  });
  on('#back', back);
  if (name) void checkFriends();
}

// ---------- story mode ----------
// Act I is played out in the world: walk Gravesend, talk to people in their homes, take
// their quests, and descend into the dungeons under it. Story runs are never saved
// mid-run or uploaded, and nothing in them touches the daily or the leaderboards.

interface StoryRun {
  quest: Quest;
  /** The floor the dungeon started on, for counting floors cleared with the hound. */
  start: number;
  hound: boolean;
}
let storyRun: StoryRun | null = null;

function houndJoined(): boolean {
  return meta.story.done.includes(2);
}

/** Fill in names in story text. Story text is ours, so only the substitutions need escaping. */
function storyText(text: string): string {
  return esc(text)
    .replace(/\{pet\}/g, esc(petName(meta.story.choices.hound)))
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

/** Story mode: Act I, The Bell Beneath, open to everyone. */
function storyOpen(): boolean {
  return true;
}

/** Grave Shift is closed: the Night Shift took its place. (What players bought from Mortimer stays theirs.) */
function graveShiftOpen(): boolean {
  return false;
}

// ---------- news for returning players ----------

const NEWS_KEY = 'omc:news';
const NEWS_ID = 'story-act1';

/** Has this player played before (so the news is news), and not yet seen it? */
function newsWaiting(): boolean {
  if (save.totals.runs === 0 && !save.tutorialDone) return false;
  try {
    return localStorage.getItem(NEWS_KEY) !== NEWS_ID;
  } catch {
    return false;
  }
}

function markNewsSeen() {
  try {
    localStorage.setItem(NEWS_KEY, NEWS_ID);
  } catch {
    // Private mode: it may show again next time, which is harmless.
  }
}

/** Finished Act I before the Bell-Ringer existed: tell them it's theirs. */
function bellNewsWaiting(): boolean {
  if (!storyDone(STORY_ALL)) return false;
  try {
    return localStorage.getItem('omc:news-bell') !== '1';
  } catch {
    return false;
  }
}

function showBellNews() {
  try {
    localStorage.setItem('omc:news-bell', '1');
    localStorage.setItem(NEWS_KEY, NEWS_ID);
  } catch {
    // Private mode: it may show again, which is harmless.
  }
  showOverlay('news', `
    <p class="news-tag">🔔 For finishing Act I</p>
    <h2>The Bell-Ringer is yours</h2>
    <img class="hero-portrait aura-glow" style="--aura:#c9a24a" src="${heroPortrait('bellringer', {}, [], 8, 'bellvestment', 'bellhelm')}" alt="The Bell-Ringer" width="96" height="96" />
    <p class="fine">A new hero, only for those who finished every quest of The Bell Beneath. Every 6th turn their bell rings, striking and stunning every foe beside them.</p>
    <ul class="news-list">
      <li>✨ The Great Bell: an aura, a tolling bell above your head</li>
      <li>🎨 Bell-Ringer's Vestment and 🎩 The Bell Helm</li>
      <li>📜 New titles: The Bell-Ringer and Hero of Gravesend</li>
      <li>🏰 The Great Bell now hangs in your Hall</li>
    </ul>
    <button class="btn primary" id="news-play">🔔 Play the Bell-Ringer<small>Endless Descent</small></button>
    <button class="btn" id="news-later">Later</button>`);
  on('#news-play', () => {
    meta.hero = 'bellringer';
    saveMeta();
    startRun('endless');
  });
  on('#news-later', showTitle);
}

/** Finished Act I's story: Act II Part 1 is open, and Mortimer has found the lid. */
function actTwoNewsWaiting(): boolean {
  if (!act2Open() || !meta.story.done.includes(4) || meta.story.done.includes(21)) return false;
  try {
    return localStorage.getItem('omc:news-act2') !== '1';
  } catch {
    return false;
  }
}

function showActTwoNews() {
  try {
    localStorage.setItem('omc:news-act2', '1');
    localStorage.setItem(NEWS_KEY, NEWS_ID);
  } catch {
    // Private mode: it may show again, which is harmless.
  }
  showOverlay('news', `
    <p class="news-tag">🔔 For finishing Act I</p>
    <h2>Act II · Part 1 is open</h2>
    <img class="hero-portrait story-face" src="${facePortrait('ambrose')}" alt="Brother Ambrose" width="96" height="96" />
    <p class="fine">The ground by the Warden's tower has sunk, and a great stone lid shows through the grass. Aldric is somewhere below it. Mortimer is waiting for you.</p>
    <ul class="news-list">
      <li>⛪ The Sunken Cloister, and Brother Ambrose</li>
      <li>📜 2 quests and 3 side quests</li>
      <li>🌫️ Plague mist, plague monks, a hold-out and a sleeping dormitory</li>
      <li>🎁 Story-only rewards: 3 cloaks, a mask, an aura and 4 titles</li>
      <li>🏅 Open the lid before 12 November: <b>First Down the Lid</b></li>
    </ul>
    <button class="btn primary story-btn" id="news-play">${pxi('book')} Go to Mortimer<small>Knock on his door</small></button>
    <button class="btn" id="news-later">Later</button>`);
  on('#news-play', () => {
    placeAtCottage();
    playStory();
  });
  on('#news-later', showTitle);
}

/** On opening the game: Act I of the story is out. */
function showStoryNews() {
  markNewsSeen();
  showOverlay('news', `
    <p class="news-tag">✨ New in One More Crypt</p>
    <h2>${pxi('book')} Story mode is open</h2>
    <p class="sub">Act I · The Bell Beneath</p>
    <img class="hero-portrait" src="${heroPortrait(meta.hero, {}, [], 8, outfitFor(meta.hero).look, outfitFor(meta.hero).head)}" alt="" width="96" height="96" />
    <p class="fine">Every midnight a bell tolls under the graveyard, and the whole crypt shuffles its furniture. Someone is ringing it. Help Mortimer the gravedigger find out who.</p>
    <ul class="news-list">
      <li>🗺️ Walk Gravesend and the Hollow, and meet its people</li>
      <li>⚔️ Four story quests and three side quests, each with its own crypt and boss</li>
      <li>🐕 Take in a crypt hound that fights beside you</li>
      <li>🎁 Story-only rewards: 5 cloaks, 4 headpieces, 5 auras and 9 titles, never sold</li>
      <li>🔔 Finish all of Act I to unlock a new hero: the Bell-Ringer</li>
    </ul>
    <button class="btn primary story-btn" id="news-play">📖 Begin the story<small>Knock on Mortimer's door</small></button>
    <button class="btn" id="news-later">Later<small>It's on the title screen whenever you're ready</small></button>`);
  on('#news-play', () => playStory());
  on('#news-later', showTitle);
}

/** A compact square on the title screen: an icon, a name and one short line. */
function titleTile(id: string, icon: string, name: string, sub: string, cls = ''): string {
  return `<button class="tile ${cls}" id="${id}"><span class="tile-icon">${icon}</span><span class="tile-name">${name}</span><small>${sub}</small></button>`;
}

/** A slim row of the title's "This week": what it is, one line on it, and a small mark at the end. */
function titleRow(id: string, icon: string, name: string, sub: string, mark = '', tint = 'var(--gold)', cls = ''): string {
  return `<button class="t-row ${cls}" id="${id}" style="--tint:${tint}"><span class="t-row-icon">${icon}</span><span class="t-row-text"><b>${name}</b><small>${sub}</small></span>${mark}<i class="t-row-go" aria-hidden="true">›</i></button>`;
}

/** The Night Shift's button wears a NEW badge for its first weeks. */
const NIGHT_NEW_UNTIL = Date.UTC(2026, 11, 1);

function nightButtonHtml(): string {
  const best = meta.grave?.nightKills ?? 0;
  const fresh = Date.now() < NIGHT_NEW_UNTIL;
  return `<button class="btn horde-btn night-btn" id="nightshift">${fresh ? '<span class="new-badge">NEW</span>' : ''}${pxi('moon')} The Night Shift<small>${
    best ? `Your best night: ${best.toLocaleString()} put down` : 'Survive the endless dead · relics fight for you'
  }</small></button>`;
}

const NIGHT_INTRO_KEY = 'omc:ns-intro';
function nightIntroSeen(): boolean {
  try {
    return localStorage.getItem(NIGHT_INTRO_KEY) === '1';
  } catch {
    return false;
  }
}

/** Before the first night: what it's about, in five lines. */
function showNightIntro() {
  const touch = matchMedia('(pointer: coarse)').matches;
  showOverlay('nightshift-intro', `
    <h2>${pxi('moon')} The Night Shift</h2>
    <p class="sub">The dead come from every side, and they never stop.</p>
    <div class="ns-intro">
      <div><span>🕹️</span><p><b>Keep moving.</b> ${touch ? 'Use the stick at the bottom.' : 'WASD or the arrow keys.'} Your relics attack on their own.</p></div>
      <div><span>💀</span><p><b>Grow stronger.</b> The dead drop souls. Fill the bar to take a new relic, or sharpen one you have.</p></div>
      <div><span>💨</span><p><b>Dash</b> (${touch ? 'the 💨 button' : 'Space'}) to slip through anything. Don't stand still: the dead claw up from below.</p></div>
      <div><span>☠️</span><p><b>A boss rises every minute and a half</b>, two at a time after ten minutes. Dodge their bolts, and step out of the red lanes before they burst. Last 20 minutes and dawn breaks.</p></div>
      <div><span>🏆</span><p><b>Put down as many as you can.</b> Your best night goes on the leaderboard.</p></div>
    </div>
    <button class="btn primary" id="ns-start">Start the night</button>
    <button class="btn" id="back">Back</button>`);
  on('#ns-start', () => {
    try {
      localStorage.setItem(NIGHT_INTRO_KEY, '1');
    } catch {
      /* shown again next time */
    }
    showNightShift(showTitle);
  });
  on('#back', showTitle);
}


/** Where the story is up to, for the title's Story button. */
function storyProgress(): string {
  const main = MAIN_QUESTS.filter((q) => meta.story.done.includes(q.n)).length;
  const next = MAIN_QUESTS.find((q) => !meta.story.done.includes(q.n));
  const two = ACT2_MAIN.filter((q) => meta.story.done.includes(q.n)).length;
  const three = ACT3_MAIN.filter((q) => meta.story.done.includes(q.n)).length;
  const sub = next
    ? main ? `Act I · ${main}/${MAIN_QUESTS.length}` : 'Start Act I'
    : !act2Open() ? 'Act II opens Friday'
    : two < ACT2_MAIN.length ? (two ? `Act II · ${two}/${ACT2_MAIN.length}` : 'Act II is open')
    : !act3Open() ? 'Act II complete'
    : three === ACT3_MAIN.length ? 'Act III complete' : three ? `Act III · ${three}/${ACT3_MAIN.length}` : '❄️ Act III is open';
  return sub;
}

/** The Act II teaser: what's under the lid, and a way to tell us what you want down there. */
function showActTwo(back: () => void) {
  const open = act2Open();
  const ready = open && meta.story.done.includes(4);
  showOverlay('act2', `
    <canvas class="act2-art" id="act2-art" width="320" height="200" aria-label="The Plague Abbot in green fog, a great bell behind him"></canvas>
    <p class="act2-kicker">${open ? 'Part 1 open' : 'Part 1 opens this Friday'}</p>
    <h2 class="act2-title">Act II: The Plague Abbot</h2>
    <p class="act2-quote">"It was never a door. It was a lid."</p>
    <p class="sub">Beneath the Warden's lid lies the Sunken Cloister, where the Abbot's monks still keep their vigil. Someone rings the bell every night now. The graves of Gravesend grow restless, a green sickness creeps up the wells, and Aldric is somewhere below.</p>
    <ul class="act2-list">
      <li>⛪ <b>${open ? 'Open now' : 'Friday'}:</b> the Sunken Cloister and Brother Ambrose</li>
      <li>📜 2 quests and 3 side quests</li>
      <li>🌫️ Plague mist: it hides the monks and bites if you linger</li>
      <li>🕯️ Vespers: hold out against four waves of the choir</li>
      <li>💤 The Dormitory: sneak past the sleeping monks</li>
      <li>✨ New story-only cloaks, a mask, an aura and titles</li>
      <li>🔔 <b>Part 2:</b> the bell shaft, the Plague Abbot and Aldric's fate</li>
    </ul>
    ${!open
      ? `<p class="act2-ready">🔔 The lid opens this Friday, 30 October. ${meta.story.done.includes(4) ? 'You finished Act I: you will be among the first down.' : "Finish Act I's main story before then to be among the first down."}</p>${meta.story.done.includes(4) ? '' : '<button class="btn story-btn" id="act2-story">📖 Continue Act I</button>'}`
      : ready
      ? `<p class="act2-ready">🔔 Mortimer has found a lid. Open it before 12 November for <b>First Down the Lid</b>.</p><button class="btn primary story-btn" id="act2-story">📖 Go to Mortimer</button>`
      : `<p class="act2-ready">Finish Act I's main story first: the Bone Warden waits.</p><button class="btn story-btn" id="act2-story">📖 Continue Act I</button>`}
    <button class="btn" id="act2-idea">💡 Tell us what you want in Part 2</button>
    ${discordBtn}
    <button class="btn" id="back">Back</button>`);
  on('#act2-story', () => {
    if (ready && !meta.story.done.includes(21) && !meta.story.active.includes(21)) placeAtCottage();
    playStory();
  });
  on('#act2-idea', () => showFeedback(() => showActTwo(back), 'idea', 'What would you love to see in Act II Part 2? A quest, a monster, a reward, anything.'));
  on('#back', back);
  animateActTwo($('act2-art') as HTMLCanvasElement);
}

/** Fog, a swaying bell and the Abbot, until the panel closes. */
function animateActTwo(cv: HTMLCanvasElement) {
  const ctx = cv.getContext('2d')!;
  const abbot = sprites().abbot.normal;
  const W = cv.width, H = cv.height;
  const motes = Array.from({ length: 26 }, (_, i) => ({ x: (i * 53) % W, y: 120 + ((i * 37) % 80), r: 18 + ((i * 13) % 26), v: 0.15 + (i % 5) * 0.06 }));
  const t0 = performance.now();
  const frame = (now: number) => {
    if (screen !== 'act2' || !cv.isConnected) return;
    const t = (now - t0) / 1000;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0a0f0b');
    sky.addColorStop(1, '#14261a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // The bell, swinging slowly behind everything.
    const swing = Math.sin(t * 0.9) * 0.12;
    ctx.save();
    ctx.translate(W / 2, 8);
    ctx.rotate(swing);
    ctx.fillStyle = '#1f2a22';
    ctx.fillRect(-2, 0, 4, 22);
    ctx.beginPath();
    ctx.moveTo(-26, 30);
    ctx.quadraticCurveTo(-30, 82, -54, 96);
    ctx.lineTo(54, 96);
    ctx.quadraticCurveTo(30, 82, 26, 30);
    ctx.quadraticCurveTo(0, 16, -26, 30);
    ctx.fill();
    ctx.fillStyle = '#2c3b30';
    ctx.fillRect(-54, 92, 108, 5);
    ctx.restore();
    // A toll every few seconds: a ring of green light.
    const toll = (t % 4) / 4;
    if (toll < 0.5) {
      ctx.strokeStyle = `rgba(140,220,120,${0.5 - toll})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(W / 2, 100, 30 + toll * 260, 10 + toll * 70, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // The Abbot, bobbing in the mist.
    ctx.imageSmoothingEnabled = false;
    const s = 9;
    const bob = Math.round(Math.sin(t * 2) * 2);
    ctx.fillStyle = 'rgba(120,220,110,0.18)';
    ctx.beginPath();
    ctx.ellipse(W / 2, 182, 46, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(abbot, W / 2 - (abbot.width * s) / 2, 76 + bob, abbot.width * s, abbot.height * s);
    // Glowing eyes on the toll.
    if (toll < 0.25) {
      ctx.fillStyle = `rgba(170,255,140,${0.8 - toll * 3})`;
      ctx.fillRect(W / 2 - 18, 76 + bob + 4 * s, 6, 6);
      ctx.fillRect(W / 2 + 9, 76 + bob + 4 * s, 6, 6);
    }
    // Plague mist drifting across the floor.
    for (const m of motes) {
      const x = ((m.x + t * m.v * 40) % (W + 80)) - 40;
      const g = ctx.createRadialGradient(x, m.y, 0, x, m.y, m.r);
      g.addColorStop(0, 'rgba(110,190,100,0.22)');
      g.addColorStop(1, 'rgba(110,190,100,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - m.r, m.y - m.r, m.r * 2, m.r * 2);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Act III: the Long Night. What it is, and the way in (it needs Act II finished). */
function showActThree(back: () => void) {
  const ready = meta.story.done.includes(25);
  const started = ACT3_QUESTS.some((q) => meta.story.done.includes(q.n) || meta.story.active.includes(q.n));
  const three = ACT3_QUESTS.filter((q) => meta.story.done.includes(q.n)).length;
  showOverlay('act3', `
    <canvas class="act2-art act3-art" id="act3-art" width="320" height="200" aria-label="A tall figure in a crown of icicles stands at a black door in the ice, while snow falls"></canvas>
    <p class="act2-kicker act3-kicker">❄️ Midwinter · ${three === ACT3_QUESTS.length ? 'Complete' : three ? `${three}/${ACT3_QUESTS.length} quests done` : 'Open now'}</p>
    <h2 class="act2-title act3-title">Act III: The Long Night</h2>
    <p class="act2-quote">"May I come in?"</p>
    <p class="sub">It is snowing in Gravesend for the first time in four hundred years. Something under everything is knocking, three times every night, very politely. Mortimer knows what it is. Mortimer would rather not say.</p>
    <ul class="act2-list">
      <li>❄️ The Frozen Mere: a new place south of the village</li>
      <li>📜 4 quests and 2 side quests, deeper than ever: floors 11 to 20</li>
      <li>🕯️ Light the Midwinter Beacon and hold back the cold</li>
      <li>🎶 Find the lost carollers asleep in the Carol Barrow</li>
      <li>👑 The Midwinter Guest: a new boss, and a choice at the end of the longest night</li>
      <li>✨ Story-only rewards: 3 cloaks, a crown, earmuffs, 2 auras and 6 titles</li>
    </ul>
    ${ready
      ? `<p class="act2-ready">${started ? '❄️ Pick up where you left off.' : '❄️ Mortimer has something to show you. It is under the kettle.'}</p><button class="btn primary story-btn" id="act3-story">${pxi('book')} ${started ? 'Continue Act III' : 'Go to Mortimer'}</button>`
      : `<p class="act2-ready">Finish Act II first: the Plague Abbot is waiting at the bottom of the Bell Shaft.</p><button class="btn story-btn" id="act3-story">${pxi('book')} Continue the story</button>`}
    <button class="btn" id="back">Back</button>`);
  on('#act3-story', () => {
    if (ready && !started) placeAtCottage();
    playStory();
  });
  on('#back', back);
  animateActThree($('act3-art') as HTMLCanvasElement);
}

/** The Guest at its door in the ice, snow falling, the knocker lifting three times. */
function animateActThree(cv: HTMLCanvasElement) {
  const ctx = cv.getContext('2d')!;
  const guest = sprites().guest.normal;
  const W = cv.width, H = cv.height;
  const flakes = Array.from({ length: 70 }, (_, i) => ({ x: (i * 47) % W, y: (i * 89) % H, v: 10 + (i % 7) * 5, d: (i % 5) * 0.7 }));
  const t0 = performance.now();
  const still = calmMotion();
  const frame = (now: number) => {
    if (screen !== 'act3' || !cv.isConnected) return;
    const t = (now - t0) / 1000;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#060a14');
    sky.addColorStop(1, '#16233a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // The black door in the ice, with the knocker on the wrong side.
    ctx.fillStyle = '#26344a';
    ctx.fillRect(W / 2 + 40, 50, 70, 130);
    ctx.fillStyle = '#05070c';
    ctx.fillRect(W / 2 + 48, 58, 54, 122);
    const knock = still ? 0 : t % 4;
    const lift = knock < 1.2 ? Math.max(0, Math.sin(knock * Math.PI * 2.5)) * 6 : 0;
    ctx.fillStyle = '#c9a24a';
    ctx.fillRect(W / 2 + 70, 104 - lift, 10, 3);
    ctx.fillRect(W / 2 + 73, 96 - lift, 4, 10);
    // Ice on the floor.
    ctx.fillStyle = '#a8c8e0';
    ctx.fillRect(0, 180, W, 20);
    ctx.fillStyle = 'rgba(230, 246, 255, 0.5)';
    for (let x = 0; x < W; x += 23) ctx.fillRect(x, 182 + ((x * 7) % 5), 9, 1);
    // The Guest, tall and patient, a lantern glowing.
    const s = 9;
    const bob = still ? 0 : Math.sin(t * 1.4) * 2;
    const gx = W / 2 - 90;
    const glow = ctx.createRadialGradient(gx + 60, 120, 0, gx + 60, 120, 70);
    glow.addColorStop(0, 'rgba(242, 193, 78, 0.22)');
    glow.addColorStop(1, 'rgba(242, 193, 78, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(gx - 20, 40, 160, 150);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(guest, gx, 74 + bob, guest.width * s, guest.height * s);
    // Snow.
    ctx.fillStyle = '#e6f6ff';
    for (const f of flakes) {
      const y = still ? f.y : (f.y + t * f.v) % H;
      const x = still ? f.x : (f.x + Math.sin(t + f.d) * 6 + W) % W;
      ctx.fillRect(x, y, f.v > 30 ? 2 : 1, f.v > 30 ? 2 : 1);
    }
    if (!still) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Midwinter is here: once a season, on opening the game, say what came with the snow. */
function midwinterNewsWaiting(): boolean {
  if (!act3Open() || !seasonOpen('midwinter', centralDate())) return false;
  try {
    return localStorage.getItem('omc:news-midwinter-2026') !== '1';
  } catch {
    return false;
  }
}

function showMidwinterNews() {
  try {
    localStorage.setItem('omc:news-midwinter-2026', '1');
  } catch {
    // Private mode: it may show again, which is harmless.
  }
  const ready = meta.story.done.includes(25);
  showOverlay('news', `
    <p class="news-tag">❄️ Midwinter has come to the crypt</p>
    <h2>${pxi('snowflake')} Midwinter</h2>
    <p class="sub">Until January 6</p>
    <img class="hero-portrait story-face" src="${facePortrait('guest')}" alt="The Midwinter Guest" width="96" height="96" />
    <p class="fine">Snow is falling on Gravesend for the first time in four hundred years, and every crypt is dressed for the season. Under everything, something is knocking. Politely.</p>
    <ul class="news-list">
      <li>📖 <b>Act III: The Long Night</b>: the Frozen Mere, 4 quests and 2 side quests, and the Midwinter Guest${ready ? '' : ' (finish Act II to begin)'}</li>
      <li>🎁 <b>The Twelve Gifts</b>: finish a run on any Midwinter day to open the next gift</li>
      <li>❄️ Icicles, holly and festive candles in every crypt, and snow on the title</li>
      <li>🧣 Midwinter cloaks and headwear in the Ossuary</li>
    </ul>
    ${ready ? `<button class="btn primary story-btn" id="news-play">${pxi('book')} Play Act III<small>Mortimer is under the kettle</small></button>` : `<button class="btn primary" id="news-play">${pxi('book')} Continue the story</button>`}
    <button class="btn" id="news-later">Later</button>`);
  on('#news-play', () => {
    if (ready && !ACT3_QUESTS.some((q) => meta.story.done.includes(q.n) || meta.story.active.includes(q.n))) placeAtCottage();
    playStory();
  });
  on('#news-later', showTitle);
}

/** Into the world for the story: straight to Mortimer's door the first time. */
function playStory() {
  if (!meta.story.active.length && !meta.story.done.length) placeAtCottage();
  enterHollow();
}

function storyState(): StoryState {
  return meta.story;
}

/** Talking to someone in the world: hand in, take on, be reminded, or just chat. */
function talkTo(npc: NpcId) {
  const c = conversation(npc, storyState());
  talk(c.lines, () => {
    if (c.accept) {
      acceptQuest(c.accept);
      sfx.relic();
      toast(`📜 New quest: ${QUEST_BY_N[c.accept].title}`);
    }
    if (c.turnIn) return finishQuest(QUEST_BY_N[c.turnIn], enterHollow);
    enterHollow();
  });
}

/** A quest is over: pay out, and say what was unlocked. */
function finishQuest(q: Quest, then: () => void) {
  const result = completeQuest(q.n, q.souls);
  if (result.feat) celebrate([result.feat]);
  if (!result.first) return then();
  const unlocked =
    q.n === 1 ? "🎨 Gravedigger's Coat: a new cloak. 📜 New title: Gravedigger's Apprentice."
    : q.n === 2 ? `🐕 ${esc(petName(meta.story.choices.hound))} the Crypt Hound joins you. It trots behind you everywhere (it only fights in the story). 🎨 Houndhide: a new cloak. 📜 New title: Friend of Hounds.`
    : q.n === 3 ? "🎨 Aldric's Mantle: a new cloak. ✨ Spectral Vigil: a new aura. 📜 New title: Aldric's Squire."
    : q.n === 4 ? "🎩 The Warden's Keys: new headwear. ✨ Toll of the Bell: a new aura. 📜 New title: Bell-Seeker."
    : q.n === 11 ? "🎨 The Widow's Shawl: a new cloak. ✨ Wishing Well: a new aura. 📜 New title: Ring Finder."
    : q.n === 12 ? "🎩 Smith's Goggles: new headwear. 📜 New title: Coal Runner."
    : q.n === 13 ? "🎩 Bess's Kerchief: new headwear. 📜 New title: Tavern Regular."
    : q.n === 21 ? "⛪ The Sunken Cloister is open: take the old stair at the bottom of the chapel grounds. 🎨 Monk's Habit: a new cloak. 📜 New title: Down the Lid."
    : q.n === 22 ? '✨ Vespers Candles: a new aura. 📜 New title: Brother of the Cloister.'
    : q.n === 31 ? '🎨 The Plague Coat: a new cloak.'
    : q.n === 32 ? "🎩 The Physician's Mask: new headwear. 📜 New title: Physician."
    : q.n === 33 ? '🎨 The Choir Robe: a new cloak. 📜 New title: Keeper of the Hymn.'
    : q.n === 23 ? '🎨 The Bell-Rope Cloak: a new cloak. 📜 New title: Shaft-Climber.'
    : q.n === 24 ? '✨ Three Notes: a new aura. 📜 New title: Hymn-Ringer.'
    : q.n === 25 ? "🎨 The Abbot's Cope: a new cloak. ✨ The Silent Bell: a new aura. 📜 New title: Bellbreaker."
    : q.n === 34 ? "🎨 The Founder's Apron: a new cloak. 📜 New title: Bell-Founder."
    : q.n === 41 ? '❄️ The Frozen Mere is open: take the path south out of the village. 🎨 The Rimewalker: a new cloak. 📜 New title: Answered the Door.'
    : q.n === 42 ? '🎨 The Hearthkeeper: a new cloak. 📜 New title: Keeper of the Hearth Book.'
    : q.n === 43 ? '✨ Beacon Fire: a new aura. 📜 New title: Beacon-Lighter.'
    : q.n === 44 ? '🎩 The Crown of Rime: new headwear. ✨ The Long Night: a new aura. 📜 New title: Guest of Honour.'
    : q.n === 51 ? "🎩 Pip's Earmuffs: new headwear. 📜 New title: Salt Runner."
    : q.n === 52 ? "🎨 Harold's Scarf: a new cloak. 📜 New title: One of the Waits."
    : '';
  // The last quest of the act: the Bell-Ringer and everything that comes with them.
  const actDone = !q.act && storyDone(STORY_ALL);
  const act = actDone
    ? `<div class="act-done">
        <b>🔔 Act I complete</b>
        <img class="hero-portrait aura-glow" style="--aura:#c9a24a" src="${heroPortrait('bellringer', {}, [], 8, 'bellvestment', 'bellhelm')}" alt="The Bell-Ringer" width="96" height="96" />
        <p><b>The Bell-Ringer</b> joins your heroes. Every 6th turn their bell rings, striking and stunning every foe beside them. Choose them for Endless.</p>
        <ul>
          <li>✨ The Great Bell: an aura, a tolling bell above your head</li>
          <li>🎨 Bell-Ringer's Vestment and 🎩 The Bell Helm</li>
          <li>📜 Titles: The Bell-Ringer and Hero of Gravesend</li>
          <li>✨ Light of Gravesend: an aura</li>
          <li>🏰 The Great Bell now hangs in your Hall</li>
        </ul>
      </div>`
    : '';
  sfx.relic();
  showOverlay('story-won', `
    <div class="won-rays" aria-hidden="true"></div>
    <div class="podium-medal">${q.side ? '📜' : '🔔'}</div>
    <h2 class="podium-title">${esc(q.title)}</h2>
    <p class="sub">${q.side ? 'Side quest complete' : 'Quest complete'}</p>
    <div class="souls-earned"><b>+${result.souls} Souls</b><span>💀 ${meta.souls} to spend in the Ossuary</span></div>
    ${unlocked ? `<ul class="won-list">${unlocked.split(/(?<=\.)\s+(?=\p{Extended_Pictographic})/u).map((u) => `<li>${u}</li>`).join('')}</ul>` : ''}
    ${facePortrait(q.giver) ? `<p class="won-from"><img src="${facePortrait(q.giver)}" alt="" width="40" height="40" /> With thanks from ${esc(SPEAKERS[q.giver])}</p>` : ''}
    ${act}
    ${q.n === 4 || actDone ? `<p class="talk-quip">${act2Open() ? 'Act II: The Plague Abbot is open. Mortimer has found a lid.' : 'Act II: The Plague Abbot opens this Friday.'}</p><button class="btn act2-btn" id="act2">🔔 About Act II</button>` : ''}
    ${q.n === 25 ? '<div class="act-done"><b>🔔 Act II complete</b><p>The bells of the Sunken Cloister are silent, and Gravesend sleeps through the night. Its people have come back out into the streets.</p><p class="fine">Something is knocking under the sanctum. Act III is on its way.</p></div>' : ''}
    ${q.act === 2 && q.n !== 25 && ACT2_QUESTS.every((x) => meta.story.done.includes(x.n)) ? '<p class="talk-quip">That is every quest in Act II. Gravesend thanks you.</p>' : ''}
    ${q.n === 44 ? `<div class="act-done midwinter"><b>❄️ Act III complete</b><p>${meta.story.choices.guest === 'chair' ? 'The Guest sat the longest night by the fire at the Last Orders and went home across the mere at dawn, warm at last. Mortimer stayed: someone has to carry the soup next year.' : 'The Guest went back below the ice to wait for next Midwinter, and Mortimer is practising good evening for when it comes.'}</p><p class="fine">The longest night is over. Happy Midwinter.</p></div>` : ''}
    ${q.act === 3 && q.n !== 44 && ACT3_QUESTS.every((x) => meta.story.done.includes(x.n)) ? '<p class="talk-quip">That is every quest in Act III. Gravesend is warm again.</p>' : ''}
    <button class="btn primary" id="back">Continue</button>`);
  on('#act2', () => showActTwo(then));
  on('#back', then);
}

// Some doors lead further down as the story goes on: the Bell Shaft to the Ringing Chamber and
// the Abbot's Sanctum, the Old Mine to the Deep Seam.
const DOOR_CHAINS: Record<number, number[]> = { 23: [23, 24, 25], 12: [12, 34] };

/** The quest a door serves right now: one you're on, else the next to take, else the last one done. */
function doorQuest(n: number): number {
  const chain = DOOR_CHAINS[n];
  if (!chain) return n;
  const st = (k: number) => questStatus(QUEST_BY_N[k], storyState());
  return chain.find((k) => st(k) === 'active') ?? chain.find((k) => st(k) === 'available' && k !== chain[0] && st(chain[0]) === 'done') ?? [...chain].reverse().find((k) => ['done', 'cleared'].includes(st(k))) ?? chain[0];
}

/** The door in the world that leads to a quest's dungeon. */
function doorOf(n: number): number {
  return Number(Object.keys(DOOR_CHAINS).find((k) => DOOR_CHAINS[Number(k)].includes(n)) ?? n);
}

/** A dungeon's door in the world: open once its quest is taken, barred until then. */
function dungeonDoor(door: number): { open: boolean; title: string; text: string } {
  const n = doorQuest(door);
  const q = QUEST_BY_N[n];
  if (!q) return { open: false, title: 'Sealed', text: 'Nothing but stone.' };
  const status = questStatus(q, storyState());
  if (q.act === 2 && status === 'locked' && !act2Open()) return { open: false, title: q.dungeon.name, text: 'Something heavy shifts beneath the stone. Act II opens this Friday.' };
  // (Act III's first door is a trapdoor in Mortimer's cottage: before Midwinter it is only floorboards)
  if (q.act === 3 && status === 'locked' && !act3Open()) return { open: false, title: 'A loose floorboard', text: 'Just floorboards, under the rug, under the kettle. A draught comes up round the edges. Mortimer says to leave it.' };
  if (status === 'locked' || status === 'available') return { open: false, title: q.dungeon.name, text: q.barred };
  const [a, b] = q.dungeon.floors;
  const done = status === 'done' || status === 'cleared';
  return {
    open: true,
    title: q.dungeon.name,
    text: `${done ? 'You have been down here before. The way is still open, if you want the Souls.' : `Quest: ${q.title}.`} Floors ${a}-${b}${q.dungeon.boss ? ', and something waiting at the bottom' : ''}.`,
  };
}

/** Pick a hero, maybe summon a ghost, then descend. */
function beginDungeon(q: Quest) {
  showHeroSelect(
    () => (q.dungeon.summon && ONLINE ? showSummon(q, enterHollow) : startStory(q, null)),
    enterHollow,
    `${esc(q.dungeon.name)} · any hero you own`,
  );
}

/** "Act I: main 4/4 · side 3/3", for the quest log. */
function actCount(name: string, quests: Quest[]): string {
  const has = (q: Quest) => meta.story.done.includes(q.n);
  const main = quests.filter((q) => !q.side);
  const side = quests.filter((q) => q.side);
  return `${name}: main ${main.filter(has).length}/${main.length} · side ${side.filter(has).length}/${side.length}`;
}

/** What the story has made you so far (BoneCrow420's idea): shown in the quest log. */
function strengthLine(): string {
  if (!storyLevelLive()) return '';
  const act = meta.story.done.includes(25) && act3Open() ? 3 : meta.story.done.includes(4) && act2Open() ? 2 : 1;
  const lv = storyLevel(meta.story.done, act);
  const parts = [
    lv.atk ? `+${lv.atk} attack` : '',
    lv.hp ? `+${lv.hp} max HP` : '',
    lv.double ? 'Some relics come as two' : '',
  ].filter(Boolean);
  return parts.length ? `<p class="fine">💪 <b>Story strength:</b> ${parts.join(' · ')}</p>` : '';
}

/** The quest log: what you're on, where to go, and the journal of things you've found. */
function showQuests(back: () => void = enterHollow) {
  const s = storyState();
  const row = (q: Quest) => {
    const st = questStatus(q, s);
    const where = st === 'cleared' && q.turnIn ? `Report back to ${SPEAKERS[q.giver]}.` : st === 'done' ? `Done · ${q.reward}` : q.hint;
    return `<div class="quest ${st}"><b>${st === 'done' ? '✅' : st === 'cleared' ? '❔' : '📜'} ${esc(q.title)}</b><span>${esc(where)}</span></div>`;
  };
  const current = QUESTS.filter((q) => ['active', 'cleared'].includes(questStatus(q, s)));
  const open = QUESTS.filter((q) => questStatus(q, s) === 'available');
  const done = QUESTS.filter((q) => questStatus(q, s) === 'done');
  const lore = meta.story.journal.filter((id) => LORE[id]);
  showOverlay('quests', `
    <h2>${esc(s.done.includes(25) && act3Open() ? ACT3_TITLE : s.done.includes(4) && act2Open() ? ACT2_TITLE : ACT_TITLE)}</h2>
    <p class="sub">${actCount('Act I', ACT1_QUESTS)}${s.done.includes(4) ? (act2Open() ? `<br>${actCount('Act II', ACT2_QUESTS)}` : '<br>Act II opens this Friday.') : ''}${s.done.includes(25) && act3Open() ? `<br>${actCount('Act III', ACT3_QUESTS)}` : ''}</p>
    ${strengthLine()}
    ${houndJoined() ? `<p class="fine">🐕 ${esc(petName(meta.story.choices.hound))} fights beside you in the story · bond ${meta.story.bond}</p>` : ''}
    ${worldMapHtml(
      current.filter((q) => questStatus(q, s) === 'active').map((q) => doorOf(q.n)),
      [...current.filter((q) => questStatus(q, s) === 'cleared' && q.turnIn), ...open].map((q) => q.giver),
      (id) => (id === 'mere' ? s.done.includes(41) : id !== 'cloister' || s.done.includes(21)),
    )}
    <h3 class="shop-head">On the go</h3>
    <div class="quests">${current.length ? current.map(row).join('') : '<p class="fine">Nothing yet. Look for a ! over someone\'s head.</p>'}</div>
    ${open.length ? `<h3 class="shop-head">Someone needs help</h3><div class="quests">${open.map((q) => `<div class="quest available"><b>❗ ${esc(q.title)}</b><span>Talk to ${esc(SPEAKERS[q.giver])}.</span></div>`).join('')}</div>` : ''}
    ${done.length ? `<h3 class="shop-head">Done</h3><div class="quests">${done.map(row).join('')}</div>` : ''}
    <h3 class="shop-head">Journal <small>${lore.length}/${LORE_COUNT}</small></h3>
    <div class="quests">${lore.length ? lore.map((id) => `<div class="quest lore"><b>${esc(LORE[id].title)}</b><span>${esc(LORE[id].text)}</span></div>`).join('') : '<p class="fine">Look closer at things that glow in people\'s homes.</p>'}</div>
    <button class="btn primary" id="back">Back</button>`);
  on('#back', back);
}

/** What was on screen when a conversation began (the world, or the crypt), to play it out over. */
function sceneShot(): string {
  try {
    const world = document.querySelector<HTMLCanvasElement>('#hollow-canvas');
    if (world?.width) return world.toDataURL('image/jpeg', 0.8);
    if (game && overlay.hidden) return canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    // no picture: the conversation plays over the dark
  }
  return '';
}

/** Spell a line out letter by letter. Returns how to finish it at once (false when already done). */
function typeOut(p: HTMLElement, onDone: () => void): () => boolean {
  if (calmMotion()) {
    onDone();
    return () => false;
  }
  const parts: { text: string; on: HTMLElement; off: HTMLElement }[] = [];
  const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walk.nextNode()) nodes.push(walk.currentNode as Text);
  for (const node of nodes) {
    const on = document.createElement('span');
    const off = document.createElement('span');
    off.style.visibility = 'hidden';
    off.textContent = node.data;
    parts.push({ text: node.data, on, off });
    node.replaceWith(on, off);
  }
  const total = parts.reduce((n, x) => n + x.text.length, 0);
  let shown = 0;
  const paint = () => {
    let left = shown;
    for (const x of parts) {
      const n = Math.max(0, Math.min(x.text.length, left));
      x.on.textContent = x.text.slice(0, n);
      x.off.textContent = x.text.slice(n);
      left -= n;
    }
  };
  const timer = window.setInterval(() => {
    if (!p.isConnected) return window.clearInterval(timer);
    shown = Math.min(total, shown + 2);
    paint();
    if (shown >= total) {
      window.clearInterval(timer);
      onDone();
    }
  }, 22);
  return () => {
    if (shown >= total) return false;
    shown = total;
    paint();
    window.clearInterval(timer);
    onDone();
    return true;
  };
}

function talk(lines: Line[], done: () => void, heading = '') {
  let i = 0;
  const scene = sceneShot();
  const backdrop = `<div class="talk-scene" ${scene ? `style="background-image:url(${scene})"` : ''}></div><i class="talk-bar top"></i><i class="talk-bar bottom"></i>`;
  const next = () => {
    const line = lines[i++];
    if (!line) return done();
    // A cutscene: a few seconds of animated scene, then the conversation carries on.
    if ('scene' in line) return playScene(line.scene, next);
    if ('key' in line) {
      const picked = meta.story.choices[line.key];
      // Replays skip a choice already made, but still play out its result.
      const chosen = picked ? line.options.find((o) => o.value === picked) : undefined;
      if (chosen) {
        lines = [...lines.slice(0, i), ...chosen.then, ...lines.slice(i)];
        return next();
      }
      showOverlay('talk', `${backdrop}
        <div class="talk-stage">
        ${heading ? `<p class="talk-head">${esc(heading)}</p>` : ''}
        <p class="talk-prompt">${storyText(line.prompt)}</p>
        ${line.options.map((o, k) => `<button class="btn ${k === 0 ? 'primary' : ''}" data-opt="${k}">${esc(o.label)}</button>`).join('')}
        </div>`);
      overlay.querySelectorAll<HTMLButtonElement>('[data-opt]').forEach((b) =>
        b.addEventListener('click', () => {
          const o = line.options[Number(b.dataset.opt)];
          chooseStory(line.key, o.value);
          lines = [...lines.slice(0, i), ...o.then, ...lines.slice(i)];
          sfx.relic();
          next();
        }),
      );
      return;
    }
    const face =
      line.who === 'hero'
        ? heroPortrait(meta.hero, {}, [], 6, outfitFor(meta.hero).look, outfitFor(meta.hero).head)
        : facePortrait(line.who);
    const name = line.who === 'hero' ? HERO_BY_ID[meta.hero].name : storyText(SPEAKERS[line.who]);
    showOverlay('talk', `${backdrop}
      <div class="talk-stage">
      ${heading ? `<p class="talk-head">${esc(heading)}</p>` : ''}
      <div class="talk ${line.who === 'narrator' ? 'narrator' : ''}" data-who="${line.who}">
        ${face ? `<img src="${face}" alt="" width="112" height="112" />` : ''}
        <div>
          ${name ? `<b>${name}</b>` : ''}
          <p>${storyText(line.text)}</p>
        </div>
        <i class="talk-more" aria-hidden="true">▾</i>
      </div>
      <button class="btn primary" id="next">${i < lines.length ? 'Next ▸' : 'Continue ▸'}</button>
      <button class="link-btn" id="skip">Skip</button>
      </div>`);
    // The line spells itself out; the first press finishes it, the next moves on.
    const box = overlay.querySelector<HTMLElement>('.talk')!;
    const finish = typeOut(box.querySelector<HTMLElement>('p')!, () => box.classList.add('said'));
    const onward = () => {
      if (finish()) return;
      sfx.step();
      next();
    };
    on('#next', onward);
    box.addEventListener('click', onward);
    on('#skip', () => {
      // Skipping still makes any choice ahead: jump to it, or to the end.
      const k = lines.findIndex((l, j) => j >= i && 'key' in l && !meta.story.choices[l.key]);
      i = k >= 0 ? k : lines.length;
      next();
    });
  };
  next();
}

/** Before a dungeon: call on another player's ghost from the Endless board, or go alone. */
function showSummon(q: Quest, back: () => void) {
  showOverlay('summon', `
    <img class="hero-portrait story-face" src="${facePortrait('aldric')}" alt="" width="80" height="80" />
    <h2>Summon a shade</h2>
    <p class="sub">A fallen delver will fight beside you down there. They hear about it, and are thanked in Souls.</p>
    <div id="shades" class="shades"><p class="sub">Listening to the stones…</p></div>
    <button class="btn" id="alone">Go alone</button>
    <button class="link-btn" id="back">Back</button>`);
  on('#alone', () => startStory(q, null));
  on('#back', back);
  const uid = session.account?.id ?? null;
  void endlessBoard(uid, 25)
    .then((b) => {
      if (screen !== 'summon') return;
      const shades = b.rows.filter((r) => r.user_id !== uid && r.hero && HERO_BY_ID[r.hero as HeroId]).slice(0, 8);
      const box = document.getElementById('shades');
      if (!box) return;
      box.innerHTML = shades.length
        ? shades
            .map((r, k) => {
              const look = r.outfit_look && LOOK_BY_ID[r.outfit_look] ? r.outfit_look : '';
              const head = r.outfit_head && HEAD_BY_ID[r.outfit_head] ? r.outfit_head : '';
              return `<button class="shade" data-k="${k}">
                <img src="${heroPortrait(r.hero as HeroId, {}, [], 4, look, head)}" alt="" width="48" height="48" />
                <span><b class="no-tr">${esc(r.name)}</b><small>${esc(HERO_BY_ID[r.hero as HeroId].name)} · Endless floor ${r.floor}</small></span>
              </button>`;
            })
            .join('')
        : '<p class="sub">No shades answer today. You go alone.</p>';
      box.querySelectorAll<HTMLButtonElement>('.shade').forEach((el) =>
        el.addEventListener('click', () => {
          const r = shades[Number(el.dataset.k)];
          const ghost: GhostInfo = {
            name: r.name,
            hero: r.hero as HeroId,
            look: r.outfit_look && LOOK_BY_ID[r.outfit_look] ? r.outfit_look : '',
            head: r.outfit_head && HEAD_BY_ID[r.outfit_head] ? r.outfit_head : '',
          };
          if (signedIn()) void noteSummon(r.name, q.n);
          toast(`${r.name}'s ${HERO_BY_ID[ghost.hero].name} answers the summons`);
          startStory(q, ghost);
        }),
      );
    })
    .catch(() => {
      const box = document.getElementById('shades');
      if (box) box.innerHTML = '<p class="sub">The shades are quiet (no connection). You go alone.</p>';
    });
}

function startStory(q: Quest, ghost: GhostInfo | null) {
  unlockAudio();
  const hound = houndJoined();
  const d = q.dungeon;
  const g = new Game('story', hashSeed('story-act1', q.n), 0, {
    hero: meta.hero,
    pool: fullPool(),
    forge: true,
    mercy: true,
    volley: true,
    fair: true,
    lean: true,
    missile: true,
    retune: true,
    drop: true,
    scorch: true,
    story: {
      start: d.floors[0],
      end: d.floors[1],
      gifts: d.gifts,
      pet: hound ? houndStats(meta.story.bond) : undefined,
      ghost: ghost ?? undefined,
      boss: d.boss,
      look: d.look,
      mist: d.mist,
      monks: d.monks,
      holdout: d.holdout,
      sleepers: d.sleepers,
      level: storyLevelLive() ? storyLevel(meta.story.done, q.act ?? 1) : undefined,
    },
    // The isle's buildings help in the story too.
    ...(islePerks(meta.isle).vigor ? { vigor: islePerks(meta.isle).vigor } : {}),
  });
  storyRun = { quest: q, start: d.floors[0], hound };
  clearRun();
  showGame(g);
  startClock();
  setMusicDepth(g.floor, g.zone.def.key);
  setMusicMood(g.isBossFloor() ? 'boss' : 'crypt');
  hideOverlay();
  sfx.stairs();
  chapterCard(q);
}

/** A title card as a quest's dungeon opens: the act, the quest, and where you are. */
function chapterCard(q: Quest) {
  document.querySelector('.chapter-card')?.remove();
  const el = document.createElement('div');
  el.className = 'chapter-card';
  const [a, b] = q.dungeon.floors;
  el.innerHTML = `<small>${q.act === 3 ? 'Act III · The Long Night' : q.act === 2 ? 'Act II · The Plague Abbot' : 'Act I · The Bell Beneath'}${q.side ? ' · Side quest' : ''}</small><b>${esc(q.title)}</b><i></i><span>${esc(q.dungeon.name)} · floors ${a} to ${b}</span>`;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 3400);
}

/** Story dungeons can have words waiting on the boss floor. */
function storyFloor() {
  const run = storyRun;
  const d = run?.quest.dungeon;
  if (!run || !d?.boss || !d.bossLines || game.floor !== d.boss.floor) return;
  window.clearTimeout(overlayTimer);
  overlayTimer = window.setTimeout(() => talk(d.bossLines!, () => hideOverlay(), d.name), 700);
}

/** A dungeon ends: cleared (its last floor) or lost. */
function finishStory(won: boolean) {
  const run = storyRun;
  if (!run) return showTitle();
  storyRun = null;
  const q = run.quest;
  const cleared = Math.max(0, game.floor - run.start + (won ? 1 : 0));
  if (run.hound) noteBond(cleared);
  const streak = streakStats(save, dailyNumber());
  const reward = finishRunMeta(game, streak.current);
  const bounty = progressBounties(game, dailyNumber());
  reward.souls += bounty.souls;
  reward.lines.push(...bounty.lines);
  reward.unlocks.push(...bounty.notes);
  celebrate(reward.achievements);
  celebrateNotes(reward.unlocks);
  window.clearTimeout(overlayTimer);
  if (!won) {
    overlayTimer = window.setTimeout(() => {
      setMusicMood('fallen');
      showOverlay('story-fallen', `
        <img class="hero-portrait ${auraClass(outfitFor(game.hero).aura).cls}" style="${auraClass(outfitFor(game.hero).aura).style}" src="${heroPortrait(game.hero, game.relics, game.relicLog, 8, outfitFor(game.hero).look, outfitFor(game.hero).head)}" alt="" width="96" height="96" />
        <h2 class="dead">The crypt claims you</h2>
        <p class="sub">${esc(q.dungeon.name)} · floor ${game.floor} · slain by ${esc(game.killedBy)}</p>
        <button class="btn primary retry-btn" id="retry">↻ Retry<small>Same dungeon, same crypt</small></button>
        <div class="souls-earned"><b>+${reward.souls} Souls</b><span>💀 ${meta.souls} to spend in the Ossuary</span></div>
        <p class="talk-quip">${storyText(DEATH_QUIPS[(game.turns + q.n) % DEATH_QUIPS.length])}</p>
        <button class="btn" id="world">Back to Gravesend</button>`);
      on('#retry', () => beginDungeon(q));
      on('#world', () => enterHollow());
    }, 1100);
    return;
  }
  const status = questStatus(q, storyState());
  const first = status === 'active';
  setMusicMood('crypt');
  overlayTimer = window.setTimeout(() => {
    // A replay just pays the run; the first clear plays out the story.
    if (!first) {
      toast(`${q.dungeon.name} cleared again. +${reward.souls} Souls`);
      return enterHollow();
    }
    talk(q.cleared, () => {
      if (q.turnIn) {
        clearQuest(q.n);
        toast(`📜 ${q.title}: report back to ${SPEAKERS[q.giver]}`);
        return enterHollow();
      }
      finishQuest(q, enterHollow);
    }, q.dungeon.name);
  }, 900);
}

/** The first visit: start the story at Mortimer's door. */
function placeAtCottage() {
  setHollowSpot('graveyard', 17, 4);
}

const DEATH_QUIPS = [
  'Mortimer, from far above: "I\'ll fetch a bigger shovel. Kidding! Mostly."',
  '{pet} licks your face until you get up. It is very persistent.',
  'Sir Aldric: "I fell in that exact spot. It is a popular spot."',
  'Mortimer: "Dying builds character. Or so I tell the characters I bury."',
];

/** On the title screen: your ghost answered summons while you were away. Thank you, in Souls. */
const SOULS_PER_SUMMONS = 15;
async function claimSummons() {
  if (!ONLINE || !signedIn()) return;
  const since = meta.summonsSeen;
  const now = new Date().toISOString();
  try {
    const n = await mySummons(since);
    meta.summonsSeen = now;
    if (n > 0) {
      const souls = n * SOULS_PER_SUMMONS;
      meta.souls += souls;
      meta.earned += souls;
      meta.summonsTotal = (meta.summonsTotal ?? 0) + n;
      const feats = grantFeats([meta.summonsTotal >= 10 ? 'shepherd10' : '', meta.summonsTotal >= 50 ? 'shepherd50' : ''].filter(Boolean));
      saveMeta();
      toast(`👻 Your ghost answered ${n} summons while you were away. +${souls} Souls`);
      if (feats.length) {
        celebrate(feats);
        celebrateNotes(featCosmetics(feats.map((f) => f.id)));
      }
      if (screen === 'title') showTitle();
    } else {
      saveMeta();
    }
  } catch {
    // Not set up yet, or offline.
  }
}

// ---------- main loop ----------

let last = performance.now();
function loop(now: number) {
  // (up to a tenth of a second a frame: on a slow machine effects keep their real speed instead of
  // dragging on in slow motion, but a tab coming back from the background doesn't jump ahead)
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  // (the death tint never outlives the death: any game that isn't over clears it)
  if (document.body.dataset.dying && game && game.phase !== 'dead') delete document.body.dataset.dying;
  renderer.frame(dt);
  drawGhosts(dt);
  raceFrame(dt);
  requestAnimationFrame(loop);
}

// The run funnel: whether a visitor touches anything at all (the first screen may be the
// title or the sign-in), and the floor a run was left on when the page goes away (a run
// picked up and finished later is counted as finished).
let touched = false;
const firstTouch = () => {
  if (touched) return;
  touched = true;
  noteRun('title', 'tap');
};
window.addEventListener('pointerdown', firstTouch, true);
window.addEventListener('keydown', firstTouch, true);
// ---------- updates ----------
// The installed app can sit open in the background for days, running the version it
// started with. Coming back to it, check whether a newer one is out; if so it loads the
// next time the title screen shows (never mid-run).

const builtScript = (document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/index-"]')?.src ?? '').split('/').pop() ?? '';
let updateCheckedAt = 0;

async function checkForUpdate() {
  if (!builtScript || updateReady || Date.now() - updateCheckedAt < 10 * 60_000) return;
  updateCheckedAt = Date.now();
  try {
    const html = await (await fetch('./', { cache: 'no-store' })).text();
    const live = /assets\/(index-[\w-]+\.js)/.exec(html)?.[1];
    if (live && live !== builtScript) {
      updateReady = true;
      if (screen === 'title') reloadForUpdate();
    }
  } catch {
    // Offline: try again next time.
  }
}

/** Reload into the new version, at most once every few minutes (in case the page keeps coming back stale). */
function reloadForUpdate(): boolean {
  try {
    const last = Number(sessionStorage.getItem('omc:update-reload')) || 0;
    if (Date.now() - last < 5 * 60_000) return false;
    sessionStorage.setItem('omc:update-reload', String(Date.now()));
  } catch {
    return false;
  }
  // (the reloaded page mustn't take the Back guard for its own and go back across to this one)
  if (guarded()) unmarkGuard();
  location.reload();
  return true;
}

document.addEventListener('visibilitychange', () => !document.hidden && void checkForUpdate());
// And on opening (the browser may have opened a kept copy), then now and then while it stays on screen.
void checkForUpdate();
setInterval(() => !document.hidden && void checkForUpdate(), 15 * 60_000);

// Back from the background: the phone may have wiped cached sprites, so bake them again.
const refreshCanvases = () => {
  resetCanvases();
  renderer.invalidate();
};
document.addEventListener('visibilitychange', () => !document.hidden && refreshCanvases());
window.addEventListener('pageshow', refreshCanvases);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !game || tutorial) return;
  if ((game.mode === 'daily' || game.mode === 'endless') && !practice() && game.phase !== 'dead') noteRun(game.mode, 'quit', game.floor);
});

// Expose for automated play-testing, on the dev server only: on the live site it let a player
// rewrite their run from the browser console (a Daily posted at floor 499 after one turn).
if (import.meta.env.DEV) (window as unknown as { cryptfall: unknown }).cryptfall = {
  get game() {
    return game;
  },
  renderer,
  act,
  pickRelic,
  forgePick,
  resolveEvent,
  enemies: ENEMY_INFO,
  story: (n: number) => QUEST_BY_N[n] && startStory(QUEST_BY_N[n], null),
  hollow: (to: string, x: number, y: number) => {
    setHollowSpot(to, x, y);
    enterHollow();
  },
  get lastResult() {
    return lastResult;
  },
};

setupInstall();
setHallOpener((back) => openHall(back));
setOssuaryHost({
  signedIn: () => signedIn() && !unclaimed(),
  name: () => (signedIn() && !unclaimed() ? playerName() : ''),
  player: () => raidPlayer(session.account?.id),
  signIn: (then) => showLogin(then, 'claim'),
});
onInstallChange(() => {
  if (screen === 'title') showTitle();
});
updateMuteIcon();
fitBoard();
newGame('endless');
// ---------- links straight to a mode ----------
// onemorecrypt.com/?play=daily|endless|horde|night|race opens that mode, so a post about the
// Night Shift can link right into it. The parameter is dropped from the address afterwards,
// so a reload lands on the title as usual.

type PlayMode = 'daily' | 'endless' | 'horde' | 'night' | 'race';
const PLAY_MODES: Record<string, PlayMode> = {
  daily: 'daily', endless: 'endless', horde: 'horde', night: 'night', nightshift: 'night', race: 'race',
};

function playFromLink(): PlayMode | null {
  try {
    const u = new URL(location.href);
    if (!u.searchParams.has('play')) return null;
    const mode = PLAY_MODES[(u.searchParams.get('play') ?? '').toLowerCase().trim()] ?? null;
    u.searchParams.delete('play');
    history.replaceState(null, '', u.toString());
    return mode;
  } catch {
    return null;
  }
}

/** Press a mode's button on the title screen (Continue when that mode has a run waiting). */
function openMode(mode: PlayMode) {
  const resumable = savedRun();
  if (mode === 'race') return void overlay.querySelector<HTMLButtonElement>('#race')?.click();
  if (mode !== 'daily') showDelve();
  const id = resumable?.mode === mode ? 'continue' : mode === 'night' ? 'nightshift' : mode;
  overlay.querySelector<HTMLButtonElement>(`#${id}`)?.click();
}

// Starts restoring any session in the background; must run before the first screen draws.
setPresenceSource(() => {
  // A Night Shift under way: how far into it, for the Census.
  const night = screen === 'nightshift' ? nightPresence() : null;
  if (night) return { doing: 'nightshift', detail: night, hero: meta.hero };
  const inRun = Boolean(game) && !document.body.classList.contains('menu') && game.phase !== 'dead';
  if (!inRun) return { doing: screen || 'title', detail: '', hero: '' };
  // (not 'daily': the recap waits for real Daily runs to end)
  const doing = practice() ? 'practice' : game.mode === 'story' ? (raidRun ? 'raid' : 'story') : game.mode;
  // A Daily says which one, so the nightly recap can wait for yesterday's last runs to end.
  const detail = game.mode === 'horde' ? `Wave ${game.horde.wave}` : raidRun ? `Turn ${game.turns}` : game.mode === 'daily' ? `Floor ${game.floor} · #${game.dailyNo}` : `Floor ${game.floor}`;
  return { doing, detail, hero: game.hero };
});
startActivityPings();
// Today's Daily seed, ahead of time, so the Daily opens at once (and on a shaky connection).
if (ONLINE && knownDailySeed(dailyNumber(), ONLINE) === null) void fetchDailySeed(dailyNumber());
// And its omen, which the title shows.
if (ONLINE && !omenKnown(dailyNumber())) void fetchOmen(dailyNumber()).then((ok) => {
  const daily = document.getElementById('daily');
  if (!ok || screen !== 'title' || !daily || document.getElementById('omen-today')) return;
  daily.insertAdjacentHTML('afterend', omenTitleHtml(dailyNumber()));
  on('#omen-today', () => showOmen(dailyNumber(), showTitle));
});
// The notification key, so anyone (account or not) can be offered tomorrow's reminder.
void loadReminders().catch(() => undefined);
void initSocial(save, () => {
  if (screen !== 'title') return;
  // First visit, or back from an email link / X sign-in that still needs a name.
  if (needsName()) showLogin(showTitle, 'name');
  else showTitle();
}).then(() =>
  // Live chat (see chat.ts): its button joins the title screen once the server answers.
  startChat({
    me: () => (session.account?.name && !unclaimed() ? { id: session.account.id, name: session.account.name } : null),
    signIn: () => showLogin(showTitle, unclaimed() ? 'claim' : 'start'),
  }),
).catch(() => undefined);
startTitleBackdrop(dailyNumber());
showTitle();
// The title is up: show the page once its fonts are in (at most a moment's wait), so nothing
// jumps as they swap in. index.html kept it all hidden until now.
void Promise.race([document.fonts.ready, new Promise((r) => window.setTimeout(r, 1200))]).then(() =>
  requestAnimationFrame(() => document.documentElement.classList.remove('booting')),
);
// On CrazyGames: their SDK, told the game has loaded, and their mute setting obeyed.
void initPortal((on) => setMuted(on)).then(portalLoaded);
const visiting = hallFromLink();
if (visiting && ONLINE) showPublicHall(visiting, showTitle);
// Crypt Race: the game's side of it (see race.ts).
setRaceHost({
  // (a guest races under a short tag of their own, so two guests in a lobby can be told apart)
  me: () => {
    const id = raidPlayer(session.account?.id);
    return { id, name: signedIn() ? playerName() : `Guest ${id.replace(/[^a-z0-9]/gi, '').slice(-4).toUpperCase()}` };
  },
  // Every race deals a fresh crypt and a random hero, with every relic in play and no isle
  // bonus, so the matchup is even and nobody's own unlocks decide it.
  newCrypt: () => {
    const seed = (Math.random() * 2 ** 32) >>> 0;
    const hero = HEROES[Math.floor(Math.random() * HEROES.length)].id;
    const { vigor: _vigor, heat: _heat, ...rules } = runConfig('endless', 0);
    return { seed, head: new Game('endless', seed, 0, { ...rules, hero, pool: fullPool() }).header() };
  },
  start: (seed, head) => {
    unlockAudio();
    if (tutorial) endTutorial();
    challenge = null;
    raceHalt = false;
    showGame(new Game('endless', seed, 0, Game.parseLog(head).config));
    startClock();
    setMusicDepth(game.floor, game.zone.def.key);
    setMusicMood('crypt');
    hideOverlay();
    sfx.stairs();
    renderer.banner('RACE!', '#f2c14e');
    return game;
  },
  game: () => game,
  stop: () => {
    raceHalt = true;
    window.clearTimeout(overlayTimer);
    setMusicMood('silent');
  },
  reward: (live, won, souls, floor) => {
    const got = finishRace(live, won, souls, floor);
    if (got.unlocked.length) sfx.relic();
    celebrateNotes(got.unlocks);
    return { laurels: got.laurels, total: meta.race.laurels, unlocked: got.unlocked.map((u) => ({ emoji: u.emoji, name: u.name, what: u.kind })), next: got.next ? { name: got.next.name, at: got.next.at } : null, level: got.level };
  },
  earned: () => meta.earned,
  prizes: () => ({ laurels: meta.race.laurels, list: RACE_PRIZES.map((z) => ({ emoji: z.emoji, name: z.name, what: z.kind, at: z.at, owned: racePrizeOwned(z) })) }),
  showTitle: () => {
    raceHalt = false;
    newGame('endless');
    showTitle();
  },
  backToMenu: () => showTitle(),
  bestEndless: () => save.bestEndless,
  bestRace: () => meta.race.best,
  rival: () => meta.rival ?? '',
  busy: () => {
    if (screen === 'nightshift' && nightPresence()) return 'lost';
    if (!game || raceOn() || document.body.classList.contains('menu') || game.phase === 'dead') return null;
    // A Daily, Endless or Horde run is saved as it's played, and waits on the title.
    return tutorial || deathTest() || practice() || game.mode === 'story' ? 'lost' : 'saved';
  },
  ping: () => sfx.ping(),
});
// Race calls (someone waiting, an invite), wherever the player is. Not on a game portal, where
// the race isn't offered.
if (ONLINE && !PORTAL) startRaceCalls();
// onemorecrypt.com/?race=CODE joins a friend's race room; ?race=open (a race alert) the open race.
const raceCode = raceFromLink();
if (raceCode === 'OPEN') window.setTimeout(joinOpenRace, 900);
else if (raceCode) window.setTimeout(() => void joinRoom(raceCode), 900);
// A race alert tapped while the game is already open (see sw.js).
navigator.serviceWorker?.addEventListener('message', (e) => {
  if ((e.data as { open?: string } | null)?.open === 'race' && ONLINE && !PORTAL) joinOpenRace();
});

const challengeCode = challengeFromLink();
inviteFromLink();
if (challengeCode && ONLINE) openChallenge(challengeCode, showTitle);
// The unsubscribe link in a reminder email: ?unsub=<token>.
// onemorecrypt.com/?testers shows the Android tester card straight away, to see what players get.
if (new URLSearchParams(location.search).has('testers')) {
  history.replaceState(null, '', location.pathname + location.hash);
  window.setTimeout(() => showTesterAsk(() => true), 1500);
}
// onemorecrypt.com/?invitecard shows the Bring-a-friend card straight away, to see what players get.
if (new URLSearchParams(location.search).has('invitecard')) {
  history.replaceState(null, '', location.pathname + location.hash);
  window.setTimeout(() => openInviteAsk(7, () => true), 1500);
}
// onemorecrypt.com/?deathtest drops you into Endless on floor 151 to see Death, with nothing saved.
if (new URLSearchParams(location.search).has('deathtest')) {
  history.replaceState(null, '', location.pathname + location.hash);
  window.setTimeout(startDeathTest, 1200);
}
const unsub = new URLSearchParams(location.search).get('unsub');
if (unsub && ONLINE) {
  const url = new URL(location.href);
  url.searchParams.delete('unsub');
  history.replaceState(null, '', url.toString());
  void emailReminderOff(unsub).then((ok) => {
    noteEmailReminder(false);
    toast(ok ? '📧 Email reminders are off. You can turn them back on from your profile.' : '📧 Those email reminders were already off.');
  });
}
// The unsubscribe link in an update email (?unsubupdates=<token>): no more update emails.
const unsubUpdates = new URLSearchParams(location.search).get('unsubupdates');
if (unsubUpdates && ONLINE) {
  const url = new URL(location.href);
  url.searchParams.delete('unsubupdates');
  history.replaceState(null, '', url.toString());
  void updateEmailsOff(unsubUpdates).then((ok) => {
    toast(ok ? "📧 Unsubscribed. You won't get any more update emails from One More Crypt." : "📧 That unsubscribe link didn't work. Email onemorecrypt@gmail.com and we'll take you off the list by hand.");
  });
}
const playMode = visiting || challengeCode ? null : playFromLink();
// Back again: tell them what's new (only on a plain visit, not a shared link).
if (!visiting && !challengeCode && !unsub && !unsubUpdates && !playMode && !savedRun()) {
  if (midwinterNewsWaiting()) showMidwinterNews();
  else if (actTwoNewsWaiting()) showActTwoNews();
  else if (bellNewsWaiting()) showBellNews();
  else if (newsWaiting()) showStoryNews();
}
// Someone brand new: straight into the crypt (a one-minute tutorial, then today's daily).
// They're asked for a name after their first run, once they've seen where they'd place.
if (firstVisit() && !visiting && !challengeCode && (!playMode || playMode === 'daily')) {
  save.seenOnlineLogin = true;
  save.seenLogin = true;
  writeSave(save);
  const enter = () => startTutorial(() => startRun('daily'), "Enter today's crypt");
  // The app keeps its own storage, apart from the phone's browser, so someone who already plays
  // there opens it signed out. Ask first, before a Daily goes on a guest account.
  if (ONLINE && inAndroidApp()) showAppWelcome(enter);
  else enter();
} else if (playMode) {
  // A link straight to one mode: arrive on the title, then press that mode's button for
  // them, so continuing a run, the tutorial offer and the Night Shift's intro all work as usual.
  if (firstVisit()) {
    save.seenOnlineLogin = true;
    save.seenLogin = true;
    writeSave(save);
  }
  if (playMode === 'daily' && save.daily[dailyNumber()] && !savedRun()) {
    toast("🕯️ You've already conquered today's crypt. The next one opens at midnight.");
  } else openMode(playMode);
}
installPixelIcons();
startEmojiIcons();
startGhosts();
requestAnimationFrame(loop);

// Music from the first moment the browser allows it: straight away where autoplay is
// permitted, otherwise on the first click, tap or key press anywhere on the page.
// (Cheap to repeat, so it simply listens for good.)
unlockAudio();
for (const ev of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(ev, unlockAudio, true);

// Until then, a small hint that the music is waiting on a tap.
const soundHint = document.createElement('div');
soundHint.id = 'sound-hint';
soundHint.innerHTML = `${pxi('sound')} ${matchMedia('(pointer: coarse)').matches ? 'Tap anywhere for music' : 'Click anywhere or press a key for music'}`;
document.body.appendChild(soundHint);
// It goes after the first tap, click or key press even if the browser still holds the sound
// back (some iPhone browsers do), so it never sits over the board or the move arrows.
let soundAsked = false;
function updateSoundHint() {
  soundHint.hidden = soundAsked || audioRunning() || isMuted() || !isMusicEnabled();
}
for (const ev of ['pointerdown', 'touchend', 'keydown']) {
  window.addEventListener(ev, () => {
    soundAsked = true;
    updateSoundHint();
  }, { capture: true, once: true });
}
onAudioState(updateSoundHint);
updateSoundHint();
document.fonts?.load('8px Silkscreen').catch(() => undefined);
