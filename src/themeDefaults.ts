import type { ThemeColors } from './desktopApi';

/** 与 Rust `Theme::default` 保持一致；设置窗口与渲染层共用。 */
export const defaultTheme: ThemeColors = {
  yiFur: '#fffefd',
  yiBlush: '#ffc2bb',
  bubuFur: '#e4ad92',
  bubuBlush: '#feca8c',
  yiKeycap: '#fffdf6',
  bubuKeycap: '#eeeeee',
  yiBeam: '#efb1c0',
  bubuBeam: '#ffffff',
};

export interface ThemePreset {
  id: string;
  name: string;
  theme: ThemeColors;
}

export const themePresets: readonly ThemePreset[] = [
  { id: 'default', name: '默认', theme: defaultTheme },
  {
    id: 'sakura', name: '樱花粉',
    theme: {
      yiFur: '#fff7fa', yiBlush: '#ffb3c7', bubuFur: '#f3c1c9', bubuBlush: '#ffc2d1',
      yiKeycap: '#fff5f8', bubuKeycap: '#ffe4ec', yiBeam: '#f7a8c4', bubuBeam: '#ffe3ef',
    },
  },
  {
    id: 'night', name: '夜蓝',
    theme: {
      yiFur: '#eef2ff', yiBlush: '#a9b8ff', bubuFur: '#8f9bd6', bubuBlush: '#b7c2ff',
      yiKeycap: '#e6ebff', bubuKeycap: '#c9d3f5', yiBeam: '#7aa7ff', bubuBeam: '#dbe6ff',
    },
  },
  {
    id: 'eye', name: '护眼绿',
    theme: {
      yiFur: '#f6fbf1', yiBlush: '#b7e0b0', bubuFur: '#b9d6a8', bubuBlush: '#cfe8b8',
      yiKeycap: '#f2faea', bubuKeycap: '#dcefd0', yiBeam: '#9fd68f', bubuBeam: '#e6f7dd',
    },
  },
  {
    id: 'christmas', name: '圣诞红',
    theme: {
      yiFur: '#fffaf7', yiBlush: '#ffb0a8', bubuFur: '#d99a86', bubuBlush: '#f7c1a4',
      yiKeycap: '#fff4ef', bubuKeycap: '#f5d9cf', yiBeam: '#e95d5d', bubuBeam: '#ffe9d6',
    },
  },
];
