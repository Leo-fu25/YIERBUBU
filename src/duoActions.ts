/**
 * 一二和布布的双人互动动作：打屁屁 / 抱抱转圈圈 / 相互骑。
 * 角色与表情全部来自 duoPoses.ts 中按参考图描摹的 Canvas 2D 矢量路径（Path2D），
 * 这里只负责分层填充、旋转/挤压/换色等变换与爱心、星星、灰尘等矢量特效。
 */
import { hugScene, rideScene, spankScene, type DuoSceneData } from './duoPoses';

export type DuoActionKind = 'spank' | 'hugSpin' | 'ride';

export const DUO_ACTION_MS: Record<DuoActionKind, number> = {
  spank: 2_800,
  hugSpin: 3_800,
  ride: 5_200,
};

export const DUO_ACTION_LABELS: Record<DuoActionKind, string> = {
  spank: '打屁屁',
  hugSpin: '抱抱转圈圈',
  ride: '相互骑',
};

type PaintMaterial = 'white' | 'brown' | 'orange' | 'pink' | 'red' | 'ink';
type Palette = Record<PaintMaterial, string>;

const BASE_PALETTE: Palette = {
  white: '#fdfcfa',
  brown: '#dca688',
  orange: '#f6be84',
  pink: '#fac0ba',
  red: '#f28088',
  ink: '#553226',
};

/** 相互骑下半段对调两位角色的毛色与腮红，让一二骑到布布背上。 */
const SWAPPED_PALETTE: Palette = {
  white: '#dca688',
  brown: '#fdfcfa',
  orange: '#fac0ba',
  pink: '#f6be84',
  red: '#f28088',
  ink: '#553226',
};

const HEART_PATH = new Path2D(
  'M 0 0.86 C -0.95 -0.04 -0.88 -0.72 -0.42 -0.72 C -0.17 -0.72 -0.03 -0.55 0 -0.4 '
  + 'C 0.03 -0.55 0.17 -0.72 0.42 -0.72 C 0.88 -0.72 0.95 -0.04 0 0.86 Z',
);
const SPARKLE_PATH = new Path2D(
  'M 0 -1 L 0.2 -0.2 L 1 0 L 0.2 0.2 L 0 1 L -0.2 0.2 L -1 0 L -0.2 -0.2 Z',
);
const SHADOW_PATH = new Path2D(
  'M -1 0 C -1 -0.55 -0.55 -0.92 0 -0.92 C 0.55 -0.92 1 -0.55 1 0 '
  + 'C 1 0.55 0.55 0.92 0 0.92 C -0.55 0.92 -1 0.55 -1 0 Z',
);
const DUST_PATH = new Path2D(
  'M -1 0.18 C -1.12 -0.2 -0.62 -0.54 -0.24 -0.32 C -0.02 -0.8 0.58 -0.76 0.72 -0.34 '
  + 'C 1.14 -0.38 1.28 0 1 0.28 C 0.8 0.52 0.4 0.46 0.2 0.4 C 0 0.62 -0.7 0.56 -1 0.18 Z',
);
const SWOOSH_PATH = new Path2D(
  'M -1 0.1 C -0.72 -0.42 -0.2 -0.68 0.36 -0.66 C 0.52 -0.65 0.64 -0.58 0.72 -0.48 '
  + 'C 0.48 -0.52 0.2 -0.5 -0.06 -0.4 C -0.42 -0.26 -0.74 0 -0.9 0.32 C -0.96 0.28 -1 0.2 -1 0.1 Z',
);

const scenePathCache = new WeakMap<DuoSceneData, Path2D[]>();

function scenePaths(scene: DuoSceneData): Path2D[] {
  const cached = scenePathCache.get(scene);
  if (cached) return cached;
  const paths = scene.layers.map((layer) => new Path2D(layer.d));
  scenePathCache.set(scene, paths);
  return paths;
}

function fillScene(ctx: CanvasRenderingContext2D, scene: DuoSceneData, palette: Palette): void {
  const paths = scenePaths(scene);
  scene.layers.forEach((layer, index) => {
    if (layer.material === 'text') return;
    ctx.fillStyle = palette[layer.material];
    ctx.fill(paths[index], 'evenodd');
  });
}

function fillSceneText(ctx: CanvasRenderingContext2D, scene: DuoSceneData, color: string): void {
  const paths = scenePaths(scene);
  scene.layers.forEach((layer, index) => {
    if (layer.material !== 'text') return;
    ctx.fillStyle = color;
    ctx.fill(paths[index], 'evenodd');
  });
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, alpha = 1, rotation = 0): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(size, size);
  ctx.fillStyle = color;
  ctx.fill(HEART_PATH);
  ctx.restore();
}

function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, alpha = 1, rotation = 0): void {
  if (alpha <= 0 || radius <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(radius, radius);
  ctx.fillStyle = color;
  ctx.fill(SPARKLE_PATH);
  ctx.restore();
}

function drawGroundShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha = 0.1): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  ctx.fillStyle = '#503b32';
  ctx.fill(SHADOW_PATH);
  ctx.restore();
}

// ---------------- 抱抱转圈圈 ----------------
function drawHugSpin(ctx: CanvasRenderingContext2D, elapsedMs: number, durationMs: number): void {
  const progress = Math.max(0, Math.min(1, elapsedMs / durationMs));
  const fade = Math.min(1, elapsedMs / 160, (durationMs - elapsedMs) / 200);
  const angle = progress * Math.PI * 2 * 1.5;
  const bounce = Math.abs(Math.sin(progress * Math.PI * 4)) * 8;
  const scale = 1.15;
  const pivotX = hugScene.width * 0.5;
  const pivotY = hugScene.height * 0.52;

  ctx.save();
  ctx.globalAlpha *= Math.max(0, fade);
  drawGroundShadow(ctx, 300, 456, 166 + bounce * 1.4, 22, 0.1);

  // 旋转残影弧线
  ctx.save();
  ctx.translate(300, 330 - bounce);
  ctx.rotate(angle + 1.15);
  ctx.fillStyle = 'rgba(242, 145, 168, .32)';
  ctx.scale(170, 128);
  ctx.fill(SWOOSH_PATH);
  ctx.restore();

  ctx.save();
  ctx.translate(300, 330 - bounce);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.translate(-pivotX, -pivotY);
  fillScene(ctx, hugScene, BASE_PALETTE);
  ctx.restore();

  // 飘在上方的心心
  const heartPulse = 1 + Math.sin(elapsedMs / 170) * 0.12;
  drawHeart(ctx, 300, 164 - 8 * Math.sin(progress * Math.PI * 3), 26 * heartPulse, '#f58aa5', 1, Math.sin(elapsedMs / 300) * 0.15);
  for (let i = 0; i < 5; i += 1) {
    const phase = (elapsedMs / 900 + i * 0.2) % 1;
    const sx = 300 + Math.cos(i * 1.9 + elapsedMs / 420) * (132 + phase * 36);
    const sy = 220 + Math.sin(i * 2.3 + elapsedMs / 360) * 70 - phase * 30;
    drawSparkle(ctx, sx, sy, 12 * (1 - phase * 0.35), i % 2 === 0 ? '#ffd86b' : '#ffb1c5', (1 - phase) * 0.9, elapsedMs / 500 + i);
  }
  ctx.restore();
}

// ---------------- 打屁屁 ----------------
function drawSpank(ctx: CanvasRenderingContext2D, elapsedMs: number, durationMs: number): void {
  const period = 720;
  const cycle = elapsedMs % period;
  const hitAt = period * 0.6;
  const impactAge = cycle >= hitAt ? cycle - hitAt : Infinity;
  const recentHit = impactAge < 280;
  const jolt = recentHit ? Math.exp(-impactAge / 110) * Math.sin(impactAge / 24) : 0;
  const bounce = recentHit ? Math.sin((impactAge / 280) * Math.PI) * 7 : 0;
  const fade = Math.min(1, elapsedMs / 160, (durationMs - elapsedMs) / 200);
  const scale = 1.34;
  const pivotX = spankScene.width * 0.5;
  const pivotY = spankScene.height * 0.54;

  ctx.save();
  ctx.globalAlpha *= Math.max(0, fade);
  drawGroundShadow(ctx, 300, 466, 214, 24, 0.1);

  ctx.save();
  ctx.translate(300 + jolt * 3.5, 334 + bounce * 0.35);
  ctx.rotate(jolt * 0.018);
  ctx.scale(scale * (1 - jolt * 0.012), scale * (1 + jolt * 0.008));
  ctx.translate(-pivotX, -pivotY);
  fillScene(ctx, spankScene, BASE_PALETTE);

  // 参考图里的“啪！”作为独立矢量图层，每个节拍放大弹出
  let pop = 0.9 + 0.1 * Math.min(1, cycle / hitAt);
  let textAlpha = 0.95;
  if (recentHit) {
    const u = impactAge / 280;
    pop = 1 + 0.24 * Math.sin(u * Math.PI);
    textAlpha = 1 - 0.15 * u;
  }
  ctx.save();
  ctx.globalAlpha *= textAlpha;
  ctx.translate(64, 136);
  ctx.rotate(-0.035 + jolt * 0.03);
  ctx.scale(pop, pop);
  ctx.translate(-64, -136);
  fillSceneText(ctx, spankScene, BASE_PALETTE.ink);
  ctx.restore();

  // 拍击瞬间的小星星
  if (recentHit) {
    const u = impactAge / 280;
    const alpha = 1 - u;
    for (let i = 0; i < 4; i += 1) {
      const angle = -0.7 + i * 0.55;
      drawSparkle(
        ctx,
        158 + Math.cos(angle) * (56 + u * 18),
        150 + Math.sin(angle) * (44 + u * 14),
        9 * (0.6 + alpha * 0.6),
        '#f6b24a',
        alpha,
        u * 2,
      );
    }
  }
  ctx.restore();
  ctx.restore();
}

// ---------------- 相互骑（轮流换人当大马） ----------------
function drawRide(ctx: CanvasRenderingContext2D, elapsedMs: number, durationMs: number): void {
  const half = durationMs / 2;
  const firstHalf = elapsedMs < half;
  const local = firstHalf ? elapsedMs : elapsedMs - half;
  const progress = Math.max(0, Math.min(1, local / half));
  const dir = firstHalf ? 1 : -1;
  const x = 300 + dir * Math.sin(progress * Math.PI) * 68;
  const stride = local / 120;
  const bob = Math.abs(Math.sin(stride)) * 9;
  const rock = Math.sin(stride) * 0.028;
  const fade = Math.min(1, elapsedMs / 160, (durationMs - elapsedMs) / 200);
  const scale = 1.88;
  const pivotX = rideScene.width * 0.46;
  const pivotY = rideScene.height * 0.6;

  ctx.save();
  ctx.globalAlpha *= Math.max(0, fade);
  drawGroundShadow(ctx, x, 454, 158, 22, 0.11);

  // 身后扬起的灰尘
  for (let i = 0; i < 4; i += 1) {
    const phase = ((local / 640) + i * 0.25) % 1;
    const dustX = x - dir * (100 + phase * 90);
    const dustY = 436 - phase * 16;
    const size = 15 + phase * 12;
    ctx.save();
    ctx.globalAlpha *= (1 - phase) * 0.6;
    ctx.translate(dustX, dustY);
    ctx.scale(size, size * 0.72);
    ctx.fillStyle = '#ead4c5';
    ctx.fill(DUST_PATH);
    ctx.strokeStyle = 'rgba(85, 50, 38, .22)';
    ctx.lineWidth = 4;
    ctx.stroke(DUST_PATH);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, 344 - bob);
  // 原图朝左；向右走时整体镜像，向左走时保持原方向
  ctx.scale(-dir * scale, scale);
  ctx.rotate(rock);
  ctx.translate(-pivotX, -pivotY);
  fillScene(ctx, rideScene, firstHalf ? BASE_PALETTE : SWAPPED_PALETTE);
  ctx.restore();

  // 换人瞬间的星星与爱心
  const nearMid = Math.abs(elapsedMs - half);
  if (nearMid < 260) {
    const u = 1 - nearMid / 260;
    for (let i = 0; i < 5; i += 1) {
      const angle = (i * Math.PI * 2) / 5 + elapsedMs / 220;
      drawSparkle(
        ctx,
        300 + Math.cos(angle) * (74 + (1 - u) * 30),
        276 + Math.sin(angle) * (42 + (1 - u) * 20),
        15 * u + 4,
        '#ffd86b',
        u,
        u * 2,
      );
    }
    drawHeart(ctx, 300, 238, 24 * u + 6, '#f47c9b', u);
  }
  ctx.restore();
}

export function drawDuoAction(
  ctx: CanvasRenderingContext2D,
  kind: DuoActionKind,
  elapsedMs: number,
  _current: '一二' | '布布',
): void {
  const duration = DUO_ACTION_MS[kind];
  if (elapsedMs < 0 || elapsedMs > duration) return;
  ctx.save();
  if (kind === 'spank') drawSpank(ctx, elapsedMs, duration);
  else if (kind === 'hugSpin') drawHugSpin(ctx, elapsedMs, duration);
  else drawRide(ctx, elapsedMs, duration);
  ctx.restore();
}
