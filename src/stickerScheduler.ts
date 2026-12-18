/** 挂机空闲时随机冒出一二布布表情动图的调度逻辑（纯计算，便于维护与检查边界）。 */

/** 距上次真实键鼠操作至少这么久，才允许随机冒出表情。 */
export const IDLE_STICKER_GAP_MS = 12_000;
const FIRST_MIN_MS = 25_000;
const FIRST_MAX_MS = 45_000;
const INTERVAL_MIN_MS = 20_000;
const INTERVAL_MAX_MS = 40_000;

export interface StickerSchedulerState {
  /** 下一次允许出现的时间点（performance.now() 时间轴）。 */
  nextAt: number;
  /** 上一次随机播放的动作 id，用于避免连续重复。 */
  lastId: string | null;
}

export function createStickerScheduler(now: number, random: () => number = Math.random): StickerSchedulerState {
  return {
    nextAt: now + FIRST_MIN_MS + random() * (FIRST_MAX_MS - FIRST_MIN_MS),
    lastId: null,
  };
}

/** 返回 idle 定时器还需要等待多久才能轮到表情（Infinity 表示当前被专注/睡眠等状态暂停）。 */
export function nextStickerWaitMs(
  state: StickerSchedulerState,
  now: number,
  lastActivityAt: number,
  suspended: boolean,
): number {
  if (suspended) return Infinity;
  return Math.max(state.nextAt, lastActivityAt + IDLE_STICKER_GAP_MS) - now;
}

/** 当前是否满足挂机随机表情的触发时机。 */
export function isIdleStickerDue(
  state: StickerSchedulerState,
  now: number,
  lastActivityAt: number,
  eligible: boolean,
): boolean {
  return eligible && now >= state.nextAt && now - lastActivityAt >= IDLE_STICKER_GAP_MS;
}

/** 选定下一个表情并推进下一次触发时间。 */
export function pickIdleSticker(
  state: StickerSchedulerState,
  now: number,
  ids: readonly string[],
  random: () => number = Math.random,
): string | null {
  if (ids.length === 0) return null;
  const pool = state.lastId === null ? ids : ids.filter(id => id !== state.lastId);
  const candidates = pool.length > 0 ? pool : ids;
  const id = candidates[Math.floor(random() * candidates.length)] ?? ids[0];
  state.lastId = id;
  state.nextAt = now + INTERVAL_MIN_MS + random() * (INTERVAL_MAX_MS - INTERVAL_MIN_MS);
  return id;
}
