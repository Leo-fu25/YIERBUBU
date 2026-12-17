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

const midAutumnFestivals: Record<number, string> = {
  2025: '10-06', 2026: '09-25', 2027: '09-15', 2028: '10-03', 2029: '09-22', 2030: '09-12',
};

export interface FestivalStory {
  id: string;
  name: string;
  lines: readonly string[];
  float: string;
}

/** 节日当天的专属小剧情（每天只触发一次，由桌宠主逻辑决定播放时机）。 */
export function festivalStoryFor(date = new Date()): FestivalStory | null {
  const year = date.getFullYear();
  const md = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  if (springFestivals[year] === md) {
    return {
      id: 'spring',
      name: '春节',
      lines: ['新年好呀 {name}！新年快乐，红包拿来～', '春节快乐！新的一年也要一起加油哦', '恭喜发财！今天也要元气满满'],
      float: '🧧 新年快乐',
    };
  }
  if (midAutumnFestivals[year] === md) {
    return {
      id: 'midAutumn',
      name: '中秋',
      lines: ['中秋快乐，{name}！记得吃月饼哦', '今晚月亮好圆，一起赏月吧～', '月饼分你一半，团圆分我一半'],
      float: '🥮 中秋快乐',
    };
  }
  if (md === '12-25') {
    return {
      id: 'christmas',
      name: '圣诞节',
      lines: ['圣诞快乐，{name}！看看袜子里有什么～', '圣诞节到啦，今天会有礼物吗？', '铃儿响叮当～圣诞快乐！'],
      float: '🎁 圣诞快乐',
    };
  }
  if (md === '01-01') {
    return {
      id: 'newYear',
      name: '元旦',
      lines: ['元旦快乐，{name}！新的一年请多指教', '新年第一天，我们一起开个好头吧'],
      float: '🎆 元旦快乐',
    };
  }
  return null;
}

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
