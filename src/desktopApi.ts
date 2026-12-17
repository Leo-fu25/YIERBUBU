import type { Character } from './bearScene';
import type { KeyboardLayout } from './keyboard';

interface PetWindow {
  listen<T>(event: string, callback: (event: { payload: T }) => void): Promise<() => void>;
}

export type UpdateMode = 'manual' | 'auto';

export interface RestReminderPreferences {
  enabled: boolean;
  minutes: number;
  condition: 'noFishing' | 'interval';
}

export const defaultRestReminder: Readonly<RestReminderPreferences> = {
  enabled: false,
  minutes: 30,
  condition: 'noFishing',
};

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
  keyboardLayout: KeyboardLayout;
  updateMode: UpdateMode;
  restReminder: RestReminderPreferences;
  nickname: string;
  bubbleEnabled: boolean;
  birthday: string;
  theme: ThemeColors;
  comboEnabled: boolean;
  hourlyChime: boolean;
  accessory: string;
  fishSound: boolean;
  fishAuto: boolean;
  tone: string;
  seasonalAmbience: boolean;
}

export type WishKind = 'headRubs' | 'feed' | 'fishing' | 'keys';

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
  bestIntimacy: number;
  /** 今日通过互动获得的有效亲密度（每日上限见 levels.ts DAILY_INTIMACY_CAP）。 */
  intimacyEarnedToday: number;
  wishDay: number | null;
  wishKind: WishKind | null;
  wishDone: boolean;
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
  focusSessions: number;
}

export interface DayCounters {
  day: number;
  counters: PetCounters;
}

export interface PetStats {
  day: number | null;
  today: PetCounters;
  total: PetCounters;
  history?: DayCounters[];
}

export type PreferenceChange =
  | {
      [Name in keyof PetPreferences]: { kind: Name; value: PetPreferences[Name] };
    }[keyof PetPreferences]
  | { kind: 'overFullscreen'; value: boolean };

export interface AutostartState {
  enabled: boolean;
  gameMode?: boolean;
}

export interface PassThroughCursor {
  x: number;
  y: number;
}

export interface PetSettings {
  appVersion: string;
  preferences: PetPreferences;
  inputEnabled: boolean;
  autostart: boolean;
  profile?: PetProfile;
  stats?: PetStats;
  autostartGameMode?: boolean;
  passThroughCursor?: PassThroughCursor | null;
  gameMode?: boolean;
  macosInput?: MacosInputStatus;
  lowPowerMode?: boolean;
  overFullscreen?: boolean;
  linuxInput?: LinuxInputStatus;
}

export type ManualCheckResult =
  | { status: 'upToDate' }
  | { status: 'available'; version: string }
  | { status: 'failed'; message: string };

export type UpdatePhase = 'available' | 'downloading' | 'installing' | 'error';

export interface UpdatePromptState {
  currentVersion: string;
  version: string;
  notes: string;
  allowIgnoreVersion: boolean;
  phase: UpdatePhase;
  downloaded: number;
  total: number | null;
  error: string | null;
}

export type MacosInputStatus = 'running' | 'paused' | 'needsPermission' | 'unavailable' | 'unsupported';
export type LinuxInputStatus = 'running' | 'wayland' | 'unavailable';

declare global {
  interface Window {
    __TAURI__?: {
      window: { getCurrentWindow(): PetWindow };
      core: { invoke<T>(command: string, args?: Record<string, unknown> | ArrayBuffer): Promise<T> };
    };
  }
}

export const tauri = window.__TAURI__;

export function formatVersion(version: string): string {
  const trimmed = version.trim();
  return trimmed.startsWith('v') || trimmed.startsWith('V') ? trimmed : `v${trimmed}`;
}
