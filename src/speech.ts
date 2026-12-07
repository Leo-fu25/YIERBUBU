import type { PetProfile } from './desktopApi';

export type SpeechTrigger =
  | 'greeting'
  | 'typing'
  | 'fishing'
  | 'phone'
  | 'sleep'
  | 'wake'
  | 'headRub'
  | 'cheekPinch'
  | 'switch'
  | 'quit';

export interface SpeechProfile extends PetProfile {
  /** 本次启动前的最近使用日，用于"好久不见"。 */
  previousSeenDay: number | null;
}

const dayMs = 86_400_000;

/** 本地日历日的整数序号（自 Unix epoch 起的天数），只用于同机比较。 */
export function localDayNumber(date = new Date()): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / dayMs);
}

// 台词基调：摸鱼吐槽 + 日常温柔混合。{name} 替换为称呼（为空时用"你"），{days} 为初识天数。
const phraseBook: Record<SpeechTrigger, readonly string[]> = {
  greeting: [],
  typing: ['手速可以呀', '{name} 今天好拼', '键盘要被敲冒烟了'],
  fishing: ['又摸鱼？', '鱼都替你脸红', '老板在你后面哦（骗你的）'],
  phone: ['偷偷玩手机被发现了', '看什么呢，这么入迷'],
  sleep: ['困了，先眯一会儿…', '{name} 也早点休息'],
  wake: ['被发现了！', '我没睡，我在思考', '咳，继续继续'],
  headRub: ['嘿嘿…', '舒服～', '再揉一下嘛'],
  cheekPinch: ['诶诶诶！', '脸要被捏大了', '松手松手～'],
  switch: ['换班啦', '交接成功，我下班咯'],
  quit: ['下班啦，明天见 {name}', '{name} 记得早点休息'],
};

const globalCooldownMs = 4_200;
const triggerCooldowns: Partial<Record<SpeechTrigger, number>> = {
  typing: 90_000,
  fishing: 60_000,
  phone: 60_000,
  sleep: 120_000,
  wake: 20_000,
  headRub: 30_000,
  cheekPinch: 45_000,
  switch: 30_000,
};

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)] as T;
}

/**
 * 桌宠气泡。只负责展示与冷却，不参与输入与动画；气泡节点 pointer-events: none。
 */
export class Speech {
  private readonly bubble: HTMLDivElement;
  private hideTimer: number | undefined;
  private lastShownAt = -Infinity;
  private readonly lastTriggerAt = new Map<SpeechTrigger, number>();
  private greeted = false;
  nickname = '';
  enabled = true;
  profile: SpeechProfile | null = null;

  constructor(stage: HTMLElement) {
    this.bubble = document.createElement('div');
    this.bubble.className = 'pet-bubble';
    this.bubble.hidden = true;
    this.bubble.setAttribute('aria-hidden', 'true');
    stage.append(this.bubble);
  }

  setProfile(profile: PetProfile | null | undefined, previousSeenDay?: number | null): void {
    this.profile = profile ? { ...profile, previousSeenDay: previousSeenDay ?? null } : null;
  }

  /** 出场结束后的首次问候；重复调用只生效一次，窗口隐藏时不说话。 */
  greet(): void {
    if (this.greeted || document.hidden) return;
    this.greeted = true;
    this.say('greeting', { force: true });
  }

  hide(): void {
    window.clearTimeout(this.hideTimer);
    this.hideTimer = undefined;
    this.bubble.classList.remove('visible');
    this.bubble.hidden = true;
  }

  say(
    trigger: SpeechTrigger,
    { force = false, durationMs = 3_600 }: { force?: boolean; durationMs?: number } = {},
  ): void {
    if (!this.enabled) return;
    const now = performance.now();
    if (!force && now - this.lastShownAt < globalCooldownMs) return;
    const last = this.lastTriggerAt.get(trigger);
    const cooldown = triggerCooldowns[trigger] ?? 0;
    if (!force && last !== undefined && now - last < cooldown) return;
    const text = this.textFor(trigger);
    if (!text) return;
    this.lastShownAt = now;
    this.lastTriggerAt.set(trigger, now);
    this.render(text, durationMs);
  }

  private textFor(trigger: SpeechTrigger): string | null {
    if (trigger === 'greeting') return this.greetingText();
    const phrases = phraseBook[trigger];
    return phrases.length > 0 ? pick(phrases) : null;
  }

  private greetingText(): string {
    const today = localDayNumber();
    if (this.profile?.firstSeenDay != null && this.profile.firstSeenDay === today) {
      return pick(['初次见面，我是你的桌宠', '你好呀，{name}，很高兴认识你']);
    }
    const previous = this.profile?.previousSeenDay ?? null;
    if (previous !== null && today - previous >= 3) {
      return pick(['好久不见，{name}！', '第 {days} 天见到 {name} 啦', '这几天去哪啦，{name}']);
    }
    const hour = new Date().getHours();
    if (hour >= 23 || hour < 5) return pick(['夜猫子 {name}，又熬夜', '该睡啦，{name}']);
    if (hour < 11) return pick(['早呀，{name}', '早上好，{name}，开工啦']);
    if (hour < 18) return pick(['下午好，{name}', '{name} 今天也在搬砖呀']);
    return pick(['晚上好，{name}', '今天也辛苦啦，{name}']);
  }

  private render(template: string, durationMs: number): void {
    const name = this.nickname.trim();
    this.bubble.textContent = template
      .replaceAll('{name}', name || '你')
      .replaceAll('{days}', String(this.daysSinceFirst()));
    this.bubble.hidden = false;
    // 连续触发时重新开始淡入：先移除类、强制回流、再加回。
    this.bubble.classList.remove('visible');
    void this.bubble.offsetWidth;
    this.bubble.classList.add('visible');
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => {
      this.bubble.classList.remove('visible');
      this.hideTimer = window.setTimeout(() => {
        if (!this.bubble.classList.contains('visible')) this.bubble.hidden = true;
      }, 260);
    }, durationMs);
  }

  private daysSinceFirst(): number {
    const first = this.profile?.firstSeenDay;
    return first == null ? 1 : Math.max(1, localDayNumber() - first + 1);
  }
}
