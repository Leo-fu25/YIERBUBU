/** 由 tools/stickers/build_stickers.py 生成，请勿手工编辑。 */

export type StickerGroupId = 'duo' | 'yier' | 'bubu';

export interface StickerMeta {
  id: string;
  group: StickerGroupId;
  label: string;
  lines: readonly string[];
  width: number;
  height: number;
  cols: number;
  frameDurations: readonly number[];
  cycleMs: number;
  loopCount: number;
  durationMs: number;
}

export interface StickerGroup {
  id: StickerGroupId;
  title: string;
  stickers: readonly StickerMeta[];
}

export const STICKER_GROUPS: readonly StickerGroup[] = [
  {
    id: 'duo', title: '双人小剧场',
    stickers: [
      {
        id: 'duo-lift', group: 'duo', label: '贴贴举高高',
        lines: ['一二和布布贴贴举高高～', '布布：把你举起来～', '布布：一二变轻啦，再举高高一点'],
        width: 240, height: 240, cols: 6,
        frameDurations: [90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90],
        cycleMs: 1350, loopCount: 2, durationMs: 2700,
      },
      {
        id: 'duo-bump', group: 'duo', label: '呀—撞你',
        lines: ['呀——撞你一下！', '一二：被布布撞飞啦', '布布：哎呀，撞到一二啦～'],
        width: 240, height: 240, cols: 4,
        frameDurations: [90, 90, 90, 90],
        cycleMs: 360, loopCount: 7, durationMs: 2520,
      },
      {
        id: 'duo-angry', group: 'duo', label: '生气冒气',
        lines: ['一二：哼！生气了！', '一二：头上冒烟了哦', '一二：气鼓鼓，快哄我！'],
        width: 240, height: 240, cols: 6,
        frameDurations: [90, 90, 90, 90, 90, 90, 90, 90],
        cycleMs: 720, loopCount: 4, durationMs: 2880,
      },
      {
        id: 'duo-gaze', group: 'duo', label: '对视贴贴',
        lines: ['一二和布布对视贴贴～', '布布：就这样看着你', '一二：一直看着布布也不会腻'],
        width: 240, height: 240, cols: 6,
        frameDurations: [80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80],
        cycleMs: 2720, loopCount: 1, durationMs: 2720,
      },
      {
        id: 'duo-kiss', group: 'duo', label: '霸道的亲亲',
        lines: ['一二：霸道的亲亲！', '布布：被亲住啦～', '一二：么么哒，不许躲～'],
        width: 240, height: 240, cols: 6,
        frameDurations: [90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90],
        cycleMs: 1350, loopCount: 2, durationMs: 2700,
      },
      {
        id: 'duo-carry-out', group: 'duo', label: '叉出去',
        lines: ['一二和布布：叉出去！', '一二：诶诶诶别叉我', '布布：走咯，把一二叉出去～'],
        width: 240, height: 240, cols: 6,
        frameDurations: [100, 100, 100, 100, 100, 300, 300, 150, 150, 150, 150, 150, 150, 150, 150, 150, 150, 150, 150],
        cycleMs: 2900, loopCount: 1, durationMs: 2900,
      },
      {
        id: 'duo-hush-hug', group: 'duo', label: '背后抱嘘嘘',
        lines: ['嘘——别出声', '布布：抱住一二悄悄躲起来', '一二：嘘——让布布躲一会儿'],
        width: 400, height: 400, cols: 6,
        frameDurations: [50, 50, 50, 50, 50, 50],
        cycleMs: 300, loopCount: 8, durationMs: 2400,
      },
      {
        id: 'duo-scooter', group: 'duo', label: '骑小摩托',
        lines: ['布布：带着我的宝兜风～', '布布：滴滴——出发啦', '一二：坐稳啦，布布开慢点！'],
        width: 240, height: 240, cols: 6,
        frameDurations: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
        cycleMs: 1200, loopCount: 2, durationMs: 2400,
      },
    ],
  },
  {
    id: 'yier', title: '一二',
    stickers: [
      {
        id: 'yier-lollipop', group: 'yier', label: '举棒棒糖',
        lines: ['一二：请你吃棒棒糖～', '一二：甜甜的给你', '一二：吃完糖就要开心哦'],
        width: 400, height: 400, cols: 3,
        frameDurations: [500, 300, 300],
        cycleMs: 1100, loopCount: 3, durationMs: 3300,
      },
      {
        id: 'yier-bowl-cry', group: 'yier', label: '一二端碗哭',
        lines: ['一二：呜呜呜……', '一二：眼泪掉进碗里了', '一二：呜呜，谁把我的碗弄洒了'],
        width: 240, height: 229, cols: 6,
        frameDurations: [100, 90, 40, 80, 40, 70, 40, 60],
        cycleMs: 520, loopCount: 5, durationMs: 2600,
      },
      {
        id: 'yier-sofa-hiccup', group: 'yier', label: '沙发打嗝',
        lines: ['一二：嗝～好饱～', '一二：在沙发上瘫一会儿', '一二：再躺五分钟就起来…'],
        width: 358, height: 317, cols: 6,
        frameDurations: [80, 80, 80, 200, 200, 80, 80, 80, 80],
        cycleMs: 960, loopCount: 3, durationMs: 2880,
      },
      {
        id: 'yier-burger-save', group: 'yier', label: '吃汉堡攒钱',
        lines: ['一二：吃汉堡攒钱攒钱！', '一二：先吃饱再说', '一二：省下来的钱都给布布买好吃的'],
        width: 240, height: 240, cols: 4,
        frameDurations: [50, 50, 50, 50],
        cycleMs: 200, loopCount: 12, durationMs: 2400,
      },
      {
        id: 'yier-look-back', group: 'yier', label: '一二回眸',
        lines: ['一二：回头看你一眼～', '一二：嘿嘿', '一二：看什么呢，叫我吗？'],
        width: 240, height: 240, cols: 6,
        frameDurations: [90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90],
        cycleMs: 1260, loopCount: 2, durationMs: 2520,
      },
      {
        id: 'yier-carry-me', group: 'yier', label: '宝宝菜菜',
        lines: ['一二：宝宝菜菜，求带带～', '一二：带带我嘛', '一二：带带我，我很好带的～'],
        width: 400, height: 400, cols: 6,
        frameDurations: [100, 100, 100, 100, 100, 100, 100, 100],
        cycleMs: 800, loopCount: 3, durationMs: 2400,
      },
      {
        id: 'yier-smug', group: 'yier', label: '抱臂得意',
        lines: ['一二：哼哼，得意～', '一二：看我多厉害', '一二：哼哼，快夸我'],
        width: 240, height: 240, cols: 6,
        frameDurations: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
        cycleMs: 1400, loopCount: 2, durationMs: 2800,
      },
      {
        id: 'yier-shy', group: 'yier', label: '仰头害羞',
        lines: ['一二：嘿嘿，害羞了～', '一二：爱心环绕', '一二：别、别一直看着我啦'],
        width: 400, height: 400, cols: 6,
        frameDurations: [40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40],
        cycleMs: 960, loopCount: 3, durationMs: 2880,
      },
      {
        id: 'yier-rose', group: 'yier', label: '你看我行吗',
        lines: ['一二：你看我行吗～', '一二：送你一朵玫瑰', '一二：这朵玫瑰只送给你'],
        width: 300, height: 300, cols: 6,
        frameDurations: [200, 200, 100, 100, 200, 400, 500],
        cycleMs: 1700, loopCount: 2, durationMs: 3400,
      },
      {
        id: 'yier-latiao', group: 'yier', label: '干辣条不',
        lines: ['一二：干辣条不～', '一二：来一根辣条', '一二：辣条分你一半，辣哭别找我'],
        width: 400, height: 400, cols: 6,
        frameDurations: [80, 80, 80, 80, 80, 80],
        cycleMs: 480, loopCount: 5, durationMs: 2400,
      },
      {
        id: 'yier-wiggle', group: 'yier', label: '背身扭动',
        lines: ['一二：扭一扭～', '一二：转过去不理你', '一二：扭一扭，烦恼都甩掉'],
        width: 240, height: 240, cols: 6,
        frameDurations: [80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80],
        cycleMs: 1680, loopCount: 2, durationMs: 3360,
      },
      {
        id: 'yier-dino', group: 'yier', label: '恐龙装哈哈',
        lines: ['一二：哈哈哈～', '一二：恐龙来啦', '一二：嗷呜～恐龙来抓你啦'],
        width: 240, height: 240, cols: 2,
        frameDurations: [80, 80],
        cycleMs: 160, loopCount: 12, durationMs: 1920,
      },
      {
        id: 'yier-red-ball', group: 'yier', label: '举红球',
        lines: ['一二：看我的红球～', '一二：举起来给你看', '一二：红球抛给你，接住哦'],
        width: 400, height: 400, cols: 4,
        frameDurations: [160, 160, 160, 160],
        cycleMs: 640, loopCount: 4, durationMs: 2560,
      },
      {
        id: 'yier-fries', group: 'yier', label: '一二吃薯条',
        lines: ['一二：咔嚓咔嚓吃薯条～', '一二：分你一根', '一二：最后一口薯条留给你'],
        width: 240, height: 240, cols: 6,
        frameDurations: [150, 150, 150, 150, 150, 150, 150, 150, 150, 150, 150, 150, 150, 150, 100, 100],
        cycleMs: 2300, loopCount: 1, durationMs: 2300,
      },
      {
        id: 'yier-baby', group: 'yier', label: '最爱的宝宝',
        lines: ['一二：你是最爱的宝宝～', '一二：贴贴最爱的宝宝', '一二：你永远是宝宝最爱的宝宝'],
        width: 400, height: 400, cols: 6,
        frameDurations: [80, 80, 80, 80, 80, 80, 80, 80],
        cycleMs: 640, loopCount: 4, durationMs: 2560,
      },
      {
        id: 'yier-tantrum', group: 'yier', label: '一二闹',
        lines: ['一二：闹～', '一二：别惹我哦', '一二：哼，不理你了…才怪'],
        width: 337, height: 300, cols: 6,
        frameDurations: [80, 40, 80, 130, 130, 130, 90, 130, 120, 110, 110, 120, 120, 110, 120, 120, 150, 110, 120, 120, 110, 120],
        cycleMs: 2470, loopCount: 1, durationMs: 2470,
      },
      {
        id: 'yier-drumstick', group: 'yier', label: '鸡哔你',
        lines: ['一二：鸡哔你！', '一二：吃我一记鸡腿', '一二：咕咕咕，鸡腿别跑'],
        width: 240, height: 240, cols: 6,
        frameDurations: [80, 80, 80, 80, 80, 80, 80, 80, 80],
        cycleMs: 720, loopCount: 4, durationMs: 2880,
      },
      {
        id: 'yier-starry-eyes', group: 'yier', label: '星星眼期待',
        lines: ['一二：星星眼期待～', '一二：好想要呀', '一二：眼睛里有星星，都是你'],
        width: 240, height: 240, cols: 6,
        frameDurations: [90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90],
        cycleMs: 1980, loopCount: 2, durationMs: 3960,
      },
    ],
  },
  {
    id: 'bubu', title: '布布',
    stickers: [
      {
        id: 'bubu-cute', group: 'bubu', label: '布布卖萌',
        lines: ['布布：今天也要乖乖卖萌～', '布布：站好给你看～', '布布：虽然憨憨的，但是很可爱吧'],
        width: 400, height: 400, cols: 6,
        frameDurations: [200, 200, 200, 200, 200, 200, 200, 200],
        cycleMs: 1600, loopCount: 2, durationMs: 3200,
      },
      {
        id: 'bubu-question', group: 'bubu', label: '布布问号',
        lines: ['布布：嗯？什么情况？', '布布：脑袋里冒出了问号', '布布：这个…那个…我想想'],
        width: 400, height: 400, cols: 5,
        frameDurations: [400, 300, 300, 300, 300],
        cycleMs: 1600, loopCount: 2, durationMs: 3200,
      },
      {
        id: 'bubu-bowl-cry', group: 'bubu', label: '布布端碗哭',
        lines: ['布布：呜呜……碗里的水又多了', '布布：怎么越喝越难过', '布布：汤太烫了，眼泪都出来了'],
        width: 240, height: 229, cols: 6,
        frameDurations: [100, 90, 40, 80, 40, 70, 40, 60, 40, 50, 50, 40, 60, 40, 70],
        cycleMs: 870, loopCount: 3, durationMs: 2610,
      },
      {
        id: 'bubu-hat-defiant', group: 'bubu', label: '斗笠不服气',
        lines: ['布布：不服气！', '布布：哼，才不听你的', '布布：偏不听，偏不听'],
        width: 240, height: 240, cols: 6,
        frameDurations: [90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90],
        cycleMs: 1980, loopCount: 2, durationMs: 3960,
      },
      {
        id: 'bubu-scared', group: 'bubu', label: '布布我害怕',
        lines: ['布布：我害怕……', '布布：躲在一二后面', '布布：有一点点怕，就一点点'],
        width: 240, height: 240, cols: 6,
        frameDurations: [80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80],
        cycleMs: 1920, loopCount: 2, durationMs: 3840,
      },
      {
        id: 'bubu-come-on', group: 'bubu', label: '来呀来呀',
        lines: ['布布：来呀来呀～', '布布：蹦蹦跳跳', '布布：快来玩呀，我等你'],
        width: 240, height: 240, cols: 6,
        frameDurations: [80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80],
        cycleMs: 2720, loopCount: 1, durationMs: 2720,
      },
      {
        id: 'bubu-akimbo', group: 'bubu', label: '叉腰嚣张',
        lines: ['布布：嚣张！', '布布：叉腰就是了不起', '布布：我可是很厉害的'],
        width: 240, height: 240, cols: 6,
        frameDurations: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
        cycleMs: 1400, loopCount: 2, durationMs: 2800,
      },
      {
        id: 'bubu-tongue', group: 'bubu', label: '大眼吐舌',
        lines: ['布布：略略略～', '布布：瞪大眼睛看着你', '布布：略略略，抓不到我'],
        width: 400, height: 400, cols: 6,
        frameDurations: [40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40],
        cycleMs: 800, loopCount: 3, durationMs: 2400,
      },
      {
        id: 'bubu-pout', group: 'bubu', label: '托腮委屈',
        lines: ['布布：委屈巴巴……', '布布：你怎么才来', '布布：哼，再不来哄我就要哭了'],
        width: 240, height: 202, cols: 4,
        frameDurations: [100, 100, 100, 100],
        cycleMs: 400, loopCount: 6, durationMs: 2400,
      },
      {
        id: 'bubu-balance', group: 'bubu', label: '头顶盘子',
        lines: ['布布：看我顶着盘子', '布布：稳稳当当', '布布：看我的平衡术，厉害吧'],
        width: 400, height: 400, cols: 4,
        frameDurations: [170, 170, 170, 170],
        cycleMs: 680, loopCount: 4, durationMs: 2720,
      },
      {
        id: 'bubu-mischief', group: 'bubu', label: '布布作妖',
        lines: ['布布：作妖时间到～', '布布：看我变变变', '布布：嘿嘿，又要开始作妖了'],
        width: 240, height: 240, cols: 6,
        frameDurations: [90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90],
        cycleMs: 1440, loopCount: 2, durationMs: 2880,
      },
    ],
  },
];

export const STICKER_META: readonly StickerMeta[] = STICKER_GROUPS.flatMap(group => group.stickers);
