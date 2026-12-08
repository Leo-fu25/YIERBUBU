import type { Character } from './bearScene';

interface PetWindow {
  startDragging(): Promise<void>;
  listen<T>(event: string, callback: (event: { payload: T }) => void): Promise<() => void>;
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
}

/** 陪伴记忆档案：日序为本地日历日（自 epoch 起的天数）。 */
export interface PetProfile {
  firstSeenDay: number | null;
  lastSeenDay: number | null;
  daysUsed: number;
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
