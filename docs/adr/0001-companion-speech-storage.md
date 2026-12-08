# ADR-0001：陪伴气泡的存储与实现取舍

- 状态：已接受
- 日期：2026-12-07
- 决策人：Leo-fu25

## 背景

要给桌宠加"称呼 + 气泡台词 + 轻记忆问候"。现有偏好统一存在 `desktop.json`（Rust `SettingsFile`），设置窗口通过 `set_pet_preference` 写入并广播 `pet-preferences`；主窗口的动画/输入由 `main.ts` 驱动。需要决定：称呼与记忆存哪里、日期怎么算、台词放哪里。

## 决策

1. 称呼（`nickname`）与气泡开关（`bubble_enabled`）并入既有 `Preferences`，走 `set_pet_preference` 与 `pet-preferences` 事件。
2. 记忆档案 `Profile { first_seen_day, last_seen_day, days_used }` 存入 `SavedSettings.profile`；日序由**前端**用本地日历日计算后通过 `touch_profile(today_day)` 传入，Rust 只做整数比较，不引入日期库。
3. 台词内置在 `src/speech.ts` 的常量表（P1），不做外置 JSON/编辑界面（P2 再议）。

## 备选方案与取舍

| 方案 | 优点 | 代价 | 结论 |
|---|---|---|---|
| A. 并入 `Preferences` + 前端日序 + 内置台词表 | 复用现有持久化/广播链路；零新增依赖；改动集中 | 台词改文案要重新构建 | 采纳 |
| B. 浏览器 `localStorage` 存称呼/档案 | 不改 Rust | 与现有 `desktop.json` 双轨存储；设置窗口与主窗口事件同步要另造；与 README 的"配置都在 desktop.json"冲突 | 否决 |
| C. 引入 `chrono`/`time` 在 Rust 侧算日期 | 日期逻辑集中 | 需新增依赖并写 ADR 审批；平台时区处理更重；收益低 | 否决 |
| D. 外置 `phrases.json` 允许用户编辑 | 不用重新构建即可改台词 | 需要文件格式、热加载、校验与容错；P1 范围过大 | 延后到 P2 |

## 影响

- 对现有代码/接口的影响：`Preferences` 由 `Copy` 改为 `Clone`（含 `String`）；`PreferenceChange` 不再 `Copy`；新增 `touch_profile` 命令；`PetSettings` 增加 `profile`。
- 对运维与升级的影响：`desktop.json` 向后兼容，新增字段缺省可用；回退旧版本时新字段被忽略。
- 需要同步更新的文档：`docs/specs/companion-speech.md`、`README.md`（功能列表，如后续更新）。

## 复核日期

- 需要用户自定义台词 → 启动方案 D。
- 记忆数据扩展到每日敲键统计/情绪值 → 复核存储与写盘频率（避免按键级写盘）。
