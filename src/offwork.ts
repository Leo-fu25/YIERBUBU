import { easeInOutCubic, easeOutCubic, smoothStep } from './drawUtils';

/** 19:00 下班整理桌面小动画时长（毫秒）。叠加在正常场景之上绘制，不改动桌宠本体姿态。 */
export const offworkMs = 4_200;

interface TidyItem {
  fromX: number;
  fromY: number;
  delayMs: number;
  kind: 'paper' | 'key' | 'mug' | 'pen' | 'note';
}

const tidyItems: readonly TidyItem[] = [
  { fromX: 470, fromY: 372, delayMs: 520, kind: 'paper' },
  { fromX: 430, fromY: 408, delayMs: 820, kind: 'key' },
  { fromX: 392, fromY: 344, delayMs: 1120, kind: 'mug' },
  { fromX: 250, fromY: 388, delayMs: 1420, kind: 'note' },
  { fromX: 456, fromY: 430, delayMs: 1720, kind: 'pen' },
];

const boxX = 42;
const boxY = 404;
const boxW = 86;
const boxH = 58;
const boxTargetX = boxX + boxW / 2;
const boxTargetY = boxY + 8;

function drawBox(ctx: CanvasRenderingContext2D, closeAmount: number, openAmount: number): void {
  ctx.save();
  ctx.translate(boxX, boxY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#5b3a24';
  // 箱体
  ctx.beginPath();
  ctx.roundRect(0, 18, boxW, boxH - 18, 6);
  ctx.fillStyle = '#d9a66b';
  ctx.fill();
  ctx.stroke();
  // 箱口
  ctx.beginPath();
  ctx.ellipse(boxW / 2, 18, boxW / 2 - 1, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#b8834a';
  ctx.fill();
  ctx.stroke();
  // 左右打开的箱盖：整理过程中张开，收尾合上
  const lidAngle = 0.95 * openAmount + 0.08 * closeAmount;
  ctx.save();
  ctx.translate(2, 17);
  ctx.rotate(-lidAngle);
  ctx.beginPath();
  ctx.roundRect(-26, -7, 30, 12, 3);
  ctx.fillStyle = '#e6b97f';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(boxW - 2, 17);
  ctx.rotate(lidAngle);
  ctx.beginPath();
  ctx.roundRect(-4, -7, 30, 12, 3);
  ctx.fillStyle = '#e6b97f';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // 胶带
  ctx.beginPath();
  ctx.rect(boxW / 2 - 5, 18, 10, boxH - 18);
  ctx.fillStyle = 'rgba(255, 240, 205, .55)';
  ctx.fill();
  ctx.restore();
}

function drawItem(
  ctx: CanvasRenderingContext2D,
  kind: TidyItem['kind'],
  x: number,
  y: number,
  scale: number,
  rotation: number,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#5b3a24';
  if (kind === 'paper') {
    ctx.beginPath();
    ctx.roundRect(-14, -17, 28, 34, 3);
    ctx.fillStyle = '#fffdf5';
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#d7b8a5';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-8, -8 + i * 7);
      ctx.lineTo(8, -8 + i * 7);
      ctx.stroke();
    }
  } else if (kind === 'note') {
    ctx.beginPath();
    ctx.roundRect(-13, -13, 26, 26, 4);
    ctx.fillStyle = '#ffe58a';
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#c9a54c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -5);
    ctx.lineTo(6, -5);
    ctx.moveTo(-6, 1);
    ctx.lineTo(3, 1);
    ctx.stroke();
  } else if (kind === 'key') {
    ctx.beginPath();
    ctx.roundRect(-13, -13, 26, 26, 6);
    ctx.fillStyle = '#f4c7d3';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-8, -8, 16, 13, 4);
    ctx.fillStyle = '#fff8fb';
    ctx.fill();
  } else if (kind === 'mug') {
    ctx.beginPath();
    ctx.roundRect(-11, -13, 22, 26, 5);
    ctx.fillStyle = '#fff8ee';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(13, 0, 7, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.lineTo(11, -3);
    ctx.strokeStyle = '#e8a94a';
    ctx.lineWidth = 4;
    ctx.stroke();
  } else {
    // pen
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.roundRect(-22, -4, 44, 8, 4);
    ctx.fillStyle = '#7aa7d9';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(22, -4);
    ctx.lineTo(31, 0);
    ctx.lineTo(22, 4);
    ctx.closePath();
    ctx.fillStyle = '#f4d58d';
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, alpha: number): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffe07a';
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

/**
 * 叠加绘制「整理桌面」：桌上杂物依次飞进纸箱、箱盖合上、冒出几颗小星星。
 * elapsedMs 从 19:00 触发时开始计时。
 */
export function drawOffworkOverlay(ctx: CanvasRenderingContext2D, elapsedMs: number): void {
  if (elapsedMs < 0 || elapsedMs > offworkMs) return;
  const wrapFade = 1 - smoothStep((elapsedMs - (offworkMs - 420)) / 420);
  const appear = easeOutCubic(Math.min(1, elapsedMs / 420));
  ctx.save();
  ctx.globalAlpha = wrapFade;
  drawBox(ctx, smoothStep((elapsedMs - 3_000) / 360), appear);
  for (const item of tidyItems) {
    const t = (elapsedMs - item.delayMs) / 680;
    if (t < 0 || t > 1) continue;
    const ease = easeInOutCubic(Math.min(1, t));
    const midX = (item.fromX + boxTargetX) / 2;
    const midY = Math.min(item.fromY, boxTargetY) - 70;
    const x = (1 - ease) * (1 - ease) * item.fromX + 2 * (1 - ease) * ease * midX + ease * ease * boxTargetX;
    const y = (1 - ease) * (1 - ease) * item.fromY + 2 * (1 - ease) * ease * midY + ease * ease * boxTargetY;
    const scale = 1 - 0.55 * ease;
    const rotation = (1 - ease) * (item.kind === 'pen' ? 1.1 : 0) + ease * (item.fromX < 300 ? -1.4 : 1.4);
    const alpha = t > 0.86 ? (1 - t) / 0.14 : 1;
    drawItem(ctx, item.kind, x, y, scale, rotation, alpha);
  }
  // 收尾：箱子周围闪几颗小星星
  const doneT = elapsedMs - 3_100;
  if (doneT > 0) {
    const sparks: readonly [number, number, number][] = [
      [boxX - 10, boxY + 2, 9], [boxX + boxW + 8, boxY + 6, 8], [boxX + boxW / 2, boxY - 14, 10],
      [boxX + 10, boxY + boxH - 4, 6],
    ];
    sparks.forEach(([sx, sy, radius], index) => {
      const phase = Math.max(0, Math.min(1, (doneT - index * 90) / 520));
      const alpha = phase > 0 ? Math.sin(phase * Math.PI) : 0;
      drawSparkle(ctx, sx, sy, radius * (0.7 + phase * 0.5), alpha);
    });
  }
  ctx.restore();
}
