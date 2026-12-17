import { fishDexMask, fishSpecies, readFishCounts, type FishSpecies } from './collection';

interface RosterEntry {
  id: string;
  speciesId: string;
  name?: string;
}

interface AquariumFish {
  id: string;
  species: FishSpecies;
  name: string;
  x: number;
  y: number;
  homeY: number;
  amp: number;
  freq: number;
  phase: number;
  speed: number;
  scale: number;
  direction: 1 | -1;
  /** 改名/喂食后短暂显示名字标签。 */
  labelUntil: number;
}

interface Food {
  x: number;
  y: number;
  vy: number;
  floorTime: number;
}

interface Popup {
  x: number;
  y: number;
  life: number;
  text: string;
  color: string;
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

const rosterKey = 'yierbubu.aquarium';
const maxFish = 24;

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
    case 'night': return { body: '#6f7fe0', belly: '#d7dcff', fin: '#4a57b8' };
    case 'dawn': return { body: '#ff9fb8', belly: '#ffe3ec', fin: '#f4789a' };
    default: return { body: '#9fd3e8', belly: '#e8f8ff', fin: '#6fb5d1' };
  }
}

function drawFish(ctx: CanvasRenderingContext2D, fish: AquariumFish, time: number, now: number): void {
  const { species } = fish;
  const colors = speciesColors(species);
  const isPuffer = species.id === 'puffer';
  ctx.save();
  ctx.translate(fish.x, fish.y);
  if (fish.id === selectedId) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 34 * fish.scale, 27 * fish.scale, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, .85)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.scale(fish.direction * fish.scale, fish.scale);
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
  // 花纹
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
  } else if (species.id === 'night') {
    // 夜猫鱼身上的小月牙
    ctx.fillStyle = '#ffe58a';
    ctx.beginPath();
    ctx.arc(-5, -3, 4.5, 0.25 * Math.PI, 1.55 * Math.PI);
    ctx.arc(-2.5, -3, 3.6, 1.4 * Math.PI, 0.4 * Math.PI, true);
    ctx.closePath();
    ctx.fill();
  } else if (species.id === 'dawn') {
    ctx.fillStyle = 'rgba(255, 255, 255, .4)';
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

  // 名字标签：自己起的名字会一直显示，刚改名/喂食时短暂显示
  if (fish.name && (now < fish.labelUntil || fish.id === selectedId)) {
    ctx.save();
    ctx.font = 'bold 15px "Microsoft YaHei", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const width = ctx.measureText(fish.name).width + 16;
    const labelY = fish.y - 34 * fish.scale;
    ctx.fillStyle = 'rgba(72, 52, 40, .78)';
    ctx.beginPath();
    ctx.roundRect(fish.x - width / 2, labelY - 11, width, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#fffdf8';
    ctx.fillText(fish.name, fish.x, labelY + 0.5);
    ctx.restore();
  }
}

function drawAquarium(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, time: number, now: number): void {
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
  // 鱼食
  for (const food of foods) {
    ctx.beginPath();
    ctx.arc(food.x, food.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#c98a4a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(91, 58, 36, .5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // 鱼（小的画在后面，显得有层次）
  const ordered = [...fishes].sort((a, b) => a.scale - b.scale);
  for (const fish of ordered) drawFish(ctx, fish, time, now);
  // 爱心/提示
  for (const popup of popups) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, popup.life * 1.4));
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, popup.x, popup.y);
    ctx.restore();
  }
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
let foods: Food[] = [];
let popups: Popup[] = [];
let roster: RosterEntry[] = [];
let selectedId: string | null = null;
let started = false;
let canvasEl: HTMLCanvasElement | null = null;
let countElRef: HTMLElement | null = null;
let emptyElRef: HTMLElement | null = null;
let totalCaughtRef = 0;
let caughtSpeciesRef = 0;
let fedCount = 0;
const pointer = { x: -999, y: -999, inside: false, lastMoveAt: 0 };

function readRoster(): RosterEntry[] {
  try {
    const raw = localStorage.getItem(rosterKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is RosterEntry => Boolean(item) && typeof item === 'object'
        && typeof (item as RosterEntry).id === 'string'
        && typeof (item as RosterEntry).speciesId === 'string')
      .map((item) => ({ id: item.id, speciesId: item.speciesId, name: typeof item.name === 'string' ? item.name.slice(0, 8) : '' }));
  } catch {
    return [];
  }
}

function writeRoster(entries: RosterEntry[] = roster): void {
  try { localStorage.setItem(rosterKey, JSON.stringify(entries)); } catch { /* ignore */ }
}

function syncRoster(mask: number, counts: Record<string, number>, totalCaught: number): RosterEntry[] {
  const stored = readRoster();
  const result: RosterEntry[] = [];
  const usedIds = new Set<string>();
  fishSpecies.forEach((species, index) => {
    if ((mask & (1 << index)) === 0) return;
    const storedCount = counts[species.id] ?? 0;
    const fallback = 1 + Math.min(3, Math.floor(totalCaught / 150));
    const desired = Math.max(1, Math.min(8, storedCount > 0 ? storedCount : fallback));
    const existing = stored.filter((entry) => entry.speciesId === species.id);
    for (let i = 0; i < desired && result.length < maxFish; i += 1) {
      let entry = existing[i];
      if (!entry) {
        let id = `${species.id}-${i + 1}`;
        let suffix = 2;
        while (usedIds.has(id)) { id = `${species.id}-${i + 1}-${suffix}`; suffix += 1; }
        entry = { id, speciesId: species.id, name: '' };
      }
      if (usedIds.has(entry.id)) continue;
      usedIds.add(entry.id);
      result.push({ id: entry.id, speciesId: species.id, name: entry.name?.slice(0, 8) ?? '' });
    }
  });
  if (JSON.stringify(result) !== JSON.stringify(stored)) writeRoster(result);
  return result;
}

function updateCountText(): void {
  if (!countElRef) return;
  const totalText = totalCaughtRef > 0 ? `历史共钓到 ${totalCaughtRef} 条` : '还没有钓鱼记录';
  const fedText = fedCount > 0 ? ` · 本次投喂 ${fedCount} 次` : '';
  countElRef.textContent = `图鉴 ${caughtSpeciesRef}/${fishSpecies.length} 种 · 鱼缸 ${fishes.length} 条 · ${totalText}${fedText}`;
}

function selectedFish(): AquariumFish | null {
  return selectedId ? fishes.find((fish) => fish.id === selectedId) ?? null : null;
}

function refreshRenamePanel(): void {
  const panel = document.querySelector<HTMLDivElement>('#aquarium-rename');
  const selected = document.querySelector<HTMLSpanElement>('#aquarium-selected');
  const nameInput = document.querySelector<HTMLInputElement>('#aquarium-name');
  if (!panel || !selected || !nameInput) return;
  const fish = selectedFish();
  if (!fish) {
    panel.hidden = true;
    return;
  }
  selected.textContent = `${fish.species.name} · ${fish.name || '还没起名字'}`;
  if (document.activeElement !== nameInput) nameInput.value = fish.name || '';
  nameInput.placeholder = `给${fish.species.name}起个名字…`;
  panel.hidden = false;
}

function bindControls(): void {
  if (started) return;
  const canvas = canvasEl;
  const nameInput = document.querySelector<HTMLInputElement>('#aquarium-name');
  const saveButton = document.querySelector<HTMLButtonElement>('#aquarium-name-save');
  const saveName = () => {
    const fish = selectedFish();
    if (!fish || !nameInput) return;
    const name = nameInput.value.trim().slice(0, 8);
    fish.name = name;
    fish.labelUntil = performance.now() + 4_000;
    const entry = roster.find((item) => item.id === fish.id);
    if (entry) {
      entry.name = name;
      writeRoster();
    }
    popups.push({ x: fish.x, y: fish.y - 26 * fish.scale, life: 1, text: '♥', color: '#e86a8a' });
    refreshRenamePanel();
  };
  saveButton?.addEventListener('click', saveName);
  nameInput?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      saveName();
    }
  });
  if (!canvas) return;

  const canvasPoint = (event: PointerEvent): { x: number; y: number } => {
    const box = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - box.left) * canvas.width / Math.max(1, box.width),
      y: (event.clientY - box.top) * canvas.height / Math.max(1, box.height),
    };
  };
  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.inside = true;
    pointer.lastMoveAt = performance.now();
  });
  canvas.addEventListener('pointerleave', () => { pointer.inside = false; });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const point = canvasPoint(event);
    // 点在鱼身上：选中它，显示改名栏
    const hit = [...fishes]
      .reverse()
      .find((fish) => Math.hypot(fish.x - point.x, fish.y - point.y) <= 30 * fish.scale);
    if (hit) {
      selectedId = hit.id;
      hit.labelUntil = performance.now() + 4_000;
      refreshRenamePanel();
      return;
    }
    // 点在水里：撒一颗鱼食
    if (foods.length >= 12) foods.shift();
    foods.push({ x: Math.max(24, Math.min(canvas.width - 24, point.x)), y: Math.max(20, Math.min(canvas.height - 50, point.y)), vy: 16 + Math.random() * 10, floorTime: 0 });
  });
}

/** 根据图鉴与本地钓鱼计数重建鱼缸并启动动画（设置页首次打开或重新打开时调用）。 */
export function mountAquarium(
  canvas: HTMLCanvasElement,
  countEl: HTMLElement,
  emptyEl: HTMLElement,
  totalCaught: number,
): void {
  canvasEl = canvas;
  countElRef = countEl;
  emptyElRef = emptyEl;
  totalCaughtRef = totalCaught;
  const mask = fishDexMask();
  const counts = readFishCounts();
  roster = syncRoster(mask, counts, totalCaught);
  let seed = 20261217;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const previous = new Map(fishes.map((fish) => [fish.id, fish]));
  const next: AquariumFish[] = [];
  let caughtSpecies = 0;
  const seenSpecies = new Set<string>();
  for (const entry of roster) {
    const species = fishSpecies.find((item) => item.id === entry.speciesId);
    if (!species) continue;
    if (!seenSpecies.has(species.id)) { seenSpecies.add(species.id); caughtSpecies += 1; }
    const existing = previous.get(entry.id);
    if (existing) {
      existing.species = species;
      existing.name = entry.name ?? '';
      next.push(existing);
      continue;
    }
    const rare = species.rare;
    const homeY = 62 + rand() * (canvas.height - 170);
    next.push({
      id: entry.id,
      species,
      name: entry.name ?? '',
      x: 50 + rand() * (canvas.width - 100),
      y: homeY,
      homeY,
      amp: 8 + rand() * 14,
      freq: 0.7 + rand() * 0.9,
      phase: rand() * Math.PI * 2,
      speed: (rare ? 20 : 28) + rand() * 22,
      scale: (rare ? 0.95 : 0.8) + rand() * 0.3,
      direction: rand() < 0.5 ? 1 : -1,
      labelUntil: 0,
    });
  }
  fishes = next;
  caughtSpeciesRef = caughtSpecies;
  if (selectedId && !fishes.some((fish) => fish.id === selectedId)) selectedId = null;
  if (emptyElRef) emptyElRef.hidden = fishes.length > 0;
  updateCountText();
  refreshRenamePanel();
  bindControls();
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
    const time = now / 1000;
    if (!reduced.matches && dt > 0) {
      const floorY = canvas.height - 36;
      for (const food of foods) {
        if (food.y < floorY) food.y = Math.min(floorY, food.y + food.vy * dt);
        else food.floorTime += dt;
      }
      for (let i = foods.length - 1; i >= 0; i -= 1) {
        if (foods[i].floorTime > 6) foods.splice(i, 1);
      }
      for (const fish of fishes) {
        // 找最近的鱼食
        let target: Food | null = null;
        let best = Infinity;
        for (const food of foods) {
          const distance = Math.hypot(food.x - fish.x, food.y - fish.y);
          if (distance < best) { best = distance; target = food; }
        }
        if (target && best < 520) {
          const dx = target.x - fish.x;
          const dy = target.y - fish.y;
          const distance = Math.max(1, best);
          const step = Math.min(distance, fish.speed * 2.4 * dt);
          fish.x += dx / distance * step;
          fish.y += dy / distance * step;
          fish.direction = dx >= 0 ? 1 : -1;
          if (distance < 18 * fish.scale) {
            const index = foods.indexOf(target);
            if (index >= 0) foods.splice(index, 1);
            popups.push({ x: fish.x, y: fish.y - 22 * fish.scale, life: 1, text: '♥', color: '#e86a8a' });
            fish.labelUntil = now + 1_500;
            fedCount += 1;
            updateCountText();
          }
        } else {
          fish.x += fish.speed * fish.direction * dt;
          const targetY = fish.homeY + Math.sin(time * fish.freq + fish.phase) * fish.amp;
          fish.y += (targetY - fish.y) * Math.min(1, dt * 3);
          // 鼠标在附近移动时，小鱼害羞地游开
          if (pointer.inside && performance.now() - pointer.lastMoveAt < 700) {
            const dx = fish.x - pointer.x;
            const dy = fish.y - pointer.y;
            const distance = Math.hypot(dx, dy);
            if (distance > 0.01 && distance < 95) {
              const push = ((95 - distance) / 95) * 190 * dt;
              fish.x += dx / distance * push;
              fish.y += dy / distance * push * 0.6;
              if (dx > 0 && fish.direction < 0) fish.direction = 1;
              else if (dx < 0 && fish.direction > 0) fish.direction = -1;
            }
          }
          if (fish.x > canvas.width + 40) fish.x = -40;
          if (fish.x < -40) fish.x = canvas.width + 40;
        }
        fish.x = Math.max(-40, Math.min(canvas.width + 40, fish.x));
        fish.y = Math.max(42, Math.min(canvas.height - 52, fish.y));
      }
      for (let i = popups.length - 1; i >= 0; i -= 1) {
        popups[i].y -= 24 * dt;
        popups[i].life -= dt / 1.15;
        if (popups[i].life <= 0) popups.splice(i, 1);
      }
      for (const bubble of bubbles) {
        bubble.y -= bubble.speed * dt;
        if (bubble.y < -8) {
          bubble.y = canvas.height + 6;
          bubble.x = 40 + Math.random() * (canvas.width - 80);
        }
      }
    }
    drawAquarium(ctx, canvas, time, now);
  };
  requestAnimationFrame(frame);
}
