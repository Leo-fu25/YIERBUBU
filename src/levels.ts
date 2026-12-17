export interface LevelInfo {
  level: number;
  name: string;
  floor: number;
  next: number | null;
  nextName: string | null;
}

/** 亲密度的完整刻度（Lv.1–Lv.10）。 */
export const MAX_INTIMACY = 1000;

/** 每日通过互动最多获得的亲密度，避免一天刷满。 */
export const DAILY_INTIMACY_CAP = 40;

const levelTable = [
  { level: 1, name: '初识', floor: 0 },
  { level: 2, name: '熟悉', floor: 30 },
  { level: 3, name: '投缘', floor: 80 },
  { level: 4, name: '要好', floor: 150 },
  { level: 5, name: '默契', floor: 250 },
  { level: 6, name: '信赖', floor: 380 },
  { level: 7, name: '亲密', floor: 530 },
  { level: 8, name: '羁绊', floor: 700 },
  { level: 9, name: '相守', floor: 850 },
  { level: 10, name: '形影不离', floor: 1000 },
];

export function levelFor(intimacy: number): LevelInfo {
  const value = Math.max(0, Math.min(MAX_INTIMACY, intimacy));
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
  { id: 'hat', name: '小黄帽', level: 3 },
  { id: 'scarf', name: '红领结', level: 5 },
  { id: 'badge', name: '星星徽章', level: 7 },
  { id: 'halo', name: '金色光环', level: 10 },
];

/** 用历史最高亲密度解锁，避免掉级回收配饰。 */
export function unlockedLevel(bestIntimacy: number, intimacy: number): number {
  return levelFor(Math.max(bestIntimacy || 0, intimacy)).level;
}
