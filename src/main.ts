import './style.css';
import { keyAtPoint, keyForCode, keyPoint, keyPosition, type KeyPlacement } from './keyboard';
import { mouseGripPoint, mouseHome, type MousePosition } from './mouse';
import { applyAccessory, drawBearScene, drawSceneChair, scene, type Character, type HeadHitArea, type HeadRubMotion, type PawMotion } from './bearScene';
import { drawFishingFrame, fishingEntryFrame, fishingFrameMs } from './fishing';
import { fishingChairMotion, fishingEnterMs, fishingHandoff } from './fishingChairMotion';
import { smoothStep } from './drawUtils';
import {
  bobaDurationMs, deepSleepIdleMs, deskIdleEnterMs, deskIdleExitPoseAt, deskIdleFrameMs, deskIdlePoseAt, idleDelayMs,
  isLateNight, shortIdleCooldownMs, teaDurationMs, shortIdleMaxMs, shortIdleMinMs, shortIdleTriggerChance, type DeskIdlePose,
  type IdleKind,
} from './idleActions';
import { characterSwitchMs, drawCharacterSwitch, switchSpritesReady } from './characterSwitch';
import { drawEntrance, entranceMs } from './entrance';
import { drawExit, exitMs, redrawWhenExitLoads } from './exit';
import { drawStretchFrame, stretchFramesReady } from './stretch';
import { stretchChairMotion, stretchDurationMs } from './stretchMotion';
import { whistleDurationMs } from './whistle';
import { drawMakeupFrame } from './makeup';
import { makeupDurationMs, makeupNextFrameIn } from './makeupMotion';
import { nosePickDurationMs, nosePickNextFrameIn } from './nosePick';
import { drawCheekPinchFrame, type CheekPinchMotion } from './cheekPinch';
import { showKeyProjection } from './keyProjection';
import { tauri, type PetCounters, type PetPreferences, type PetProfile, type PetSettings, type WishKind } from './desktopApi';
import { Speech, localDayNumber } from './speech';
import { applyTheme } from './theme';
import { levelFor } from './levels';

const contactProgress = 0.75;
const minTapProgress = 0.94;
const changeKeySeconds = 0.06;
const mouseIdleDelayMs = 350;
const keyReleaseForMouse = 0.38;
const headRubRadius = 78;
const windowDragThreshold = 4;
const rapidKeyGapMs = 300;
const sweatDelayMs = 3_000;
const sweatFadeMs = 240;
const fishingExitMs = 1_340;
const fishingCycleStartMs = fishingEnterMs * fishingHandoff;
const fishingEntryOffsetMs = 62;

type PetAction =
  | { kind: 'key' | 'backgroundKey'; code: string; down: boolean }
  | { kind: 'mouse'; dx: number; dy: number; cursor?: { x: number; y: number } | null }
  | { kind: 'activity' }
  | { kind: 'reset' };

const petWindow = tauri?.window.getCurrentWindow();
if (petWindow) document.documentElement.classList.add('desktop-pet');

interface KeyMotion {
  key: KeyPlacement;
  holds: number;
  progress: number;
  completingTap: boolean;
}

interface HandTarget {
  id: KeyPlacement | 'mouse';
  pose: PawMotion;
}

interface HandMotion {
  target: HandTarget['id'] | null;
  pose: PawMotion | null;
  from: PawMotion | null;
  travel: number;
}

interface HeadRubGesture {
  pointerId: number;
  start: MousePosition;
  offset: MousePosition;
  startedAt: number;
}

interface PendingKeyTap {
  pointerId: number;
  start: MousePosition;
  key: KeyPlacement;
}

interface FishingMotion {
  amount: number;
  elapsedMs: number;
}

type LongIdleKind = 'fishing' | 'phone';

const shortIdleActions = {
  tea: { durationMs: teaDurationMs, weight: 2 },
  boba: { durationMs: bobaDurationMs, weight: 2 },
  stretch: { durationMs: stretchDurationMs, weight: 2, ready: stretchFramesReady },
  whistle: { durationMs: whistleDurationMs, weight: 1 },
  makeup: {
    durationMs: makeupDurationMs, weight: 2, nextFrameIn: makeupNextFrameIn,
    ready: (character: Character) => character === '一二',
  },
  nosePick: {
    durationMs: nosePickDurationMs, weight: 2, nextFrameIn: (elapsedMs: number) => nosePickNextFrameIn(elapsedMs, deskIdleFrameMs),
    ready: (character: Character) => character === '布布',
  },
};
type ShortIdleKind = keyof typeof shortIdleActions;
const shortIdleKinds = Object.keys(shortIdleActions) as ShortIdleKind[];

function isShortIdle(kind: IdleKind): kind is ShortIdleKind {
  return Object.hasOwn(shortIdleActions, kind);
}

function pickShortIdle(character: Character): ShortIdleKind {
  const available = shortIdleKinds.filter(kind => {
    const action = shortIdleActions[kind];
    return !('ready' in action) || action.ready(character);
  });
  let draw = Math.random() * available.reduce((total, kind) => total + shortIdleActions[kind].weight, 0);
  for (const kind of available) {
    draw -= shortIdleActions[kind].weight;
    if (draw < 0) return kind;
  }
  return available[available.length - 1];
}

function randomShortIdleDelay(): number {
  return shortIdleMinMs + Math.random() * (shortIdleMaxMs - shortIdleMinMs);
}

type IdleExit =
  | { kind: 'fishing'; at: number; elapsedMs: number }
  | { kind: 'desk'; at: number; from: DeskIdlePose };

const idleDescriptions: Record<IdleKind, string> = {
  fishing: '正在摸鱼',
  phone: '正在偷偷玩手机',
  tea: '正在喝热茶',
  boba: '正在喝珍珠奶茶',
  stretch: '正在伸懒腰',
  whistle: '正在吹口哨',
  makeup: '正在补妆',
  nosePick: '正在抠鼻屎',
  sleep: '正在打瞌睡',
};

function idleEnterDuration(kind: IdleKind): number {
  return kind === 'fishing' ? fishingEnterMs : deskIdleEnterMs[kind];
}

const canvas = document.querySelector<HTMLCanvasElement>('#bear-scene');
const status = document.querySelector<HTMLParagraphElement>('#press-status');
const characters = document.querySelector<HTMLFieldSetElement>('#characters');
const context = canvas?.getContext('2d');

if (!canvas || !status || !context || !characters) {
  throw new Error('一二和布布的画面需要 Canvas 2D、角色选择和按键状态提示。');
}

void startBearScene(canvas, context, status, characters);

function pressDepthAt(progress: number): number {
  return Math.max(0, (progress - contactProgress) / (1 - contactProgress));
}

function keyTarget(motion: KeyMotion | null, devicesFacePet: boolean): HandTarget | null {
  if (!motion) return null;
  const depth = pressDepthAt(motion.progress);
  return {
    id: motion.key,
    pose: { aim: keyPoint(motion.key, depth, devicesFacePet), swing: Math.min(1, motion.progress / contactProgress), pressDepth: depth },
  };
}

function updateHand(hand: HandMotion, target: HandTarget | null, seconds: number): boolean {
  if (!target) {
    hand.target = null;
    hand.pose = null;
    hand.from = null;
    return false;
  }

  const next = target.pose;
  if (hand.target !== target.id) {
    hand.target = target.id;
    hand.from = hand.pose;
    hand.travel = 0;
  }

  // 同一只爪换键或在键盘和鼠标之间切换时，从当前画面接着走。
  hand.travel = Math.min(1, hand.travel + seconds / changeKeySeconds);
  if (hand.from && hand.travel < 1) {
    const mix = hand.travel * hand.travel * (3 - 2 * hand.travel);
    const from = hand.from;
    hand.pose = {
      aim: { x: from.aim.x + (next.aim.x - from.aim.x) * mix, y: from.aim.y + (next.aim.y - from.aim.y) * mix },
      swing: Math.max(0, from.swing + (next.swing - from.swing) * mix - 0.26 * Math.sin(Math.PI * mix)),
      pressDepth: from.pressDepth + (next.pressDepth - from.pressDepth) * mix,
      mouseGrip: (from.mouseGrip ?? 0) * (1 - mix) + (next.mouseGrip ?? 0) * mix,
    };
    return true;
  }

  hand.pose = next;
  hand.from = null;
  return false;
}

function approach(value: number, target: number, blend: number, tolerance: number): number {
  const next = value + (target - value) * blend;
  return Math.abs(next - target) < tolerance ? target : next;
}

async function startBearScene(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  status: HTMLParagraphElement,
  characters: HTMLFieldSetElement,
): Promise<void> {
  const header = characters.closest('header')!;
  const stage = canvas.closest<HTMLDivElement>('.scene-stage')!;
  const speech = new Speech(stage);
  const core = tauri?.core;
  const comboLayer = document.createElement('div');
  comboLayer.className = 'combo-layer';
  comboLayer.hidden = true;
  stage.append(comboLayer);
  const heartLayer = document.createElement('div');
  heartLayer.className = 'heart-layer';
  heartLayer.setAttribute('aria-hidden', 'true');
  stage.append(heartLayer);
  const fishBadge = document.createElement('div');
  fishBadge.className = 'fish-badge';
  fishBadge.hidden = true;
  stage.append(fishBadge);
  const projectionControl = document.querySelector<HTMLInputElement>('#pet-key-projection')!;
  const projectionLayer = document.querySelector<HTMLDivElement>('#key-projections')!;
  let inputEnabled = true;
  let projectionEnabled = projectionControl.checked;
  let comboEnabled = true;
  let mood: 'low' | 'normal' | 'high' = 'normal';
  let lastLevel = 1;
  let petProfile: PetProfile | null = null;
  let todayStatsBase: PetCounters = { keys: 0, headRubs: 0, cheekPinches: 0, boops: 0, feeds: 0, fishingSessions: 0, fishingMs: 0, fishCaught: 0 };
  let wishChecking = false;
  let hourlyChime = true;
  let chimeTimer: number | undefined;
  let lastHeartAt = -Infinity;
  let fishScore = 0;
  let fishCombo = 0;
  let fishComboAt = -Infinity;
  let lastCatchAt = -Infinity;
  let fishSound = true;
  let fishAuto = false;
  let audioContext: AudioContext | null = null;
  let suppressWakeUntil = 0;
  let pendingFishing = false;
  let launchFishing = false;
  const depths = new Map<KeyPlacement, number>();
  const mouse = { ...mouseHome };
  const workstation = { pressDepths: depths, mouse, devicesFacePet: false };
  let character = syncCharacter();

  function setSceneOpacity(percentage: number): void {
    const opacity = String(percentage / 100);
    if (stage.style.opacity !== opacity) stage.style.opacity = opacity;
  }

  if (core) {
    try {
      const settings = await core.invoke<PetSettings>('get_pet_settings');
      inputEnabled = settings.inputEnabled;
      character = settings.preferences.character;
      projectionEnabled = settings.preferences.keyProjection;
      workstation.devicesFacePet = settings.preferences.devicesFacePet;
      setSceneOpacity(settings.preferences.opacity);
      speech.nickname = settings.preferences.nickname;
      speech.enabled = settings.preferences.bubbleEnabled;
      speech.setBirthday(settings.preferences.birthday);
      speech.setTone(settings.preferences.tone);
      applyTheme(settings.preferences.theme);
      applyAccessory(settings.preferences.accessory);
      comboEnabled = settings.preferences.comboEnabled;
      hourlyChime = settings.preferences.hourlyChime;
      fishSound = settings.preferences.fishSound;
      fishAuto = settings.preferences.fishAuto;
      launchFishing = settings.startFishing === true;
      petProfile = settings.profile ?? null;
      lastLevel = levelFor(settings.profile?.intimacy ?? 30).level;
      speech.level = lastLevel;
      todayStatsBase = settings.stats?.today
        ? { ...settings.stats.today }
        : { keys: 0, headRubs: 0, cheekPinches: 0, boops: 0, feeds: 0, fishingSessions: 0, fishingMs: 0, fishCaught: 0 };
      mood = moodFor(settings.profile);
      speech.mood = mood;
      // touch 之前读取的最近使用日才是"这次启动前"的日期，用于久别问候。
      const previousSeenDay = settings.profile?.lastSeenDay ?? null;
      speech.setProfile(settings.profile, previousSeenDay);
      void core.invoke<PetProfile>('touch_profile', { todayDay: localDayNumber() })
        .then((profile) => {
          petProfile = profile;
          speech.setProfile(profile, previousSeenDay);
          mood = moodFor(profile);
          speech.mood = mood;
          maybeCompleteWish();
        })
        .catch((error: unknown) => console.error('读取陪伴档案失败', error));
    } catch (error) {
      console.error('读取桌宠设置失败', error);
    }
    canvas.tabIndex = 0;
    canvas.title = '按住头顶揉一揉，按住左脸颊捏一捏，拖动身体或键盘移动桌宠，右键打开桌宠菜单';
    canvas.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      void core.invoke('open_pet_menu', { x: event.clientX, y: event.clientY }).catch((error: unknown) => {
        console.error('打开桌宠菜单失败', error);
        status.textContent = '打开桌宠菜单失败';
      });
    });
  } else {
    projectionControl.addEventListener('change', () => setProjectionEnabled(projectionControl.checked));
    characters.addEventListener('change', () => selectCharacter(syncCharacter()));
  }

  let selectedCharacter = character;
  let characterSwitch: { to: Character; startedAt: number } | null = null;
  let gazeKey: KeyPlacement | undefined;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let entranceStartedAt: number | null = reducedMotion.matches || document.hidden ? null : performance.now();
  let exitStartedAt: number | null = null;
  const inputs = new Map<string, KeyMotion>();
  const motions = new Map<KeyPlacement, KeyMotion>();
  const left: HandMotion = { target: null, pose: null, from: null, travel: 1 };
  const right: HandMotion = { ...left };
  const headRub: HeadRubMotion = { x: 0, y: 0, amount: 0 };
  const cheekPinch: CheekPinchMotion = { x: 0, y: 0, amount: 0, returning: false };
  let headHitArea: HeadHitArea | null = null;
  let headRubGesture: HeadRubGesture | null = null;
  let cheekPinchGesture: HeadRubGesture | null = null;
  let pendingKeyTap: PendingKeyTap | null = null;
  let pointer: MousePosition | null = null;
  let nativeMouse = false;
  let mouseIdleTimer: number | undefined;
  let frameId: number | null = null;
  let previousTime = 0;
  let typingStartedAt = -Infinity;
  let lastKeyPressAt = -Infinity;
  let sweat: { startedAt: number; lastPressAt: number } | null = null;
  let sweatIdleTimer: number | undefined;
  let lastActivityAt = performance.now();
  let activeIdle: { kind: IdleKind; startedAt: number } | null = null;
  let idleExit: IdleExit | null = null;
  let pendingSleep = false;
  let lastLongIdle: LongIdleKind | null = null;
  let lastShortIdleEndedAt = -Infinity;
  let shortIdleAttemptedForAt = -1;
  let shortIdleDelayMs = randomShortIdleDelay();
  let idleTimer: number | undefined;
  let idleTimerAt = Infinity;
  let fishingFrameVisible = false;
  let comboCount = 0;
  let lastComboAt = -Infinity;
  let comboHideTimer: number | undefined;
  const gaze = { x: 0, y: 0 };
  const gazeTarget = { x: 0, y: 0 };
  let boop: { startedAt: number; tilt: number } | null = null;
  let lastBoopAt = -Infinity;
  let lastHeadTap: { at: number; x: number; y: number } | null = null;
  const statsDelta = { keys: 0, headRubs: 0, cheekPinches: 0, boops: 0, feeds: 0, fishingSessions: 0, fishingMs: 0, fishCaught: 0 };
  let fishingStartedAt: number | null = null;

  function setProjectionEnabled(enabled: boolean): void {
    projectionEnabled = enabled;
    if (!enabled) projectionLayer.replaceChildren();
  }

  function moodFor(profile?: PetProfile | null): 'low' | 'normal' | 'high' {
    const intimacy = profile?.intimacy ?? 30;
    if (intimacy < 30) return 'low';
    if (intimacy >= 70) return 'high';
    return 'normal';
  }

  function applyProfile(profile: PetProfile): void {
    petProfile = profile;
    speech.setProfile(profile, profile.lastSeenDay);
    mood = moodFor(profile);
    speech.mood = mood;
    const level = levelFor(profile.intimacy);
    speech.level = level.level;
    if (level.level > lastLevel) {
      lastLevel = level.level;
      for (let i = 0; i < 6; i += 1) window.setTimeout(spawnHeart, i * 80);
      speech.say('levelUp', { force: true });
    } else {
      lastLevel = Math.max(lastLevel, level.level);
    }
  }

  const wishTargets: Record<WishKind, number> = {
    headRubs: 5,
    feed: 1,
    fishing: 60_000,
    keys: 300,
  };

  function todayCounters(): PetCounters {
    return {
      keys: todayStatsBase.keys + statsDelta.keys,
      headRubs: todayStatsBase.headRubs + statsDelta.headRubs,
      cheekPinches: todayStatsBase.cheekPinches + statsDelta.cheekPinches,
      boops: todayStatsBase.boops + statsDelta.boops,
      feeds: todayStatsBase.feeds + statsDelta.feeds,
      fishingSessions: todayStatsBase.fishingSessions + statsDelta.fishingSessions,
      fishingMs: todayStatsBase.fishingMs + statsDelta.fishingMs,
      fishCaught: todayStatsBase.fishCaught + statsDelta.fishCaught,
    };
  }

  function maybeCompleteWish(): void {
    if (!core || wishChecking || !petProfile || petProfile.wishDone || !petProfile.wishKind) return;
    if (petProfile.wishDay !== localDayNumber()) return;
    const kind = petProfile.wishKind;
    const counters = todayCounters();
    const progress = kind === 'fishing'
      ? counters.fishingMs
      : kind === 'feed'
        ? counters.feeds
        : kind === 'headRubs'
          ? counters.headRubs
          : counters.keys;
    if (progress < wishTargets[kind]) return;
    wishChecking = true;
    void core.invoke<PetProfile>('complete_wish', { todayDay: localDayNumber() })
      .then((profile) => {
        applyProfile(profile);
        speech.say('wish', { force: true });
      })
      .catch((error: unknown) => console.error('完成愿望失败', error))
      .finally(() => {
        wishChecking = false;
      });
  }

  function spawnHeart(): void {
    if (reducedMotion.matches || heartLayer.childElementCount >= 12) return;
    const heart = document.createElement('span');
    heart.className = 'heart-particle';
    heart.textContent = Math.random() < 0.5 ? '♥' : '❤';
    heart.style.left = `${50 + (Math.random() - 0.5) * 12}%`;
    heart.style.top = `${28 + (Math.random() - 0.5) * 6}%`;
    heart.style.setProperty('--drift', `${(Math.random() - 0.5) * 26}px`);
    heartLayer.append(heart);
    window.setTimeout(() => heart.remove(), 1_200);
  }

  function scheduleChime(): void {
    window.clearTimeout(chimeTimer);
    const now = new Date();
    const next = new Date(now);
    next.setHours(now.getHours() + 1, 0, 0, 150);
    chimeTimer = window.setTimeout(() => {
      const hour = new Date().getHours();
      if (hourlyChime && !document.hidden && hour >= 9 && hour <= 22) speech.say('chime', { force: true });
      scheduleChime();
    }, Math.max(1_000, next.getTime() - now.getTime()));
  }

  function updateGaze(cursor: { x: number; y: number }): void {
    gazeTarget.x = Math.max(-10, Math.min(10, cursor.x * 8));
    gazeTarget.y = Math.max(-7, Math.min(7, cursor.y * 6));
    scheduleMotion();
  }

  function boopAt(now: number): { amount: number; tilt: number } | null {
    if (!boop) return null;
    const t = (now - boop.startedAt) / 480;
    if (t >= 1) {
      boop = null;
      return null;
    }
    const wave = Math.abs(Math.sin(t * Math.PI * 4)) * (1 - t);
    return { amount: wave, tilt: boop.tilt };
  }

  function startBoop(tilt: number, trigger: 'boop' | 'ear'): void {
    const now = performance.now();
    if (now - lastBoopAt < 2_000) return;
    lastBoopAt = now;
    boop = { startedAt: now, tilt };
    statsDelta.boops += 1;
    speech.say(trigger);
    scheduleMotion();
  }

  function bumpCombo(now: number): void {
    if (!comboEnabled) return;
    if (now - lastComboAt > 700) comboCount = 0;
    comboCount += 1;
    lastComboAt = now;
    if (comboCount < 3) return;
    comboLayer.textContent = `${comboCount} 连击`;
    comboLayer.dataset.tier = comboCount >= 50 ? '3' : comboCount >= 25 ? '2' : comboCount >= 10 ? '1' : '0';
    comboLayer.hidden = false;
    comboLayer.classList.remove('pulse');
    void comboLayer.offsetWidth;
    comboLayer.classList.add('pulse');
    window.clearTimeout(comboHideTimer);
    comboHideTimer = window.setTimeout(() => {
      comboLayer.hidden = true;
    }, 1_200);
  }

  function flushStats(): void {
    if (!core) return;
    const delta = { ...statsDelta };
    if (Object.values(delta).every((value) => value === 0)) return;
    for (const key of Object.keys(statsDelta) as (keyof typeof statsDelta)[]) statsDelta[key] = 0;
    void core
      .invoke('record_stats', { todayDay: localDayNumber(), delta })
      .then(() => {
        for (const key of Object.keys(delta) as (keyof typeof statsDelta)[]) todayStatsBase[key] += delta[key];
        maybeCompleteWish();
      })
      .catch((error: unknown) => {
        // 提交失败时把增量加回内存，下次再试。
        for (const key of Object.keys(delta) as (keyof typeof statsDelta)[]) statsDelta[key] += delta[key];
        console.error('提交互动统计失败', error);
      });
  }

  function fishingMotionAt(now: number): FishingMotion | null {
    if (reducedMotion.matches) {
      if (idleExit?.kind === 'fishing') idleExit = null;
      return activeIdle?.kind === 'fishing' ? { elapsedMs: fishingEnterMs, amount: 1 } : null;
    }
    if (activeIdle?.kind === 'fishing') {
      const elapsedMs = now - activeIdle.startedAt;
      return { elapsedMs, amount: Math.min(1, elapsedMs / fishingEnterMs) };
    }
    if (idleExit?.kind !== 'fishing') return null;
    const remaining = 1 - (now - idleExit.at) / fishingExitMs;
    if (remaining <= 0) {
      idleExit = null;
      return null;
    }
    const { elapsedMs } = idleExit;
    return { elapsedMs, amount: Math.min(1, elapsedMs / fishingEnterMs) * remaining };
  }

  function isFishingVisible(fishing: FishingMotion | null): fishing is FishingMotion {
    return fishing !== null && fishing.amount > 0;
  }

  function currentDeskIdleAt(now: number): DeskIdlePose | null {
    if (reducedMotion.matches) {
      if (idleExit?.kind === 'desk') idleExit = null;
      return activeIdle && activeIdle.kind !== 'fishing'
        ? deskIdlePoseAt(activeIdle.kind, deskIdleEnterMs[activeIdle.kind], true, character)
        : null;
    }
    if (activeIdle && activeIdle.kind !== 'fishing') {
      return deskIdlePoseAt(activeIdle.kind, now - activeIdle.startedAt, false, character);
    }
    if (idleExit?.kind === 'desk') {
      const pose = deskIdleExitPoseAt(idleExit.from, now - idleExit.at);
      if (!pose) idleExit = null;
      return pose;
    }
    return null;
  }

  function pickLongIdle(now: number): IdleKind {
    // 深夜（23:00–05:00）满 2 分钟或持续无操作满 8 分钟直接趴睡；常规时段在摸鱼与偷偷玩手机间轮换。
    if (isLateNight() || now - lastActivityAt >= deepSleepIdleMs) return 'sleep';
    const next: LongIdleKind = lastLongIdle
      ? (lastLongIdle === 'fishing' ? 'phone' : 'fishing')
      : (Math.random() < 0.5 ? 'fishing' : 'phone');
    lastLongIdle = next;
    return next;
  }

  function nextShortIdleAt(): number {
    if (shortIdleAttemptedForAt === lastActivityAt) return Infinity;
    return Math.max(lastActivityAt + shortIdleDelayMs, lastShortIdleEndedAt + shortIdleCooldownMs);
  }

  function nextIdleWaitMs(now: number): number {
    return Math.min(lastActivityAt + idleDelayMs, nextShortIdleAt()) - now;
  }

  function startFishingNow(): void {
    if (exitStartedAt !== null || characterSwitch) return;
    if (entranceStartedAt !== null) {
      pendingFishing = true;
      return;
    }
    pendingFishing = false;
    wakeFromIdle();
    const now = performance.now();
    startIdle('fishing', now);
    scheduleIdleTick(now);
    updateSceneLabel();
    scheduleMotion();
  }

  function startIdle(kind: IdleKind, now: number): void {
    activeIdle = { kind, startedAt: now };
    pendingSleep = false;
    projectionLayer.replaceChildren();
    updateSceneLabel();
    status.textContent = `${character}${idleDescriptions[kind]}`;
    if (kind === 'fishing') {
      statsDelta.fishingSessions += 1;
      fishingStartedAt = now;
      fishScore = 0;
      fishCombo = 0;
      fishComboAt = -Infinity;
      updateFishBadge();
    }
    if (kind === 'fishing' || kind === 'phone' || kind === 'sleep') speech.say(kind);
  }

  function beginIdleExit(now: number, queueSleep = false): void {
    if (!activeIdle) return;
    const elapsedMs = now - activeIdle.startedAt;
    if (isShortIdle(activeIdle.kind)) lastShortIdleEndedAt = now;
    if (activeIdle.kind === 'fishing' && fishingStartedAt !== null) {
      statsDelta.fishingMs += Math.max(0, now - fishingStartedAt);
      fishingStartedAt = null;
      fishBadge.hidden = true;
      maybeCompleteWish();
    }
    if (reducedMotion.matches) {
      idleExit = null;
    } else if (activeIdle.kind === 'fishing') {
      idleExit = { kind: 'fishing', at: now, elapsedMs };
    } else {
      const from = deskIdlePoseAt(activeIdle.kind, elapsedMs, false, character);
      idleExit = from ? { kind: 'desk', at: now, from } : null;
    }
    const previousText = `${character}${idleDescriptions[activeIdle.kind]}`;
    activeIdle = null;
    pendingSleep = queueSleep;
    if (status.textContent === previousText) status.textContent = '';
    updateSceneLabel();
  }

  function armIdleTimer(now: number, waitMs: number): void {
    const delay = Math.max(1, Math.ceil(waitMs));
    idleTimerAt = now + delay;
    idleTimer = window.setTimeout(updateIdleScene, delay);
  }

  function scheduleIdleTick(now: number): void {
    window.clearTimeout(idleTimer);
    idleTimer = undefined;
    idleTimerAt = Infinity;
    if (document.hidden || entranceStartedAt !== null || exitStartedAt !== null) return;

    if (!activeIdle) {
      if (pendingSleep || idleExit) return;
      armIdleTimer(now, nextIdleWaitMs(now));
      return;
    }

    if (isShortIdle(activeIdle.kind)) {
      const action = shortIdleActions[activeIdle.kind];
      const elapsed = now - activeIdle.startedAt;
      const remaining = action.durationMs - elapsed;
      if (remaining <= 0) {
        beginIdleExit(now);
        scheduleMotion();
        if (reducedMotion.matches) scheduleIdleTick(now);
        return;
      }
      if (reducedMotion.matches) {
        armIdleTimer(now, remaining);
        return;
      }
      if ('nextFrameIn' in action) {
        armIdleTimer(now, action.nextFrameIn(elapsed));
        return;
      }
      const enterMs = deskIdleEnterMs[activeIdle.kind];
      if (elapsed < enterMs) scheduleMotion();
      const wait = elapsed < enterMs ? enterMs - elapsed : deskIdleFrameMs;
      armIdleTimer(now, Math.min(wait, remaining));
      return;
    }

    const deepSleepRemaining = activeIdle.kind !== 'sleep' ? lastActivityAt + deepSleepIdleMs - now : Infinity;
    if (deepSleepRemaining <= 0) {
      beginIdleExit(now, true);
      scheduleMotion();
      return;
    }

    if (reducedMotion.matches) {
      if (Number.isFinite(deepSleepRemaining)) armIdleTimer(now, deepSleepRemaining);
      return;
    }

    const elapsed = now - activeIdle.startedAt;
    const enterMs = idleEnterDuration(activeIdle.kind);
    if (elapsed < enterMs) scheduleMotion();
    const wait = elapsed < enterMs
      ? enterMs - elapsed
      : activeIdle.kind === 'fishing'
        ? fishingFrameMs - (elapsed - fishingCycleStartMs + fishingEntryOffsetMs) % fishingFrameMs
        : deskIdleFrameMs;
    armIdleTimer(now, Math.min(wait, deepSleepRemaining));
  }

  function render(): void {
    const now = performance.now();
    ctx.setTransform(canvas.width / scene.width, 0, 0, canvas.height / scene.height, 0, 0);
    ctx.clearRect(0, 0, scene.width, scene.height);
    fishBadge.hidden = true;
    if (exitStartedAt !== null) {
      const elapsed = Math.min(now - exitStartedAt, exitMs);
      headHitArea = null;
      fishingFrameVisible = false;
      drawExit(ctx, elapsed, character, workstation);
      return;
    }
    if (entranceStartedAt !== null) {
      const elapsed = now - entranceStartedAt;
      if (elapsed < entranceMs) {
        headHitArea = null;
        fishingFrameVisible = false;
        drawEntrance(ctx, elapsed, character, workstation);
        return;
      }
      endEntrance(now);
    }
    updateCharacterSwitch(now);
    const sweatMotion = sweat && {
      elapsedMs: reducedMotion.matches ? 750 : now - sweat.startedAt,
      opacity: reducedMotion.matches ? 1
        : 1 - Math.min(1, Math.max(0, (now - sweat.lastPressAt - rapidKeyGapMs) / sweatFadeMs)),
    };
    const fishing = fishingMotionAt(now);
    let deskIdle = currentDeskIdleAt(now);
    if (!fishing && !deskIdle && !activeIdle && pendingSleep && !characterSwitch && !document.hidden) {
      startIdle('sleep', now);
      deskIdle = currentDeskIdleAt(now);
      scheduleIdleTick(now);
    }
    const amount = isFishingVisible(fishing) ? fishing.amount : 0;
    const facing = gazeKey ? keyPosition(gazeKey, workstation.devicesFacePet).facing : 'left';
    const seated = activeIdle === null && idleExit === null && !characterSwitch
      && entranceStartedAt === null && exitStartedAt === null && cheekPinch.amount === 0;
    const gazeOffset = seated ? gaze : undefined;
    const boopMotion = boopAt(now);
    if (characterSwitch) {
      headHitArea = null;
      fishingFrameVisible = false;
      drawCharacterSwitch(ctx, now - characterSwitch.startedAt, character, characterSwitch.to, facing, workstation);
      return;
    }
    if (cheekPinch.amount > 0) {
      fishingFrameVisible = false;
      headHitArea = drawCheekPinchFrame(ctx, workstation, character, cheekPinch, reducedMotion.matches);
      return;
    }
    fishingFrameVisible = amount >= fishingHandoff;
    if (deskIdle?.kind === 'makeup') {
      headHitArea = drawMakeupFrame(ctx, workstation, deskIdle.pose);
      return;
    }
    if (deskIdle?.kind === 'stretch') {
      const { artwork, chairMs } = deskIdle.pose;
      const chair = stretchChairMotion(chairMs);
      headHitArea = artwork
        ? drawStretchFrame(ctx, workstation, character, artwork, chair)
        : drawBearScene(ctx, left.pose, right.pose, workstation, character, facing, headRub, sweatMotion, chair);
      return;
    }
    if (!fishing || amount === 0) {
      headHitArea = drawBearScene(ctx, left.pose, right.pose, workstation, character, facing, headRub, sweatMotion,
        undefined, 1, deskIdle, false, gazeOffset, boopMotion);
      return;
    }

    if (fishingFrameVisible) {
      const entryTime = fishingEntryFrame * fishingFrameMs;
      const elapsed = reducedMotion.matches ? 0
        : entryTime + fishingEntryOffsetMs + Math.max(0, fishing.elapsedMs - fishingCycleStartMs);
      const titleOpacity = smoothStep((amount - 0.82) / 0.18);
      drawSceneChair(ctx, character, { swivel: 1 });
      headHitArea = drawFishingFrame(ctx, character, elapsed, titleOpacity);
      fishBadge.hidden = false;
      updateFishBadge();
      // 唤醒时先把当前拍鱼动作收回交接帧，再沿同一段坐姿动画返回。
      const exitFrom = Math.min(1, fishing.elapsedMs / fishingEnterMs);
      if (idleExit?.kind === 'fishing' && amount < exitFrom && exitFrom > fishingHandoff) {
        ctx.save();
        ctx.globalAlpha = smoothStep((exitFrom - amount) / (exitFrom - fishingHandoff));
        headHitArea = drawFishingFrame(ctx, character, entryTime, 0);
        ctx.restore();
      }
      return;
    }
    headHitArea = drawBearScene(ctx, left.pose, right.pose, workstation, character, facing,
      headRub, sweatMotion, fishingChairMotion(amount));
  }

  function syncCharacter(): Character {
    return characters.querySelector<HTMLInputElement>('input:checked')?.value === '布布' ? '布布' : '一二';
  }

  function updateSceneLabel(): void {
    const label = exitStartedAt !== null ? `${character}正在蹬桌下班`
      : entranceStartedAt !== null ? `${character}正在从键盘后粗现`
      : characterSwitch ? `${character}正在交接给${characterSwitch.to}`
      : cheekPinchGesture ? `${character}正在被捏脸`
      : activeIdle === null ? `${character}坐在键盘和鼠标前` : `${character}${idleDescriptions[activeIdle.kind]}`;
    canvas.setAttribute('aria-label', label);
  }

  // 出场动画只在这里结束：播完、切换角色、窗口隐藏或开启「减少动态效果」时。
  function endEntrance(now = performance.now()): void {
    if (entranceStartedAt === null) return;
    entranceStartedAt = null;
    lastActivityAt = now;
    updateSceneLabel();
    speech.greet();
    if (pendingFishing) startFishingNow();
  }

  function updateCharacterSwitch(now: number): void {
    if (!characterSwitch && selectedCharacter === character) return;

    const animateSwitch = !reducedMotion.matches && switchSpritesReady();
    if (!animateSwitch) {
      characterSwitch = null;
      idleExit = null;
      character = selectedCharacter;
      updateSceneLabel();
      status.textContent = `已选择${character}`;
      return;
    }

    if (characterSwitch && now - characterSwitch.startedAt >= characterSwitchMs) {
      character = characterSwitch.to;
      characterSwitch = null;
      speech.say('switch');
      updateSceneLabel();
      status.textContent = `已选择${character}`;
    }
    // 快速切回时先完成当前交接，再按最后一次选择继续。
    if (!characterSwitch && selectedCharacter !== character && !currentDeskIdleAt(now)
      && !isFishingVisible(fishingMotionAt(now))) {
      characterSwitch = { to: selectedCharacter, startedAt: now };
      updateSceneLabel();
      status.textContent = `正在切换到${selectedCharacter}`;
    }
  }

  function updateIdleScene(): void {
    window.clearTimeout(idleTimer);
    idleTimer = undefined;
    idleTimerAt = Infinity;
    if (document.hidden || entranceStartedAt !== null || exitStartedAt !== null) return;

    const now = performance.now();
    if (activeIdle === null) {
      if (pendingSleep || idleExit) {
        scheduleMotion();
        return;
      }
      // 移动鼠标时只记录时间，等到原来的定时器到期再按最新活动时间计算下一步。
      if (now >= lastActivityAt + idleDelayMs) {
        startIdle(pickLongIdle(now), now);
      } else if (now >= nextShortIdleAt()) {
        shortIdleAttemptedForAt = lastActivityAt;
        shortIdleDelayMs = randomShortIdleDelay();
        if (Math.random() < shortIdleTriggerChance) {
          startIdle(pickShortIdle(character), now);
        } else {
          scheduleIdleTick(now);
          return;
        }
      } else {
        scheduleIdleTick(now);
        return;
      }
    }
    render();
    scheduleIdleTick(now);
  }

  function recordActivity(source: 'user' | 'mouseMove' | 'mouseClick' = 'user'): void {
    if (!inputEnabled) return;
    const now = performance.now();
    if (now < suppressWakeUntil) return;
    // 摸鱼小游戏期间，鼠标移动/按键都用于瞄准与点击；键盘和点击桌宠其他区域才唤醒。
    if (source !== 'user' && activeIdle?.kind === 'fishing' && idleExit === null) return;
    wakeFromIdle();
  }

  function wakeFromIdle(): void {
    const now = performance.now();
    lastActivityAt = now;
    pendingSleep = false;
    if (activeIdle !== null) {
      speech.say('wake');
      beginIdleExit(now);
      scheduleIdleTick(now);
      scheduleMotion();
      return;
    }
    if (!idleExit && idleTimer !== undefined && idleTimerAt > now + nextIdleWaitMs(now)) {
      scheduleIdleTick(now);
    }
  }

  function selectCharacter(next: Character): void {
    if (selectedCharacter === next) return;
    endEntrance();
    wakeFromIdle();
    if (stopHeadRub()) scheduleMotion();
    if (stopCheekPinch(true)) scheduleMotion();
    finishKeyTap(false);
    canvas.classList.remove('head-rub-hover');
    selectedCharacter = next;
    projectionLayer.replaceChildren();
    render();
    if (characterSwitch) scheduleMotion();
  }

  function resizeCanvas(): void {
    const box = canvas.getBoundingClientRect();
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(box.width * scale));
    const height = Math.max(1, Math.round(box.height * scale));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    render();
  }

  function keyForMousePaw(mouseActive: boolean): KeyMotion | null {
    let target: KeyMotion | null = null;
    // 右爪在画面左侧。交给鼠标后，按键剩余的回弹不再抢回这只爪。
    for (const motion of motions.values()) {
      if (keyPosition(motion.key, workstation.devicesFacePet).hand !== 'left') continue;
      const finishingRelease = !mouseActive && left.target === motion.key;
      if (motion.holds > 0 || motion.completingTap || motion.progress > keyReleaseForMouse || finishingRelease) {
        target = motion;
      }
    }
    return target;
  }

  function updateScene(seconds: number, immediate = false): boolean {
    const { devicesFacePet } = workstation;
    const mouseActive = mouseIdleTimer !== undefined;
    let leftTarget = keyTarget(keyForMousePaw(mouseActive), devicesFacePet);
    let rightTarget: KeyMotion | null = null;
    let activeKey: KeyPlacement | undefined;
    depths.clear();
    for (const [key, motion] of motions) {
      // 顺序按最近一次按下更新。每只爪优先照顾自己这侧最后按的键。
      if (keyPosition(key, devicesFacePet).hand === 'right') rightTarget = motion;
      if (motion.holds > 0 || motion.completingTap) activeKey = key;
      const depth = pressDepthAt(motion.progress);
      if (depth > 0) depths.set(key, depth);
    }
    // 松键回弹时保持原朝向，避免在连续敲键之间闪回左侧。
    if (activeKey || motions.size === 0) gazeKey = activeKey;

    let mouseMoving = false;
    if (!leftTarget && (mouseActive || left.target === 'mouse')) {
      const goal = mouseActive ? 1 : 0;
      const swing = approach(left.pose?.swing ?? 0, goal, immediate ? 1 : 1 - Math.exp(-18 * seconds), 0.004);
      mouseMoving = swing !== goal;
      if (swing > 0) {
        leftTarget = { id: 'mouse', pose: { aim: mouseGripPoint(mouse), swing, pressDepth: 0, mouseGrip: 1 } };
      }
    }
    const leftMoving = updateHand(left, leftTarget, seconds);
    const rightMoving = updateHand(right, keyTarget(rightTarget, devicesFacePet), seconds);
    const rubX = headRubGesture?.offset.x ?? 0;
    const rubY = headRubGesture?.offset.y ?? 0;
    const rubAmount = headRubGesture ? 1 : 0;
    const rubBlend = immediate ? 1 : 1 - Math.exp(-(headRubGesture ? 24 : 16) * seconds);
    headRub.x = approach(headRub.x, rubX, rubBlend, 0.1);
    headRub.y = approach(headRub.y, rubY, rubBlend, 0.1);
    headRub.amount = approach(headRub.amount, rubAmount, rubBlend, 0.006);
    const headMoving = headRub.x !== rubX || headRub.y !== rubY || headRub.amount !== rubAmount;
    const pinchX = cheekPinchGesture?.offset.x ?? 0;
    const pinchY = cheekPinchGesture?.offset.y ?? 0;
    const pinchAmount = cheekPinchGesture ? 1 : 0;
    if (cheekPinchGesture) cheekPinch.returning = false;
    const pinchDragBlend = immediate ? 1 : 1 - Math.exp(-(cheekPinchGesture ? 24 : 20) * seconds);
    cheekPinch.x = approach(cheekPinch.x, pinchX, pinchDragBlend, 0.1);
    cheekPinch.y = approach(cheekPinch.y, pinchY, pinchDragBlend, 0.1);
    // 松手时先让脸颊顺着回弹落回第 0 帧，再平滑收回待机姿态。
    const settledToRest = cheekPinchGesture !== null || Math.hypot(cheekPinch.x, cheekPinch.y) < 10;
    const pinchAmountBlend = immediate ? 1 : 1 - Math.exp(-(cheekPinchGesture ? 14 : 13) * seconds);
    if (settledToRest) cheekPinch.amount = approach(cheekPinch.amount, pinchAmount, pinchAmountBlend, 0.005);
    if (cheekPinch.amount === 0) cheekPinch.returning = false;
    const pinchMoving = cheekPinch.x !== pinchX || cheekPinch.y !== pinchY || cheekPinch.amount !== pinchAmount;
    const gazeMoving = Math.abs(gaze.x - gazeTarget.x) > 0.05 || Math.abs(gaze.y - gazeTarget.y) > 0.05;
    const gazeBlend = immediate ? 1 : 1 - Math.exp(-10 * seconds);
    gaze.x = approach(gaze.x, gazeTarget.x, gazeBlend, 0.05);
    gaze.y = approach(gaze.y, gazeTarget.y, gazeBlend, 0.05);
    render();
    return leftMoving || rightMoving || mouseMoving || headMoving || pinchMoving || gazeMoving;
  }

  function animate(time: number): void {
    frameId = null;
    const seconds = previousTime === 0 ? 1 / 60 : Math.min((time - previousTime) / 1_000, 0.05);
    previousTime = time;
    let keysMoving = false;

    for (const [key, motion] of motions) {
      const held = motion.holds > 0 ? 1 : 0;
      // 即使在首帧前松手，短敲也会先碰一次键帽，再开始回弹。
      const target = motion.completingTap ? 1 : held;
      const speed = target > motion.progress ? 19 : 17;
      motion.progress += (target - motion.progress) * (1 - Math.exp(-speed * seconds));
      if (motion.completingTap && motion.progress >= minTapProgress) motion.completingTap = false;
      if (!motion.completingTap && Math.abs(held - motion.progress) < 0.005) motion.progress = held;
      if (motion.progress === 0 && !motion.completingTap && !held) motions.delete(key);
      keysMoving ||= motion.completingTap || motion.progress !== held;
    }

    const handsMoving = updateScene(seconds);
    const idleEntering = !document.hidden && activeIdle !== null
      && time - activeIdle.startedAt < idleEnterDuration(activeIdle.kind);
    if (keysMoving || handsMoving || sweat || idleExit || idleEntering || pendingSleep || characterSwitch || entranceStartedAt !== null || boop || (exitStartedAt !== null && performance.now() - exitStartedAt < exitMs)) {
      frameId = requestAnimationFrame(animate);
    }
    else {
      previousTime = 0;
      if (!activeIdle && !idleExit && !pendingSleep) scheduleIdleTick(performance.now());
    }
  }

  function finishMotion(): void {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    previousTime = 0;
    if (reducedMotion.matches) endEntrance();
    for (const [key, motion] of motions) {
      motion.completingTap = false;
      motion.progress = motion.holds > 0 ? 1 : 0;
      if (motion.progress === 0) motions.delete(key);
    }
    updateScene(changeKeySeconds, true);
    if (!reducedMotion.matches && (sweat || idleExit || pendingSleep || characterSwitch || entranceStartedAt !== null || exitStartedAt !== null || boop)) scheduleMotion();
  }

  function scheduleMotion(): void {
    if (reducedMotion.matches) finishMotion();
    else if (frameId === null) frameId = requestAnimationFrame(animate);
  }

  function updateInput(motion: KeyMotion): void {
    status.textContent = `${character}${motion.holds > 0 ? '按下' : '松开'} ${motion.key.label} 键`;
    scheduleMotion();
  }

  function clearSweat(): void {
    window.clearTimeout(sweatIdleTimer);
    sweatIdleTimer = undefined;
    sweat = null;
  }

  function recordKeyPress(): void {
    const now = performance.now();
    bumpCombo(now);
    statsDelta.keys += 1;
    if (statsDelta.keys % 25 === 0) maybeCompleteWish();
    if (now - lastKeyPressAt > rapidKeyGapMs) typingStartedAt = now;
    lastKeyPressAt = now;
    if (now - typingStartedAt <= sweatDelayMs) return;

    const wasSweating = sweat !== null;
    sweat = { startedAt: sweat?.startedAt ?? now, lastPressAt: now };
    if (!wasSweating) speech.say('typing');
    window.clearTimeout(sweatIdleTimer);
    sweatIdleTimer = window.setTimeout(() => {
      clearSweat();
      scheduleMotion();
    }, rapidKeyGapMs + sweatFadeMs);
  }

  function hold(source: string, key: KeyPlacement, fromKeyboard = false): void {
    if (inputs.has(source)) return;
    if (fromKeyboard) recordKeyPress();
    const motion = motions.get(key) ?? { key, holds: 0, progress: 0, completingTap: false };
    inputs.set(source, motion);
    if (motion.holds++ > 0) {
      if (fromKeyboard) scheduleMotion();
      return;
    }
    motion.completingTap = true;
    motions.delete(key);
    motions.set(key, motion);
    if (projectionEnabled && !fishingFrameVisible && !characterSwitch && entranceStartedAt === null) {
      showKeyProjection(projectionLayer, key, character, workstation.devicesFacePet);
    }
    updateInput(motion);
  }

  function release(source: string): void {
    const motion = inputs.get(source);
    if (!motion) return;
    inputs.delete(source);
    if (--motion.holds === 0) updateInput(motion);
  }

  function preserveBrowserShortcut(event: KeyboardEvent): boolean {
    return event.code === 'Tab' || event.code === 'Escape' || event.metaKey || event.ctrlKey || event.altKey;
  }

  window.addEventListener('keydown', (event) => {
    if (!inputEnabled || exitStartedAt !== null) return;
    recordActivity();
    if (event.target instanceof Element && header.contains(event.target)
      && (event.code === 'Space' || event.code === 'Enter' || event.code.startsWith('Arrow'))) return;
    const key = keyForCode(event.code);
    if (!key) return;
    if (!preserveBrowserShortcut(event)) event.preventDefault();
    if (!event.repeat) hold(`key:${event.code}`, key, true);
  });

  window.addEventListener('keyup', (event) => {
    if (!inputEnabled || exitStartedAt !== null) return;
    recordActivity();
    const source = `key:${event.code}`;
    if (!inputs.has(source)) return;
    if (!preserveBrowserShortcut(event)) event.preventDefault();
    release(source);
  });

  function resetPointer(): void {
    pointer = null;
    window.clearTimeout(mouseIdleTimer);
    mouseIdleTimer = undefined;
  }

  function moveMouse(deltaX: number, deltaY: number): void {
    if (headRubGesture || cheekPinchGesture) return;
    if (!keyForMousePaw(true)) {
      // 换算桌面上的相对位移，在键盘左侧给鼠标留一小块活动范围。
      const dx = deltaX * scene.width / Math.max(1, canvas.clientWidth) * 0.18;
      const dy = deltaY * scene.height / Math.max(1, canvas.clientHeight) * 0.18;
      mouse.x = Math.max(mouseHome.x - 10, Math.min(mouseHome.x + 10, mouse.x + dx));
      mouse.y = Math.max(mouseHome.y - 12, Math.min(mouseHome.y + 12, mouse.y + dy));
    }
    window.clearTimeout(mouseIdleTimer);
    mouseIdleTimer = window.setTimeout(() => {
      mouseIdleTimer = undefined;
      scheduleMotion();
    }, mouseIdleDelayMs);
    scheduleMotion();
  }

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !inputEnabled) return;
    recordActivity('mouseMove');
    if (cheekPinchGesture?.pointerId === event.pointerId) {
      if ((event.buttons & 1) === 0) {
        if (stopCheekPinch()) scheduleMotion();
        return;
      }
      if (!canvas.hasPointerCapture(event.pointerId)) canvas.setPointerCapture(event.pointerId);
      const point = scenePoint(event);
      const dx = point.x - cheekPinchGesture.start.x;
      const dy = point.y - cheekPinchGesture.start.y;
      const scale = Math.max(1, Math.hypot(dx, dy) / headRubRadius);
      cheekPinchGesture.offset = { x: dx / scale, y: dy / scale };
      const now = performance.now();
      if (now - lastHeartAt > 120) {
        lastHeartAt = now;
        spawnHeart();
      }
      scheduleMotion();
      return;
    }
    if (headRubGesture?.pointerId === event.pointerId) {
      if ((event.buttons & 1) === 0) {
        if (stopHeadRub()) scheduleMotion();
        return;
      }
      if (!canvas.hasPointerCapture(event.pointerId)) canvas.setPointerCapture(event.pointerId);
      const point = scenePoint(event);
      const dx = point.x - headRubGesture.start.x;
      const dy = point.y - headRubGesture.start.y;
      // 保留鼠标移动方向，限制拖出头部后颈部的摆幅。
      const scale = Math.max(1, Math.hypot(dx, dy) / headRubRadius);
      headRubGesture.offset = { x: dx / scale, y: dy / scale };
      const now = performance.now();
      if (now - lastHeartAt > 80) {
        lastHeartAt = now;
        spawnHeart();
      }
      scheduleMotion();
      return;
    }
    if (pendingKeyTap?.pointerId === event.pointerId) {
      if ((event.buttons & 1) === 0) {
        finishKeyTap(false);
      } else if (movedPastTap(event, pendingKeyTap.start)) {
        finishKeyTap(false);
        void petWindow?.startDragging();
      }
      return;
    }
    if (!petWindow && event.target === canvas) {
      const hovered = scenePoint(event);
      canvas.classList.toggle('head-rub-hover', isOnHead(hovered) || isOnCheek(hovered));
    }
    if (nativeMouse) return;
    const next = { x: event.clientX, y: event.clientY };
    if (pointer && next.x === pointer.x && next.y === pointer.y) return;
    moveMouse(pointer ? next.x - pointer.x : 0, pointer ? next.y - pointer.y : 0);
    pointer = next;
  });

  document.documentElement.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    recordActivity('mouseMove');
    if (nativeMouse || !pointer) return;
    resetPointer();
    scheduleMotion();
  });

  function scenePoint(event: PointerEvent): MousePosition {
    const box = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - box.left) * scene.width / box.width,
      y: (event.clientY - box.top) * scene.height / box.height,
    };
  }

  function hitTestHead(path: Path2D | undefined, point: MousePosition): boolean {
    if (!headHitArea || !path) return false;
    ctx.save();
    ctx.setTransform(headHitArea.transform);
    const hit = ctx.isPointInPath(path, point.x * canvas.width / scene.width, point.y * canvas.height / scene.height);
    ctx.restore();
    return hit;
  }

  function isOnHead(point: MousePosition): boolean {
    return hitTestHead(headHitArea?.path, point);
  }

  function isOnCheek(point: MousePosition): boolean {
    return hitTestHead(headHitArea?.cheek, point);
  }

  function isOnEar(point: MousePosition): boolean {
    return hitTestHead(headHitArea?.ear, point);
  }

  function isOnFish(point: MousePosition): boolean {
    return hitTestHead(headHitArea?.fish, point);
  }

  function updateFishBadge(): void {
    const today = todayStatsBase.fishCaught + statsDelta.fishCaught;
    fishBadge.textContent = `🐟 摸鱼值 ${fishScore}${fishCombo > 1 ? ` ×${fishCombo}` : ''} · 今日 ${today}`;
  }

  const fishPhrases = ['摸鱼值 +1', '功德 +1', '带薪摸鱼', '老板没看见', '鱼：别拍了', '再摸一条', '摸鱼中，勿扰'];

  function playKnockSound(auto = false): void {
    if (!fishSound) return;
    try {
      audioContext ??= new AudioContext();
      const ctx = audioContext;
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.09);
      gain.gain.setValueAtTime(auto ? 0.07 : 0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } catch {
      // 音频不可用时静默降级。
    }
  }

  function spawnFishFeedback(text: string): void {
    const left = 45 + (Math.random() - 0.5) * 16;
    const top = 58 + (Math.random() - 0.5) * 10;
    const pop = document.createElement('span');
    pop.className = 'fish-pop';
    pop.textContent = text;
    pop.style.left = `${left}%`;
    pop.style.top = `${top}%`;
    stage.append(pop);
    window.setTimeout(() => pop.remove(), 900);
    const ripple = document.createElement('span');
    ripple.className = 'fish-ripple';
    ripple.style.left = `${left}%`;
    ripple.style.top = `${top}%`;
    stage.append(ripple);
    window.setTimeout(() => ripple.remove(), 560);
  }

  function catchFish(auto = false): void {
    const now = performance.now();
    if (now - lastCatchAt < 260) return;
    lastCatchAt = now;
    if (!auto) suppressWakeUntil = now + 350;
    fishScore += 1;
    if (auto) {
      fishCombo = 1;
    } else {
      fishCombo = now - fishComboAt < 1_500 ? fishCombo + 1 : 1;
      fishComboAt = now;
    }
    statsDelta.fishCaught += 1;
    playKnockSound(auto);
    spawnFishFeedback(fishScore % 10 === 0
      ? `第 ${fishScore} 条！`
      : fishPhrases[Math.floor(Math.random() * fishPhrases.length)]);
    fishBadge.classList.remove('pulse');
    void fishBadge.offsetWidth;
    fishBadge.classList.add('pulse');
    if (!auto) speech.say('catch');
    updateFishBadge();
    if (fishScore % 5 === 0 && core) {
      void core.invoke<PetProfile>('record_care', { todayDay: localDayNumber(), action: 'fishingCatch' })
        .then(applyProfile)
        .catch((error: unknown) => console.error('记录点鱼失败', error));
    }
  }

  function stopHeadRub(): boolean {
    if (!headRubGesture) return false;
    const { pointerId } = headRubGesture;
    headRubGesture = null;
    if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
    canvas.classList.remove('head-rubbing');
    status.textContent = '';
    return true;
  }

  function stopCheekPinch(immediate = false): boolean {
    const hadGesture = cheekPinchGesture !== null;
    if (cheekPinchGesture) {
      const { pointerId } = cheekPinchGesture;
      cheekPinchGesture = null;
      if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
      canvas.classList.remove('head-rubbing');
      if (status.textContent === `正在捏${character}的脸`) status.textContent = '';
    }
    if (immediate) {
      const wasActive = cheekPinch.amount > 0;
      cheekPinch.x = 0;
      cheekPinch.y = 0;
      cheekPinch.amount = 0;
      cheekPinch.returning = false;
      if (wasActive || hadGesture) updateSceneLabel();
      return wasActive || hadGesture;
    }
    if (hadGesture) {
      cheekPinch.returning = true;
      updateSceneLabel();
    }
    return hadGesture;
  }

  function movedPastTap(event: MouseEvent, start: MousePosition): boolean {
    return Math.hypot(event.clientX - start.x, event.clientY - start.y) >= windowDragThreshold;
  }

  function finishKeyTap(tapped: boolean): void {
    if (!pendingKeyTap) return;
    const { pointerId, key } = pendingKeyTap;
    pendingKeyTap = null;
    if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
    if (tapped) {
      const source = `pointer:${pointerId}`;
      hold(source, key);
      release(source);
    }
  }

  if (!petWindow) canvas.addEventListener('pointerleave', () => canvas.classList.remove('head-rub-hover'));

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || (event.ctrlKey && navigator.platform.startsWith('Mac')) || exitStartedAt !== null) return;
    if (!inputEnabled) {
      if (event.isPrimary) void petWindow?.startDragging();
      return;
    }
    const point = scenePoint(event);
    const key = fishingFrameVisible || characterSwitch || entranceStartedAt !== null
      ? undefined : keyAtPoint(point.x, point.y, workstation.devicesFacePet);
    if (!key) {
      if (event.isPrimary && event.pointerType === 'mouse' && fishingFrameVisible
        && activeIdle?.kind === 'fishing' && !idleExit && isOnFish(point)) {
        catchFish();
        return;
      }
      if (event.isPrimary && event.pointerType === 'mouse' && isOnEar(point)) {
        const tilt = point.x < scene.width / 2 ? -0.12 : 0.12;
        resetPointer();
        startBoop(tilt, 'ear');
        return;
      }
      if (event.isPrimary && event.pointerType === 'mouse' && !activeIdle && !idleExit && isOnCheek(point)) {
        canvas.setPointerCapture(event.pointerId);
        cheekPinchGesture = { pointerId: event.pointerId, start: point, offset: { x: 0, y: 0 }, startedAt: performance.now() };
        cheekPinch.returning = false;
        resetPointer();
        canvas.classList.remove('head-rub-hover');
        canvas.classList.add('head-rubbing');
        status.textContent = `正在捏${character}的脸`;
        speech.say('cheekPinch');
        statsDelta.cheekPinches += 1;
        updateSceneLabel();
        scheduleMotion();
      } else if (event.isPrimary && event.pointerType === 'mouse' && isOnHead(point)) {
        const now = performance.now();
        if (lastHeadTap && now - lastHeadTap.at < 350
          && Math.hypot(point.x - lastHeadTap.x, point.y - lastHeadTap.y) < 6) {
          lastHeadTap = null;
          resetPointer();
          startBoop(0, 'boop');
          return;
        }
        canvas.setPointerCapture(event.pointerId);
        headRubGesture = { pointerId: event.pointerId, start: point, offset: { x: 0, y: 0 }, startedAt: now };
        resetPointer();
        canvas.classList.remove('head-rub-hover');
        canvas.classList.add('head-rubbing');
        status.textContent = `正在揉${character}的头`;
        speech.say('headRub');
        statsDelta.headRubs += 1;
        void core?.invoke<PetProfile>('record_care', { todayDay: localDayNumber(), action: 'headRub' })
          .then((profile) => {
            applyProfile(profile);
            maybeCompleteWish();
          })
          .catch((error: unknown) => console.error('记录互动失败', error));
        scheduleMotion();
      } else if (petWindow && event.isPrimary) void petWindow.startDragging();
      return;
    }
    canvas.setPointerCapture(event.pointerId);
    if (petWindow && event.isPrimary && event.pointerType === 'mouse') {
      pendingKeyTap = { pointerId: event.pointerId, start: { x: event.clientX, y: event.clientY }, key };
    } else {
      hold(`pointer:${event.pointerId}`, key);
    }
  });
  const endPointer = (event: PointerEvent) => {
    if (cheekPinchGesture?.pointerId === event.pointerId && stopCheekPinch()) scheduleMotion();
    if (headRubGesture?.pointerId === event.pointerId) {
      const gesture = headRubGesture;
      const now = performance.now();
      const tapped = now - gesture.startedAt < 300
        && Math.hypot(gesture.offset.x, gesture.offset.y) < 6;
      if (stopHeadRub()) scheduleMotion();
      if (tapped) lastHeadTap = { at: now, x: gesture.start.x, y: gesture.start.y };
    }
    if (pendingKeyTap?.pointerId === event.pointerId) {
      finishKeyTap(event.type === 'pointerup' && event.button === 0 && !movedPastTap(event, pendingKeyTap.start));
    }
    release(`pointer:${event.pointerId}`);
  };
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);
  window.addEventListener('pointerdown', () => recordActivity());
  window.addEventListener('pointerup', () => recordActivity());
  window.addEventListener('wheel', () => recordActivity(), { passive: true });
  canvas.addEventListener('lostpointercapture', (event) => {
    const isGesture = cheekPinchGesture?.pointerId === event.pointerId || headRubGesture?.pointerId === event.pointerId || pendingKeyTap?.pointerId === event.pointerId;
    if (!isGesture || (event.buttons & 1) === 0) endPointer(event);
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button !== 0) return;
    if (stopCheekPinch()) scheduleMotion();
    if (stopHeadRub()) scheduleMotion();
    if (pendingKeyTap) finishKeyTap(!movedPastTap(event, pendingKeyTap.start));
  });

  function resetInput(cancelGestures = true): void {
    // 失焦清空所有输入来源，防止系统把 keyup 送给其他窗口时留下压住的键。
    inputs.clear();
    motions.clear();
    typingStartedAt = -Infinity;
    lastKeyPressAt = -Infinity;
    clearSweat();
    if (cancelGestures) {
      stopCheekPinch();
      stopHeadRub();
      finishKeyTap(false);
    }
    canvas.classList.remove('head-rub-hover');
    resetPointer();
    if (headRubGesture || cheekPinchGesture || cheekPinch.amount > 0) {
      scheduleMotion();
    } else {
      if (activeIdle === null) status.textContent = '';
      finishMotion();
    }
  }

  window.addEventListener('blur', () => resetInput());
  if (petWindow) {
    void petWindow.listen<boolean>('pet-input-enabled', ({ payload }) => {
      if (inputEnabled === payload) return;
      inputEnabled = payload;
      resetInput();
      projectionLayer.replaceChildren();
    });
    void petWindow.listen<PetPreferences>('pet-preferences', ({ payload }) => {
      setSceneOpacity(payload.opacity);
      speech.nickname = payload.nickname;
      speech.enabled = payload.bubbleEnabled;
      speech.setBirthday(payload.birthday);
      speech.setTone(payload.tone);
      applyTheme(payload.theme);
      applyAccessory(payload.accessory);
      comboEnabled = payload.comboEnabled;
      hourlyChime = payload.hourlyChime;
      fishSound = payload.fishSound;
      fishAuto = payload.fishAuto;
      if (!payload.bubbleEnabled) speech.hide();
      if (!comboEnabled) comboLayer.hidden = true;
      scheduleMotion();
      if (workstation.devicesFacePet !== payload.devicesFacePet) {
        workstation.devicesFacePet = payload.devicesFacePet;
        finishKeyTap(false);
        projectionLayer.replaceChildren();
        if (left.target === 'mouse') left.from = null;
        else updateHand(left, null, 0);
        updateHand(right, null, 0);
        scheduleMotion();
      }
      setProjectionEnabled(payload.keyProjection);
      selectCharacter(payload.character);
    });
    void petWindow.listen<PetAction>('pet-input', ({ payload }) => {
      if (payload.kind === 'reset') {
        nativeMouse = false;
        gazeTarget.x = 0;
        gazeTarget.y = 0;
      }
      if (!inputEnabled || document.hidden || exitStartedAt !== null) return;
      if (payload.kind !== 'reset') {
        recordActivity(payload.kind === 'mouse' ? 'mouseMove' : payload.kind === 'activity' ? 'mouseClick' : 'user');
      }
      if (payload.kind === 'mouse') {
        nativeMouse = true;
        if (payload.cursor) updateGaze(payload.cursor);
        moveMouse(payload.dx, payload.dy);
      } else if (payload.kind === 'reset') {
        resetInput();
      } else if (payload.kind === 'key' || payload.kind === 'backgroundKey') {
        const source = `background:${payload.code}`;
        if (!payload.down) {
          // 松开前可能已经把焦点切回桌宠。
          release(source);
        } else if (payload.kind === 'backgroundKey' || !document.hasFocus()) {
          const key = keyForCode(payload.code);
          if (key) hold(source, key, true);
        }
      }
    });
    void petWindow.listen<'tea' | 'boba'>('pet-feed', ({ payload }) => {
      if (!core || exitStartedAt !== null) return;
      wakeFromIdle();
      const kind: 'tea' | 'boba' = payload === 'boba' ? 'boba' : 'tea';
      if (activeIdle?.kind !== kind) {
        const now = performance.now();
        startIdle(kind, now);
        scheduleIdleTick(now);
      }
      speech.say('feed', { force: true });
      scheduleMotion();
      statsDelta.feeds += 1;
      void core.invoke<PetProfile>('feed_pet', { todayDay: localDayNumber(), kind })
        .then((profile) => {
          applyProfile(profile);
          maybeCompleteWish();
        })
        .catch((error: unknown) => console.error('投喂失败', error));
    });
    void petWindow.listen('pet-start-fishing', () => {
      startFishingNow();
    });
    void petWindow.listen('pet-exit', () => {
      if (exitStartedAt !== null) return;
      flushStats();
      endEntrance();
      wakeFromIdle();
      stopCheekPinch(true);
      resetInput();
      projectionLayer.replaceChildren();
      exitStartedAt = performance.now();
      speech.say('quit', { force: true, durationMs: 2_400 });
      updateSceneLabel();
      scheduleMotion();
    });
    window.addEventListener('focus', () => resetInput(false));
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      flushStats();
      endEntrance();
      stopCheekPinch(true);
      resetInput();
      projectionLayer.replaceChildren();
      speech.hide();
    } else {
      speech.greet();
    }
    updateIdleScene();
  });
  reducedMotion.addEventListener('change', () => {
    projectionLayer.replaceChildren();
    finishMotion();
    if (activeIdle !== null || pendingSleep) updateIdleScene();
  });
  new ResizeObserver(resizeCanvas).observe(canvas);
  window.addEventListener('resize', resizeCanvas);
  redrawWhenExitLoads(render);
  updateSceneLabel();
  resizeCanvas();
  if (entranceStartedAt !== null) scheduleMotion();
  else speech.greet();
  updateIdleScene();
  window.setInterval(flushStats, 30_000);
  window.addEventListener('pagehide', flushStats);
  window.setInterval(() => {
    if (!fishAuto || document.hidden) return;
    if (activeIdle?.kind !== 'fishing' || idleExit !== null) return;
    catchFish(true);
  }, 1_000);
  scheduleChime();
  if (launchFishing) startFishingNow();
}
