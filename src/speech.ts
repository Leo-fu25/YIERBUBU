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
  | 'quit'
  | 'boop'
  | 'ear'
  | 'feed'
  | 'wish'
  | 'chime'
  | 'levelUp'
  | 'catch'
  | 'focusStart'
  | 'focusDone'
  | 'focusSlack';

export type SpeechMood = 'low' | 'normal' | 'high';

export interface SpeechProfile extends PetProfile {
  /** 本次启动前的最近使用日，用于"好久不见"。 */
  previousSeenDay: number | null;
}

const dayMs = 86_400_000;

/** 本地日历日的整数序号（自 Unix epoch 起的天数），只用于同机比较。 */
export function localDayNumber(date = new Date()): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / dayMs);
}

/** 本地日期 MM-DD，用于生日与固定节日匹配。 */
export function monthDay(date = new Date()): string {
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// 台词基调：摸鱼吐槽 + 日常温柔混合。{name} 替换为称呼（为空时用"你"），{days} 为初识天数。
const phraseBook: Record<SpeechTrigger, readonly string[]> = {
  greeting: [],
  typing: ['手速可以呀', '{name} 今天好拼', '键盘要被敲冒烟了', '噼里啪啦，好有节奏', '我跟着你的节奏一起敲', '这一段打得真顺', '{name} 认真的样子最帅了'],
  fishing: ['又摸鱼？', '鱼都替你脸红', '老板在你后面哦（骗你的）', '摸一会儿就回来嘛', '这条鱼好肥，让我再摸会', '今天鱼塘生意不错', '嘘，别告诉老板'],
  phone: ['偷偷玩手机被发现了', '看什么呢，这么入迷', '手机有什么好看的，看我', '又在刷什么呢', '陪你一起看一会儿'],
  sleep: ['困了，先眯一会儿…', '{name} 也早点休息', '眼皮打架了…', '打个盹，就一小会儿', '呼…呼…'],
  wake: ['被发现了！', '我没睡，我在思考', '咳，继续继续', '刚才只是闭目养神', '谁！谁在叫我', '嗯？我醒着呢'],
  headRub: ['嘿嘿…', '舒服～', '再揉一下嘛', '头顶的毛都要被你揉乱了', '就是这里，再轻一点', '好喜欢被摸头', '今天的手法格外好'],
  cheekPinch: ['诶诶诶！', '脸要被捏大了', '松手松手～', '软吧？但是别捏太久', '再捏我要鼓起来了', '轻点轻点，这是真脸'],
  switch: ['换班啦', '交接成功，我下班咯', '辛苦啦，换我来', '换人！键盘交给我'],
  quit: ['下班啦，明天见 {name}', '{name} 记得早点休息', '我先溜啦，别太想我', '下次见，{name}', '今天也辛苦啦，晚安'],
  boop: ['别戳啦～', '再戳就要生气了', '痒痒的！', '你戳上瘾了是吧', '戳一下就好了啦'],
  ear: ['痒～', '别碰耳朵！', '耳朵要竖起来了', '那里很敏感的！', '再摸耳朵就不理你了'],
  feed: ['谢谢 {name}！', '好喝～', '是热的，刚好', '嘿嘿，还是你懂我', '吃饱了才有力气陪你', '这杯我记下了'],
  wish: ['愿望完成！谢谢你', '今天的小愿望达成啦', '{name} 真靠谱', '耶！又完成一个小愿望', '今天运气真好'],
  chime: ['整点啦，喝口水吧', '起来伸个懒腰吧，{name}', '让眼睛休息一下', '嘀嗒，一小时又过去啦', '坐久了记得站起来走走'],
  levelUp: ['我们又熟了一点', 'Lv.{level} 啦！', '感觉和你更亲近了', '偷偷开心一下', '以后也要多陪陪我哦'],
  catch: ['抓到一条！', '好大一条', '再来再来', '嘿嘿，跑不掉', '今天的鱼真给面子'],
  focusStart: ['开始专注啦，{name} 加油！', '番茄钟启动，我陪你认真敲键盘', '这 {minutes} 分钟只看正事', '好，一起认真一会儿'],
  focusDone: ['专注完成！{name} 真棒', '番茄钟结束，起来活动一下吧', '完成一轮专注，奖励亲密度 +5', '辛苦啦，喝口水休息一下'],
  focusSlack: ['专注中呢，摸什么鱼！', '先把这一轮专注做完嘛', '鱼等你很久了，但先把正事做完', '专注要紧，别摸鱼啦'],
};

export type SpeechTone = 'default' | 'roast' | 'gentle' | 'tsundere';

export const toneOptions: readonly { id: SpeechTone; name: string }[] = [
  { id: 'default', name: '默认' },
  { id: 'roast', name: '吐槽' },
  { id: 'gentle', name: '温柔' },
  { id: 'tsundere', name: '傲娇' },
];

const tonePhrases: Record<Exclude<SpeechTone, 'default'>, Partial<Record<SpeechTrigger, readonly string[]>>> = {
  roast: {
    greeting: ['哟，{name} 终于来了', '又来自习了？', '今天也准备摸鱼吗'],
    typing: ['手速可以啊，键盘要冒烟了', '敲这么快，赶着下班？', '别把键帽敲飞了'],
    fishing: ['又摸鱼？老板在你后面（骗你的）', '鱼都替你脸红', '摸鱼一时爽，一直摸鱼一直爽'],
    phone: ['手机好玩吗？', '被抓包了吧', '又偷偷刷视频？'],
    sleep: ['昨晚追剧到几点？', '站着都能睡着', '别装了，我看见你闭眼了'],
    wake: ['装睡被发现了', '惊不惊喜？', '我才没睡，我在思考人生'],
    headRub: ['就这？再用力点', '敷衍我', '算了，勉强让你摸'],
    cheekPinch: ['别捏了，脸要变形了', '松手，不然咬你', '你幼不幼稚'],
    switch: ['换班啦，别想我', '终于轮到我了', '摸鱼换人'],
    quit: ['跑得比谁都快', '明天记得回来搬砖', '下班不积极，思想有问题'],
    boop: ['别戳了，烦不烦', '再戳收费', '戳坏了你赔'],
    ear: ['耳朵不能乱碰', '痒死了', '再碰咬你'],
    feed: ['这杯奶茶算你有良心', '勉强收下', '下次记得加珍珠'],
    wish: ['愿望完成了，夸我', '就这？小意思', '记得给我加鸡腿'],
    chime: ['整点了，起来动动', '喝口水吧，别猝死', '眼睛不要了？'],
    levelUp: ['哟，好感度涨了', '算你有点良心', '别得意，还差得远'],
    catch: ['抓到一条，就这？', '手速不错', '再来，别停'],
  },
  gentle: {
    greeting: ['早上好，{name}，今天也一起加油', '你来啦，我一直都在', '今天也要好好照顾自己'],
    typing: ['辛苦啦，记得休息', '慢慢来，别累着', '我会一直陪着你'],
    fishing: ['摸一会儿鱼也没关系', '休息一下再继续吧', '累了就靠一会儿'],
    phone: ['看久了记得让眼睛休息', '别太晚睡哦', '玩一会儿就休息吧'],
    sleep: ['困了就睡吧，我守着你', '晚安，做个好梦', '要不要靠在我肩上'],
    wake: ['醒啦？继续加油', '我一直都在', '慢慢来，不急'],
    headRub: ['谢谢，很舒服', '再摸一会儿也可以', '被你摸摸头，好安心'],
    cheekPinch: ['轻一点哦', '脸会红的', '好啦好啦，让你捏'],
    switch: ['我先休息啦，等下见', '换我来陪你', '路上小心'],
    quit: ['今天辛苦啦，明天见', '好好休息', '我会想你的'],
    boop: ['哎呀，被戳到了', '轻一点嘛', '嘿嘿，被你发现了'],
    ear: ['耳朵有点痒', '温柔一点哦', '我在听呢'],
    feed: ['谢谢你，很好喝', '这是我收到最暖的奶茶', '你总是记得我'],
    wish: ['愿望完成啦，谢谢你', '有你在真好', '今天也谢谢你'],
    chime: ['整点啦，喝口水吧', '起来伸个懒腰吧', '记得让眼睛休息'],
    levelUp: ['我们又亲近了一点', '谢谢你一直陪着我', '我好像更喜欢你了'],
    catch: ['抓到啦，好开心', '谢谢你陪我玩', '再陪我一会儿吧'],
  },
  tsundere: {
    greeting: ['哼，才不是在等你', '来啦？随便坐', '今天也勉强陪你一下'],
    typing: ['手速还行吧', '别以为我在夸你', '敲这么快，想让我夸你？'],
    fishing: ['才没有注意你在摸鱼', '……鱼都快睡着了', '摸吧摸吧，反正我不管'],
    phone: ['手机比我好看吗', '随便你', '哼，看你的吧'],
    sleep: ['才没有偷睡', '别看了', '……就眯一小会儿'],
    wake: ['才没有偷睡', '别自作多情', '我只是在闭目养神'],
    headRub: ['谁、谁让你摸了', '再摸一下也不是不行', '……笨蛋'],
    cheekPinch: ['别捏了！', '你、你故意的吧', '松手啦'],
    switch: ['换就换', '我才不会想你', '快点回来'],
    quit: ['快点回来', '我才不会想你', '……明天见'],
    boop: ['别戳了！', '再戳就生气了', '你烦不烦'],
    ear: ['耳朵不能碰！', '痒、痒死了', '再碰咬你'],
    feed: ['勉强喝一口', '下次记得加珍珠', '谁要你喂了'],
    wish: ['愿望完成了，别得意', '哼，算你厉害', '……谢谢'],
    chime: ['整点了，起来', '喝口水，别猝死', '眼睛不要了？'],
    levelUp: ['谁、谁要和你更亲近', '才不是因为你', '……还行吧'],
    catch: ['抓到就抓到', '别得意', '再来，谁怕谁'],
  },
};

/** 心情不同时替换部分台词的语气。 */
const moodPhrases: Partial<Record<SpeechTrigger, Partial<Record<SpeechMood, readonly string[]>>>> = {
  typing: { low: ['慢慢来，不着急'], high: ['今天状态不错！'] },
  wake: { low: ['唔…再睡一会儿'], high: ['来啦来啦！'] },
  feed: { low: ['谢谢…好喝'], high: ['哇，是给我的吗！'] },
};

const birthdayPhrases = [
  '生日快乐，{name}！',
  '今天是 {name} 的生日，我要多陪你一会儿',
  '生日快乐！今天想吃什么？',
];

const holidays: Record<string, readonly string[]> = {
  '01-01': ['元旦快乐，{name}！', '新的一年也要一起加油'],
  '02-14': ['情人节快乐，{name}', '今天也要黏着你'],
  '03-08': ['妇女节快乐，{name}！', '今天是你的节日呀'],
  '04-01': ['愚人节快乐，{name}', '今天说的话可要小心哦'],
  '05-01': ['劳动节快乐，{name}！', '辛苦了，今天好好休息'],
  '05-04': ['青年节快乐，{name}', '年轻就要多折腾'],
  '06-01': ['儿童节快乐！', '{name} 也还是小朋友'],
  '09-10': ['教师节快乐，{name}', '谢谢教过我们的每个人'],
  '10-01': ['国庆快乐，{name}！', '假期也要好好休息'],
  '11-11': ['双十一又到了，{name}', '今天只许买需要的哦'],
  '12-24': ['平安夜快乐，{name}', '记得吃苹果哦'],
  '12-25': ['圣诞快乐，{name}！', '今天有礼物吗'],
};

type LunarFestival = 'spring' | 'dragon' | 'qixi' | 'mid';
const lunarFestivalPhrases: Record<LunarFestival, readonly string[]> = {
  spring: ['春节快乐，{name}！', '新年好呀 {name}，恭喜发财'],
  dragon: ['端午安康，{name}', '记得吃粽子哦'],
  qixi: ['七夕快乐，{name}', '今天也要甜甜蜜蜜'],
  mid: ['中秋快乐，{name}！', '记得吃月饼，今晚月亮很圆'],
};
const lunarFestivals: Record<number, Partial<Record<LunarFestival, string>>> = {
  2025: { spring: '01-29', dragon: '05-31', qixi: '08-29', mid: '10-06' },
  2026: { spring: '02-17', dragon: '06-19', qixi: '08-19', mid: '09-25' },
  2027: { spring: '02-06', dragon: '06-09', qixi: '08-08', mid: '09-15' },
  2028: { spring: '01-26', dragon: '05-28', qixi: '08-26', mid: '10-03' },
  2029: { spring: '02-13', dragon: '06-16', qixi: '08-16', mid: '09-22' },
  2030: { spring: '02-03', dragon: '06-05', qixi: '08-05', mid: '09-12' },
};

const weekdayGreetings: Partial<Record<number, readonly string[]>> = {
  1: ['周一综合症犯了…', '新的一周，{name} 加油'],
  5: ['周五啦！坚持住', '周五下班倒计时'],
  0: ['周末好呀，{name}', '周末可以赖床了'],
  6: ['周六快乐，{name}', '周末也要好好休息'],
};

const rareGreetings = ['今天也很想你', '偷偷告诉你，我最喜欢你', '有你在，敲键盘也不无聊'];
const rareRub = ['其实我一直在等你摸头', '嘿嘿，最喜欢你了', '再摸一会儿也不是不行'];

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
  tone: SpeechTone = 'default';
  mood: SpeechMood = 'normal';
  level = 1;
  focusMinutes = 25;
  birthday = '';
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

  setBirthday(birthday: string): void {
    this.birthday = birthday;
  }

  setTone(value: string): void {
    this.tone = value === 'roast' || value === 'gentle' || value === 'tsundere' ? value : 'default';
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
    if (trigger !== 'greeting' && this.tone !== 'default') {
      const toned = tonePhrases[this.tone][trigger];
      if (toned && toned.length > 0) return pick(toned);
    }
    if (trigger === 'greeting') return this.greetingText();
    if (trigger === 'headRub' && Math.random() < 0.05) return pick(rareRub);
    const mood = moodPhrases[trigger]?.[this.mood];
    if (mood && mood.length > 0) return pick(mood);
    const phrases = phraseBook[trigger];
    return phrases.length > 0 ? pick(phrases) : null;
  }

  private greetingText(): string {
    const today = localDayNumber();
    const now = new Date();
    if (this.birthday && this.birthday === monthDay(now)) return pick(birthdayPhrases);
    const holiday = holidays[monthDay(now)];
    if (holiday) return pick(holiday);
    const lunar = lunarFestivals[now.getFullYear()];
    if (lunar) {
      const md = monthDay(now);
      for (const [kind, date] of Object.entries(lunar) as [LunarFestival, string][]) {
        if (date === md) return pick(lunarFestivalPhrases[kind]);
      }
    }
    const weekdayPhrases = weekdayGreetings[now.getDay()];
    if (weekdayPhrases) return pick(weekdayPhrases);
    if (this.tone !== 'default') {
      const toned = tonePhrases[this.tone].greeting;
      if (toned && toned.length > 0) return pick(toned);
    }
    if (this.profile?.firstSeenDay != null && this.profile.firstSeenDay === today) {
      return pick(['初次见面，我是你的桌宠', '你好呀，{name}，很高兴认识你']);
    }
    const previous = this.profile?.previousSeenDay ?? null;
    if (previous !== null && today - previous >= 3) {
      return pick(['好久不见，{name}！', '第 {days} 天见到 {name} 啦', '这几天去哪啦，{name}']);
    }
    const streak = this.profile?.checkinStreak ?? 0;
    if ([2, 3, 7, 14, 30, 50, 100].includes(streak)) {
      return pick(['连续陪伴第 {streak} 天啦，{name}', '第 {streak} 天见到 {name}，继续保持！']);
    }
    if (Math.random() < 0.08) return pick(rareGreetings);
    const hour = now.getHours();
    if (hour >= 23 || hour < 5) return pick(['夜猫子 {name}，又熬夜', '该睡啦，{name}']);
    if (hour < 11) return pick(['早呀，{name}', '早上好，{name}，开工啦']);
    if (hour < 13) return pick(['中午好，{name}', '午饭吃了吗，{name}', '中午啦，记得吃饭']);
    if (hour < 18) return pick(['下午好，{name}', '{name} 今天也在搬砖呀']);
    return pick(['晚上好，{name}', '今天也辛苦啦，{name}']);
  }

  liveText(): string | null {
    if (this.bubble.hidden || !this.bubble.classList.contains('visible')) return null;
    return this.bubble.textContent || null;
  }

  /** 直接说一段自定义台词（用于每日小事件、运势签、稀有鱼提示等）。 */
  sayText(template: string, durationMs = 3_200): void {
    if (!this.enabled) return;
    this.render(template, durationMs);
  }

  private render(template: string, durationMs: number): void {
    const name = this.nickname.trim();
    this.bubble.textContent = template
      .replaceAll('{name}', name || '你')
      .replaceAll('{days}', String(this.daysSinceFirst()))
      .replaceAll('{streak}', String(this.profile?.checkinStreak ?? 1))
      .replaceAll('{level}', String(this.level))
      .replaceAll('{minutes}', String(this.focusMinutes));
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
