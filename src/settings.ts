import './settings.css';
import {
  tauri, type MacosInputStatus, type PetCounters, type PetPreferences, type PetProfile, type PetSettings,
  type PetStats, type PreferenceChange, type ThemeColors, type WishKind,
} from './desktopApi';
import { localDayNumber } from './speech';
import { defaultTheme } from './themeDefaults';
import { accessories, levelFor, unlockedLevel } from './levels';
import { changelog, currentVersion } from './changelog';

const form = document.querySelector<HTMLFormElement>('#settings')!;
const fields = document.querySelector<HTMLFieldSetElement>('#settings-fields')!;
const status = document.querySelector<HTMLParagraphElement>('#settings-status')!;
const autosave = document.querySelector<HTMLParagraphElement>('#autosave')!;
const appVersion = document.querySelector<HTMLSpanElement>('#app-version')!;
const tabs = [...document.querySelectorAll<HTMLButtonElement>('.tabs [role="tab"]')];
const panels = [...document.querySelectorAll<HTMLElement>('[data-panel]')];
const ranges = (['scale', 'opacity'] as const).map((kind) => ({
  kind,
  input: document.querySelector<HTMLInputElement>(`#pet-${kind}`)!,
  output: document.querySelector<HTMLOutputElement>(`#${kind}-value`)!,
}));
const deviceDirection = document.querySelector<HTMLSelectElement>('#device-direction')!;
const nickname = document.querySelector<HTMLInputElement>('#nickname')!;
const birthday = document.querySelector<HTMLInputElement>('#birthday')!;
const companionSummary = document.querySelector<HTMLDivElement>('#companion-summary')!;
const changelogEl = document.querySelector<HTMLDivElement>('#changelog')!;
const accessoryList = document.querySelector<HTMLDivElement>('#accessory-list')!;
const accessoryLevel = document.querySelector<HTMLSpanElement>('#accessory-level')!;
let currentAccessory = 'none';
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

function selectTab(name: string): void {
  for (const tab of tabs) {
    const active = tab.dataset.tab === name;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  for (const panel of panels) panel.hidden = panel.dataset.panel !== name;
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => {
    selectTab(tab.dataset.tab!);
    history.replaceState(null, '', `#${tab.dataset.tab}`);
  });
  tab.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[next].focus();
    selectTab(tabs[next].dataset.tab!);
    history.replaceState(null, '', `#${tabs[next].dataset.tab}`);
  });
});
const initialTab = location.hash.slice(1);
selectTab(panels.some((panel) => panel.dataset.panel === initialTab) ? initialTab : 'appearance');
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
  currentAccessory = preferences.accessory ?? 'none';
  for (const [key, input] of Object.entries(themeInputs) as [keyof ThemeColors, HTMLInputElement][]) {
    input.value = preferences.theme?.[key] ?? defaultTheme[key];
  }
  renderCompanion(profile, stats);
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

function formatDuration(ms: number): string {
  if (ms < 60_000) return `${Math.round(ms / 1000)} 秒`;
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes} 分钟`;
  return `${(minutes / 60).toFixed(1)} 小时`;
}

function dayLabel(day: number): string {
  const date = new Date(day * 86_400_000);
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
}

function zeroCounters(): PetCounters {
  return { keys: 0, headRubs: 0, cheekPinches: 0, boops: 0, feeds: 0, fishingSessions: 0, fishingMs: 0, fishCaught: 0 };
}

type ProgressKind = 'keys' | 'headRubs' | 'feeds' | 'fishingMs' | 'intimacy';

interface TitleRule {
  name: string;
  kind: ProgressKind;
  target: number;
  action: string;
  formatter: (value: number) => string;
}

const titleRules: TitleRule[] = [
  { name: '第一杯奶茶', kind: 'feeds', target: 1, action: '投喂', formatter: (value) => `${value} 次` },
  { name: '摸头学徒', kind: 'headRubs', target: 10, action: '摸头', formatter: (value) => `${value} 次` },
  { name: '键盘新手', kind: 'keys', target: 100, action: '敲键', formatter: (value) => `${value} 次` },
  { name: '摸鱼新手', kind: 'fishingMs', target: 60, action: '摸鱼', formatter: (value) => formatDuration(value * 1000) },
  { name: '亲近', kind: 'intimacy', target: 50, action: '提升亲密度', formatter: (value) => `${value} 点` },
  { name: '头号粉丝', kind: 'headRubs', target: 100, action: '摸头', formatter: (value) => `${value} 次` },
  { name: '投喂小能手', kind: 'feeds', target: 10, action: '投喂', formatter: (value) => `${value} 次` },
  { name: '摸鱼熟练工', kind: 'fishingMs', target: 600, action: '摸鱼', formatter: (value) => formatDuration(value * 1000) },
  { name: '键帽常客', kind: 'keys', target: 1000, action: '敲键', formatter: (value) => `${value} 次` },
  { name: '要好', kind: 'intimacy', target: 70, action: '提升亲密度', formatter: (value) => `${value} 点` },
  { name: '投喂达人', kind: 'feeds', target: 30, action: '投喂', formatter: (value) => `${value} 次` },
  { name: '摸头大师', kind: 'headRubs', target: 500, action: '摸头', formatter: (value) => `${value} 次` },
  { name: '摸鱼王', kind: 'fishingMs', target: 3600, action: '摸鱼', formatter: (value) => formatDuration(value * 1000) },
  { name: '卷王', kind: 'keys', target: 10_000, action: '敲键', formatter: (value) => `${value} 次` },
  { name: '形影不离', kind: 'intimacy', target: 90, action: '提升亲密度', formatter: (value) => `${value} 点` },
];

const wishInfo: Record<WishKind, { label: string; target: number; unit: string; value: (counters: PetCounters) => number }> = {
  headRubs: { label: '摸摸头', target: 5, unit: '次', value: (counters) => counters.headRubs },
  feed: { label: '投喂', target: 1, unit: '次', value: (counters) => counters.feeds },
  fishing: { label: '摸鱼', target: 60, unit: '秒', value: (counters) => Math.round(counters.fishingMs / 1000) },
  keys: { label: '敲键', target: 300, unit: '次', value: (counters) => counters.keys },
};

function ruleValue(rule: TitleRule, counters: PetCounters, intimacy: number): number {
  switch (rule.kind) {
    case 'keys': return counters.keys;
    case 'headRubs': return counters.headRubs;
    case 'feeds': return counters.feeds;
    case 'fishingMs': return Math.round(counters.fishingMs / 1000);
    case 'intimacy': return intimacy;
  }
}

function titleProgress(
  profile: PetProfile | undefined, stats: PetStats | undefined,
): { current: string; next?: { rule: TitleRule; remaining: string } } {
  const counters = stats?.total ?? zeroCounters();
  const intimacy = profile?.intimacy ?? 0;
  let current = '初次见面';
  let currentRatio = 0;
  let nextRule: TitleRule | undefined;
  let nextRatio = -1;
  for (const rule of titleRules) {
    const ratio = ruleValue(rule, counters, intimacy) / rule.target;
    if (ratio >= 1) {
      if (ratio > currentRatio) {
        currentRatio = ratio;
        current = rule.name;
      }
    } else if (ratio > nextRatio) {
      nextRatio = ratio;
      nextRule = rule;
    }
  }
  if (!nextRule) return { current };
  const remaining = Math.max(1, Math.ceil(nextRule.target - ruleValue(nextRule, counters, intimacy)));
  return { current, next: { rule: nextRule, remaining: nextRule.formatter(remaining) } };
}

function renderCompanion(profile?: PetProfile, stats?: PetStats): void {
  if (!profile) {
    companionSummary.hidden = true;
    return;
  }
  companionSummary.hidden = false;
  const today = stats?.today ?? zeroCounters();
  const intimacy = Math.max(0, Math.min(100, profile.intimacy));
  const level = levelFor(intimacy);
  const mood = intimacy < 30 ? '低落' : intimacy >= 70 ? '开心' : '一般';
  const first = profile.firstSeenDay != null ? dayLabel(profile.firstSeenDay) : '未知';
  const span = profile.firstSeenDay != null ? Math.max(1, localDayNumber() - profile.firstSeenDay + 1) : 1;
  const wish = profile.wishKind ? wishInfo[profile.wishKind] : null;
  const wishProgress = wish ? (profile.wishDone ? wish.target : Math.min(wish.target, wish.value(today))) : 0;
  const wishPercent = wish ? Math.round((wishProgress / wish.target) * 100) : 0;
  const title = titleProgress(profile, stats);
  const nextHint = title.next
    ? `再${title.next.rule.action} ${title.next.remaining} → 「${title.next.rule.name}」`
    : '已解锁全部称号';
  companionSummary.innerHTML = `
    <div class="companion-hero">
      <div class="companion-hero-top"><span>Lv.${level.level} ${level.name} · 亲密度 <strong>${intimacy}</strong>/100</span><span class="companion-mood">心情：${mood}</span></div>
      <div class="companion-bar"><i style="width:${intimacy}%"></i></div>
      <div class="companion-meta">初识 ${first} · 陪伴第 ${span} 天 · 连续陪伴 ${profile.checkinStreak} 天（最佳 ${profile.bestStreak} 天）<br>连续投喂 ${profile.feedStreak} 天 · 累计投喂 ${profile.totalFeeds} 次</div>
    </div>
    ${wish ? `<div class="companion-card">
      <div class="companion-card-head"><span>今日愿望</span><span class="companion-badge${profile.wishDone ? ' done' : ''}">${profile.wishDone ? '已达成' : '进行中'}</span></div>
      <div class="companion-wish-label">${wish.label} ${wish.target} ${wish.unit}</div>
      <div class="companion-bar wish"><i style="width:${wishPercent}%"></i></div>
      <div class="companion-hint">${wishProgress}/${wish.target} · 完成 +5 亲密度</div>
    </div>` : ''}
    <div class="companion-stats-grid">
      <div><span>敲键</span><strong>${today.keys}</strong></div>
      <div><span>摸头</span><strong>${today.headRubs}</strong></div>
      <div><span>投喂</span><strong>${today.feeds}</strong></div>
      <div><span>摸鱼</span><strong>${formatDuration(today.fishingMs)}</strong></div>
    </div>
    <div class="companion-title-row">
      <span class="title-badge">🏅 ${title.current}</span>
      <span class="title-next">${nextHint}</span>
    </div>`;
  renderAccessories(profile);
}

function renderAccessories(profile: PetProfile): void {
  const unlocked = unlockedLevel(profile.bestIntimacy ?? 0, profile.intimacy);
  const level = levelFor(profile.intimacy);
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
      renderAccessories(profile);
      saving = saving.then(() => savePreference({ kind: 'accessory', value: item.id }));
    });
    accessoryList.append(button);
  }
}

function themeValue(): ThemeColors {
  const value = {} as ThemeColors;
  for (const [key, input] of Object.entries(themeInputs) as [keyof ThemeColors, HTMLInputElement][]) {
    value[key] = input.value;
  }
  return value;
}

function renderChangelog(): void {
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
    case 'fishSound':
      return { kind: 'fishSound', value: input.checked };
    case 'fishAuto':
      return { kind: 'fishAuto', value: input.checked };
    case 'tone':
      return { kind: 'tone', value: input.value };
    case 'autostart':
    case 'overFullscreen':
      return { kind: input.name, value: input.checked };
  }
}

async function savePreference(change: PreferenceChange): Promise<void> {
  try {
    await tauri?.core.invoke('set_pet_preference', { change });
    status.hidden = true;
    autosave.textContent = '已保存';
    autosave.dataset.state = 'saved';
    window.setTimeout(() => {
      autosave.textContent = '设置会自动保存';
      delete autosave.dataset.state;
    }, 1_500);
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
void tauri?.core.invoke<string>('app_version')
  .then((version) => {
    appVersion.textContent = `v${version}`;
  })
  .catch(() => {
    appVersion.textContent = '';
  });
renderChangelog();
