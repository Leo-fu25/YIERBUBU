use serde::Serialize;
use tauri::{AppHandle, Emitter, EventTarget};

#[cfg(target_os = "macos")]
pub mod macos;
#[cfg(windows)]
mod windows;
#[cfg(windows)]
pub use self::windows::PetInput;
#[cfg(target_os = "linux")]
pub mod linux;

#[derive(Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
enum MouseButton {
    Left,
    Right,
    Middle,
}

#[derive(Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Cursor {
    /// 相对桌宠窗口中心的归一化偏移，[-2, 2]。
    pub x: f64,
    pub y: f64,
}

#[derive(Clone, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum PetAction {
    #[cfg(any(target_os = "macos", target_os = "linux"))]
    Key {
        code: String,
        down: bool,
    },
    #[cfg(windows)]
    BackgroundKey {
        code: String,
        down: bool,
    },
    Mouse {
        dx: f64,
        dy: f64,
        cursor: Option<Cursor>,
    },
    MouseButton {
        button: MouseButton,
        down: bool,
    },
    Activity,
    Reset,
}

impl PetAction {
    fn emit(&self, app: &AppHandle) {
        let _ = app.emit_to(EventTarget::window("main"), "pet-input", self);
    }
}
