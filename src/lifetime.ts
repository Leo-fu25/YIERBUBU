/** 终身统计（成就进度用）的读写与容错，桌宠与设置页共用。 */

export interface LifetimeStats {
  keys: number;
  headRubs: number;
  feeds: number;
  switches: number;
  bestCombo: number;
}

export type LifetimeKey = keyof LifetimeStats;

const STORAGE_KEY = 'yierbubu.lifetime';

export function zeroLifetime(): LifetimeStats {
  return { keys: 0, headRubs: 0, feeds: 0, switches: 0, bestCombo: 0 };
}

export function normalizeLifetime(value: unknown): LifetimeStats | null {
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

export function readLifetime(): LifetimeStats | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeLifetime(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function writeLifetime(stats: LifetimeStats): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch { /* ignore */ }
}
