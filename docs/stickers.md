# 一二布布表情动图（Stickers）

桌宠右键菜单「互动 → 一二和布布」以及挂机空闲时随机冒出的表情，来自原版表情 GIF 拆出的逐帧雪碧图。

## 结构

| 文件 | 作用 |
|---|---|
| `tools/stickers/manifest.json` | 唯一数据源：分组、语义化 ID、菜单名、气泡台词、来源 GIF/页面 |
| `tools/stickers/build_stickers.py` | 按 manifest 生成雪碧图与前端文件 |
| `src/assets/stickers/<id>.webp` | 每个表情一张无损 WebP 雪碧图（最多 6 列，保留原图分辨率） |
| `src/stickerCatalog.ts` | 生成：分组与元数据（菜单、桌宠共用，不含图片数据） |
| `src/stickerAssets.ts` | 生成：动作 ID → 雪碧图资源 URL（只有播放器加载） |
| `src/stickerPlayer.ts` | 雪碧图懒加载、按帧时长播放、尺寸与淡入淡出 |
| `src/stickerScheduler.ts` | 挂机空闲随机出现的纯计算调度（≥12 秒无操作、20~40 秒间隔、避免连播同一动作） |

## 新增 / 修改一个表情

1. 把原 GIF 放到参考目录（默认 `D:/code/duo-refs/web-review`，或构建时用 `--refs` 指定）。
2. 在 `tools/stickers/manifest.json` 的 `stickers` 里加一项：
   ```json
   {
     "id": "duo-example",
     "reviewNo": 99,
     "group": "duo",
     "label": "示例动作",
     "lines": ["一二：示例台词～"],
     "gif": "example.gif",
     "source": "https://example.com/source"
   }
   ```
   `id` 只用小写字母、数字和连字符；`group` 为 `duo` / `yier` / `bubu`。
3. 重新生成：
   ```bash
   python tools/stickers/build_stickers.py --refs D:/code/duo-refs/web-review
   ```
   本地构建依赖 Pillow、numpy、opencv-python；运行时不需要它们。
4. 菜单按钮、播放数据、空闲随机池会自动更新，Rust 侧不需要改动（菜单通过通用的 `MenuAction::Sticker(String)` 转发动作 ID）。

## 来源与版权

表情来自网络公开收集的一二布布表情包（原作者：黄小B），仅作个人桌面宠物的非商业使用；各条目的来源页面记录在 `manifest.json` 的 `source` 字段中。
