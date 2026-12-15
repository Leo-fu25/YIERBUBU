export interface LevelInfo {
  level: number;
  name: string;
  floor: number;
  next: number | null;
}

const levelTable = [
  { level: 1, name: '初识', floor: 0 },
  { level: 2, name: '熟悉', floor: 20 },
  { level: 3, name: '要好', floor: 40 },
  { level: 4, name: '亲密', floor: 60 },
  { level: 5, name: '形影不离', floor: 80 },
];

export function levelFor(intimacy: number): LevelInfo {
  const value = Math.max(0, Math.min(100, intimacy));
  let current = levelTable[0];
  for (const entry of levelTable) {
    if (value >= entry.floor) current = entry;
  }
  const next = levelTable.find((entry) => entry.floor > value);
  return { ...current, next: next ? next.floor : null };
}

export type AccessoryId = 'none' | 'hat' | 'scarf' | 'badge' | 'halo' | 'glasses' | 'santa' | 'birthday';

export interface AccessoryInfo {
  id: AccessoryId;
  name: string;
  level: number;
  /** 节日限定：christmas=12 月，birthday=用户生日当天。 */
  festival?: 'christmas' | 'birthday';
}

export const accessories: readonly AccessoryInfo[] = [
  { id: 'none', name: '不佩戴', level: 1 },
  { id: 'hat', name: '小黄帽', level: 2 },
  { id: 'scarf', name: '红领结', level: 3 },
  { id: 'badge', name: '星星徽章', level: 4 },
  { id: 'halo', name: '金色光环', level: 5 },
  { id: 'glasses', name: '圆框眼镜', level: 1 },
  { id: 'santa', name: '圣诞帽', level: 1, festival: 'christmas' },
  { id: 'birthday', name: '生日帽', level: 1, festival: 'birthday' },
];

/** 用历史最高亲密度解锁，避免掉级回收配饰。 */
export function unlockedLevel(bestIntimacy: number, intimacy: number): number {
  return levelFor(Math.max(bestIntimacy || 0, intimacy)).level;
}
