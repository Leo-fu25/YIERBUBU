/** 一二和布布的双人互动小动画：打屁屁 / 抱抱转圈圈 / 相互骑。纯 Canvas 2D 矢量绘制。 */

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

type CharacterName = '一二' | '布布';

const ink = '#4a251f';
const mouthDark = '#5e2a25';
const mouthPink = '#ff8f95';

const palette: Record<CharacterName, { fur: string; ear: string; earInner: string; cheek: string; }> = {
  一二: { fur: '#fffdfa', ear: '#5a372d', earInner: '#7c5244', cheek: '#ffb4ae' },
  布布: { fur: '#dfa98c', ear: '#6b4234', earInner: '#8d5c47', cheek: '#f6bf66' },
};

type FaceExpr = 'happy' | 'squint' | 'angry' | 'cheer' | 'calm';

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rotation = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
}

function shape(ctx: CanvasRenderingContext2D, fill: string, lineWidth: number): void {
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineWidth > 0) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function capsule(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, width: number, fill: string): void {
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = ink;
  ctx.lineWidth = width + 11;
  ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.stroke();
}

function curveLimb(
  ctx: CanvasRenderingContext2D,
  points: readonly [number, number, number, number, number, number][],
  width: number,
  fill: string,
): void {
  ctx.lineCap = 'round';
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (const [, , cx, cy, x, y] of points) ctx.quadraticCurveTo(cx, cy, x, y);
  };
  ctx.strokeStyle = ink;
  ctx.lineWidth = width + 11;
  trace();
  ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  trace();
  ctx.stroke();
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, alpha = 1): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.34);
  ctx.bezierCurveTo(-size * 0.95, -size * 0.22, -size * 0.55, -size * 0.98, 0, -size * 0.42);
  ctx.bezierCurveTo(size * 0.55, -size * 0.98, size * 0.95, -size * 0.22, 0, size * 0.34);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, alpha = 1): void {
  if (alpha <= 0 || radius <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? radius : radius * 0.32;
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGroundShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha = 0.11): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = '#503b32';
  ellipse(ctx, x, y, rx, ry);
  ctx.fill();
  ctx.restore();
}

function drawEar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, character: CharacterName): void {
  const colors = palette[character];
  ellipse(ctx, x, y, r, r * 1.04);
  shape(ctx, colors.ear, r * 0.28);
  ellipse(ctx, x, y + r * 0.04, r * 0.46, r * 0.48);
  ctx.fillStyle = colors.earInner;
  ctx.fill();
}

/** 高品质团子头：耳朵 + 圆脸 + 表情，参考桌宠原画风格。 */
function drawHead(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  character: CharacterName,
  expr: FaceExpr,
  tilt = 0,
): void {
  const colors = palette[character];
  const line = r * 0.105;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  // 耳朵（在头后）
  drawEar(ctx, -r * 0.68, -r * 0.68, r * 0.27, character);
  drawEar(ctx, r * 0.68, -r * 0.68, r * 0.27, character);
  // 头
  ellipse(ctx, 0, 0, r, r * 0.95);
  shape(ctx, colors.fur, line);
  // 腮红
  ctx.save();
  ctx.globalAlpha *= 0.9;
  ctx.fillStyle = colors.cheek;
  ellipse(ctx, -r * 0.58, r * 0.24, r * 0.21, r * 0.15, -0.1);
  ctx.fill();
  ellipse(ctx, r * 0.58, r * 0.24, r * 0.21, r * 0.15, 0.1);
  ctx.fill();
  ctx.restore();
  // 眼睛
  const eyeX = r * 0.34;
  const eyeY = -r * 0.02;
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const eyeLine = Math.max(3.5, r * 0.085);
  if (expr === 'happy' || expr === 'cheer') {
    ctx.lineWidth = eyeLine;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * eyeX, eyeY + r * 0.07, r * 0.18, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  } else if (expr === 'squint') {
    ctx.lineWidth = eyeLine;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * eyeX - side * r * 0.15, eyeY - r * 0.1);
      ctx.lineTo(side * eyeX + side * r * 0.12, eyeY + r * 0.02);
      ctx.lineTo(side * eyeX - side * r * 0.15, eyeY + r * 0.14);
      ctx.stroke();
    }
  } else if (expr === 'angry') {
    // 粗眉毛 + 小眼睛
    ctx.lineWidth = eyeLine * 1.25;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * (eyeX + r * 0.16), eyeY - r * 0.22);
      ctx.lineTo(side * (eyeX - r * 0.14), eyeY - r * 0.04);
      ctx.stroke();
    }
    for (const side of [-1, 1]) {
      ellipse(ctx, side * eyeX, eyeY + r * 0.08, r * 0.07, r * 0.1);
      ctx.fill();
    }
  } else {
    for (const side of [-1, 1]) {
      ellipse(ctx, side * eyeX, eyeY + r * 0.02, r * 0.075, r * 0.095);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ellipse(ctx, side * eyeX + r * 0.02, eyeY - r * 0.015, r * 0.025, r * 0.03);
      ctx.fill();
      ctx.fillStyle = ink;
    }
  }
  // 嘴巴
  const mouthY = r * 0.26;
  if (expr === 'angry' || expr === 'cheer') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.18, mouthY);
    ctx.quadraticCurveTo(0, mouthY - r * 0.05, r * 0.18, mouthY);
    ctx.quadraticCurveTo(r * 0.16, mouthY + r * 0.24, 0, mouthY + r * 0.25);
    ctx.quadraticCurveTo(-r * 0.16, mouthY + r * 0.24, -r * 0.18, mouthY);
    ctx.closePath();
    shape(ctx, mouthDark, Math.max(2.5, r * 0.06));
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, mouthY + r * 0.17, r * 0.11, r * 0.085, 0, 0, Math.PI * 2);
    ctx.fillStyle = mouthPink;
    ctx.fill();
    ctx.restore();
  } else if (expr === 'squint') {
    ctx.lineWidth = Math.max(3, r * 0.07);
    ctx.beginPath();
    ctx.moveTo(-r * 0.15, mouthY + r * 0.05);
    ctx.quadraticCurveTo(-r * 0.06, mouthY - r * 0.03, 0, mouthY + r * 0.04);
    ctx.quadraticCurveTo(r * 0.06, mouthY - r * 0.03, r * 0.15, mouthY + r * 0.05);
    ctx.stroke();
  } else {
    ctx.lineWidth = Math.max(3, r * 0.07);
    ctx.beginPath();
    ctx.moveTo(-r * 0.15, mouthY);
    ctx.quadraticCurveTo(-r * 0.06, mouthY + r * 0.1, 0, mouthY + r * 0.02);
    ctx.quadraticCurveTo(r * 0.06, mouthY + r * 0.1, r * 0.15, mouthY);
    ctx.stroke();
  }
  ctx.restore();
}

/** 趴着/走着的动物的身体曲线（毛茸茸的豆形）。 */
function drawBean(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
  width = 7,
  tilt = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ellipse(ctx, 0, 0, rx, ry);
  shape(ctx, fill, width);
  ctx.restore();
}

// ---------------- 打屁屁 ----------------
function drawSpank(ctx: CanvasRenderingContext2D, elapsedMs: number, durationMs: number): void {
  const period = 720;
  const cycle = elapsedMs % period;
  const phase = cycle / period;
  const impactAge = cycle - period * 0.6;
  const hit = impactAge >= 0 && impactAge < 240;
  const jiggle = hit ? Math.sin((impactAge / 240) * Math.PI * 3) * 5 : 0;
  const fade = Math.min(1, elapsedMs / 160, (durationMs - elapsedMs) / 200);
  const yi = palette.一二;
  const bu = palette.布布;

  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  drawGroundShadow(ctx, 310, 452, 210, 24);

  // 一二趴在左边（身体在右、头朝左）
  ctx.save();
  ctx.translate(jiggle * 0.9, 0);
  // 小尾巴 + 后脚
  ellipse(ctx, 424, 362, 17, 17);
  shape(ctx, yi.fur, 5);
  ellipse(ctx, 394, 432, 36, 21, -0.15);
  shape(ctx, yi.fur, 5.5);
  // 趴着的胖身体
  drawBean(ctx, 322, 394, 122, 64, yi.fur, 7, -0.02);
  // 前爪
  ellipse(ctx, 142, 420, 34, 19, -0.12);
  shape(ctx, yi.fur, 5);
  ellipse(ctx, 206, 434, 30, 17, 0.04);
  shape(ctx, yi.fur, 5);
  // 头
  drawHead(ctx, 184, 348, 66, '一二', 'squint', -0.06);
  // 被拍的汗珠
  if (hit) {
    const u = impactAge / 240;
    ctx.save();
    ctx.globalAlpha *= 1 - u;
    ctx.fillStyle = '#a9dff0';
    ctx.beginPath();
    ctx.moveTo(126, 300 - u * 10);
    ctx.quadraticCurveTo(138, 318 - u * 10, 126, 324 - u * 10);
    ctx.quadraticCurveTo(114, 318 - u * 10, 126, 300 - u * 10);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 布布站在右边，叉腰举手
  ctx.save();
  const lean = hit ? 5 : 0;
  ctx.translate(458 - lean, 0);
  // 双脚
  ellipse(ctx, -32, 446, 30, 18);
  shape(ctx, bu.fur, 5.5);
  ellipse(ctx, 32, 446, 30, 18);
  shape(ctx, bu.fur, 5.5);
  // 尾巴
  ellipse(ctx, 70, 396, 17, 17);
  shape(ctx, bu.fur, 5);
  // 身体
  drawBean(ctx, 2, 380, 74, 88, bu.fur, 7, 0.02);
  // 头
  drawHead(ctx, -8, 262, 74, '布布', 'angry', 0.04);
  // 生气的井字青筋
  if (phase > 0.5 && phase < 0.86) {
    ctx.save();
    ctx.translate(58, 204);
    ctx.strokeStyle = '#d94f45';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const [x1, y1, x2, y2] of [[-8, -9, -2, -2], [8, -9, 2, -2], [-8, 9, -2, 2], [8, 9, 2, 2]] as const) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  // 布布的手臂动画
  const shoulder = { x: 420, y: 352 };
  const restPaw = { x: 432, y: 400 };
  const raisedPaw = { x: 452, y: 228 };
  const hitPaw = { x: 410, y: 348 };
  let paw = restPaw;
  if (phase < 0.14) {
    const t = phase / 0.14;
    paw = { x: restPaw.x + (raisedPaw.x - restPaw.x) * t, y: restPaw.y + (raisedPaw.y - restPaw.y) * t };
  } else if (phase < 0.5) {
    paw = raisedPaw;
  } else if (phase < 0.6) {
    const t = (phase - 0.5) / 0.1;
    paw = { x: raisedPaw.x + (hitPaw.x - raisedPaw.x) * t, y: raisedPaw.y + (hitPaw.y - raisedPaw.y) * t };
  } else if (phase < 0.8) {
    paw = hitPaw;
  } else {
    const t = (phase - 0.8) / 0.2;
    paw = { x: hitPaw.x + (restPaw.x - hitPaw.x) * t, y: hitPaw.y + (restPaw.y - hitPaw.y) * t };
  }
  // 另一只手臂叉腰
  capsule(ctx, 392, 370, 356, 402, 22, bu.fur);
  // 挥手的手臂 + 爪子
  curveLimb(ctx, [[shoulder.x, shoulder.y, (shoulder.x + paw.x) / 2 + 16, Math.min(shoulder.y, paw.y) - 10, paw.x, paw.y]], 24, bu.fur);
  ellipse(ctx, paw.x, paw.y, 18, 16, -0.3);
  shape(ctx, bu.fur, 5);

  // 巴掌特效
  if (impactAge >= 0 && impactAge < 280) {
    const u = impactAge / 280;
    const alpha = 1 - u;
    ctx.save();
    ctx.globalAlpha *= alpha;
    // 冲击波纹
    ctx.strokeStyle = `rgba(242, 169, 59, ${0.9 * alpha})`;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i += 1) {
      const angle = -Math.PI * 0.85 + i * 0.52;
      const inner = 28 + u * 10;
      const outer = 52 + u * 26;
      ctx.beginPath();
      ctx.moveTo(410 + Math.cos(angle) * inner, 332 + Math.sin(angle) * inner);
      ctx.lineTo(410 + Math.cos(angle) * outer, 332 + Math.sin(angle) * outer);
      ctx.stroke();
    }
    // 手印红晕
    ctx.globalAlpha *= 0.35;
    ctx.fillStyle = '#ff8f95';
    ellipse(ctx, 412, 334, 25 + u * 8, 20 + u * 6, -0.2);
    ctx.fill();
    ctx.restore();

    // 手写感“啪!”
    ctx.save();
    ctx.globalAlpha *= Math.min(1, (1 - u) * 1.6);
    ctx.translate(300 + u * 6, 288 - u * 16);
    ctx.rotate(-0.22);
    const scale = 1 + u * 0.18;
    ctx.scale(scale, scale);
    ctx.font = '900 62px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#fffdf8';
    ctx.strokeText('啪!', 0, 0);
    ctx.fillStyle = '#7e3027';
    ctx.fillText('啪!', 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

// ---------------- 抱抱转圈圈 ----------------
function drawHugPair(ctx: CanvasRenderingContext2D): void {
  const yi = palette.一二;
  const bu = palette.布布;
  // 腿脚
  for (const side of [-1, 1]) {
    ellipse(ctx, -84 + side * 24, 136, 24, 15);
    shape(ctx, bu.fur, 5);
    ellipse(ctx, 84 + side * 24, 136, 24, 15);
    shape(ctx, yi.fur, 5);
  }
  // 身体（左布布右一二，稍微向中间倾）
  drawBean(ctx, -56, 70, 62, 72, bu.fur, 7, 0.1);
  drawBean(ctx, 56, 70, 62, 72, yi.fur, 7, -0.1);
  // 环抱的手臂（在头下面、身体前面）
  curveLimb(ctx, [[-102, 36, -40, 92, 62, 64]], 21, bu.fur);
  curveLimb(ctx, [[102, 52, 34, 96, -58, 62]], 21, yi.fur);
  // 头：贴在一起
  drawHead(ctx, -46, -14, 66, '布布', 'cheer', -0.22);
  drawHead(ctx, 48, -10, 68, '一二', 'cheer', 0.24);
  // 抱抱时贴在一起的小手
  ellipse(ctx, 8, 52, 16, 13, 0.2);
  shape(ctx, yi.fur, 5);
}

function drawHugSpin(ctx: CanvasRenderingContext2D, elapsedMs: number, durationMs: number): void {
  const progress = Math.min(1, elapsedMs / durationMs);
  const angle = progress * Math.PI * 2 * 1.5;
  const bounce = Math.abs(Math.sin(progress * Math.PI * 4)) * 10;
  const fade = Math.min(1, elapsedMs / 180, (durationMs - elapsedMs) / 220);
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  drawGroundShadow(ctx, 300, 444, 155 + bounce * 1.5, 22, 0.1);

  // 旋转弧线
  ctx.save();
  ctx.translate(300, 320 - bounce);
  ctx.rotate(angle + 0.9);
  ctx.strokeStyle = 'rgba(240, 150, 175, .35)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, 0, 148, 116, 0, 0.2, 1.25);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(300, 322 - bounce);
  ctx.rotate(angle);
  drawHugPair(ctx);
  ctx.restore();

  // 飘在上方的心心
  const heartPulse = 1 + Math.sin(elapsedMs / 170) * 0.12;
  drawHeart(ctx, 300, 112 - 8 * Math.sin(progress * Math.PI * 3), 30 * heartPulse, '#f58aa5');
  for (let i = 0; i < 5; i += 1) {
    const phase = (elapsedMs / 900 + i * 0.2) % 1;
    const sx = 300 + Math.cos(i * 1.9 + elapsedMs / 420) * (130 + phase * 36);
    const sy = 180 + Math.sin(i * 2.3 + elapsedMs / 360) * 72 - phase * 26;
    drawSparkle(ctx, sx, sy, 11 * (1 - phase * 0.35), i % 2 === 0 ? '#ffd86b' : '#ffb1c5', (1 - phase) * 0.9);
  }
  ctx.restore();
}

// ---------------- 相互骑（轮流当大马） ----------------
function drawMountBear(
  ctx: CanvasRenderingContext2D,
  character: CharacterName,
  stride: number,
  facing: number,
): void {
  const colors = palette[character];
  ctx.save();
  ctx.scale(facing, 1);
  // 小尾巴
  ellipse(ctx, -128, -14, 17, 17);
  shape(ctx, colors.fur, 5);
  // 四条小短腿，走路交替抬起
  const legXs = [-86, -40, 36, 86];
  legXs.forEach((legX, index) => {
    const lift = Math.max(0, Math.sin(stride + index * Math.PI * 0.8)) * 13;
    ellipse(ctx, legX, 54 - lift, 19, 26);
    shape(ctx, colors.fur, 5.5);
  });
  // 胖身体
  drawBean(ctx, 0, -2, 128, 66, colors.fur, 7);
  // 头（在右前方）
  drawHead(ctx, 98, -46, 64, character, 'happy', 0.02);
  ctx.restore();
}

function drawRiderBear(
  ctx: CanvasRenderingContext2D,
  character: CharacterName,
  facing: number,
): void {
  const colors = palette[character];
  ctx.save();
  ctx.scale(facing, 1);
  // 跨坐的腿
  ellipse(ctx, -30, -18, 20, 23);
  shape(ctx, colors.fur, 5);
  ellipse(ctx, 28, -18, 20, 23);
  shape(ctx, colors.fur, 5);
  // 身体
  drawBean(ctx, 0, -72, 44, 50, colors.fur, 6.5);
  // 头
  drawHead(ctx, 0, -128, 56, character, 'cheer', 0);
  // 举着系爱心的小木棍
  ctx.strokeStyle = ink;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(36, -104);
  ctx.lineTo(96, -158);
  ctx.stroke();
  ctx.strokeStyle = '#c99562';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(36, -104);
  ctx.lineTo(96, -158);
  ctx.stroke();
  drawHeart(ctx, 102, -168, 15, '#f47c9b');
  ctx.restore();
}

function drawRide(ctx: CanvasRenderingContext2D, elapsedMs: number, durationMs: number): void {
  const half = durationMs / 2;
  const firstHalf = elapsedMs < half;
  const local = firstHalf ? elapsedMs : elapsedMs - half;
  const progress = Math.max(0, Math.min(1, local / half));
  const rider: CharacterName = firstHalf ? '布布' : '一二';
  const mount: CharacterName = firstHalf ? '一二' : '布布';
  const facing = firstHalf ? 1 : -1;
  const x = 292 + facing * Math.sin(progress * Math.PI) * 70;
  const stride = local / 130;
  const bob = Math.abs(Math.sin(stride)) * 10;
  const fade = Math.min(1, elapsedMs / 180, (durationMs - elapsedMs) / 220);
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  drawGroundShadow(ctx, x, 452, 160, 22, 0.11);
  // 扬起的灰尘
  for (let i = 0; i < 4; i += 1) {
    const phase = ((local / 700) + i * 0.25) % 1;
    const dustX = x - facing * (120 + phase * 85);
    const dustY = 434 - phase * 18;
    ctx.save();
    ctx.globalAlpha *= (1 - phase) * 0.55;
    ctx.fillStyle = '#ecd8ca';
    ellipse(ctx, dustX, dustY, 10 + phase * 11, 7 + phase * 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(74, 37, 31, .25)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(x, 404 - bob);
  // 先画大马，再画骑手
  drawMountBear(ctx, mount, stride, facing);
  ctx.save();
  ctx.translate(-8, -34 - bob * 0.25);
  drawRiderBear(ctx, rider, facing);
  ctx.restore();
  ctx.restore();
  // 换人瞬间的小星星
  const nearMid = Math.abs(elapsedMs - half);
  if (nearMid < 260) {
    const u = 1 - nearMid / 260;
    for (let i = 0; i < 5; i += 1) {
      const angle = (i * Math.PI * 2) / 5 + elapsedMs / 220;
      drawSparkle(ctx, 300 + Math.cos(angle) * (74 + (1 - u) * 30), 270 + Math.sin(angle) * (42 + (1 - u) * 20), 14 * u + 4, '#ffd86b', u);
    }
    drawHeart(ctx, 300, 238, 22 * u + 6, '#f47c9b', u);
  }
  ctx.restore();
}

export function drawDuoAction(
  ctx: CanvasRenderingContext2D,
  kind: DuoActionKind,
  elapsedMs: number,
  _current: CharacterName,
): void {
  const duration = DUO_ACTION_MS[kind];
  if (elapsedMs < 0 || elapsedMs > duration) return;
  ctx.save();
  if (kind === 'spank') drawSpank(ctx, elapsedMs, duration);
  else if (kind === 'hugSpin') drawHugSpin(ctx, elapsedMs, duration);
  else drawRide(ctx, elapsedMs, duration);
  ctx.restore();
}
