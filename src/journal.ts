/** 陪伴日记与记忆时间线的存储格式（桌宠写入，设置页读取）。 */

export interface DiaryEntry {
  day: number;
  text: string;
  updatedAt: number;
}

export interface TimelineEvent {
  day: number;
  icon: string;
  text: string;
}

export const diaryStorageKey = 'yierbubu.diary';
export const timelineStorageKey = 'yierbubu.timeline';
