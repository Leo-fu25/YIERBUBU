import type { AccessoryKind } from './bearScene';

export type AmbienceKind = 'snow' | 'petal' | 'firefly' | 'leaf' | 'festival';

export interface AmbienceTheme {
  kind: AmbienceKind;
  symbols: readonly string[];
  label: string;
}

const springFestivals: Record<number, string> = {
  2025: '01-29', 2026: '02-17', 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03',
};

function nearSpringFestival(date: Date): boolean {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  for (const text of Object.values(springFestivals)) {
    const [month, day] = text.split('-').map(Number);
    const festival = new Date(date.getFullYear(), (month ?? 1) - 1, day ?? 1).getTime();
    if (Math.abs(start - festival) <= 4 * 86_400_000) return true;
  }
  return false;
}

/** 按日期选择季节氛围粒子：春樱、夏萤、秋叶、冬雪；春节期间换成红包灯笼。 */
export function ambienceForDate(date = new Date()): AmbienceTheme {
  if (nearSpringFestival(date)) return { kind: 'festival', symbols: ['🧧', '🏮', '✨', '🧨'], label: '春节' };
  const month = date.getMonth() + 1;
  if (month >= 3 && month <= 5) return { kind: 'petal', symbols: ['🌸', '🌷', '❀'], label: '春日樱花' };
  if (month >= 6 && month <= 8) return { kind: 'firefly', symbols: ['✨', '✦', '·'], label: '夏夜流萤' };
  if (month >= 9 && month <= 11) return { kind: 'leaf', symbols: ['🍂', '🍁', '🍃'], label: '秋日落叶' };
  return { kind: 'snow', symbols: ['❄', '❅', '❆'], label: '冬日飘雪' };
}

/** 节日限定装扮：圣诞季戴圣诞帽，春节期间围红围巾；其余日期用用户自己选的配饰。 */
export function seasonalAccessoryFor(date = new Date()): AccessoryKind | null {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  if ((month === 12 && day >= 15) || (month === 1 && day <= 5)) return 'santa';
  if (nearSpringFestival(date)) return 'redScarf';
  return null;
}

/** 往舞台里填一层纯展示的粒子（不拦截鼠标；关闭开关或减弱动效时清空）。 */
export function populateAmbience(layer: HTMLElement, reducedMotion: boolean, enabled = true): void {
  if (!enabled || reducedMotion) {
    layer.dataset.kind = 'off';
    layer.replaceChildren();
    return;
  }
  const theme = ambienceForDate();
  layer.dataset.kind = theme.kind;
  layer.title = theme.label;
  const count = theme.kind === 'snow' ? 16 : 12;
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < count; i += 1) {
    const particle = document.createElement('span');
    particle.className = `ambience-particle ambience-${theme.kind}`;
    particle.textContent = theme.symbols[i % theme.symbols.length] ?? '❄';
    particle.style.setProperty('--x', `${(Math.random() * 100).toFixed(1)}%`);
    particle.style.setProperty('--y', `${(12 + Math.random() * 68).toFixed(1)}%`);
    particle.style.setProperty('--delay', `${(-Math.random() * 16).toFixed(2)}s`);
    particle.style.setProperty('--dur', `${(theme.kind === 'firefly' ? 9 : 8) + Math.random() * 8}s`);
    particle.style.setProperty('--drift', `${((Math.random() - 0.5) * 90).toFixed(0)}px`);
    particle.style.setProperty('--size', `${(10 + Math.random() * 9).toFixed(1)}px`);
    particle.style.setProperty('--spin', `${(Math.random() * 360 - 180).toFixed(0)}deg`);
    fragment.append(particle);
  }
  layer.replaceChildren(fragment);
}
