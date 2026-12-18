export type MoodState = 'grumpy' | 'lonely' | 'normal' | 'happy' | 'excited';

export const MOOD_MIN = 0;
export const MOOD_MAX = 100;
/** 每天通过互动最多增加的心情值（互动加成），避免几次互动就冲到超开心。 */
export const MOOD_DAILY_GAIN_CAP = 30;

export interface MoodBand {
  id: string;
  label: string;
  min: number;
  /** 对应桌宠表情状态（6 档心情映射到 5 种表情）。 */
  state: MoodState;
}

/** 心情档位（0–100）：比 5 档表情更细，用来记录“还不错/愉快”等中间状态。 */
export const moodBands: readonly MoodBand[] = [
  { id: 'grumpy', label: '闹别扭', min: 0, state: 'grumpy' },
  { id: 'down', label: '有点低落', min: 15, state: 'lonely' },
  { id: 'calm', label: '平静', min: 30, state: 'normal' },
  { id: 'cheerful', label: '愉快', min: 50, state: 'normal' },
  { id: 'happy', label: '开心', min: 70, state: 'happy' },
  { id: 'excited', label: '超开心', min: 85, state: 'excited' },
];

export function clampMoodScore(score: number): number {
  return Math.max(MOOD_MIN, Math.min(MOOD_MAX, Math.round(score)));
}

export function moodBandForScore(score: number): MoodBand {
  const value = clampMoodScore(score);
  let band = moodBands[0];
  for (const candidate of moodBands) {
    if (value >= candidate.min) band = candidate;
  }
  return band;
}

export function moodForScore(score: number): MoodState {
  return moodBandForScore(score).state;
}

export function moodLabel(state: MoodState): string {
  return moodBands.find((band) => band.state === state)?.label ?? '平静';
}

export interface MoodMeter {
  state: MoodState;
  bandId: string;
  label: string;
  score: number;
  /** 在 0–100 整条心情刻度上的位置。 */
  percent: number;
  baseline: number | null;
  todayGain: number;
  nextLabel: string | null;
  toNext: number;
}

/** 设置页「心情」进度条所需的数据。 */
export function moodMeter(score: number, baseline: number | null = null, todayGain = 0): MoodMeter {
  const value = clampMoodScore(score);
  let index = 0;
  for (let i = 0; i < moodBands.length; i += 1) {
    if (value >= moodBands[i].min) index = i;
  }
  const current = moodBands[index];
  const next = moodBands[index + 1];
  return {
    state: current.state,
    bandId: current.id,
    label: current.label,
    score: value,
    percent: value,
    baseline,
    todayGain: Math.max(0, Math.round(todayGain)),
    nextLabel: next?.label ?? null,
    toNext: next ? Math.max(0, next.min - value) : 0,
  };
}

/** 持久化的心情数据（v2 为 0–100 新刻度；兼容旧版 -4~8 的 score 字段）。 */
export interface StoredMood {
  version: number;
  mood: number;
  baseline: number | null;
  todayGain: number;
  gainDay: number | null;
  absencePenalty: number;
  lastTouch: number | null;
}

export function parseStoredMood(raw: string | null): StoredMood | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const lastTouch = typeof data.lastTouch === 'number' && Number.isFinite(data.lastTouch) ? data.lastTouch : null;
    if (typeof data.mood === 'number' && Number.isFinite(data.mood)) {
      return {
        version: 2,
        mood: clampMoodScore(data.mood),
        baseline: typeof data.baseline === 'number' && Number.isFinite(data.baseline) ? Math.round(data.baseline) : null,
        todayGain: Math.max(0, Math.floor(Number(data.todayGain) || 0)),
        gainDay: typeof data.gainDay === 'number' && Number.isFinite(data.gainDay) ? data.gainDay : null,
        absencePenalty: Math.max(-14, Math.min(0, Math.round(Number(data.absencePenalty) || 0))),
        lastTouch,
      };
    }
    if (typeof data.score === 'number' && Number.isFinite(data.score)) {
      // 旧版 -4~8 映射到 0~100：0 → 33（平静），8 → 100，-4 → 0。
      const legacy = Math.max(-4, Math.min(8, data.score));
      return {
        version: 1,
        mood: clampMoodScore(Math.round(((legacy + 4) / 12) * 100)),
        baseline: null,
        todayGain: 0,
        gainDay: null,
        absencePenalty: 0,
        lastTouch,
      };
    }
  } catch { /* ignore */ }
  return null;
}

/** 常态基线的纯计算：等级、今日是否被照顾、连续陪伴、作息和久别惩罚。 */
export interface MoodBaselineInput {
  level: number;
  fedToday: boolean;
  touchedToday: boolean;
  checkinStreak: number;
  hour: number;
  absencePenalty: number;
}

export function moodBaselineFor(input: MoodBaselineInput): number {
  let base = 38;
  base += Math.min(12, Math.round((input.level - 1) * 1.3));
  if (input.fedToday) base += 4;
  if (input.touchedToday) base += 3;
  if (input.checkinStreak >= 2) base += Math.min(5, input.checkinStreak);
  if (input.hour >= 23 || input.hour < 5) base -= 4;
  base += input.absencePenalty;
  return Math.max(0, Math.min(100, Math.round(base)));
}

/** 同一类互动 20 分钟内递减 + 每日互动加成封顶后的实际增量。 */
export function moodGainFor(points: number, recentSameActionCount: number, todayGain: number): number {
  const factor = 1 / (1 + 0.55 * recentSameActionCount);
  const raw = Math.max(1, Math.round(points * factor));
  return Math.min(raw, Math.max(0, MOOD_DAILY_GAIN_CAP - todayGain));
}

/** 久别重逢按离开小时数施加的低落惩罚（最多 -14）。 */
export function absencePenaltyForHours(hoursAway: number): number {
  if (hoursAway >= 72) return -14;
  if (hoursAway >= 24) return -9;
  if (hoursAway >= 12) return -4;
  return 0;
}

export interface MoodDriftInput {
  score: number;
  baseline: number;
  elapsedMinutes: number;
  minutesSinceInteraction: number;
  dropMinutes: number;
  recoverMinutes: number;
}

export interface MoodDriftResult {
  score: number;
  dropMinutes: number;
  recoverMinutes: number;
  changed: boolean;
}

/** 心情向常态基线靠拢：高于基线时每 10 分钟回落，低于基线时每 20 分钟恢复 1 点。 */
export function applyMoodDrift(input: MoodDriftInput): MoodDriftResult {
  let score = clampMoodScore(input.score);
  const baseline = clampMoodScore(input.baseline);
  let dropMinutes = input.dropMinutes;
  let recoverMinutes = input.recoverMinutes;
  let changed = false;
  if (input.score > baseline) {
    if (input.minutesSinceInteraction >= 10) {
      dropMinutes += input.elapsedMinutes;
      while (dropMinutes >= 10 && score > baseline) {
        dropMinutes -= 10;
        const drop = Math.max(1, Math.ceil((score - baseline) / 12));
        score = clampMoodScore(score - drop);
        changed = true;
      }
    } else {
      dropMinutes = 0;
    }
  } else {
    dropMinutes = 0;
  }
  if (score < baseline) {
    recoverMinutes += input.elapsedMinutes;
    while (recoverMinutes >= 20 && score < baseline) {
      recoverMinutes -= 20;
      score = clampMoodScore(Math.min(baseline, score + 1));
      changed = true;
    }
  } else {
    recoverMinutes = 0;
  }
  return { score, dropMinutes, recoverMinutes, changed };
}
