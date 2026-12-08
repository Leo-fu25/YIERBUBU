import type { ThemeColors } from './desktopApi';
import { applyThemeColors } from './bearScene';
import { applyKeycapTheme, mixHex } from './keyboard';
import { defaultTheme } from './themeDefaults';

let current: ThemeColors = { ...defaultTheme };

export function applyTheme(theme: ThemeColors): void {
  current = { ...defaultTheme, ...theme };
  applyThemeColors(current);
  applyKeycapTheme(current.yiKeycap, current.bubuKeycap);
}

export function beamColor(character: '一二' | '布布'): string {
  return character === '一二' ? current.yiBeam : current.bubuBeam;
}

export function beamShadow(beam: string): string {
  return mixHex(beam, '#30343a', 0.3);
}
