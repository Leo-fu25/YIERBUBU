export type MoodState = 'grumpy' | 'lonely' | 'normal' | 'happy' | 'excited';

export const MOOD_MIN = -4;
export const MOOD_MAX = 8;

interface MoodRange {
  id: MoodState;
  label: string;
  min: number;
}

/** 心情分区间（−4 ~ 8）：桌宠表情、台词语气与设置页显示共用这一份定义。 */
export const moodRanges: readonly MoodRange[] = [
  { id: 'grumpy', label: '闹别扭', min: -4 },
  { id: 'lonely', label: '有点孤单', min: -2 },
  { id: 'normal', label: '平静', min: 0 },
  { id: 'happy', label: '开心', min: 3 },
  { id: 'excited', label: '超开心', min: 6 },
];

export function clampMoodScore(score: number): number {
  return Math.max(MOOD_MIN, Math.min(MOOD_MAX, Math.round(score)));
}

export function moodForScore(score: number): MoodState {
  const value = clampMoodScore(score);
  let state: MoodState = 'grumpy';
  for (const range of moodRanges) {
    if (value >= range.min) state = range.id;
  }
  return state;
}

export function moodLabel(state: MoodState): string {
  return moodRanges.find((range) => range.id === state)?.label ?? '平静';
}

export interface MoodMeter {
  state: MoodState;
  label: string;
  score: number;
  /** 在 −4 ~ 8 整条心情刻度上的位置（0–100）。 */
  percent: number;
  nextLabel: string | null;
  toNext: number;
}

/** 设置页「心情」进度条所需的数据。 */
export function moodMeter(score: number): MoodMeter {
  const value = clampMoodScore(score);
  let index = 0;
  for (let i = 0; i < moodRanges.length; i += 1) {
    if (value >= moodRanges[i].min) index = i;
  }
  const current = moodRanges[index];
  const next = moodRanges[index + 1];
  return {
    state: current.id,
    label: current.label,
    score: value,
    percent: Math.round(((value - MOOD_MIN) / (MOOD_MAX - MOOD_MIN)) * 100),
    nextLabel: next?.label ?? null,
    toNext: next ? Math.max(0, next.min - value) : 0,
  };
}
