use std::{fs, io, path::PathBuf, sync::Mutex, time::Duration};

#[cfg(any(windows, target_os = "macos"))]
use std::sync::{
    atomic::{AtomicBool, Ordering},
    OnceLock,
};

use serde::{Deserialize, Serialize};
use tauri::{
    async_runtime::{self, JoinHandle},
    App, AppHandle, Emitter, LogicalSize, Manager, Monitor, PhysicalPosition, State, WebviewWindow,
    WebviewWindowBuilder,
};
#[cfg(any(windows, target_os = "macos"))]
use tauri::{
    menu::{MenuBuilder, MenuItem},
    tray::TrayIcon,
};
use tauri_plugin_autostart::ManagerExt;

#[cfg(target_os = "macos")]
use crate::pet_input::macos::{self, InputStatus};

const SCALE_RANGE: std::ops::RangeInclusive<u16> = 25..=150;
const OPACITY_RANGE: std::ops::RangeInclusive<u16> = 10..=100;
#[cfg(target_os = "macos")]
const MACOS_SETTINGS_HEIGHT: f64 = 860.0;

#[derive(Clone, Copy, Default, Deserialize, Serialize)]
pub enum Character {
    #[default]
    一二,
    布布,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(default, rename_all = "camelCase")]
struct Preferences {
    character: Character,
    scale: u16,
    opacity: u16,
    always_on_top: bool,
    key_projection: bool,
    devices_face_pet: bool,
    nickname: String,
    bubble_enabled: bool,
    birthday: String,
    theme: Theme,
    combo_enabled: bool,
    hourly_chime: bool,
    accessory: String,
    fish_sound: bool,
    fish_auto: bool,
    tone: String,
}

/// 自定义配色：毛色/腮红/键帽/投影光柱，其余颜色由主色派生。
#[derive(Clone, Deserialize, PartialEq, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Theme {
    yi_fur: String,
    yi_blush: String,
    bubu_fur: String,
    bubu_blush: String,
    yi_keycap: String,
    bubu_keycap: String,
    yi_beam: String,
    bubu_beam: String,
}

impl Default for Theme {
    fn default() -> Self {
        Self {
            yi_fur: "#fffefd".into(),
            yi_blush: "#ffc2bb".into(),
            bubu_fur: "#e4ad92".into(),
            bubu_blush: "#feca8c".into(),
            yi_keycap: "#fffdf6".into(),
            bubu_keycap: "#eeeeee".into(),
            yi_beam: "#efb1c0".into(),
            bubu_beam: "#ffffff".into(),
        }
    }
}

impl Default for Preferences {
    fn default() -> Self {
        Self {
            character: Character::一二,
            scale: 100,
            opacity: 100,
            always_on_top: true,
            key_projection: false,
            devices_face_pet: false,
            nickname: String::new(),
            bubble_enabled: true,
            birthday: String::new(),
            theme: Theme::default(),
            combo_enabled: true,
            hourly_chime: true,
            accessory: "none".into(),
            fish_sound: true,
            fish_auto: false,
            tone: "default".into(),
        }
    }
}

#[derive(Clone, Deserialize)]
#[serde(tag = "kind", content = "value", rename_all = "camelCase")]
pub enum PreferenceChange {
    Character(Character),
    Scale(u16),
    Opacity(u16),
    AlwaysOnTop(bool),
    KeyProjection(bool),
    DevicesFacePet(bool),
    Nickname(String),
    BubbleEnabled(bool),
    Birthday(String),
    Theme(Theme),
    ComboEnabled(bool),
    HourlyChime(bool),
    Accessory(String),
    FishSound(bool),
    FishAuto(bool),
    Tone(String),
    Autostart(bool),
    #[cfg(target_os = "macos")]
    OverFullscreen(bool),
}

#[derive(Clone, Copy, Deserialize, PartialEq, Serialize)]
struct Position {
    x: i32,
    y: i32,
}

/// 每日小愿望类型。
#[derive(Clone, Copy, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum WishKind {
    HeadRubs,
    Feed,
    Fishing,
    Keys,
}

fn wish_for_day(day: u32) -> WishKind {
    match day % 4 {
        0 => WishKind::HeadRubs,
        1 => WishKind::Feed,
        2 => WishKind::Fishing,
        _ => WishKind::Keys,
    }
}

/// 陪伴记忆档案。日序为本地日历日（自 epoch 起的天数），由前端计算，Rust 只做整数比较。
#[derive(Clone, Copy, Default, Deserialize, PartialEq, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Profile {
    first_seen_day: Option<u32>,
    last_seen_day: Option<u32>,
    days_used: u32,
    #[serde(default = "default_intimacy")]
    intimacy: u32,
    last_fed_day: Option<u32>,
    feed_streak: u32,
    feeds_today: u32,
    total_feeds: u32,
    care_day: Option<u32>,
    rub_points_today: u32,
    fish_points_today: u32,
    checkin_streak: u32,
    best_streak: u32,
    #[serde(default)]
    best_intimacy: u32,
    wish_day: Option<u32>,
    wish_kind: Option<WishKind>,
    wish_done: bool,
}

fn default_intimacy() -> u32 {
    30
}

impl Profile {
    /// 跨天时重置"今日"计数，并为新一天安排愿望。
    fn roll_day(&mut self, today: u32) {
        if self.care_day != Some(today) {
            self.care_day = Some(today);
            self.feeds_today = 0;
            self.rub_points_today = 0;
            self.fish_points_today = 0;
        }
        if self.wish_day != Some(today) {
            self.wish_day = Some(today);
            self.wish_kind = Some(wish_for_day(today));
            self.wish_done = false;
        }
    }
}

/// 可累加的互动计数。
#[derive(Clone, Copy, Default, Deserialize, PartialEq, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Counters {
    keys: u64,
    head_rubs: u64,
    cheek_pinches: u64,
    boops: u64,
    feeds: u64,
    fishing_sessions: u64,
    fishing_ms: u64,
    fish_caught: u64,
}

impl Counters {
    fn add(&mut self, other: Counters) {
        self.keys = self.keys.saturating_add(other.keys);
        self.head_rubs = self.head_rubs.saturating_add(other.head_rubs);
        self.cheek_pinches = self.cheek_pinches.saturating_add(other.cheek_pinches);
        self.boops = self.boops.saturating_add(other.boops);
        self.feeds = self.feeds.saturating_add(other.feeds);
        self.fishing_sessions = self.fishing_sessions.saturating_add(other.fishing_sessions);
        self.fishing_ms = self.fishing_ms.saturating_add(other.fishing_ms);
        self.fish_caught = self.fish_caught.saturating_add(other.fish_caught);
    }
}

#[derive(Clone, Copy, Default, Deserialize, PartialEq, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Stats {
    day: Option<u32>,
    today: Counters,
    total: Counters,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(default)]
struct SavedSettings {
    preferences: Preferences,
    position: Option<Position>,
    profile: Profile,
    stats: Stats,
    #[cfg(target_os = "macos")]
    macos_input_paused: bool,
    #[cfg(target_os = "macos")]
    macos_over_fullscreen: bool,
}

struct SettingsFile {
    path: PathBuf,
    saved: SavedSettings,
    pending_save: Option<JoinHandle<()>>,
}

impl SettingsFile {
    fn load(path: PathBuf) -> Self {
        let mut saved = match fs::read(&path) {
            Ok(bytes) => serde_json::from_slice(&bytes).unwrap_or_else(|error| {
                eprintln!("failed to read pet settings: {error}");
                SavedSettings::default()
            }),
            Err(error) => {
                if error.kind() != io::ErrorKind::NotFound {
                    eprintln!("failed to open pet settings: {error}");
                }
                SavedSettings::default()
            }
        };
        if !SCALE_RANGE.contains(&saved.preferences.scale) {
            saved.preferences.scale = 100;
        }
        if !OPACITY_RANGE.contains(&saved.preferences.opacity) {
            saved.preferences.opacity = 100;
        }
        Self {
            path,
            saved,
            pending_save: None,
        }
    }

    fn save(&self) -> io::Result<()> {
        if let Some(directory) = self.path.parent() {
            fs::create_dir_all(directory)?;
        }
        let temp = self
            .path
            .with_extension(format!("{}.tmp", std::process::id()));
        fs::write(&temp, serde_json::to_vec(&self.saved)?)?;
        fs::rename(&temp, &self.path)
    }
}

pub struct Desktop {
    file: Mutex<SettingsFile>,
    base_size: LogicalSize<f64>,
    settings_window: Mutex<()>,
    start_fishing: bool,
    #[cfg(any(windows, target_os = "macos"))]
    visible: AtomicBool,
    #[cfg(any(windows, target_os = "macos"))]
    paused: AtomicBool,
    #[cfg(any(windows, target_os = "macos"))]
    click_through: AtomicBool,
    #[cfg(any(windows, target_os = "macos"))]
    settings_focused: AtomicBool,
    #[cfg(any(windows, target_os = "macos"))]
    tray_items: OnceLock<TrayItems>,
}

impl Desktop {
    fn size(&self, scale: u16) -> LogicalSize<f64> {
        let factor = f64::from(scale) / 100.0;
        LogicalSize::new(
            self.base_size.width * factor,
            self.base_size.height * factor,
        )
    }

    #[cfg(any(windows, target_os = "macos"))]
    pub fn input_enabled(&self) -> bool {
        self.visible.load(Ordering::Relaxed)
            && !self.paused.load(Ordering::Relaxed)
            && !self.settings_focused.load(Ordering::Relaxed)
    }

    #[cfg(not(any(windows, target_os = "macos")))]
    fn input_enabled(&self) -> bool {
        true
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PetSettings {
    preferences: Preferences,
    input_enabled: bool,
    autostart: bool,
    profile: Profile,
    stats: Stats,
    start_fishing: bool,
    #[cfg(windows)]
    game_mode: bool,
    #[cfg(target_os = "macos")]
    macos_input: InputStatus,
    #[cfg(target_os = "macos")]
    over_fullscreen: bool,
}

#[tauri::command]
pub fn get_pet_settings(app: AppHandle, desktop: State<'_, Desktop>) -> PetSettings {
    #[cfg(target_os = "macos")]
    let macos_input = {
        let paused = desktop.file.lock().unwrap().saved.macos_input_paused;
        macos::sync(&app, paused)
    };
    #[cfg(target_os = "macos")]
    let over_fullscreen = desktop.file.lock().unwrap().saved.macos_over_fullscreen;
    let (preferences, profile, stats) = {
        let file = desktop.file.lock().unwrap();
        (
            file.saved.preferences.clone(),
            file.saved.profile,
            file.saved.stats,
        )
    };
    PetSettings {
        preferences,
        input_enabled: desktop.input_enabled(),
        autostart: app.autolaunch().is_enabled().unwrap_or(false),
        profile,
        stats,
        start_fishing: desktop.start_fishing,
        #[cfg(windows)]
        game_mode: crate::game_mode::is_elevated(),
        #[cfg(target_os = "macos")]
        macos_input,
        #[cfg(target_os = "macos")]
        over_fullscreen,
    }
}

#[tauri::command]
pub fn touch_profile(desktop: State<'_, Desktop>, today_day: u32) -> Result<Profile, String> {
    let mut file = desktop.file.lock().unwrap();
    let current = file.saved.profile;
    let mut next = current;
    match next.first_seen_day {
        None => {
            next.first_seen_day = Some(today_day);
            next.last_seen_day = Some(today_day);
            next.days_used = 1;
            next.intimacy = 30;
            next.checkin_streak = 1;
            next.best_streak = 1;
            next.roll_day(today_day);
        }
        Some(_) => {
            let last = next.last_seen_day.unwrap_or(today_day);
            if today_day < last {
                // 系统时间回拨：不新增天数、不扣亲密度。
                return Ok(current);
            }
            if today_day > last {
                next.days_used = next.days_used.max(1).saturating_add(1);
                let missed = today_day - last - 1;
                if missed >= 2 {
                    next.intimacy = next.intimacy.saturating_sub(5 * missed.min(20));
                }
                next.checkin_streak = if last.saturating_add(1) == today_day && next.checkin_streak > 0 {
                    next.checkin_streak.saturating_add(1)
                } else {
                    1
                };
                next.best_streak = next.best_streak.max(next.checkin_streak);
                next.last_seen_day = Some(today_day);
            } else if next.checkin_streak == 0 {
                // 从 0.1.2 升级时补齐连续陪伴计数。
                next.checkin_streak = 1;
                next.best_streak = next.best_streak.max(1);
            }
            next.roll_day(today_day);
        }
    }
    next.best_intimacy = next.best_intimacy.max(next.intimacy);
    if next != current {
        file.saved.profile = next;
        if let Some(task) = file.pending_save.take() {
            task.abort();
        }
        file.save().map_err(|error| error.to_string())?;
    }
    Ok(next)
}

#[derive(Clone, Copy, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum FeedKind {
    Tea,
    Boba,
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CareAction {
    HeadRub,
    CheekPinch,
    Boop,
    FishingCatch,
}

/// 投喂：当日首次 +5，其余 +3；首次投喂推进连续天数。
#[tauri::command]
pub fn feed_pet(
    desktop: State<'_, Desktop>,
    today_day: u32,
    kind: FeedKind,
) -> Result<Profile, String> {
    let _ = kind;
    let mut file = desktop.file.lock().unwrap();
    let current = file.saved.profile;
    if current.last_seen_day.is_some_and(|last| today_day < last) {
        return Ok(current);
    }
    let mut next = current;
    if next.first_seen_day.is_none() {
        next.first_seen_day = Some(today_day);
        next.days_used = 1;
        next.intimacy = 30;
    }
    next.last_seen_day = Some(today_day);
    next.roll_day(today_day);
    let first_today = next.last_fed_day != Some(today_day);
    next.intimacy = next
        .intimacy
        .saturating_add(if first_today { 5 } else { 3 })
        .min(100);
    next.best_intimacy = next.best_intimacy.max(next.intimacy);
    if first_today {
        next.feed_streak = if next.last_fed_day == Some(today_day.saturating_sub(1)) {
            next.feed_streak.saturating_add(1)
        } else {
            1
        };
        next.last_fed_day = Some(today_day);
    }
    next.feeds_today = next.feeds_today.saturating_add(1);
    next.total_feeds = next.total_feeds.saturating_add(1);
    if next != current {
        file.saved.profile = next;
        if let Some(task) = file.pending_save.take() {
            task.abort();
        }
        file.save().map_err(|error| error.to_string())?;
    }
    Ok(next)
}

/// 互动：摸头每日前 10 次各 +1 亲密度；捏脸/戳头只计入统计。
#[tauri::command]
pub fn record_care(
    desktop: State<'_, Desktop>,
    today_day: u32,
    action: CareAction,
) -> Result<Profile, String> {
    let mut file = desktop.file.lock().unwrap();
    let current = file.saved.profile;
    if current.last_seen_day.is_some_and(|last| today_day < last) {
        return Ok(current);
    }
    let mut next = current;
    if next.first_seen_day.is_none() {
        next.first_seen_day = Some(today_day);
        next.days_used = 1;
        next.intimacy = 30;
    }
    next.last_seen_day = Some(today_day);
    next.roll_day(today_day);
    if matches!(action, CareAction::HeadRub) && next.rub_points_today < 10 {
        next.rub_points_today += 1;
        next.intimacy = next.intimacy.saturating_add(1).min(100);
        next.best_intimacy = next.best_intimacy.max(next.intimacy);
    }
    if matches!(action, CareAction::FishingCatch) && next.fish_points_today < 5 {
        next.fish_points_today += 1;
        next.intimacy = next.intimacy.saturating_add(1).min(100);
        next.best_intimacy = next.best_intimacy.max(next.intimacy);
    }
    if next != current {
        file.saved.profile = next;
        if let Some(task) = file.pending_save.take() {
            task.abort();
        }
        file.save().map_err(|error| error.to_string())?;
    }
    Ok(next)
}

/// 完成当日愿望：只奖励一次 +5 亲密度。
#[tauri::command]
pub fn complete_wish(desktop: State<'_, Desktop>, today_day: u32) -> Result<Profile, String> {
    let mut file = desktop.file.lock().unwrap();
    let current = file.saved.profile;
    if current.wish_day != Some(today_day)
        || current.wish_done
        || current.wish_kind.is_none()
        || current.last_seen_day.is_some_and(|last| today_day < last)
    {
        return Ok(current);
    }
    let mut next = current;
    next.wish_done = true;
    next.intimacy = next.intimacy.saturating_add(5).min(100);
    next.best_intimacy = next.best_intimacy.max(next.intimacy);
    file.saved.profile = next;
    if let Some(task) = file.pending_save.take() {
        task.abort();
    }
    file.save().map_err(|error| error.to_string())?;
    Ok(next)
}

/// 前端批量提交互动统计，避免按键级写盘。
#[tauri::command]
pub fn record_stats(
    desktop: State<'_, Desktop>,
    today_day: u32,
    delta: Counters,
) -> Result<(), String> {
    let mut file = desktop.file.lock().unwrap();
    let mut stats = file.saved.stats;
    if stats.day != Some(today_day) {
        stats.day = Some(today_day);
        stats.today = Counters::default();
    }
    stats.today.add(delta);
    stats.total.add(delta);
    file.saved.stats = stats;
    if let Some(task) = file.pending_save.take() {
        task.abort();
    }
    file.save().map_err(|error| error.to_string())
}

#[cfg(target_os = "macos")]
#[tauri::command]
pub fn set_macos_input(
    window: WebviewWindow,
    desktop: State<'_, Desktop>,
    enabled: bool,
) -> Result<InputStatus, String> {
    if window.label() != "settings" {
        return Err("请从桌宠设置调整键鼠同步".into());
    }
    let app = window.app_handle();
    let paused = !enabled;
    {
        let mut file = desktop.file.lock().unwrap();
        let previous = file.saved.macos_input_paused;
        if previous != paused {
            file.saved.macos_input_paused = paused;
            if let Err(error) = file.save() {
                file.saved.macos_input_paused = previous;
                return Err(error.to_string());
            }
            if let Some(task) = file.pending_save.take() {
                task.abort();
            }
        }
    }
    if enabled {
        macos::request_permission();
    }
    Ok(macos::sync(app, paused))
}

#[tauri::command]
pub fn set_pet_preference(
    app: AppHandle,
    desktop: State<'_, Desktop>,
    change: PreferenceChange,
) -> Result<(), String> {
    let window = app.get_webview_window("main").ok_or("找不到桌宠窗口")?;
    let notify = matches!(
        &change,
        PreferenceChange::Character(_)
            | PreferenceChange::Opacity(_)
            | PreferenceChange::KeyProjection(_)
            | PreferenceChange::DevicesFacePet(_)
            | PreferenceChange::Nickname(_)
            | PreferenceChange::BubbleEnabled(_)
            | PreferenceChange::Birthday(_)
            | PreferenceChange::Theme(_)
            | PreferenceChange::ComboEnabled(_)
            | PreferenceChange::HourlyChime(_)
            | PreferenceChange::Accessory(_)
            | PreferenceChange::FishSound(_)
            | PreferenceChange::FishAuto(_)
            | PreferenceChange::Tone(_)
    );
    let deferred_save = matches!(
        &change,
        PreferenceChange::Scale(_) | PreferenceChange::Opacity(_) | PreferenceChange::Theme(_)
    );
    match &change {
        PreferenceChange::Scale(scale) => {
            if !SCALE_RANGE.contains(scale) {
                return Err("不支持这个尺寸".into());
            }
            if *scale == desktop.file.lock().unwrap().saved.preferences.scale {
                return Ok(());
            }
            resize_window(&window, desktop.size(*scale)).map_err(|error| error.to_string())?;
        }
        PreferenceChange::AlwaysOnTop(value) => {
            window
                .set_always_on_top(*value)
                .map_err(|error| error.to_string())?;
        }
        PreferenceChange::Autostart(enabled) => {
            let manager = app.autolaunch();
            let result = if *enabled {
                manager.enable()
            } else {
                manager.disable()
            };
            return result.map_err(|error| error.to_string());
        }
        #[cfg(target_os = "macos")]
        PreferenceChange::OverFullscreen(enabled) => {
            set_over_fullscreen(&app, *enabled).map_err(|error| error.to_string())?;
            if let Some(settings) = app.get_webview_window("settings") {
                let _ = settings.set_focus();
            }
        }
        _ => {}
    }
    let mut file = desktop.file.lock().unwrap();
    match change {
        PreferenceChange::Character(value) => file.saved.preferences.character = value,
        PreferenceChange::Scale(value) => file.saved.preferences.scale = value,
        PreferenceChange::Opacity(value) => {
            if !OPACITY_RANGE.contains(&value) {
                return Err("透明度需在 10% 到 100% 之间".into());
            }
            if file.saved.preferences.opacity == value {
                return Ok(());
            }
            file.saved.preferences.opacity = value;
        }
        PreferenceChange::AlwaysOnTop(value) => file.saved.preferences.always_on_top = value,
        PreferenceChange::KeyProjection(value) => file.saved.preferences.key_projection = value,
        PreferenceChange::DevicesFacePet(value) => file.saved.preferences.devices_face_pet = value,
        PreferenceChange::Nickname(value) => {
            // 控制字符会被前端模板/气泡打乱，直接过滤；长度与设置窗口 maxlength 保持一致。
            let clean: String = value.chars().filter(|c| !c.is_control()).take(16).collect();
            file.saved.preferences.nickname = clean.trim().to_string();
        }
        PreferenceChange::BubbleEnabled(value) => file.saved.preferences.bubble_enabled = value,
        PreferenceChange::Birthday(value) => {
            file.saved.preferences.birthday = sanitize_birthday(&value)
        }
        PreferenceChange::Theme(value) => match sanitize_theme(&value) {
            Some(theme) => file.saved.preferences.theme = theme,
            None => return Err("颜色格式不正确".into()),
        },
        PreferenceChange::ComboEnabled(value) => file.saved.preferences.combo_enabled = value,
        PreferenceChange::HourlyChime(value) => file.saved.preferences.hourly_chime = value,
        PreferenceChange::Accessory(value) => {
            file.saved.preferences.accessory = match value.as_str() {
                "hat" | "scarf" | "badge" | "halo" => value,
                _ => "none".into(),
            };
        }
        PreferenceChange::FishSound(value) => file.saved.preferences.fish_sound = value,
        PreferenceChange::FishAuto(value) => file.saved.preferences.fish_auto = value,
        PreferenceChange::Tone(value) => {
            file.saved.preferences.tone = match value.as_str() {
                "roast" | "gentle" | "tsundere" => value,
                _ => "default".into(),
            };
        }
        PreferenceChange::Autostart(_) => unreachable!(),
        #[cfg(target_os = "macos")]
        PreferenceChange::OverFullscreen(value) => file.saved.macos_over_fullscreen = value,
    }
    let preferences = file.saved.preferences.clone();
    let saved = if deferred_save {
        schedule_settings_save(&app, &mut file);
        Ok(())
    } else {
        if let Some(task) = file.pending_save.take() {
            task.abort();
        }
        file.save()
    };
    drop(file);
    if notify {
        window
            .emit("pet-preferences", preferences)
            .map_err(|error| error.to_string())?;
    }
    saved.map_err(|error| error.to_string())
}

fn sanitize_color(value: &str) -> Option<String> {
    let hex = value.trim().strip_prefix('#')?;
    if hex.len() != 6 || !hex.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return None;
    }
    Some(format!("#{}", hex.to_ascii_lowercase()))
}

fn sanitize_theme(theme: &Theme) -> Option<Theme> {
    Some(Theme {
        yi_fur: sanitize_color(&theme.yi_fur)?,
        yi_blush: sanitize_color(&theme.yi_blush)?,
        bubu_fur: sanitize_color(&theme.bubu_fur)?,
        bubu_blush: sanitize_color(&theme.bubu_blush)?,
        yi_keycap: sanitize_color(&theme.yi_keycap)?,
        bubu_keycap: sanitize_color(&theme.bubu_keycap)?,
        yi_beam: sanitize_color(&theme.yi_beam)?,
        bubu_beam: sanitize_color(&theme.bubu_beam)?,
    })
}

fn sanitize_birthday(value: &str) -> String {
    let trimmed = value.trim();
    let Some((month, day)) = trimmed.split_once('-') else {
        return String::new();
    };
    let (Ok(month), Ok(day)) = (month.parse::<u32>(), day.parse::<u32>()) else {
        return String::new();
    };
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return String::new();
    }
    format!("{month:02}-{day:02}")
}

#[tauri::command]
pub fn app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
pub async fn open_pet_settings(app: AppHandle) -> Result<(), String> {
    async_runtime::spawn_blocking(move || show_settings(&app))
        .await
        .map_err(|error| error.to_string())?
        .map_err(|error| error.to_string())
}

fn show_settings(app: &AppHandle) -> tauri::Result<()> {
    let desktop = app.state::<Desktop>();
    let _opening = desktop.settings_window.lock().unwrap();
    if let Some(window) = app.get_webview_window("settings") {
        window.unminimize()?;
        window.show()?;
        return window.set_focus();
    }

    let config = app
        .config()
        .app
        .windows
        .iter()
        .find(|window| window.label == "settings")
        .expect("desktop settings window is configured");
    let builder = WebviewWindowBuilder::from_config(app, config)?;
    #[cfg(target_os = "macos")]
    let builder = builder.inner_size(config.width, MACOS_SETTINGS_HEIGHT);
    #[cfg(windows)]
    let builder = {
        let tray = app
            .tray_by_id("pet-tray")
            .expect("Windows tray is configured");
        // Set the owner at creation so the shell never sees an independent taskbar window.
        builder.owner_raw(tray_owner(&tray)?)
    };
    let window = builder.build()?;
    window.show()?;
    window.set_focus()
}

#[cfg(windows)]
fn tray_owner(tray: &TrayIcon) -> tauri::Result<windows::Win32::Foundation::HWND> {
    let owner = tray.with_inner_tray_icon(|icon| icon.window_handle() as usize)?;
    Ok(windows::Win32::Foundation::HWND(owner as *mut _))
}

#[cfg(target_os = "macos")]
fn set_over_fullscreen(app: &AppHandle, enabled: bool) -> tauri::Result<()> {
    app.set_activation_policy(if enabled {
        tauri::ActivationPolicy::Accessory
    } else {
        tauri::ActivationPolicy::Regular
    })?;
    for label in ["main", "pet-menu"] {
        if let Some(window) = app.get_webview_window(label) {
            crate::dock_menu::set_overlay(&window, enabled)?;
        }
    }
    Ok(())
}

#[cfg(target_os = "macos")]
pub fn with_launch_policy(mut app: App) -> App {
    let over_fullscreen = app.path().app_config_dir().is_ok_and(|directory| {
        SettingsFile::load(directory.join("desktop.json"))
            .saved
            .macos_over_fullscreen
    });
    if over_fullscreen {
        app.set_activation_policy(tauri::ActivationPolicy::Accessory);
    }
    app
}

#[cfg(any(windows, target_os = "macos"))]
pub fn set_settings_focus(app: &AppHandle, focused: bool) {
    let desktop = app.state::<Desktop>();
    if desktop.settings_focused.swap(focused, Ordering::Relaxed) != focused {
        let _ = app.emit_to("main", "pet-input-enabled", desktop.input_enabled());
    }
}

pub fn setup(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    let mut config = app
        .config()
        .app
        .windows
        .iter()
        .find(|window| window.label == "main")
        .expect("desktop pet window is configured")
        .clone();
    let file = SettingsFile::load(app.path().app_config_dir()?.join("desktop.json"));
    let initial = file.saved.preferences.clone();
    let position = file.saved.position;
    #[cfg(target_os = "macos")]
    let macos_input_paused = file.saved.macos_input_paused;
    #[cfg(target_os = "macos")]
    let macos_over_fullscreen = file.saved.macos_over_fullscreen;
    let start_fishing = std::env::args().any(|arg| arg == "--fishing");
    app.manage(Desktop {
        file: Mutex::new(file),
        base_size: LogicalSize::new(config.width, config.height),
        settings_window: Mutex::new(()),
        start_fishing,
        #[cfg(any(windows, target_os = "macos"))]
        visible: AtomicBool::new(true),
        #[cfg(any(windows, target_os = "macos"))]
        paused: AtomicBool::new(false),
        #[cfg(any(windows, target_os = "macos"))]
        click_through: AtomicBool::new(false),
        #[cfg(any(windows, target_os = "macos"))]
        settings_focused: AtomicBool::new(false),
        #[cfg(any(windows, target_os = "macos"))]
        tray_items: OnceLock::new(),
    });

    let size = app.state::<Desktop>().size(initial.scale);
    config.width = size.width;
    config.height = size.height;
    config.always_on_top = initial.always_on_top;
    config.visible = false;
    let builder = WebviewWindowBuilder::from_config(app, &config)?;
    #[cfg(target_os = "macos")]
    let builder = builder.visible_on_all_workspaces(true);
    #[cfg(windows)]
    let (builder, tray) = {
        let tray = app
            .tray_by_id("pet-tray")
            .expect("Windows tray is configured");
        // The tray owns the pet window, including while it has keyboard focus.
        (builder.owner_raw(tray_owner(&tray)?), tray)
    };
    let window = builder.build()?;
    #[cfg(windows)]
    if let Ok(hwnd) = window.hwnd() {
        use windows::Win32::Graphics::Dwm::{
            DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_COLOR_NONE,
        };
        let color = DWMWA_COLOR_NONE;
        // Windows 11 can draw a DWM border even on an undecorated pet window.
        // Older versions ignore this attribute.
        let _ = unsafe {
            DwmSetWindowAttribute(
                hwnd,
                DWMWA_BORDER_COLOR,
                std::ptr::from_ref(&color).cast(),
                std::mem::size_of_val(&color) as u32,
            )
        };
    }
    let result = match position {
        Some(position) if position_is_reachable(&window, position, size) => {
            window.set_position(PhysicalPosition::new(position.x, position.y))
        }
        _ => reset_position(&window, size),
    };
    if let Err(error) = result {
        eprintln!("failed to restore pet position: {error}");
    }
    #[cfg(windows)]
    setup_tray(app, &tray)?;
    #[cfg(target_os = "macos")]
    if let Some(tray) = app.tray_by_id("pet-tray") {
        setup_tray(app, &tray)?;
    }
    #[cfg(any(windows, target_os = "macos"))]
    {
        let config = app
            .config()
            .app
            .windows
            .iter()
            .find(|w| w.label == "pet-menu")
            .expect("pet menu config");
        let builder = WebviewWindowBuilder::from_config(app, config)?;
        #[cfg(windows)]
        let builder = builder.owner(&window)?;
        #[cfg(target_os = "macos")]
        let builder = builder.visible_on_all_workspaces(true);
        builder.build()?;
    }
    #[cfg(target_os = "macos")]
    if macos_over_fullscreen {
        set_over_fullscreen(app.handle(), true)?;
    }
    #[cfg(target_os = "macos")]
    crate::dock_menu::install(app.handle());
    window.show()?;
    #[cfg(windows)]
    match crate::pet_input::PetInput::start(app.handle().clone()) {
        Ok(input) => {
            app.manage(input);
        }
        Err(error) => eprintln!("failed to start Windows background input: {error}"),
    }
    #[cfg(target_os = "macos")]
    macos::sync(app.handle(), macos_input_paused);
    if let Ok(position) = window.outer_position() {
        remember_position(app.handle(), position);
    }
    Ok(())
}

fn position_is_reachable(
    window: &WebviewWindow,
    position: Position,
    size: LogicalSize<f64>,
) -> bool {
    window.available_monitors().is_ok_and(|monitors| {
        monitors.iter().any(|monitor| {
            let area = monitor.work_area();
            let size = size.to_physical::<i32>(monitor.scale_factor());
            let margin = (50.0 * monitor.scale_factor()).round() as i32;
            let visible_width = position
                .x
                .saturating_add(size.width)
                .min(area.position.x + area.size.width as i32)
                .saturating_sub(position.x.max(area.position.x));
            let visible_height = position
                .y
                .saturating_add(size.height)
                .min(area.position.y + area.size.height as i32)
                .saturating_sub(position.y.max(area.position.y));
            visible_width >= margin && visible_height >= margin
        })
    })
}

fn reset_position(window: &WebviewWindow, size: LogicalSize<f64>) -> tauri::Result<()> {
    let monitor = window
        .primary_monitor()?
        .or_else(|| window.current_monitor().ok().flatten());
    if let Some(monitor) = monitor {
        window.set_position(bottom_right(&monitor, size))?;
    }
    Ok(())
}

fn resize_window(window: &WebviewWindow, size: LogicalSize<f64>) -> tauri::Result<()> {
    window.set_size(size)?;
    if let (Ok(Some(monitor)), Ok(position)) = (window.current_monitor(), window.outer_position()) {
        let area = monitor.work_area();
        let size = size.to_physical::<i32>(monitor.scale_factor());
        let target = PhysicalPosition::new(
            position.x.clamp(
                area.position.x,
                area.position.x + (area.size.width as i32 - size.width).max(0),
            ),
            position.y.clamp(
                area.position.y,
                area.position.y + (area.size.height as i32 - size.height).max(0),
            ),
        );
        if target != position {
            if let Err(error) = window.set_position(target) {
                eprintln!("failed to keep resized pet on screen: {error}");
            }
        }
    }
    Ok(())
}

fn bottom_right(monitor: &Monitor, size: LogicalSize<f64>) -> PhysicalPosition<i32> {
    let area = monitor.work_area();
    let size = size.to_physical::<i32>(monitor.scale_factor());
    let margin = (16.0 * monitor.scale_factor()).round() as i32;
    PhysicalPosition::new(
        area.position.x + (area.size.width as i32 - size.width - margin).max(0),
        area.position.y + (area.size.height as i32 - size.height - margin).max(0),
    )
}

pub fn remember_position(app: &AppHandle, at: PhysicalPosition<i32>) {
    let Some(desktop) = app.try_state::<Desktop>() else {
        return;
    };
    let mut file = desktop.file.lock().unwrap();
    let position = Position { x: at.x, y: at.y };
    if file.saved.position == Some(position) {
        return;
    }
    file.saved.position = Some(position);
    schedule_settings_save(app, &mut file);
}

fn schedule_settings_save(app: &AppHandle, file: &mut SettingsFile) {
    if let Some(task) = file.pending_save.take() {
        task.abort();
    }
    let app = app.clone();
    file.pending_save = Some(async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_millis(250)).await;
        flush_settings(&app);
    }));
}

#[cfg(target_os = "macos")]
pub fn pet_needs_recovery(app: &AppHandle) -> bool {
    app.try_state::<Desktop>().is_some_and(|desktop| {
        !desktop.visible.load(Ordering::Relaxed) || desktop.click_through.load(Ordering::Relaxed)
    })
}

pub fn focus_existing(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    #[cfg(any(windows, target_os = "macos"))]
    if let Some(desktop) = app.try_state::<Desktop>() {
        #[cfg(target_os = "macos")]
        if desktop.click_through.load(Ordering::Relaxed) {
            if let Err(error) = run_menu_action(app, MenuAction::DisablePassThrough) {
                eprintln!("恢复桌宠点击失败: {error}");
            }
        }
        let _ = set_visible(&window, &desktop, true);
    }
    #[cfg(not(any(windows, target_os = "macos")))]
    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
}

pub fn flush_settings(app: &AppHandle) {
    if let Some(desktop) = app.try_state::<Desktop>() {
        let mut file = desktop.file.lock().unwrap();
        if file.pending_save.take().is_some() {
            if let Err(error) = file.save() {
                eprintln!("failed to save pet settings: {error}");
            }
        }
    }
}

#[cfg(any(windows, target_os = "macos"))]
struct TrayItems {
    visibility: MenuItem<tauri::Wry>,
    pause: MenuItem<tauri::Wry>,
    click_through: MenuItem<tauri::Wry>,
}

#[cfg(any(windows, target_os = "macos"))]
fn setup_tray(app: &App, tray: &TrayIcon) -> tauri::Result<()> {
    let item = |id: &str, label: &str| MenuItem::with_id(app, id, label, true, None::<&str>);
    let items = TrayItems {
        visibility: item("visibility", "隐藏桌宠")?,
        pause: item("pause-input", "暂停键鼠响应")?,
        click_through: item("click-through", "开启鼠标穿透")?,
    };
    let menu = MenuBuilder::new(app)
        .text("settings", "设置…")
        .separator()
        .items(&[&items.visibility, &items.pause, &items.click_through])
        .text("feed-tea", "投喂热茶")
        .text("feed-boba", "投喂珍珠奶茶")
        .text("start-fishing", "去摸鱼")
        .text("reset-position", "重置位置")
        .separator()
        .text("quit", "退出")
        .build()?;
    tray.set_menu(Some(menu))?;
    let _ = app.state::<Desktop>().tray_items.set(items);
    tray.on_menu_event(|app, event| {
        let desktop = app.state::<Desktop>();
        let action = match event.id().as_ref() {
            "settings" => MenuAction::Settings,
            "visibility" if desktop.visible.load(Ordering::Relaxed) => MenuAction::Hide,
            "visibility" => MenuAction::Show,
            "pause-input" if desktop.paused.load(Ordering::Relaxed) => MenuAction::Resume,
            "pause-input" => MenuAction::Pause,
            "click-through" if desktop.click_through.load(Ordering::Relaxed) => {
                MenuAction::DisablePassThrough
            }
            "click-through" => MenuAction::EnablePassThrough,
            "feed-tea" => MenuAction::FeedTea,
            "feed-boba" => MenuAction::FeedBoba,
            "start-fishing" => MenuAction::StartFishing,
            "reset-position" => MenuAction::Reset,
            "quit" => MenuAction::Quit,
            _ => return,
        };
        if let Err(error) = run_menu_action(app, action) {
            eprintln!("failed to apply tray action: {error}");
        }
    });
    Ok(())
}

#[cfg(any(windows, target_os = "macos"))]
fn set_visible(window: &WebviewWindow, desktop: &Desktop, visible: bool) -> tauri::Result<()> {
    if visible {
        window.show()?;
    } else {
        window.hide()?;
    }
    desktop.visible.store(visible, Ordering::Relaxed);
    let _ = window.emit("pet-input-enabled", desktop.input_enabled());
    #[cfg(any(windows, target_os = "macos"))]
    if let Some(items) = desktop.tray_items.get() {
        items.visibility.set_text(if visible {
            "隐藏桌宠"
        } else {
            "显示桌宠"
        })?;
    }
    Ok(())
}

#[cfg(any(windows, target_os = "macos"))]
#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum MenuAction {
    Settings,
    Hide,
    Show,
    Pause,
    Resume,
    EnablePassThrough,
    DisablePassThrough,
    Reset,
    Quit,
    FeedTea,
    FeedBoba,
    StartFishing,
}

#[cfg(any(windows, target_os = "macos"))]
pub fn run_menu_action(app: &AppHandle, action: MenuAction) -> Result<(), String> {
    if matches!(action, MenuAction::Quit) {
        static EXITING: AtomicBool = AtomicBool::new(false);
        if !EXITING.swap(true, Ordering::Relaxed) {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.emit("pet-exit", ());
            }
            let handle = app.clone();
            async_runtime::spawn(async move {
                tokio::time::sleep(Duration::from_millis(2850)).await;
                handle.exit(0);
            });
        }
        return Ok(());
    }
    let window = app.get_webview_window("main").ok_or("找不到桌宠窗口")?;
    let desktop = app.state::<Desktop>();
    let apply = || -> tauri::Result<()> {
        match action {
            MenuAction::Settings => {
                let app = app.clone();
                async_runtime::spawn(async move {
                    if let Err(error) = open_pet_settings(app).await {
                        eprintln!("打开设置失败: {error}");
                    }
                });
            }
            MenuAction::Hide | MenuAction::Show => {
                set_visible(&window, &desktop, matches!(action, MenuAction::Show))?;
            }
            MenuAction::Pause | MenuAction::Resume => {
                let paused = matches!(action, MenuAction::Pause);
                desktop.paused.store(paused, Ordering::Relaxed);
                let _ = window.emit("pet-input-enabled", desktop.input_enabled());
                #[cfg(any(windows, target_os = "macos"))]
                if let Some(items) = desktop.tray_items.get() {
                    items.pause.set_text(if paused {
                        "恢复键鼠响应"
                    } else {
                        "暂停键鼠响应"
                    })?;
                }
            }
            MenuAction::EnablePassThrough | MenuAction::DisablePassThrough => {
                let enabled = matches!(action, MenuAction::EnablePassThrough);
                window.set_ignore_cursor_events(enabled)?;
                desktop.click_through.store(enabled, Ordering::Relaxed);
                #[cfg(any(windows, target_os = "macos"))]
                if let Some(items) = desktop.tray_items.get() {
                    items.click_through.set_text(if enabled {
                        "关闭鼠标穿透"
                    } else {
                        "开启鼠标穿透"
                    })?;
                }
            }
            MenuAction::Reset => {
                let scale = desktop.file.lock().unwrap().saved.preferences.scale;
                reset_position(&window, desktop.size(scale))?;
                set_visible(&window, &desktop, true)?;
            }
            MenuAction::FeedTea | MenuAction::FeedBoba => {
                set_visible(&window, &desktop, true)?;
                let kind = if matches!(action, MenuAction::FeedTea) {
                    FeedKind::Tea
                } else {
                    FeedKind::Boba
                };
                let _ = window.emit("pet-feed", kind);
            }
            MenuAction::StartFishing => {
                set_visible(&window, &desktop, true)?;
                let _ = window.emit("pet-start-fishing", ());
            }
            MenuAction::Quit => unreachable!(),
        }
        Ok(())
    };
    apply().map_err(|e| e.to_string())
}

#[cfg(any(windows, target_os = "macos"))]
#[tauri::command]
pub fn open_pet_menu(window: WebviewWindow, x: f64, y: f64) -> Result<(), String> {
    if window.label() != "main" {
        return Err("请从桌宠打开菜单".into());
    }
    let menu = window
        .get_webview_window("pet-menu")
        .ok_or("找不到桌宠菜单")?;
    let place = || -> tauri::Result<()> {
        use tauri::LogicalPosition;
        let scale = window.scale_factor()?;
        let origin = window.inner_position()?.to_logical::<f64>(scale);
        let anchor = LogicalPosition::new(origin.x + x, origin.y + y);

        // Windows locates monitors in physical pixels; CoreGraphics uses screen points.
        #[cfg(windows)]
        let point = anchor.to_physical::<f64>(scale);
        #[cfg(target_os = "macos")]
        let point = anchor;

        let mut left = point.x;
        let mut top = point.y;
        if let Some(monitor) = window
            .monitor_from_point(left, top)?
            .or(window.current_monitor()?)
        {
            let config = window
                .config()
                .app
                .windows
                .iter()
                .find(|w| w.label == "pet-menu")
                .unwrap();
            let area = monitor.work_area();
            let dpi = monitor.scale_factor();
            #[cfg(windows)]
            let (start, span, size) = (
                area.position.cast::<f64>(),
                area.size.cast::<f64>(),
                LogicalSize::new(config.width, config.height).to_physical::<f64>(dpi),
            );
            #[cfg(target_os = "macos")]
            let (start, span, size) = (
                area.position.to_logical::<f64>(dpi),
                area.size.to_logical::<f64>(dpi),
                LogicalSize::new(config.width, config.height),
            );
            left = fit_menu_axis(left, size.width, start.x, span.width);
            top = fit_menu_axis(top, size.height, start.y, span.height);
        }
        #[cfg(windows)]
        menu.set_position(PhysicalPosition::new(
            left.round() as i32,
            top.round() as i32,
        ))?;
        #[cfg(target_os = "macos")]
        menu.set_position(LogicalPosition::new(left, top))?;
        menu.show()?;
        menu.set_focus()
    };
    place().map_err(|e| e.to_string())
}

#[cfg(any(windows, target_os = "macos"))]
fn fit_menu_axis(anchor: f64, size: f64, start: f64, span: f64) -> f64 {
    let end = start + span;
    let origin = if anchor + size > end {
        anchor - size
    } else {
        anchor
    };
    origin.clamp(start, (end - size).max(start))
}

#[cfg(not(any(windows, target_os = "macos")))]
#[tauri::command]
pub async fn open_pet_menu(app: AppHandle) -> Result<(), String> {
    open_pet_settings(app).await
}

#[cfg(any(windows, target_os = "macos"))]
#[tauri::command]
pub fn pet_menu_paused(desktop: State<'_, Desktop>) -> bool {
    desktop.paused.load(Ordering::Relaxed)
}

#[cfg(any(windows, target_os = "macos"))]
#[tauri::command]
pub fn close_pet_menu(window: WebviewWindow, action: Option<MenuAction>) -> Result<(), String> {
    if window.label() != "pet-menu" {
        return Err("请从桌宠菜单操作".into());
    }
    window.hide().map_err(|e| e.to_string())?;
    if let Some(action) = action {
        run_menu_action(window.app_handle(), action)?;
    }
    Ok(())
}
