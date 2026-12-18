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
  phone: ['就玩一小会儿…', '别声张，我在刷视频', '这个视频好有意思', '手机真好玩，怪不得 {name} 总看', '嘘，帮我望风', '再刷一条就放下', '嘿嘿，刷到个好东西'],
  sleep: ['困了，先眯一会儿…', '{name} 也早点休息', '眼皮打架了…', '打个盹，就一小会儿', '呼…呼…'],
  wake: ['被发现了！', '我没睡，我在思考', '咳，继续继续', '刚才只是闭目养神', '谁！谁在叫我', '嗯？我醒着呢'],
  headRub: ['嘿嘿…', '舒服～', '再揉一下嘛', '头顶的毛都要被你揉乱了', '就是这里，再轻一点', '好喜欢被摸头', '今天的手法格外好'],
  cheekPinch: ['诶诶诶！', '脸要被捏大了', '松手松手～', '软吧？但是别捏太久', '再捏我要鼓起来了', '轻点轻点，这是真脸', '再捏就变成大饼脸啦'],
  switch: ['换班啦', '交接成功，我下班咯', '辛苦啦，换我来', '换人！键盘交给我'],
  quit: ['下班啦，明天见 {name}', '{name} 记得早点休息', '我先溜啦，别太想我', '下次见，{name}', '今天也辛苦啦，晚安'],
  boop: ['别戳啦～', '再戳就要生气了', '痒痒的！', '你戳上瘾了是吧', '戳一下就好了啦'],
  ear: ['痒～', '别碰耳朵！', '耳朵要竖起来了', '那里很敏感的！', '再摸耳朵就不理你了'],
  feed: ['谢谢 {name}！', '好喝～', '是热的，刚好', '嘿嘿，还是你懂我', '吃饱了才有力气陪你', '这杯我记下了', '啊呜，好吃！'],
  wish: ['愿望完成！谢谢你', '今天的小愿望达成啦', '{name} 真靠谱', '耶！又完成一个小愿望', '今天运气真好'],
  chime: ['整点啦，喝口水吧', '起来伸个懒腰吧，{name}', '让眼睛休息一下', '嘀嗒，一小时又过去啦', '坐久了记得站起来走走'],
  levelUp: ['我们又熟了一点', 'Lv.{level} 啦！', '感觉和你更亲近了', '偷偷开心一下', '以后也要多陪陪我哦'],
  catch: ['抓到一条！', '好大一条', '再来再来', '嘿嘿，跑不掉', '今天的鱼真给面子', '鱼鱼别跑～'],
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
    phone: ['还说我，{name} 不也在看手机', '被抓包了吧，说的是我自己', '我就刷五分钟'],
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
    focusStart: ['行吧，认真这 {minutes} 分钟', '别摸鱼，我看着呢', '开始开始，效率拉满'],
    focusDone: ['居然真坚持下来了', '不错嘛，休息一下', '这轮专注算你过关'],
    focusSlack: ['专注呢，摸什么鱼', '先把正事做完', '鱼又不会跑'],
  },
  gentle: {
    greeting: ['早上好，{name}，今天也一起加油', '你来啦，我一直都在', '今天也要好好照顾自己'],
    typing: ['辛苦啦，记得休息', '慢慢来，别累着', '我会一直陪着你'],
    fishing: ['摸一会儿鱼也没关系', '休息一下再继续吧', '累了就靠一会儿'],
    phone: ['看一会儿就休息，我说自己', '让我也放松一下', '看完这个就放下'],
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
    focusStart: ['开始专注吧，我安静陪着你', '这 {minutes} 分钟我会乖乖的', '加油，我在这儿'],
    focusDone: ['辛苦啦，休息一下吧', '专注完成，真棒', '喝口水，放松一下眼睛'],
    focusSlack: ['先专注完这一轮吧', '歇一会儿再做正事，好吗', '鱼也会等你的'],
  },
  tsundere: {
    greeting: ['哼，才不是在等你', '来啦？随便坐', '今天也勉强陪你一下'],
    typing: ['手速还行吧', '别以为我在夸你', '敲这么快，想让我夸你？'],
    fishing: ['才没有注意你在摸鱼', '……鱼都快睡着了', '摸吧摸吧，反正我不管'],
    phone: ['才没有沉迷手机', '就看一眼', '别、别告诉别人'],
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
    focusStart: ['才不是特意陪你专注的', '这 {minutes} 分钟别摸鱼啊', '……开始吧'],
    focusDone: ['哼，还算认真', '休息一下，别累着…我是说我自己', '勉强夸你一下'],
    focusSlack: ['专心！不准摸鱼', '做完正事再说', '鱼又不会跑'],
  },
};

const bubbleReplies: Record<SpeechTone, readonly string[]> = {
  default: ['嗯嗯，我在听', '真的吗？', '嘿嘿，然后呢？', '你说的我都记住啦', '好呀好呀', '嗯！我会陪你的', '哦哦，原来是这样', '我在呢，怎么啦'],
  roast: ['就这？', '行吧行吧', '说得也是', '你又开始了', '我听着呢，继续说', '嗯，有道理（并不）'],
  gentle: ['嗯，我在听呢', '谢谢你告诉我', '慢慢说，不着急', '我懂你的意思', '抱抱，辛苦啦'],
  tsundere: ['哼，我听着呢', '才没有在认真听', '……继续说', '知道了啦', '别以为我在意'],
};

const extraBubbleReplies: Record<SpeechTone, readonly string[]> = {
  default: ['嗯？怎么啦', '我听着呢～', '你继续说', '好呀，听你的', '嘿嘿，被你看穿了', '有你在真好'],
  roast: ['你说得对（大概）', '哦？是吗', '行行行，你赢了', '别自恋了'],
  gentle: ['嗯，我在呢', '别着急，慢慢来', '辛苦啦，抱抱', '我一直陪着你'],
  tsundere: ['哼，勉强听听', '才不是想知道呢', '随便你啦', '…继续说'],
};
for (const tone of Object.keys(extraBubbleReplies) as SpeechTone[]) {
  (bubbleReplies[tone] as string[]).push(...extraBubbleReplies[tone]);
}

/** 心情不同时替换部分台词的语气。 */
const moodPhrases: Partial<Record<SpeechTrigger, Partial<Record<SpeechMood, readonly string[]>>>> = {
  typing: {
    low: ['慢慢来，不着急', '今天有点没精神…但会陪你'],
    high: ['今天状态不错！', '敲得真带劲，我也来劲了'],
  },
  wake: {
    low: ['唔…再睡一会儿', '你终于来了…'],
    high: ['来啦来啦！', '精神满满！'],
  },
  feed: {
    low: ['谢谢…好喝', '有你在，心情好一点了'],
    high: ['哇，是给我的吗！', '太好吃了，幸福～'],
  },
  headRub: {
    low: ['摸摸头…心情好像好一点了', '再揉一会儿吧'],
    high: ['嘿嘿，今天被摸头好开心', '最喜欢你的手了'],
  },
  fishing: {
    low: ['摸鱼也没心情…', '陪我发会儿呆吧'],
    high: ['今天摸鱼都格外顺', '鱼塘今天真热闹'],
  },
  catch: {
    low: ['……至少钓到一条', '慢慢来吧'],
    high: ['今天手气真好！', '鱼都往我这儿跳'],
  },
};

const extraPhrases: Partial<Record<SpeechTrigger, readonly string[]>> = {
  typing: ['这一行写得真顺', '你专注的时候好帅', '手指别抽筋呀', '要不要歇两分钟再敲', '{name} 打字好有节奏感', '偷偷记下你敲的节奏'],
  fishing: ['这鱼好像认识我', '鱼漂动了！快看', '再钓一条就收手', '摸鱼也要摸得优雅', '今天的鱼格外肥', '老板要是路过就糟了'],
  phone: ['这个视频太好笑了…哈哈', '刷到个猫猫视频，停不下来', '不能再看啦，最后一条', '现代人的快乐就是这么简单', '嗯？刚刚看到哪了', '手机比键盘好玩多了…嘘'],
  sleep: ['就眯五分钟…', '枕头在哪呢…', '呼…别吵我', '梦里也有键盘声', '困得眼睛都睁不开了'],
  wake: ['刚才梦里在吃大餐', '嗯？到饭点了吗', '我才没有流口水', '谁把我叫醒的…哦是你', '精神恢复！继续陪你'],
  headRub: ['再揉就要睡着啦', '好舒服…像晒太阳一样', '手法越来越熟练了嘛', '头顶暖乎乎的', '今天就赖着你了'],
  cheekPinch: ['我的脸是真的软吧', '再捏就不客气了哦', '腮帮子要漏气了', '轻一点，刚补的水', '好啦好啦给你捏一下'],
  boop: ['你再戳我要反击了', '戳哪里呢，这里是肚子', '哈哈好痒', '每戳一下亲密度可不会涨哦', '一下，两下，三下…够了！'],
  ear: ['耳朵要立起来了', '再摸我要抖毛了', '那里真的很痒啦', '别、别捏耳尖', '耳朵会记住你的手的'],
  feed: ['这个味道绝了', '还想再来一份', '谢谢投喂，今天也元气满满', '吃了好吃的就开心', '你吃了吗？别光顾着我', '留着慢慢享受'],
  wish: ['愿望被你实现了，开心！', '今天的幸运值拉满', '谢谢 {name}，你最好了', '又完成一件小事，真好'],
  chime: ['起来倒杯水吧', '让眼睛看看远处', '顺便活动一下脖子', '时间过得好快呀', '今天也辛苦了，歇一下'],
  levelUp: ['我们之间又多了一点默契', 'Lv.{level}！越来越离不开你了', '谢谢你陪我这么久', '感觉心里暖暖的'],
  catch: ['鱼鱼进桶啦', '今天手气不错嘛', '这条送给 {name}', '钓鱼最开心了', '桶里快装满啦', '下一竿会是什么呢'],
  focusStart: ['认真模式开启！', '{minutes} 分钟，我们一起加油', '把手机放远一点，开始吧', '我先安静下来陪你'],
  focusDone: ['这一轮专注结束，真厉害', '起来走两步吧，{name}', '完成专注，奖励自己喝口水', '认真的人最好看'],
  focusSlack: ['等下再摸鱼，先专心', '我帮你盯着进度呢', '专注结束再一起去玩', '再坚持几分钟就好'],
};
for (const [trigger, lines] of Object.entries(extraPhrases)) {
  (phraseBook[trigger as SpeechTrigger] as string[]).push(...lines as string[]);
}

const extraMoodPhrases: Partial<Record<SpeechTrigger, Partial<Record<SpeechMood, readonly string[]>>>> = {
  boop: {
    low: ['戳吧戳吧，我没什么精神', '嗯…轻点戳'],
    high: ['再戳我就要笑出声了', '来呀来呀，戳不到～'],
  },
  cheekPinch: {
    low: ['别捏了，脸都垮了', '今天不想被捏…'],
    high: ['捏吧捏吧，我超开心', '嘿嘿，软不软？'],
  },
  levelUp: {
    low: ['心情有点低，但和你更亲近了', '有你陪我会好起来的'],
    high: ['心情超好，亲密度也涨啦！', '今天真是太棒了'],
  },
  focusStart: {
    low: ['有点没劲…但陪你专注', '慢慢来吧'],
    high: ['状态正好，开始专注！', '来得正好，一起冲'],
  },
  focusDone: {
    low: ['完成啦，慢慢来就好', '做完这一轮真不容易'],
    high: ['太棒了，效率满满！', '我们又赢了一轮！'],
  },
};
for (const [trigger, moods] of Object.entries(extraMoodPhrases)) {
  const target = moodPhrases[trigger as SpeechTrigger] ?? {};
  for (const mood of Object.keys(moods) as SpeechMood[]) {
    const existing = target[mood] ?? [];
    target[mood] = [...existing, ...(moods[mood] ?? [])];
  }
  moodPhrases[trigger as SpeechTrigger] = target;
}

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
  1: ['周一综合症犯了…', '新的一周，{name} 加油', '周一，慢慢进入状态吧'],
  5: ['周五啦！坚持住', '周五下班倒计时', '周末就在眼前了'],
  0: ['周末好呀，{name}', '周末可以赖床了', '周日也好好好放松'],
  6: ['周六快乐，{name}', '周末也要好好休息', '今天不用早起，真幸福'],
};

const rareGreetings = ['今天也很想你', '偷偷告诉你，我最喜欢你', '有你在，敲键盘也不无聊', '你一出现，屏幕都变亮了', '今天也想多黏你一会儿', '和你待在一起的时间过得最快'];
const rareRub = ['其实我一直在等你摸头', '嘿嘿，最喜欢你了', '再摸一会儿也不是不行'];

type PartnerCharacter = '一二' | '布布';

const partnerGreetings: Record<PartnerCharacter, readonly string[]> = {
  一二: ['布布今天有没有偷懒呀？', '刚和布布交班，她让我捎句话：加油！', '布布说你今天看起来很有精神', '不知道布布现在在干嘛，等下换班问问她'],
  布布: ['一二刚走就念叨你，让我好好陪你', '一二说她等下还要回来检查哦', '一二让我转告你：记得多喝水', '刚和一二交班，她让我对你好一点'],
};

/** 日常“隔空互动”：一二会念叨布布、布布会念叨一二，按概率混入常规台词。 */
const partnerLines: Partial<Record<SpeechTrigger, Record<PartnerCharacter, readonly string[]>>> = {
  typing: {
    一二: ['布布说你敲键盘像在下雨', '布布刚夸你手速快呢，她可难得夸人', '你敲得这么认真，布布说她要吃醋了'],
    布布: ['一二说你打字像放鞭炮，噼里啪啦的', '一二刚夸你手速快呢，我才没有', '小声点，一二还在旁边认真看着呢'],
  },
  fishing: {
    一二: ['布布说她也要来摸鱼', '这条鱼分给布布一半吧', '布布教我的摸鱼秘籍，嘘——'],
    布布: ['一二说摸鱼不带你，结果我先来了', '这条鱼要不要分给一二呀', '一二要是问起来，就说我在思考'],
  },
  phone: {
    一二: ['布布说刷视频要拉上她一起', '别告诉布布，我就偷看一小会儿', '布布说这个视频她早就刷到过啦'],
    布布: ['嘘，别告诉一二，我就刷一条', '一二说刷视频会变笨的…才怪', '这个视频一二肯定也喜欢'],
  },
  sleep: {
    一二: ['布布说打盹要盖好小毯子', '呼…布布你那边冷不冷…', '布布，换班的时候记得叫我…'],
    布布: ['一二说打瞌睡也要守纪律…', '嘘，别吵醒一二', '就眯一小会儿，一二别告密'],
  },
  wake: {
    一二: ['布布！哦…是你呀', '嘿嘿，布布没看到我偷懒吧', '刚梦到布布请我喝奶茶了'],
    布布: ['一二？哦…是你呀', '醒了醒了，别告诉一二', '梦到一二抢我鸡腿了'],
  },
  headRub: {
    一二: ['布布都没这么温柔地摸过我', '被摸头的样子别告诉布布', '布布说你的手法是最好的'],
    布布: ['一二都没这么轻地摸过我', '一二说摸头要排队的', '这下比一二摸得还舒服'],
  },
  cheekPinch: {
    一二: ['布布也老爱捏我脸！', '哼，我要告诉布布你掐我', '布布说我脸软软的…才没有'],
    布布: ['一二也老捏我脸！', '一二说你最喜欢捏脸了', '捏可以，让一二帮我报仇'],
  },
  boop: {
    一二: ['布布都没你这么爱戳人', '再戳我让布布来收拾你', '布布说戳人要收钱的'],
    布布: ['一二都没你这么爱戳', '再戳让一二来评评理', '一二说戳一下要收花生的'],
  },
  ear: {
    一二: ['布布说耳朵不能随便摸', '布布快来！有人挠我耳朵', '布布都不碰我耳朵的'],
    布布: ['一二说耳朵不能乱碰', '一二快来救我，有人挠我', '痒！一二快来'],
  },
  chime: {
    一二: ['整点啦，布布应该也提醒过你', '喝口水吧，布布说她盯着你呢', '起来走两步，布布会检查的'],
    布布: ['整点啦，一二也在提醒你喝水', '喝口水吧，一二托我传话', '伸个懒腰，一二说她监督着'],
  },
  focusStart: {
    一二: ['布布说她会偷偷帮你加油', '专心哦，布布也在看着呢', '这 {minutes} 分钟我和布布轮流陪你'],
    布布: ['一二说她会帮你加油', '专心哦，一二也在看着呢', '这 {minutes} 分钟我和一二轮流陪你'],
  },
  focusDone: {
    一二: ['布布说你真棒，她也这么觉得', '完成啦！布布说该起来走走', '布布在背后悄悄给你鼓掌'],
    布布: ['一二说你真棒，我勉强同意', '完成啦，一二说该休息一下了', '一二悄悄给你鼓掌了'],
  },
  focusSlack: {
    一二: ['布布说摸鱼要等专注结束', '先认真完，布布说她也没摸鱼', '布布让我看着你，别摸鱼'],
    布布: ['一二说先做完专注再摸鱼', '专心啦，一二让我看着你', '鱼跑不掉的，一二说的'],
  },
  wish: {
    一二: ['布布说你的愿望她也有份', '愿望实现啦，布布也替你开心', '我和布布一起谢谢你'],
    布布: ['一二说你的愿望她也有份', '愿望实现啦，一二也替你开心', '我和一二一起谢谢你'],
  },
  levelUp: {
    一二: ['布布说她也想和你更亲近', '升级啦，布布说别太得意哦', '我和布布都更喜欢你了'],
    布布: ['一二说她也想和你更亲近', '升级啦，一二说别太得意', '我和一二都更在乎你了'],
  },
  quit: {
    一二: ['布布说她也去下班了', '替我跟布布说晚安', '明天要和布布一起见你哦'],
    布布: ['一二说她也去下班了', '替我跟一二说晚安', '明天和一一起见你哦'],
  },
};

const extraPartnerLines: Partial<Record<SpeechTrigger, Record<PartnerCharacter, readonly string[]>>> = {
  feed: {
    一二: ['布布说她那份呢？', '布布也馋了，给她留一口', '布布说吃独食会变胖…才怪'],
    布布: ['一二说她也要！', '给一留一口吧', '一二说她闻着味就来了'],
  },
  catch: {
    一二: ['这条鱼要不要分给布布', '布布说她钓的比我大…真的吗', '嘘，别让布布知道我在偷钓'],
    布布: ['一二说她也要来钓', '这条比一二上次那条大', '一二肯定又要羡慕了'],
  },
};
for (const [trigger, byCharacter] of Object.entries(extraPartnerLines)) {
  const key = trigger as SpeechTrigger;
  const existing = partnerLines[key] ?? { 一二: [], 布布: [] };
  partnerLines[key] = {
    一二: [...(existing.一二 ?? []), ...byCharacter.一二],
    布布: [...(existing.布布 ?? []), ...byCharacter.布布],
  };
}

/** 概率触发隔空互动台词的机会。 */
const partnerChance = 0.28;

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
  private readonly measurer: HTMLDivElement;
  private hideTimer: number | undefined;
  private pageTimer: number | undefined;
  private pages: string[] = [];
  private pageIndex = 0;
  private readonly pageMs = 2_400;
  private totalMs = 3_600;
  private replyCursor = 0;
  onBubbleClick?: () => void;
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
  /** 当前在岗的角色，用于概率触发提到另一位角色的“隔空互动”台词。 */
  character: PartnerCharacter = '一二';
  profile: SpeechProfile | null = null;

  constructor(stage: HTMLElement) {
    this.bubble = document.createElement('div');
    this.bubble.className = 'pet-bubble';
    this.bubble.hidden = true;
    this.bubble.setAttribute('aria-hidden', 'true');
    stage.append(this.bubble);
    this.measurer = document.createElement('div');
    this.measurer.className = 'pet-bubble measuring';
    this.measurer.setAttribute('aria-hidden', 'true');
    stage.append(this.measurer);
    this.bubble.addEventListener('click', () => this.handleBubbleClick());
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

  private clearPageTimers(): void {
    window.clearInterval(this.pageTimer);
    this.pageTimer = undefined;
  }

  private startPageCycle(): void {
    this.clearPageTimers();
    if (this.pages.length <= 1) return;
    this.pageTimer = window.setInterval(() => {
      if (!this.bubble.classList.contains('visible')) return;
      this.pageIndex = (this.pageIndex + 1) % this.pages.length;
      this.bubble.textContent = this.pages[this.pageIndex] ?? '';
    }, this.pageMs);
  }

  private resetHideTimer(totalMs: number): void {
    this.totalMs = totalMs;
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => {
      this.clearPageTimers();
      this.bubble.classList.remove('visible');
      this.hideTimer = window.setTimeout(() => {
        if (!this.bubble.classList.contains('visible')) this.bubble.hidden = true;
      }, 260);
    }, totalMs);
  }

  private handleBubbleClick(): void {
    if (this.bubble.hidden || !this.bubble.classList.contains('visible')) return;
    this.onBubbleClick?.();
    if (this.pages.length > 1) {
      this.pageIndex = (this.pageIndex + 1) % this.pages.length;
      this.bubble.textContent = this.pages[this.pageIndex] ?? '';
      this.startPageCycle();
      this.resetHideTimer(Math.max(this.totalMs, this.pageMs * 2));
      return;
    }
    const replies = bubbleReplies[this.tone] ?? bubbleReplies.default;
    this.bubble.textContent = replies[this.replyCursor % replies.length] ?? '';
    this.replyCursor += 1;
    this.resetHideTimer(2_400);
  }

  hide(): void {
    window.clearTimeout(this.hideTimer);
    this.hideTimer = undefined;
    this.clearPageTimers();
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
    // 隔空互动：按概率让当前角色念叨另一位，其余时候保持原本的语气/心情台词。
    if (Math.random() < partnerChance) {
      const partner = partnerLines[trigger]?.[this.character];
      if (partner && partner.length > 0) return pick(partner);
    }
    if (this.tone !== 'default') {
      const toned = tonePhrases[this.tone][trigger];
      if (toned && toned.length > 0) return pick(toned);
    }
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
    if (Math.random() < 0.16) return pick(partnerGreetings[this.character]);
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
    if (hour >= 23 || hour < 5) return pick(['夜猫子 {name}，又熬夜', '该睡啦，{name}', '这么晚还不睡，我陪你一会儿']);
    if (hour < 11) return pick(['早呀，{name}', '早上好，{name}，开工啦', '新的一天，从敲键盘开始', '{name} 今天也要元气满满']);
    if (hour < 13) return pick(['中午好，{name}', '午饭吃了吗，{name}', '中午啦，记得吃饭', '吃完饭眯一会儿吧']);
    if (hour < 18) return pick(['下午好，{name}', '{name} 今天也在搬砖呀', '下午容易犯困，喝口水吧', '再坚持一下就到晚上了']);
    return pick(['晚上好，{name}', '今天也辛苦啦，{name}', '晚上好，今天过得怎么样', '忙完了就早点休息吧']);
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

  /** 把长台词按“最多两行”切页；测高使用与气泡同一样式的隐藏克隆。 */
  private paginate(text: string): string[] {
    const measurer = this.measurer;
    measurer.textContent = text;
    const style = getComputedStyle(this.bubble);
    const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.4 || 19;
    const extra = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0)
      + (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
    const maxHeight = lineHeight * 2 + extra + 1.5;
    if (measurer.getBoundingClientRect().height <= maxHeight) return [text];
    const pages: string[] = [];
    let rest = text.trim();
    while (rest) {
      measurer.textContent = rest;
      if (measurer.getBoundingClientRect().height <= maxHeight) {
        pages.push(rest);
        break;
      }
      let low = 1;
      let high = rest.length;
      let best = 1;
      while (low <= high) {
        const mid = (low + high) >> 1;
        measurer.textContent = rest.slice(0, mid);
        if (measurer.getBoundingClientRect().height <= maxHeight) {
          best = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      let cut = Math.max(1, best);
      for (let i = best - 1; i >= Math.max(0, best - 10); i -= 1) {
        if ('，。！？；、,.!?; '.includes(rest[i] ?? '')) {
          cut = i + 1;
          break;
        }
      }
      pages.push(rest.slice(0, cut).trimEnd());
      rest = rest.slice(cut).trimStart();
    }
    return pages.length > 0 ? pages : [text];
  }

  private render(template: string, durationMs: number): void {
    const name = this.nickname.trim();
    const fullText = template
      .replaceAll('{name}', name || '你')
      .replaceAll('{days}', String(this.daysSinceFirst()))
      .replaceAll('{streak}', String(this.profile?.checkinStreak ?? 1))
      .replaceAll('{level}', String(this.level))
      .replaceAll('{minutes}', String(this.focusMinutes));
    this.bubble.hidden = false;
    // 连续触发时重新开始淡入：先移除类、强制回流、再加回。
    this.bubble.classList.remove('visible');
    const pages = this.paginate(fullText);
    this.pages = pages;
    this.pageIndex = 0;
    this.replyCursor = 0;
    this.bubble.textContent = pages[0] ?? fullText;
    void this.bubble.offsetWidth;
    this.bubble.classList.add('visible');
    window.clearTimeout(this.hideTimer);
    this.clearPageTimers();
    const pageMs = this.pageMs;
    const totalMs = Math.max(durationMs, pages.length * pageMs);
    this.resetHideTimer(totalMs);
    this.startPageCycle();
  }

  private daysSinceFirst(): number {
    const first = this.profile?.firstSeenDay;
    return first == null ? 1 : Math.max(1, localDayNumber() - first + 1);
  }
}
