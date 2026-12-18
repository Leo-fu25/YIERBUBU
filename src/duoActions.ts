/**
 * 一二和布布表情动图：逐帧播放从原版 GIF 提取的无损 WebP 帧雪碧图。
 * 图像资源按动作首次使用时懒加载；保留原图分辨率、线条与文字，比自动描摹更清晰。
 */
import { STICKER_META } from './stickerMeta';
import { STICKER_URLS } from './stickerLoaders';

export type DuoActionKind = string;

export const DUO_ACTION_IDS: readonly DuoActionKind[] = STICKER_META.map(meta => meta.id);

export const DUO_ACTION_LABELS: Record<string, string> = Object.fromEntries(
  STICKER_META.map(meta => [meta.id, meta.label]),
);

export const DUO_ACTION_MS: Record<string, number> = Object.fromEntries(
  STICKER_META.map(meta => [meta.id, meta.durationMs]),
);

export const DUO_ACTION_LINES: Record<string, readonly string[]> = Object.fromEntries(
  STICKER_META.map(meta => [meta.id, meta.lines]),
);

const META_BY_ID = new Map(STICKER_META.map(meta => [meta.id, meta]));

const images = new Map<string, HTMLImageElement>();
const loading = new Map<string, Promise<void>>();

export function isDuoActionReady(kind: DuoActionKind): boolean {
  const image = images.get(kind);
  return Boolean(image && image.complete && image.naturalWidth > 0);
}

export function preloadDuoAction(kind: DuoActionKind): Promise<void> {
  if (isDuoActionReady(kind)) return Promise.resolve();
  const existing = loading.get(kind);
  if (existing) return existing;
  const url = STICKER_URLS[kind];
  if (!url) return Promise.reject(new Error(`unknown sticker action: ${kind}`));
  const image = new Image();
  image.decoding = 'async';
  const promise = new Promise<void>((resolve, reject) => {
    image.onload = () => {
      images.set(kind, image);
      loading.delete(kind);
      resolve();
    };
    image.onerror = () => {
      loading.delete(kind);
      reject(new Error(`failed to load sticker sprite: ${kind}`));
    };
    image.src = url;
  });
  loading.set(kind, promise);
  return promise;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function drawDuoAction(
  ctx: CanvasRenderingContext2D,
  kind: DuoActionKind,
  elapsedMs: number,
  _current: '一二' | '布布',
): void {
  const meta = META_BY_ID.get(kind);
  if (!meta || elapsedMs < 0 || elapsedMs > meta.durationMs) return;
  const image = images.get(kind);
  if (!image || !image.complete || image.naturalWidth === 0) return;

  let t = elapsedMs % meta.cycleMs;
  let frameIndex = 0;
  while (frameIndex < meta.frameDurations.length - 1 && t >= meta.frameDurations[frameIndex]) {
    t -= meta.frameDurations[frameIndex];
    frameIndex += 1;
  }
  const index = Math.min(frameIndex, meta.frameDurations.length - 1);
  const col = index % meta.cols;
  const row = Math.floor(index / meta.cols);

  const fadeIn = clamp01(elapsedMs / 110);
  const fadeOut = clamp01((meta.durationMs - elapsedMs) / 150);
  const alpha = Math.min(1, fadeIn, fadeOut);
  const pop = 0.92 + 0.08 * easeOutBack(clamp01(elapsedMs / 240));
  // 与坐在电脑前的基础角色保持同一视觉尺寸（基础角色在场景中约 360 单位高），并随窗口尺寸设置一起缩放。
  const fit = Math.min(400 / meta.width, 352 / meta.height);

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(300, 318);
  ctx.scale(pop, pop);
  ctx.scale(fit, fit);
  ctx.translate(-meta.width / 2, -meta.height / 2);
  ctx.drawImage(
    image,
    col * meta.width,
    row * meta.height,
    meta.width,
    meta.height,
    0,
    0,
    meta.width,
    meta.height,
  );
  ctx.restore();
}
