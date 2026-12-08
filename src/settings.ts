import './settings.css';
import {
  tauri, type MacosInputStatus, type PetCounters, type PetPreferences, type PetProfile, type PetSettings,
  type PetStats, type PreferenceChange, type ThemeColors, type WishKind,
} from './desktopApi';
import { localDayNumber } from './speech';
import { defaultTheme } from './themeDefaults';

const form = document.querySelector<HTMLFormElement>('#settings')!;
const fields = document.querySelector<HTMLFieldSetElement>('#settings-fields')!;
const status = document.querySelector<HTMLParagraphElement>('#settings-status')!;
const ranges = (['scale', 'opacity'] as const).map((kind) => ({
  kind,
  input: document.querySelector<HTMLInputElement>(`#pet-${kind}`)!,
  output: document.querySelector<HTMLOutputElement>(`#${kind}-value`)!,
}));
const deviceDirection = document.querySelector<HTMLSelectElement>('#device-direction')!;
const nickname = document.querySelector<HTMLInputElement>('#nickname')!;
const birthday = document.querySelector<HTMLInputElement>('#birthday')!;
const companionDays = document.querySelector<HTMLParagraphElement>('#companion-days')!;
const companionStats = document.querySelector<HTMLParagraphElement>('#companion-stats')!;
const themeInputs: Record<keyof ThemeColors, HTMLInputElement> = {
  yiFur: document.querySelector<HTMLInputElement>('#theme-yi-fur')!,
  yiBlush: document.querySelector<HTMLInputElement>('#theme-yi-blush')!,
  bubuFur: document.querySelector<HTMLInputElement>('#theme-bubu-fur')!,
  bubuBlush: document.querySelector<HTMLInputElement>('#theme-bubu-blush')!,
  yiKeycap: document.querySelector<HTMLInputElement>('#theme-yi-keycap')!,
  bubuKeycap: document.querySelector<HTMLInputElement>('#theme-bubu-keycap')!,
  yiBeam: document.querySelector<HTMLInputElement>('#theme-yi-beam')!,
  bubuBeam: document.querySelector<HTMLInputElement>('#theme-bubu-beam')!,
};
const themeReset = document.querySelector<HTMLButtonElement>('#theme-reset')!;
const gameMode = document.querySelector<HTMLElement>('#game-mode')!;
const gameModeAction = document.querySelector<HTMLButtonElement>('#game-mode-action')!;
const gameModeActive = document.querySelector<HTMLSpanElement>('#game-mode-active')!;
const gameModeStatus = document.querySelector<HTMLParagraphElement>('#game-mode-status')!;
const gameModeDialog = document.querySelector<HTMLDialogElement>('#game-mode-dialog')!;
const macosInput = document.querySelector<HTMLDivElement>('#macos-input')!;
const macosInputAction = document.querySelector<HTMLButtonElement>('#macos-input-action')!;
const macosInputStatus = document.querySelector<HTMLParagraphElement>('#macos-input-status')!;
const macosOverFullscreen = document.querySelector<HTMLDivElement>('#macos-over-fullscreen')!;
const macosInputLabels: Record<MacosInputStatus, { action?: string; detail: string }> = {
  running: { action: '暂停', detail: '桌宠可在后台响应键鼠。' },
  paused: { action: '恢复', detail: '全局键鼠同步已暂停。' },
  needsPermission: {
    action: '请求授权',
    detail: '请在系统设置的「隐私与安全性 → 输入监控」中允许 YIERBUBU。若系统提示，请重新打开应用。',
  },
  unavailable: { action: '重试', detail: '暂时无法开启键鼠同步，请重试或重新打开应用。' },
  unsupported: { detail: '全局键鼠同步需要 macOS 10.15 或更高版本。' },
};
let macosInputState: MacosInputStatus | undefined;
let macosInputUpdating = false;
let macosInputRefreshPending = false;
let saving = Promise.resolve();

function displayPercentage(input: HTMLInputElement, output: HTMLOutputElement): void {
  const label = `${input.value}%`;
  output.value = label;
  input.setAttribute('aria-valuetext', label);
}

function displayPreferences(
  preferences: PetPreferences, autostart: boolean, overFullscreen?: boolean,
  profile?: PetProfile, stats?: PetStats,
): void {
  for (const { kind, input, output } of ranges) {
    input.value = String(preferences[kind]);
    displayPercentage(input, output);
  }
  deviceDirection.value = String(preferences.devicesFacePet);
  nickname.value = preferences.nickname ?? '';
  birthday.value = preferences.birthday ?? '';
  for (const [key, input] of Object.entries(themeInputs) as [keyof ThemeColors, HTMLInputElement][]) {
    input.value = preferences.theme?.[key] ?? defaultTheme[key];
  }
  showCompanionDays(profile);
  showCompanionStatus(profile, stats);
  macosOverFullscreen.hidden = overFullscreen === undefined;
  for (const input of form.querySelectorAll<HTMLInputElement>('input[type="radio"], input[type="checkbox"]')) {
    if (input.name === 'autostart' || input.name === 'overFullscreen') {
      input.checked = (input.name === 'autostart' ? autostart : overFullscreen) === true;
      continue;
    }
    const value = preferences[input.name as keyof PetPreferences];
    input.checked = input.type === 'radio' ? input.value === String(value) : value === true;
  }
}

function showCompanionDays(profile?: PetProfile): void {
  if (profile?.firstSeenDay == null) {
    companionDays.hidden = true;
    return;
  }
  const span = Math.max(1, localDayNumber() - profile.firstSeenDay + 1);
  companionDays.textContent = `初识第 ${span} 天 · 一起敲过 ${profile.daysUsed} 天`;
  companionDays.hidden = false;
}

function formatDuration(ms: number): string {
  if (ms < 60_000) return `${Math.round(ms / 1000)} 秒`;
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes} 分钟`;
  return `${(minutes / 60).toFixed(1)} 小时`;
}

function titleFor(profile?: PetProfile, stats?: PetStats): string {
  const total = stats?.total;
  if (profile && profile.intimacy >= 90) return '形影不离';
  if (total && total.fishingMs >= 3_600_000) return '摸鱼王';
  if (total && total.keys >= 10_000) return '卷王';
  if (total && total.headRubs >= 500) return '头号粉丝';
  if (total && total.feeds >= 30) return '投喂达人';
  return '初次见面';
}

const wishInfo: Record<WishKind, { label: string; target: number; unit: string; value: (counters: PetCounters) => number }> = {
  headRubs: { label: '摸摸头', target: 5, unit: '次', value: (counters) => counters.headRubs },
  feed: { label: '投喂', target: 1, unit: '次', value: (counters) => counters.feeds },
  fishing: { label: '摸鱼', target: 60, unit: '秒', value: (counters) => Math.round(counters.fishingMs / 1000) },
  keys: { label: '敲键', target: 300, unit: '次', value: (counters) => counters.keys },
};

function showCompanionStatus(profile?: PetProfile, stats?: PetStats): void {
  const lines: string[] = [];
  if (profile) {
    lines.push(`亲密度 ${profile.intimacy}/100 · 连续陪伴 ${profile.checkinStreak} 天（最佳 ${profile.bestStreak} 天）`);
    lines.push(`连续投喂 ${profile.feedStreak} 天 · 累计投喂 ${profile.totalFeeds} 次`);
    if (profile.wishKind) {
      const info = wishInfo[profile.wishKind];
      const progress = profile.wishDone
        ? info.target
        : Math.min(info.target, stats ? info.value(stats.today) : 0);
      lines.push(`今日愿望：${info.label} ${progress}/${info.target} ${info.unit}${profile.wishDone ? ' · 已达成' : ''}`);
    }
  }
  if (stats) {
    const today = stats.today;
    lines.push(`今日：敲键 ${today.keys} · 摸头 ${today.headRubs} · 摸鱼 ${formatDuration(today.fishingMs)}`);
  }
  if (profile || stats) lines.push(`称号：${titleFor(profile, stats)}`);
  companionStats.textContent = lines.join('\n');
}

function themeValue(): ThemeColors {
  const value = {} as ThemeColors;
  for (const [key, input] of Object.entries(themeInputs) as [keyof ThemeColors, HTMLInputElement][]) {
    value[key] = input.value;
  }
  return value;
}

function showError(message: string, error?: unknown): void {
  if (error) console.error(message, error);
  status.textContent = message;
  status.hidden = false;
}

async function loadSettings(): Promise<void> {
  if (!tauri) {
    showError('请从桌宠打开设置。');
    return;
  }
  try {
    const { preferences, autostart, gameMode: gameModeEnabled, macosInput, overFullscreen, profile, stats } =
      await tauri.core.invoke<PetSettings>('get_pet_settings');
    displayPreferences(preferences, autostart, overFullscreen, profile, stats);
    displayMacosInput(macosInput);
    gameMode.hidden = gameModeEnabled === undefined;
    gameModeAction.hidden = gameModeEnabled === true;
    gameModeActive.hidden = gameModeEnabled !== true;
    fields.disabled = false;
  } catch (error) {
    showError('读取设置失败。', error);
  }
}

gameModeAction.addEventListener('click', () => {
  gameModeStatus.textContent = '';
  gameModeDialog.showModal();
});

gameModeDialog.addEventListener('submit', async (event) => {
  if (!tauri || event.submitter?.getAttribute('value') !== 'restart') return;
  event.preventDefault();
  fields.disabled = true;
  gameModeDialog.close();
  gameModeStatus.textContent = '正在请求 Windows 管理员权限…';
  try {
    await saving;
    await tauri.core.invoke('restart_in_game_mode');
  } catch (error) {
    gameModeStatus.textContent = typeof error === 'string' ? error : '无法重启 YIERBUBU，请重试。';
    fields.disabled = false;
    gameModeAction.focus();
  }
});

function displayMacosInput(state: MacosInputStatus | undefined): void {
  macosInputState = state;
  macosInput.hidden = state === undefined;
  if (state === undefined) return;
  const { action, detail } = macosInputLabels[state];
  macosInputAction.hidden = action === undefined;
  macosInputAction.textContent = action ?? '';
  macosInputStatus.textContent = detail;
}

async function updateMacosInput(enabled?: boolean): Promise<void> {
  if (!tauri || macosInputState === undefined) return;
  const refreshing = enabled === undefined;
  if (macosInputUpdating) {
    if (refreshing) macosInputRefreshPending = true;
    return;
  }
  macosInputUpdating = true;
  macosInputAction.disabled = true;
  try {
    if (refreshing) {
      const settings = await tauri.core.invoke<PetSettings>('get_pet_settings');
      displayMacosInput(settings.macosInput);
    } else {
      displayMacosInput(await tauri.core.invoke<MacosInputStatus>('set_macos_input', { enabled }));
      status.hidden = true;
    }
  } catch (error) {
    showError(refreshing ? '读取键鼠同步状态失败。' : '更新键鼠同步状态失败。', error);
  } finally {
    macosInputUpdating = false;
    macosInputAction.disabled = false;
    if (macosInputRefreshPending) {
      macosInputRefreshPending = false;
      void updateMacosInput();
    }
  }
}

window.addEventListener('focus', () => {
  void updateMacosInput();
});

macosInputAction.addEventListener('click', () => {
  void updateMacosInput(macosInputState !== 'running');
});

function preferenceFor(input: EventTarget | null): PreferenceChange | undefined {
  if (input === deviceDirection) return { kind: 'devicesFacePet', value: deviceDirection.value === 'true' };
  if (input === nickname) return { kind: 'nickname', value: nickname.value };
  if (input === birthday) return { kind: 'birthday', value: birthday.value };
  if (!(input instanceof HTMLInputElement)) return;
  switch (input.name) {
    case 'character':
      return { kind: 'character', value: input.value === '布布' ? '布布' : '一二' };
    case 'alwaysOnTop':
      return { kind: 'alwaysOnTop', value: input.checked };
    case 'keyProjection':
      return { kind: 'keyProjection', value: input.checked };
    case 'bubbleEnabled':
      return { kind: 'bubbleEnabled', value: input.checked };
    case 'comboEnabled':
      return { kind: 'comboEnabled', value: input.checked };
    case 'hourlyChime':
      return { kind: 'hourlyChime', value: input.checked };
    case 'autostart':
    case 'overFullscreen':
      return { kind: input.name, value: input.checked };
  }
}

async function savePreference(change: PreferenceChange): Promise<void> {
  try {
    await tauri?.core.invoke('set_pet_preference', { change });
    status.hidden = true;
  } catch (error) {
    showError('保存设置失败。', error);
  }
}

for (const { kind, input, output } of ranges) {
  let pending: number | undefined;
  let queued = false;
  input.addEventListener('input', () => {
    displayPercentage(input, output);
    pending = input.valueAsNumber;
    if (queued) return;
    queued = true;
    saving = saving.then(async () => {
      // 拖动快于设置更新时，跳过中间值，保留最后一次选择。
      while (pending !== undefined) {
        const value = pending;
        pending = undefined;
        await savePreference({ kind, value });
      }
      queued = false;
    });
  });
}

for (const input of Object.values(themeInputs)) {
  input.addEventListener('input', () => {
    const value = themeValue();
    saving = saving.then(() => savePreference({ kind: 'theme', value }));
  });
}

themeReset.addEventListener('click', () => {
  for (const [key, input] of Object.entries(themeInputs) as [keyof ThemeColors, HTMLInputElement][]) {
    input.value = defaultTheme[key];
  }
  saving = saving.then(() => savePreference({ kind: 'theme', value: { ...defaultTheme } }));
  status.hidden = true;
});

form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('change', (event) => {
  const change = preferenceFor(event.target);
  if (!change) return;
  saving = saving.then(() => savePreference(change));
});

void loadSettings();
