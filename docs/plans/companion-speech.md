# 陪伴气泡与称呼 实施计划

**Spec:** `docs/specs/companion-speech.md`

**Goal:** 桌宠在关键时机说台词，称呼与轻记忆可配置、可持久化，且不干扰输入。

**Architecture:** 台词渲染层为 `.scene-stage` 内的 DOM 气泡（`src/speech.ts`），触发点接 `main.ts` 现有事件钩子；称呼/气泡开关并入既有 `Preferences`，记忆档案存 `SavedSettings.profile`，经 `touch_profile` 在启动时写一次。

## Global Constraints（全程适用）

- 不引入任何第三方依赖（前端与 Rust 均不加 crate/npm 包）。
- 不改动动画绘制与输入链路的核心行为；气泡只做旁路展示，`pointer-events: none`。
- 不在按键级路径写盘；`desktop.json` 仅在启动档案更新与设置变更时写。
- 台词为中文，混合"吐槽 + 温柔"基调；台词表集中在一个文件。
- 兼容旧 `desktop.json`：新增字段必须 serde default。

## 任务分组

### US1 - 会说话 + 叫我名字（P1）

- [x] **T1** 偏好与协议扩展（依赖：无）
  - [x] Step 1：Rust `Preferences` 增加 `nickname`/`bubble_enabled`，`PreferenceChange` 增加对应变体，`set_pet_preference` 过滤控制字符并截断 16 字符
  - [x] Step 2：`desktopApi.ts` 扩展 `PetPreferences` / `PetSettings`
  - **验收**：SC-001、SC-003

- [x] **T2** 设置窗口（依赖：T1）
  - [x] Step 1：`settings.html` 增加"陪伴"分组（称呼输入 + 气泡开关）
  - [x] Step 2：`settings.ts` 读取/保存称呼，展示初识天数
  - **验收**：人工输入称呼后 `desktop.json` 出现 `nickname`

- [x] **T3 [P]** 气泡引擎（依赖：无）
  - [x] Step 1：`src/speech.ts` 台词表 + 冷却 + 模板替换（`{name}`/`{days}`）
  - [x] Step 2：`style.css` 气泡样式（淡入淡出、reduced-motion）
  - **验收**：SC-004、SC-005

- [x] **T4** 触发点接线（依赖：T3）
  - [x] Step 1：接 greeting/typing/fishing/phone/sleep/wake/headRub/cheekPinch/switch/quit
  - [x] Step 2：`pet-preferences` 同步称呼/开关；窗口隐藏时收起气泡
  - **验收**：SC-006

### US2 - 轻记忆问候（P2）

- [x] **T5** 档案持久化（依赖：T1）
  - [x] Step 1：Rust `Profile` + `touch_profile` 命令 + 启动写盘
  - [x] Step 2：前端启动时调用并计算久别天数
  - **验收**：SC-002、SC-007

### 跨故事 / 收尾

- [x] **T6** 构建校验（对应 SC-001；Rust 端 SC-008 视工具链而定）
- [x] **T7** 人工冒烟项列给用户（SC-002/005/006 属人工观察）

## 收尾

- [x] 逐条勾选 SPEC 第 7 节验收标准（构建项已跑，人工项标注）
- [x] 写 ADR-0001
- [x] 更新 TREE
- [x] 提交信息写清动机
