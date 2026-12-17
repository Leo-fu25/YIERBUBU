export interface LevelInfo {
  level: number;
  name: string;
  floor: number;
  next: number | null;
  nextName: string | null;
}

/** 每日通过互动最多获得的亲密度，避免一天刷满。 */
export const DAILY_INTIMACY_CAP = 20;

const levelTable = [
  { level: 1, name: '初识', floor: 0 },
  { level: 2, name: '熟悉', floor: 25 },
  { level: 3, name: '要好', floor: 50 },
  { level: 4, name: '亲密', floor: 75 },
  { level: 5, name: '形影不离', floor: 100 },
];

export function levelFor(intimacy: number): LevelInfo {
  const value = Math.max(0, Math.min(100, intimacy));
  let index = 0;
  for (let i = 0; i < levelTable.length; i += 1) {
    if (value >= levelTable[i].floor) index = i;
  }
  const current = levelTable[index];
  const next = levelTable[index + 1];
  return { ...current, next: next ? next.floor : null, nextName: next?.name ?? null };
}

export type AccessoryId = 'none' | 'hat' | 'scarf' | 'badge' | 'halo';

export interface AccessoryInfo {
  id: AccessoryId;
  name: string;
  level: number;
}

export const accessories: readonly AccessoryInfo[] = [
  { id: 'none', name: '不佩戴', level: 1 },
  { id: 'hat', name: '小黄帽', level: 2 },
  { id: 'scarf', name: '红领结', level: 3 },
  { id: 'badge', name: '星星徽章', level: 4 },
  { id: 'halo', name: '金色光环', level: 5 },
];

/** 用历史最高亲密度解锁，避免掉级回收配饰。 */
export function unlockedLevel(bestIntimacy: number, intimacy: number): number {
  return levelFor(Math.max(bestIntimacy || 0, intimacy)).level;
}
