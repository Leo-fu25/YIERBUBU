import './style.css';
import { idleInterval, MotionCadence } from './renderCadence';
import {
  defaultKeyboardLayout, isKeyboardLayout, isMainTypingKey, keyAtPoint, keyForCode, keyPoint, keyPosition,
  typingShiftFor, type Hand, type KeyboardLayout, type KeyPlacement,
} from './keyboard';
import {
  addMouseClickEffect, drawMouseClickEffects, emptyMouseButtonDepths, mouseGripPoint, mouseHomeFor,
  type MouseButton, type MouseClickEffect, type MousePosition,
} from './mouse';
import {
  applyAccessory, applyEmotion, drawBearScene, drawSceneChair, releaseInteractionLayers, scene, typingHover,
  type Character, type HeadHitArea, type HeadRubMotion, type PawMotion,
} from './bearScene';
import { drawFishingFrame, fishingEntryFrame, fishingFrameMs } from './fishing';
import { fishingChairMotion, fishingEnterMs, fishingHandoff } from './fishingChairMotion';
import { mix, smoothStep } from './drawUtils';
import {
  bobaDurationMs, deepSleepIdleMs, deskIdleEnterMs, deskIdleExitPoseAt, deskIdleFrameMs, deskIdlePoseAt, idleDelayMs,
  isLateNight, shortIdleCooldownMs, teaDurationMs, shortIdleMaxMs, shortIdleMinMs, shortIdleTriggerChance, type DeskIdlePose,
  type IdleKind,
} from './idleActions';
import {
  drawDuoAction, DUO_ACTION_IDS, DUO_ACTION_LABELS, DUO_ACTION_LINES, DUO_ACTION_MS, isDuoActionReady,
  preloadDuoAction, type DuoActionKind,
} from './duoActions';
import { characterSwitchMs, drawCharacterSwitch, switchHandoffMs, switchHoldUntil } from './characterSwitch';
import { drawEntrance, entranceMs } from './entrance';
import { drawExit, exitHoldUntil, exitMs } from './exit';
import { drawStretchFrame } from './stretch';
import { stretchChairMotion, stretchDurationMs } from './stretchMotion';
import { whistleDurationMs } from './whistle';
import { drawMakeupFrame } from './makeup';
import { makeupDurationMs, makeupNextFrameIn } from './makeupMotion';
import { nosePickDurationMs, nosePickNextFrameIn } from './nosePick';
import { noodleDurationMs } from './noodle';
import { drumstickDurationMs } from './drumstick';
import { drawCheekRubFrame } from './cheekRub';
import { cheekRubDurationMs, cheekRubExitDuration } from './cheekRubMotion';
import { drawCheekPinchFrame, type CheekPinchMotion } from './cheekPinch';
import {
  addCanvasKeyProjection, clearCanvasKeyProjections, clearDomKeyProjections, drawCanvasKeyProjections,
  showKeyProjection, type CanvasKeyProjection,
} from './keyProjection';
import { defaultRestReminder, tauri, type PassThroughCursor, type PetPreferences, type PetSettings } from './desktopApi';
import { Speech, localDayNumber } from './speech';
import { applyTheme } from './theme';
import { levelFor } from './levels';
import {
  MOOD_DAILY_GAIN_CAP, clampMoodScore, moodBandForScore, moodForScore, parseStoredMood,
} from './mood';
import {
  badgeDefs, badgeGoals, fishAvailableAt, fishDexMask, fishSpecies, minFishCount, rareFishCount,
  readFishCounts, readUnlockedBadges, type BadgeId, type FishSpecies, type StageToast,
} from './collection';
import { diaryStorageKey, timelineStorageKey, type DiaryEntry, type TimelineEvent } from './journal';
import { festivalStoryFor, populateAmbience, seasonalAccessoryFor } from './ambience';
import { drawOffworkOverlay, offworkMs } from './offwork';
import type { PetProfile } from './desktopApi';
import {
  drawRestReminderButton, drawRestReminderTitle, positionRestReminderButton, restReminderButtonDelayMs,
  restReminderResponseMs, restReminderSceneOffset, restReminderTitleFrameMs,
} from './restReminder';

// 按键进度从 0 到 1。重敲时只需抬到接触点上方，不必整只爪子收回。
const contactProgress = 0.75;
const repeatLiftProgress = 0.46;
const repeatLiftSeconds = 0.065;
const keyReleaseSeconds = 0.14;
const keyPressSeconds = 0.098;
const chordPressSeconds = 0.085;
const mouseReachSeconds = 0.215;
const fullTravelDistance = 130;
// 悬停高度的趋近速率（每秒）与停敲后的悬停保持时长，避免单手连续敲键时另一只空闲爪反复起落抽搐。
const hoverRate = { raise: 14, release: 7 };
const hoverHoldMs = 320;
// 副键区（方向键 / 编辑区 / 小键盘）统一使用固定水平跟进位，避免同区连敲时角色随按键逐键左右挪动。
const sideZoneShift = 22;
const mouseIdleDelayMs = 350;
const activeMouseGraceMs = 120;
const typingIdleDelayMs = 450;
const keyReleaseForMouse = 0.38;
const headRubRadius = 78;
const windowDragThreshold = 4;
const rapidKeyGapMs = 300;
const sweatDelayMs = 3_000;
const sweatFadeMs = 240;
const fishingExitMs = 1_340;
const fishingCycleStartMs = fishingEnterMs * fishingHandoff;
const fishingEntryOffsetMs = 62;
const passThroughHoverOpacity = 50;
const passThroughHoverRecheckMs = 100;
const restReminderAnnouncement = '休息时间到';

type PetAction =
  | { kind: 'key' | 'backgroundKey'; code: string; down: boolean }
  | { kind: 'mouse'; dx: number; dy: number; cursor?: { x: number; y: number } | null }
  | { kind: 'mouseButton'; button: MouseButton; down: boolean }
  | { kind: 'activity' }
  | { kind: 'reset' };

const petWindow = tauri?.window.getCurrentWindow();
if (petWindow) document.documentElement.classList.add('desktop-pet');

interface KeyMotion {
  key: KeyPlacement;
  holds: number;
  progress: number;
  completingTap: boolean;
  lifting: boolean;
}

interface MouseButtonMotion {
  held: boolean;
  progress: number;
  completingTap: boolean;
}

const mouseButtonOrder: readonly MouseButton[] = ['left', 'right', 'middle'];
const mouseButtonLabels: Record<MouseButton, string> = {
  left: '左键',
  right: '右键',
  middle: '滚轮键',
};

function mouseButtonFromDom(button: number): MouseButton | undefined {
  if (button === 0) return 'left';
  if (button === 1) return 'middle';
  if (button === 2) return 'right';
  return undefined;
}

interface HandTarget {
  id: KeyPlacement | 'mouse' | 'hover';
  pose: PawMotion;
}

interface HandMotion {
  target: HandTarget['id'] | null;
  pose: PawMotion | null;
  from: PawMotion | null;
  travel: number;
  keyDistance: number;
}

interface HeadRubGesture {
  pointerId: number;
  start: MousePosition;
  offset: MousePosition;
  sample?: { clientX: number; clientY: number; bounds: DOMRect; pending: boolean };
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
type RestReminder =
  | { phase: 'rubbing'; respondBy: number | null }
  | { phase: 'closing'; rubbingElapsedMs: number; stretch: boolean }
  | { phase: 'stretching' };

const shortIdleActions = {
  tea: { durationMs: teaDurationMs, weight: 2 },
  boba: { durationMs: bobaDurationMs, weight: 2 },
  noodle: { durationMs: noodleDurationMs, weight: 0 },
  drumstick: { durationMs: drumstickDurationMs, weight: 0 },
  cheekRub: { durationMs: cheekRubDurationMs, weight: 2 },
  stretch: { durationMs: stretchDurationMs, weight: 2 },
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

function isShortIdle(kind: string): kind is ShortIdleKind {
  return Object.prototype.hasOwnProperty.call(shortIdleActions, kind);
}

function pickShortIdle(character: Character): ShortIdleKind {
  const available = shortIdleKinds.filter(kind => {
    const action = shortIdleActions[kind];
    return action.weight > 0 && (!('ready' in action) || action.ready(character));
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
  | { kind: 'desk'; at: number; from: DeskIdlePose; manual?: boolean };

const idleDescriptions: Record<IdleKind, string> = {
  fishing: '正在摸鱼',
  phone: '正在偷偷玩手机',
  tea: '正在喝热茶',
  boba: '正在喝珍珠奶茶',
  noodle: '正在吃泡面',
  drumstick: '正在吃鸡腿',
  cheekRub: '正在揉脸',
  stretch: '正在伸懒腰',
  whistle: '正在吹口哨',
  makeup: '正在补妆',
  nosePick: '正在抠鼻屎',
  sleep: '正在打瞌睡',
};

function idleEnterDuration(kind: IdleKind): number {
  return kind === 'fishing' ? fishingEnterMs : deskIdleEnterMs[kind];
}

// 注意：这些常量在下方 startBearScene() 的同步初始化阶段就会被读取，
// 必须定义在文件更靠前的顶层调用之前，否则会触发暂时性死区（TDZ）。
type FeedKindId = 'tea' | 'boba' | 'noodle' | 'drumstick';
const feedKindIds: readonly FeedKindId[] = ['tea', 'boba', 'noodle', 'drumstick'];
const feedLabels: Record<FeedKindId, string> = { tea: '热茶', boba: '珍珠奶茶', noodle: '泡面', drumstick: '鸡腿' };

interface FeedMemory {
  counts: Record<FeedKindId, number>;
}

function readFeedMemory(): FeedMemory {
  const stored = readStoredJson<{ counts?: Partial<Record<FeedKindId, number>> }>('yierbubu.feedMemory', {});
  const counts: Record<FeedKindId, number> = { tea: 0, boba: 0, noodle: 0, drumstick: 0 };
  for (const kind of feedKindIds) {
    counts[kind] = Math.max(0, Math.floor(Number(stored.counts?.[kind]) || 0));
  }
  return { counts };
}

/** 投喂满 3 次后才形成偏好：返回历来最常喂的那一种。 */
function feedFavorite(memory: FeedMemory): FeedKindId | null {
  let best: FeedKindId | null = null;
  let total = 0;
  for (const kind of feedKindIds) {
    total += memory.counts[kind];
    if (memory.counts[kind] > 0 && (best === null || memory.counts[kind] > memory.counts[best])) best = kind;
  }
  return total >= 3 ? best : null;
}

function readStoredNumber(key: string, fallback = 0): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const value = Number(raw);
    return Number.isFinite(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function writeStoredNumber(key: string, value: number): void {
  try { localStorage.setItem(key, String(value)); } catch { /* ignore */ }
}

interface LifetimeStats {
  keys: number;
  headRubs: number;
  feeds: number;
  switches: number;
  bestCombo: number;
}

function zeroLifetime(): LifetimeStats {
  return { keys: 0, headRubs: 0, feeds: 0, switches: 0, bestCombo: 0 };
}

function normalizeLifetime(value: unknown): LifetimeStats | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const num = (key: string) => Math.max(0, Math.floor(Number(record[key]) || 0));
  return {
    keys: num('keys'),
    headRubs: num('headRubs'),
    feeds: num('feeds'),
    switches: num('switches'),
    bestCombo: num('bestCombo'),
  };
}

function readLifetime(): LifetimeStats | null {
  try {
    const raw = localStorage.getItem('yierbubu.lifetime');
    return raw ? normalizeLifetime(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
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

function updateHand(hand: HandMotion, target: HandTarget | null, seconds: number): boolean {
  if (!target) {
    hand.target = null;
    hand.pose = null;
    hand.from = null;
    return false;
  }

  const next = target.pose;
  if (hand.target !== target.id) {
    const from = hand.pose;
    hand.keyDistance = hand.target !== 'mouse' && target.id !== 'mouse' && from
      ? Math.min(1, Math.hypot(next.aim.x - from.aim.x, next.aim.y - from.aim.y) / fullTravelDistance) : 0;
    hand.target = target.id;
    hand.from = hand.pose;
    hand.travel = 0;
  }

  // 落键前完成横移（连打快敲也在接触键帽前到位），转去拿鼠标时留出屈臂的时间。
  const travelSeconds = target.id === 'mouse' ? mouseReachSeconds
    : 0.028 + 0.016 * hand.keyDistance;
  hand.travel = Math.min(1, hand.travel + seconds / travelSeconds);
  if (hand.from && hand.travel < 1) {
    const t = smoothStep(hand.travel);
    const from = hand.from;
    const arc = Math.sin(Math.PI * t);
    const betweenKeys = !from.mouseGrip && target.id !== 'mouse';
    hand.pose = {
      aim: {
        x: mix(from.aim.x, next.aim.x, t),
        y: mix(from.aim.y, next.aim.y, t) - (betweenKeys ? 3 + 5 * hand.keyDistance : 0) * arc,
      },
      swing: Math.max(0, mix(from.swing, next.swing, t) - (betweenKeys ? 0 : 0.26 * arc)),
      pressDepth: mix(from.pressDepth, next.pressDepth, t),
      mouseGrip: mix(from.mouseGrip ?? 0, next.mouseGrip ?? 0, t),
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

type DailyEventKind = 'headRuby' | 'feed' | 'catch' | 'boop' | 'keys';

interface DailyEventDef {
  kind: DailyEventKind;
  text: string;
  target: number;
}

const dailyEvents: readonly DailyEventDef[] = [
  { kind: 'headRuby', text: '今天的小事件：摸摸我的头嘛～', target: 1 },
  { kind: 'feed', text: '今天的小事件：给我投喂一杯吧！', target: 1 },
  { kind: 'catch', text: '今天的小事件：陪我摸鱼，点中 3 条小鱼！', target: 3 },
  { kind: 'boop', text: '今天的小事件：戳戳我的头打个招呼～', target: 1 },
  { kind: 'keys', text: '今天的小事件：认真敲 50 下键盘，我陪你！', target: 50 },
];

const fortunes: readonly { level: string; text: string }[] = [
  { level: '大吉', text: '今天怎么摸鱼都不会被发现' },
  { level: '中吉', text: '敲键盘会有好事发生' },
  { level: '小吉', text: '适合摸一摸桌宠' },
  { level: '吉', text: '今天记得多喝水' },
  { level: '末吉', text: '摸鱼要挑时机哦' },
  { level: '宜摸鱼', text: '鱼塘今天很热闹' },
  { level: '宜早睡', text: '晚上别熬太晚' },
  { level: '宜专注', text: '开一个番茄钟试试吧' },
  { level: '宜投喂', text: '今天适合来杯热茶' },
  { level: '平', text: '平平淡淡才是真' },
  { level: '小凶', text: '小心键帽敲飞，慢一点' },
  { level: '大吉', text: '有好事发生在敲键盘的人身上' },
];

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
}

function writeStoredJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function pickFishSpecies(): FishSpecies {
  // 夜猫鱼 / 晨曦鱼只在各自的时段出现；其余鱼全天可用。
  const hour = new Date().getHours();
  const available = fishSpecies.filter((item) => fishAvailableAt(item, hour));
  const pool = available.length > 0 ? available : fishSpecies.filter((item) => !item.hours);
  const total = pool.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * total;
  for (const item of pool) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  return pool[0] ?? fishSpecies[0];
}

function markFishCaught(id: string): void {
  const index = fishSpecies.findIndex((item) => item.id === id);
  if (index < 0) return;
  const mask = fishDexMask() | (1 << index);
  try { localStorage.setItem('yierbubu.fishDex', String(mask)); } catch { /* ignore */ }
  // 记录每种鱼钓到的数量，供设置页鱼缸展示。
  const counts = readStoredJson<Record<string, number>>('yierbubu.fishCounts', {});
  const safe = counts && typeof counts === 'object' && !Array.isArray(counts) ? counts : {};
  safe[id] = Math.max(0, Math.floor(Number(safe[id]) || 0)) + 1;
  writeStoredJson('yierbubu.fishCounts', safe);
}

interface TodoItem { text: string; doneDay: number | null }
interface AnniversaryItem { name: string; date: string }

function anniversaryDaysUntil(date: string, today = new Date()): number | null {
  const match = /^(\d{2})-(\d{2})$/.exec(date.trim());
  if (!match) return null;
  const month = Number(match[1]) - 1;
  const day = Number(match[2]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  for (const year of [today.getFullYear(), today.getFullYear() + 1]) {
    const target = new Date(year, month, day);
    if (target.getMonth() !== month) continue;
    const diff = Math.round((target.getTime() - start.getTime()) / 86_400_000);
    if (diff >= 0) return diff;
  }
  return null;
}

function pickLine(lines: readonly string[]): string {
  return lines[Math.floor(Math.random() * lines.length)] ?? '';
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
  speech.onBubbleClick = () => {
    if (Math.random() < 0.5) {
      spawnHeart();
      feelEmotion(1, false, 'bubble');
    }
  };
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
  const focusBadge = document.createElement('div');
  focusBadge.className = 'focus-badge';
  focusBadge.hidden = true;
  stage.append(focusBadge);
  const hoverHint = document.createElement('div');
  hoverHint.className = 'hover-hint';
  hoverHint.hidden = true;
  stage.append(hoverHint);
  const badgeToast = document.createElement('div');
  badgeToast.className = 'badge-toast';
  badgeToast.hidden = true;
  badgeToast.setAttribute('aria-hidden', 'true');
  stage.append(badgeToast);
  const projectionControl = document.querySelector<HTMLInputElement>('#pet-key-projection')!;
  const layoutControl = document.querySelector<HTMLSelectElement>('#pet-keyboard-layout');
  const projectionLayer = document.querySelector<HTMLDivElement>('#key-projections')!;
  // The native button owns input and focus. The canvas also paints it for X11's native presentation.
  const restButton = document.querySelector<HTMLButtonElement>('#rest-reminder-acknowledge')!;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ambienceLayer = document.createElement('div');
  ambienceLayer.className = 'ambience-layer';
  ambienceLayer.setAttribute('aria-hidden', 'true');
  stage.append(ambienceLayer);
  populateAmbience(ambienceLayer, reducedMotion.matches);
  reducedMotion.addEventListener('change', () => {
    populateAmbience(ambienceLayer, reducedMotion.matches, seasonalAmbienceEnabled);
  });
  positionRestReminderButton(restButton);
  const canvasProjections: CanvasKeyProjection[] = [];
  let inputEnabled = true;
  let lowPowerMode = false;
  const cadence = new MotionCadence();
  let adaptive = false;
  const displayContext = ctx;
  let frameBuffer: HTMLCanvasElement | undefined;
  let baseOpacity = 100;
  let sceneOpacity = 100;
  let passThroughCursor: PassThroughCursor | null = null;
  let passThroughHovered = false;
  let lastHoverCheckAt = -Infinity;
  let exitStartedAt: number | null = null;
  let nativeFrameEnabled = true;
  let nativeFrameVisible = false;
  let nativeFrameTimer: number | undefined;
  let nativeFramePending = false;
  let nativeFrameDirty = false;
  let projectionEnabled = projectionControl.checked;
  let restPreferences = defaultRestReminder;
  const depths = new Map<KeyPlacement, number>();
  const initialLayout: KeyboardLayout = layoutControl && isKeyboardLayout(layoutControl.value)
    ? layoutControl.value : defaultKeyboardLayout;
  const mouse = { ...mouseHomeFor(initialLayout) };
  const workstation = {
    pressDepths: depths,
    mouse,
    mouseButtons: { ...emptyMouseButtonDepths },
    devicesFacePet: false,
    keyboardLayout: initialLayout,
  };
  let character = syncCharacter();
  speech.character = character;
  let lastLevel = 1;
  const gaze = { x: 0, y: 0 };
  let gazeTarget = { x: 0, y: 0 };
  let lastHeadTapAt = -Infinity;
  let fishAuto = false;
  let fishSound = true;
  let fishToday = 0;
  let fishAudio: AudioContext | null = null;
  let focusUntil = 0;
  let focusTimer: number | undefined;
  let focusMode: 'focus' | 'break' | null = null;
  let focusRound = 0;
  let eventProgress = 0;
  type EmotionState = 'normal' | 'happy' | 'excited' | 'lonely' | 'grumpy';
  let emotionScore = 40;
  let emotionState: EmotionState = 'normal';
  let lastInteractionAt = Date.now();
  let moodBaseline = 40;
  let moodTodayGain = 0;
  let moodGainDay = localDayNumber();
  let moodAbsencePenalty = 0;
  let moodActionLog: Record<string, number[]> = {};
  let moodDropMinutes = 0;
  let moodRecoverMinutes = 0;
  let lastMoodTickAt = Date.now();
  let recentBoops: number[] = [];
  let recentFeeds: number[] = [];
  let dragWatchTimer: number | undefined;
  let dragWatchPos = { x: 0, y: 0 };
  let dragWatchMoved = false;
  let dragWatchStill = 0;
  let dragWatchStart = 0;
  let preferredAccessory = 'none';
  let appliedAccessory = 'none';
  let seasonalAmbienceEnabled = true;
  let offworkStartedAt: number | null = null;
  let offworkTimer: number | undefined;
  let lastAmbienceDay = localDayNumber();
  let lastShortcutAt = -Infinity;
  const heldModifiers = new Set<string>();
  const shortcutLastAt = new Map<string, number>();
  let feedMemory = readFeedMemory();
  let rubPurrTimer: number | undefined;
  let rubPurrHearts = 0;
  let rubPurred = false;
  let wheelBurstStart = -Infinity;
  let wheelBurstCount = 0;
  let lastWheelEchoAt = -Infinity;
  let lastMiddleClickAt = -Infinity;
  let focusTotal = readStoredNumber('yierbubu.focusTotal', 0);
  let lifetime: LifetimeStats = readLifetime() ?? zeroLifetime();
  function saveLifetime(): void {
    writeStoredJson('yierbubu.lifetime', lifetime);
  }
  const unlockedBadges = new Set<BadgeId>(readUnlockedBadges());
  let badgeToastTimer: number | undefined;
  const badgeQueue: StageToast[] = [];
  let comboEnabled = true;
  let comboCount = 0;
  let lastComboAt = -Infinity;
  let comboHideTimer: number | undefined;
  let hourlyChime = true;
  let chimeTimer: number | undefined;
  let petProfile: PetProfile | null = null;
  const zeroCounters = () => ({ keys: 0, headRubs: 0, cheekPinches: 0, boops: 0, feeds: 0, fishingSessions: 0, fishingMs: 0, fishCaught: 0, focusSessions: 0 });
  let todayStatsBase = zeroCounters();
  const statsDelta = zeroCounters();
  let wishChecking = false;

  function applySceneOpacity(): void {
    const percentage = passThroughHovered && exitStartedAt === null
      ? Math.min(baseOpacity, passThroughHoverOpacity)
      : baseOpacity;
    if (sceneOpacity !== percentage) {
      sceneOpacity = percentage;
      queueNativeFrame();
    }
    const opacity = String(percentage / 100);
    if (stage.style.opacity !== opacity) stage.style.opacity = opacity;
  }

  function setBaseOpacity(percentage: number): void {
    baseOpacity = percentage;
    applySceneOpacity();
  }

  function startPetDragging(): void {
    if (!tauri) return;
    void tauri.core.invoke('start_pet_dragging').catch((error: unknown) => {
      console.error('拖动桌宠窗口失败', error);
    });
    if (dragWatchTimer !== undefined) return;
    dragWatchPos = { x: window.screenX, y: window.screenY };
    dragWatchMoved = false;
    dragWatchStill = 0;
    dragWatchStart = performance.now();
    dragWatchTimer = window.setInterval(() => {
      const x = window.screenX;
      const y = window.screenY;
      if (x !== dragWatchPos.x || y !== dragWatchPos.y) {
        dragWatchPos = { x, y };
        dragWatchStill = 0;
        if (!dragWatchMoved) {
          dragWatchMoved = true;
          speech.sayText(pickLine(['哇，起飞！', '带我去哪呀？', '抓稳啦，别把我摔了', '放我下来～有点高', '兜风中～', '搬家中，请稍等']), 2_400);
          feelEmotion(1, false, 'drag');
        }
      } else if (dragWatchMoved) {
        dragWatchStill += 1;
        if (dragWatchStill >= 3) {
          window.clearInterval(dragWatchTimer);
          dragWatchTimer = undefined;
          speech.sayText(pickLine(['这里视野不错！', '站稳啦～', '新位置挺好，就这儿吧', '呼，安全着陆', '换个位置继续陪你', '这个位置我很喜欢']), 2_400);
          spawnFloatText('📍 新位置');
          spawnHeart();
        }
      } else if (performance.now() - dragWatchStart > 1_200) {
        window.clearInterval(dragWatchTimer);
        dragWatchTimer = undefined;
      }
    }, 150);
  }

  /** 节日限定装扮优先于用户自选配饰；关闭季节氛围后只用用户自选。返回是否发生变化。 */
  function syncAccessory(): boolean {
    const seasonal = seasonalAmbienceEnabled ? seasonalAccessoryFor(new Date()) : null;
    const next = seasonal ?? preferredAccessory;
    if (next === appliedAccessory) return false;
    appliedAccessory = next;
    applyAccessory(next);
    return true;
  }

  function isCursorOnCharacter(cursor: PassThroughCursor): boolean {
    if (canvas.width <= 0 || canvas.height <= 0) return false;
    const x = Math.min(canvas.width - 1, Math.max(0, Math.floor(cursor.x * canvas.width)));
    const y = Math.min(canvas.height - 1, Math.max(0, Math.floor(cursor.y * canvas.height)));
    return ctx.getImageData(x, y, 1, 1).data[3] > 0;
  }

  function syncPassThroughHover(force = false): void {
    if (!passThroughCursor || exitStartedAt !== null) {
      lastHoverCheckAt = -Infinity;
      if (!passThroughHovered) return;
      passThroughHovered = false;
      applySceneOpacity();
      return;
    }
    const now = performance.now();
    if (!force && now - lastHoverCheckAt < passThroughHoverRecheckMs) return;
    lastHoverCheckAt = now;
    const hovered = isCursorOnCharacter(passThroughCursor);
    if (passThroughHovered === hovered) return;
    passThroughHovered = hovered;
    applySceneOpacity();
  }

  if (tauri) {
    const { core } = tauri;
    try {
      // Subscribe before fetching the initial state so a change during startup isn't lost.
      let powerEvent = false;
      await petWindow?.listen<boolean>('pet-low-power', ({ payload }) => {
        powerEvent = true;
        lowPowerMode = payload;
        cadence.reset();
      }).catch(console.error);
      const settings = await core.invoke<PetSettings>('get_pet_settings');
      adaptive = settings.lowPowerMode !== undefined;
      if (!powerEvent) lowPowerMode = settings.lowPowerMode ?? false;
      inputEnabled = settings.inputEnabled;
      if (settings.linuxInput !== undefined && settings.linuxInput !== 'wayland') {
        const buffer = document.createElement('canvas');
        const drawingContext = buffer.getContext('2d');
        if (drawingContext) {
          frameBuffer = buffer;
          ctx = drawingContext;
          displayContext.globalCompositeOperation = 'copy';
        }
      }
      character = settings.preferences.character;
      speech.character = character;
      projectionEnabled = settings.preferences.keyProjection;
      restPreferences = settings.preferences.restReminder ?? defaultRestReminder;
      workstation.devicesFacePet = settings.preferences.devicesFacePet;
      passThroughCursor = settings.passThroughCursor ?? null;
      if (isKeyboardLayout(settings.preferences.keyboardLayout)) {
        workstation.keyboardLayout = settings.preferences.keyboardLayout;
        Object.assign(mouse, mouseHomeFor(workstation.keyboardLayout));
      }
      setBaseOpacity(settings.preferences.opacity);
      speech.nickname = settings.preferences.nickname ?? '';
      speech.enabled = settings.preferences.bubbleEnabled !== false;
      speech.setBirthday(settings.preferences.birthday ?? '');
      speech.setTone(settings.preferences.tone ?? 'default');
      applyTheme(settings.preferences.theme);
      seasonalAmbienceEnabled = settings.preferences.seasonalAmbience !== false;
      populateAmbience(ambienceLayer, reducedMotion.matches, seasonalAmbienceEnabled);
      preferredAccessory = settings.preferences.accessory ?? 'none';
      syncAccessory();
      comboEnabled = settings.preferences.comboEnabled !== false;
      hourlyChime = settings.preferences.hourlyChime !== false;
      fishAuto = settings.preferences.fishAuto === true;
      fishSound = settings.preferences.fishSound !== false;
      fishToday = settings.stats?.today.fishCaught ?? 0;
      petProfile = settings.profile ?? null;
      todayStatsBase = settings.stats?.today ? { ...settings.stats.today } : zeroCounters();
      lastLevel = levelFor(settings.profile?.intimacy ?? 0).level;
      speech.level = lastLevel;
      focusTotal = Math.max(focusTotal, settings.stats?.total.focusSessions ?? 0);
      if (readLifetime() === null) {
        const total = settings.stats?.total;
        if (total) {
          lifetime = { keys: total.keys, headRubs: total.headRubs, feeds: total.feeds, switches: 0, bestCombo: 0 };
          saveLifetime();
        }
      }
      void core.invoke<PetProfile>('touch_profile', { todayDay: localDayNumber() })
        .then((profile) => {
          applyProfile(profile);
          initEmotion();
          scheduleChime();
          saveTodayDiary();
        })
        .catch((error: unknown) => console.error('读取陪伴档案失败', error));
    } catch (error) {
      console.error('读取桌宠设置失败', error);
    }
    canvas.tabIndex = 0;
    canvas.title = '按住头顶揉一揉，按住左脸颊捏一捏，拖动身体或键盘移动桌宠，右键打开桌宠菜单';
    canvas.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      resetMouseButtons();
      clearMouseClickEffects(80);
      void core.invoke('open_pet_menu', {
        x: event.clientX,
        y: event.clientY,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      }).catch((error: unknown) => {
        console.error('打开桌宠菜单失败', error);
        status.textContent = '打开桌宠菜单失败';
      });
    });
  } else {
    projectionControl.addEventListener('change', () => setProjectionEnabled(projectionControl.checked));
    layoutControl?.addEventListener('change', () => {
      if (isKeyboardLayout(layoutControl.value)) setKeyboardLayout(layoutControl.value);
    });
    characters.addEventListener('change', () => selectCharacter(syncCharacter()));
  }

  let selectedCharacter = character;
  let characterSwitch: { to: Character; startedAt: number } | null = null;
  let duoAction: { kind: DuoActionKind; startedAt: number; auto?: boolean } | null = null;
  let switchHandoffPinged = false;
  let gazeKey: KeyPlacement | undefined;
  let windowVisible = true;
  let nativeReveal = false;
  function isHidden(): boolean {
    return !windowVisible || (document.hidden && !nativeReveal);
  }

  let entranceStartedAt: number | null = isHidden() ? null : performance.now();
  const inputs = new Map<string, KeyMotion>();
  const motions = new Map<KeyPlacement, KeyMotion>();
  const mouseButtons: Record<MouseButton, MouseButtonMotion> = {
    left: { held: false, progress: 0, completingTap: false },
    right: { held: false, progress: 0, completingTap: false },
    middle: { held: false, progress: 0, completingTap: false },
  };
  const mouseClickEffects: MouseClickEffect[] = [];
  const left: HandMotion = { target: null, pose: null, from: null, travel: 1, keyDistance: 0 };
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
  let mouseIdleAt = 0;
  let lastMouseMoveAt = -Infinity;
  let mouseScaleX = 1;
  let mouseScaleY = 1;
  let typingZone: 'main' | 'side' | null = null;
  let typingZoneUntil = -Infinity;
  let hoverHoldUntil = -Infinity;
  let typingIdleTimer: number | undefined;
  const typingOffset = { x: 0, y: 0 };
  const typingGaze = { x: 0, y: 0 };
  let typingReady = 0;
  let mouseSwing = 0;
  let frameId: number | null = null;
  let heldFrameTimer: number | undefined;
  let holdUntil = 0;
  let previousTime = 0;
  let typingStartedAt = -Infinity;
  let lastKeyPressAt = -Infinity;
  let sweat: { startedAt: number; lastPressAt: number } | null = null;
  let lastActivityAt = performance.now();
  let activeIdle: { kind: IdleKind; startedAt: number; manual?: boolean } | null = null;
  let idleExit: IdleExit | null = null;
  let pendingSleep = false;
  let lastLongIdle: LongIdleKind | null = null;
  let lastShortIdleEndedAt = -Infinity;
  let shortIdleAttemptedForAt = -1;
  let shortIdleDelayMs = randomShortIdleDelay();
  // 挂机空闲时随机冒出一二布布表情动图：距上次键鼠活动至少 12 秒后在 25~45 秒首次出现，
  // 之后每次间隔 20~40 秒；专注计时中不自动出现。
  const idleStickerGapMs = 12_000;
  const idleStickerFirstMinMs = 25_000;
  const idleStickerFirstMaxMs = 45_000;
  const idleStickerMinMs = 20_000;
  const idleStickerMaxMs = 40_000;
  let nextIdleStickerAt = performance.now()
    + idleStickerFirstMinMs + Math.random() * (idleStickerFirstMaxMs - idleStickerFirstMinMs);
  let lastIdleSticker: DuoActionKind | null = null;
  let idleTimer: number | undefined;
  let idleTimerAt = Infinity;
  let fishingFrameVisible = false;
  let restReminder: RestReminder | null = null;
  let restDueAt = Infinity;
  let restTimer: number | undefined;

  function clearRestTimer(): void {
    window.clearTimeout(restTimer);
    restTimer = undefined;
  }

  function armRestTimer(at: number): void {
    clearRestTimer();
    if (!Number.isFinite(at) || isHidden() || exitStartedAt !== null) return;
    const delay = Math.min(2_147_483_647, Math.max(1, Math.ceil(at - performance.now())));
    restTimer = window.setTimeout(() => {
      restTimer = undefined;
      if (performance.now() < at) armRestTimer(at);
      else render();
    }, delay);
  }

  function restartRestTimer(now: number): void {
    restDueAt = restPreferences.enabled ? now + restPreferences.minutes * 60_000 : Infinity;
    armRestTimer(restDueAt);
  }

  function finishRestReminder(now: number): void {
    if (!restReminder) return;
    restReminder = null;
    restButton.hidden = true;
    restartRestTimer(now);
  }

  function dismissRestReminder(now: number, stretch: boolean): void {
    if (restReminder?.phase !== 'rubbing' || activeIdle?.kind !== 'cheekRub') return;
    restReminder = { phase: 'closing', rubbingElapsedMs: now - activeIdle.startedAt, stretch };
    restButton.hidden = true;
    clearRestTimer();
    beginIdleExit(now);
    scheduleMotion();
  }

  function advanceRestReminder(now: number): boolean {
    if (isHidden() || exitStartedAt !== null || entranceStartedAt !== null) return false;
    if (restReminder?.phase === 'rubbing' && activeIdle?.kind === 'cheekRub') {
      if (restReminder.respondBy === null) {
        if (now - activeIdle.startedAt >= restReminderButtonDelayMs) {
          restReminder.respondBy = now + restReminderResponseMs;
          restButton.hidden = false;
          armRestTimer(restReminder.respondBy);
        }
      } else if (now >= restReminder.respondBy) {
        dismissRestReminder(now, false);
        return true;
      }
      return false;
    }
    if (restReminder) {
      if (activeIdle || idleExit) return false;
      if (restReminder.phase === 'closing' && restReminder.stretch) {
        restReminder = { phase: 'stretching' };
        startIdle('stretch', now, true);
        scheduleIdleTick(now);
        scheduleMotion();
        return true;
      }
      finishRestReminder(now);
      return false;
    }
    if (now < restDueAt || characterSwitch || selectedCharacter !== character || idleExit
      || isManualInteractionActive() || headRubGesture || cheekPinchGesture || pendingKeyTap) return false;
    if (activeIdle) {
      beginIdleExit(now);
    } else {
      restDueAt = Infinity;
      restReminder = { phase: 'rubbing', respondBy: null };
      stopCheekPinch(true);
      clearInput(true, true);
      startIdle('cheekRub', now, true);
      armRestTimer(now + restReminderButtonDelayMs);
      scheduleIdleTick(now);
    }
    scheduleMotion();
    return true;
  }

  function setRestPreferences(next = defaultRestReminder): void {
    if (restPreferences.enabled === next.enabled && restPreferences.minutes === next.minutes
      && restPreferences.condition === next.condition) return;
    restPreferences = next;
    const now = performance.now();
    if (!restReminder) restartRestTimer(now);
    else if (!next.enabled && restReminder.phase === 'rubbing') dismissRestReminder(now, false);
    else if (!next.enabled && restReminder.phase === 'closing') restReminder.stretch = false;
  }

  restButton.addEventListener('click', () => {
    if (restReminder?.phase !== 'rubbing' || restReminder.respondBy === null) return;
    const now = performance.now();
    dismissRestReminder(now, now < restReminder.respondBy);
    render();
  });
  for (const event of ['pointerenter', 'pointerleave', 'pointerdown', 'pointerup', 'focus', 'blur']) {
    restButton.addEventListener(event, () => {
      if (!restButton.hidden) scheduleMotion();
    });
  }

  function clearKeyProjections(): void {
    if (canvasProjections.length) {
      clearCanvasKeyProjections(canvasProjections);
      if (!isHidden()) queueMicrotask(render);
    }
    clearDomKeyProjections(projectionLayer);
  }

  function clearMouseClickEffects(recentMs?: number): void {
    if (!mouseClickEffects.length) return;
    if (recentMs === undefined) {
      mouseClickEffects.length = 0;
      return;
    }
    const cutoff = performance.now() - recentMs;
    for (let index = mouseClickEffects.length - 1; index >= 0; index--) {
      if (mouseClickEffects[index].startedAt >= cutoff) mouseClickEffects.splice(index, 1);
    }
  }

  function hasHeldMouseButton(): boolean {
    return mouseButtons.left.held || mouseButtons.right.held || mouseButtons.middle.held;
  }

  function resetMouseButtons(immediate = false): void {
    for (const button of mouseButtonOrder) {
      const motion = mouseButtons[button];
      motion.held = false;
      motion.completingTap = false;
      if (immediate) {
        motion.progress = 0;
        workstation.mouseButtons[button] = 0;
      }
    }
  }

  function setProjectionEnabled(enabled: boolean): void {
    projectionEnabled = enabled;
    if (!enabled) clearKeyProjections();
  }

  function setKeyboardLayout(next: KeyboardLayout): void {
    if (workstation.keyboardLayout === next) return;
    const prevHome = mouseHomeFor(workstation.keyboardLayout);
    const nextHome = mouseHomeFor(next);
    workstation.keyboardLayout = next;
    mouse.x = Math.max(nextHome.x - 10, Math.min(nextHome.x + 10, mouse.x + (nextHome.x - prevHome.x)));
    inputs.clear();
    motions.clear();
    depths.clear();
    gazeKey = undefined;
    finishKeyTap(false);
    clearKeyProjections();
    clearMouseClickEffects();
    if (left.target === 'mouse') left.from = null;
    else updateHand(left, null, 0);
    updateHand(right, null, 0);
    clearTypingIdle();
    scheduleMotion();
  }

  function fishingMotionAt(now: number): FishingMotion | null {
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
    if (activeIdle && activeIdle.kind !== 'fishing') {
      return deskIdlePoseAt(activeIdle.kind, now - activeIdle.startedAt, character);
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
    const base = Math.min(lastActivityAt + idleDelayMs, nextShortIdleAt()) - now;
    if (isFocusActive() || pendingSleep || idleExit) return base;
    const stickerAt = Math.max(nextIdleStickerAt, lastActivityAt + idleStickerGapMs);
    return Math.min(base, stickerAt - now);
  }

  function recordTimeline(icon: string, text: string): void {
    const existing = readStoredJson<TimelineEvent[]>(timelineStorageKey, []);
    const events = Array.isArray(existing) ? existing.filter((item) => item && typeof item.day === 'number') : [];
    events.push({ day: localDayNumber(), icon, text });
    while (events.length > 120) events.shift();
    writeStoredJson(timelineStorageKey, events);
    saveTodayDiary();
  }

  /** 把今天的互动汇总写成一条陪伴日记；同一天反复调用只更新不重复。 */
  function saveTodayDiary(): void {
    const today = localDayNumber();
    const stats = {
      keys: todayStatsBase.keys + statsDelta.keys,
      headRubs: todayStatsBase.headRubs + statsDelta.headRubs,
      feeds: todayStatsBase.feeds + statsDelta.feeds,
      fishingMs: todayStatsBase.fishingMs + statsDelta.fishingMs,
      fishCaught: todayStatsBase.fishCaught + statsDelta.fishCaught,
      focusSessions: todayStatsBase.focusSessions + statsDelta.focusSessions,
    };
    const parts: string[] = [];
    if (stats.keys > 0) parts.push(`敲了 ${stats.keys} 下键盘`);
    if (stats.headRubs > 0) parts.push(`被摸头 ${stats.headRubs} 次`);
    if (stats.feeds > 0) parts.push(`投喂 ${stats.feeds} 次`);
    if (stats.fishingMs >= 60_000) parts.push(`摸鱼 ${Math.round(stats.fishingMs / 60_000)} 分钟`);
    else if (stats.fishingMs > 0) parts.push('摸了会儿鱼');
    if (stats.fishCaught > 0) parts.push(`钓到 ${stats.fishCaught} 条鱼`);
    if (stats.focusSessions > 0) parts.push(`完成 ${stats.focusSessions} 轮专注`);
    const level = levelFor(petProfile?.intimacy ?? 0);
    const mood = moodBandForScore(emotionScore).label;
    const base = parts.length > 0 ? `今天${parts.join('，')}。` : '今天还很安静，我在等你回来～';
    const timeline = readStoredJson<TimelineEvent[]>(timelineStorageKey, []);
    const highlights = (Array.isArray(timeline) ? timeline : []).filter((event) => event.day === today);
    const highlightText = highlights.length > 0
      ? ` 今日高光：${highlights.map((event) => `${event.icon} ${event.text}`).join('；')}。` : '';
    const text = `${base}现在 Lv.${level.level} ${level.name}，心情${mood}。${highlightText}`;
    const stored = readStoredJson<DiaryEntry[]>(diaryStorageKey, []);
    const entries = Array.isArray(stored) ? stored.filter((entry) => entry && typeof entry.day === 'number') : [];
    const existing = entries.find((entry) => entry.day === today);
    if (existing) {
      existing.text = text;
      existing.updatedAt = Date.now();
    } else {
      entries.push({ day: today, text, updatedAt: Date.now() });
    }
    entries.sort((a, b) => a.day - b.day);
    while (entries.length > 90) entries.shift();
    writeStoredJson(diaryStorageKey, entries);
  }

  function applyProfile(profile: PetProfile): void {
    petProfile = profile;
    speech.setProfile(profile, profile.lastSeenDay);
    const level = levelFor(profile.intimacy);
    speech.level = level.level;
    if (level.level > lastLevel) {
      lastLevel = level.level;
      for (let i = 0; i < 6; i += 1) window.setTimeout(spawnHeart, i * 80);
      showStageToast('🎉', `升级 · Lv.${level.level} ${level.name}`, '你们的亲密度更进一步啦');
      speech.say('levelUp', { force: true });
      recordTimeline('🎉', `升到 Lv.${level.level} ${level.name}`);
    } else {
      lastLevel = Math.max(lastLevel, level.level);
    }
    if (profile.bestStreak >= badgeGoals.streak7 || profile.checkinStreak >= badgeGoals.streak7) unlockBadge('streak7');
    if (profile.bestStreak >= badgeGoals.streak30 || profile.checkinStreak >= badgeGoals.streak30) unlockBadge('streak30');
    if (profile.intimacy >= badgeGoals.level5) unlockBadge('level5');
    if (Math.max(profile.totalFeeds ?? 0, lifetime.feeds) >= badgeGoals.feeds50) unlockBadge('feeds50');
    if ([7, 30, 100].includes(profile.checkinStreak)) {
      const streakText = `连续陪伴 ${profile.checkinStreak} 天`;
      const timeline = readStoredJson<TimelineEvent[]>(timelineStorageKey, []);
      if (!(Array.isArray(timeline) && timeline.some((event) => event.text === streakText))) {
        recordTimeline('📅', streakText);
      }
    }
  }

  function showNextStageToast(): void {
    if (badgeToastTimer !== undefined) return;
    const toast = badgeQueue.shift();
    if (!toast) return;
    const iconEl = document.createElement('span');
    iconEl.className = 'badge-toast-icon';
    iconEl.textContent = toast.icon;
    const textEl = document.createElement('span');
    textEl.className = 'badge-toast-text';
    const titleEl = document.createElement('strong');
    titleEl.textContent = toast.name;
    const descEl = document.createElement('span');
    descEl.textContent = toast.desc;
    textEl.append(titleEl, descEl);
    badgeToast.replaceChildren(iconEl, textEl);
    badgeToast.hidden = false;
    badgeToast.classList.remove('show');
    void badgeToast.offsetWidth;
    badgeToast.classList.add('show');
    badgeToastTimer = window.setTimeout(() => {
      badgeToast.classList.remove('show');
      window.setTimeout(() => {
        badgeToast.hidden = true;
        badgeToastTimer = undefined;
        showNextStageToast();
      }, 280);
    }, 3_400);
  }

  function showStageToast(icon: string, name: string, desc: string): void {
    badgeQueue.push({ icon, name, desc });
    showNextStageToast();
  }

  function unlockBadge(id: BadgeId): void {
    if (unlockedBadges.has(id)) return;
    unlockedBadges.add(id);
    writeStoredJson('yierbubu.badges', [...unlockedBadges]);
    const dates = readStoredJson<Record<string, number>>('yierbubu.badgeDates', {});
    const safeDates = dates && typeof dates === 'object' && !Array.isArray(dates) ? dates : {};
    safeDates[id] = localDayNumber();
    writeStoredJson('yierbubu.badgeDates', safeDates);
    const badge = badgeDefs[id];
    recordTimeline(badge.icon, `解锁成就「${badge.name}」`);
    showStageToast(badge.icon, badge.name, `成就解锁 · ${badge.desc}`);
    spawnFloatText(`🏅 ${badge.name}`);
    for (let i = 0; i < 3; i += 1) window.setTimeout(spawnHeart, i * 90);
    const announce = () => speech.sayText(`🏅 成就解锁：${badge.name}！`, 2_600);
    if (speech.liveText() === null) {
      announce();
    } else {
      let attempts = 0;
      const tryAnnounce = () => {
        if (speech.liveText() === null) { announce(); return; }
        attempts += 1;
        if (attempts < 3) window.setTimeout(tryAnnounce, 1_800);
      };
      window.setTimeout(tryAnnounce, 2_400);
    }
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

  function spawnFloatText(text: string): void {
    if (reducedMotion.matches || heartLayer.childElementCount >= 14) return;
    const item = document.createElement('span');
    item.className = 'float-text';
    item.textContent = text;
    item.style.left = `${50 + (Math.random() - 0.5) * 10}%`;
    item.style.top = `${30 + (Math.random() - 0.5) * 4}%`;
    heartLayer.append(item);
    window.setTimeout(() => item.remove(), 1_200);
  }

  function bumpCombo(now: number): void {
    if (!comboEnabled) return;
    if (now - lastComboAt > 700) comboCount = 0;
    comboCount += 1;
    lastComboAt = now;
    if (comboCount > lifetime.bestCombo) lifetime.bestCombo = comboCount;
    const milestones: Record<number, string> = {
      10: '10 连击！手速好快',
      25: '25 连击！节奏起飞',
      50: '50 连击！键盘要冒烟啦',
      100: '100 连击！传说级手速！',
      200: '200 连击！手速封神！',
    };
    if (milestones[comboCount]) {
      speech.sayText(milestones[comboCount]!, 2_400);
      for (let i = 0; i < 3; i += 1) window.setTimeout(spawnHeart, i * 80);
      feelEmotion(2, false, 'combo');
    }
    if (comboCount >= badgeGoals.combo100) unlockBadge('combo100');
    if (comboCount < 3) return;
    comboLayer.textContent = `${comboCount} 连击`;
    comboLayer.dataset.tier = comboCount >= 50 ? '3' : comboCount >= 25 ? '2' : comboCount >= 10 ? '1' : '0';
    comboLayer.hidden = false;
    comboLayer.classList.remove('pulse');
    void comboLayer.offsetWidth;
    comboLayer.classList.add('pulse');
    window.clearTimeout(comboHideTimer);
    comboHideTimer = window.setTimeout(() => { comboLayer.hidden = true; }, 1_200);
  }

  function maybeCompleteWish(): void {
    if (!tauri || wishChecking || !petProfile || petProfile.wishDone || !petProfile.wishKind) return;
    if (petProfile.wishDay !== localDayNumber()) return;
    const today = {
      keys: todayStatsBase.keys + statsDelta.keys,
      headRubs: todayStatsBase.headRubs + statsDelta.headRubs,
      feeds: todayStatsBase.feeds + statsDelta.feeds,
      fishingMs: todayStatsBase.fishingMs + statsDelta.fishingMs,
    };
    const kind = petProfile.wishKind;
    const progress = kind === 'fishing' ? today.fishingMs : kind === 'feed' ? today.feeds : kind === 'headRubs' ? today.headRubs : today.keys;
    const target = kind === 'fishing' ? 60_000 : kind === 'feed' ? 1 : kind === 'headRubs' ? 5 : 300;
    if (progress < target) return;
    wishChecking = true;
    void tauri.core.invoke<PetProfile>('complete_wish', { todayDay: localDayNumber() })
      .then((profile) => {
        applyProfile(profile);
        feelEmotion(8, false, 'wish');
        spawnFloatText('愿望达成 +10 ♥');
        speech.say('wish', { force: true });
      })
      .catch((error: unknown) => console.error('完成愿望失败', error))
      .finally(() => { wishChecking = false; });
  }

  function flushStats(): void {
    if (!tauri) return;
    const delta = { ...statsDelta };
    if (Object.values(delta).every((value) => value === 0)) return;
    saveLifetime();
    saveTodayDiary();
    for (const key of Object.keys(statsDelta) as (keyof typeof statsDelta)[]) statsDelta[key] = 0;
    void tauri.core.invoke('record_stats', { todayDay: localDayNumber(), delta })
      .then(() => {
        for (const key of Object.keys(delta) as (keyof typeof statsDelta)[]) todayStatsBase[key] += delta[key];
        maybeCompleteWish();
      })
      .catch((error: unknown) => {
        for (const key of Object.keys(delta) as (keyof typeof statsDelta)[]) statsDelta[key] += delta[key];
        console.error('提交互动统计失败', error);
      });
  }

  function scheduleChime(): void {
    window.clearTimeout(chimeTimer);
    const now = new Date();
    const next = new Date(now);
    next.setHours(now.getHours() + 1, 0, 0, 150);
    chimeTimer = window.setTimeout(() => {
      const hour = new Date().getHours();
      if (hourlyChime && !isHidden() && hour >= 9 && hour <= 22) speech.say('chime', { force: true });
      scheduleChime();
    }, Math.max(1_000, next.getTime() - now.getTime()));
  }

  function feedPet(kind: FeedKindId): void {
    if (!tauri || exitStartedAt !== null) return;
    const now = performance.now();
    recentFeeds = recentFeeds.filter((time) => now - time < 120_000);
    if (recentFeeds.length >= 5) {
      speech.sayText(pickLine(['吃不下了～', '嗝…真的喝不下了', '再喂我要变成球了', '谢谢，但我已经饱啦', '让我歇会儿再吃嘛', '肚子圆滚滚的，先不吃了']), 3_000);
      spawnFloatText('吃不下了…');
      return;
    }
    recentFeeds.push(now);
    statsDelta.feeds += 1;
    lifetime.feeds += 1;
    if (lifetime.feeds >= badgeGoals.feeds50) unlockBadge('feeds50');
    saveLifetime();
    const lines: Record<FeedKindId, readonly string[]> = {
      tea: ['热茶暖暖的，谢谢 {name}', '呼～温度刚刚好', '这杯茶真香，慢慢喝'],
      boba: ['珍珠真Q，谢谢 {name}', '奶茶！今天有口福了', '吸溜～珍珠最好吃了'],
      noodle: ['泡面！我要开动了', '吸溜吸溜～真香', '热乎乎的泡面最棒了'],
      drumstick: ['鸡腿！谢谢 {name}', '啊呜一口，好香', '这个鸡腿烤得刚刚好'],
    };
    const favoriteLines: Record<FeedKindId, readonly string[]> = {
      tea: ['又是热茶！{name} 最懂我了', '我就知道 {name} 会泡热茶来', '热茶续杯！幸福感满满'],
      boba: ['又是珍珠奶茶！{name} 最懂我了', '我就知道 {name} 会带奶茶来', '奶茶续杯！珍珠满满～'],
      noodle: ['又是泡面！{name} 最懂我的胃', '我就知道 {name} 会给我泡面', '泡面续碗！太香了'],
      drumstick: ['又是鸡腿！{name} 最懂我了', '我就知道 {name} 会带鸡腿来', '鸡腿续上！幸福～'],
    };
    const partnerFeedLines: Record<Character, readonly string[]> = {
      一二: ['给布布也留一口吧～', '布布说这个味道她记得', '布布闻到香味要馋了'],
      布布: ['一二闻到了会馋的～', '给一二留一口…虽然她不说', '一二说这个最好吃了'],
    };
    const favorite = feedFavorite(feedMemory);
    const timesFed = feedMemory.counts[kind];
    const favLabel = favorite ? feedLabels[favorite] : '';
    let line: string;
    if (favorite === kind && timesFed >= 2 && Math.random() < 0.45) {
      line = pickLine(favoriteLines[kind]);
    } else if (favorite && favorite !== kind && Math.random() < 0.22) {
      line = pickLine([
        `谢谢！不过说到最爱，还是${favLabel}呀`,
        `${feedLabels[kind]}也不错～下次可以试试${favLabel}`,
        `嗯嗯，好吃！{name} 下次记得我的${favLabel}哦`,
      ]);
    } else if (Math.random() < 0.22) {
      line = pickLine(partnerFeedLines[character]);
    } else {
      line = pickLine(lines[kind]);
    }
    // 投喂记忆：累计每种投喂次数，最常喂的那一种之后会被主动提起。
    feedMemory.counts[kind] = timesFed + 1;
    writeStoredJson('yierbubu.feedMemory', feedMemory);
    if (isFocusActive()) {
      speech.sayText(pickLine([
        `（小声）${feedLabels[kind]}先放旁边，专注完再享受`,
        '（悄悄喝一口）…嘘，专注要紧',
        '专注中，先悄悄收下啦～',
      ]), 2_400);
    } else {
      speech.sayText(line, 2_800);
    }
    const floatLabels: Record<FeedKindId, string> = {
      tea: '🍵 好喝！', boba: '🧋 好喝！', noodle: '🍜 真香！', drumstick: '🍗 真香！',
    };
    spawnFloatText(floatLabels[kind]);
    feelEmotion(5, false, 'feed');
    progressDailyEvent('feed');
    const recordKind = kind === 'boba' ? 'boba' : 'tea';
    void tauri.core.invoke<PetProfile>('feed_pet', { todayDay: localDayNumber(), kind: recordKind })
      .then((profile) => { applyProfile(profile); maybeCompleteWish(); })
      .catch((error: unknown) => console.error('投喂失败', error));
  }

  function startIdle(kind: IdleKind, now: number, manual = false): void {
    if (kind === 'fishing' && focusUntil > Date.now()) speech.say('focusSlack', { force: true });
    activeIdle = manual ? { kind, startedAt: now, manual: true } : { kind, startedAt: now };
    if ((kind === 'fishing' || kind === 'phone') && restPreferences.enabled && restPreferences.condition === 'noFishing') {
      restartRestTimer(now);
    }
    pendingSleep = false;
    clearKeyProjections();
    clearMouseClickEffects();
    updateSceneLabel();
    status.textContent = restReminder?.phase === 'rubbing' ? restReminderAnnouncement : `${character}${idleDescriptions[kind]}`;
    if (kind === 'fishing' || kind === 'phone' || kind === 'sleep') speech.say(kind);
  }

  function beginIdleExit(now: number, queueSleep = false, keepManual = true): void {
    if (!activeIdle) return;
    const elapsedMs = now - activeIdle.startedAt;
    const manual = keepManual && Boolean(activeIdle.manual);
    if (isShortIdle(activeIdle.kind)) lastShortIdleEndedAt = now;
    if (activeIdle.kind === 'fishing') {
      idleExit = { kind: 'fishing', at: now, elapsedMs };
    } else {
      const from = deskIdlePoseAt(activeIdle.kind, elapsedMs, character);
      idleExit = from ? { kind: 'desk', at: now, from, ...(manual ? { manual: true } : {}) } : null;
    }
    const previousText = `${character}${idleDescriptions[activeIdle.kind]}`;
    activeIdle = null;
    pendingSleep = queueSleep;
    if (status.textContent === previousText || status.textContent === restReminderAnnouncement) status.textContent = '';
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
    if (isHidden() || entranceStartedAt !== null || exitStartedAt !== null) return;

    if (!activeIdle) {
      if (pendingSleep || idleExit) return;
      armIdleTimer(now, nextIdleWaitMs(now));
      return;
    }

    // Leave pose deadlines and the end of each action on their original clock.
    const interval = adaptive ? idleInterval(deskIdleFrameMs, activeIdle.kind === 'sleep', lowPowerMode) : deskIdleFrameMs;
    if (restReminder?.phase === 'rubbing') {
      const elapsed = now - activeIdle.startedAt;
      const titleWait = reducedMotion.matches ? Infinity : restReminderTitleFrameMs - elapsed % restReminderTitleFrameMs;
      const nextFrameAt = now + Math.min(interval, titleWait);
      const time = performance.now();
      armIdleTimer(time, nextFrameAt - time);
      return;
    }

    if (isShortIdle(activeIdle.kind)) {
      const action = shortIdleActions[activeIdle.kind];
      const elapsed = now - activeIdle.startedAt;
      const remaining = action.durationMs - elapsed;
      if (remaining <= 0) {
        beginIdleExit(now);
        scheduleMotion();
        return;
      }
      if ('nextFrameIn' in action) {
        armIdleTimer(now, action.nextFrameIn(elapsed));
        return;
      }
      const enterMs = deskIdleEnterMs[activeIdle.kind];
      if (elapsed < enterMs) scheduleMotion();
      const wait = elapsed < enterMs ? enterMs - elapsed : interval;
      armIdleTimer(now, Math.min(wait, remaining));
      return;
    }

    const deepSleepRemaining = activeIdle.kind !== 'sleep' ? lastActivityAt + deepSleepIdleMs - now : Infinity;
    if (deepSleepRemaining <= 0) {
      beginIdleExit(now, true);
      scheduleMotion();
      return;
    }

    const elapsed = now - activeIdle.startedAt;
    const enterMs = idleEnterDuration(activeIdle.kind);
    if (elapsed < enterMs) scheduleMotion();
    const wait = elapsed < enterMs
      ? enterMs - elapsed
      : activeIdle.kind === 'fishing'
        ? fishingFrameMs - (elapsed - fishingCycleStartMs + fishingEntryOffsetMs) % fishingFrameMs
        : interval;
    armIdleTimer(now, Math.min(wait, deepSleepRemaining));
  }

  function render(): void {
    // Settings and resize events can still arrive after the caches are released.
    if (isHidden() && exitStartedAt === null) return;
    drawFrame();
    if (offworkStartedAt !== null && exitStartedAt === null && entranceStartedAt === null && !characterSwitch) {
      drawOffworkOverlay(ctx, performance.now() - offworkStartedAt);
    }
    syncPassThroughHover();
    if (frameBuffer) {
      if (canvasProjections.length) {
        ctx.save();
        ctx.setTransform(canvas.width / scene.width, 0, 0, canvas.height / scene.height, 0, 0);
        drawCanvasKeyProjections(ctx, canvasProjections, performance.now());
        ctx.restore();
      }
      // Replace the entire visible bitmap, including transparent pixels.
      displayContext.drawImage(frameBuffer, 0, 0);
      queueNativeFrame();
    }
  }

  function queueNativeFrame(): void {
    if (!tauri || !frameBuffer || !nativeFrameEnabled || isHidden()) return;
    nativeFrameDirty = true;
    if (nativeFrameTimer !== undefined || nativeFramePending) return;

    nativeFrameTimer = window.setTimeout(() => {
      nativeFrameTimer = undefined;
      void sendNativeFrame();
    }, 1000 / 30);
  }

  async function sendNativeFrame(): Promise<void> {
    if (!tauri || !frameBuffer || !nativeFrameDirty) return;
    nativeFrameDirty = false;
    nativeFramePending = true;
    try {
      const { width, height } = frameBuffer;
      const rgba = ctx.getImageData(0, 0, width, height).data;
      const packet = new Uint8Array(9 + rgba.length);
      const header = new DataView(packet.buffer);
      header.setUint32(0, width, true);
      header.setUint32(4, height, true);
      header.setUint8(8, sceneOpacity);
      packet.set(rgba, 9);
      await tauri.core.invoke('present_pet_frame', packet.buffer);
      nativeFrameVisible = true;
    } catch (error) {
      nativeFrameEnabled = false;
      console.error('呈现桌宠帧失败', error);
      if (nativeFrameVisible) {
        void tauri.core.invoke('present_pet_frame', new ArrayBuffer(0)).catch(console.error);
      }
    } finally {
      nativeFramePending = false;
      if (nativeFrameDirty) queueNativeFrame();
    }
  }

  const restingChair = fishingChairMotion(0);

  function drawFrame(): void {
    const now = performance.now();
    gaze.x += (gazeTarget.x - gaze.x) * 0.16;
    gaze.y += (gazeTarget.y - gaze.y) * 0.16;
    holdUntil = 0;
    if (frameBuffer) ctx.reset?.();
    ctx.setTransform(canvas.width / scene.width, 0, 0, canvas.height / scene.height, 0, 0);
    ctx.clearRect(0, 0, scene.width, scene.height);
    if (exitStartedAt !== null) {
      const elapsed = Math.min(now - exitStartedAt, exitMs);
      headHitArea = null;
      fishingFrameVisible = false;
      drawExit(ctx, elapsed, character, workstation);
      holdUntil = exitStartedAt + exitHoldUntil(elapsed);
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
    // Sweat already keeps animation frames running throughout its fade.
    if (sweat && now - sweat.lastPressAt >= rapidKeyGapMs + sweatFadeMs) sweat = null;
    const sweatMotion = sweat && {
      elapsedMs: now - sweat.startedAt,
      opacity: 1 - Math.min(1, Math.max(0, (now - sweat.lastPressAt - rapidKeyGapMs) / sweatFadeMs)),
    };
    let fishing = fishingMotionAt(now);
    let deskIdle = currentDeskIdleAt(now);
    if (advanceRestReminder(now)) {
      fishing = fishingMotionAt(now);
      deskIdle = currentDeskIdleAt(now);
    }
    if (!fishing && !deskIdle && !activeIdle && pendingSleep && !characterSwitch && !isHidden()) {
      startIdle('sleep', now);
      deskIdle = currentDeskIdleAt(now);
      scheduleIdleTick(now);
    }
    const amount = isFishingVisible(fishing) ? fishing.amount : 0;
    const facing = gazeKey ? keyPosition(gazeKey, workstation.devicesFacePet).facing : 'left';
    if (duoAction) {
      const elapsed = now - duoAction.startedAt;
      if (elapsed < DUO_ACTION_MS[duoAction.kind]) {
        headHitArea = null;
        fishingFrameVisible = false;
        drawDuoAction(ctx, duoAction.kind, elapsed, character);
        return;
      }
      duoAction = null;
      updateSceneLabel();
      scheduleMotion();
    }
    if (characterSwitch) {
      headHitArea = null;
      fishingFrameVisible = false;
      const elapsed = now - characterSwitch.startedAt;
      drawCharacterSwitch(ctx, elapsed, character, characterSwitch.to, facing, workstation);
      // 击掌交接瞬间：冒爱心和飘字
      if (!switchHandoffPinged && elapsed >= switchHandoffMs) {
        switchHandoffPinged = true;
        spawnFloatText('✋ 击掌交接！');
        for (let i = 0; i < 4; i += 1) window.setTimeout(spawnHeart, i * 90);
      }
      holdUntil = characterSwitch.startedAt + switchHoldUntil(elapsed);
      return;
    }
    if (cheekPinch.amount > 0) {
      fishingFrameVisible = false;
      headHitArea = drawCheekPinchFrame(ctx, workstation, character, cheekPinch);
      return;
    }
    fishingFrameVisible = amount >= fishingHandoff;
    if (deskIdle?.kind === 'makeup') {
      headHitArea = drawMakeupFrame(ctx, workstation, deskIdle.pose);
      return;
    }
    if (deskIdle?.kind === 'cheekRub') {
      const reminder = restReminder;
      const exit = reminder?.phase === 'closing' && idleExit?.kind === 'desk' && idleExit.from.kind === 'cheekRub'
        ? { elapsed: now - idleExit.at, duration: cheekRubExitDuration(idleExit.from.pose) }
        : null;
      const offset = reminder?.phase === 'rubbing' ? restReminderSceneOffset
        : exit ? restReminderSceneOffset * (1 - smoothStep(exit.elapsed / exit.duration)) : 0;
      ctx.save();
      ctx.translate(0, offset);
      headHitArea = drawCheekRubFrame(ctx, workstation, character, deskIdle.pose);
      ctx.restore();
      if (reminder?.phase === 'rubbing' && activeIdle) {
        drawRestReminderTitle(ctx, now - activeIdle.startedAt, reducedMotion.matches);
        if (reminder.respondBy !== null) {
          const bubbleElapsed = now - reminder.respondBy + restReminderResponseMs;
          drawRestReminderButton(ctx, restButton, reducedMotion.matches, bubbleElapsed);
        }
      } else if (reminder?.phase === 'closing' && exit) {
        drawRestReminderTitle(ctx, reminder.rubbingElapsedMs + exit.elapsed, reducedMotion.matches, exit.elapsed);
      }
      return;
    }
    if (deskIdle?.kind === 'stretch') {
      const { artwork, chairMs } = deskIdle.pose;
      const chair = stretchChairMotion(chairMs);
      headHitArea = artwork
        ? drawStretchFrame(ctx, workstation, character, artwork, chair)
        : drawBearScene(ctx, left.pose, right.pose, workstation, character, facing, headRub, sweatMotion, chair);
      if (!artwork) drawMouseClickEffects(ctx, mouseClickEffects, character === '一二', now, scene.width);
      return;
    }
    if (!fishing || amount === 0) {
      headHitArea = drawBearScene(ctx, left.pose, right.pose, workstation, character, 'left', headRub, sweatMotion,
        undefined, 1, deskIdle, false, gaze, typingOffset, true);
      drawMouseClickEffects(ctx, mouseClickEffects, character === '一二', now, scene.width);
      return;
    }

    if (fishingFrameVisible) {
      const entryTime = fishingEntryFrame * fishingFrameMs;
      const elapsed = entryTime + fishingEntryOffsetMs + Math.max(0, fishing.elapsedMs - fishingCycleStartMs);
      const titleOpacity = smoothStep((amount - 0.82) / 0.18);
      drawSceneChair(ctx, character, { swivel: 1 });
      headHitArea = drawFishingFrame(ctx, character, elapsed, titleOpacity);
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
    headHitArea = drawBearScene(ctx, left.pose, right.pose, workstation, character, 'left',
      headRub, sweatMotion, amount === 0 ? restingChair : fishingChairMotion(amount), 1, null, false, gaze, typingOffset);
    drawMouseClickEffects(ctx, mouseClickEffects, character === '一二', now, scene.width);
  }

  function syncCharacter(): Character {
    return characters.querySelector<HTMLInputElement>('input:checked')?.value === '布布' ? '布布' : '一二';
  }

  function updateSceneLabel(): void {
    const label = exitStartedAt !== null ? `${character}正在蹬桌下班`
      : entranceStartedAt !== null ? `${character}正在从键盘后粗现`
      : duoAction ? `${character}和${character === '一二' ? '布布' : '一二'}正在${DUO_ACTION_LABELS[duoAction.kind]}`
      : characterSwitch ? `${character}正在交接给${characterSwitch.to}`
      : cheekPinchGesture ? `${character}正在被捏脸`
      : activeIdle === null ? `${character}坐在键盘和鼠标前` : `${character}${idleDescriptions[activeIdle.kind]}`;
    canvas.setAttribute('aria-label', label);
  }

  // 出场动画只在这里结束：播完、切换角色或窗口隐藏时。
  function endEntrance(now = performance.now()): void {
    if (entranceStartedAt === null) return;
    entranceStartedAt = null;
    lastActivityAt = now;
    updateSceneLabel();
    speech.greet();
    window.setTimeout(() => startDailyEventIfNeeded(), 2_800);
    window.setTimeout(() => announceTodoViaSpeech(), 9_500);
  }

  function pickRandomIdleSticker(): DuoActionKind {
    const pool = DUO_ACTION_IDS.filter(id => id !== lastIdleSticker);
    const kind = pool[Math.floor(Math.random() * pool.length)] ?? DUO_ACTION_IDS[0];
    lastIdleSticker = kind;
    return kind;
  }

  function triggerDuoAction(kind: DuoActionKind, auto = false): void {
    if (exitStartedAt !== null || characterSwitch || duoAction || entranceStartedAt !== null || isHidden()) return;
    if (!(kind in DUO_ACTION_LABELS)) return;
    if (auto && (activeIdle !== null || idleExit !== null || pendingSleep || isFocusActive() || isManualInteractionActive())) return;
    if (!isDuoActionReady(kind)) {
      void preloadDuoAction(kind).then(() => {
        if (!duoAction) triggerDuoAction(kind, auto);
      }).catch(console.error);
      return;
    }
    const now = performance.now();
    if (!auto) {
      endEntrance(now);
      finishRestReminder(now);
      wakeFromIdle(true);
    }
    stopCheekPinch(true);
    resetInput(true, true);
    clearKeyProjections();
    clearMouseClickEffects();
    duoAction = { kind, startedAt: performance.now(), auto };
    if (!auto) {
      const lines = DUO_ACTION_LINES[kind] ?? [`${DUO_ACTION_LABELS[kind]}～`];
      speech.sayText(pickLine(lines), 2_600);
      feelEmotion(2, false, 'duo');
      for (let i = 0; i < 2; i += 1) window.setTimeout(spawnHeart, i * 120);
    }
    updateSceneLabel();
    render();
    scheduleMotion();
  }

  function updateCharacterSwitch(now: number): void {
    if (!characterSwitch && selectedCharacter === character) return;

    if (characterSwitch && now - characterSwitch.startedAt >= characterSwitchMs) {
      character = characterSwitch.to;
      characterSwitch = null;
      speech.character = character;
      speech.sayText(pickLine(character === '布布'
        ? ['布布上岗！一二刚才说你今天很努力～', '交接完成，接下来换我陪你啦！', '布布来啦～一二让我带句话：记得多喝水']
        : ['一二回来啦～布布说你刚刚很认真', '交接完成，一二继续陪你！', '一二上岗！刚才布布悄悄夸你了']), 2_800);
      updateSceneLabel();
      status.textContent = `已选择${character}`;
    }
    // 快速切回时先完成当前交接，再按最后一次选择继续。
    if (!characterSwitch && selectedCharacter !== character && !currentDeskIdleAt(now)
      && !isFishingVisible(fishingMotionAt(now))) {
      // 交接开始：离场的一方先叮嘱另一位一句
      const from = character;
      characterSwitch = { to: selectedCharacter, startedAt: now };
      switchHandoffPinged = false;
      lifetime.switches += 1;
      if (lifetime.switches >= badgeGoals.highFiveDuo) unlockBadge('highFiveDuo');
      saveLifetime();
      speech.sayText(pickLine(from === '一二'
        ? ['布布，键盘交给你啦，好好陪 {name}～', '布布，换你上班啦，我去歇会儿～', '布布，认真点哦，别偷吃我的茶']
        : ['一二，换你啦，我下班咯～', '一二，交给你了，别忘了提醒 {name} 喝水', '一二，我摸鱼的事……先别说出去']), 2_200);
      updateSceneLabel();
      status.textContent = `正在切换到${selectedCharacter}`;
    }
  }

  function updateIdleScene(): void {
    window.clearTimeout(idleTimer);
    idleTimer = undefined;
    idleTimerAt = Infinity;
    if (isHidden() || entranceStartedAt !== null || exitStartedAt !== null) return;

    const now = performance.now();
    if (duoAction) {
      armIdleTimer(now, 300);
      return;
    }
    if (activeIdle === null && !pendingSleep && !idleExit && !isFocusActive() && !restReminder
      && now >= nextIdleStickerAt && now - lastActivityAt >= idleStickerGapMs) {
      nextIdleStickerAt = now + idleStickerMinMs + Math.random() * (idleStickerMaxMs - idleStickerMinMs);
      triggerDuoAction(pickRandomIdleSticker(), true);
      return;
    }
    if (activeIdle === null) {
      if (pendingSleep || idleExit) {
        scheduleMotion();
        return;
      }
      if (advanceRestReminder(now)) {
        render();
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

  function isManualInteractionActive(): boolean {
    return Boolean(activeIdle?.manual || (idleExit?.kind === 'desk' && idleExit.manual));
  }

  function triggerInteraction(kind: ShortIdleKind): void {
    if (exitStartedAt !== null || isHidden() || characterSwitch) return;
    const action = shortIdleActions[kind];
    if ('ready' in action && !action.ready(character)) return;
    const now = performance.now();
    endEntrance(now);
    finishRestReminder(now);
    stopCheekPinch(true);
    resetInput(true, true);
    idleExit = null;
    lastActivityAt = now;
    startIdle(kind, now, true);
    render();
    scheduleIdleTick(now);
    scheduleMotion();
  }

  function recordActivity(): void {
    // 用户回来工作时，立刻收起随机冒出的表情动图。
    if (duoAction?.auto) {
      duoAction = null;
      updateSceneLabel();
      render();
      scheduleMotion();
    }
    if (inputEnabled) wakeFromIdle();
  }

  function wakeFromIdle(force = false): void {
    const now = performance.now();
    lastActivityAt = now;
    if (!force && isManualInteractionActive()) return;
    pendingSleep = false;
    if (activeIdle !== null) {
      if (emotionState === 'lonely' || emotionState === 'grumpy') speech.sayText('你终于理我了…', 2_600);
      else speech.say('wake');
      feelEmotion(1, false, 'wake');
      beginIdleExit(now, false, false);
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
    finishRestReminder(performance.now());
    wakeFromIdle(true);
    if (stopHeadRub()) scheduleMotion();
    if (stopCheekPinch(true)) scheduleMotion();
    finishKeyTap(false);
    canvas.classList.remove('head-rub-hover');
    selectedCharacter = next;
    clearKeyProjections();
    clearMouseClickEffects();
    render();
    if (characterSwitch) scheduleMotion();
  }

  function resizeCanvas(): void {
    // Resolve pending moves in the coordinate system in which they arrived.
    for (const gesture of [headRubGesture, cheekPinchGesture]) {
      if (!gesture) continue;
      updateGestureOffset(gesture);
      gesture.sample = undefined;
    }
    const box = canvas.getBoundingClientRect();
    mouseScaleX = scene.width / Math.max(1, canvas.clientWidth) * 0.18;
    mouseScaleY = scene.height / Math.max(1, canvas.clientHeight) * 0.18;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(box.width * scale));
    const height = Math.max(1, Math.round(box.height * scale));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    if (frameBuffer) {
      if (frameBuffer.width !== width) frameBuffer.width = width;
      if (frameBuffer.height !== height) frameBuffer.height = height;
      // Assigning canvas width or height resets the display context state.
      displayContext.globalCompositeOperation = 'copy';
    }
    lastHoverCheckAt = -Infinity;
    render();
  }

  function needsPaw(motion: KeyMotion): boolean {
    return motion.holds > 0 || motion.completingTap || motion.progress > keyReleaseForMouse;
  }

  function mouseTarget(active: boolean, typing: boolean, seconds: number, immediate: boolean): HandTarget | null {
    if (!active && left.target !== 'mouse') {
      mouseSwing = 0;
      return null;
    }
    // 只在切入握鼠的首帧衔接当前抬爪高度，避免过渡弧的下压量反过来拖慢进度。
    if (active && left.target !== 'mouse') mouseSwing = left.pose?.swing ?? 0;
    const duration = !active && typing ? keyPressSeconds : mouseReachSeconds;
    const step = immediate ? 1 : seconds / duration;
    mouseSwing = active ? Math.min(1, mouseSwing + step) : Math.max(0, mouseSwing - step);
    if (!mouseSwing) return null;

    const buttons = workstation.mouseButtons;
    return {
      id: 'mouse',
      pose: {
        aim: mouseGripPoint(mouse, workstation.devicesFacePet, buttons),
        swing: mouseSwing,
        pressDepth: Math.max(buttons.left, buttons.right, buttons.middle) * 0.25,
        mouseGrip: 1,
      },
    };
  }

  function keyTarget(side: Hand, motion: KeyMotion | null): HandTarget | null {
    const { devicesFacePet, keyboardLayout } = workstation;
    // 空闲爪保持稳定悬停，不再随另一只手的按键深度上下抖动；握鼠标时右爪随身体前倾搭在键盘后沿。
    const brace = side === 'right' && left.pose ? (left.pose.mouseGrip ?? 0) * left.pose.swing : 0;
    const hover = Math.max(0.78 * typingReady, 0.70 * brace);
    if (!motion) {
      if (!hover) return null;
      return { id: 'hover', pose: { aim: typingHover(side, typingOffset.x, brace), swing: hover, pressDepth: 0 } };
    }
    const depth = pressDepthAt(motion.progress);
    let aim: { x: number; y: number } = keyPoint(motion.key, depth, devicesFacePet, keyboardLayout);
    const swing = Math.min(1, motion.progress / contactProgress);
    // 抬爪时尽早给另一爪让位，落爪时提前对准键帽，避免连敲 G、H 时挤在一起。
    const travel = motion.holds > 0 || motion.completingTap ? hover : typingReady;
    if (swing < travel) {
      const home = typingHover(side, typingOffset.x, brace);
      const back = smoothStep(1 - swing / travel);
      aim = { x: mix(aim.x, home.x, back), y: mix(aim.y, home.y, back) };
    }
    return { id: motion.key, pose: { aim, swing: Math.max(swing, hover), pressDepth: depth } };
  }

  function updateTypingPose(
    leftKey: KeyMotion | null, rightKey: KeyMotion | null, mouseActive: boolean, seconds: number, immediate: boolean,
  ): boolean {
    const { devicesFacePet, keyboardLayout } = workstation;
    let homeShift = 0;
    if (!mouseActive && !headRubGesture && !cheekPinchGesture) {
      const now = performance.now();
      const activeZone: 'main' | 'side' | null =
        (rightKey && !isMainTypingKey(rightKey.key)) || (leftKey && !isMainTypingKey(leftKey.key)) ? 'side'
        : leftKey || rightKey ? 'main'
        : typingZoneUntil > now ? typingZone : null;
      // 主打字区与副键区（方向键/编辑区/小键盘）各固定一个坐姿中心，同区内单手或双手连续打字不再左右来回挪动。
      if (activeZone === 'main') {
        homeShift = typingShiftFor(keyboardLayout, devicesFacePet);
      } else if (activeZone === 'side') {
        homeShift = devicesFacePet ? -sideZoneShift : sideZoneShift;
      }
    }
    const goalX = homeShift * Math.min(1, typingReady * 2);
    const goalY = typingReady * 4.5;
    const gazePoint = gazeKey && keyPoint(gazeKey, 0, devicesFacePet, keyboardLayout);
    const lookX = gazePoint ? Math.max(-2, Math.min(20, (gazePoint.x - 170) / 15)) : 0;
    const gazeBlend = immediate ? 1 : 1 - Math.exp(-12 * seconds);
    typingGaze.x = approach(typingGaze.x, lookX, gazeBlend, 0.04);
    typingGaze.y = 2 * typingReady;
    const typingBlend = immediate ? 1 : 1 - Math.exp(-(motions.size ? 16 : 8) * seconds);
    typingOffset.x = approach(typingOffset.x, goalX, typingBlend, 0.05);
    typingOffset.y = approach(typingOffset.y, goalY, typingBlend, 0.05);
    return typingOffset.x !== goalX || typingOffset.y !== goalY || typingGaze.x !== lookX;
  }

  function updatePaws(seconds: number, immediate: boolean): boolean {
    const mouseHeld = hasHeldMouseButton();
    const mouseActive = mouseHeld || mouseIdleTimer !== undefined;
    for (const button of mouseButtonOrder) workstation.mouseButtons[button] = mouseButtons[button].progress;

    let leftKey: KeyMotion | null = null;
    let rightKey: KeyMotion | null = null;
    let activeKey: KeyPlacement | undefined;
    depths.clear();
    for (const [key, motion] of motions) {
      // 左右以画面为准。正在握/动鼠标时左爪留在鼠标上，由右爪接管按键，避免鼠标凭空移动或无法同时操作。
      if (mouseActive || keyPosition(key, workstation.devicesFacePet).hand === 'right') {
        rightKey = motion;
      } else if (needsPaw(motion) || left.target === key) {
        leftKey = motion;
      }
      if (motion.holds > 0 || motion.completingTap) activeKey = key;
      const depth = pressDepthAt(motion.progress);
      if (depth > 0) depths.set(key, depth);
    }
    // 松键回弹时保持原朝向，避免在连续敲键之间闪回左侧。
    if (activeKey || motions.size === 0) gazeKey = activeKey;

    const now = performance.now();
    const readyGoal = activeKey || (!mouseActive && hoverHoldUntil > now) ? 1 : 0;
    const rate = readyGoal ? hoverRate.raise : hoverRate.release;
    typingReady = approach(typingReady, readyGoal, immediate ? 1 : 1 - Math.exp(-rate * seconds), 0.008);

    // 先更新身体侧移再算两爪目标，消除空闲爪悬停坐标落后一帧产生的微抖。
    const bodyMoving = updateTypingPose(leftKey, rightKey, mouseActive, seconds, immediate);
    let grip: HandTarget | null = null;
    if (leftKey) mouseSwing = 0;
    else grip = mouseTarget(mouseActive, !!rightKey, seconds, immediate);
    const mouseMoving = grip !== null && mouseSwing !== (mouseActive ? 1 : 0);
    // 右爪的支撑高度取决于本帧左爪的握鼠进度，先更新左爪。
    const leftMoving = updateHand(left, grip ?? keyTarget('left', leftKey), seconds);
    const rightMoving = updateHand(right, keyTarget('right', rightKey), seconds);
    return leftMoving || rightMoving || mouseMoving || bodyMoving || typingReady !== readyGoal;
  }

  function updateScene(seconds: number, immediate = false): boolean {
    const pawsMoving = updatePaws(seconds, immediate);
    updateGestureOffset(headRubGesture);
    updateGestureOffset(cheekPinchGesture);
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
    render();
    return pawsMoving || headMoving || pinchMoving;
  }

  function updateKeyMotions(seconds: number): boolean {
    let keysMoving = false;
    // 单敲留出抬腕的时间，多键同按时沿用较短的落键时长，让两爪能同时按实。
    const pressSeconds = inputs.size > 1 ? chordPressSeconds : keyPressSeconds;
    const releaseSeconds = motions.size > 1 ? keyPressSeconds : keyReleaseSeconds;
    for (const [key, motion] of motions) {
      const held = motion.holds > 0 ? 1 : 0;
      // 即使在首帧前松手，短敲也会先碰一次键帽，再开始回弹。
      if (motion.lifting) {
        // 重敲同一个键时先离开键面，再落下第二拍。
        motion.progress = Math.max(repeatLiftProgress, motion.progress - seconds / repeatLiftSeconds);
        motion.lifting = motion.progress > repeatLiftProgress;
      } else if (motion.completingTap || held) {
        // 轻点已经松开时，让剩下的落爪动作加快，在下一键前完成这一拍。
        const speed = held ? 1 : 1 + 4 * motion.progress;
        motion.progress = Math.min(1, motion.progress + speed * seconds / pressSeconds);
        if (motion.progress === 1) motion.completingTap = false;
      } else {
        motion.progress = Math.max(0, motion.progress - seconds / releaseSeconds);
      }
      if (motion.progress === 0 && !motion.completingTap && !held) motions.delete(key);
      keysMoving ||= motion.completingTap || motion.progress !== held;
    }
    return keysMoving;
  }

  function animate(time: number): void {
    frameId = null;
    if (isHidden() && exitStartedAt === null) {
      previousTime = 0;
      return;
    }
    if (adaptive && !cadence.due(time, lowPowerMode)) {
      scheduleMotion();
      return;
    }
    const seconds = previousTime === 0 ? 1 / 60 : Math.min((time - previousTime) / 1_000, 0.05);
    previousTime = time;
    const keysMoving = updateKeyMotions(seconds);
    let mouseButtonsMoving = false;
    for (const button of mouseButtonOrder) {
      const motion = mouseButtons[button];
      const held = motion.held ? 1 : 0;
      const target = motion.completingTap ? 1 : held;
      const speed = target > motion.progress ? 26 : 18;
      motion.progress += (target - motion.progress) * (1 - Math.exp(-speed * seconds));
      if (motion.completingTap && motion.progress >= 0.92) motion.completingTap = false;
      if (!motion.completingTap && Math.abs(held - motion.progress) < 0.005) motion.progress = held;
      mouseButtonsMoving ||= motion.completingTap || motion.progress !== held;
    }

    const handsMoving = updateScene(seconds);
    const idleEntering = !isHidden() && activeIdle !== null
      && time - activeIdle.startedAt < idleEnterDuration(activeIdle.kind);
    const interacting = keysMoving || mouseButtonsMoving || handsMoving || sweat !== null
      || canvasProjections.length > 0 || mouseClickEffects.length > 0 || offworkStartedAt !== null || duoAction !== null;
    // Once exit has taken over, an interrupted switch or idle action must
    // not keep the animation loop running after the last exit frame.
    const moving = exitStartedAt !== null
      ? performance.now() - exitStartedAt < exitMs
      : !isHidden() && (interacting || idleExit || idleEntering || pendingSleep || characterSwitch || entranceStartedAt !== null);
    if (moving) {
      // Only sleep on a known static pose. Any input can preempt this wait.
      const wait = holdUntil && holdUntil - performance.now();
      if (wait > 0 && frameId === null && !interacting) {
        previousTime = 0;
        heldFrameTimer = window.setTimeout(() => {
          heldFrameTimer = undefined;
          scheduleMotion();
        }, Math.ceil(wait));
      } else {
        scheduleMotion();
      }
    } else {
      previousTime = 0;
      if (exitStartedAt === null && !isHidden()) {
        scheduleTypingIdle();
        if (!activeIdle && !idleExit && !pendingSleep) scheduleIdleTick(performance.now());
      }
    }
  }

  function cancelMotion(): void {
    window.clearTimeout(heldFrameTimer);
    heldFrameTimer = undefined;
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    previousTime = 0;
  }

  function finishMotion(): void {
    cancelMotion();
    updateScene(0, true);
    const idleEntering = !isHidden() && activeIdle !== null
      && performance.now() - activeIdle.startedAt < idleEnterDuration(activeIdle.kind);
    if ((!isHidden() && (canvasProjections.length || mouseClickEffects.length || idleExit || idleEntering || pendingSleep || characterSwitch || entranceStartedAt !== null || offworkStartedAt !== null || duoAction !== null))
      || exitStartedAt !== null) {
      scheduleMotion();
    }
  }

  function scheduleMotion(): void {
    if (isHidden() && exitStartedAt === null) return;
    if (heldFrameTimer !== undefined) cancelMotion();
    if (frameId === null) {
      if (previousTime === 0) cadence.reset();
      frameId = requestAnimationFrame(animate);
    }
  }

  function updateInput(motion: KeyMotion): void {
    status.textContent = `${character}${motion.holds > 0 ? '按下' : '松开'} ${motion.key.label} 键`;
    scheduleMotion();
  }

  function clearTypingIdle(): void {
    window.clearTimeout(typingIdleTimer);
    typingIdleTimer = undefined;
    typingZone = null;
    typingZoneUntil = -Infinity;
    hoverHoldUntil = -Infinity;
  }

  function nextTypingIdleAt(now: number): number {
    let next = Infinity;
    for (const deadline of [typingZoneUntil, hoverHoldUntil]) {
      if (deadline > now && deadline < next) next = deadline;
    }
    return next;
  }

  function noteHandKey(key: KeyPlacement): void {
    const now = performance.now();
    const mouseBusy = mouseIdleTimer !== undefined || hasHeldMouseButton();
    if (!mouseBusy) {
      hoverHoldUntil = now + hoverHoldMs;
      typingZone = isMainTypingKey(key) ? 'main' : 'side';
      typingZoneUntil = now + typingIdleDelayMs;
    } else {
      hoverHoldUntil = -Infinity;
      typingZone = null;
      typingZoneUntil = -Infinity;
    }
    if (typingIdleTimer !== undefined) {
      window.clearTimeout(typingIdleTimer);
      typingIdleTimer = undefined;
    }
  }

  // Active frames already check the typing pose. Only wake a sleeping loop.
  function scheduleTypingIdle(): void {
    if (typingIdleTimer !== undefined) return;
    const now = performance.now();
    const next = nextTypingIdleAt(now);
    if (!Number.isFinite(next)) return;
    typingIdleTimer = window.setTimeout(() => {
      typingIdleTimer = undefined;
      scheduleMotion();
    }, Math.max(0, Math.ceil(next - now)));
  }

  function recordKeyPress(): void {
    const now = performance.now();
    bumpCombo(now);
    statsDelta.keys += 1;
    lifetime.keys += 1;
    if (lifetime.keys >= badgeGoals.keyboardWarrior) unlockBadge('keyboardWarrior');
    progressDailyEvent('keys');
    if (statsDelta.keys % 25 === 0) maybeCompleteWish();
    if (now - lastKeyPressAt > rapidKeyGapMs) typingStartedAt = now;
    lastKeyPressAt = now;
    if (now - typingStartedAt <= sweatDelayMs) return;

    if (sweat) sweat.lastPressAt = now;
    else {
      sweat = { startedAt: now, lastPressAt: now };
      speech.say('typing');
    }
  }

  function hold(source: string, key: KeyPlacement, fromKeyboard = false): void {
    if (inputs.has(source)) return;
    cadence.input();
    if (fromKeyboard) recordKeyPress();
    const motion = motions.get(key) ?? { key, holds: 0, progress: 0, completingTap: false, lifting: false };
    inputs.set(source, motion);
    if (motion.holds++ > 0) {
      if (fromKeyboard) scheduleMotion();
      return;
    }
    // 鼠标已经停下后再敲键，及时收回鼠标爪恢复双手打字；若正在同步晃动鼠标则保留握鼠。
    if (mouseIdleTimer !== undefined && !hasHeldMouseButton() && performance.now() - lastMouseMoveAt > activeMouseGraceMs) {
      resetPointer();
    }
    motion.lifting = motion.progress > repeatLiftProgress;
    motion.completingTap = true;
    noteHandKey(key);
    motions.delete(key);
    motions.set(key, motion);
    if (projectionEnabled && !fishingFrameVisible && !characterSwitch && entranceStartedAt === null) {
      if (frameBuffer && nativeFrameEnabled) {
        addCanvasKeyProjection(canvasProjections, key, character, workstation.devicesFacePet, workstation.keyboardLayout);
      } else {
        showKeyProjection(projectionLayer, key, character, workstation.devicesFacePet, workstation.keyboardLayout);
      }
    }
    updateInput(motion);
  }

  function release(source: string): void {
    const motion = inputs.get(source);
    if (!motion) return;
    inputs.delete(source);
    if (--motion.holds === 0) {
      noteHandKey(motion.key);
      updateInput(motion);
    }
  }

  function preserveBrowserShortcut(event: KeyboardEvent): boolean {
    return event.code === 'Tab' || event.code === 'Escape' || event.metaKey || event.ctrlKey || event.altKey;
  }

  window.addEventListener('keydown', (event) => {
    if (!inputEnabled || exitStartedAt !== null) return;
    recordActivity();
    if (activeIdle?.kind === 'fishing') wakeFromIdle(true);
    if ((event.ctrlKey || event.metaKey) && !event.repeat) handleShortcutEcho(event.code);
    if (isManualInteractionActive()) return;
    if (event.target instanceof Element && header.contains(event.target)
      && (event.code === 'Space' || event.code === 'Enter' || event.code.startsWith('Arrow'))) return;
    const key = keyForCode(event.code, workstation.keyboardLayout);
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

  function checkMouseIdle(): void {
    const remaining = mouseIdleAt - performance.now();
    if (remaining > 0) {
      mouseIdleTimer = window.setTimeout(checkMouseIdle, Math.ceil(remaining));
      return;
    }
    mouseIdleTimer = undefined;
    scheduleMotion();
  }

  function refreshMouseIdleTimer(): void {
    mouseIdleAt = performance.now() + mouseIdleDelayMs;
    if (mouseIdleTimer === undefined) mouseIdleTimer = window.setTimeout(checkMouseIdle, mouseIdleDelayMs);
  }

  function setMouseButton(button: MouseButton, down: boolean): void {
    const motion = mouseButtons[button];
    if (down) {
      if (headRubGesture || cheekPinchGesture) return;
      clearTypingIdle();
      refreshMouseIdleTimer();
      if (!motion.held) {
        cadence.input();
        motion.held = true;
        motion.completingTap = true;
        if (!fishingFrameVisible && !characterSwitch && entranceStartedAt === null && exitStartedAt === null) {
          addMouseClickEffect(mouseClickEffects, button, mouse, workstation.devicesFacePet, performance.now());
        }
        status.textContent = `${character}点击鼠标${mouseButtonLabels[button]}`;
      }
      scheduleMotion();
      return;
    }
    if (!motion.held) return;
    motion.held = false;
    refreshMouseIdleTimer();
    scheduleMotion();
  }

  function moveMouse(deltaX: number, deltaY: number): void {
    if (headRubGesture || cheekPinchGesture) return;
    lastMouseMoveAt = performance.now();
    const wasIdle = mouseIdleTimer === undefined;
    const previousX = mouse.x;
    const previousY = mouse.y;
    if (wasIdle) clearTypingIdle();
    // 换算桌面上的相对位移，在键盘左侧给鼠标留一小块活动范围；键鼠反向时轨迹同步旋转 180°。
    const home = mouseHomeFor(workstation.keyboardLayout);
    const direction = workstation.devicesFacePet ? -1 : 1;
    const dx = direction * deltaX * mouseScaleX;
    const dy = direction * deltaY * mouseScaleY;
    mouse.x = Math.max(home.x - 10, Math.min(home.x + 10, mouse.x + dx));
    mouse.y = Math.max(home.y - 12, Math.min(home.y + 12, mouse.y + dy));
    refreshMouseIdleTimer();
    if (wasIdle || mouse.x !== previousX || mouse.y !== previousY) scheduleMotion();
  }

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !inputEnabled) return;
    const gesture = cheekPinchGesture?.pointerId === event.pointerId ? cheekPinchGesture
      : headRubGesture?.pointerId === event.pointerId ? headRubGesture : null;
    // Capture and activity have already been handled for this frame.
    // A release must still end the gesture even with a pending sample.
    if (gesture?.sample?.pending && frameId !== null && (event.buttons & 1)) {
      gesture.sample.clientX = event.clientX;
      gesture.sample.clientY = event.clientY;
      return;
    }
    recordActivity();
    if (isManualInteractionActive()) return;
    if (gesture) {
      if ((event.buttons & 1) === 0) {
        const stopped = gesture === cheekPinchGesture ? stopCheekPinch() : stopHeadRub();
        if (stopped) scheduleMotion();
        return;
      }
      if (!canvas.hasPointerCapture(event.pointerId)) canvas.setPointerCapture(event.pointerId);
      // Multiple pointer samples can arrive between two animation frames.
      // Keep the last coordinates without retaining the DOM event or its target.
      // The desktop canvas fills its window until resizeCanvas invalidates it.
      // A browser preview may have scrolled between animation frames.
      const sample = gesture.sample ??= {
        clientX: event.clientX, clientY: event.clientY, bounds: canvas.getBoundingClientRect(), pending: true,
      };
      if (!sample.pending && !petWindow) sample.bounds = canvas.getBoundingClientRect();
      sample.clientX = event.clientX;
      sample.clientY = event.clientY;
      sample.pending = true;
      // A settled pose can receive identical points, including at the drag limit.
      if (frameId === null && !updateGestureOffset(gesture)) return;
      scheduleMotion();
      return;
    }
    if (pendingKeyTap?.pointerId === event.pointerId) {
      if ((event.buttons & 1) === 0) {
        finishKeyTap(false);
      } else if (movedPastTap(event, pendingKeyTap.start)) {
        finishKeyTap(false);
        startPetDragging();
      }
      return;
    }
    if (!petWindow && event.target === canvas) {
      const hovered = scenePoint(event);
      canvas.classList.toggle('head-rub-hover', isOnHead(hovered) || isOnCheek(hovered));
    }
    updateHoverHint(event);
    if (nativeMouse) return;
    const next = { x: event.clientX, y: event.clientY };
    if (pointer && next.x === pointer.x && next.y === pointer.y) return;
    moveMouse(pointer ? next.x - pointer.x : 0, pointer ? next.y - pointer.y : 0);
    pointer = next;
  });

  document.documentElement.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    recordActivity();
    if (nativeMouse || !pointer) return;
    resetPointer();
    scheduleMotion();
  });

  function scenePoint(
    { clientX, clientY }: Pick<PointerEvent, 'clientX' | 'clientY'>, box = canvas.getBoundingClientRect(),
  ): MousePosition {
    return {
      x: (clientX - box.left) * scene.width / box.width,
      y: (clientY - box.top) * scene.height / box.height,
    };
  }

  function updateGestureOffset(gesture: HeadRubGesture | null): boolean {
    if (!gesture?.sample?.pending) return false;
    const sample = gesture.sample;
    sample.pending = false;
    const box = sample.bounds;
    const dx = (sample.clientX - box.left) * scene.width / box.width - gesture.start.x;
    const dy = (sample.clientY - box.top) * scene.height / box.height - gesture.start.y;
    // 保留鼠标移动方向，限制拖出头部后颈部的摆幅。
    const scale = Math.max(1, Math.hypot(dx, dy) / headRubRadius);
    const x = dx / scale;
    const y = dy / scale;
    if (gesture.offset.x === x && gesture.offset.y === y) return false;
    gesture.offset.x = x;
    gesture.offset.y = y;
    return true;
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

  function updateHoverHint(event: PointerEvent): void {
    if (exitStartedAt !== null || isManualInteractionActive() || activeIdle) {
      hoverHint.hidden = true;
      return;
    }
    if (event.target instanceof Element && event.target.closest('.pet-bubble')) {
      hoverHint.hidden = true;
      return;
    }
    const point = scenePoint(event);
    let text = '';
    if (isOnFish(point)) text = '🐟 点我摸鱼';
    else if (isOnEar(point)) text = '耳朵不能乱碰哦';
    else if (isOnCheek(point)) text = '可以轻轻捏脸';
    else if (isOnHead(point)) text = '摸摸头 ✋';
    if (!text) {
      hoverHint.hidden = true;
      return;
    }
    hoverHint.textContent = text;
    hoverHint.hidden = false;
  }

  function playKnockSound(auto: boolean): void {
    if (!fishSound) return;
    try {
      fishAudio ??= new AudioContext();
      if (fishAudio.state === 'suspended') void fishAudio.resume();
      const now = fishAudio.currentTime;
      const osc = fishAudio.createOscillator();
      const gain = fishAudio.createGain();
      osc.type = auto ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(auto ? 360 : 440, now);
      osc.frequency.exponentialRampToValueAtTime(auto ? 200 : 180, now + 0.08);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(auto ? 0.06 : 0.16, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      osc.connect(gain).connect(fishAudio.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch (error) {
      console.error('播放摸鱼音效失败', error);
    }
  }

  /** 常态基线：由长期关系（等级/连续陪伴）、今天是否被照顾、作息与久别惩罚共同决定。 */
  function computeMoodBaseline(): number {
    const now = new Date();
    const today = localDayNumber(now);
    let base = 38;
    const level = levelFor(petProfile?.intimacy ?? 0).level;
    base += Math.min(12, Math.round((level - 1) * 1.3));
    if (petProfile?.lastFedDay === today) base += 4;
    const touchedToday = todayStatsBase.headRubs + statsDelta.headRubs > 0
      || todayStatsBase.cheekPinches + statsDelta.cheekPinches > 0
      || todayStatsBase.boops + statsDelta.boops > 0
      || todayStatsBase.feeds + statsDelta.feeds > 0
      || todayStatsBase.fishingMs + statsDelta.fishingMs > 0
      || todayStatsBase.focusSessions + statsDelta.focusSessions > 0
      || todayStatsBase.fishCaught + statsDelta.fishCaught > 0;
    if (touchedToday) base += 3;
    const streak = petProfile?.checkinStreak ?? 0;
    if (streak >= 2) base += Math.min(5, streak);
    const hour = now.getHours();
    if (hour >= 23 || hour < 5) base -= 4;
    base += moodAbsencePenalty;
    return Math.max(0, Math.min(100, Math.round(base)));
  }

  function saveEmotion(): void {
    try {
      localStorage.setItem('yierbubu.emotion', JSON.stringify({
        v: 2,
        mood: emotionScore,
        baseline: moodBaseline,
        todayGain: moodTodayGain,
        gainDay: moodGainDay,
        absencePenalty: moodAbsencePenalty,
        state: emotionState,
        lastTouch: lastInteractionAt,
      }));
    } catch { /* ignore */ }
  }

  function updateEmotion(spoken = false): void {
    const next = moodForScore(emotionScore) as EmotionState;
    const changed = next !== emotionState;
    emotionState = next;
    applyEmotion(next);
    speech.mood = next === 'happy' || next === 'excited' ? 'high' : next === 'lonely' || next === 'grumpy' ? 'low' : 'normal';
    moodBaseline = computeMoodBaseline();
    saveEmotion();
    if (spoken && changed && (next === 'happy' || next === 'excited')) {
      const lines = next === 'excited'
        ? ['今天心情超好！', '感觉充满电啦！', '开心得想转圈圈']
        : ['嘿嘿，心情变好了', '今天有点开心', '被哄好了～'];
      speech.sayText(lines[Math.floor(Math.random() * lines.length)], 2_600);
    }
  }

  /**
   * 互动对心情的影响：同一类互动 20 分钟内会递减，每天通过互动最多增加 MOOD_DAILY_GAIN_CAP 点；
   * 超开心需要较高的常态基线 + 当天的持续互动共同达成。
   */
  function feelEmotion(points: number, spoken = false, action = 'general'): void {
    const now = Date.now();
    lastInteractionAt = now;
    if (points < 0) {
      emotionScore = clampMoodScore(emotionScore + points);
    } else if (points > 0) {
      // 被陪伴能慢慢缓解久别带来的低落。
      if (moodAbsencePenalty < 0) {
        moodAbsencePenalty = Math.min(0, moodAbsencePenalty + Math.max(2, Math.round(points / 2)));
      }
      const today = localDayNumber();
      if (moodGainDay !== today) {
        moodGainDay = today;
        moodTodayGain = 0;
        moodActionLog = {};
      }
      const recent = (moodActionLog[action] ?? []).filter((time) => now - time < 20 * 60_000);
      const factor = 1 / (1 + 0.55 * recent.length);
      let gain = Math.max(1, Math.round(points * factor));
      gain = Math.min(gain, Math.max(0, MOOD_DAILY_GAIN_CAP - moodTodayGain));
      if (gain > 0) {
        moodTodayGain += gain;
        emotionScore = clampMoodScore(emotionScore + gain);
      }
      recent.push(now);
      moodActionLog[action] = recent.slice(-16);
    }
    updateEmotion(spoken);
  }

  function initEmotion(): void {
    const debugEmotion = new URLSearchParams(location.search).get('emotion');
    if (debugEmotion && ['normal', 'happy', 'excited', 'lonely', 'grumpy'].includes(debugEmotion)) {
      emotionScore = debugEmotion === 'excited' ? 90 : debugEmotion === 'happy' ? 74 : debugEmotion === 'lonely' ? 20 : debugEmotion === 'grumpy' ? 8 : 40;
      moodBaseline = computeMoodBaseline();
      lastMoodTickAt = Date.now();
      updateEmotion(false);
      return;
    }
    const stored = parseStoredMood(localStorage.getItem('yierbubu.emotion'));
    const today = localDayNumber();
    if (stored) {
      emotionScore = stored.mood;
      lastInteractionAt = stored.lastTouch ?? Date.now();
      moodTodayGain = stored.gainDay === today ? stored.todayGain : 0;
      moodGainDay = today;
      moodAbsencePenalty = stored.absencePenalty;
      // 久别重逢：按离开时长追加低落（最多 -14），过后靠日常互动慢慢缓解。
      const hoursAway = (Date.now() - lastInteractionAt) / 3_600_000;
      const awayPenalty = hoursAway >= 72 ? -14 : hoursAway >= 24 ? -9 : hoursAway >= 12 ? -4 : 0;
      moodAbsencePenalty = Math.max(-14, Math.min(moodAbsencePenalty, awayPenalty));
      if (awayPenalty < 0) {
        moodBaseline = computeMoodBaseline();
        emotionScore = Math.min(emotionScore, clampMoodScore(moodBaseline + Math.min(4, Math.ceil(Math.abs(awayPenalty) / 3))));
      }
    } else {
      emotionScore = 40;
      moodAbsencePenalty = 0;
    }
    lastMoodTickAt = Date.now();
    moodDropMinutes = 0;
    moodRecoverMinutes = 0;
    updateEmotion(false);
  }

  /** 心情随时间向常态基线靠拢：高于基线时每 10 分钟回落，低于基线时每 20 分钟恢复。 */
  function decayEmotion(): void {
    const now = Date.now();
    const today = localDayNumber();
    if (moodGainDay !== today) {
      moodGainDay = today;
      moodTodayGain = 0;
      moodActionLog = {};
    }
    const elapsedMinutes = (now - lastMoodTickAt) / 60_000;
    if (elapsedMinutes < 1) return;
    lastMoodTickAt = now;
    moodBaseline = computeMoodBaseline();
    let changed = false;
    if (emotionScore > moodBaseline) {
      if (now - lastInteractionAt >= 10 * 60_000) {
        moodDropMinutes += elapsedMinutes;
        while (moodDropMinutes >= 10 && emotionScore > moodBaseline) {
          moodDropMinutes -= 10;
          const drop = Math.max(1, Math.ceil((emotionScore - moodBaseline) / 12));
          emotionScore = clampMoodScore(emotionScore - drop);
          changed = true;
        }
      } else {
        moodDropMinutes = 0;
      }
    } else {
      moodDropMinutes = 0;
    }
    if (emotionScore < moodBaseline) {
      moodRecoverMinutes += elapsedMinutes;
      while (moodRecoverMinutes >= 20 && emotionScore < moodBaseline) {
        moodRecoverMinutes -= 20;
        emotionScore = clampMoodScore(Math.min(moodBaseline, emotionScore + 1));
        changed = true;
      }
    } else {
      moodRecoverMinutes = 0;
    }
    if (changed) updateEmotion(false);
  }

  function chatter(): void {
    if (isHidden() || exitStartedAt !== null || activeIdle || speech.liveText() !== null) return;
    if (Math.random() > 0.12) return;
    const hour = new Date().getHours();
    const todayKeys = todayStatsBase.keys + statsDelta.keys;
    const options: string[] = [];
    if (emotionState === 'lonely' || emotionState === 'grumpy') options.push('理理我嘛…', '摸摸我的头好不好', '有点想你了');
    if (character === '一二') {
      options.push('不知道布布现在在干嘛', '换班的时候要和布布击掌', '布布说摸鱼要叫上她', '布布刚才还问我你今天累不累');
    } else {
      options.push('一二是不是又在偷偷补妆', '换班的时候要和一二击掌', '不知道一二有没有想我', '一二说她刚才偷偷夸你了');
    }
    const favorite = feedFavorite(feedMemory);
    if (favorite) {
      const label = feedLabels[favorite];
      options.push(`今天也来杯${label}吗？`, `有点想念${label}的味道了…`, `上次的${label}真好喝，谢谢 {name}`, `{name} 知道我最喜欢${label}对吧`);
    }
    if (hour === 11 || hour === 12) options.push('快到饭点啦，记得吃饭', '中午吃什么好呢');
    if (hour >= 18 && hour <= 22) options.push('今天辛苦啦，早点休息', '晚上好，今天过得怎么样');
    const pendingTodo = firstPendingTodo();
    if (pendingTodo) options.push(`别忘了待办：${pendingTodo}`, `待办「${pendingTodo}」做完了吗？`);
    if (todayKeys > 0) options.push(`今天已经敲了 ${todayKeys} 下键盘啦`, '累了就歇一会儿，我陪着你');
    if (options.length === 0) options.push('要不要开个番茄钟专注一下？', '我在这儿陪你呢', '记得多喝水哦', '坐久了站起来走走吧');
    speech.sayText(options[Math.floor(Math.random() * options.length)], 3_200);
  }

  const shortcutEchoes: Record<string, readonly string[]> = {
    KeyZ: ['撤销了？刚才白写了…', 'Ctrl+Z 一按，烦恼不见', '没事，撤销重来，我陪你', '撤销大法好，再来一遍'],
    KeyC: ['复制了？好东西要分享', '复制成功，准备粘贴到哪？', 'Ctrl+C 一下，灵魂带走'],
    KeyV: ['粘贴！又一段新内容', '粘贴大法好', 'Ctrl+V 来了，键盘又要忙了'],
    KeyS: ['保存成功，安心！', '记得保存是美德', 'Ctrl+S，好习惯', '存好了，这下不怕丢啦'],
    KeyA: ['全选？要大扫除吗', '全选起来了，冷静', '哇，一大片全选'],
    KeyF: ['找找看…', 'Ctrl+F 搜索中', '要找一个词吗，我帮你盯着'],
    KeyX: ['剪走了？', '剪切成功，小心别丢了', '剪贴板又进货了'],
  };

  function handleShortcutEcho(code: string): void {
    const lines = shortcutEchoes[code];
    if (!lines) return;
    const now = performance.now();
    if (now - (shortcutLastAt.get(code) ?? -Infinity) < 25_000) return;
    if (now - lastShortcutAt < 12_000) return;
    shortcutLastAt.set(code, now);
    lastShortcutAt = now;
    speech.sayText(pickLine(lines), 2_400);
  }

  function isFocusActive(): boolean {
    return focusMode === 'focus' && focusUntil > Date.now();
  }

  /** 快速滚轮时吐槽；连续滚动 7 次才触发，20 秒冷却。 */
  function handleWheelEcho(event: WheelEvent): void {
    if (!inputEnabled || exitStartedAt !== null || isManualInteractionActive() || activeIdle) return;
    if (event.deltaY === 0) return;
    const now = performance.now();
    if (now - wheelBurstStart > 1_400) {
      wheelBurstStart = now;
      wheelBurstCount = 0;
    }
    wheelBurstCount += 1;
    if (wheelBurstCount < 7 || now - lastWheelEchoAt < 20_000) return;
    wheelBurstCount = 0;
    lastWheelEchoAt = now;
    const lines = event.deltaY > 0
      ? ['别滚了，头晕…', '页面要被你滚到底啦', '滚轮转得好快，我眼睛都花了', '慢点滚，我还没看清呢', '滚太快啦，坐稳了没']
      : ['往上翻？在找什么呀', '翻回去看看？', '一页页往上找，是漏了什么吗', '往回滚啦，我跟着你'];
    speech.sayText(pickLine(lines), 2_400);
  }

  function respondMiddleClick(): void {
    const now = performance.now();
    if (now - lastMiddleClickAt < 8_000) return;
    lastMiddleClickAt = now;
    speech.sayText(pickLine([
      '中键按下去，咔哒！',
      '咦，你连中键都不放过',
      '鼠标中键：咔哒～',
      '按中键是想要新标签页吗？',
      '中间那个滚轮也能按呀，学到了',
    ]), 2_400);
    feelEmotion(1, false, 'middle');
    spawnHeart();
  }

  function playDing(): void {
    try {
      fishAudio ??= new AudioContext();
      if (fishAudio.state === 'suspended') void fishAudio.resume();
      const now = fishAudio.currentTime;
      for (const [offset, freq] of [[0, 660], [0.16, 880]] as const) {
        const osc = fishAudio.createOscillator();
        const gain = fishAudio.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + offset);
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.12, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.22);
        osc.connect(gain).connect(fishAudio.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.24);
      }
    } catch (error) {
      console.error('播放提示音失败', error);
    }
  }

  function todayEvent(): DailyEventDef {
    return dailyEvents[localDayNumber() % dailyEvents.length];
  }

  function startDailyEventIfNeeded(): void {
    const today = localDayNumber();
    try {
      if (localStorage.getItem('yierbubu.eventShownDay') === String(today)) return;
      localStorage.setItem('yierbubu.eventShownDay', String(today));
    } catch { return; }
    const event = todayEvent();
    if (eventProgress >= event.target) return;
    speech.sayText(event.text, 4_200);
  }

  function progressDailyEvent(kind: DailyEventKind): void {
    const today = localDayNumber();
    const event = todayEvent();
    if (event.kind !== kind) return;
    try {
      if (localStorage.getItem('yierbubu.eventDoneDay') === String(today)) return;
    } catch { /* ignore */ }
    eventProgress += 1;
    if (eventProgress < event.target) return;
    try { localStorage.setItem('yierbubu.eventDoneDay', String(today)); } catch { /* ignore */ }
    const doneLines: Record<DailyEventKind, string> = {
      headRuby: '头被摸得好舒服，小事件完成啦！+2 亲密度',
      feed: '吃饱喝足，小事件完成啦！+2 亲密度',
      catch: '摸鱼任务完成！+2 亲密度',
      boop: '被你戳到啦，小事件完成！+2 亲密度',
      keys: '50 下敲完啦，小事件完成！+2 亲密度',
    };
    speech.sayText(doneLines[event.kind], 3_200);
    spawnFloatText('小事件完成 +4 ♥');
    feelEmotion(5, false, 'event');
    for (let i = 0; i < 4; i += 1) window.setTimeout(spawnHeart, i * 80);
    if (tauri) {
      void tauri.core.invoke<PetProfile>('record_care', { todayDay: today, action: 'event' })
        .then((profile) => { applyProfile(profile); })
        .catch((error: unknown) => console.error('记录每日小事件失败', error));
    }
  }

  function maybeDailyFortune(): void {
    const today = localDayNumber();
    try {
      if (localStorage.getItem('yierbubu.fortuneDay') === String(today)) return;
      localStorage.setItem('yierbubu.fortuneDay', String(today));
    } catch { return; }
    const fortune = fortunes[today % fortunes.length];
    speech.sayText(`今日运势：${fortune.level} · ${fortune.text}`, 4_200);
  }

  function firstPendingTodo(): string | null {
    const today = localDayNumber();
    const todos = readStoredJson<TodoItem[]>('yierbubu.todos', []);
    return todos.find((item) => item.doneDay !== today)?.text ?? null;
  }

  function upcomingAnniversary(): string | null {
    const anniversaries = readStoredJson<AnniversaryItem[]>('yierbubu.anniversaries', []);
    for (const item of anniversaries) {
      const days = anniversaryDaysUntil(item.date);
      if (days === null || days > 7) continue;
      return days === 0 ? `今天是 ${item.name}` : `${item.name} 还有 ${days} 天`;
    }
    return null;
  }

  function announceTodoViaSpeech(): void {
    const today = localDayNumber();
    try {
      if (localStorage.getItem('yierbubu.todoShownDay') === String(today)) return;
    } catch { return; }
    const todo = firstPendingTodo();
    const anniv = upcomingAnniversary();
    const text = todo ? `今日待办：${todo}` : anniv ? `提醒一下：${anniv}` : null;
    if (!text) return;
    try { localStorage.setItem('yierbubu.todoShownDay', String(today)); } catch { /* ignore */ }
    speech.sayText(text, 3_600);
  }

  function triggerLunchNap(now: number): boolean {
    if (activeIdle !== null || idleExit || pendingSleep || isFocusActive() || characterSwitch
      || exitStartedAt !== null || isHidden()) return false;
    lastActivityAt = now;
    startIdle('sleep', now);
    speech.sayText(pickLine([
      '午休时间到～我先趴一会儿，你也眯一下吧',
      '12 点半啦，午休开始，呼…呼…',
      '午安～两点前都是午休时间哦',
      '午休模式启动，我先睡为敬～',
    ]), 3_200);
    render();
    scheduleIdleTick(now);
    scheduleMotion();
    return true;
  }

  function triggerOffworkTidy(now: number): boolean {
    if (offworkStartedAt !== null || exitStartedAt !== null || characterSwitch
      || entranceStartedAt !== null || idleExit) return false;
    if (activeIdle !== null) wakeFromIdle(true);
    offworkStartedAt = now;
    speech.sayText(pickLine([
      '七点啦，下班时间到！收拾收拾～',
      '19:00 到咯！关文档、收键盘，准备下班～',
      '到点下班！我先帮 {name} 把桌面收拾好',
    ]), 3_000);
    spawnFloatText('📦 收拾下班');
    render();
    scheduleMotion();
    window.clearTimeout(offworkTimer);
    offworkTimer = window.setTimeout(() => {
      offworkStartedAt = null;
      offworkTimer = undefined;
      saveTodayDiary();
      if (exitStartedAt === null && !isHidden() && speech.liveText() === null) {
        speech.sayText(pickLine(['收拾好啦，今天也辛苦啦～', '桌面干干净净，明天见！', '收工！明天也要一起加油哦']), 2_800);
      }
      scheduleMotion();
    }, offworkMs);
    return true;
  }

  function triggerAfternoonTea(now: number): boolean {
    if (activeIdle !== null || idleExit || pendingSleep || isFocusActive() || characterSwitch
      || exitStartedAt !== null || isHidden()) return false;
    lastActivityAt = now;
    startIdle('boba', now);
    speech.sayText(pickLine([
      '下午三点啦，来杯下午茶提提神吧～',
      '15:00 下午茶时间！我先嘬一口奶茶',
      '下午茶到～今天也辛苦啦，歇一小会儿',
    ]), 3_000);
    render();
    scheduleIdleTick(now);
    scheduleMotion();
    return true;
  }

  function triggerEveningStretch(now: number): boolean {
    if (activeIdle !== null || idleExit || pendingSleep || isFocusActive() || characterSwitch
      || exitStartedAt !== null || isHidden()) return false;
    lastActivityAt = now;
    startIdle('stretch', now);
    speech.sayText(pickLine([
      '晚上九点啦，起来伸个懒腰、喝口水吧～',
      '21:00 咯，活动一下肩颈，别一直坐着',
      '九点啦，站起来走走，眼睛也休息一下',
    ]), 3_200);
    spawnFloatText('💧 喝口水');
    render();
    scheduleIdleTick(now);
    scheduleMotion();
    return true;
  }

  function triggerBedtimeReminder(_now: number): boolean {
    if (activeIdle !== null || idleExit || pendingSleep || isFocusActive() || characterSwitch
      || exitStartedAt !== null || isHidden()) return false;
    speech.sayText(pickLine([
      '快 11 点啦，准备休息吧，别熬夜哦～',
      '23:00 咯，今天辛苦了，早点睡吧',
      '夜深了，再忙也要记得睡觉呀 {name}',
    ]), 3_200);
    spawnFloatText('🌙 该睡啦');
    spawnHeart();
    return true;
  }

  function triggerFestivalStory(nowDate: Date): void {
    const story = festivalStoryFor(nowDate);
    if (!story) return;
    const today = localDayNumber(nowDate);
    if (readStoredNumber('yierbubu.festivalDay', 0) === today) return;
    if (activeIdle !== null || idleExit || pendingSleep || offworkStartedAt !== null || isFocusActive()
      || speech.liveText() !== null) return;
    writeStoredNumber('yierbubu.festivalDay', today);
    speech.sayText(pickLine(story.lines), 3_600);
    spawnFloatText(story.float);
    for (let i = 0; i < 4; i += 1) window.setTimeout(spawnHeart, i * 100);
  }

  /** 时段小剧情：午休、下午茶、下班整理、晚间伸展、睡前提醒与节日小剧情；每个时段/节日每天只触发一次。 */
  function checkScheduleEvents(): void {
    if (isHidden() || exitStartedAt !== null || entranceStartedAt !== null || characterSwitch || isManualInteractionActive()) return;
    const nowDate = new Date();
    const today = localDayNumber(nowDate);
    if (today !== lastAmbienceDay) {
      lastAmbienceDay = today;
      populateAmbience(ambienceLayer, reducedMotion.matches, seasonalAmbienceEnabled);
    }
    if (syncAccessory()) scheduleMotion();
    const minutes = nowDate.getHours() * 60 + nowDate.getMinutes();
    // 午休 12:30–14:00
    const lunchStart = 12 * 60 + 30;
    const lunchRemind = 13 * 60 + 50;
    const lunchEnd = 14 * 60;
    if (minutes >= lunchStart && minutes < lunchEnd) {
      if (minutes < lunchRemind && readStoredNumber('yierbubu.lunchNapDay', 0) !== today && !isFocusActive()) {
        if (triggerLunchNap(performance.now())) writeStoredNumber('yierbubu.lunchNapDay', today);
      }
      if (minutes >= lunchRemind && readStoredNumber('yierbubu.lunchEndDay', 0) !== today
        && readStoredNumber('yierbubu.lunchNapDay', 0) === today) {
        writeStoredNumber('yierbubu.lunchEndDay', today);
        if (activeIdle?.kind === 'sleep') wakeFromIdle(true);
        speech.sayText(pickLine(['快两点啦，午休要结束了，准备开工吧～', '午休快结束咯，喝口水醒醒神']), 3_200);
      }
    } else if (minutes >= lunchEnd && readStoredNumber('yierbubu.lunchNapDay', 0) === today
      && readStoredNumber('yierbubu.lunchEndDay', 0) !== today) {
      writeStoredNumber('yierbubu.lunchEndDay', today);
      if (minutes < lunchEnd + 60) {
        if (activeIdle?.kind === 'sleep') wakeFromIdle(true);
        speech.sayText('午休结束啦，下午也要加油哦～', 3_000);
      }
    }
    // 19:00–19:30 下班整理桌面
    const offworkStart = 19 * 60;
    const offworkEnd = 19 * 60 + 30;
    if (minutes >= offworkStart && minutes < offworkEnd && readStoredNumber('yierbubu.offworkDay', 0) !== today) {
      if (triggerOffworkTidy(performance.now())) writeStoredNumber('yierbubu.offworkDay', today);
    }
    // 15:00–15:30 下午茶
    if (minutes >= 15 * 60 && minutes < 15 * 60 + 30 && readStoredNumber('yierbubu.teaBreakDay', 0) !== today) {
      if (triggerAfternoonTea(performance.now())) writeStoredNumber('yierbubu.teaBreakDay', today);
    }
    // 21:00–21:20 晚间伸展 / 喝水
    if (minutes >= 21 * 60 && minutes < 21 * 60 + 20 && readStoredNumber('yierbubu.stretchDay', 0) !== today) {
      if (triggerEveningStretch(performance.now())) writeStoredNumber('yierbubu.stretchDay', today);
    }
    // 23:00–23:30 睡前提醒
    if (minutes >= 23 * 60 && minutes < 23 * 60 + 30 && readStoredNumber('yierbubu.bedtimeDay', 0) !== today) {
      if (triggerBedtimeReminder(performance.now())) writeStoredNumber('yierbubu.bedtimeDay', today);
    }
    triggerFestivalStory(nowDate);
  }

  function completeFocusRound(): void {
    window.clearInterval(focusTimer);
    focusTimer = undefined;
    focusMode = null;
    statsDelta.focusSessions += 1;
    flushStats();
    speech.say('focusDone', { force: true, durationMs: 3_000 });
    feelEmotion(10, true, 'focus');
    spawnFloatText('专注完成 +10 ♥');
    playDing();
    for (let i = 0; i < 8; i += 1) window.setTimeout(spawnHeart, i * 90);
    focusTotal += 1;
    try { localStorage.setItem('yierbubu.focusTotal', String(focusTotal)); } catch { /* ignore */ }
    if (focusTotal >= badgeGoals.firstFocus) unlockBadge('firstFocus');
    if (focusTotal >= badgeGoals.focus10) unlockBadge('focus10');
    if (tauri) {
      void tauri.core.invoke<PetProfile>('record_care', { todayDay: localDayNumber(), action: 'focus' })
        .then((profile) => { applyProfile(profile); })
        .catch((error: unknown) => console.error('记录专注奖励失败', error));
    }
    focusRound += 1;
    const breakMinutes = focusRound % 4 === 0 ? 15 : 5;
    focusMode = 'break';
    focusUntil = Date.now() + breakMinutes * 60_000;
    speech.sayText(`${focusRound % 4 === 0 ? '长' : '短'}休息 ${breakMinutes} 分钟，起来动一动吧～`, 3_600);
    updateFocusBadge();
    focusTimer = window.setInterval(updateFocusBadge, 1000);
  }

  function completeBreak(): void {
    window.clearInterval(focusTimer);
    focusTimer = undefined;
    focusMode = null;
    focusUntil = 0;
    focusBadge.hidden = true;
    playDing();
    speech.sayText('休息结束，准备好就再开一轮专注吧', 3_000);
  }

  function updateFocusBadge(): void {
    if (focusMode === null || focusUntil <= 0) { focusBadge.hidden = true; return; }
    const remainingMs = focusUntil - Date.now();
    if (remainingMs <= 0) {
      if (focusMode === 'focus') completeFocusRound();
      else completeBreak();
      return;
    }
    const totalSeconds = Math.ceil(remainingMs / 1000);
    const mm = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
    const ss = String(totalSeconds % 60).padStart(2, '0');
    focusBadge.hidden = false;
    focusBadge.textContent = focusMode === 'focus' ? `🍅 专注 ${mm}:${ss}` : `☕ 休息 ${mm}:${ss}`;
  }

  function handleFocusState(state: { active: boolean; untilMs: number; minutes: number }): void {
    window.clearInterval(focusTimer);
    focusTimer = undefined;
    if (!state.active) {
      focusMode = null;
      focusUntil = 0;
      focusBadge.hidden = true;
      return;
    }
    focusMode = 'focus';
    focusUntil = state.untilMs;
    speech.focusMinutes = state.minutes;
    wakeFromIdle(true);
    speech.say('focusStart', { force: true, durationMs: 3_000 });
    updateFocusBadge();
    focusTimer = window.setInterval(updateFocusBadge, 1000);
  }

  function updateFishBadge(): void {
    const active = activeIdle?.kind === 'fishing' && exitStartedAt === null;
    fishBadge.hidden = !active;
    if (active) fishBadge.textContent = `今日鱼 ${fishToday}`;
  }

  function catchFish(auto: boolean): void {
    if (activeIdle?.kind !== 'fishing' || exitStartedAt !== null) return;
    const now = performance.now();
    statsDelta.fishCaught += 1;
    statsDelta.fishingMs += auto ? 1_000 : 0;
    fishToday += 1;
    bumpCombo(now);
    playKnockSound(auto);
    const species = pickFishSpecies();
    markFishCaught(species.id);
    feelEmotion(species.rare ? 2 : 1, false, 'fish');
    progressDailyEvent('catch');
    const catchLines: Record<string, readonly string[]> = {
      small: ['小鱼上钩啦！', '又一条小鱼，再来！', '嘿嘿，小鱼别跑'],
      goldfish: ['金鱼！亮闪闪的', '金鱼上钩啦，好漂亮', '哇，是金鱼！'],
      koi: ['稀有！锦鲤上钩啦！今天运气不错', '锦鲤！快许个愿', '居然是锦鲤，太幸运了'],
      puffer: ['稀有！河豚鼓起来了', '河豚！小心别被扎到', '河豚上钩啦，圆滚滚的'],
      night: ['夜猫鱼！只在深夜现身的神秘鱼', '哇，夜猫鱼上钩了，它好像还没睡醒', '夜猫鱼！今晚的熬夜勋章'],
      dawn: ['晨曦鱼！早起的人运气真好', '是晨曦鱼，鳞片像朝霞一样', '晨曦鱼上钩啦，早安！'],
    };
    const pool = catchLines[species.id] ?? [`${species.name}上钩啦！`];
    const partnerCatch = Math.random() < 0.22
      ? (character === '一二' ? `布布快看，我钓到${species.name}啦！` : `一二你看，我钓到${species.name}啦！`)
      : null;
    speech.sayText(partnerCatch ?? pool[Math.floor(Math.random() * pool.length)], 1_800);
    if (species.rare) {
      spawnFloatText(`稀有鱼！${species.name}`);
      for (let i = 0; i < 3; i += 1) window.setTimeout(spawnHeart, i * 90);
    }
    const fishCounts = readFishCounts();
    if (rareFishCount(fishCounts) >= badgeGoals.firstRare) unlockBadge('firstRare');
    if (minFishCount(fishCounts) >= badgeGoals.fishDex) unlockBadge('fishDex');
    if ((fishCounts.night ?? 0) >= badgeGoals.nightOwl) unlockBadge('nightOwl');
    if ((fishCounts.dawn ?? 0) >= badgeGoals.earlyBird) unlockBadge('earlyBird');
    updateFishBadge();
    if (tauri) {
      void tauri.core.invoke<PetProfile>('record_care', { todayDay: localDayNumber(), action: 'fishingCatch' })
        .then((profile) => { applyProfile(profile); maybeCompleteWish(); })
        .catch((error: unknown) => console.error('记录摸鱼失败', error));
    }
  }

  function boop(reason: 'boop' | 'ear'): void {
    const now = performance.now();
    recentBoops = recentBoops.filter((time) => now - time < 3_000);
    recentBoops.push(now);
    if (recentBoops.length >= 5) {
      recentBoops.length = 0;
      speech.sayText('别戳啦！再戳我要闹别扭了', 2_600);
      feelEmotion(-3, false, 'boop');
      applyEmotion('grumpy');
      window.setTimeout(() => updateEmotion(false), 1_600);
      return;
    }
    statsDelta.boops += 1;
    if (isFocusActive()) {
      speech.sayText(pickLine(['嘘…在专注呢', '嘘，先专心～', '在专注呢，等会儿再陪你玩', '小声点，别打扰专注', '专注中…不过被你戳一下心情变好了']), 2_200);
    } else {
      speech.say(reason, { force: true });
    }
    feelEmotion(2, false, 'boop');
    progressDailyEvent('boop');
    spawnHeart();
    if (tauri) {
      void tauri.core.invoke<PetProfile>('record_care', { todayDay: localDayNumber(), action: 'boop' })
        .then((profile) => { applyProfile(profile); })
        .catch((error: unknown) => console.error('记录互动失败', error));
    }
  }

  function clearRubPurr(): void {
    window.clearInterval(rubPurrTimer);
    rubPurrTimer = undefined;
  }

  /** 摸头过程持续反馈：每 1.3 秒冒一颗爱心，摸满约 2.6 秒开始呼噜。 */
  function startRubPurr(): void {
    clearRubPurr();
    rubPurrHearts = 0;
    rubPurred = false;
    rubPurrTimer = window.setInterval(() => {
      if (!headRubGesture) { clearRubPurr(); return; }
      rubPurrHearts += 1;
      spawnHeart();
      if (rubPurred || rubPurrHearts < 2) return;
      rubPurred = true;
      const lines = isFocusActive()
        ? ['（小声）呼噜呼噜…', '（悄悄眯起眼）再摸一会儿…', '（小声）呼噜…好舒服']
        : ['呼噜呼噜…', '呼噜呼噜…好舒服', '呜…眼睛都要眯起来了', '再摸一会儿嘛，好惬意'];
      speech.sayText(pickLine(lines), 2_600);
      feelEmotion(2, false, 'purr');
    }, 1_300);
  }

  function stopHeadRub(): boolean {
    if (!headRubGesture) return false;
    const { pointerId } = headRubGesture;
    headRubGesture = null;
    clearRubPurr();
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

  /** 松手结束摸头：只在这里给出松手回应；blur/hide 等被动的 stopHeadRub 不回应。 */
  function finishHeadRub(): boolean {
    if (!stopHeadRub()) return false;
    speech.sayText(pickLine(['摸头真舒服～', '头发要被你摸乱啦', '嘿嘿，谢谢你']), 2_400);
    spawnHeart();
    return true;
  }

  /** 松手结束捏脸：同样只在主动松开时回应。 */
  function finishCheekPinch(): boolean {
    if (!stopCheekPinch()) return false;
    speech.sayText(pickLine(['脸都被你捏红了', '松手啦～', '呼，弹性不错吧']), 2_400);
    spawnHeart();
    return true;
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

  // 中键回应独立于全局原生鼠标事件：桌面上 nativeMouse 为 true 时 window 监听会提前返回。
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 1 || event.pointerType !== 'mouse') return;
    if (!inputEnabled || exitStartedAt !== null || isManualInteractionActive()) return;
    event.preventDefault();
    respondMiddleClick();
  });

  if (!petWindow) canvas.addEventListener('pointerleave', () => canvas.classList.remove('head-rub-hover'));
  document.documentElement.addEventListener('pointerleave', () => { hoverHint.hidden = true; });

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || (event.ctrlKey && navigator.platform.startsWith('Mac')) || exitStartedAt !== null) return;
    if (!inputEnabled) {
      if (event.isPrimary) startPetDragging();
      return;
    }
    if (isManualInteractionActive()) {
      const manualPoint = scenePoint(event);
      // 手动摸鱼（菜单「去摸鱼」）期间仍允许点鱼，而不是被当成拖窗口。
      if (activeIdle?.kind === 'fishing' && event.isPrimary && event.pointerType === 'mouse' && isOnFish(manualPoint)) {
        cadence.input();
        resetMouseButtons();
        clearMouseClickEffects(80);
        catchFish(false);
        scheduleMotion();
        return;
      }
      if (event.isPrimary) startPetDragging();
      return;
    }
    const point = scenePoint(event);
    const key = fishingFrameVisible || characterSwitch || entranceStartedAt !== null
      ? undefined : keyAtPoint(point.x, point.y, workstation.devicesFacePet, workstation.keyboardLayout);
    if (!key) {
      if (event.isPrimary && event.pointerType === 'mouse' && !activeIdle && !idleExit && isOnCheek(point)) {
        cadence.input();
        canvas.setPointerCapture(event.pointerId);
        cheekPinchGesture = { pointerId: event.pointerId, start: point, offset: { x: 0, y: 0 } };
        cheekPinch.returning = false;
        resetPointer();
        resetMouseButtons();
        clearMouseClickEffects(80);
        canvas.classList.remove('head-rub-hover');
        canvas.classList.add('head-rubbing');
        status.textContent = `正在捏${character}的脸`;
        if (isFocusActive()) {
          speech.sayText(pickLine(['嘘…在专注呢，轻一点哦', '专注中…脸只能轻轻捏', '嘘，别把专注捏跑了']), 2_200);
        } else {
          speech.say('cheekPinch');
        }
        statsDelta.cheekPinches += 1;
        spawnHeart();
        updateSceneLabel();
        scheduleMotion();
      } else if (event.isPrimary && event.pointerType === 'mouse' && isOnFish(point)) {
        cadence.input();
        resetMouseButtons();
        clearMouseClickEffects(80);
        catchFish(false);
        scheduleMotion();
      } else if (event.isPrimary && event.pointerType === 'mouse' && isOnEar(point)) {
        cadence.input();
        resetMouseButtons();
        clearMouseClickEffects(80);
        boop('ear');
        scheduleMotion();
      } else if (event.isPrimary && event.pointerType === 'mouse' && isOnHead(point)) {
        const tapNow = performance.now();
        if (tapNow - lastHeadTapAt < 360) {
          lastHeadTapAt = -Infinity;
          resetMouseButtons();
          clearMouseClickEffects(80);
          boop('boop');
          scheduleMotion();
          updateSceneLabel();
          return;
        }
        lastHeadTapAt = tapNow;
        maybeDailyFortune();
        cadence.input();
        canvas.setPointerCapture(event.pointerId);
        headRubGesture = { pointerId: event.pointerId, start: point, offset: { x: 0, y: 0 } };
        resetPointer();
        resetMouseButtons();
        clearMouseClickEffects(80);
        canvas.classList.remove('head-rub-hover');
        canvas.classList.add('head-rubbing');
        status.textContent = `正在揉${character}的头`;
        if (isFocusActive()) {
          speech.sayText(pickLine(['嘘…在专注呢，摸摸头可以', '在专注呢，轻轻摸就好', '嘘，专注中…不过摸头很舒服']), 2_200);
        } else {
          speech.say('headRub');
        }
        startRubPurr();
        progressDailyEvent('headRuby');
        feelEmotion(2, false, 'headRub');
        statsDelta.headRubs += 1;
        lifetime.headRubs += 1;
        if (lifetime.headRubs >= badgeGoals.headRubMaster) unlockBadge('headRubMaster');
        spawnHeart();
        if (tauri) {
          void tauri.core.invoke<PetProfile>('record_care', { todayDay: localDayNumber(), action: 'headRub' })
            .then((profile) => { applyProfile(profile); maybeCompleteWish(); })
            .catch((error: unknown) => console.error('记录互动失败', error));
        }
        scheduleMotion();
      } else if (event.isPrimary) {
        resetMouseButtons();
        clearMouseClickEffects(80);
        startPetDragging();
      }
      return;
    }
    clearMouseClickEffects(80);
    canvas.setPointerCapture(event.pointerId);
    if (petWindow && event.isPrimary && event.pointerType === 'mouse') {
      pendingKeyTap = { pointerId: event.pointerId, start: { x: event.clientX, y: event.clientY }, key };
    } else {
      hold(`pointer:${event.pointerId}`, key);
    }
  });
  const endPointer = (event: PointerEvent) => {
    if (cheekPinchGesture?.pointerId === event.pointerId && finishCheekPinch()) scheduleMotion();
    if (headRubGesture?.pointerId === event.pointerId && finishHeadRub()) scheduleMotion();
    if (pendingKeyTap?.pointerId === event.pointerId) {
      finishKeyTap(event.type === 'pointerup' && event.button === 0 && !movedPastTap(event, pendingKeyTap.start));
    }
    release(`pointer:${event.pointerId}`);
    if (!nativeMouse && event.pointerType === 'mouse') {
      // 指针取消时不一定带有具体键号，结束整次握鼠动作。
      if (event.type === 'pointercancel') {
        resetPointer();
        resetMouseButtons();
        scheduleMotion();
        return;
      }
      const button = mouseButtonFromDom(event.button);
      if (button) setMouseButton(button, false);
    }
  };
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);
  window.addEventListener('pointerdown', (event) => {
    recordActivity();
    if (nativeMouse || event.pointerType !== 'mouse' || !inputEnabled || exitStartedAt !== null || isManualInteractionActive()) return;
    if (event.target instanceof Element && header.contains(event.target)) return;
    if (cheekPinchGesture || headRubGesture || pendingKeyTap || inputs.has(`pointer:${event.pointerId}`)) return;
    if (petWindow && event.button === 0 && event.target === canvas) return;
    const button = mouseButtonFromDom(event.button);
    if (!button) return;
    if (button === 'middle' && event.target === canvas) event.preventDefault();
    setMouseButton(button, true);
  });
  window.addEventListener('pointerup', recordActivity);
  window.addEventListener('wheel', (event) => {
    recordActivity();
    handleWheelEcho(event);
  }, { passive: true });
  canvas.addEventListener('lostpointercapture', (event) => {
    const isGesture = cheekPinchGesture?.pointerId === event.pointerId || headRubGesture?.pointerId === event.pointerId || pendingKeyTap?.pointerId === event.pointerId;
    if (!isGesture || (event.buttons & 1) === 0) endPointer(event);
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button !== 0) return;
    const cheekEnded = finishCheekPinch();
    const headEnded = finishHeadRub();
    if (cheekEnded || headEnded) scheduleMotion();
    if (pendingKeyTap) finishKeyTap(!movedPastTap(event, pendingKeyTap.start));
  });

  function clearInput(cancelGestures: boolean, resetNativeMouse: boolean): void {
    // 失焦或进入独占动作时清空输入来源，避免按键一直停在按下的状态。
    inputs.clear();
    motions.clear();
    typingStartedAt = -Infinity;
    lastKeyPressAt = -Infinity;
    sweat = null;
    clearTypingIdle();
    if (cancelGestures) {
      stopCheekPinch();
      stopHeadRub();
      finishKeyTap(false);
    }
    canvas.classList.remove('head-rub-hover');
    if (!nativeMouse || resetNativeMouse) {
      resetPointer();
      resetMouseButtons(true);
    }
  }

  function resetInput(cancelGestures = true, resetNativeMouse = false): void {
    clearInput(cancelGestures, resetNativeMouse);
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
      resetInput(true, true);
      clearKeyProjections();
      clearMouseClickEffects();
    });
    void petWindow.listen<PetPreferences>('pet-preferences', ({ payload }) => {
      setBaseOpacity(payload.opacity);
      speech.nickname = payload.nickname ?? '';
      speech.enabled = payload.bubbleEnabled !== false;
      speech.setBirthday(payload.birthday ?? '');
      speech.setTone(payload.tone ?? 'default');
      applyTheme(payload.theme);
      preferredAccessory = payload.accessory ?? 'none';
      seasonalAmbienceEnabled = payload.seasonalAmbience !== false;
      populateAmbience(ambienceLayer, reducedMotion.matches, seasonalAmbienceEnabled);
      syncAccessory();
      comboEnabled = payload.comboEnabled !== false;
      hourlyChime = payload.hourlyChime !== false;
      if (!comboEnabled) comboLayer.hidden = true;
      fishAuto = payload.fishAuto === true;
      fishSound = payload.fishSound !== false;
      if (payload.bubbleEnabled === false) speech.hide();
      scheduleMotion();
      if (workstation.devicesFacePet !== payload.devicesFacePet) {
        workstation.devicesFacePet = payload.devicesFacePet;
        const home = mouseHomeFor(workstation.keyboardLayout);
        mouse.x = 2 * home.x - mouse.x;
        mouse.y = 2 * home.y - mouse.y;
        finishKeyTap(false);
        clearKeyProjections();
        clearMouseClickEffects();
        if (left.target === 'mouse') left.from = null;
        else updateHand(left, null, 0);
        updateHand(right, null, 0);
        clearTypingIdle();
        scheduleMotion();
      }
      if (isKeyboardLayout(payload.keyboardLayout)) {
        setKeyboardLayout(payload.keyboardLayout);
      }
      setProjectionEnabled(payload.keyProjection);
      selectCharacter(payload.character);
      setRestPreferences(payload.restReminder);
    });
    void petWindow.listen<PassThroughCursor | null>('pet-pass-through-cursor', ({ payload }) => {
      passThroughCursor = payload;
      syncPassThroughHover(true);
    });
    void petWindow.listen<boolean>('pet-visible', ({ payload }) => {
      if (windowVisible === payload) return;
      windowVisible = payload;
      nativeReveal = false;
      syncVisibility();
    });
    if (adaptive) {
      // AppKit can expose the pet before WebKit delivers visibilitychange.
      // Bridge only that gap. An explicit hide always takes precedence.
      void petWindow.listen<boolean>('pet-exposed', ({ payload }) => {
        if (!windowVisible || !document.hidden || nativeReveal === payload) return;
        nativeReveal = payload;
        syncVisibility();
      });
    }
    void petWindow.listen<PetAction>('pet-input', ({ payload }) => {
      if (payload.kind === 'reset') nativeMouse = false;
      if (!inputEnabled || isHidden() || exitStartedAt !== null) return;
      if (payload.kind !== 'reset') recordActivity();
      // 摸鱼（包括菜单「去摸鱼」的手动摸鱼）遇到按键立即退出，再继续处理按键。
      if ((payload.kind === 'key' || payload.kind === 'backgroundKey') && payload.down
        && activeIdle?.kind === 'fishing') {
        wakeFromIdle(true);
      }
      if (isManualInteractionActive()) return;
      if (payload.kind === 'mouse') {
        nativeMouse = true;
        if (payload.cursor) gazeTarget = { x: Math.max(-5, Math.min(5, payload.cursor.x * 3.5)), y: Math.max(-4, Math.min(4, payload.cursor.y * 2.5)) };
        moveMouse(payload.dx, payload.dy);
      } else if (payload.kind === 'mouseButton') {
        nativeMouse = true;
        setMouseButton(payload.button, payload.down);
      } else if (payload.kind === 'reset') {
        resetInput(true, true);
      } else if (payload.kind === 'key' || payload.kind === 'backgroundKey') {
        if (payload.code.startsWith('Control')) {
          if (payload.down) heldModifiers.add('Control'); else heldModifiers.delete('Control');
        } else if (payload.code.startsWith('Meta')) {
          if (payload.down) heldModifiers.add('Meta'); else heldModifiers.delete('Meta');
        } else if (payload.code.startsWith('Alt')) {
          if (payload.down) heldModifiers.add('Alt'); else heldModifiers.delete('Alt');
        } else if (payload.down && (heldModifiers.has('Control') || heldModifiers.has('Meta'))) {
          handleShortcutEcho(payload.code);
        }
        const source = `background:${payload.code}`;
        if (!payload.down) {
          // 松开前可能已经把焦点切回桌宠。
          release(source);
        } else if (payload.kind === 'backgroundKey' || !document.hasFocus()) {
          const key = keyForCode(payload.code, workstation.keyboardLayout);
          if (key) hold(source, key, true);
        }
      }
    });
    void petWindow.listen<{ active: boolean; untilMs: number; minutes: number }>('pet-focus', ({ payload }) => {
      handleFocusState(payload);
    });
    void petWindow.listen('pet-start-fishing', () => {
      if (exitStartedAt !== null || characterSwitch) return;
      const now = performance.now();
      endEntrance(now);
      finishRestReminder(now);
      wakeFromIdle(true);
      lastActivityAt = now;
      startIdle('fishing', now, true);
      render();
      scheduleMotion();
    });
    void petWindow.listen<string>('pet-interact', ({ payload }) => {
      if (payload === 'tea' || payload === 'boba' || payload === 'noodle' || payload === 'drumstick') feedPet(payload);
      if (isShortIdle(payload)) triggerInteraction(payload);
      if (payload in DUO_ACTION_LABELS) triggerDuoAction(payload);
    });
    void petWindow.listen('pet-exit', () => {
      if (exitStartedAt !== null) return;
      windowVisible = true;
      endEntrance();
      finishRestReminder(performance.now());
      wakeFromIdle(true);
      stopCheekPinch(true);
      resetInput(true, true);
      clearKeyProjections();
      clearMouseClickEffects();
      characterSwitch = null;
      duoAction = null;
      switchHandoffPinged = false;
      exitStartedAt = performance.now();
      speech.say('quit', { force: true, durationMs: 2_400 });
      clearRestTimer();
      syncPassThroughHover();
      updateSceneLabel();
      scheduleMotion();
    });
    window.addEventListener('focus', () => resetInput(false));
  }
  let hiddenLayerTimer: number | undefined;
  function syncVisibility(): void {
    window.clearTimeout(hiddenLayerTimer);
    hiddenLayerTimer = undefined;
    if (isHidden()) {
      cancelMotion();
      if (restReminder) {
        const now = performance.now();
        beginIdleExit(now);
        idleExit = null;
        finishRestReminder(now);
      }
      clearRestTimer();
      window.clearTimeout(idleTimer);
      idleTimer = undefined;
      idleTimerAt = Infinity;
      window.clearTimeout(nativeFrameTimer);
      nativeFrameTimer = undefined;
      nativeFrameDirty = false;
      endEntrance();
      stopCheekPinch(true);
      resetInput(true, true);
      clearKeyProjections();
      clearMouseClickEffects();
      // WebKit may briefly occlude a window during a Space transition.
      // Drop scratch buffers immediately, but keep the released keyboard
      // warm through a short occlusion. Explicit hide always frees it.
      const transient = adaptive && windowVisible;
      releaseInteractionLayers(transient);
      if (transient) hiddenLayerTimer = window.setTimeout(releaseInteractionLayers, 3000);
      return;
    }
    armRestTimer(restDueAt);
    // updateIdleScene paints an active idle animation itself.
    if (!activeIdle || exitStartedAt !== null) render();
    updateIdleScene();
    if (characterSwitch || idleExit || pendingSleep || exitStartedAt !== null || duoAction !== null) scheduleMotion();
  }
  document.addEventListener('visibilitychange', () => {
    const alreadyShown = nativeReveal && !document.hidden;
    nativeReveal = false;
    if (!alreadyShown) syncVisibility();
  });
  // A display change can change backing pixels without resizing the CSS box.
  function watchPixelRatio(): void {
    const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    query.addEventListener('change', () => {
      watchPixelRatio();
      resizeCanvas();
    }, { once: true });
  }
  if (adaptive) watchPixelRatio();
  new ResizeObserver(resizeCanvas).observe(canvas);
  window.addEventListener('resize', resizeCanvas);
  if (!tauri) initEmotion();
  restartRestTimer(performance.now());
  window.setInterval(flushStats, 30_000);
  window.setInterval(decayEmotion, 60_000);
  window.setInterval(chatter, 60_000);
  window.setInterval(saveTodayDiary, 60_000);
  window.setInterval(checkScheduleEvents, 15_000);
  window.setInterval(() => {
    if (fishAuto && activeIdle?.kind === 'fishing' && exitStartedAt === null) catchFish(true);
    updateFishBadge();
  }, 1_000);
  window.addEventListener('pagehide', flushStats);
  window.addEventListener('pagehide', saveTodayDiary);
  window.addEventListener('pagehide', saveLifetime);
  updateSceneLabel();
  resizeCanvas();
  if (entranceStartedAt !== null) scheduleMotion();
  updateIdleScene();
}
