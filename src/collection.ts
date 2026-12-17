/** 成就、鱼类等收藏定义的共享数据源：桌宠与设置页共用，避免两处各写一份。 */

export interface StageToast {
  icon: string;
  name: string;
  desc: string;
}

export type BadgeId = 'firstFocus' | 'focus10' | 'firstRare' | 'fishDex' | 'combo100' | 'streak7' | 'level5' | 'feeds50';

// 徽章 id 沿用旧版命名（避免丢失已有解锁记录），解锁门槛见 main.ts 对应判定与下方说明。
export const badgeDefs: Record<BadgeId, StageToast> = {
  firstFocus: { icon: '🍅', name: '专注入门', desc: '累计完成 3 个番茄钟' },
  focus10: { icon: '🎯', name: '专注达人', desc: '累计完成 25 个番茄钟' },
  firstRare: { icon: '🌟', name: '稀有鱼猎人', desc: '累计钓到 5 条稀有鱼' },
  fishDex: { icon: '🐟', name: '鱼类图鉴', desc: '集齐全部鱼类且每种至少 2 条' },
  combo100: { icon: '⚡', name: '手速传说', desc: '达成 150 连击' },
  streak7: { icon: '📅', name: '半月之约', desc: '连续陪伴 14 天' },
  level5: { icon: '💞', name: '形影不离', desc: '亲密度达到 100' },
  feeds50: { icon: '🍹', name: '投喂达人', desc: '累计投喂 100 次' },
};

export const badgeOrder: readonly BadgeId[] = [
  'firstFocus', 'focus10', 'firstRare', 'fishDex', 'combo100', 'streak7', 'level5', 'feeds50',
];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
}

export function readUnlockedBadges(): BadgeId[] {
  const stored = readJson<unknown>('yierbubu.badges', []);
  if (!Array.isArray(stored)) return [];
  return stored.filter((id): id is BadgeId => typeof id === 'string' && id in badgeDefs);
}

/** 成就解锁日期（日序号），旧版本解锁的没有记录时返回空对象。 */
export function readBadgeDates(): Partial<Record<BadgeId, number>> {
  const stored = readJson<unknown>('yierbubu.badgeDates', {});
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};
  const result: Partial<Record<BadgeId, number>> = {};
  for (const [id, day] of Object.entries(stored as Record<string, unknown>)) {
    if (id in badgeDefs && typeof day === 'number' && Number.isFinite(day)) result[id as BadgeId] = day;
  }
  return result;
}

export interface FishSpecies {
  id: string;
  name: string;
  weight: number;
  rare: boolean;
  /** 限定时段出现的小时区间 [start, end)，支持跨午夜（如 [22, 5]）。不填表示全天可用。 */
  hours?: readonly [number, number];
}

/** 列表尾部追加限时鱼种，保持前 4 种的位序不变以兼容旧图鉴掩码。 */
export const fishSpecies: readonly FishSpecies[] = [
  { id: 'small', name: '小鱼', weight: 70, rare: false },
  { id: 'goldfish', name: '金鱼', weight: 15, rare: true },
  { id: 'koi', name: '锦鲤', weight: 10, rare: true },
  { id: 'puffer', name: '河豚', weight: 5, rare: true },
  { id: 'night', name: '夜猫鱼', weight: 7, rare: true, hours: [22, 5] },
  { id: 'dawn', name: '晨曦鱼', weight: 7, rare: true, hours: [5, 9] },
];

/** 某种鱼在当前时刻是否会出现。 */
export function fishAvailableAt(species: FishSpecies, hour: number): boolean {
  if (!species.hours) return true;
  const [start, end] = species.hours;
  return start <= end ? hour >= start && hour < end : hour >= start || hour < end;
}

export function fishScheduleHint(species: FishSpecies): string | null {
  if (!species.hours) return null;
  const [start, end] = species.hours;
  return `${String(start).padStart(2, '0')}:00–${String(end).padStart(2, '0')}:00 出现`;
}

export function fishDexMask(): number {
  try {
    return Number(localStorage.getItem('yierbubu.fishDex') ?? 0) || 0;
  } catch {
    return 0;
  }
}

export function readFishCounts(): Record<string, number> {
  const stored = readJson<Record<string, unknown>>('yierbubu.fishCounts', {});
  const counts: Record<string, number> = {};
  if (!stored || typeof stored !== 'object') return counts;
  for (const species of fishSpecies) {
    counts[species.id] = Math.max(0, Math.floor(Number(stored[species.id]) || 0));
  }
  return counts;
}
