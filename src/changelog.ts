export interface ReleaseSection {
  title: string;
  items: string[];
}

export interface ReleaseNote {
  version: string;
  date: string;
  summary: string;
  sections: ReleaseSection[];
}

/** 应用内「更新」页的数据源；新增版本时在这里追加一条。 */
export const changelog: readonly ReleaseNote[] = [
  {
    version: '0.1.2',
    date: '2026-12-08',
    summary: '能玩能养、每日陪伴、成长感与设置页重做',
    sections: [
      {
        title: '能玩',
        items: [
          '视线追鼠标：坐在工位时眼睛跟随全局光标',
          '双击头部压扁回弹、点击耳朵歪头，2 秒冷却',
          '连击计数与三档特效，显示在右上角，可关闭',
        ],
      },
      {
        title: '能养',
        items: [
          '投喂热茶 / 珍珠奶茶，累积亲密度与连续投喂天数',
          '心情随亲密度变化，影响台词语气与待机倾向',
          '15 个称号、今日/累计互动统计',
          '亲密度 Lv.1–5：小黄帽 / 红领结 / 星星徽章 / 金色光环依次解锁',
          '摸鱼时点击小鱼得分，每 5 条 +1 亲密度（每日上限 5）',
          '仿电子木鱼：敲击音效、随机飘字、水波纹与连击；支持自动敲击',
        ],
      },
      {
        title: '每日陪伴',
        items: [
          '每日小愿望：摸头 / 投喂 / 摸鱼 / 敲键轮换',
          '连续陪伴天数与最佳纪录',
          '揉头爱心粒子、整点喝水提醒',
        ],
      },
      {
        title: '设置与外观',
        items: [
          '设置页改为标签页：外观 / 陪伴 / 交互 / 更新 / 通用',
          '8 项自定义配色，实时生效',
          '生日与节日专属问候、稀有台词',
          '游戏模式、macOS 专属项收进各自标签',
        ],
      },
      {
        title: '同步上游',
        items: [
          '补妆改为纯 Canvas 矢量绘制，安装包 4.73MB → 2.57MB',
          '修复摸鱼拍鱼的逐帧弹性形变',
        ],
      },
    ],
  },
  {
    version: '0.1.1',
    date: '2026-12-07',
    summary: '陪伴气泡、自定义称呼与轻记忆',
    sections: [
      {
        title: '新增',
        items: [
          '10 个时机的气泡台词；称呼可自定义',
          '记住初识日期、最近使用日与累计天数',
          '全局冷却与分场景冷却，不刷屏',
          'README 增加非官方定制与许可声明',
        ],
      },
    ],
  },
  {
    version: '0.1.0',
    date: '2026-12-07',
    summary: '基于上游 RedIce007/YIERBUBU 的定制起点',
    sections: [
      {
        title: '基线功能',
        items: [
          '一二 / 布布双角色与 4.7 秒换班动画',
          '全局键鼠同步、3D 按键投影、揉头 / 捏脸',
          '9 种待机彩蛋与出入场演出、系统托盘与右键菜单',
        ],
      },
    ],
  },
];

export const currentVersion = '0.1.2';
