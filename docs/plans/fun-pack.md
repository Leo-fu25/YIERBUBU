# 好玩与养成包 实施计划

**Spec:** `docs/specs/fun-pack.md`
**ADR:** `docs/adr/0003-fun-pack-decisions.md`

**Goal:** 0.1.2 交付"能玩能养"闭环：眼睛追光标、戳它有反应、偶尔说稀有台词、可换配色、连击有反馈，并能投喂、攒亲密度、看统计称号。

**Architecture:** 输入侧由 Rust 补充光标位置；渲染侧把颜色表改为可写并新增少量覆盖层（连击/养育状态）；持久化沿用 `desktop.json`，前端累加、批量提交。业务分层：`speech.ts`（台词）、`stats`（统计/称号）、`pet_input`（光标）、`desktop.rs`（偏好/档案/统计）。

## Global Constraints（全程适用）

- 不引入新依赖；不新增美术资源（P1 投喂复用现有待机动作）。
- 不做按键级 IPC/写盘；统计 30s 或隐藏/退出批量提交。
- 所有新偏好/统计字段 `#[serde(default)]`，兼容 0.1.1 配置。
- 气泡、连击层、养成提示均不得拦截鼠标（`pointer-events:none`）。
- 每条功能可独立开关/关闭（至少气泡、连击特效、养成提示可关）。
- 与 Win7 分支共享业务代码；不修改 Win7 依赖锁。

## 任务分组

### Phase 1 - 能玩能养（P1）

- [ ] **T1 视线追鼠标**（依赖：无）
  - [ ] Step 1：`pet_input` 的鼠标动作附带绝对光标坐标（Windows `GetCursorPos`；macOS CGEvent 位置）
  - [ ] Step 2：输入线程按 16ms 节流，换算为相对桌宠窗口的归一化偏移（Windows `GetWindowRect`；macOS 窗口 frame）
  - [ ] Step 3：`main.ts` 维护 `gazeOffset`（钳制 ±12/±8），仅在工位状态传给 `drawBearScene`；待机/换班/出场归零
  - **验收**：SC-003；无输入卡顿

- [ ] **T2 双击与耳朵彩蛋**（依赖：无）
  - [ ] Step 1：`bearScene` 暴露耳朵命中区（并入 `HeadHitArea`）
  - [ ] Step 2：`main.ts` 双击检测（<350ms、<6px）与耳朵点击分支；2s 冷却
  - [ ] Step 3：新增 boop 动作（头部压扁回弹 / 歪头），接入渲染循环
  - [ ] Step 4：`speech.ts` 新增 `boop` / `ear` 触发与台词
  - **验收**：SC-004

- [ ] **T3 投喂与亲密度**（依赖：无）
  - [ ] Step 1：`pet-menu.html` 与托盘菜单增加「投喂」子项（热茶/奶茶）；Rust `MenuAction` 扩展并广播事件
  - [ ] Step 2：主窗口收到事件后播放对应待机动作（复用 tea/boba），结束后回到工位
  - [ ] Step 3：`Profile` 扩展 `intimacy`、`last_fed_day`、`feed_streak`、`total_feeds`；投喂+3（当日首次+5），摸头+1（每日上限 10），缺席 ≥2 天每天-5
  - [ ] Step 4：心情由亲密度与"今日是否投喂/互动"派生；低心情台词变蔫、长待机更偏趴睡；高心情更活泼
  - [ ] Step 5：设置「陪伴」显示亲密度（爱心/数值）、今日投喂状态、连续投喂天数
  - **验收**：SC-009；重启保留

### Phase 2 - 更懂我、更像我的（P2）

- [ ] **T4 稀有台词 / 节日 / 生日**（依赖：T2 的台词管线）
  - [ ] Step 1：`speech.ts` 稀有台词（问候 8%、摸头 5%）与节日表（01-01/02-14/06-01/10-01/12-24/12-25）
  - [ ] Step 2：设置新增生日 `MM-DD`；优先级 生日 > 节日 > 记忆 > 时段
  - **验收**：SC-005

- [ ] **T5 自定义配色**（依赖：无）
  - [ ] Step 1：`Preferences` 增加 6 个颜色字段（一二/布布毛色与腮红、键帽主色、投影光柱），Rust 校验 `#RRGGBB`
  - [ ] Step 2：`bearScene.colors` 与 `keyboard.palettes` 改为可写；按压/侧壁由主色派生；CSS 光柱变量由偏好注入
  - [ ] Step 3：设置新增颜色选择器与「恢复默认」，变更走 `pet-preferences` 实时重绘
  - **验收**：SC-006

- [ ] **T6 连击与统计称号**（依赖：无）
  - [ ] Step 1：连击计数（间隔 ≤700ms，1.2s 无输入清零）；档位 10/25/50 显示不同特效层
  - [ ] Step 2：`record_stats` 命令与 `SavedSettings.stats`（今日 + 累计：敲键、摸头、捏脸、boop、投喂、摸鱼次数/时长）
  - [ ] Step 3：前端批量提交（30s/隐藏/退出）；跨天重置今日
  - [ ] Step 4：称号规则（摸鱼王/卷王/头号粉丝/投喂达人等）与设置页展示
  - **验收**：SC-007、SC-008、SC-010

### 跨阶段 / 收尾

- [ ] **T7 构建与回归**：`npm run build`、`cargo check`、`npm run tauri:build`；0.1.1 配置升级冒烟
- [ ] **T8 文档**：README 功能章节、SPEC 状态、Release 说明
- [ ] **T9 人工验收**：SC-003~010 逐条勾选，由用户签字

## 依赖与并行建议

- T1 与 T2 可并行（不同文件域）；T3 依赖菜单与 `Profile`，独立
- Phase 2 三项互不依赖，可并行；T5 与 T6 都改 preferences，注意合并顺序
- 建议先合并 P1 出 0.1.2-beta，再合 P2 出 0.1.2

## 待确认（默认值，可直接改）

1. **投喂表现**：P1 复用喝茶/奶茶动画（不加新美术），可以吗？
2. **亲密度数值**：摸头 +1（每日上限 10）、投喂 +3（当日首次 +5）、缺席 ≥2 天每天 -5、上限 100。
3. **连击/统计**：默认给「连击特效」开关；统计默认一直开（只存本地）。
4. **版本号**：0.1.2。

## 收尾

- [ ] 逐条勾选 SPEC 验收标准
- [ ] 更新 SPEC 状态与 ADR 状态
- [ ] 提交拆分：`feat(gaze)` / `feat(boop)` / `feat(raise)` / `feat(theme)` / `feat(stats)`
- [ ] PR 合入 main，Win7 分支后续同步
