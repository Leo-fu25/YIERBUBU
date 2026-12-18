#!/usr/bin/env python3
"""从 manifest.json 与原始 GIF 生成表情雪碧图与前端元数据。

用法:
    python tools/stickers/build_stickers.py --refs D:/code/duo-refs/web-review

依赖: Pillow, numpy, opencv-python（只在本地构建时使用，不进入应用运行时）。
"""
import argparse
import json
import math
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageSequence

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = Path(__file__).resolve().parent / 'manifest.json'
OUT_DIR = ROOT / 'src/assets/stickers'
MAX_SIDE = 400


def resize_rgba_premult(im: Image.Image, size):
    arr = np.asarray(im, dtype=np.float32)
    alpha = arr[..., 3:4] / 255.0
    pm = arr[..., :3] * alpha
    interp = cv2.INTER_AREA if im.width >= size[0] else cv2.INTER_CUBIC
    a2 = cv2.resize(alpha[..., 0], size, interpolation=interp)
    pm2 = cv2.resize(pm, size, interpolation=interp)
    rgb2 = pm2 / np.maximum(a2[..., None], 1e-4)
    out = np.zeros((size[1], size[0], 4), np.uint8)
    out[..., :3] = np.clip(rgb2, 0, 255).astype(np.uint8)
    out[..., 3] = np.clip(a2 * 255.0, 0, 255).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def remove_opaque_bg(arr):
    rgb = arr[..., :3]
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]], axis=0).astype(np.float32)
    bg = np.median(border, axis=0)
    diff = np.max(np.abs(rgb.astype(np.float32) - bg), axis=2)
    near = (diff < 28).astype(np.uint8)
    _, labels = cv2.connectedComponents(near, connectivity=4)
    border_labels = set(labels[0, :]) | set(labels[-1, :]) | set(labels[:, 0]) | set(labels[:, -1])
    border_labels.discard(0)
    bgmask = np.isin(labels, list(border_labels))
    out = arr.copy()
    out[bgmask, 3] = 0
    return out


def load_frames(gif_path: Path):
    im = Image.open(gif_path)
    frames = []
    durs = []
    for frame in ImageSequence.Iterator(im):
        durs.append(int(frame.info.get('duration', 80) or 80))
        arr = np.array(frame.convert('RGBA'))
        if (arr[..., 3] < 128).mean() < 0.02:
            arr = remove_opaque_bg(arr)
        frames.append(Image.fromarray(arr, 'RGBA'))
    w, h = frames[0].size
    scale = min(1.0, MAX_SIDE / max(w, h))
    if scale < 1.0:
        size = (max(1, round(w * scale)), max(1, round(h * scale)))
        frames = [resize_rgba_premult(f, size) for f in frames]
    return frames, durs


def ts_string(value: str) -> str:
    return "'" + value.replace('\\', '\\\\').replace("'", "\\'") + "'"


def main() -> int:
    parser = argparse.ArgumentParser(description='Build sticker sprite sheets from manifest.json')
    parser.add_argument('--refs', default='D:/code/duo-refs/web-review', help='directory holding the source GIF files')
    args = parser.parse_args()
    refs = Path(args.refs)
    manifest = json.loads(MANIFEST.read_text(encoding='utf-8'))
    groups = manifest['groups']
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    metas = []
    asset_imports = []
    asset_entries = []
    total_bytes = 0
    total_frames = 0
    for index, sticker in enumerate(manifest['stickers']):
        gif = refs / sticker['gif']
        if not gif.exists():
            print(f"missing source gif: {gif}", file=sys.stderr)
            return 1
        frames, durs = load_frames(gif)
        w, h = frames[0].size
        n = len(frames)
        cols = min(n, 6)
        rows = math.ceil(n / cols)
        sheet = Image.new('RGBA', (cols * w, rows * h), (0, 0, 0, 0))
        for i, frame in enumerate(frames):
            sheet.paste(frame, ((i % cols) * w, (i // cols) * h))
        out = OUT_DIR / f"{sticker['id']}.webp"
        sheet.save(out, format='WEBP', lossless=True, quality=80, method=4)
        total_bytes += out.stat().st_size
        total_frames += n
        durs = [max(40, min(500, d)) for d in durs]
        cycle = sum(durs)
        loops = 1 if cycle >= 2300 else max(1, min(12, math.ceil(2300 / cycle)))
        metas.append({
            'id': sticker['id'], 'group': sticker['group'], 'label': sticker['label'], 'lines': sticker['lines'],
            'width': w, 'height': h, 'cols': cols, 'frameDurations': durs,
            'cycleMs': cycle, 'loopCount': loops, 'durationMs': cycle * loops,
        })
        alias = f'a{index}'
        asset_imports.append(f"import {alias} from './assets/stickers/{sticker['id']}.webp';")
        asset_entries.append(f"  '{sticker['id']}': {alias},")
        print(f"{sticker['id']:<20} {w}x{h} {n:>2}f {out.stat().st_size:>7}B  {sticker['label']}")

    # stickerCatalog.ts
    lines = [
        '/** 由 tools/stickers/build_stickers.py 生成，请勿手工编辑。 */',
        '',
        "export type StickerGroupId = " + ' | '.join(ts_string(g['id']) for g in groups) + ';',
        '',
        'export interface StickerMeta {',
        '  id: string;',
        '  group: StickerGroupId;',
        '  label: string;',
        '  lines: readonly string[];',
        '  width: number;',
        '  height: number;',
        '  cols: number;',
        '  frameDurations: readonly number[];',
        '  cycleMs: number;',
        '  loopCount: number;',
        '  durationMs: number;',
        '}',
        '',
        'export interface StickerGroup {',
        '  id: StickerGroupId;',
        '  title: string;',
        '  stickers: readonly StickerMeta[];',
        '}',
        '',
        'export const STICKER_GROUPS: readonly StickerGroup[] = [',
    ]
    for group in groups:
        lines.append('  {')
        lines.append(f"    id: {ts_string(group['id'])}, title: {ts_string(group['title'])},")
        lines.append('    stickers: [')
        for m in metas:
            if m['group'] != group['id']:
                continue
            lines.append('      {')
            lines.append(f"        id: {ts_string(m['id'])}, group: {ts_string(m['group'])}, label: {ts_string(m['label'])},")
            lines.append('        lines: [' + ', '.join(ts_string(s) for s in m['lines']) + '],')
            lines.append(f"        width: {m['width']}, height: {m['height']}, cols: {m['cols']},")
            lines.append('        frameDurations: [' + ', '.join(str(d) for d in m['frameDurations']) + '],')
            lines.append(f"        cycleMs: {m['cycleMs']}, loopCount: {m['loopCount']}, durationMs: {m['durationMs']},")
            lines.append('      },')
        lines.append('    ],')
        lines.append('  },')
    lines += [
        '];',
        '',
        'export const STICKER_META: readonly StickerMeta[] = STICKER_GROUPS.flatMap(group => group.stickers);',
        '',
    ]
    (ROOT / 'src/stickerCatalog.ts').write_text('\n'.join(lines), encoding='utf-8')

    # stickerAssets.ts
    assets = ['/** 由 tools/stickers/build_stickers.py 生成，请勿手工编辑。 */'] + asset_imports + [
        '',
        'export const STICKER_URLS: Record<string, string> = {',
    ] + asset_entries + ['};', '']
    (ROOT / 'src/stickerAssets.ts').write_text('\n'.join(assets), encoding='utf-8')
    print(f"done: {len(metas)} stickers, {total_frames} frames, {total_bytes} bytes")
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
