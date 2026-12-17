import { fishDexMask, fishSpecies, readFishCounts, type FishSpecies } from './collection';

interface AquariumFish {
  species: FishSpecies;
  x: number;
  baseY: number;
  amp: number;
  freq: number;
  phase: number;
  speed: number;
  scale: number;
  direction: 1 | -1;
}

interface Bubble {
  x: number;
  y: number;
  r: number;
  speed: number;
}

interface Seaweed {
  x: number;
  height: number;
  phase: number;
}

const bubbles: Bubble[] = [
  { x: 120, y: 180, r: 4, speed: 26 }, { x: 260, y: 250, r: 3, speed: 34 }, { x: 420, y: 120, r: 5, speed: 22 },
  { x: 560, y: 220, r: 3, speed: 30 }, { x: 720, y: 90, r: 4, speed: 24 }, { x: 840, y: 200, r: 3, speed: 32 },
  { x: 340, y: 60, r: 2.5, speed: 28 }, { x: 640, y: 260, r: 4, speed: 20 }, { x: 80, y: 80, r: 3, speed: 25 },
];

const seaweeds: readonly Seaweed[] = [
  { x: 58, height: 96, phase: 0.4 }, { x: 84, height: 64, phase: 1.8 },
  { x: 850, height: 110, phase: 0.9 }, { x: 908, height: 78, phase: 2.4 },
  { x: 480, height: 58, phase: 3.1 },
];

function speciesColors(species: FishSpecies): { body: string; belly: string; fin: string } {
  switch (species.id) {
    case 'small': return { body: '#ffd166', belly: '#fff1b8', fin: '#f0a63a' };
    case 'goldfish': return { body: '#ff9f43', belly: '#ffd9ad', fin: '#f27c1e' };
    case 'koi': return { body: '#fffaf2', belly: '#ffffff', fin: '#f3a7a7' };
    case 'puffer': return { body: '#f6c56b', belly: '#fff0c4', fin: '#dea54a' };
    default: return { body: '#9fd3e8', belly: '#e8f8ff', fin: '#6fb5d1' };
  }
}

function drawFish(ctx: CanvasRenderingContext2D, fish: AquariumFish, time: number): void {
  const { species } = fish;
  const colors = speciesColors(species);
  const y = fish.baseY + Math.sin(time * fish.freq + fish.phase) * fish.amp;
  const isPuffer = species.id === 'puffer';
  ctx.save();
  ctx.translate(fish.x, y);
  ctx.scale((fish.direction * fish.scale), fish.scale);
  // 尾巴
  const wag = Math.sin(time * 5.2 + fish.phase) * 0.35;
  ctx.save();
  ctx.translate(isPuffer ? -18 : -21, 0);
  ctx.rotate(wag);
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.quadraticCurveTo(-10, -12, -19, -10);
  ctx.quadraticCurveTo(-13, 0, -19, 10);
  ctx.quadraticCurveTo(-10, 12, 2, 0);
  ctx.closePath();
  ctx.fillStyle = colors.fin;
  ctx.fill();
  ctx.restore();
  // 河豚的刺
  if (isPuffer) {
    ctx.fillStyle = colors.fin;
    for (let i = 0; i < 14; i += 1) {
      const angle = (i * Math.PI * 2) / 14;
      const r1 = 16.5;
      const r2 = 23;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle - 0.12) * r1, Math.sin(angle - 0.12) * r1);
      ctx.lineTo(Math.cos(angle) * r2, Math.sin(angle) * r2);
      ctx.lineTo(Math.cos(angle + 0.12) * r1, Math.sin(angle + 0.12) * r1);
      ctx.closePath();
      ctx.fill();
    }
  }
  // 身体
  ctx.beginPath();
  ctx.ellipse(0, 0, isPuffer ? 18 : 22, isPuffer ? 17 : 13, 0, 0, Math.PI * 2);
  ctx.fillStyle = colors.body;
  ctx.fill();
  // 肚子高光
  ctx.beginPath();
  ctx.ellipse(3, 5, isPuffer ? 11 : 14, isPuffer ? 8 : 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = colors.belly;
  ctx.globalAlpha = 0.78;
  ctx.fill();
  ctx.globalAlpha = 1;
  // 锦鲤花纹
  if (species.id === 'koi') {
    ctx.fillStyle = '#ff7b54';
    ctx.beginPath();
    ctx.ellipse(-8, -4, 7, 4, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb26b';
    ctx.beginPath();
    ctx.ellipse(7, 2, 5, 3.4, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (species.id === 'goldfish') {
    ctx.fillStyle = 'rgba(255, 255, 255, .32)';
    ctx.beginPath();
    ctx.ellipse(-4, -6, 8, 3, 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  // 背鳍
  ctx.beginPath();
  ctx.moveTo(-3, isPuffer ? -16 : -11);
  ctx.quadraticCurveTo(6, isPuffer ? -25 : -20, 12, isPuffer ? -14 : -9);
  ctx.closePath();
  ctx.fillStyle = colors.fin;
  ctx.fill();
  // 眼睛
  ctx.beginPath();
  ctx.arc(12, isPuffer ? -4 : -3, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#3a2a24';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(13, isPuffer ? -5 : -4, 1.1, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

function drawAquarium(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, time: number): void {
  const width = canvas.width;
  const height = canvas.height;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#dff5fc');
  gradient.addColorStop(0.62, '#b4e2f1');
  gradient.addColorStop(1, '#88cbe0');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  // 水面光束
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#ffffff';
  for (const [x, spread] of [[120, 90], [380, 120], [700, 100]] as const) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + spread, 0);
    ctx.lineTo(x + spread * 2.1, height);
    ctx.lineTo(x + spread * 0.7, height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // 沙地
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height - 34);
  ctx.quadraticCurveTo(width * 0.22, height - 62, width * 0.5, height - 40);
  ctx.quadraticCurveTo(width * 0.76, height - 22, width, height - 46);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fillStyle = '#f4e0ad';
  ctx.fill();
  // 小石头
  for (const [x, r, color] of [[150, 13, '#d9c08a'], [182, 8, '#e8d4a4'], [770, 15, '#d5b97f'], [806, 9, '#e6cfa0']] as const) {
    ctx.beginPath();
    ctx.ellipse(x, height - 42, r * 1.5, r, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  // 水草
  for (const weed of seaweeds) {
    const sway = Math.sin(time * 1.1 + weed.phase) * 13;
    ctx.save();
    ctx.translate(weed.x, height - 34);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#57a873';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(sway * 0.4, -weed.height * 0.5, sway, -weed.height);
    ctx.stroke();
    ctx.strokeStyle = '#7ac48d';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.quadraticCurveTo(sway * 0.4 + 3, -weed.height * 0.5, sway + 2, -weed.height + 6);
    ctx.stroke();
    ctx.restore();
  }
  // 气泡
  for (const bubble of bubbles) {
    ctx.beginPath();
    ctx.arc(bubble.x, bubble.y, bubble.r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, .8)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, .25)';
    ctx.fill();
  }
  // 鱼（小的画在后面，显得有层次）
  const ordered = [...fishes].sort((a, b) => a.scale - b.scale);
  for (const fish of ordered) drawFish(ctx, fish, time);
  // 玻璃反光
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(width * 0.18, 16, width * 0.22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

let fishes: AquariumFish[] = [];
let started = false;

/** 根据图鉴与本地钓鱼计数重建鱼缸并启动动画（设置页首次打开或重新打开时调用）。 */
export function mountAquarium(
  canvas: HTMLCanvasElement,
  countEl: HTMLElement,
  emptyEl: HTMLElement,
  totalCaught: number,
): void {
  const mask = fishDexMask();
  const counts = readFishCounts();
  let seed = 20261217;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const list: AquariumFish[] = [];
  let caughtSpecies = 0;
  let storedTotal = 0;
  fishSpecies.forEach((species, index) => {
    if ((mask & (1 << index)) === 0) return;
    caughtSpecies += 1;
    const stored = counts[species.id] ?? 0;
    storedTotal += stored;
    const fallback = 1 + Math.min(3, Math.floor(totalCaught / 150));
    const count = Math.max(1, Math.min(8, stored > 0 ? stored : fallback));
    for (let i = 0; i < count; i += 1) {
      const rare = species.rare;
      list.push({
        species,
        x: 50 + rand() * (canvas.width - 100),
        baseY: 60 + rand() * (canvas.height - 150),
        amp: 8 + rand() * 14,
        freq: 0.7 + rand() * 0.9,
        phase: rand() * Math.PI * 2,
        speed: (rare ? 20 : 28) + rand() * 22,
        scale: (rare ? 0.95 : 0.8) + rand() * 0.3,
        direction: rand() < 0.5 ? 1 : -1,
      });
    }
  });
  fishes = list;
  emptyEl.hidden = list.length > 0;
  const totalText = storedTotal > 0 ? `累计钓到 ${storedTotal} 条` : totalCaught > 0 ? `历史共钓到 ${totalCaught} 条` : '还没有钓鱼记录';
  countEl.textContent = `图鉴 ${caughtSpecies}/${fishSpecies.length} 种 · 鱼缸 ${list.length} 条 · ${totalText}`;
  if (started) return;
  started = true;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    if (document.hidden || canvas.offsetParent === null) {
      last = now;
      return;
    }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (!reduced.matches && dt > 0) {
      for (const fish of fishes) {
        fish.x += fish.speed * fish.direction * dt;
        if (fish.x > canvas.width + 40) fish.x = -40;
        if (fish.x < -40) fish.x = canvas.width + 40;
      }
      for (const bubble of bubbles) {
        bubble.y -= bubble.speed * dt;
        if (bubble.y < -8) {
          bubble.y = canvas.height + 6;
          bubble.x = 40 + Math.random() * (canvas.width - 80);
        }
      }
    }
    drawAquarium(ctx, canvas, now / 1000);
  };
  requestAnimationFrame(frame);
}
