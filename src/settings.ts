import './settings.css';
import {
  defaultRestReminder,
  formatVersion,
  tauri,
  type AutostartState,
  type LinuxInputStatus,
  type MacosInputStatus,
  type PetPreferences,
  type PetSettings,
  type PreferenceChange,
  type RestReminderPreferences,
  type UpdateMode,
} from './desktopApi';
import { accessories, DAILY_INTIMACY_CAP, levelFor, MAX_INTIMACY, unlockedLevel } from './levels';
import { MOOD_DAILY_GAIN_CAP, moodMeter, parseStoredMood } from './mood';
import {
  badgeDefs, badgeGoals, badgeOrder, fishScheduleHint, fishSpecies, minFishCount, rareFishCount,
  readBadgeDates, readFishCounts, readUnlockedBadges, type BadgeId,
} from './collection';
import { readLifetime } from './lifetime';
import { mountAquarium } from './aquarium';
import { diaryStorageKey, timelineStorageKey, type DiaryEntry, type TimelineEvent } from './journal';
import { defaultTheme } from './themeDefaults';
import { changelog, currentVersion } from './changelog';
import { localDayNumber } from './speech';
import type { PetProfile, PetStats, ThemeColors } from './desktopApi';
import { defaultKeyboardLayout, isKeyboardLayout } from './keyboard';

const form = document.querySelector<HTMLFormElement>('#settings')!;
const fields = document.querySelector<HTMLFieldSetElement>('#settings-fields')!;
const status = document.querySelector<HTMLParagraphElement>('#settings-status')!;
const appVersionLabel = document.querySelector<HTMLSpanElement>('#app-version')!;
const updateCheckAction = document.querySelector<HTMLButtonElement>('#update-check-action')!;
const updateCheckLatest = document.querySelector<HTMLSpanElement>('#update-check-latest')!;
const updateMessage = document.querySelector<HTMLParagraphElement>('#update-message')!;
const updateModeSelect = document.querySelector<HTMLSelectElement>('#update-mode')!;
const ranges = (['scale', 'opacity'] as const).map((kind) => ({
  kind,
  input: document.querySelector<HTMLInputElement>(`#pet-${kind}`)!,
  output: document.querySelector<HTMLOutputElement>(`#${kind}-value`)!,
}));
const deviceDirection = document.querySelector<HTMLSelectElement>('#device-direction')!;
const keyboardLayout = document.querySelector<HTMLSelectElement>('#keyboard-layout')!;
const autostartInput = document.querySelector<HTMLInputElement>('#autostart')!;
const autostartGameModeRow = document.querySelector<HTMLDivElement>('#autostart-game-mode-row')!;
const autostartGameModeInput = document.querySelector<HTMLInputElement>('#autostart-game-mode')!;
const autostartStatus = document.querySelector<HTMLParagraphElement>('#autostart-status')!;
const gameMode = document.querySelector<HTMLElement>('#game-mode')!;
const gameModeAction = document.querySelector<HTMLButtonElement>('#game-mode-action')!;
const gameModeActive = document.querySelector<HTMLSpanElement>('#game-mode-active')!;
const gameModeStatus = document.querySelector<HTMLParagraphElement>('#game-mode-status')!;
const gameModeDialog = document.querySelector<HTMLDialogElement>('#game-mode-dialog')!;
const macosInput = document.querySelector<HTMLDivElement>('#macos-input')!;
const macosInputAction = document.querySelector<HTMLButtonElement>('#macos-input-action')!;
const macosInputStatus = document.querySelector<HTMLParagraphElement>('#macos-input-status')!;
const macosOverFullscreen = document.querySelector<HTMLDivElement>('#macos-over-fullscreen')!;
const linuxInputStatus = document.querySelector<HTMLParagraphElement>('#linux-input-status')!;
const restReminderEnabled = document.querySelector<HTMLInputElement>('#rest-reminder-enabled')!;
const restReminderOptions = document.querySelector<HTMLFieldSetElement>('#rest-reminder-options')!;
const restReminderMinutes = document.querySelector<HTMLInputElement>('#rest-reminder-minutes')!;
const restReminderCondition = document.querySelector<HTMLSelectElement>('#rest-reminder-condition')!;
const restReminderRule = document.querySelector<HTMLParagraphElement>('#rest-reminder-rule')!;
const nicknameInput = document.querySelector<HTMLInputElement>('#nickname')!;
const birthdayInput = document.querySelector<HTMLInputElement>('#birthday')!;
const accessoryList = document.querySelector<HTMLDivElement>('#accessory-list')!;
const companionSummary = document.querySelector<HTMLDivElement>('#companion-summary')!;
const focusTodayEl = document.querySelector<HTMLParagraphElement>('#focus-today')!;
const weeklyReportEl = document.querySelector<HTMLDivElement>('#weekly-report')!;
const accessoryLevel = document.querySelector<HTMLSpanElement>('#accessory-level')!;
const themeReset = document.querySelector<HTMLButtonElement>('#theme-reset')!;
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
let currentAccessory = 'none';
let currentProfile: PetProfile | undefined;
const linuxInputLabels: Record<LinuxInputStatus, string> = {
  running: 'X11 全局键鼠同步已就绪，可通过桌宠右键菜单暂停。',
  wayland: '当前为 Wayland 会话，仅响应桌宠窗口内的键鼠。要在其他应用输入时同步动作，请注销后在登录界面选择「Ubuntu on Xorg」。窗口置顶和位置恢复也可能受 Wayland 限制。',
  unavailable: '无法启动全局键鼠同步。请确认使用「Ubuntu on Xorg」会话，并已安装 libx11-6 和 libxi6，然后重新打开应用。',
};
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
let autostartEnabled = false;
let autostartGameMode: boolean | undefined;
let autostartUpdating = false;
let currentGameMode = false;
let updateChecking = false;
let saving = Promise.resolve();
let savedRestReminder = defaultRestReminder;
let restReminderRevision = 0;

function isUpdateMode(value: string): value is UpdateMode {
  return value === 'manual' || value === 'auto';
}

function showUpdateMessage(text: string, tone: 'info' | 'error'): void {
  updateMessage.textContent = text;
  updateMessage.dataset.tone = tone;
  updateMessage.hidden = false;
}

function clearUpdateMessage(): void {
  updateMessage.textContent = '';
  delete updateMessage.dataset.tone;
  updateMessage.hidden = true;
}

function resetUpdateCheckButton(): void {
  updateCheckLatest.hidden = true;
  updateCheckAction.hidden = false;
  updateCheckAction.disabled = false;
  updateCheckAction.textContent = '前往 Releases 下载最新版';
}

async function runUpdateCheck(): Promise<void> {
  if (!tauri || updateChecking) return;
  updateChecking = true;
  clearUpdateMessage();
  updateCheckLatest.hidden = true;
  updateCheckAction.disabled = true;
  updateCheckAction.textContent = '打开中…';
  try {
    await tauri.core.invoke('open_releases_page');
    showUpdateMessage('已打开 GitHub Releases 页面，下载最新安装包覆盖安装即可（会保留你的配置和陪伴记忆）', 'info');
  } catch (error) {
    console.error('failed to open releases page', error);
    showUpdateMessage('无法打开浏览器，请手动访问 https://github.com/Leo-fu25/YIERBUBU/releases', 'error');
  } finally {
    updateChecking = false;
    resetUpdateCheckButton();
  }
}

function displayPercentage(input: HTMLInputElement, output: HTMLOutputElement): void {
  const label = `${input.value}%`;
  output.value = label;
  input.setAttribute('aria-valuetext', label);
}

function displayAutostart(enabled: boolean, gameModeState: boolean | undefined): void {
  autostartEnabled = enabled;
  autostartGameMode = gameModeState;
  autostartInput.checked = enabled;
  autostartGameModeRow.hidden = gameModeState === undefined || !enabled;
  autostartGameModeInput.checked = gameModeState === true;
}

function showAutostartStatus(message: string, tone?: 'error'): void {
  autostartStatus.textContent = message;
  if (tone) {
    autostartStatus.dataset.tone = tone;
  } else {
    delete autostartStatus.dataset.tone;
  }
}

function updateRestReminderOptions(): void {
  restReminderOptions.disabled = !restReminderEnabled.checked;
  restReminderRule.textContent = restReminderCondition.value === 'interval'
    ? '按设定间隔提醒，摸鱼时继续计时。'
    : '转椅摸鱼或偷偷玩手机时，重新计时。';
}

function displayRestReminder(preferences: RestReminderPreferences): void {
  restReminderEnabled.checked = preferences.enabled;
  restReminderMinutes.value = String(preferences.minutes);
  restReminderCondition.value = preferences.condition;
  updateRestReminderOptions();
}

function displayPreferences(preferences: PetPreferences, overFullscreen?: boolean, profile?: PetProfile): void {
  for (const { kind, input, output } of ranges) {
    input.value = String(preferences[kind]);
    displayPercentage(input, output);
  }
  currentProfile = profile;
  nicknameInput.value = preferences.nickname ?? '';
  birthdayInput.value = preferences.birthday ?? '';
  currentAccessory = preferences.accessory ?? 'none';
  for (const [key, input] of Object.entries(themeInputs) as [keyof ThemeColors, HTMLInputElement][]) {
    input.value = preferences.theme?.[key] ?? defaultTheme[key];
  }
  renderAccessories();
  deviceDirection.value = String(preferences.devicesFacePet);
  keyboardLayout.value = isKeyboardLayout(preferences.keyboardLayout)
    ? preferences.keyboardLayout : defaultKeyboardLayout;
  updateModeSelect.value = isUpdateMode(preferences.updateMode) ? preferences.updateMode : 'manual';
  macosOverFullscreen.hidden = overFullscreen === undefined;
  for (const input of form.querySelectorAll<HTMLInputElement>('input[type="radio"], input[type="checkbox"]')) {
    if (input === autostartInput || input === autostartGameModeInput || input === restReminderEnabled) {
      continue;
    }
    if (input.name === 'overFullscreen') {
      input.checked = overFullscreen === true;
      continue;
    }
    const value = preferences[input.name as keyof PetPreferences];
    input.checked = input.type === 'radio' ? input.value === String(value) : value === true;
  }
  savedRestReminder = preferences.restReminder ?? defaultRestReminder;
  displayRestReminder(savedRestReminder);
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
    const {
      appVersion,
      preferences,
      autostart,
      autostartGameMode: autostartGameModeEnabled,
      gameMode: gameModeEnabled,
      macosInput,
      overFullscreen,
      linuxInput,
      profile,
      stats,
    } = await tauri.core.invoke<PetSettings>('get_pet_settings');
    appVersionLabel.textContent = `当前版本 ${formatVersion(appVersion)}`;
    currentGameMode = gameModeEnabled === true;
    displayPreferences(preferences, overFullscreen, profile);
    renderCompanion(profile, stats);
    renderWeekly(profile, stats);
    renderFocusStats(stats);
    renderFishDex();
    renderCollection(profile, stats);
    displayAutostart(autostart, autostartGameModeEnabled);
    displayMacosInput(macosInput);
    gameMode.hidden = gameModeEnabled === undefined;
    gameModeAction.hidden = gameModeEnabled === true;
    gameModeActive.hidden = gameModeEnabled !== true;
    linuxInputStatus.hidden = linuxInput === undefined;
    linuxInputStatus.textContent = linuxInput === undefined ? '' : linuxInputLabels[linuxInput];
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
  if (input === updateModeSelect && isUpdateMode(updateModeSelect.value)) {
    return { kind: 'updateMode', value: updateModeSelect.value };
  }
  if (input === deviceDirection) return { kind: 'devicesFacePet', value: deviceDirection.value === 'true' };
  if (input === nicknameInput) return { kind: 'nickname', value: nicknameInput.value };
  if (input === birthdayInput) return { kind: 'birthday', value: birthdayInput.value };
  if (input === keyboardLayout && isKeyboardLayout(keyboardLayout.value)) {
    return { kind: 'keyboardLayout', value: keyboardLayout.value };
  }
  if (!(input instanceof HTMLInputElement)) return;
  switch (input.name) {
    case 'character':
      return { kind: 'character', value: input.value === '布布' ? '布布' : '一二' };
    case 'alwaysOnTop':
      return { kind: 'alwaysOnTop', value: input.checked };
    case 'keyProjection':
      return { kind: 'keyProjection', value: input.checked };
    case 'overFullscreen':
      return { kind: input.name, value: input.checked };
    case 'bubbleEnabled':
      return { kind: 'bubbleEnabled', value: input.checked };
    case 'comboEnabled':
      return { kind: 'comboEnabled', value: input.checked };
    case 'hourlyChime':
      return { kind: 'hourlyChime', value: input.checked };
    case 'fishSound':
      return { kind: 'fishSound', value: input.checked };
    case 'fishAuto':
      return { kind: 'fishAuto', value: input.checked };
    case 'seasonalAmbience':
      return { kind: 'seasonalAmbience', value: input.checked };
    case 'randomStickers':
      return { kind: 'randomStickers', value: input.checked };
    case 'tone':
      return { kind: 'tone', value: input.value };
  }
}

async function updateAutostart(enabled: boolean, gameModeRequested: boolean): Promise<void> {
  if (!tauri || autostartUpdating) {
    displayAutostart(autostartEnabled, autostartGameMode);
    return;
  }
  autostartUpdating = true;
  autostartInput.disabled = true;
  autostartGameModeInput.disabled = true;
  const mayRequestElevation =
    autostartGameMode !== undefined &&
    !currentGameMode &&
    (gameModeRequested || autostartGameMode === true);
  showAutostartStatus(mayRequestElevation ? '正在请求 Windows 管理员权限…' : '');
  try {
    const result = await tauri.core.invoke<AutostartState>('set_autostart', {
      enabled,
      gameMode: gameModeRequested,
    });
    displayAutostart(result.enabled, result.gameMode);
    showAutostartStatus('');
    status.hidden = true;
  } catch (error) {
    displayAutostart(autostartEnabled, autostartGameMode);
    showAutostartStatus(
      typeof error === 'string' ? error : '更新开机自启动失败，请重试。',
      'error',
    );
  } finally {
    autostartUpdating = false;
    autostartInput.disabled = false;
    autostartGameModeInput.disabled = false;
  }
}

autostartInput.addEventListener('change', () => {
  void updateAutostart(autostartInput.checked, false);
});

autostartGameModeInput.addEventListener('change', () => {
  void updateAutostart(true, autostartGameModeInput.checked);
});

async function savePreference(change: PreferenceChange): Promise<boolean> {
  try {
    await tauri?.core.invoke('set_pet_preference', { change });
    status.hidden = true;
    return true;
  } catch (error) {
    showError('保存设置失败。', error);
    return false;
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

updateCheckAction.addEventListener('click', () => {
  void runUpdateCheck();
});

form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('change', (event) => {
  if (event.target === restReminderEnabled || event.target === restReminderMinutes || event.target === restReminderCondition) {
    if (event.target === restReminderMinutes && !restReminderMinutes.reportValidity()) {
      restReminderMinutes.value = String(savedRestReminder.minutes);
      return;
    }
    updateRestReminderOptions();
    const revision = ++restReminderRevision;
    const value: RestReminderPreferences = {
      enabled: restReminderEnabled.checked,
      minutes: Number.isInteger(restReminderMinutes.valueAsNumber) ? restReminderMinutes.valueAsNumber : savedRestReminder.minutes,
      condition: restReminderCondition.value === 'interval' ? 'interval' : 'noFishing',
    };
    saving = saving.then(async () => {
      if (await savePreference({ kind: 'restReminder', value })) savedRestReminder = value;
      else if (revision === restReminderRevision) displayRestReminder(savedRestReminder);
    });
    return;
  }
  const change = preferenceFor(event.target);
  if (!change) return;
  saving = saving.then(async () => {
    const ok = await savePreference(change);
    if (ok && change.kind === 'updateMode' && change.value === 'auto') {
      void runUpdateCheck();
    }
  });
});

void tauri?.window.getCurrentWindow().listen<PetPreferences>('pet-preferences', ({ payload }) => {
  for (const input of form.querySelectorAll<HTMLInputElement>('input[type="radio"][name="character"]')) {
    input.checked = input.value === payload.character;
  }
}).catch(console.error);

const weekdayNames = ['日', '一', '二', '三', '四', '五', '六'];

function renderFocusStats(stats?: PetStats): void {
  const today = stats?.today.focusSessions ?? 0;
  const total = stats?.total.focusSessions ?? 0;
  focusTodayEl.textContent = `今日完成 ${today} 个番茄 · 累计 ${total} 个`;
}

function renderWeekly(profile?: PetProfile, stats?: PetStats): void {
  if (!profile || !stats) { weeklyReportEl.hidden = true; return; }
  weeklyReportEl.hidden = false;
  const todayDay = localDayNumber();
  const history = stats.history ?? [];
  const findDay = (day: number) => {
    if (stats.day === day) return stats.today;
    const entry = history.find((item) => item.day === day);
    return entry?.counters;
  };
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = todayDay - 6 + index;
    const counters = findDay(day);
    const date = new Date(day * 86_400_000);
    const score = counters
      ? counters.keys + counters.headRubs * 20 + counters.feeds * 40
        + Math.round(counters.fishingMs / 1000 * 5) + (counters.focusSessions ?? 0) * 100
      : 0;
    return { day, label: `周${weekdayNames[date.getUTCDay()]}`, score, counters };
  });
  const maxScore = Math.max(1, ...days.map((item) => item.score));
  const sum = { keys: 0, headRubs: 0, feeds: 0, fishingMs: 0, focus: 0, fish: 0 };
  for (const item of days) {
    if (!item.counters) continue;
    sum.keys += item.counters.keys;
    sum.headRubs += item.counters.headRubs;
    sum.feeds += item.counters.feeds;
    sum.fishingMs += item.counters.fishingMs;
    sum.focus += item.counters.focusSessions ?? 0;
    sum.fish += item.counters.fishCaught;
  }
  const bars = days.map((item) => `
    <div class="weekly-day" title="${item.label}：敲键 ${item.counters?.keys ?? 0} · 摸头 ${item.counters?.headRubs ?? 0} · 投喂 ${item.counters?.feeds ?? 0} · 专注 ${item.counters?.focusSessions ?? 0}">
      <div class="weekly-bar-track"><i style="height:${Math.max(4, Math.round(item.score / maxScore * 100))}%"></i></div>
      <span>${item.label}</span>
    </div>`).join('');
  const headline = sum.focus > 0
    ? `这周你敲了 ${sum.keys} 次键盘，喂了我 ${sum.feeds} 次，还完成了 ${sum.focus} 个专注番茄。`
    : `这周你敲了 ${sum.keys} 次键盘，喂了我 ${sum.feeds} 次，摸鱼 ${formatDuration(sum.fishingMs)}。`;
  const encouragement = profile.checkinStreak >= 3
    ? `已经连续陪伴 ${profile.checkinStreak} 天啦，继续加油！`
    : '每天来看我一眼就很开心～';
  weeklyReportEl.innerHTML = `
    <div class="weekly-headline">${headline}<br>${encouragement}</div>
    <div class="weekly-chart">${bars}</div>
    <div class="companion-stats-grid weekly-grid">
      <div><span>敲键</span><strong>${sum.keys}</strong></div>
      <div><span>摸头</span><strong>${sum.headRubs}</strong></div>
      <div><span>投喂</span><strong>${sum.feeds}</strong></div>
      <div><span>摸鱼</span><strong>${formatDuration(sum.fishingMs)}</strong></div>
      <div><span>专注</span><strong>${sum.focus}</strong></div>
      <div><span>钓鱼</span><strong>${sum.fish}</strong></div>
      <div><span>连续陪伴</span><strong>${profile.checkinStreak} 天</strong></div>
      <div><span>最佳连击</span><strong>${profile.bestStreak} 天</strong></div>
    </div>`;
}

function themeValue(): ThemeColors {
  const value = {} as ThemeColors;
  for (const [key, input] of Object.entries(themeInputs) as [keyof ThemeColors, HTMLInputElement][]) {
    value[key] = input.value;
  }
  return value;
}

function renderAccessories(): void {
  const profile = currentProfile;
  const unlocked = profile ? unlockedLevel(profile.bestIntimacy ?? 0, profile.intimacy) : 1;
  const level = levelFor(profile?.intimacy ?? 0);
  accessoryLevel.textContent = `Lv.${level.level} ${level.name}`;
  accessoryList.replaceChildren();
  for (const item of accessories) {
    const available = item.level <= unlocked;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'accessory-chip';
    button.setAttribute('aria-pressed', String(currentAccessory === item.id));
    button.disabled = !available;
    const name = document.createElement('span');
    name.className = 'acc-name';
    name.textContent = item.name;
    const requirement = document.createElement('span');
    requirement.className = 'acc-req';
    requirement.textContent = available
      ? currentAccessory === item.id ? '佩戴中' : '可佩戴'
      : `Lv.${item.level} 解锁`;
    button.append(name, requirement);
    button.addEventListener('click', () => {
      if (!available) return;
      currentAccessory = item.id;
      renderAccessories();
      saving = saving.then(async () => { await savePreference({ kind: 'accessory', value: item.id }); });
    });
    accessoryList.append(button);
  }
}

for (const input of Object.values(themeInputs)) {
  input.addEventListener('input', () => {
    const value = themeValue();
    saving = saving.then(async () => { await savePreference({ kind: 'theme', value }); });
  });
}

themeReset.addEventListener('click', () => {
  for (const [key, input] of Object.entries(themeInputs) as [keyof ThemeColors, HTMLInputElement][]) {
    input.value = defaultTheme[key];
  }
  saving = saving.then(async () => { await savePreference({ kind: 'theme', value: { ...defaultTheme } }); });
});

const changelogEl = document.querySelector<HTMLDivElement>('#changelog')!;
changelogEl.innerHTML = changelog.map((release) => `
  <article class="release-card${release.version === currentVersion ? ' current' : ''}">
    <header class="release-head">
      <span class="release-version">v${release.version}</span>
      ${release.version === currentVersion ? '<span class="release-current">当前版本</span>' : ''}
      <span class="release-date">${release.date}</span>
    </header>
    <p class="release-summary">${release.summary}</p>
    ${release.sections.map((section) => `
      <section class="release-section">
        <h3>${section.title}</h3>
        <ul>${section.items.map((item) => `<li>${item}</li>`).join('')}</ul>
      </section>`).join('')}
  </article>`).join('');


interface TodoItem { text: string; doneDay: number | null }
interface AnniversaryItem { name: string; date: string }

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

function renderFishDex(): void {
  const list = document.querySelector<HTMLDivElement>('#fish-dex')!;
  const count = document.querySelector<HTMLSpanElement>('#fish-dex-count')!;
  const mask = Number(localStorage.getItem('yierbubu.fishDex') ?? 0) || 0;
  let unlocked = 0;
  list.replaceChildren();
  fishSpecies.forEach((species, index) => {
    const caught = (mask & (1 << index)) !== 0;
    if (caught) unlocked += 1;
    const chip = document.createElement('div');
    chip.className = `fish-chip${caught ? ' caught' : ''}`;
    const schedule = fishScheduleHint(species);
    if (caught) chip.textContent = `🐟 ${species.name}`;
    else if (schedule) chip.textContent = `⏳ ${species.name}`;
    else chip.textContent = '❓ 未解锁';
    if (schedule) chip.title = `${species.name}：${schedule}`;
    list.append(chip);
  });
  count.textContent = `图鉴 ${unlocked}/${fishSpecies.length}`;
}

function renderTodoList(): void {
  const list = document.querySelector<HTMLDivElement>('#todo-list')!;
  const todos = readJson<TodoItem[]>('yierbubu.todos', []);
  const today = localDayNumber();
  list.replaceChildren();
  if (todos.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'companion-hint';
    empty.textContent = '还没有待办，桌宠会在对话里偶尔提醒你。';
    list.append(empty);
    return;
  }
  todos.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = 'todo-row';
    const check = document.createElement('button');
    check.type = 'button';
    check.className = 'todo-check';
    const done = item.doneDay === today;
    check.textContent = done ? '☑' : '☐';
    check.setAttribute('aria-pressed', String(done));
    check.addEventListener('click', () => {
      const next = [...readJson<TodoItem[]>('yierbubu.todos', [])];
      const target = next[index];
      if (!target) return;
      const wasDone = target.doneDay === today;
      target.doneDay = wasDone ? null : today;
      writeJson('yierbubu.todos', next);
      renderTodoList();
      if (!wasDone && tauri) {
        void tauri.core.invoke('record_care', { todayDay: today, action: 'todo' }).catch(console.error);
      }
    });
    const text = document.createElement('span');
    text.className = done ? 'todo-text done' : 'todo-text';
    text.textContent = item.text;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'todo-remove';
    remove.textContent = '删除';
    remove.addEventListener('click', () => {
      const next = readJson<TodoItem[]>('yierbubu.todos', []).filter((_, i) => i !== index);
      writeJson('yierbubu.todos', next);
      renderTodoList();
    });
    row.append(check, text, remove);
    list.append(row);
  });
}

function renderAnnivList(): void {
  const list = document.querySelector<HTMLDivElement>('#anniv-list')!;
  const items = readJson<AnniversaryItem[]>('yierbubu.anniversaries', []);
  list.replaceChildren();
  if (items.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'companion-hint';
    empty.textContent = '添加后会自动计算距离纪念日还有几天，临近时桌宠会在对话里提醒你。';
    list.append(empty);
    return;
  }
  items.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = 'todo-row';
    const text = document.createElement('span');
    text.className = 'todo-text';
    text.textContent = `${item.name} · ${item.date}`;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'todo-remove';
    remove.textContent = '删除';
    remove.addEventListener('click', () => {
      const next = readJson<AnniversaryItem[]>('yierbubu.anniversaries', []).filter((_, i) => i !== index);
      writeJson('yierbubu.anniversaries', next);
      renderAnnivList();
    });
    row.append(text, remove);
    list.append(row);
  });
}

function setupArchiveControls(): void {
  const exportButton = document.querySelector<HTMLButtonElement>('#archive-export')!;
  const importButton = document.querySelector<HTMLButtonElement>('#archive-import')!;
  const fileInput = document.querySelector<HTMLInputElement>('#archive-file')!;
  const statusEl = document.querySelector<HTMLParagraphElement>('#archive-status')!;
  try {
    const notice = sessionStorage.getItem('yierbubu.archiveNotice');
    if (notice) {
      sessionStorage.removeItem('yierbubu.archiveNotice');
      statusEl.textContent = notice;
    }
  } catch { /* ignore */ }
  const showStatus = (message: string) => { statusEl.textContent = message; };

  exportButton.addEventListener('click', async () => {
    const data: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key?.startsWith('yierbubu.')) continue;
      const value = localStorage.getItem(key);
      if (value !== null) data[key] = value;
    }
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');
    const payload = {
      app: 'YIERBUBU',
      type: 'companion-archive',
      version: 1,
      exportedAt: now.toISOString(),
      localStorage: data,
    };
    const filename = `yierbubu-archive-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json`;
    try {
      if (tauri) {
        const path = await tauri.core.invoke<string>('export_archive', {
          filename,
          content: JSON.stringify(payload, null, 2),
        });
        showStatus(`已导出到：${path}`);
      } else {
        const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
        showStatus(`已导出 ${Object.keys(data).length} 项数据`);
      }
    } catch (error) {
      showStatus(`导出失败：${error instanceof Error ? error.message : String(error)}`);
    }
  });

  importButton.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { type?: string; localStorage?: Record<string, unknown> };
      if (parsed?.type !== 'companion-archive' || !parsed.localStorage || typeof parsed.localStorage !== 'object') {
        throw new Error('这不是有效的陪伴档案文件');
      }
      let restored = 0;
      for (const [key, value] of Object.entries(parsed.localStorage)) {
        if (!key.startsWith('yierbubu.') || typeof value !== 'string') continue;
        localStorage.setItem(key, value);
        restored += 1;
      }
      const notice = `已导入 ${restored} 项数据。请退出并重新打开桌宠，让回忆完全加载。`;
      try { sessionStorage.setItem('yierbubu.archiveNotice', notice); } catch { /* ignore */ }
      showStatus(notice);
      location.reload();
    } catch (error) {
      showStatus(`导入失败：${error instanceof Error ? error.message : String(error)}`);
    }
  });
}

function setupTodoControls(): void {
  const todoInput = document.querySelector<HTMLInputElement>('#todo-input')!;
  document.querySelector<HTMLButtonElement>('#todo-add')!.addEventListener('click', () => {
    const text = todoInput.value.trim();
    if (!text) return;
    const todos = readJson<TodoItem[]>('yierbubu.todos', []);
    if (todos.length >= 5) return;
    todos.push({ text, doneDay: null });
    writeJson('yierbubu.todos', todos);
    todoInput.value = '';
    renderTodoList();
  });
  todoInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); document.querySelector<HTMLButtonElement>('#todo-add')!.click(); }
  });
  const annivName = document.querySelector<HTMLInputElement>('#anniv-name')!;
  const annivDate = document.querySelector<HTMLInputElement>('#anniv-date')!;
  document.querySelector<HTMLButtonElement>('#anniv-add')!.addEventListener('click', () => {
    const name = annivName.value.trim();
    const date = annivDate.value.trim();
    if (!name || !/^\d{2}-\d{2}$/.test(date)) return;
    const items = readJson<AnniversaryItem[]>('yierbubu.anniversaries', []);
    if (items.length >= 3) return;
    items.push({ name, date });
    writeJson('yierbubu.anniversaries', items);
    annivName.value = '';
    annivDate.value = '';
    renderAnnivList();
  });
  renderTodoList();
  renderAnnivList();
}

function dayLabel(day: number): string {
  const date = new Date(day * 86_400_000);
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
}

function formatDuration(ms: number): string {
  if (ms < 60_000) return `${Math.round(ms / 1000)} 秒`;
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes} 分钟`;
  return `${(minutes / 60).toFixed(1)} 小时`;
}

interface TitleRule { name: string; kind: 'keys' | 'headRubs' | 'feeds' | 'fishingMs' | 'intimacy'; target: number; action: string; format: (n: number) => string; }
const titleRules: TitleRule[] = [
  { name: '奶茶初体验', kind: 'feeds', target: 5, action: '投喂', format: (n) => `${n} 次` },
  { name: '摸头学徒', kind: 'headRubs', target: 25, action: '摸头', format: (n) => `${n} 次` },
  { name: '键盘新手', kind: 'keys', target: 500, action: '敲键', format: (n) => `${n} 次` },
  { name: '摸鱼新手', kind: 'fishingMs', target: 180, action: '摸鱼', format: (n) => formatDuration(n * 1000) },
  { name: '亲近', kind: 'intimacy', target: 500, action: '提升亲密度', format: (n) => `${n} 点` },
  { name: '头号粉丝', kind: 'headRubs', target: 250, action: '摸头', format: (n) => `${n} 次` },
  { name: '投喂小能手', kind: 'feeds', target: 25, action: '投喂', format: (n) => `${n} 次` },
  { name: '摸鱼熟练工', kind: 'fishingMs', target: 1200, action: '摸鱼', format: (n) => formatDuration(n * 1000) },
  { name: '键帽常客', kind: 'keys', target: 3000, action: '敲键', format: (n) => `${n} 次` },
  { name: '要好', kind: 'intimacy', target: 750, action: '提升亲密度', format: (n) => `${n} 点` },
  { name: '投喂达人', kind: 'feeds', target: 60, action: '投喂', format: (n) => `${n} 次` },
  { name: '摸头大师', kind: 'headRubs', target: 1000, action: '摸头', format: (n) => `${n} 次` },
  { name: '摸鱼王', kind: 'fishingMs', target: 7200, action: '摸鱼', format: (n) => formatDuration(n * 1000) },
  { name: '卷王', kind: 'keys', target: 30_000, action: '敲键', format: (n) => `${n} 次` },
  { name: '形影不离', kind: 'intimacy', target: 1000, action: '提升亲密度', format: (n) => `${n} 点` },
];

function renderCompanion(profile?: PetProfile, stats?: PetStats): void {
  if (!profile) { companionSummary.hidden = true; return; }
  companionSummary.hidden = false;
  const today = stats?.today ?? { keys: 0, headRubs: 0, cheekPinches: 0, boops: 0, feeds: 0, fishingSessions: 0, fishingMs: 0, fishCaught: 0 };
  const total = stats?.total ?? today;
  const intimacy = Math.max(0, Math.min(MAX_INTIMACY, profile.intimacy));
  const level = levelFor(intimacy);
  const spanToNext = level.next === null ? 0 : level.next - level.floor;
  const levelPercent = level.next === null ? 100 : Math.round(((intimacy - level.floor) / Math.max(1, spanToNext)) * 100);
  const levelHint = level.next === null || level.nextName === null
    ? `已达到最高等级「${level.name}」`
    : `本级进度 ${intimacy - level.floor}/${spanToNext} · 距 Lv.${level.level + 1}「${level.nextName}」还差 ${level.next - intimacy} 点`;
  const dailyEarned = Math.max(0, Math.min(DAILY_INTIMACY_CAP, profile.intimacyEarnedToday ?? 0));
  const storedMood = parseStoredMood(localStorage.getItem('yierbubu.emotion'));
  const moodTodayGain = storedMood?.gainDay === localDayNumber() ? storedMood.todayGain : 0;
  const mood = moodMeter(storedMood?.mood ?? 40, storedMood?.baseline ?? null, moodTodayGain);
  const moodHint = mood.nextLabel ? `再提升 ${mood.toNext} 点到「${mood.nextLabel}」` : '已经是最开心啦';
  const first = profile.firstSeenDay != null ? dayLabel(profile.firstSeenDay) : '未知';
  const span = profile.firstSeenDay != null ? Math.max(1, localDayNumber() - profile.firstSeenDay + 1) : 1;
  const wishLabels = { headRubs: ['摸摸头', 5, '次'], feed: ['投喂', 1, '次'], fishing: ['摸鱼', 60, '秒'], keys: ['敲键', 300, '次'] } as const;
  const wish = profile.wishKind ? wishLabels[profile.wishKind] : null;
  const wishValue = wish ? (profile.wishDone ? wish[1] : Math.min(wish[1], profile.wishKind === 'fishing' ? Math.round(today.fishingMs / 1000) : profile.wishKind === 'headRubs' ? today.headRubs : profile.wishKind === 'feed' ? today.feeds : today.keys)) : 0;
  const valueOf = (r: TitleRule) => r.kind === 'keys' ? total.keys : r.kind === 'headRubs' ? total.headRubs : r.kind === 'feeds' ? total.feeds : r.kind === 'fishingMs' ? Math.round(total.fishingMs / 1000) : intimacy;
  let current = '初次见面'; let currentRatio = 0; let nextRule: TitleRule | undefined; let nextRatio = -1;
  for (const rule of titleRules) {
    const ratio = valueOf(rule) / rule.target;
    if (ratio >= 1) { if (ratio > currentRatio) { currentRatio = ratio; current = rule.name; } }
    else if (ratio > nextRatio) { nextRatio = ratio; nextRule = rule; }
  }
  const nextHint = nextRule ? `再${nextRule.action} ${nextRule.format(Math.max(1, Math.ceil(nextRule.target - valueOf(nextRule))))} → 「${nextRule.name}」` : '已解锁全部称号';
  companionSummary.innerHTML = `
    <div class="companion-hero">
      <div class="companion-hero-top"><span>Lv.${level.level} ${level.name} · 亲密度 <strong>${intimacy}</strong>/${MAX_INTIMACY}</span><span class="companion-mood">心情：${mood.label}</span></div>
      <div class="companion-bar"><i style="width:${levelPercent}%"></i></div>
      <div class="companion-hint">${levelHint} · 今日已获得 ${dailyEarned}/${DAILY_INTIMACY_CAP} 点</div>
      <div class="companion-mood-row"><span>心情 ${mood.score}/100${mood.baseline !== null ? ` · 常态基线约 ${mood.baseline}` : ''}</span><span class="companion-hint">${moodHint}</span></div>
      <div class="companion-bar mood mood-${mood.bandId}"><i style="width:${mood.percent}%"></i></div>
      <div class="companion-hint">今日互动加成 ${mood.todayGain}/${MOOD_DAILY_GAIN_CAP} 点 · 同种互动会递减，心情会慢慢回落到常态基线</div>
      <div class="companion-meta">初识 ${first} · 陪伴第 ${span} 天 · 连续陪伴 ${profile.checkinStreak} 天（最佳 ${profile.bestStreak} 天）<br>连续投喂 ${profile.feedStreak} 天 · 累计投喂 ${profile.totalFeeds} 次</div>
    </div>
    ${wish ? `<div class="companion-card"><div class="companion-card-head"><span>今日愿望</span><span class="companion-badge${profile.wishDone ? ' done' : ''}">${profile.wishDone ? '已达成' : '进行中'}</span></div><div class="companion-wish-label">${wish[0]} ${wish[1]} ${wish[2]}</div><div class="companion-bar wish"><i style="width:${Math.round((wishValue / wish[1]) * 100)}%"></i></div><div class="companion-hint">${wishValue}/${wish[1]} · 完成 +10 亲密度（计入每日上限）</div></div>` : ''}
    <div class="companion-stats-grid">
      <div><span>敲键</span><strong>${today.keys}</strong></div>
      <div><span>摸头</span><strong>${today.headRubs}</strong></div>
      <div><span>投喂</span><strong>${today.feeds}</strong></div>
      <div><span>摸鱼</span><strong>${formatDuration(today.fishingMs)}</strong></div>
    </div>
    <div class="companion-title-row"><span class="title-badge">🏅 ${current}</span><span class="title-next">${nextHint}</span></div>`;
}

function formatDayDate(day: number): string {
  const date = new Date(day * 86_400_000);
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日 · 周${weekdays[date.getUTCDay()]}`;
}

function describeDayCounters(c: PetStats['today']): string {
  const parts: string[] = [];
  if (c.keys > 0) parts.push(`敲了 ${c.keys} 下键盘`);
  if (c.headRubs > 0) parts.push(`被摸头 ${c.headRubs} 次`);
  if (c.feeds > 0) parts.push(`投喂 ${c.feeds} 次`);
  if (c.fishingMs >= 60_000) parts.push(`摸鱼 ${Math.round(c.fishingMs / 60_000)} 分钟`);
  else if (c.fishingMs > 0) parts.push('摸了会儿鱼');
  if (c.fishCaught > 0) parts.push(`钓到 ${c.fishCaught} 条鱼`);
  if ((c.focusSessions ?? 0) > 0) parts.push(`完成 ${c.focusSessions} 轮专注`);
  return parts.length > 0 ? `今天${parts.join('，')}。` : '';
}

function renderCollection(profile?: PetProfile, stats?: PetStats): void {
  const todayDay = localDayNumber();
  // 鱼缸
  const aquariumCanvas = document.querySelector<HTMLCanvasElement>('#aquarium');
  const aquariumCount = document.querySelector<HTMLSpanElement>('#aquarium-count');
  const aquariumEmpty = document.querySelector<HTMLParagraphElement>('#aquarium-empty');
  if (aquariumCanvas && aquariumCount && aquariumEmpty) {
    mountAquarium(aquariumCanvas, aquariumCount, aquariumEmpty, stats?.total.fishCaught ?? 0);
  }

  // 陪伴日记：优先用桌宠写入的文本，没有的日期用统计历史补齐
  const diaryEl = document.querySelector<HTMLDivElement>('#diary-list');
  if (diaryEl) {
    const stored = readJson<unknown>(diaryStorageKey, []);
    const texts = new Map<number, string>();
    if (Array.isArray(stored)) {
      for (const entry of stored as DiaryEntry[]) {
        if (entry && typeof entry.day === 'number' && typeof entry.text === 'string') texts.set(entry.day, entry.text);
      }
    }
    if (stats) {
      const addFromCounters = (day: number, counters: PetStats['today']) => {
        if (texts.has(day)) return;
        const text = describeDayCounters(counters);
        if (text) texts.set(day, text);
      };
      for (const item of stats.history ?? []) {
        if (item && item.day > 0) addFromCounters(item.day, item.counters);
      }
      if (stats.day !== null) addFromCounters(stats.day, stats.today);
    }
    const entries = [...texts.entries()].sort((a, b) => b[0] - a[0]).slice(0, 14);
    diaryEl.replaceChildren();
    if (entries.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'companion-hint';
      empty.textContent = '还没有日记，和桌宠互动后这里会自动记下每一天。';
      diaryEl.append(empty);
    } else {
      for (const [day, text] of entries) {
        const card = document.createElement('div');
        card.className = `diary-item${day === todayDay ? ' today' : ''}`;
        const date = document.createElement('span');
        date.className = 'diary-date';
        date.textContent = day === todayDay ? `今天 · ${formatDayDate(day)}` : formatDayDate(day);
        const body = document.createElement('p');
        body.className = 'diary-text';
        body.textContent = text;
        card.append(date, body);
        diaryEl.append(card);
      }
    }
  }

  // 记忆时间线
  const timelineEl = document.querySelector<HTMLOListElement>('#timeline-list');
  if (timelineEl) {
    const stored = readJson<unknown>(timelineStorageKey, []);
    const events: TimelineEvent[] = Array.isArray(stored)
      ? (stored as TimelineEvent[]).filter((event) => event && typeof event.day === 'number' && typeof event.text === 'string')
      : [];
    const all = [...events];
    if (profile?.firstSeenDay != null && !all.some((event) => event.text.includes('初次见面'))) {
      all.push({ day: profile.firstSeenDay, icon: '🌱', text: '初次见面，我们认识啦' });
    }
    all.sort((a, b) => b.day - a.day);
    timelineEl.replaceChildren();
    if (all.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'companion-hint';
      empty.textContent = '还没有里程碑，升级、解锁成就或完成愿望时会记在这里。';
      timelineEl.append(empty);
    } else {
      for (const event of all.slice(0, 16)) {
        const item = document.createElement('li');
        item.className = 'timeline-item';
        const icon = document.createElement('span');
        icon.className = 'timeline-icon';
        icon.textContent = event.icon;
        const text = document.createElement('span');
        text.className = 'timeline-text';
        text.textContent = event.text;
        const date = document.createElement('span');
        date.className = 'timeline-date';
        date.textContent = formatDayDate(event.day).split(' · ')[0];
        item.append(icon, text, date);
        timelineEl.append(item);
      }
    }
  }

  // 成就徽章墙
  const badgeWall = document.querySelector<HTMLDivElement>('#badge-wall');
  const badgeCount = document.querySelector<HTMLSpanElement>('#badge-wall-count');
  if (badgeWall) {
    const unlocked = new Set(readUnlockedBadges());
    const dates = readBadgeDates();
    const focusTotal = Number(localStorage.getItem('yierbubu.focusTotal') ?? 0) || 0;
    const storedLifetime = readLifetime();
    const lifeNum = (key: 'keys' | 'headRubs' | 'feeds' | 'switches' | 'bestCombo') => storedLifetime?.[key] ?? 0;
    const counts = readFishCounts();
    const total = stats?.total;
    const streak = Math.max(profile?.checkinStreak ?? 0, profile?.bestStreak ?? 0);
    const currentFor: Record<BadgeId, number> = {
      firstFocus: focusTotal,
      focus10: focusTotal,
      firstRare: rareFishCount(counts),
      fishDex: Number.isFinite(minFishCount(counts)) ? minFishCount(counts) : 0,
      nightOwl: counts.night ?? 0,
      earlyBird: counts.dawn ?? 0,
      combo100: lifeNum('bestCombo'),
      highFiveDuo: lifeNum('switches'),
      feeds50: Math.max(lifeNum('feeds'), profile?.totalFeeds ?? 0),
      headRubMaster: Math.max(lifeNum('headRubs'), total?.headRubs ?? 0),
      keyboardWarrior: Math.max(lifeNum('keys'), total?.keys ?? 0),
      streak7: streak,
      streak30: streak,
      level5: profile?.intimacy ?? 0,
    };
    if (badgeCount) badgeCount.textContent = `已解锁 ${unlocked.size}/${badgeOrder.length}`;
    badgeWall.replaceChildren();
    for (const id of badgeOrder) {
      const def = badgeDefs[id];
      const open = unlocked.has(id);
      const target = badgeGoals[id];
      const current = Math.min(target, Math.max(0, Math.floor(currentFor[id])));
      const tile = document.createElement('div');
      tile.className = `badge-tile${open ? ' unlocked' : ''}`;
      tile.dataset.badge = id;
      const icon = document.createElement('span');
      icon.className = 'badge-tile-icon';
      icon.textContent = def.icon;
      const name = document.createElement('strong');
      name.textContent = def.name;
      const desc = document.createElement('span');
      desc.className = 'badge-tile-desc';
      desc.textContent = def.desc;
      const meta = document.createElement('span');
      meta.className = 'badge-tile-meta';
      const date = dates[id];
      meta.textContent = open ? (date != null ? `${formatDayDate(date).split(' · ')[0]} 解锁` : '已解锁') : `未解锁 · ${current}/${target}`;
      tile.append(icon, name, desc, meta);
      if (!open) {
        const bar = document.createElement('div');
        bar.className = 'badge-progress';
        const fill = document.createElement('i');
        fill.style.width = `${Math.min(100, Math.round((current / target) * 100))}%`;
        bar.append(fill);
        tile.append(bar);
      }
      badgeWall.append(tile);
    }
  }

  // 称号收藏
  const titleWall = document.querySelector<HTMLDivElement>('#title-wall');
  const titleCount = document.querySelector<HTMLSpanElement>('#title-wall-count');
  if (titleWall) {
    const total = stats?.total ?? stats?.today
      ?? { keys: 0, headRubs: 0, cheekPinches: 0, boops: 0, feeds: 0, fishingSessions: 0, fishingMs: 0, fishCaught: 0, focusSessions: 0 };
    const intimacy = Math.max(0, Math.min(MAX_INTIMACY, profile?.intimacy ?? 0));
    const valueOf = (r: TitleRule) => r.kind === 'keys' ? total.keys
      : r.kind === 'headRubs' ? total.headRubs
      : r.kind === 'feeds' ? total.feeds
      : r.kind === 'fishingMs' ? Math.round(total.fishingMs / 1000)
      : intimacy;
    const got = titleRules.filter((rule) => valueOf(rule) >= rule.target).length;
    if (titleCount) titleCount.textContent = `已获得 ${got}/${titleRules.length}`;
    titleWall.replaceChildren();
    for (const rule of titleRules) {
      const open = valueOf(rule) >= rule.target;
      const tile = document.createElement('div');
      tile.className = `title-tile${open ? ' unlocked' : ''}`;
      const badge = document.createElement('span');
      badge.className = 'title-tile-badge';
      badge.textContent = `🏅 ${rule.name}`;
      const meta = document.createElement('span');
      meta.className = 'title-tile-meta';
      meta.textContent = open ? '已获得' : `${rule.action} ${rule.format(rule.target)}`;
      tile.append(badge, meta);
      titleWall.append(tile);
    }
  }
}

const focusMinutesSelect = document.querySelector<HTMLSelectElement>('#focus-minutes')!;
const focusStartButton = document.querySelector<HTMLButtonElement>('#focus-start')!;
const focusStopButton = document.querySelector<HTMLButtonElement>('#focus-stop')!;
const focusStatus = document.querySelector<HTMLParagraphElement>('#focus-status')!;

focusStartButton.addEventListener('click', () => {
  if (!tauri) return;
  const minutes = Number(focusMinutesSelect.value) || 25;
  void tauri.core.invoke<{ active: boolean; untilMs: number; minutes: number }>('start_focus', { minutes })
    .then((state) => { focusStatus.textContent = `已开始 ${state.minutes} 分钟专注，回到桌宠查看倒计时`; })
    .catch((error) => { focusStatus.textContent = typeof error === 'string' ? error : '开始专注失败'; console.error(error); });
});

focusStopButton.addEventListener('click', () => {
  if (!tauri) return;
  void tauri.core.invoke('stop_focus')
    .then(() => { focusStatus.textContent = '已结束专注'; })
    .catch((error) => { console.error(error); });
});

const tabButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.settings-tabs [role="tab"]'));
const tabPanels = Array.from(document.querySelectorAll<HTMLElement>('section[data-tab]'));
const tabIds = new Set(tabButtons.map((button) => button.dataset.tab ?? ''));

function activateTab(tab: string, updateHash = true): void {
  const target = tabIds.has(tab) ? tab : 'companion';
  for (const button of tabButtons) {
    const active = button.dataset.tab === target;
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
  }
  for (const panel of tabPanels) {
    panel.hidden = panel.dataset.tab !== target;
  }
  if (updateHash && location.hash !== `#${target}`) {
    history.replaceState(null, '', `#${target}`);
  }
  const form = document.querySelector<HTMLFormElement>('#settings');
  if (form) form.scrollTop = 0;
  window.scrollTo(0, 0);
}

for (const button of tabButtons) {
  button.addEventListener('click', () => activateTab(button.dataset.tab ?? 'appearance'));
  button.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const index = tabButtons.indexOf(button);
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const next = tabButtons[(index + step + tabButtons.length) % tabButtons.length];
    activateTab(next.dataset.tab ?? 'appearance');
    next.focus();
  });
}
window.addEventListener('hashchange', () => activateTab(location.hash.slice(1) || 'companion', false));
activateTab(location.hash.slice(1) || 'companion', false);

setupTodoControls();
setupArchiveControls();
void loadSettings();
