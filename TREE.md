# TREE —— 目录与职责

| 路径 | 职责 |
|---|---|
| `index.html` | 桌宠主窗口入口（Canvas 场景 + 气泡容器宿主） |
| `settings.html` / `src/settings.ts` | 独立设置窗口 |
| `pet-menu.html` / `src/petMenu.ts` | 右键快捷菜单窗口 |
| `src/main.ts` | 主场景编排：输入、动画、待机、气泡触发接线 |
| `src/bearScene.ts` | 角色与工位绘制（一二/布布、揉头、爆汗等） |
| `src/keyboard.ts` / `mouse.ts` / `keyProjection.ts` | 键鼠绘制、命中与按键投影 |
| `src/idleActions.ts` 等 | 各类待机/彩蛋动作的绘制与时间轴 |
| `src/speech.ts` | 陪伴气泡：台词表、冷却、模板替换（新增） |
| `src/desktopApi.ts` | 前端与 Tauri 命令/事件协议的类型定义 |
| `src-tauri/src/desktop.rs` | 窗口、托盘、偏好与档案持久化（`desktop.json`） |
| `src-tauri/src/pet_input/` | 全局键鼠监听（Windows Raw Input / macOS CGEvent） |
| `src-tauri/src/game_mode.rs` | Windows 管理员模式重启 |
| `docs/specs/` | 功能契约（SPEC） |
| `docs/adr/` | 架构决策记录 |
| `docs/plans/` | SPEC 的实施计划 |
| `docs/demos/`、`docs/reference/` | 上游演示素材与参考图 |

约束：临时文件、日志、构建产物（`dist/`、`src-tauri/target/`）不入库。
