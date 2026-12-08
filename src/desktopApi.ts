import type { Character } from './bearScene';

interface PetWindow {
  startDragging(): Promise<void>;
  listen<T>(event: string, callback: (event: { payload: T }) => void): Promise<() => void>;
}

export interface ThemeColors {
  yiFur: string;
  yiBlush: string;
  bubuFur: string;
  bubuBlush: string;
  yiKeycap: string;
  bubuKeycap: string;
  yiBeam: string;
  bubuBeam: string;
}

export interface PetPreferences {
  character: Character;
  scale: number;
  opacity: number;
  alwaysOnTop: boolean;
  keyProjection: boolean;
  devicesFacePet: boolean;
  /** 用户称呼，空字符串表示未设置。 */
  nickname: string;
  /** 气泡台词开关。 */
  bubbleEnabled: boolean;
  /** 生日 MM-DD，空字符串表示未设置。 */
  birthday: string;
  /** 自定义配色。 */
  theme: ThemeColors;
  /** 连击特效开关。 */
  comboEnabled: boolean;
  /** 整点提醒开关。 */
  hourlyChime: boolean;
  /** 当前佩戴的配饰 id：none/hat/scarf/badge/halo。 */
  accessory: string;
  /** 摸鱼敲击音效开关。 */
  fishSound: boolean;
  /** 自动敲击开关。 */
  fishAuto: boolean;
  /** 语气包：default / roast / gentle / tsundere。 */
  tone: string;
}

export type WishKind = 'headRubs' | 'feed' | 'fishing' | 'keys';

/** 陪伴记忆档案：日序为本地日历日（自 epoch 起的天数）。 */
export interface PetProfile {
  firstSeenDay: number | null;
  lastSeenDay: number | null;
  daysUsed: number;
  intimacy: number;
  lastFedDay: number | null;
  feedStreak: number;
  feedsToday: number;
  totalFeeds: number;
  careDay: number | null;
  rubPointsToday: number;
  fishPointsToday: number;
  checkinStreak: number;
  bestStreak: number;
  wishDay: number | null;
  wishKind: WishKind | null;
  wishDone: boolean;
  bestIntimacy: number;
}

export interface PetCounters {
  keys: number;
  headRubs: number;
  cheekPinches: number;
  boops: number;
  feeds: number;
  fishingSessions: number;
  fishingMs: number;
  fishCaught: number;
}

export interface PetStats {
  day: number | null;
  today: PetCounters;
  total: PetCounters;
}

export type PreferenceChange =
  | {
      [Name in keyof PetPreferences]: { kind: Name; value: PetPreferences[Name] };
    }[keyof PetPreferences]
  | { kind: 'autostart' | 'overFullscreen'; value: boolean };

export interface PetSettings {
  preferences: PetPreferences;
  inputEnabled: boolean;
  autostart: boolean;
  profile?: PetProfile;
  stats?: PetStats;
  startFishing?: boolean;
  gameMode?: boolean;
  macosInput?: MacosInputStatus;
  overFullscreen?: boolean;
}

export type MacosInputStatus = 'running' | 'paused' | 'needsPermission' | 'unavailable' | 'unsupported';

declare global {
  interface Window {
    __TAURI__?: {
      window: { getCurrentWindow(): PetWindow };
      core: { invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> };
    };
  }
}

export const tauri = window.__TAURI__;
