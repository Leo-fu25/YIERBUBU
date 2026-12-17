/** 成就、鱼类等收藏定义的共享数据源：桌宠与设置页共用，避免两处各写一份。 */
import { MAX_INTIMACY } from './levels';

export interface StageToast {
  icon: string;
  name: string;
  desc: string;
}

export type BadgeId =
  | 'firstFocus' | 'focus10' | 'firstRare' | 'fishDex' | 'nightOwl' | 'earlyBird'
  | 'combo100' | 'highFiveDuo' | 'feeds50' | 'headRubMaster' | 'keyboardWarrior'
  | 'streak7' | 'streak30' | 'level5';

/** 各成就目标值；真实解锁判定在 main.ts，徽章墙进度显示在 settings.ts。 */
export const badgeGoals = {
  firstFocus: 5,
  focus10: 40,
  firstRare: 10,
  fishDex: 2,
  nightOwl: 3,
  earlyBird: 3,
  combo100: 200,
  highFiveDuo: 20,
  feeds50: 150,
  headRubMaster: 500,
  keyboardWarrior: 100_000,
  streak7: 14,
  streak30: 30,
  level5: MAX_INTIMACY,
} as const;

// 徽章 id 沿用旧版命名（避免丢失已有解锁记录），门槛见 badgeGoals。
export const badgeDefs: Record<BadgeId, StageToast> = {
  firstFocus: { icon: '🍅', name: '专注入门', desc: '累计完成 5 个番茄钟' },
  focus10: { icon: '🎯', name: '专注大师', desc: '累计完成 40 个番茄钟' },
  firstRare: { icon: '🌟', name: '稀有鱼猎人', desc: '累计钓到 10 条稀有鱼' },
  fishDex: { icon: '🐟', name: '鱼类图鉴', desc: '集齐全部 6 种鱼且每种至少 2 条' },
  nightOwl: { icon: '🦉', name: '夜猫子', desc: '钓到 3 条夜猫鱼（22:00–05:00）' },
  earlyBird: { icon: '🌅', name: '早起鸟', desc: '钓到 3 条晨曦鱼（05:00–09:00）' },
  combo100: { icon: '⚡', name: '手速传说', desc: '达成 200 连击' },
  highFiveDuo: { icon: '🤝', name: '黄金搭档', desc: '触发换班击掌 20 次' },
  feeds50: { icon: '🍹', name: '投喂达人', desc: '累计投喂 150 次' },
  headRubMaster: { icon: '✋', name: '摸头宗师', desc: '累计摸头 500 次' },
  keyboardWarrior: { icon: '⌨️', name: '键盘战神', desc: '累计敲键 100,000 下' },
  streak7: { icon: '📅', name: '半月之约', desc: '连续陪伴 14 天' },
  streak30: { icon: '🗓️', name: '月度守约', desc: '连续陪伴 30 天' },
  level5: { icon: '💞', name: '形影不离', desc: '亲密度达到 1000（Lv.10）' },
};

export const badgeOrder: readonly BadgeId[] = [
  'firstFocus', 'focus10', 'firstRare', 'fishDex', 'nightOwl', 'earlyBird',
  'combo100', 'highFiveDuo', 'feeds50', 'headRubMaster', 'keyboardWarrior',
  'streak7', 'streak30', 'level5',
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

/** 已钓到的稀有鱼总数（金鱼 / 锦鲤 / 河豚 / 夜猫鱼 / 晨曦鱼）。 */
export function rareFishCount(counts: Record<string, number>): number {
  return fishSpecies.reduce((sum, species) => (species.rare ? sum + (counts[species.id] ?? 0) : sum), 0);
}

/** 图鉴里最少的某个鱼种数量，用于“每种至少 N 条”的进度。 */
export function minFishCount(counts: Record<string, number>): number {
  return fishSpecies.reduce((min, species) => Math.min(min, counts[species.id] ?? 0), Infinity);
}
