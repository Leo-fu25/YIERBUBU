/**
 * 一二和布布的双人互动动作：打屁屁 / 抱抱转圈圈 / 相互骑。
 * 角色素材来自 duoPoses.ts 中按参考图描摹的硬编码 Canvas 2D 矢量路径（Path2D），
 * 这里把每个动作拆成可独立活动的部件做关键帧动画（挥爪/受击回弹/挤压旋转/颠簸换乘），
 * 并叠加同样用硬编码 Path2D 绘制的爱心、星星、灰尘等特效。
 */
import { hugScene, rideScene, spankScene, type DuoSceneData, type DuoPart } from './duoPoses';

export type DuoActionKind = 'spank' | 'hugSpin' | 'ride';

export const DUO_ACTION_MS: Record<DuoActionKind, number> = {
  spank: 2_800,
  hugSpin: 4_200,
  ride: 5_600,
};

export const DUO_ACTION_LABELS: Record<DuoActionKind, string> = {
  spank: '打屁屁',
  hugSpin: '抱抱转圈圈',
  ride: '相互骑',
};

type PaintMaterial = 'white' | 'brown' | 'orange' | 'pink' | 'red' | 'ink';
type Palette = Record<PaintMaterial, string>;

const BASE_PALETTE: Palette = {
  white: '#fffefd',
  brown: '#e4ad92',
  orange: '#feca8c',
  pink: '#ffc2bb',
  red: '#ff8a8a',
  ink: '#48241c',
};

/** 相互骑后半段对调两位角色的毛色与腮红，让一二骑到布布背上。 */
const SWAPPED_PALETTE: Palette = {
  white: '#e4ad92',
  brown: '#fffefd',
  orange: '#ffc2bb',
  pink: '#feca8c',
  red: '#ff8a8a',
  ink: '#48241c',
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
const RING_PATH = new Path2D(
  'M 0 -1 C 0.55 -1 1 -0.55 1 0 C 1 0.55 0.55 1 0 1 C -0.55 1 -1 0.55 -1 0 '
  + 'C -1 -0.55 -0.55 -1 0 -1 Z M 0 -0.72 C -0.4 -0.72 -0.72 -0.4 -0.72 0 '
  + 'C -0.72 0.4 -0.4 0.72 0 0.72 C 0.4 0.72 0.72 0.4 0.72 0 C 0.72 -0.4 0.4 -0.72 0 -0.72 Z',
);
const DROP_PATH = new Path2D(
  'M 0 1 C 0.65 1 1 0.4 1 -0.12 C 1 -0.55 0.45 -0.72 0 -1 C -0.45 -0.72 -1 -0.55 -1 -0.12 '
  + 'C -1 0.4 -0.65 1 0 1 Z',
);
const STREAK_PATH = new Path2D(
  'M -1 0 C -0.55 -0.16 0.35 -0.14 1 0 C 0.35 0.14 -0.55 0.16 -1 0 Z',
);
// 布布挥动的手臂与爪子（局部坐标：肩部在原点，手臂沿 +x 伸出）
const ARM_INK_PATH = new Path2D(
  'M -6 -17 C 24 -24 58 -23 86 -15 C 98 -11 105 -3 102 5 C 60 22 24 22 -6 15 Z',
);
const ARM_FUR_PATH = new Path2D(
  'M 0 -11 C 24 -17 56 -16 82 -10 C 92 -7 97 0 93 6 C 58 16 24 16 0 10 Z',
);
const PAW_INK_PATH = new Path2D(
  'M 85 -20 C 102 -27 120 -19 122 -2 C 124 15 108 24 90 20 C 79 17 76 7 80 -4 C 82 -11 82 -16 85 -20 Z',
);
const PAW_FUR_PATH = new Path2D(
  'M 91 -14 C 103 -18 113 -12 114 -1 C 115 10 104 16 93 13 C 84 11 83 4 86 -3 C 88 -8 88 -11 91 -14 Z',
);

const scenePathCache = new WeakMap<DuoSceneData, Path2D[]>();

function scenePaths(scene: DuoSceneData): Path2D[] {
  const cached = scenePathCache.get(scene);
  if (cached) return cached;
  const paths = scene.layers.map((layer) => new Path2D(layer.d));
  scenePathCache.set(scene, paths);
  return paths;
}

function drawPart(
  ctx: CanvasRenderingContext2D,
  scene: DuoSceneData,
  palette: Palette,
  part: DuoPart,
  transform: (ctx: CanvasRenderingContext2D) => void,
): void {
  const paths = scenePaths(scene);
  ctx.save();
  transform(ctx);
  scene.layers.forEach((layer, index) => {
    if (layer.part !== part || layer.material === 'text') return;
    ctx.fillStyle = palette[layer.material];
    ctx.fill(paths[index], 'evenodd');
  });
  ctx.restore();
}

function drawSceneText(ctx: CanvasRenderingContext2D, scene: DuoSceneData, color: string, transform: (ctx: CanvasRenderingContext2D) => void): void {
  const paths = scenePaths(scene);
  ctx.save();
  transform(ctx);
  scene.layers.forEach((layer, index) => {
    if (layer.material !== 'text') return;
    ctx.fillStyle = color;
    ctx.fill(paths[index], 'evenodd');
  });
  ctx.restore();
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

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, alpha: number, color = '#ffd86b'): void {
  if (alpha <= 0 || radius <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(radius, radius);
  ctx.fillStyle = color;
  ctx.fill(RING_PATH, 'evenodd');
  ctx.restore();
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOut(value: number): number {
  const t = clamp01(value);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOut(value: number): number {
  const t = clamp01(value);
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(value: number): number {
  const t = clamp01(value);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// ============================================================
// 抱抱转圈圈：先贴脸蹭蹭，再加速旋转两圈，落地晃悠悠收尾
// ============================================================
function drawHugSpin(ctx: CanvasRenderingContext2D, elapsedMs: number, durationMs: number): void {
  const fade = Math.min(1, elapsedMs / 140, (durationMs - elapsedMs) / 200);
  const pivotX = hugScene.width * 0.5;
  const pivotY = hugScene.height * 0.52;
  const scale = 1.15;
  const hugPhaseEnd = 550;
  const spinEnd = 3400;

  let spinProgress = 0;
  if (elapsedMs >= hugPhaseEnd && elapsedMs < spinEnd) {
    spinProgress = easeInOut((elapsedMs - hugPhaseEnd) / (spinEnd - hugPhaseEnd));
  } else if (elapsedMs >= spinEnd) {
    spinProgress = 1;
  }
  // 抱在一起原地转圈：用横向压扁/镜像模拟绕竖直轴转身，人物始终正面朝上不翻倒
  const yaw = spinProgress * Math.PI * 2 * 2;
  let hop = 0;
  let squashX = 1;
  let squashY = 1;
  let pairTilt = 0;
  let squeeze = 0;
  let wobble = 0;
  let orbitX = 0;

  if (elapsedMs < hugPhaseEnd) {
    const t = elapsedMs / hugPhaseEnd;
    const pulse = Math.sin(t * Math.PI * 2);
    pairTilt = Math.sin(t * Math.PI * 3) * 0.05;
    squashX = 1 + pulse * 0.035;
    squashY = 1 - pulse * 0.03;
    squeeze = 2.5 + pulse * 2.5;
    wobble = Math.sin(t * Math.PI * 4) * 0.05;
  } else if (elapsedMs < spinEnd) {
    const s = (elapsedMs - hugPhaseEnd) / (spinEnd - hugPhaseEnd);
    const speed = Math.sin(s * Math.PI);
    hop = Math.abs(Math.sin(yaw / 2)) * 22 * speed + Math.abs(Math.sin(s * Math.PI * 3)) * 10;
    squashX = 1 - speed * 0.02;
    squashY = 1 + speed * 0.045;
    squeeze = 2 + Math.sin(elapsedMs / 150) * 2;
    wobble = Math.sin(yaw) * 0.05;
    pairTilt = Math.sin(yaw) * 0.055 + Math.sin(s * Math.PI * 4) * 0.018;
    orbitX = Math.sin(yaw / 2) * 20;
  } else {
    const t = clamp01((elapsedMs - spinEnd) / (durationMs - spinEnd));
    const land = Math.sin(clamp01(t / 0.35) * Math.PI);
    squashX = 1 + land * 0.08;
    squashY = 1 - land * 0.1;
    pairTilt = Math.sin(t * Math.PI * 5) * (1 - t) * 0.08;
    hop = Math.sin(clamp01((t - 0.1) / 0.45) * Math.PI) * 13 * (1 - t);
    squeeze = 4 + Math.sin(t * Math.PI * 3) * 1.5;
    wobble = Math.sin(t * Math.PI * 6) * (1 - t) * 0.06;
  }

  const drawPair = (valueYaw: number, x: number, y: number, tilt: number, sx: number, sy: number, sq: number, wob: number, alpha: number) => {
    const turn = Math.cos(valueYaw);
    const width = 0.34 + 0.66 * Math.abs(turn);
    const facing = turn >= 0 ? width : -width;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(scale * sx * facing, scale * sy);
    ctx.translate(-pivotX, -pivotY);
    drawPart(ctx, hugScene, BASE_PALETTE, 'brown', (c) => {
      c.translate(76, 132);
      c.rotate(-0.035 * (sq / 4) + wob);
      c.translate(sq, Math.sin(elapsedMs / 160) * 1.4);
      c.translate(-76, -132);
    });
    drawPart(ctx, hugScene, BASE_PALETTE, 'white', (c) => {
      c.translate(170, 130);
      c.rotate(0.035 * (sq / 4) - wob);
      c.translate(-sq, -Math.sin(elapsedMs / 160) * 1.4);
      c.translate(-170, -130);
    });
    ctx.restore();
  };

  ctx.save();
  ctx.globalAlpha *= Math.max(0, fade);

  const shadowRx = 166 * (1 - hop / 160) + squashX * 6;
  drawGroundShadow(ctx, 300 + orbitX * 0.5, 458, shadowRx, 21, 0.1 - hop / 1400);

  // 原地旋转残影（同样保持正面朝上的半透明姿态）
  if (spinProgress > 0.02 && spinProgress < 0.99) {
    for (let i = 2; i >= 1; i -= 1) {
      drawPair(yaw - i * 0.85, 300 + orbitX, 330 - hop * 0.85, pairTilt, squashX, squashY, squeeze, wobble, 0.12 / i);
    }
  }

  // 脚边旋转的环形气流
  if (spinProgress > 0.02 && spinProgress < 0.98) {
    const spinSpeed = Math.sin(clamp01((elapsedMs - hugPhaseEnd) / (spinEnd - hugPhaseEnd)) * Math.PI);
    ctx.save();
    ctx.translate(300 + orbitX * 0.5, 408 - hop * 0.35);
    ctx.globalAlpha *= clamp01(spinSpeed * 1.2) * 0.9;
    ctx.save();
    ctx.scale(182 + Math.sin(yaw) * 14, 36);
    ctx.fillStyle = 'rgba(242, 145, 168, .42)';
    ctx.fill(SWOOSH_PATH);
    ctx.restore();
    ctx.save();
    ctx.scale(140 - Math.sin(yaw) * 10, 26);
    ctx.rotate(0.2);
    ctx.fillStyle = 'rgba(255, 216, 107, .55)';
    ctx.fill(SWOOSH_PATH);
    ctx.restore();
    ctx.restore();
  }

  drawPair(yaw, 300 + orbitX, 330 - hop, pairTilt, squashX, squashY, squeeze, wobble, 1);

  // 蹭蹭阶段的小心心
  if (elapsedMs < hugPhaseEnd + 500) {
    for (let i = 0; i < 3; i += 1) {
      const t = clamp01((elapsedMs - i * 120) / 700);
      if (t <= 0 || t >= 1) continue;
      const side = i % 2 === 0 ? -1 : 1;
      drawHeart(ctx, 300 + side * (42 + t * 46), 208 - t * 96, 11 + t * 4, '#f58aa5', Math.sin(t * Math.PI), side * t * 0.4);
    }
  }

  // 主爱心与环绕星星
  const heartPulse = 1 + Math.sin(elapsedMs / 170) * 0.14;
  drawHeart(ctx, 300 + orbitX * 0.6, 172 - hop * 0.25 - 8 * Math.abs(Math.sin(yaw / 2)), 26 * heartPulse, '#f58aa5', 1, Math.sin(elapsedMs / 300) * 0.16);
  for (let i = 0; i < 6; i += 1) {
    const phase = (elapsedMs / 1000 + i * 0.17) % 1;
    const orbit = i * 1.05 + elapsedMs / 380;
    const sx = 300 + Math.cos(orbit) * (122 + phase * 46);
    const sy = 268 + Math.sin(orbit * 1.3) * (60 + phase * 18) - phase * 34;
    drawSparkle(ctx, sx, sy, 11 * (1 - phase * 0.35), i % 2 === 0 ? '#ffd86b' : '#ffb1c5', (1 - phase) * 0.9, elapsedMs / 500 + i);
  }

  if (elapsedMs >= spinEnd) {
    const t = clamp01((elapsedMs - spinEnd) / 600);
    drawRing(ctx, 300, 440, 80 + t * 130, (1 - t) * 0.45, '#ffd86b');
  }
  ctx.restore();
}

// ============================================================
// 打屁屁：布布蓄力后仰 → 快速前倾拍下，一二受击压扁回弹
// ============================================================
function drawSpank(ctx: CanvasRenderingContext2D, elapsedMs: number, durationMs: number): void {
  const period = 700;
  const cycle = elapsedMs % period;
  const hitAt = period * 0.62;
  const impactAge = cycle >= hitAt ? cycle - hitAt : Infinity;
  const recentHit = impactAge < 380;
  const fade = Math.min(1, elapsedMs / 120, (durationMs - elapsedMs) / 180);
  const scale = 1.34;
  const pivotX = spankScene.width * 0.5;
  const pivotY = spankScene.height * 0.54;

  // 布布（右）关键帧：蓄力后仰 → 快速前倾拍下 → 保持 → 收回
  let brownRock = 0;
  let brownX = 0;
  let brownY = 0;
  let brownSquash = 0;
  if (cycle < hitAt * 0.72) {
    const t = easeOut(cycle / (hitAt * 0.72));
    brownRock = 0.085 * t;
    brownX = 5 * t;
    brownY = -3 * t;
    brownSquash = -0.015 * t;
  } else if (cycle < hitAt) {
    const t = (cycle - hitAt * 0.72) / (hitAt - hitAt * 0.72);
    const swing = t * t;
    brownRock = lerp(0.085, -0.155, swing);
    brownX = lerp(5, -17, swing);
    brownY = lerp(-3, 2, swing);
    brownSquash = lerp(-0.015, 0.02, swing);
  } else if (cycle < hitAt + 120) {
    brownRock = -0.155 + Math.sin((cycle - hitAt) / 120 * Math.PI * 2) * 0.015;
    brownX = -17;
    brownY = 2;
    brownSquash = 0.02;
  } else {
    const t = easeInOut((cycle - hitAt - 120) / (period - hitAt - 120));
    brownRock = lerp(-0.155, 0, t);
    brownX = lerp(-17, 0, t);
    brownY = lerp(2, 0, t);
    brownSquash = lerp(0.02, 0, t);
  }

  // 一二（左）受击：压扁 + 弹跳回弹
  let whiteSquash = 0;
  let whiteLift = 0;
  let whiteRock = 0;
  if (recentHit) {
    const decay = Math.exp(-impactAge / 120);
    whiteSquash = Math.sin((impactAge / 110) * Math.PI) * 0.085 * decay + Math.sin(impactAge / 28) * 0.025 * decay;
    whiteLift = Math.sin(clamp01(impactAge / 200) * Math.PI) * 6;
    whiteRock = Math.sin(impactAge / 30) * 0.035 * decay;
  } else if (cycle < hitAt) {
    // 等待挨打时轻轻发抖
    const t = cycle / hitAt;
    whiteSquash = Math.sin(cycle / 45) * 0.004 * t;
    whiteRock = Math.sin(cycle / 70) * 0.008 * t;
  }

  ctx.save();
  ctx.globalAlpha *= Math.max(0, fade);
  drawGroundShadow(ctx, 300, 466, 214 - whiteLift, 23, 0.1);

  ctx.save();
  ctx.translate(300, 334);
  ctx.rotate(Math.sin(elapsedMs / 500) * 0.006 + (recentHit ? Math.sin(impactAge / 26) * 0.008 * Math.exp(-impactAge / 110) : 0));
  ctx.scale(scale, scale);
  ctx.translate(-pivotX, -pivotY);

  // 布布（右）
  drawPart(ctx, spankScene, BASE_PALETTE, 'brown', (c) => {
    c.translate(176 + brownX, 232 + brownY);
    c.rotate(brownRock);
    c.scale(1 + brownSquash, 1 - brownSquash * 0.6);
    c.translate(-176, -232);
  });
  // 一二（左）
  drawPart(ctx, spankScene, BASE_PALETTE, 'white', (c) => {
    c.translate(92, 252 - whiteLift);
    c.rotate(whiteRock);
    c.scale(1 + whiteSquash, 1 - whiteSquash);
    c.translate(-92, -252);
  });

  // 布布挥动的手臂：独立矢量部件，蓄力抬起 → 落下拍中 → 收回
  const shoulder = { x: 220, y: 160 };
  const restAngle = 0.5;
  const raiseAngle = -0.9;
  const hitAngle = 2.55;
  let armAngle = restAngle;
  if (cycle < hitAt * 0.72) {
    armAngle = lerp(restAngle, raiseAngle, easeOut(cycle / (hitAt * 0.72)));
  } else if (cycle < hitAt) {
    const t = (cycle - hitAt * 0.72) / (hitAt - hitAt * 0.72);
    armAngle = lerp(raiseAngle, hitAngle, t * t);
  } else if (cycle < hitAt + 120) {
    armAngle = hitAngle + Math.sin((cycle - hitAt) / 120 * Math.PI * 2) * 0.03;
  } else {
    const t = easeInOut((cycle - hitAt - 120) / (period - hitAt - 120));
    armAngle = lerp(hitAngle, restAngle, t);
  }
  const drawSlapArm = (angle: number, alpha = 1) => {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(shoulder.x, shoulder.y);
    ctx.rotate(angle);
    ctx.scale(0.58, 0.58);
    ctx.fillStyle = BASE_PALETTE.ink;
    ctx.fill(ARM_INK_PATH);
    ctx.fill(PAW_INK_PATH);
    ctx.fillStyle = BASE_PALETTE.brown;
    ctx.fill(ARM_FUR_PATH);
    ctx.fill(PAW_FUR_PATH);
    ctx.restore();
  };
  // 挥动过程的残影
  if (cycle >= hitAt * 0.72 && cycle < hitAt + 140) {
    const smearAlpha = cycle < hitAt
      ? clamp01((cycle - hitAt * 0.72) / (hitAt - hitAt * 0.72))
      : Math.max(0, 1 - (cycle - hitAt) / 140);
    for (let i = 1; i <= 2; i += 1) {
      drawSlapArm(armAngle - i * 0.18, smearAlpha * (0.28 / i));
    }
  }
  drawSlapArm(armAngle, 1);

  // 参考图里的“啪!”独立图层：拍中瞬间弹出
  if (cycle >= hitAt - 30) {
    const age = Math.max(0, cycle - hitAt);
    const popIn = easeOutBack(clamp01(age / 110));
    const pop = 0.55 + popIn * 0.45 + Math.sin(clamp01(age / 190) * Math.PI) * 0.22;
    const alpha = clamp01(age / 50) * (age > 380 ? Math.max(0.15, 1 - clamp01((age - 380) / 160) * 0.85) : 1);
    drawSceneText(ctx, spankScene, BASE_PALETTE.ink, (c) => {
      c.globalAlpha *= alpha;
      c.translate(64, 136);
      c.rotate(-0.035 + (1 - popIn) * 0.2);
      c.scale(pop, pop);
      c.translate(-64, -136);
    });
  }

  // 受击特效：扩散光环、星星、手掌红印、飞出的汗珠
  if (recentHit) {
    const u = clamp01(impactAge / 380);
    const alpha = 1 - u;
    drawRing(ctx, 150, 190, 16 + easeOut(u) * 54, alpha * 0.6, '#f6b24a');
    for (let i = 0; i < 5; i += 1) {
      const angle = -2.3 + i * 0.62;
      const distance = 30 + easeOut(u) * 56;
      drawSparkle(
        ctx,
        150 + Math.cos(angle) * distance,
        190 + Math.sin(angle) * distance * 0.75,
        10 * (0.4 + alpha * 0.8),
        i % 2 === 0 ? '#f6b24a' : '#f58aa5',
        alpha,
        u * 2.2 + i,
      );
    }
    // 红手印
    ctx.save();
    ctx.globalAlpha *= alpha * 0.5;
    ctx.fillStyle = '#f58aa5';
    ctx.translate(152, 196);
    ctx.rotate(-0.25);
    ctx.scale(13 + u * 5, 17 + u * 6);
    ctx.fill(SHADOW_PATH);
    ctx.restore();
    // 汗珠
    for (let i = 0; i < 3; i += 1) {
      const d = clamp01((impactAge - i * 30) / 320);
      if (d <= 0 || d >= 1) continue;
      ctx.save();
      ctx.globalAlpha *= (1 - d) * 0.9;
      ctx.translate(84 + i * 10 + Math.sin(d * 6 + i) * 8, 188 - d * 42 + i * 10);
      ctx.rotate(0.4 + i * 0.3);
      ctx.scale(4.2, 6.2);
      ctx.fillStyle = '#a9dff0';
      ctx.fill(DROP_PATH);
      ctx.restore();
    }
  }
  ctx.restore();
  ctx.restore();
}

// ============================================================
// 相互骑：从左侧一路小跑出发，半程换人对调毛色，再跑回来
// ============================================================
const RIDE_SCALE = 1.72;
const RIDE_PIVOT_X = rideScene.width * 0.46;
const RIDE_PIVOT_Y = rideScene.height * 0.62;
const RIDE_MOUNT_PIVOT = { x: 82, y: 146 };
const RIDE_RIDER_PIVOT = { x: 92, y: 94 };

function drawRide(ctx: CanvasRenderingContext2D, elapsedMs: number, durationMs: number): void {
  const half = durationMs / 2;
  const firstHalf = elapsedMs < half;
  const local = firstHalf ? elapsedMs : elapsedMs - half;
  const progress = clamp01(local / half);
  const dir = firstHalf ? 1 : -1;
  const x = firstHalf ? lerp(160, 440, easeInOut(progress)) : lerp(440, 160, easeInOut(progress));
  const speed = Math.sin(progress * Math.PI);
  const stride = local / 105;
  const fade = Math.min(1, elapsedMs / 160, (durationMs - elapsedMs) / 220);
  const palette = firstHalf ? BASE_PALETTE : SWAPPED_PALETTE;

  // 换人的瞬间来一个小跳
  const nearMid = Math.abs(elapsedMs - half);
  const swapHop = nearMid < 300 ? Math.sin((1 - nearMid / 300) * Math.PI) * 26 : 0;
  const bounce = (6 + Math.abs(Math.sin(stride)) * 9) * speed;
  const bodyY = 348 - bounce - swapHop;
  const mountRock = (Math.sin(stride) * 0.045 + 0.03) * speed * dir;
  const mountSquash = Math.sin(stride * 2) * 0.028 * speed;

  ctx.save();
  ctx.globalAlpha *= Math.max(0, fade);
  drawGroundShadow(ctx, x, 455, 152 - bounce * 1.6 - swapHop * 1.2, 21, 0.11);

  // 身后扬起的灰尘
  for (let i = 0; i < 5; i += 1) {
    const phase = ((local / 620) + i * 0.2) % 1;
    const dustX = x - dir * (92 + phase * 150);
    const dustY = 444 - phase * 18 + Math.sin(i * 2.1) * 4;
    const size = 12 + phase * 14;
    ctx.save();
    ctx.globalAlpha *= (1 - phase) * 0.62 * (0.35 + speed * 0.65);
    ctx.translate(dustX, dustY);
    ctx.scale(size, size * 0.72);
    ctx.fillStyle = '#ead4c5';
    ctx.fill(DUST_PATH);
    ctx.strokeStyle = 'rgba(85, 50, 38, .22)';
    ctx.lineWidth = 5;
    ctx.stroke(DUST_PATH);
    ctx.restore();
  }

  // 速度线
  for (let i = 0; i < 3; i += 1) {
    const phase = ((local / 520) + i * 0.33) % 1;
    const lineX = x - dir * (110 + phase * 110);
    const lineY = 336 + i * 22 + Math.sin(i * 3.1) * 6;
    ctx.save();
    ctx.globalAlpha *= (1 - phase) * 0.4 * speed;
    ctx.translate(lineX, lineY);
    ctx.scale(34 + i * 8, 6);
    ctx.fillStyle = i === 1 ? '#a9dff0' : '#f58aa5';
    ctx.fill(STREAK_PATH);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, bodyY);
  // 原图朝左；第一程向右走需要镜像
  ctx.scale(-dir * RIDE_SCALE, RIDE_SCALE);
  ctx.translate(-RIDE_PIVOT_X, -RIDE_PIVOT_Y);

  // 大马：每一步落地时压扁、腾空时拉长
  drawPart(ctx, rideScene, palette, 'mount', (c) => {
    c.translate(RIDE_MOUNT_PIVOT.x, RIDE_MOUNT_PIVOT.y);
    c.rotate(mountRock);
    c.scale(1 - mountSquash, 1 + mountSquash);
    c.translate(-RIDE_MOUNT_PIVOT.x, -RIDE_MOUNT_PIVOT.y);
  });

  // 骑手：比大马慢半拍地颠起来，身体前后晃，手里的杆子跟着甩
  const riderBob = -(5 + Math.abs(Math.sin(stride - 0.65)) * 8) * speed;
  const riderRock = (Math.sin(stride - 0.55) * 0.085 - 0.035) * speed * dir + Math.sin(elapsedMs / 170) * 0.015;
  const riderSquash = Math.sin(stride * 2 - 0.9) * 0.03 * speed;
  drawPart(ctx, rideScene, palette, 'rider', (c) => {
    c.translate(RIDE_RIDER_PIVOT.x, RIDE_RIDER_PIVOT.y);
    c.rotate(riderRock);
    c.scale(1 + riderSquash, 1 - riderSquash);
    c.translate(-RIDE_RIDER_PIVOT.x, riderBob - RIDE_RIDER_PIVOT.y);
  });
  ctx.restore();

  // 小木棍上的爱心跟随颠簸一闪一闪
  const heartX = x - dir * 78;
  const heartY = bodyY - 118 + Math.sin(stride - 0.6) * 6 * speed;
  const heartAlpha = 0.45 + 0.45 * Math.abs(Math.sin(stride * 0.5));
  drawHeart(ctx, heartX, heartY, 11 + Math.sin(stride) * 2, '#f58aa5', heartAlpha, Math.sin(stride) * 0.3);

  // 换人瞬间：小跳 + 星星爱心爆发 + 光环
  if (nearMid < 360) {
    const u = 1 - nearMid / 360;
    for (let i = 0; i < 6; i += 1) {
      const angle = (i * Math.PI * 2) / 6 + elapsedMs / 180;
      drawSparkle(
        ctx,
        x + Math.cos(angle) * (64 + (1 - u) * 36),
        bodyY - 70 + Math.sin(angle) * (46 + (1 - u) * 26),
        15 * u + 5,
        i % 2 === 0 ? '#ffd86b' : '#ffb1c5',
        u,
        u * 2.2,
      );
    }
    drawHeart(ctx, x, bodyY - 118, 24 * u + 8, '#f47c9b', u);
    drawRing(ctx, x, bodyY - 26, 62 + (1 - u) * 92, u * 0.55, '#ffd86b');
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
