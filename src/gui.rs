//! The server behind `ssgg-gui`: serves the SteelSeries GG desktop interface in `tools/profile-gui` and
//! exposes the local device, lighting, actuation, OLED, profile, mouse, headset, remap, and system APIs.
//!
//! Everything listens on 127.0.0.1 only. The GameSense server is deliberately separate: it is a game-facing
//! endpoint with its own CORS rule, while this one needs no CORS at all because the page is served from the
//! same origin. A browser page on another origin cannot read the token, and a request that arrives under a
//! foreign `Host` (DNS rebinding) or `Origin` is refused before the token is looked at.

use std::collections::BTreeMap;
use std::collections::hash_map::RandomState;
use std::fmt::Write as _;
use std::hash::{BuildHasher, Hasher};
use std::io::Read as _;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Arc;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, Instant};

use axum::extract::{Query, State};
use axum::http::{HeaderMap, StatusCode, Uri, header};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use tokio::task::AbortHandle;
use tracing::{info, warn};

use crate::config::{BindingTarget, Config, HeadsetConfig, ProductIdSetting};
use crate::device_state::{DeviceId, DeviceStateStore};
use crate::devices::headsets::{Headset, HeadsetCapabilities};
use crate::devices::hid_reports::{Apex2022DisplayCommand, HallLayer, KeyBinding, RapidTapPair};
use crate::devices::key_mapping::KeyAddress;
use crate::devices::keyboards::Keyboard;
use crate::devices::keyboards::apex_pro_tkl_2023::{AnalogSetting, key_actuation_setting};
use crate::devices::keyboards::key_action::{KeyAction, MappingLayer};
use crate::devices::keyboards::model_caps::{OledImage, model_caps};
use crate::devices::keyboards::models::{KeyboardClass, keyboard_model};
use crate::devices::mice::Mouse;
use crate::devices::mice::modern::model_for as mouse_model;
use crate::devices::zone_mapping::ZoneFallback;
use crate::devices::{
    DeviceInfo, DeviceManager, DeviceType, is_detect_only, product_ids, zone_count_for_product_id,
};
use crate::gamesense::GameSenseServer;
use crate::profiles::{KeyboardProfile, Profile, ProfileManager};
use crate::rgb::{Color, DIRECT_FRAME_INTERVAL, Effect, RgbController, WaveDirection};
use crate::{Error, Result};

// `build.rs` copies these from `tools/profile-gui`, minified under the `desktop` feature.
const INDEX_HTML: &str = include_str!(concat!(env!("OUT_DIR"), "/index.html"));
const APP_JS: &str = include_str!(concat!(env!("OUT_DIR"), "/app.js"));
const LIVE_JS: &str = include_str!(concat!(env!("OUT_DIR"), "/live.js"));
const MAIN_JS: &str = include_str!(concat!(env!("OUT_DIR"), "/main.js"));
const PRODUCTS_JS: &str = include_str!(concat!(env!("OUT_DIR"), "/products.generated.js"));
const STYLE_CSS: &str = include_str!(concat!(env!("OUT_DIR"), "/style.css"));
const CONTROL_JS: &str = include_str!(concat!(env!("OUT_DIR"), "/control.js"));
const HEADSET_JS: &str = include_str!(concat!(env!("OUT_DIR"), "/headset.js"));
const GG_JS: &str = include_str!(concat!(env!("OUT_DIR"), "/gg.js"));

/// Subcommands the control panel may run.
const CLI_COMMANDS: &[&str] = &[
    "devices",
    "rgb",
    "actuation",
    "oled",
    "headset",
    "mouse",
    "profile",
    "audio",
    "sonar",
    "pollrate",
    "onboard",
    "validate",
    "performance",
    "bug-report",
    "test-device",
    "verify-performance",
    "server",
    "daemon",
    "status",
];
const CLI_TIMEOUT: Duration = Duration::from_secs(60);
const CLI_OUTPUT_MAX: u64 = 256 * 1024;
const ZONE_ANIM_INTERVAL: Duration = Duration::from_millis(33);

const TOKEN_HEADER: &str = "x-ssgg-token";
const JS: &str = "text/javascript; charset=utf-8";

/// The keyboard the live GUI drives.
pub struct KeyboardHandle {
    name: String,
    info: DeviceInfo,
    device: Mutex<Box<dyn Keyboard>>,
}

impl KeyboardHandle {
    pub fn name(&self) -> &str {
        &self.name
    }
}

/// The headset the headset tab drives.
pub struct HeadsetHandle {
    name: String,
    product_id: u16,
    info: DeviceInfo,
    capabilities: HeadsetCapabilities,
    device: Mutex<Box<dyn Headset>>,
}

impl HeadsetHandle {
    pub fn name(&self) -> &str {
        &self.name
    }
}

/// The mouse the gear/mouse tab drives.
pub struct MouseHandle {
    name: String,
    product_id: u16,
    info: DeviceInfo,
    device: Mutex<Box<dyn Mouse>>,
}

impl MouseHandle {
    pub fn name(&self) -> &str {
        &self.name
    }
}

#[derive(Clone, Debug, Serialize)]
struct RgbSnapshot {
    mode: String,
    color: String,
    color2: String,
    colors: Vec<String>,
    zone_colors: Vec<String>,
    brightness: u8,
    speed: f32,
    direction: String,
    running: bool,
}

impl Default for RgbSnapshot {
    fn default() -> Self {
        Self {
            mode: "static".to_string(),
            color: "#FF5200".to_string(),
            color2: "#00C8FF".to_string(),
            colors: vec![
                "#FF5200".to_string(),
                "#FFB800".to_string(),
                "#00E5FF".to_string(),
                "#7C4DFF".to_string(),
            ],
            zone_colors: Vec::new(),
            brightness: 100,
            speed: 1.0,
            direction: "ltr".to_string(),
            running: false,
        }
    }
}

#[derive(Clone, Debug, Serialize)]
struct DeviceSummary {
    name: String,
    device_type: String,
    vendor_id: u16,
    product_id: u16,
    product_hex: String,
    interface_number: i32,
    serial_number: Option<String>,
    path: String,
    detect_only: bool,
    active: bool,
}

#[derive(Clone, Debug, Serialize)]
struct ZoneSummary {
    index: usize,
    name: String,
    position: String,
    led_count: usize,
}

#[derive(Clone, Debug, Serialize)]
struct KeyboardCapabilitiesSummary {
    name: String,
    product_id: u16,
    product_hex: String,
    form_factor: String,
    zone_count: usize,
    zones: Vec<ZoneSummary>,
    supports_per_key_rgb: bool,
    direct_frame_keys: Vec<u8>,
    supports_actuation: bool,
    analog_keys: Vec<u8>,
    has_second_actuation: bool,
    supports_oled: bool,
    supports_live_keymap: bool,
    supports_onboard_profile: bool,
    protocol_note: String,
}

struct GuiState {
    port: u16,
    token: String,
    index: String,
    manager: Mutex<Option<DeviceManager>>,
    keyboard: Mutex<Option<Arc<KeyboardHandle>>>,
    headset: Mutex<Option<Arc<HeadsetHandle>>>,
    mouse: Mutex<Option<Arc<MouseHandle>>>,
    state_store: Option<DeviceStateStore>,
    anim_gen: Arc<AtomicU64>,
    anim_abort: Mutex<Option<AbortHandle>>,
    rgb_state: Mutex<RgbSnapshot>,
    gamesense_abort: Mutex<Option<AbortHandle>>,
}

#[derive(Deserialize)]
struct ColorBody {
    color: String,
}

#[derive(Deserialize)]
struct BrightnessBody {
    level: u8,
}

#[derive(Deserialize)]
struct ZonesBody {
    colors: Vec<String>,
    #[serde(default)]
    brightness: Option<u8>,
}

#[derive(Deserialize)]
struct KeyColorEntry {
    hid: u8,
    color: String,
}

#[derive(Deserialize)]
struct PerKeyBody {
    keys: Vec<KeyColorEntry>,
    #[serde(default)]
    brightness: Option<u8>,
}

#[derive(Deserialize)]
struct EffectBody {
    effect: String,
    #[serde(default)]
    color: Option<String>,
    #[serde(default)]
    color2: Option<String>,
    #[serde(default)]
    colors: Option<Vec<String>>,
    #[serde(default)]
    speed: Option<f32>,
    #[serde(default)]
    direction: Option<String>,
    #[serde(default)]
    brightness: Option<u8>,
}

#[derive(Clone, Deserialize)]
struct PatternBody {
    behavior: String,
    #[serde(default)]
    direction: Option<String>,
    #[serde(default)]
    order: Option<Vec<usize>>,
    #[serde(default)]
    colors: Option<Vec<String>>,
    #[serde(default)]
    bg_color: Option<String>,
    #[serde(default)]
    transition: Option<String>,
    #[serde(default)]
    speed: Option<f32>,
    #[serde(default)]
    width: Option<usize>,
    #[serde(default)]
    brightness: Option<u8>,
}

#[derive(Deserialize)]
struct HeadsetBody {
    value: u8,
    #[serde(default)]
    persist: bool,
}

#[derive(Deserialize)]
struct SelectDeviceBody {
    path: String,
}

#[derive(Deserialize)]
struct ActuationSetBody {
    mm: f32,
    #[serde(default)]
    second: bool,
}

#[derive(Deserialize)]
struct ActuationKeyEntry {
    hid: u8,
    mm: f32,
}

#[derive(Deserialize)]
struct ActuationKeysBody {
    keys: Vec<ActuationKeyEntry>,
    #[serde(default)]
    second: bool,
}

#[derive(Deserialize)]
struct ReleaseModeBody {
    mode: u8,
}

#[derive(Deserialize)]
struct RapidTriggerBody {
    sensitivity: u8,
}

#[derive(Deserialize)]
struct RapidTapPairInput {
    hid_1: u8,
    hid_2: u8,
    #[serde(default)]
    mode: u8,
    #[serde(default)]
    report_both: bool,
}

#[derive(Deserialize)]
struct RapidTapBody {
    enabled: bool,
    #[serde(default)]
    pairs: Option<Vec<RapidTapPairInput>>,
}

#[derive(Deserialize)]
struct OledFrameBody {
    bytes: Vec<u8>,
    #[serde(default)]
    onboard: bool,
}

#[derive(Deserialize)]
struct KeymapQuery {
    #[serde(default = "default_layer")]
    layer: String,
}

fn default_layer() -> String {
    "base".to_string()
}

#[derive(Deserialize)]
struct KeymapChangeInput {
    hid: u8,
    action: String,
}

#[derive(Deserialize)]
struct KeymapSetBody {
    layer: String,
    changes: Vec<KeymapChangeInput>,
}

#[derive(Deserialize)]
struct KeymapResetBody {
    layer: String,
}

#[derive(Deserialize)]
struct MetaKeyBody {
    hid: u8,
}

#[derive(Deserialize)]
struct RemapBody {
    device: Option<String>,
    bindings: BTreeMap<String, BindingTarget>,
}

#[derive(Deserialize)]
struct ProfileSaveBody {
    name: String,
    #[serde(default)]
    description: Option<String>,
    #[serde(default)]
    set_default: bool,
}

#[derive(Deserialize)]
struct ProfileNameBody {
    name: String,
}

#[derive(Deserialize)]
struct MouseDpiBody {
    stages: Vec<u16>,
    #[serde(default = "default_active_stage")]
    active: usize,
}

fn default_active_stage() -> usize {
    1
}

#[derive(Deserialize)]
struct MousePollBody {
    hz: u16,
}

#[derive(Deserialize)]
struct MouseColorBody {
    color: String,
    #[serde(default)]
    zone: Option<usize>,
}

#[derive(Deserialize)]
struct ServiceActionBody {
    action: String,
}

#[derive(Deserialize)]
struct GameSenseToggleBody {
    enabled: bool,
}

#[derive(Clone, Copy)]
enum HeadsetSetting {
    Sidetone,
    MicVolume,
    AutoOff,
}

impl HeadsetSetting {
    fn apply(self, headset: &mut dyn Headset, value: u8) -> Result<()> {
        match self {
            Self::Sidetone => headset.set_sidetone(value),
            Self::MicVolume => headset.set_mic_volume(value),
            Self::AutoOff => headset.set_auto_off(value),
        }
    }

    fn slot(self, config: &mut HeadsetConfig) -> &mut Option<u8> {
        match self {
            Self::Sidetone => &mut config.sidetone,
            Self::MicVolume => &mut config.mic_volume,
            Self::AutoOff => &mut config.auto_off,
        }
    }

    fn accepts(self, value: u8) -> bool {
        matches!(self, Self::AutoOff) || value <= 100
    }
}

enum LightingOp {
    Color(Color),
    ZoneColors(Vec<Color>),
    Brightness(u8),
}

impl LightingOp {
    async fn apply(self, keyboard: &mut dyn Keyboard) -> Result<()> {
        match self {
            Self::Color(color) => {
                keyboard.set_color(color).await?;
                keyboard.apply().await
            }
            Self::ZoneColors(colors) => {
                keyboard.set_zone_colors(&colors).await?;
                keyboard.apply().await
            }
            Self::Brightness(level) => keyboard.set_brightness(level).await,
        }
    }
}

fn open_keyboard_from_info(manager: &DeviceManager, info: &DeviceInfo) -> Option<KeyboardHandle> {
    let mut device = match manager.open_keyboard(info) {
        Ok(device) => device,
        Err(e) => {
            warn!("live lighting unavailable, could not open {}: {e}", info.name);
            return None;
        }
    };
    if let Err(e) = device.initialize() {
        warn!("live lighting unavailable, could not initialise {}: {e}", info.name);
        return None;
    }
    Some(KeyboardHandle {
        name: info.name.to_string(),
        info: info.clone(),
        device: Mutex::new(device),
    })
}

fn open_headset_from_info(manager: &DeviceManager, info: &DeviceInfo) -> Option<HeadsetHandle> {
    let mut device = match manager.open_headset(info) {
        Ok(device) => device,
        Err(e) => {
            warn!("headset tab unavailable, could not open {}: {e}", info.name);
            return None;
        }
    };
    if let Err(e) = device.initialize() {
        warn!("headset tab unavailable, could not initialise {}: {e}", info.name);
        return None;
    }
    Some(HeadsetHandle {
        name: info.name.to_string(),
        product_id: info.product_id,
        info: info.clone(),
        capabilities: device.capabilities(),
        device: Mutex::new(device),
    })
}

fn open_mouse_from_info(manager: &DeviceManager, info: &DeviceInfo) -> Option<MouseHandle> {
    let mut device = match manager.open_mouse(info) {
        Ok(device) => device,
        Err(e) => {
            warn!("mouse tab unavailable, could not open {}: {e}", info.name);
            return None;
        }
    };
    if let Err(e) = device.initialize() {
        warn!("mouse tab unavailable, could not initialise {}: {e}", info.name);
        return None;
    }
    Some(MouseHandle {
        name: info.name.to_string(),
        product_id: info.product_id,
        info: info.clone(),
        device: Mutex::new(device),
    })
}

/// Open the first keyboard for the live GUI; `None` leaves keyboard live features disabled.
pub fn open_first_keyboard(manager: &DeviceManager) -> Option<KeyboardHandle> {
    let info = manager.first_device_of_type(DeviceType::Keyboard)?;
    open_keyboard_from_info(manager, info)
}

/// Open the first headset for the headset tab; `None` leaves the tab hidden.
pub fn open_first_headset(manager: &DeviceManager) -> Option<HeadsetHandle> {
    let info = manager.first_device_of_type(DeviceType::Headset)?;
    open_headset_from_info(manager, info)
}

/// Open the first mouse for the mouse tab; `None` leaves mouse controls hidden.
pub fn open_first_mouse(manager: &DeviceManager) -> Option<MouseHandle> {
    let info = manager.first_device_of_type(DeviceType::Mouse)?;
    open_mouse_from_info(manager, info)
}

/// Serve the editor, the lighting API and the headset API on `listener` until the task is dropped or stops.
pub async fn serve(
    listener: tokio::net::TcpListener,
    keyboard: Option<KeyboardHandle>,
    headset: Option<HeadsetHandle>,
) -> Result<()> {
    serve_internal(listener, None, keyboard, headset, None, None).await
}

/// Serve the full SteelSeries GG desktop backend on `listener`.
pub async fn serve_desktop(
    listener: tokio::net::TcpListener,
    manager: Option<DeviceManager>,
    keyboard: Option<KeyboardHandle>,
    headset: Option<HeadsetHandle>,
    mouse: Option<MouseHandle>,
) -> Result<()> {
    let state_store = DeviceStateStore::new_async().await.ok();
    serve_internal(listener, manager, keyboard, headset, mouse, state_store).await
}

async fn serve_internal(
    listener: tokio::net::TcpListener,
    manager: Option<DeviceManager>,
    keyboard: Option<KeyboardHandle>,
    headset: Option<HeadsetHandle>,
    mouse: Option<MouseHandle>,
    state_store: Option<DeviceStateStore>,
) -> Result<()> {
    let port = listener.local_addr()?.port();
    let token = new_token();
    let meta = format!("<meta name=\"ssgg-live-token\" content=\"{token}\">\n</head>");
    let initial_zones = keyboard
        .as_ref()
        .map(|k| vec!["#FF5200".to_string(); zone_count_for_product_id(k.info.product_id).max(1)])
        .unwrap_or_default();
    let rgb_snapshot = RgbSnapshot {
        zone_colors: initial_zones,
        ..RgbSnapshot::default()
    };
    let state = Arc::new(GuiState {
        port,
        index: INDEX_HTML.replacen("</head>", &meta, 1),
        token,
        manager: Mutex::new(manager),
        keyboard: Mutex::new(keyboard.map(Arc::new)),
        headset: Mutex::new(headset.map(Arc::new)),
        mouse: Mutex::new(mouse.map(Arc::new)),
        state_store,
        anim_gen: Arc::new(AtomicU64::new(0)),
        anim_abort: Mutex::new(None),
        rgb_state: Mutex::new(rgb_snapshot),
        gamesense_abort: Mutex::new(None),
    });
    info!("SteelSeries GG UI server on 127.0.0.1:{port}");
    axum::serve(listener, router(state)).await?;
    Ok(())
}

fn router(state: Arc<GuiState>) -> Router {
    Router::new()
        .route("/api/status", get(status))
        .route("/api/devices", get(list_devices))
        .route("/api/devices/rescan", post(rescan_devices))
        .route("/api/devices/select", post(select_device))
        .route("/api/rgb/state", get(rgb_state))
        .route("/api/rgb/color", post(color))
        .route("/api/rgb/brightness", post(brightness))
        .route("/api/rgb/off", post(off))
        .route("/api/rgb/zones", post(rgb_zones))
        .route("/api/rgb/per-key", post(rgb_per_key))
        .route("/api/rgb/effect", post(rgb_effect))
        .route("/api/rgb/pattern", post(rgb_pattern))
        .route("/api/rgb/release", post(rgb_release))
        .route("/api/actuation/set", post(actuation_set))
        .route("/api/actuation/set-keys", post(actuation_set_keys))
        .route("/api/actuation/clear-second", post(actuation_clear_second))
        .route("/api/actuation/release-mode", post(actuation_release_mode))
        .route("/api/actuation/rapid-trigger", post(actuation_rapid_trigger))
        .route("/api/actuation/rapid-tap", post(actuation_rapid_tap))
        .route("/api/oled/frame", post(oled_frame))
        .route("/api/oled/reset", post(oled_reset))
        .route("/api/keymap/read", get(keymap_read))
        .route("/api/keymap/set", post(keymap_set))
        .route("/api/keymap/reset", post(keymap_reset))
        .route("/api/keymap/meta-key", post(keymap_meta_key))
        .route("/api/device/info", get(device_info))
        .route("/api/remap", get(remap_get).post(remap_save))
        .route("/api/profiles", get(profiles_list))
        .route("/api/profiles/save", post(profiles_save))
        .route("/api/profiles/apply", post(profiles_apply))
        .route("/api/profiles/delete", post(profiles_delete))
        .route("/api/headset", get(headset_info))
        .route("/api/headset/status", get(headset_status))
        .route("/api/headset/sidetone", post(headset_sidetone))
        .route("/api/headset/mic-volume", post(headset_mic_volume))
        .route("/api/headset/auto-off", post(headset_auto_off))
        .route("/api/mouse", get(mouse_info))
        .route("/api/mouse/dpi", post(mouse_dpi))
        .route("/api/mouse/poll-rate", post(mouse_poll_rate))
        .route("/api/mouse/color", post(mouse_color))
        .route("/api/system/info", get(system_info))
        .route("/api/system/service", post(system_service))
        .route("/api/system/gamesense", post(system_gamesense))
        .route("/api/cli", post(cli))
        .fallback_service(get(asset).with_state(state.clone()))
        .with_state(state)
}

fn new_token() -> String {
    let mut token = String::with_capacity(32);
    for salt in 0u64..2 {
        let mut hasher = RandomState::new().build_hasher();
        hasher.write_u64(salt);
        let _ = write!(token, "{:016x}", hasher.finish());
    }
    token
}

fn same_origin(headers: &HeaderMap, port: u16) -> bool {
    let allowed = |host: &str| {
        host.eq_ignore_ascii_case(&format!("127.0.0.1:{port}"))
            || host.eq_ignore_ascii_case(&format!("localhost:{port}"))
    };
    let Some(host) = headers.get(header::HOST).and_then(|v| v.to_str().ok()) else {
        return false;
    };
    if !allowed(host) {
        return false;
    }
    match headers.get(header::ORIGIN) {
        None => true,
        Some(origin) => origin
            .to_str()
            .ok()
            .and_then(|o| o.strip_prefix("http://"))
            .is_some_and(allowed),
    }
}

fn token_matches(headers: &HeaderMap, token: &str) -> bool {
    let Some(given) = headers.get(TOKEN_HEADER).map(|v| v.as_bytes()) else {
        return false;
    };
    let expected = token.as_bytes();
    given.len() == expected.len() && given.iter().zip(expected).fold(0u8, |acc, (a, b)| acc | (a ^ b)) == 0
}

fn authorized(state: &GuiState, headers: &HeaderMap) -> bool {
    same_origin(headers, state.port) && token_matches(headers, &state.token)
}

fn error_response(status: StatusCode, message: impl Into<String>) -> Response {
    (status, Json(serde_json::json!({ "error": message.into() }))).into_response()
}

async fn asset(State(state): State<Arc<GuiState>>, headers: HeaderMap, uri: Uri) -> Response {
    if !same_origin(&headers, state.port) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let (content_type, body) = match uri.path() {
        "/" | "/index.html" => ("text/html; charset=utf-8", state.index.as_str()),
        "/app.js" => (JS, APP_JS),
        "/control.js" => (JS, CONTROL_JS),
        "/gg.js" => (JS, GG_JS),
        "/headset.js" => (JS, HEADSET_JS),
        "/live.js" => (JS, LIVE_JS),
        "/main.js" => (JS, MAIN_JS),
        "/products.generated.js" => (JS, PRODUCTS_JS),
        "/style.css" => ("text/css; charset=utf-8", STYLE_CSS),
        _ => return StatusCode::NOT_FOUND.into_response(),
    };
    (
        [
            (header::CONTENT_TYPE, content_type),
            (header::CACHE_CONTROL, "no-store"),
            (
                header::CONTENT_SECURITY_POLICY,
                "frame-src 'none'; object-src 'none'; base-uri 'none'",
            ),
        ],
        body.to_owned(),
    )
        .into_response()
}

fn active_keyboard(state: &GuiState) -> Option<Arc<KeyboardHandle>> {
    state.keyboard.lock().clone()
}

fn active_headset(state: &GuiState) -> Option<Arc<HeadsetHandle>> {
    state.headset.lock().clone()
}

fn active_mouse(state: &GuiState) -> Option<Arc<MouseHandle>> {
    state.mouse.lock().clone()
}

fn stop_animation(state: &GuiState) -> u64 {
    let gen = state.anim_gen.fetch_add(1, Ordering::SeqCst).wrapping_add(1);
    if let Some(abort) = state.anim_abort.lock().take() {
        abort.abort();
    }
    state.rgb_state.lock().running = false;
    gen
}

fn form_factor_for(product_id: u16) -> &'static str {
    use product_ids::*;
    match product_id {
        APEX_PRO_MINI | APEX_PRO_MINI_2024 | APEX_9_MINI | APEX_PRO_MINI_WIRELESS | APEX_PRO_MINI_WIRELESS_DONGLE => {
            "mini"
        }
        APEX_PRO_TKL
        | APEX_7_TKL
        | APEX_3_TKL
        | APEX_PRO_TKL_2023
        | APEX_PRO_TKL_2023_WIRELESS
        | APEX_PRO_TKL_2023_WIRELESS_2
        | APEX_9_TKL
        | APEX_PRO_TKL_2024
        | APEX_PRO_TKL_WIRELESS_2024
        | APEX_PRO_TKL_WIRELESS_2024_DONGLE
        | APEX_PRO_TKL_2024_CYBER
        | APEX_PRO_TKL_2024_STEEL => "tkl",
        _ => "full",
    }
}

fn keyboard_capabilities(kb: &KeyboardHandle) -> KeyboardCapabilitiesSummary {
    let pid = kb.info.product_id;
    let caps = model_caps(pid);
    let model = keyboard_model(pid);
    let fallback = ZoneFallback::new();

    let (
        zone_count,
        zones,
        supports_per_key_rgb,
        direct_keys,
        supports_onboard,
        protocol_note,
    ) = {
        let dev = kb.device.lock();
        let zc = dev.zone_count().max(zone_count_for_product_id(pid));
        let zone_map = dev
            .get_zone_mapping()
            .cloned()
            .or_else(|| fallback.get_mapping(pid).cloned());
        let zones = if pid == product_ids::APEX_3 {
            (0..10)
                .map(|i| ZoneSummary {
                    index: i,
                    name: format!("Zone {}", i + 1),
                    position: format!("Column {}", i + 1),
                    led_count: 10,
                })
                .collect()
        } else if pid == product_ids::APEX_3_TKL {
            (0..8)
                .map(|i| ZoneSummary {
                    index: i,
                    name: format!("Zone {}", i + 1),
                    position: format!("Column {}", i + 1),
                    led_count: 11,
                })
                .collect()
        } else {
            zone_map.map_or_else(
                || {
                    (0..zc)
                        .map(|i| ZoneSummary {
                            index: i,
                            name: format!("Zone {}", i + 1),
                            position: "Custom".to_string(),
                            led_count: 10,
                        })
                        .collect()
                },
                |m| {
                    m.zones
                        .into_iter()
                        .map(|z| ZoneSummary {
                            index: z.index,
                            name: z.name,
                            position: z.position.to_string(),
                            led_count: z.led_count,
                        })
                        .collect()
                },
            )
        };
        let direct_keys = dev.direct_frame_keys().map(|s| s.to_vec()).unwrap_or_default();
        let per_key = !direct_keys.is_empty() || dev.supports_per_key_rgb();
        let onboard = dev.supports_onboard_profile() || caps.is_some_and(|c| c.profile_read);
        let note = match pid {
            product_ids::APEX_PRO_TKL_2023 => {
                "Hardware-confirmed on Windows (0x40 lighting, 38 61 actuation, OLED, keymap); Linux hidraw untested."
                    .to_string()
            }
            product_ids::APEX_PRO_2024 => {
                "Hardware-confirmed 0x3A lighting on Linux (ISO-DE, fw 4.16.8).".to_string()
            }
            product_ids::APEX_3 => {
                "[EXPERIMENTAL] 10-zone RGB & brightness (GG apex_3 spec, 00 0B / 00 0A).".to_string()
            }
            product_ids::APEX_3_TKL => {
                "[EXPERIMENTAL] 8-zone RGB & brightness (OpenRGB / GG apex_3_tkl spec).".to_string()
            }
            _ if model.is_some_and(|m| m.class == KeyboardClass::Apex7) => {
                "On-board profile read/write/deploy confirmed on Linux (Apex 7); RGB is [EXPERIMENTAL].".to_string()
            }
            _ => "[EXPERIMENTAL] Reverse-engineered / community protocol; test on your hardware.".to_string(),
        };
        (zc, zones, per_key, direct_keys, onboard, note)
    };

    let supports_actuation = pid == product_ids::APEX_PRO_TKL_2023 || caps.is_some_and(|c| !c.analog_keys.is_empty());
    let analog_keys = caps.map(|c| c.analog_keys.to_vec()).unwrap_or_default();
    let has_second_actuation = caps.is_some_and(|c| c.has_second_actuation);
    let supports_oled = caps.is_some_and(|c| c.oled == OledImage::RowMajor);
    let supports_live_keymap = pid == product_ids::APEX_PRO_TKL_2023;

    KeyboardCapabilitiesSummary {
        name: kb.name.clone(),
        product_id: pid,
        product_hex: format!("0x{pid:04X}"),
        form_factor: form_factor_for(pid).to_string(),
        zone_count,
        zones,
        supports_per_key_rgb,
        direct_frame_keys: direct_keys,
        supports_actuation,
        analog_keys,
        has_second_actuation,
        supports_oled,
        supports_live_keymap,
        supports_onboard_profile: supports_onboard,
        protocol_note,
    }
}

fn build_devices_payload(state: &GuiState) -> serde_json::Value {
    let kb = active_keyboard(state);
    let hs = active_headset(state);
    let ms = active_mouse(state);

    let kb_path = kb.as_ref().map(|k| k.info.path.clone()).unwrap_or_default();
    let hs_path = hs.as_ref().map(|h| h.info.path.clone()).unwrap_or_default();
    let ms_path = ms.as_ref().map(|m| m.info.path.clone()).unwrap_or_default();

    let mut devices = Vec::new();
    if let Some(manager) = state.manager.lock().as_ref() {
        for dtype in [DeviceType::Keyboard, DeviceType::Mouse, DeviceType::Headset] {
            for info in manager.devices_by_type(dtype) {
                let active = info.path == kb_path || info.path == hs_path || info.path == ms_path;
                devices.push(DeviceSummary {
                    name: info.name.to_string(),
                    device_type: info.device_type.to_string().to_lowercase(),
                    vendor_id: info.vendor_id,
                    product_id: info.product_id,
                    product_hex: format!("0x{:04X}", info.product_id),
                    interface_number: info.interface_number,
                    serial_number: info.serial_number.clone(),
                    path: info.path.clone(),
                    detect_only: is_detect_only(info.product_id),
                    active,
                });
            }
        }
    } else {
        if let Some(ref k) = kb {
            devices.push(DeviceSummary {
                name: k.name.clone(),
                device_type: "keyboard".to_string(),
                vendor_id: k.info.vendor_id,
                product_id: k.info.product_id,
                product_hex: format!("0x{:04X}", k.info.product_id),
                interface_number: k.info.interface_number,
                serial_number: k.info.serial_number.clone(),
                path: k.info.path.clone(),
                detect_only: false,
                active: true,
            });
        }
        if let Some(ref h) = hs {
            devices.push(DeviceSummary {
                name: h.name.clone(),
                device_type: "headset".to_string(),
                vendor_id: h.info.vendor_id,
                product_id: h.product_id,
                product_hex: format!("0x{:04X}", h.product_id),
                interface_number: h.info.interface_number,
                serial_number: h.info.serial_number.clone(),
                path: h.info.path.clone(),
                detect_only: false,
                active: true,
            });
        }
        if let Some(ref m) = ms {
            devices.push(DeviceSummary {
                name: m.name.clone(),
                device_type: "mouse".to_string(),
                vendor_id: m.info.vendor_id,
                product_id: m.product_id,
                product_hex: format!("0x{:04X}", m.product_id),
                interface_number: m.info.interface_number,
                serial_number: m.info.serial_number.clone(),
                path: m.info.path.clone(),
                detect_only: false,
                active: true,
            });
        }
    }

    serde_json::json!({
        "devices": devices,
        "keyboard": kb.as_ref().map(|k| keyboard_capabilities(k)),
        "headset": hs.as_ref().map(|h| serde_json::json!({
            "name": h.name,
            "product_id": h.product_id,
            "product_hex": format!("0x{:04X}", h.product_id),
        })),
        "mouse": ms.as_ref().map(|m| serde_json::json!({
            "name": m.name,
            "product_id": m.product_id,
            "product_hex": format!("0x{:04X}", m.product_id),
        })),
    })
}

async fn status(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let kb = active_keyboard(&state);
    let hs = active_headset(&state);
    let ms = active_mouse(&state);
    Json(serde_json::json!({
        "keyboard": kb.as_ref().map(|k| k.name.as_str()),
        "keyboard_pid": kb.as_ref().map(|k| k.info.product_id),
        "headset": hs.as_ref().map(|h| h.name.as_str()),
        "mouse": ms.as_ref().map(|m| m.name.as_str()),
    }))
    .into_response()
}

async fn list_devices(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    Json(build_devices_payload(&state)).into_response()
}

async fn rescan_devices(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    stop_animation(&state);
    // Drop open HID handles first so OS/hidapi can re-open cleanly without resource contention.
    *state.keyboard.lock() = None;
    *state.headset.lock() = None;
    *state.mouse.lock() = None;

    let res = tokio::task::spawn_blocking(move || -> Result<DeviceManager> {
        let mut mgr = DeviceManager::new()?;
        if let Ok(config) = Config::load() {
            mgr.set_device_override(config.device);
        }
        Ok(mgr)
    })
    .await;

    match res {
        Ok(Ok(mgr)) => {
            let kb = open_first_keyboard(&mgr).map(Arc::new);
            let hs = open_first_headset(&mgr).map(Arc::new);
            let ms = open_first_mouse(&mgr).map(Arc::new);
            *state.keyboard.lock() = kb;
            *state.headset.lock() = hs;
            *state.mouse.lock() = ms;
            *state.manager.lock() = Some(mgr);
            Json(build_devices_payload(&state)).into_response()
        }
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, format!("device rescan failed: {e}")),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("rescan task failed: {e}")),
    }
}

async fn select_device(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<SelectDeviceBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let info = {
        let guard = state.manager.lock();
        let Some(mgr) = guard.as_ref() else {
            return error_response(StatusCode::SERVICE_UNAVAILABLE, "device manager is unavailable");
        };
        let Some(found) = mgr.device_by_path(&body.path) else {
            return error_response(StatusCode::NOT_FOUND, "device path not found");
        };
        found.clone()
    };

    if is_detect_only(info.product_id) {
        return error_response(
            StatusCode::BAD_REQUEST,
            format!("{} is detect-only (no protocol known)", info.name),
        );
    }

    match info.device_type {
        DeviceType::Keyboard => {
            stop_animation(&state);
            *state.keyboard.lock() = None;
            let guard = state.manager.lock();
            if let Some(mgr) = guard.as_ref() {
                if let Some(kb) = open_keyboard_from_info(mgr, &info) {
                    *state.keyboard.lock() = Some(Arc::new(kb));
                } else {
                    return error_response(StatusCode::BAD_GATEWAY, format!("could not open {}", info.name));
                }
            }
        }
        DeviceType::Headset => {
            *state.headset.lock() = None;
            let guard = state.manager.lock();
            if let Some(mgr) = guard.as_ref() {
                if let Some(hs) = open_headset_from_info(mgr, &info) {
                    *state.headset.lock() = Some(Arc::new(hs));
                } else {
                    return error_response(StatusCode::BAD_GATEWAY, format!("could not open {}", info.name));
                }
            }
        }
        DeviceType::Mouse => {
            *state.mouse.lock() = None;
            let guard = state.manager.lock();
            if let Some(mgr) = guard.as_ref() {
                if let Some(ms) = open_mouse_from_info(mgr, &info) {
                    *state.mouse.lock() = Some(Arc::new(ms));
                } else {
                    return error_response(StatusCode::BAD_GATEWAY, format!("could not open {}", info.name));
                }
            }
        }
        DeviceType::Unknown => {
            return error_response(StatusCode::BAD_REQUEST, "cannot select unknown device type");
        }
    }

    Json(build_devices_payload(&state)).into_response()
}

async fn rgb_state(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let snapshot = state.rgb_state.lock().clone();
    Json(snapshot).into_response()
}

const NO_HEADSET: &str = "no headset is connected";

async fn headset_info(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(headset) = active_headset(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, NO_HEADSET);
    };
    let saved = match Config::load_async().await {
        Ok(config) => Some(config.headset),
        Err(e) => {
            warn!("could not read the saved headset settings: {e}");
            None
        }
    };
    Json(serde_json::json!({
        "name": headset.name,
        "product_id": headset.product_id,
        "capabilities": headset.capabilities,
        "saved": saved,
    }))
    .into_response()
}

async fn headset_status(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(headset) = active_headset(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, NO_HEADSET);
    };
    let outcome = tokio::task::spawn_blocking(move || headset.device.lock().status()).await;
    match outcome {
        Ok(Ok(status)) => Json(status).into_response(),
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("headset task failed: {e}")),
    }
}

async fn headset_sidetone(state: State<Arc<GuiState>>, headers: HeaderMap, body: Json<HeadsetBody>) -> Response {
    set_headset(state, headers, body, HeadsetSetting::Sidetone).await
}

async fn headset_mic_volume(state: State<Arc<GuiState>>, headers: HeaderMap, body: Json<HeadsetBody>) -> Response {
    set_headset(state, headers, body, HeadsetSetting::MicVolume).await
}

async fn headset_auto_off(state: State<Arc<GuiState>>, headers: HeaderMap, body: Json<HeadsetBody>) -> Response {
    set_headset(state, headers, body, HeadsetSetting::AutoOff).await
}

async fn set_headset(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<HeadsetBody>,
    setting: HeadsetSetting,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    if !setting.accepts(body.value) {
        return error_response(
            StatusCode::BAD_REQUEST,
            format!("{} is out of range (0-100)", body.value),
        );
    }
    let Some(headset) = active_headset(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, NO_HEADSET);
    };
    let outcome = tokio::task::spawn_blocking(move || -> std::result::Result<(), (StatusCode, String)> {
        let mut device = headset.device.lock();
        setting
            .apply(device.as_mut(), body.value)
            .map_err(|e| (StatusCode::BAD_GATEWAY, e.to_string()))?;
        let wanted = body.persist.then_some(body.value);
        let save = Config::load().and_then(|mut config| {
            let slot = setting.slot(&mut config.headset);
            if *slot == wanted {
                return Ok(());
            }
            *slot = wanted;
            config.save()
        });
        save.map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                format!("the headset took the value, but updating the saved value in config failed: {e}"),
            )
        })?;
        Ok(())
    })
    .await;
    match outcome {
        Ok(Ok(())) => Json(serde_json::json!({ "ok": true, "saved": body.persist })).into_response(),
        Ok(Err((status, message))) => error_response(status, message),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("headset task failed: {e}")),
    }
}

fn parse_color_str(text: &str) -> Option<Color> {
    Color::parse(text.trim())
}

fn format_hex(c: Color) -> String {
    format!("#{:02X}{:02X}{:02X}", c.r, c.g, c.b)
}

fn persist_keyboard_effect(state: &GuiState, info: &DeviceInfo, effect: Effect, brightness: u8) {
    if let Some(ref store) = state.state_store {
        let id = DeviceId::from(info);
        let _ = store.update_keyboard_effect(id.clone(), effect);
        let _ = store.update_keyboard_brightness(id, brightness);
    }
}

async fn color(State(state): State<Arc<GuiState>>, headers: HeaderMap, Json(body): Json<ColorBody>) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    match parse_color_str(&body.color) {
        Some(c) => {
            stop_animation(&state);
            let hex = format_hex(c);
            let kb_opt = active_keyboard(&state);
            let (brightness, info_opt) = {
                let mut snap = state.rgb_state.lock();
                snap.mode = "static".to_string();
                snap.color = hex.clone();
                if !snap.zone_colors.is_empty() {
                    snap.zone_colors.fill(hex);
                }
                (snap.brightness, kb_opt.as_ref().map(|k| k.info.clone()))
            };
            if let Some(ref kb) = kb_opt {
                let _ = run_lighting_on(kb.clone(), LightingOp::Brightness(brightness.min(100))).await;
            }
            let res = run_lighting(state.clone(), LightingOp::Color(c)).await;
            if res.status().is_success()
                && let Some(info) = info_opt
            {
                persist_keyboard_effect(&state, &info, Effect::Static { color: c }, brightness);
            }
            res
        }
        None => error_response(
            StatusCode::BAD_REQUEST,
            Error::Other(format!("Invalid color: {}", body.color)).to_string(),
        ),
    }
}

async fn brightness(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<BrightnessBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let level = body.level.min(100);
    state.rgb_state.lock().brightness = level;
    let info_opt = active_keyboard(&state).map(|k| k.info.clone());
    let res = run_lighting(state.clone(), LightingOp::Brightness(level)).await;
    if res.status().is_success()
        && let Some(info) = info_opt
        && let Some(ref store) = state.state_store
    {
        let _ = store.update_keyboard_brightness(DeviceId::from(&info), level);
    }
    res
}

async fn off(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    stop_animation(&state);
    let (brightness, info_opt) = {
        let mut snap = state.rgb_state.lock();
        snap.mode = "off".to_string();
        if !snap.zone_colors.is_empty() {
            snap.zone_colors.fill("#000000".to_string());
        }
        (snap.brightness, active_keyboard(&state).map(|k| k.info.clone()))
    };
    let res = run_lighting(state.clone(), LightingOp::Color(Color::BLACK)).await;
    if res.status().is_success()
        && let Some(info) = info_opt
    {
        persist_keyboard_effect(&state, &info, Effect::Off, brightness);
    }
    res
}

async fn rgb_zones(State(state): State<Arc<GuiState>>, headers: HeaderMap, Json(body): Json<ZonesBody>) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    if body.colors.is_empty() {
        return error_response(StatusCode::BAD_REQUEST, "at least one zone color is required");
    }
    let mut parsed = Vec::with_capacity(body.colors.len());
    for raw in &body.colors {
        let Some(c) = parse_color_str(raw) else {
            return error_response(StatusCode::BAD_REQUEST, format!("Invalid color: {raw}"));
        };
        parsed.push(c);
    }
    let Some(kb) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    stop_animation(&state);
    if let Some(level) = body.brightness {
        let clamped = level.min(100);
        state.rgb_state.lock().brightness = clamped;
        let _ = run_lighting_on(kb.clone(), LightingOp::Brightness(clamped)).await;
    }

    let zc = kb.device.lock().zone_count().max(zone_count_for_product_id(kb.info.product_id)).max(1);
    if let Some(last) = parsed.last().copied() {
        while parsed.len() < zc {
            parsed.push(last);
        }
    }
    let zone_hexes: Vec<String> = parsed.iter().copied().map(format_hex).collect();
    let brightness = {
        let mut snap = state.rgb_state.lock();
        snap.mode = "custom".to_string();
        snap.zone_colors = zone_hexes;
        snap.brightness
    };
    let info = kb.info.clone();
    let res = run_lighting_on(kb, LightingOp::ZoneColors(parsed.clone())).await;
    if res.status().is_success() {
        persist_keyboard_effect(&state, &info, Effect::Custom { colors: parsed }, brightness);
    }
    res
}

/// Map a USB HID usage code to its left-to-right vertical column zone index on Apex 3 (10 zones) or TKL (8 zones).
fn zone_index_for_hid(hid: u8, zone_count: usize) -> usize {
    if zone_count <= 1 {
        return 0;
    }
    let col_10 = match hid {
        // Zone 1 (0): Esc, `, 1, Tab, Caps, LShift, ISO-\, LCtrl
        0x29 | 0x35 | 0x1E | 0x2B | 0x39 | 0xE1 | 0x64 | 0xE0 => 0,
        // Zone 2 (1): F1-F2, 2-3, Q-E, A-D, Y-X, LWin, LAlt
        0x3A | 0x3B | 0x1F | 0x20 | 0x14 | 0x1A | 0x08 | 0x04 | 0x16 | 0x07 | 0x1D | 0x1B | 0xE3 | 0xE2 => 1,
        // Zone 3 (2): F3-F4, 4-6, R-T, F-G, C-B
        0x3C | 0x3D | 0x21 | 0x22 | 0x23 | 0x15 | 0x17 | 0x09 | 0x0A | 0x06 | 0x19 | 0x05 => 2,
        // Zone 4 (3): F5-F6, 7-8, Z-U, H-J, N-M, Space
        0x3E | 0x3F | 0x24 | 0x25 | 0x1C | 0x18 | 0x0B | 0x0D | 0x11 | 0x10 | 0x2C => 3,
        // Zone 5 (4): F7-F8, 9-0, I-O, K-L, comma, period, RAlt
        0x40 | 0x41 | 0x26 | 0x27 | 0x0C | 0x12 | 0x0E | 0x0F | 0x36 | 0x37 | 0xE6 => 4,
        // Zone 6 (5): F9-F10, minus, equal, P, [, semicolon, quote, slash, RWin, SS
        0x42 | 0x43 | 0x2D | 0x2E | 0x13 | 0x2F | 0x33 | 0x34 | 0x38 | 0xE7 | 0xF0 => 5,
        // Zone 7 (6): F11-F12, Bksp, ], \, #, Enter, RShift, Menu, RCtrl
        0x44 | 0x45 | 0x2A | 0x30 | 0x31 | 0x32 | 0x28 | 0xE5 | 0x65 | 0xE4 => 6,
        // Zone 8 (7): PrtSc-Pause, Ins-PgDn, Arrows
        0x46..=0x52 => 7,
        // Zone 9 (8): NumLock, Num/, Num7, Num8, Num4, Num5, Num1, Num2, Num0
        0x53 | 0x54 | 0x5F | 0x60 | 0x5C | 0x5D | 0x59 | 0x5A | 0x62 => 8,
        // Zone 10 (9): Num*, Num-, Num9, Num+, Num6, Num3, Num., NumEnter, Media
        _ => 9,
    };
    col_10.min(zone_count - 1)
}

async fn rgb_per_key(State(state): State<Arc<GuiState>>, headers: HeaderMap, Json(body): Json<PerKeyBody>) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    if body.keys.is_empty() {
        return error_response(StatusCode::BAD_REQUEST, "at least one key color is required");
    }
    let mut pairs = Vec::with_capacity(body.keys.len());
    for entry in &body.keys {
        let Some(c) = parse_color_str(&entry.color) else {
            return error_response(StatusCode::BAD_REQUEST, format!("Invalid color: {}", entry.color));
        };
        pairs.push((entry.hid, c));
    }
    let Some(kb) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    stop_animation(&state);
    if let Some(level) = body.brightness {
        state.rgb_state.lock().brightness = level.min(100);
    }
    let brightness_opt = Some(f32::from(state.rgb_state.lock().brightness) / 100.0);
    let runtime = tokio::runtime::Handle::current();
    let kb_clone = kb.clone();
    let outcome = tokio::task::spawn_blocking(move || -> Result<Vec<Color>> {
        let mut dev = kb_clone.device.lock();
        if dev.direct_frame_keys().is_some() {
            runtime.block_on(dev.stream_direct_frame(&pairs, brightness_opt))?;
            Ok(Vec::new())
        } else if dev.supports_per_key_rgb() {
            let addrs: Vec<(KeyAddress, Color)> = pairs
                .iter()
                .map(|&(hid, c)| (KeyAddress::new(hid), c))
                .collect();
            runtime.block_on(dev.set_key_colors_direct(&addrs))?;
            runtime.block_on(dev.apply())?;
            Ok(Vec::new())
        } else {
            // Zone-based keyboard (e.g. Apex 3 10-zone, Apex 3 TKL 8-zone): blend painted keys per zone.
            let zc = dev.zone_count().max(1);
            let mut accum = vec![(0u32, 0u32, 0u32, 0u32); zc];
            for &(hid, c) in &pairs {
                let idx = zone_index_for_hid(hid, zc);
                accum[idx].0 += u32::from(c.r);
                accum[idx].1 += u32::from(c.g);
                accum[idx].2 += u32::from(c.b);
                accum[idx].3 += 1;
            }
            let zone_colors: Vec<Color> = accum
                .into_iter()
                .map(|(r, g, b, n)| {
                    if n == 0 {
                        Color::BLACK
                    } else {
                        Color::new((r / n) as u8, (g / n) as u8, (b / n) as u8)
                    }
                })
                .collect();
            runtime.block_on(dev.set_zone_colors(&zone_colors))?;
            runtime.block_on(dev.apply())?;
            Ok(zone_colors)
        }
    })
    .await;

    match outcome {
        Ok(Ok(zone_colors)) => {
            let mut snap = state.rgb_state.lock();
            snap.mode = "custom".to_string();
            if !zone_colors.is_empty() {
                snap.zone_colors = zone_colors.into_iter().map(format_hex).collect();
            }
            Json(serde_json::json!({ "ok": true })).into_response()
        }
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("per-key task failed: {e}")),
    }
}

fn parse_direction(raw: Option<&str>) -> WaveDirection {
    match raw.unwrap_or("ltr") {
        "rtl" => WaveDirection::RightToLeft,
        "center_out" => WaveDirection::CenterOut,
        "out_center" => WaveDirection::OutCenter,
        _ => WaveDirection::LeftToRight,
    }
}

fn build_effect_from_body(body: &EffectBody) -> std::result::Result<(Effect, String, String, Vec<String>), String> {
    let primary = match body.color.as_deref() {
        Some(raw) => parse_color_str(raw).ok_or_else(|| format!("Invalid color: {raw}"))?,
        None => Color::ORANGE,
    };
    let secondary = match body.color2.as_deref() {
        Some(raw) => parse_color_str(raw).ok_or_else(|| format!("Invalid color2: {raw}"))?,
        None => Color::CYAN,
    };
    let palette: Vec<Color> = match &body.colors {
        Some(list) if !list.is_empty() => {
            let mut parsed = Vec::with_capacity(list.len());
            for raw in list {
                parsed.push(parse_color_str(raw).ok_or_else(|| format!("Invalid palette color: {raw}"))?);
            }
            parsed
        }
        _ => Color::RAINBOW_COLORS.to_vec(),
    };
    let speed = body.speed.unwrap_or(1.0).clamp(0.1, 5.0);
    let direction = parse_direction(body.direction.as_deref());

    let effect = match body.effect.to_ascii_lowercase().as_str() {
        "static" => Effect::Static { color: primary },
        "breathing" => Effect::Breathing { color: primary, speed },
        "spectrum" => Effect::Spectrum { speed },
        "wave" => Effect::Wave {
            colors: palette.clone(),
            speed,
            direction,
        },
        "gradient" => Effect::Gradient {
            start: primary,
            end: secondary,
        },
        "off" => Effect::Off,
        other => return Err(format!("Unsupported effect: {other}")),
    };
    let palette_hexes = palette.into_iter().map(format_hex).collect();
    Ok((effect, format_hex(primary), format_hex(secondary), palette_hexes))
}

fn spawn_effect_loop(state: &Arc<GuiState>, kb: Arc<KeyboardHandle>, effect: Effect, brightness: u8) {
    let gen = stop_animation(state);
    state.rgb_state.lock().running = true;

    let zone_count = kb.device.lock().zone_count().max(zone_count_for_product_id(kb.info.product_id)).max(1);
    let direct_keys = kb.device.lock().direct_frame_keys();
    let brightness_f32 = f32::from(brightness.min(100)) / 100.0;
    let state_weak = Arc::downgrade(state);
    let anim_gen = state.anim_gen.clone();

    let handle = tokio::spawn(async move {
        let mut controller = RgbController::new(zone_count);
        controller.set_effect(effect);
        // Hardware-brightness keyboards (Apex 3 / Apex 3 TKL) scale via `00 0A 00`; avoid double dimming in software.
        controller.set_brightness(if direct_keys.is_some() { brightness_f32 } else { 1.0 });

        if direct_keys.is_none() {
            let kb_b = kb.clone();
            let _ = tokio::task::spawn_blocking(move || {
                let runtime = tokio::runtime::Handle::current();
                let mut dev = kb_b.device.lock();
                let _ = runtime.block_on(dev.set_brightness(brightness.min(100)));
            })
            .await;
        }

        let interval_dur = if direct_keys.is_some() {
            DIRECT_FRAME_INTERVAL
        } else {
            ZONE_ANIM_INTERVAL
        };
        let mut ticks = tokio::time::interval(interval_dur);
        ticks.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        let mut last_zone_colors: Option<Vec<Color>> = None;
        let mut err_streak = 0u8;

        loop {
            ticks.tick().await;
            if anim_gen.load(Ordering::SeqCst) != gen {
                break;
            }
            let current_brightness = state_weak
                .upgrade()
                .map_or(brightness, |s| s.rgb_state.lock().brightness)
                .min(100);
            let b_f32 = f32::from(current_brightness) / 100.0;
            if direct_keys.is_some() {
                controller.set_brightness(b_f32);
            }

            let kb_tick = kb.clone();
            let result = if let Some(keys) = direct_keys {
                let frame = controller.compute_key_colors(keys);
                let ok = tokio::task::spawn_blocking(move || {
                    let runtime = tokio::runtime::Handle::current();
                    let mut dev = kb_tick.device.lock();
                    runtime.block_on(dev.stream_direct_frame(&frame, Some(b_f32)))
                })
                .await;
                matches!(ok, Ok(Ok(())))
            } else {
                let zone_colors = controller.compute_colors().to_vec();
                if let Some(s) = state_weak.upgrade() {
                    s.rgb_state.lock().zone_colors = zone_colors.iter().copied().map(format_hex).collect();
                }
                if last_zone_colors.as_ref() == Some(&zone_colors) {
                    continue;
                }
                let sent_colors = zone_colors.clone();
                let ok = tokio::task::spawn_blocking(move || {
                    let runtime = tokio::runtime::Handle::current();
                    let mut dev = kb_tick.device.lock();
                    runtime.block_on(dev.set_zone_colors(&sent_colors))
                })
                .await;
                if matches!(ok, Ok(Ok(()))) {
                    last_zone_colors = Some(zone_colors);
                    true
                } else {
                    false
                }
            };

            if result {
                err_streak = 0;
            } else {
                err_streak = err_streak.saturating_add(1);
                if err_streak >= 3 {
                    break;
                }
            }
        }
    });

    *state.anim_abort.lock() = Some(handle.abort_handle());
}

async fn apply_effect_internal(
    state: &Arc<GuiState>,
    kb: Arc<KeyboardHandle>,
    effect: Effect,
    brightness: u8,
) -> Response {
    let clamped = brightness.min(100);
    state.rgb_state.lock().brightness = clamped;

    match &effect {
        Effect::Static { color } => {
            stop_animation(state);
            let hex = format_hex(*color);
            {
                let mut snap = state.rgb_state.lock();
                snap.mode = "static".to_string();
                snap.color = hex.clone();
                if !snap.zone_colors.is_empty() {
                    snap.zone_colors.fill(hex);
                }
            }
            let _ = run_lighting_on(kb.clone(), LightingOp::Brightness(clamped)).await;
            let res = run_lighting_on(kb.clone(), LightingOp::Color(*color)).await;
            if res.status().is_success() {
                persist_keyboard_effect(state, &kb.info, effect, clamped);
            }
            res
        }
        Effect::Off => {
            stop_animation(state);
            {
                let mut snap = state.rgb_state.lock();
                snap.mode = "off".to_string();
                if !snap.zone_colors.is_empty() {
                    snap.zone_colors.fill("#000000".to_string());
                }
            }
            let res = run_lighting_on(kb.clone(), LightingOp::Color(Color::BLACK)).await;
            if res.status().is_success() {
                persist_keyboard_effect(state, &kb.info, effect, clamped);
            }
            res
        }
        Effect::Gradient { start, end } => {
            stop_animation(state);
            let zc = kb.device.lock().zone_count().max(zone_count_for_product_id(kb.info.product_id)).max(1);
            let has_direct = kb.device.lock().direct_frame_keys();
            let mut controller = RgbController::new(zc);
            controller.set_effect(effect.clone());
            controller.set_brightness(if has_direct.is_some() { f32::from(clamped) / 100.0 } else { 1.0 });

            if let Some(keys) = has_direct {
                let frame = controller.compute_key_colors(keys);
                let kb_c = kb.clone();
                let runtime = tokio::runtime::Handle::current();
                let out = tokio::task::spawn_blocking(move || {
                    let mut dev = kb_c.device.lock();
                    runtime.block_on(dev.stream_direct_frame(&frame, Some(f32::from(clamped) / 100.0)))
                })
                .await;
                if !matches!(out, Ok(Ok(()))) {
                    return error_response(StatusCode::BAD_GATEWAY, "failed to apply gradient frame");
                }
            } else {
                let colors = controller.compute_colors().to_vec();
                state.rgb_state.lock().zone_colors = colors.iter().copied().map(format_hex).collect();
                let _ = run_lighting_on(kb.clone(), LightingOp::Brightness(clamped)).await;
                let res = run_lighting_on(kb.clone(), LightingOp::ZoneColors(colors)).await;
                if !res.status().is_success() {
                    return res;
                }
            }
            {
                let mut snap = state.rgb_state.lock();
                snap.mode = "gradient".to_string();
                snap.color = format_hex(*start);
                snap.color2 = format_hex(*end);
            }
            persist_keyboard_effect(state, &kb.info, effect, clamped);
            Json(serde_json::json!({ "ok": true })).into_response()
        }
        Effect::Custom { colors } => {
            stop_animation(state);
            state.rgb_state.lock().mode = "custom".to_string();
            state.rgb_state.lock().zone_colors = colors.iter().copied().map(format_hex).collect();
            let _ = run_lighting_on(kb.clone(), LightingOp::Brightness(clamped)).await;
            let res = run_lighting_on(kb.clone(), LightingOp::ZoneColors(colors.clone())).await;
            if res.status().is_success() {
                persist_keyboard_effect(state, &kb.info, effect, clamped);
            }
            res
        }
        Effect::Breathing { .. } | Effect::Spectrum { .. } | Effect::Wave { .. } | Effect::Reactive { .. } => {
            let mode_name = match effect {
                Effect::Breathing { .. } => "breathing",
                Effect::Spectrum { .. } => "spectrum",
                Effect::Wave { .. } => "wave",
                _ => "reactive",
            };
            state.rgb_state.lock().mode = mode_name.to_string();
            persist_keyboard_effect(state, &kb.info, effect.clone(), clamped);
            spawn_effect_loop(state, kb, effect, clamped);
            Json(serde_json::json!({ "ok": true, "running": true })).into_response()
        }
    }
}

async fn rgb_effect(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<EffectBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(kb) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    let (effect, primary_hex, secondary_hex, palette_hexes) = match build_effect_from_body(&body) {
        Ok(v) => v,
        Err(msg) => return error_response(StatusCode::BAD_REQUEST, msg),
    };
    let brightness = body.brightness.unwrap_or_else(|| state.rgb_state.lock().brightness).min(100);
    {
        let mut snap = state.rgb_state.lock();
        snap.color = primary_hex;
        snap.color2 = secondary_hex;
        snap.colors = palette_hexes;
        snap.speed = body.speed.unwrap_or(1.0).clamp(0.1, 5.0);
        snap.direction = body.direction.clone().unwrap_or_else(|| "ltr".to_string());
    }
    apply_effect_internal(&state, kb, effect, brightness).await
}

fn lerp_rgb(a: Color, b: Color, t: f32) -> Color {
    let f = t.clamp(0.0, 1.0);
    let mix = |x: u8, y: u8| -> u8 {
        let xf = f32::from(x);
        let yf = f32::from(y);
        (xf + (yf - xf) * f).round().clamp(0.0, 255.0) as u8
    };
    Color::new(mix(a.r, b.r), mix(a.g, b.g), mix(a.b, b.b))
}

fn clean_zone_order(raw: Option<&[usize]>, zone_count: usize, direction: &str) -> Vec<usize> {
    if zone_count == 0 {
        return Vec::new();
    }
    if direction == "custom"
        && let Some(list) = raw
    {
        let mut seen = vec![false; zone_count];
        let mut out = Vec::with_capacity(zone_count);
        for &idx in list {
            if idx < zone_count && !seen[idx] {
                seen[idx] = true;
                out.push(idx);
            }
        }
        if !out.is_empty() {
            return out;
        }
    }
    if direction == "rtl" {
        (0..zone_count).rev().collect()
    } else {
        (0..zone_count).collect()
    }
}

fn evaluate_pattern_colors(
    zone_count: usize,
    elapsed_secs: f32,
    behavior: &str,
    direction: &str,
    order: Option<&[usize]>,
    palette: &[Color],
    bg: Color,
    smooth: bool,
    speed: f32,
    width: usize,
) -> Vec<Color> {
    let n = zone_count.max(1);
    let pal = if palette.is_empty() { &[Color::ORANGE][..] } else { palette };
    let slots = clean_zone_order(order, n, direction);
    let slot_len = slots.len().max(1);
    let mut slot_pos = vec![None; n];
    for (k, &z) in slots.iter().enumerate() {
        slot_pos[z] = Some(k);
    }

    let w_usize = width.clamp(1, 5);
    let w = w_usize as f32;
    let spd = speed.clamp(0.1, 5.0);
    let mut out = vec![bg; n];

    for (z, out_col) in out.iter_mut().enumerate() {
        let Some(k) = slot_pos[z] else {
            continue;
        };
        let pos = match direction {
            "center_out" => {
                let mid = (n.saturating_sub(1)) as f32 * 0.5;
                if mid <= 0.0 { 0.0 } else { ((z as f32) - mid).abs() / mid }
            }
            "out_center" => {
                let mid = (n.saturating_sub(1)) as f32 * 0.5;
                if mid <= 0.0 { 0.0 } else { 1.0 - ((z as f32) - mid).abs() / mid }
            }
            _ => {
                if slot_len <= 1 {
                    0.0
                } else {
                    k as f32 / (slot_len - 1) as f32
                }
            }
        };

        let c = match behavior {
            "scanner" => {
                let prog = (elapsed_secs * spd * 1.1).rem_euclid(2.0);
                let head_norm = if prog <= 1.0 { prog } else { 2.0 - prog };
                let head_idx = if direction == "bounce" {
                    head_norm * (slot_len.saturating_sub(1)) as f32
                } else {
                    (elapsed_secs * spd * slot_len as f32).rem_euclid(slot_len as f32)
                };
                let mut dist = (k as f32 - head_idx).abs();
                if direction != "bounce" && slot_len > 1 {
                    dist = dist.min(slot_len as f32 - dist);
                }
                let raw_i = if smooth {
                    (1.0 - dist / w).clamp(0.0, 1.0).powf(1.8)
                } else if dist <= (w - 0.5) * 0.5 {
                    1.0
                } else {
                    0.0
                };
                let cycle = ((elapsed_secs * spd * 0.55) as usize) % pal.len();
                lerp_rgb(bg, pal[cycle], raw_i)
            }
            "chase" => {
                let step = (elapsed_secs * spd * 3.5).rem_euclid(slot_len as f32);
                let mut dist = if direction == "bounce" {
                    let p = (elapsed_secs * spd * 1.2).rem_euclid(2.0);
                    let hn = if p <= 1.0 { p } else { 2.0 - p };
                    (k as f32 - hn * (slot_len.saturating_sub(1)) as f32).abs()
                } else {
                    (k as f32 - step).rem_euclid(slot_len as f32)
                };
                if dist > (slot_len as f32) * 0.5 && direction != "bounce" {
                    dist = slot_len as f32 - dist;
                }
                let idx = (k + (elapsed_secs * spd) as usize) % pal.len();
                if smooth {
                    let amt = (1.0 - dist / w).clamp(0.0, 1.0).powf(1.8);
                    lerp_rgb(bg, pal[idx], amt)
                } else if dist < w * 0.5 {
                    pal[idx]
                } else {
                    bg
                }
            }
            "pulse" => {
                let raw = (elapsed_secs * spd * 2.4 + pos * w * 0.4).sin() * 0.5 + 0.5;
                let amt = if smooth { raw.powf(1.8) } else if raw >= 0.5 { 1.0 } else { 0.0 };
                let cycle = ((elapsed_secs * spd * 0.38) as usize) % pal.len();
                lerp_rgb(bg, pal[cycle], amt)
            }
            "step" => {
                let tick = elapsed_secs * spd * 2.2;
                let step_i = tick.floor() as usize;
                let frac = if smooth { tick.fract() } else { 0.0 };
                let c_cur = pal[(k + step_i) % pal.len()];
                let c_nxt = pal[(k + step_i + 1) % pal.len()];
                lerp_rgb(c_cur, c_nxt, frac)
            }
            "alternate" => {
                let grp = (k / w_usize) % 2;
                let tick = elapsed_secs * spd * 2.4;
                let flip = (tick.floor() as usize + grp) % 2;
                let c_a = pal[0];
                let c_b = if pal.len() > 1 { pal[1] } else { bg };
                if smooth {
                    let s = (tick * std::f32::consts::PI).sin().abs();
                    lerp_rgb(if flip == 0 { c_a } else { c_b }, if flip == 0 { c_b } else { c_a }, 1.0 - s)
                } else if flip == 0 {
                    c_a
                } else {
                    c_b
                }
            }
            "sparkle" => {
                let period = 0.7 / spd;
                let slot_t = elapsed_secs / period + ((k as f32) * 0.618_034);
                let bucket = slot_t.floor() as usize;
                let frac = slot_t.fract();
                let hash = ((k.wrapping_mul(37) + bucket.wrapping_mul(17)) % 100) as f32;
                let threshold = (w * 16.0).min(85.0);
                if hash < threshold {
                    let env = if smooth { (frac * std::f32::consts::PI).sin().powf(1.6) } else { 1.0 };
                    lerp_rgb(bg, pal[(k + bucket) % pal.len()], env)
                } else {
                    bg
                }
            }
            _ => {
                // Default "wave": multi-color flowing wave across chosen order & direction.
                let phase = if direction == "bounce" {
                    let p = (elapsed_secs * spd * 0.6 + pos).rem_euclid(2.0);
                    if p <= 1.0 { p } else { 2.0 - p }
                } else {
                    (elapsed_secs * spd * 0.45 + pos).rem_euclid(1.0)
                };
                let scaled = phase * pal.len() as f32;
                let idx = (scaled.floor() as usize) % pal.len();
                let next = (idx + 1) % pal.len();
                let f = if smooth { scaled.fract() } else { 0.0 };
                lerp_rgb(pal[idx], pal[next], f)
            }
        };
        *out_col = c;
    }
    out
}

fn spawn_pattern_loop(
    state: &Arc<GuiState>,
    kb: Arc<KeyboardHandle>,
    behavior: String,
    direction: String,
    order: Option<Vec<usize>>,
    palette: Vec<Color>,
    bg: Color,
    smooth: bool,
    speed: f32,
    width: usize,
    brightness: u8,
) {
    let gen = stop_animation(state);
    state.rgb_state.lock().running = true;

    let zone_count = kb.device.lock().zone_count().max(zone_count_for_product_id(kb.info.product_id)).max(1);
    let direct_keys = kb.device.lock().direct_frame_keys();
    let state_weak = Arc::downgrade(state);
    let anim_gen = state.anim_gen.clone();

    let handle = tokio::spawn(async move {
        if direct_keys.is_none() {
            let kb_b = kb.clone();
            let _ = tokio::task::spawn_blocking(move || {
                let runtime = tokio::runtime::Handle::current();
                let mut dev = kb_b.device.lock();
                let _ = runtime.block_on(dev.set_brightness(brightness.min(100)));
            })
            .await;
        }
        let started = std::time::Instant::now();
        let interval_dur = if direct_keys.is_some() {
            DIRECT_FRAME_INTERVAL
        } else {
            ZONE_ANIM_INTERVAL
        };
        let mut ticks = tokio::time::interval(interval_dur);
        ticks.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        let mut last_zone_colors: Option<Vec<Color>> = None;
        let mut err_streak = 0u8;

        loop {
            ticks.tick().await;
            if anim_gen.load(Ordering::SeqCst) != gen {
                break;
            }
            let elapsed = started.elapsed().as_secs_f32();
            let zone_colors = evaluate_pattern_colors(
                zone_count,
                elapsed,
                &behavior,
                &direction,
                order.as_deref(),
                &palette,
                bg,
                smooth,
                speed,
                width,
            );
            if let Some(s) = state_weak.upgrade() {
                s.rgb_state.lock().zone_colors = zone_colors.iter().copied().map(format_hex).collect();
            }

            let kb_tick = kb.clone();
            let current_b = state_weak
                .upgrade()
                .map_or(brightness, |s| s.rgb_state.lock().brightness)
                .min(100);
            let ok = if let Some(keys) = direct_keys {
                let frame: Vec<(u8, Color)> = keys
                    .iter()
                    .map(|&hid| (hid, zone_colors[zone_index_for_hid(hid, zone_count)]))
                    .collect();
                let b_f32 = f32::from(current_b) / 100.0;
                let res = tokio::task::spawn_blocking(move || {
                    let runtime = tokio::runtime::Handle::current();
                    let mut dev = kb_tick.device.lock();
                    runtime.block_on(dev.stream_direct_frame(&frame, Some(b_f32)))
                })
                .await;
                matches!(res, Ok(Ok(())))
            } else {
                if last_zone_colors.as_ref() == Some(&zone_colors) {
                    continue;
                }
                let sent_colors = zone_colors.clone();
                let res = tokio::task::spawn_blocking(move || {
                    let runtime = tokio::runtime::Handle::current();
                    let mut dev = kb_tick.device.lock();
                    runtime.block_on(dev.set_zone_colors(&sent_colors))
                })
                .await;
                if matches!(res, Ok(Ok(()))) {
                    last_zone_colors = Some(zone_colors);
                    true
                } else {
                    false
                }
            };
            if ok {
                err_streak = 0;
            } else {
                err_streak = err_streak.saturating_add(1);
                if err_streak >= 3 {
                    break;
                }
            }
        }
    });
    *state.anim_abort.lock() = Some(handle.abort_handle());
}

async fn rgb_pattern(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<PatternBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(kb) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    let palette: Vec<Color> = match &body.colors {
        Some(list) if !list.is_empty() => {
            let mut parsed = Vec::with_capacity(list.len());
            for raw in list {
                let Some(c) = parse_color_str(raw) else {
                    return error_response(StatusCode::BAD_REQUEST, format!("Invalid color: {raw}"));
                };
                parsed.push(c);
            }
            parsed
        }
        _ => Color::RAINBOW_COLORS.to_vec(),
    };
    let bg = match body.bg_color.as_deref() {
        Some(raw) => match parse_color_str(raw) {
            Some(c) => c,
            None => return error_response(StatusCode::BAD_REQUEST, format!("Invalid bg_color: {raw}")),
        },
        None => Color::BLACK,
    };
    let behavior = body.behavior.to_ascii_lowercase();
    let direction = body.direction.clone().unwrap_or_else(|| "ltr".to_string());
    let smooth = body.transition.as_deref() != Some("sharp");
    let speed = body.speed.unwrap_or(1.0).clamp(0.1, 5.0);
    let width = body.width.unwrap_or(2).clamp(1, 5);
    let brightness = body.brightness.unwrap_or_else(|| state.rgb_state.lock().brightness).min(100);

    {
        let mut snap = state.rgb_state.lock();
        snap.mode = "pattern".to_string();
        snap.brightness = brightness;
        snap.colors = palette.iter().copied().map(format_hex).collect();
        snap.speed = speed;
        snap.direction = direction.clone();
    }
    spawn_pattern_loop(
        &state,
        kb,
        behavior,
        direction,
        body.order,
        palette,
        bg,
        smooth,
        speed,
        width,
        brightness,
    );
    Json(serde_json::json!({ "ok": true, "running": true })).into_response()
}

async fn rgb_release(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(kb) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    stop_animation(&state);
    let outcome = tokio::task::spawn_blocking(move || {
        let mut dev = kb.device.lock();
        dev.send_display_command(Apex2022DisplayCommand::ClearDirect)
    })
    .await;
    match outcome {
        Ok(Ok(())) => Json(serde_json::json!({ "ok": true })).into_response(),
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("release task failed: {e}")),
    }
}

async fn run_lighting_on(keyboard: Arc<KeyboardHandle>, op: LightingOp) -> Response {
    let runtime = tokio::runtime::Handle::current();
    let outcome = tokio::task::spawn_blocking(move || -> Result<()> {
        let mut device = keyboard.device.lock();
        runtime.block_on(op.apply(device.as_mut()))
    })
    .await;
    match outcome {
        Ok(Ok(())) => Json(serde_json::json!({ "ok": true })).into_response(),
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("lighting task failed: {e}")),
    }
}

async fn run_lighting(state: Arc<GuiState>, op: LightingOp) -> Response {
    let Some(keyboard) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    run_lighting_on(keyboard, op).await
}

async fn send_analog(state: Arc<GuiState>, setting: AnalogSetting) -> Response {
    let Some(kb) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    let outcome = tokio::task::spawn_blocking(move || -> Result<Option<Vec<u8>>> {
        let mut dev = kb.device.lock();
        if dev.info().product_id == product_ids::APEX_PRO_TKL_2023 {
            dev.send_analog_setting(&setting)
        } else if let AnalogSetting::Actuation {
            layer: HallLayer::Primary,
            tenths_mm: Some(val),
        } = setting
        {
            dev.set_actuation_point(val)?;
            Ok(None)
        } else {
            Err(Error::InvalidConfig(
                "this actuation setting is only supported on the wired Apex Pro TKL 2023 (0x1628)".to_string(),
            ))
        }
    })
    .await;

    match outcome {
        Ok(Ok(reply)) => Json(serde_json::json!({ "ok": true, "reply": reply })).into_response(),
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("actuation task failed: {e}")),
    }
}

async fn actuation_set(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<ActuationSetBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    if !(0.1..=4.0).contains(&body.mm) {
        return error_response(StatusCode::BAD_REQUEST, "actuation must be between 0.1 and 4.0 mm");
    }
    let layer = if body.second { HallLayer::Second } else { HallLayer::Primary };
    let tenths_mm = Some((body.mm * 10.0).round() as u8);
    send_analog(state, AnalogSetting::Actuation { layer, tenths_mm }).await
}

async fn actuation_set_keys(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<ActuationKeysBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    if body.keys.is_empty() {
        return error_response(StatusCode::BAD_REQUEST, "no keys specified");
    }
    let mut changes = Vec::with_capacity(body.keys.len());
    for entry in &body.keys {
        if !(0.1..=4.0).contains(&entry.mm) {
            return error_response(StatusCode::BAD_REQUEST, "actuation must be between 0.1 and 4.0 mm");
        }
        changes.push((entry.hid, (entry.mm * 10.0).round() as u8));
    }
    let layer = if body.second { HallLayer::Second } else { HallLayer::Primary };
    let setting = match key_actuation_setting(layer, &changes) {
        Ok(s) => s,
        Err(e) => return error_response(StatusCode::BAD_REQUEST, e.to_string()),
    };
    send_analog(state, setting).await
}

async fn actuation_clear_second(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    send_analog(
        state,
        AnalogSetting::Actuation {
            layer: HallLayer::Second,
            tenths_mm: None,
        },
    )
    .await
}

async fn actuation_release_mode(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<ReleaseModeBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    send_analog(state, AnalogSetting::ReleaseMode(body.mode)).await
}

async fn actuation_rapid_trigger(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<RapidTriggerBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    send_analog(state, AnalogSetting::RapidTriggerSensitivity(body.sensitivity)).await
}

async fn actuation_rapid_tap(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<RapidTapBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    if let Some(pair_inputs) = body.pairs {
        let pairs: Vec<RapidTapPair> = pair_inputs
            .into_iter()
            .map(|p| RapidTapPair {
                hid_1: p.hid_1,
                hid_2: p.hid_2,
                mode: p.mode,
                report_both: p.report_both,
            })
            .collect();
        let Some(kb) = active_keyboard(&state) else {
            return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
        };
        let enabled = body.enabled;
        let outcome = tokio::task::spawn_blocking(move || -> Result<()> {
            let mut dev = kb.device.lock();
            dev.send_analog_setting(&AnalogSetting::RapidTap(enabled))?;
            dev.send_analog_setting(&AnalogSetting::RapidTapPairs(pairs))?;
            Ok(())
        })
        .await;
        return match outcome {
            Ok(Ok(())) => Json(serde_json::json!({ "ok": true })).into_response(),
            Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
            Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("rapid-tap task failed: {e}")),
        };
    }
    send_analog(state, AnalogSetting::RapidTap(body.enabled)).await
}

async fn oled_frame(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<OledFrameBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let frame: [u8; 640] = match body.bytes.try_into() {
        Ok(arr) => arr,
        Err(_) => return error_response(StatusCode::BAD_REQUEST, "OLED frame must be exactly 640 bytes (128x40)"),
    };
    let Some(kb) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    let onboard = body.onboard;
    let outcome = tokio::task::spawn_blocking(move || {
        let mut dev = kb.device.lock();
        let cmd = if onboard {
            Apex2022DisplayCommand::OnboardImage(&frame)
        } else {
            Apex2022DisplayCommand::Oled(&frame)
        };
        dev.send_display_command(cmd)
    })
    .await;
    match outcome {
        Ok(Ok(())) => Json(serde_json::json!({ "ok": true })).into_response(),
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("oled task failed: {e}")),
    }
}

async fn oled_reset(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(kb) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    let outcome = tokio::task::spawn_blocking(move || {
        let mut dev = kb.device.lock();
        dev.send_display_command(Apex2022DisplayCommand::OledReset)
    })
    .await;
    match outcome {
        Ok(Ok(())) => Json(serde_json::json!({ "ok": true })).into_response(),
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("oled reset failed: {e}")),
    }
}

fn parse_mapping_layer(raw: &str) -> Option<MappingLayer> {
    match raw.to_ascii_lowercase().as_str() {
        "base" => Some(MappingLayer::Base),
        "meta" => Some(MappingLayer::Meta),
        "second" => Some(MappingLayer::Second),
        _ => None,
    }
}

async fn keymap_read(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Query(query): Query<KeymapQuery>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(layer) = parse_mapping_layer(&query.layer) else {
        return error_response(StatusCode::BAD_REQUEST, "layer must be base, meta, or second");
    };
    let Some(kb) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    let outcome = tokio::task::spawn_blocking(move || kb.device.lock().read_key_mappings(layer)).await;
    match outcome {
        Ok(Ok(bindings)) => {
            let entries: Vec<serde_json::Value> = bindings
                .into_iter()
                .map(|(hid, function, codes)| {
                    serde_json::json!({
                        "hid": hid,
                        "function": function,
                        "codes": codes,
                        "action": KeyAction::from_bytes(function, codes).to_string(),
                    })
                })
                .collect();
            Json(serde_json::json!({ "layer": query.layer, "bindings": entries })).into_response()
        }
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("keymap read failed: {e}")),
    }
}

async fn keymap_set(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<KeymapSetBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(layer) = parse_mapping_layer(&body.layer) else {
        return error_response(StatusCode::BAD_REQUEST, "layer must be base, meta, or second");
    };
    let mut changes: Vec<KeyBinding> = Vec::with_capacity(body.changes.len());
    for item in &body.changes {
        let action = match KeyAction::parse(&item.action) {
            Ok(a) => a,
            Err(e) => return error_response(StatusCode::BAD_REQUEST, e.to_string()),
        };
        if matches!(action, KeyAction::Macro(_) | KeyAction::External(_)) {
            return error_response(
                StatusCode::BAD_REQUEST,
                "macro and external live bindings are not supported by keymap set",
            );
        }
        let (function, codes) = action.to_bytes();
        changes.push((item.hid, function, codes));
    }
    let Some(kb) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    let outcome = tokio::task::spawn_blocking(move || kb.device.lock().set_key_mappings(layer, &changes)).await;
    match outcome {
        Ok(Ok(())) => Json(serde_json::json!({ "ok": true })).into_response(),
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("keymap set failed: {e}")),
    }
}

async fn keymap_reset(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<KeymapResetBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(layer) = parse_mapping_layer(&body.layer) else {
        return error_response(StatusCode::BAD_REQUEST, "layer must be base, meta, or second");
    };
    let Some(kb) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    let outcome = tokio::task::spawn_blocking(move || kb.device.lock().reset_key_mappings(layer)).await;
    match outcome {
        Ok(Ok(())) => Json(serde_json::json!({ "ok": true })).into_response(),
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("keymap reset failed: {e}")),
    }
}

async fn keymap_meta_key(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<MetaKeyBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(kb) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    let outcome = tokio::task::spawn_blocking(move || kb.device.lock().meta_key(body.hid)).await;
    match outcome {
        Ok(Ok(())) => Json(serde_json::json!({ "ok": true })).into_response(),
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("meta key failed: {e}")),
    }
}

async fn device_info(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(kb) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    let outcome = tokio::task::spawn_blocking(move || {
        let mut dev = kb.device.lock();
        let firmware = dev.firmware_version().ok().flatten();
        let layout = dev.device_layout().ok();
        let region = dev.device_region().ok();
        (firmware, layout, region)
    })
    .await;
    match outcome {
        Ok((firmware, layout, region)) => Json(serde_json::json!({
            "firmware": firmware,
            "layout": layout,
            "region": region,
        }))
        .into_response(),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("device info failed: {e}")),
    }
}

async fn remap_get(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    match Config::load_async().await {
        Ok(config) => Json(serde_json::json!({
            "device": config.remap.device,
            "bindings": config.remap.bindings,
            "feature_compiled": cfg!(feature = "remap"),
        }))
        .into_response(),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

async fn remap_save(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<RemapBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let outcome = tokio::task::spawn_blocking(move || -> std::result::Result<(), (StatusCode, String)> {
        let mut config = Config::load().map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
        config.remap.device = body
            .device
            .map(|d| d.trim().to_string())
            .filter(|d| !d.is_empty())
            .map(ProductIdSetting::Hex);
        config.remap.bindings = body.bindings;
        config
            .remap
            .validate()
            .map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?;
        config
            .save()
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
        Ok(())
    })
    .await;

    match outcome {
        Ok(Ok(())) => Json(serde_json::json!({ "ok": true })).into_response(),
        Ok(Err((status, msg))) => error_response(status, msg),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("remap save failed: {e}")),
    }
}

async fn profiles_list(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let default_profile = Config::load_async().await.ok().and_then(|c| c.default_profile);
    match ProfileManager::new().await {
        Ok(pm) => {
            let mut items: Vec<&Profile> = pm.all().values().collect();
            items.sort_by(|a, b| a.name.cmp(&b.name));
            Json(serde_json::json!({
                "default_profile": default_profile,
                "profiles": items,
            }))
            .into_response()
        }
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

async fn profiles_save(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<ProfileSaveBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let name = body.name.trim().to_string();
    if name.is_empty() {
        return error_response(StatusCode::BAD_REQUEST, "profile name cannot be empty");
    }
    let snap = state.rgb_state.lock().clone();
    let effect = effect_from_snapshot(&snap);
    let mut profile = Profile::new(name.clone());
    profile.description = body.description.filter(|d| !d.trim().is_empty());
    profile.keyboard = Some(KeyboardProfile {
        effect,
        brightness: snap.brightness,
    });

    match ProfileManager::new().await {
        Ok(mut pm) => {
            if let Err(e) = pm.set(profile) {
                return error_response(StatusCode::BAD_REQUEST, e.to_string());
            }
            if body.set_default
                && let Ok(mut cfg) = Config::load_async().await
            {
                cfg.default_profile = Some(name);
                let _ = cfg.save_async().await;
            }
            Json(serde_json::json!({ "ok": true })).into_response()
        }
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

fn effect_from_snapshot(snap: &RgbSnapshot) -> Effect {
    let primary = parse_color_str(&snap.color).unwrap_or(Color::ORANGE);
    let secondary = parse_color_str(&snap.color2).unwrap_or(Color::CYAN);
    let palette: Vec<Color> = snap
        .colors
        .iter()
        .filter_map(|c| parse_color_str(c))
        .collect();
    let palette = if palette.is_empty() {
        Color::RAINBOW_COLORS.to_vec()
    } else {
        palette
    };
    let zones: Vec<Color> = snap
        .zone_colors
        .iter()
        .filter_map(|c| parse_color_str(c))
        .collect();

    match snap.mode.as_str() {
        "breathing" => Effect::Breathing {
            color: primary,
            speed: snap.speed,
        },
        "spectrum" => Effect::Spectrum { speed: snap.speed },
        "wave" => Effect::Wave {
            colors: palette,
            speed: snap.speed,
            direction: parse_direction(Some(&snap.direction)),
        },
        "gradient" => Effect::Gradient {
            start: primary,
            end: secondary,
        },
        "custom" if !zones.is_empty() => Effect::Custom { colors: zones },
        "off" => Effect::Off,
        _ => Effect::Static { color: primary },
    }
}

async fn profiles_apply(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<ProfileNameBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let pm = match ProfileManager::new().await {
        Ok(pm) => pm,
        Err(e) => return error_response(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    };
    let Some(profile) = pm.get(&body.name).cloned() else {
        return error_response(StatusCode::NOT_FOUND, format!("profile '{}' not found", body.name));
    };
    let Some(kb) = active_keyboard(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "no keyboard is connected");
    };
    let Some(kb_profile) = profile.keyboard else {
        return error_response(StatusCode::BAD_REQUEST, "profile has no keyboard settings");
    };

    {
        let mut snap = state.rgb_state.lock();
        snap.brightness = kb_profile.brightness.min(100);
        match &kb_profile.effect {
            Effect::Static { color } => snap.color = format_hex(*color),
            Effect::Breathing { color, speed } => {
                snap.color = format_hex(*color);
                snap.speed = *speed;
            }
            Effect::Spectrum { speed } => snap.speed = *speed,
            Effect::Wave { colors, speed, .. } => {
                snap.colors = colors.iter().copied().map(format_hex).collect();
                snap.speed = *speed;
            }
            Effect::Gradient { start, end } => {
                snap.color = format_hex(*start);
                snap.color2 = format_hex(*end);
            }
            _ => {}
        }
    }

    apply_effect_internal(&state, kb, kb_profile.effect, kb_profile.brightness).await
}

async fn profiles_delete(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<ProfileNameBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    match ProfileManager::new().await {
        Ok(mut pm) => match pm.delete_async(&body.name).await {
            Ok(()) => Json(serde_json::json!({ "ok": true })).into_response(),
            Err(e) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        },
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()),
    }
}

const NO_MOUSE: &str = "no mouse is connected";

async fn mouse_info(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(mouse) = active_mouse(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, NO_MOUSE);
    };
    let model = mouse_model(mouse.product_id);
    let zones = model.map_or(1, |m| m.spec.zone_count);
    let max_dpi = model.map_or(18000, |m| m.spec.max_dpi);
    let min_dpi = model.map_or(100, |m| m.spec.min_dpi);
    let step_dpi = model.map_or(100, |m| m.spec.dpi_step);
    let outcome = tokio::task::spawn_blocking(move || {
        let mut dev = mouse.device.lock();
        let battery = dev.battery_level().ok().flatten();
        let firmware = dev.firmware_version().ok().flatten();
        (battery, firmware, mouse.name.clone(), mouse.product_id)
    })
    .await;
    match outcome {
        Ok((battery, firmware, name, pid)) => Json(serde_json::json!({
            "name": name,
            "product_id": pid,
            "product_hex": format!("0x{pid:04X}"),
            "zones": zones,
            "min_dpi": min_dpi,
            "max_dpi": max_dpi,
            "dpi_step": step_dpi,
            "battery": battery,
            "firmware": firmware,
        }))
        .into_response(),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("mouse query failed: {e}")),
    }
}

async fn mouse_dpi(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<MouseDpiBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    if body.stages.is_empty() || body.stages.len() > 5 {
        return error_response(StatusCode::BAD_REQUEST, "provide 1 to 5 DPI stages");
    }
    let Some(mouse) = active_mouse(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, NO_MOUSE);
    };
    let active_idx = body.active.saturating_sub(1).min(body.stages.len() - 1) as u8;
    let stages = body.stages;
    let outcome = tokio::task::spawn_blocking(move || -> Result<()> {
        let mut dev = mouse.device.lock();
        if stages.len() == 1 && active_idx == 0 {
            dev.set_dpi(stages[0])
        } else {
            dev.set_dpi_stages(&stages, active_idx)
        }
    })
    .await;
    match outcome {
        Ok(Ok(())) => Json(serde_json::json!({ "ok": true })).into_response(),
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("mouse dpi failed: {e}")),
    }
}

async fn mouse_poll_rate(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<MousePollBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(mouse) = active_mouse(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, NO_MOUSE);
    };
    let outcome = tokio::task::spawn_blocking(move || mouse.device.lock().set_poll_rate(body.hz)).await;
    match outcome {
        Ok(Ok(())) => Json(serde_json::json!({ "ok": true })).into_response(),
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("mouse poll-rate failed: {e}")),
    }
}

async fn mouse_color(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<MouseColorBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(c) = parse_color_str(&body.color) else {
        return error_response(StatusCode::BAD_REQUEST, format!("Invalid color: {}", body.color));
    };
    let Some(mouse) = active_mouse(&state) else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, NO_MOUSE);
    };
    let outcome = tokio::task::spawn_blocking(move || -> Result<()> {
        let mut dev = mouse.device.lock();
        match body.zone {
            Some(z) => dev.set_zone_color(z as u8, c),
            None => dev.set_color(c),
        }
    })
    .await;
    match outcome {
        Ok(Ok(())) => Json(serde_json::json!({ "ok": true })).into_response(),
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, e.to_string()),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("mouse color failed: {e}")),
    }
}

#[cfg(target_os = "linux")]
fn check_linux_system() -> (bool, String, bool) {
    let udev = Path::new("/etc/udev/rules.d/70-steelseries.rules").exists()
        || Path::new("/usr/lib/udev/rules.d/70-steelseries.rules").exists();
    let systemd = Command::new("systemctl")
        .args(["--user", "is-active", "ssgg.service"])
        .output()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .unwrap_or_else(|_| "unknown".to_string());
    let uinput = Path::new("/dev/uinput").exists();
    (udev, if systemd.is_empty() { "inactive".to_string() } else { systemd }, uinput)
}

#[cfg(not(target_os = "linux"))]
fn check_linux_system() -> (bool, String, bool) {
    (false, "unsupported (not Linux)".to_string(), false)
}

async fn system_info(State(state): State<Arc<GuiState>>, headers: HeaderMap) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let (udev_installed, service_status, uinput_present) =
        tokio::task::spawn_blocking(check_linux_system).await.unwrap_or((false, "unknown".to_string(), false));
    let config_path = Config::config_path().map(|p| p.display().to_string());
    let gamesense_running = state.gamesense_abort.lock().is_some();
    let cfg = Config::load_async().await.unwrap_or_default();

    Json(serde_json::json!({
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "udev_installed": udev_installed,
        "service_status": service_status,
        "uinput_present": uinput_present,
        "config_path": config_path,
        "gamesense_running": gamesense_running,
        "gamesense_port": cfg.gamesense.port,
        "remap_feature": cfg!(feature = "remap"),
        "audio_feature": cfg!(feature = "audio"),
        "sonar_feature": cfg!(feature = "sonar"),
    }))
    .into_response()
}

async fn system_service(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<ServiceActionBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = body;
        error_response(
            StatusCode::BAD_REQUEST,
            "systemd user service control is only available on Linux",
        )
    }
    #[cfg(target_os = "linux")]
    {
        let arg = match body.action.as_str() {
            "start" => "start",
            "stop" => "stop",
            "restart" => "restart",
            "enable" => "enable",
            "disable" => "disable",
            _ => return error_response(StatusCode::BAD_REQUEST, "invalid service action"),
        };
        let res = tokio::task::spawn_blocking(move || {
            Command::new("systemctl")
                .args(["--user", arg, "ssgg.service"])
                .output()
        })
        .await;
        match res {
            Ok(Ok(out)) => {
                let (_, status, _) = check_linux_system();
                if out.status.success() {
                    Json(serde_json::json!({ "ok": true, "service_status": status })).into_response()
                } else {
                    let msg = String::from_utf8_lossy(&out.stderr).trim().to_string();
                    error_response(
                        StatusCode::BAD_GATEWAY,
                        if msg.is_empty() { format!("systemctl {arg} failed") } else { msg },
                    )
                }
            }
            Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, format!("could not run systemctl: {e}")),
            Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("service task failed: {e}")),
        }
    }
}

async fn system_gamesense(
    State(state): State<Arc<GuiState>>,
    headers: HeaderMap,
    Json(body): Json<GameSenseToggleBody>,
) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    if !body.enabled {
        if let Some(abort) = state.gamesense_abort.lock().take() {
            abort.abort();
        }
        return Json(serde_json::json!({ "ok": true, "gamesense_running": false })).into_response();
    }
    if state.gamesense_abort.lock().is_some() {
        return Json(serde_json::json!({ "ok": true, "gamesense_running": true })).into_response();
    }
    let cfg = Config::load_async().await.unwrap_or_default();
    let server = match GameSenseServer::new(&cfg.gamesense.bind_address, cfg.gamesense.port) {
        Ok(s) => s,
        Err(e) => return error_response(StatusCode::BAD_GATEWAY, e.to_string()),
    };
    let state_weak = Arc::downgrade(&state);
    let runtime = tokio::runtime::Handle::current();
    server
        .set_rgb_callback(move |_zone: &str, r: u8, g: u8, b: u8| {
            if let Some(s) = state_weak.upgrade()
                && let Some(kb) = active_keyboard(&s)
            {
                let color = Color::new(r, g, b);
                let rt = runtime.clone();
                runtime.spawn_blocking(move || {
                    let mut dev = kb.device.lock();
                    let _ = rt.block_on(dev.set_color(color));
                });
            }
        })
        .await;

    let handle = tokio::spawn(async move {
        if let Err(e) = server.run().await {
            warn!("embedded GameSense server exited: {e}");
        }
    });
    *state.gamesense_abort.lock() = Some(handle.abort_handle());
    Json(serde_json::json!({ "ok": true, "gamesense_running": true })).into_response()
}

#[derive(Deserialize)]
struct CliBody {
    args: Vec<String>,
}

fn cli_allowed(args: &[String]) -> bool {
    match args.first().map(String::as_str) {
        Some("remap") => matches!(args.get(1).map(String::as_str), Some("list" | "run")),
        Some(command) => CLI_COMMANDS.contains(&command),
        None => false,
    }
}

fn release_cli_stem(gui_stem: &str) -> Option<String> {
    let rest = gui_stem.strip_prefix("ssgg-gui")?;
    (!rest.is_empty()).then(|| format!("ssgg{rest}"))
}

fn ssgg_exe() -> Option<PathBuf> {
    let me = std::env::current_exe().ok()?;
    let stem = me.file_stem()?.to_str();
    if stem == Some("ssgg") {
        return Some(me);
    }
    let with_ext = |name: &str| {
        let mut path = me.with_file_name(name);
        path.set_extension(std::env::consts::EXE_EXTENSION);
        path
    };
    let release = stem.and_then(release_cli_stem).map(|s| with_ext(&s));
    let plain = with_ext("ssgg");
    let on_path = std::env::var_os("PATH")
        .into_iter()
        .flat_map(|paths| std::env::split_paths(&paths).collect::<Vec<_>>())
        .map(|dir| dir.join(plain.file_name().unwrap_or_default()));
    release
        .into_iter()
        .chain(std::iter::once(plain))
        .chain(on_path)
        .find(|candidate| candidate.is_file())
}

fn drain(pipe: impl std::io::Read + Send + 'static) -> std::thread::JoinHandle<String> {
    std::thread::spawn(move || {
        let mut bytes = Vec::new();
        let _ = pipe.take(CLI_OUTPUT_MAX).read_to_end(&mut bytes);
        String::from_utf8_lossy(&bytes).into_owned()
    })
}

fn run_cli(exe: &Path, args: &[String]) -> std::io::Result<serde_json::Value> {
    let mut command = Command::new(exe);
    command
        .args(args)
        .env("NO_COLOR", "1")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt as _;
        command.creation_flags(0x0800_0000);
    }
    let mut child = command.spawn()?;
    let stdout = child.stdout.take().map(drain);
    let stderr = child.stderr.take().map(drain);
    let started = Instant::now();
    let (code, timed_out) = loop {
        if let Some(status) = child.try_wait()? {
            break (status.code(), false);
        }
        if started.elapsed() >= CLI_TIMEOUT {
            let _ = child.kill();
            let _ = child.wait();
            break (None, true);
        }
        std::thread::sleep(Duration::from_millis(50));
    };
    let text = |handle: Option<std::thread::JoinHandle<String>>| handle.and_then(|h| h.join().ok()).unwrap_or_default();
    Ok(serde_json::json!({
        "ok": code == Some(0),
        "code": code,
        "timed_out": timed_out,
        "stdout": text(stdout),
        "stderr": text(stderr),
    }))
}

async fn cli(State(state): State<Arc<GuiState>>, headers: HeaderMap, Json(body): Json<CliBody>) -> Response {
    if !authorized(&state, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    if !cli_allowed(&body.args) {
        return error_response(StatusCode::BAD_REQUEST, "that command is not available from the GUI");
    }
    let Some(exe) = ssgg_exe() else {
        return error_response(StatusCode::SERVICE_UNAVAILABLE, "the ssgg binary was not found");
    };
    match tokio::task::spawn_blocking(move || run_cli(&exe, &body.args)).await {
        Ok(Ok(result)) => Json(result).into_response(),
        Ok(Err(e)) => error_response(StatusCode::BAD_GATEWAY, format!("could not run ssgg: {e}")),
        Err(e) => error_response(StatusCode::INTERNAL_SERVER_ERROR, format!("command task failed: {e}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_listed_subcommands_and_known_remap_actions_run() {
        let args = |parts: &[&str]| parts.iter().map(|s| s.to_string()).collect::<Vec<_>>();
        assert!(cli_allowed(&args(&["actuation", "set", "1.0"])));
        assert!(cli_allowed(&args(&["remap", "list"])));
        assert!(cli_allowed(&args(&["remap", "run"])));
        for long_running in ["daemon", "server", "status"] {
            assert!(cli_allowed(&args(&[long_running])), "{long_running}");
        }
        for blocked in ["gui", "fuzz", "--debug", "remap", "hid-logs"] {
            assert!(!cli_allowed(&args(&[blocked])), "{blocked}");
        }
        assert!(!cli_allowed(&args(&["remap", "stop"])));
        assert!(!cli_allowed(&[]));
    }

    #[test]
    fn the_release_gui_name_maps_to_the_release_cli_name() {
        assert_eq!(
            release_cli_stem("ssgg-gui-windows-x86_64-v3").as_deref(),
            Some("ssgg-windows-x86_64-v3")
        );
        assert_eq!(
            release_cli_stem("ssgg-gui-windows-x86_64").as_deref(),
            Some("ssgg-windows-x86_64")
        );
        assert_eq!(release_cli_stem("ssgg-gui"), None);
        assert_eq!(release_cli_stem("other"), None);
    }

    #[test]
    fn apex3_zone_mapping_covers_all_10_zones() {
        assert_eq!(zone_index_for_hid(0x29, 10), 0); // Esc -> Zone 1
        assert_eq!(zone_index_for_hid(0x1A, 10), 1); // W -> Zone 2
        assert_eq!(zone_index_for_hid(0x15, 10), 2); // R -> Zone 3
        assert_eq!(zone_index_for_hid(0x2C, 10), 3); // Space -> Zone 4
        assert_eq!(zone_index_for_hid(0x40, 10), 4); // F7 -> Zone 5
        assert_eq!(zone_index_for_hid(0xF0, 10), 5); // SS -> Zone 6
        assert_eq!(zone_index_for_hid(0x28, 10), 6); // Enter -> Zone 7
        assert_eq!(zone_index_for_hid(0x52, 10), 7); // Up -> Zone 8
        assert_eq!(zone_index_for_hid(0x5F, 10), 8); // Num7 -> Zone 9
        assert_eq!(zone_index_for_hid(0x58, 10), 9); // NumEnter -> Zone 10
        // TKL clamps to 8 zones
        assert_eq!(zone_index_for_hid(0x58, 8), 7);
    }

    use axum::http::HeaderValue;
    use std::io::{Read, Write};
    use std::net::TcpStream;

    fn headers(pairs: &[(&'static str, &str)]) -> HeaderMap {
        let mut map = HeaderMap::new();
        for (name, value) in pairs {
            map.insert(*name, HeaderValue::from_str(value).expect("header value"));
        }
        map
    }

    #[test]
    fn same_origin_accepts_only_this_server_under_this_port() {
        assert!(same_origin(&headers(&[("host", "127.0.0.1:8765")]), 8765));
        assert!(same_origin(
            &headers(&[("host", "localhost:8765"), ("origin", "http://localhost:8765")]),
            8765
        ));
        assert!(!same_origin(&headers(&[]), 8765), "no Host");
        assert!(
            !same_origin(&headers(&[("host", "evil.example:8765")]), 8765),
            "DNS rebinding"
        );
        assert!(
            !same_origin(&headers(&[("host", "127.0.0.1:9999")]), 8765),
            "another port"
        );
        assert!(!same_origin(
            &headers(&[("host", "127.0.0.1:8765"), ("origin", "https://evil.example")]),
            8765
        ));
        assert!(
            !same_origin(&headers(&[("host", "127.0.0.1:8765"), ("origin", "null")]), 8765),
            "file:// page"
        );
    }

    #[test]
    fn embedded_index_keeps_the_token_slot_and_every_asset() {
        assert_eq!(INDEX_HTML.matches("</head>").count(), 1);
        for asset in [
            "style.css",
            "products.generated.js",
            "app.js",
            "main.js",
            "live.js",
            "control.js",
            "headset.js",
            "gg.js",
        ] {
            assert!(INDEX_HTML.contains(asset), "{asset}");
        }
    }

    #[test]
    fn token_must_match_exactly() {
        assert!(token_matches(&headers(&[(TOKEN_HEADER, "abc")]), "abc"));
        assert!(!token_matches(&headers(&[(TOKEN_HEADER, "abd")]), "abc"));
        assert!(!token_matches(&headers(&[(TOKEN_HEADER, "ab")]), "abc"));
        assert!(!token_matches(&headers(&[]), "abc"));
    }

    #[test]
    fn tokens_are_32_hex_digits_and_differ() {
        let (a, b) = (new_token(), new_token());
        assert_eq!(a.len(), 32);
        assert!(a.bytes().all(|c| c.is_ascii_hexdigit()));
        assert_ne!(a, b);
    }

    fn request(port: u16, head: &str, body: &str) -> String {
        let mut stream = TcpStream::connect(("127.0.0.1", port)).expect("connect");
        let text = format!(
            "{head}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        );
        stream.write_all(text.as_bytes()).expect("send");
        let mut reply = String::new();
        stream.read_to_string(&mut reply).expect("read");
        reply
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn the_api_needs_the_token_the_page_is_served_with_and_a_keyboard() {
        let listener = tokio::net::TcpListener::bind(("127.0.0.1", 0)).await.expect("bind");
        let port = listener.local_addr().expect("addr").port();
        tokio::spawn(serve(listener, None, None));
        let host = format!("Host: 127.0.0.1:{port}");

        let (page, foreign, no_token, ok_token, bad_color) = tokio::task::spawn_blocking(move || {
            let page = request(port, &format!("GET / HTTP/1.1\r\n{host}"), "");
            let token = page
                .split("name=\"ssgg-live-token\" content=\"")
                .nth(1)
                .and_then(|rest| rest.split('"').next())
                .unwrap_or_default()
                .to_string();
            let json = "Content-Type: application/json";
            let foreign = request(port, "GET /api/status HTTP/1.1\r\nHost: evil.example", "");
            let no_token = request(port, &format!("POST /api/rgb/off HTTP/1.1\r\n{host}\r\n{json}"), "");
            let ok_token = request(
                port,
                &format!("POST /api/rgb/off HTTP/1.1\r\n{host}\r\n{json}\r\n{TOKEN_HEADER}: {token}"),
                "",
            );
            let bad_color = request(
                port,
                &format!("POST /api/rgb/color HTTP/1.1\r\n{host}\r\n{json}\r\n{TOKEN_HEADER}: {token}"),
                "{\"color\":\"not-a-colour\"}",
            );
            (page, foreign, no_token, ok_token, bad_color)
        })
        .await
        .expect("requests");

        assert!(page.starts_with("HTTP/1.1 200"), "{page}");
        assert!(page.contains("ssgg-live-token"));
        assert!(foreign.starts_with("HTTP/1.1 403"), "{foreign}");
        assert!(no_token.starts_with("HTTP/1.1 403"), "{no_token}");
        assert!(
            ok_token.starts_with("HTTP/1.1 503"),
            "authorised, but no keyboard: {ok_token}"
        );
        assert!(bad_color.starts_with("HTTP/1.1 400"), "{bad_color}");
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn the_headset_api_needs_the_token_a_level_in_range_and_a_headset() {
        let listener = tokio::net::TcpListener::bind(("127.0.0.1", 0)).await.expect("bind");
        let port = listener.local_addr().expect("addr").port();
        tokio::spawn(serve(listener, None, None));
        let host = format!("Host: 127.0.0.1:{port}");

        let replies = tokio::task::spawn_blocking(move || {
            let page = request(port, &format!("GET / HTTP/1.1\r\n{host}"), "");
            let token = page
                .split("name=\"ssgg-live-token\" content=\"")
                .nth(1)
                .and_then(|rest| rest.split('"').next())
                .unwrap_or_default()
                .to_string();
            let json = "Content-Type: application/json";
            let authed = format!("{host}\r\n{json}\r\n{TOKEN_HEADER}: {token}");
            [
                request(
                    port,
                    &format!("POST /api/headset/sidetone HTTP/1.1\r\n{host}\r\n{json}"),
                    "{\"value\":0}",
                ),
                request(
                    port,
                    &format!("POST /api/headset/sidetone HTTP/1.1\r\n{authed}"),
                    "{\"value\":101}",
                ),
                request(
                    port,
                    &format!("POST /api/headset/mic-volume HTTP/1.1\r\n{authed}"),
                    "{\"value\":50}",
                ),
                request(
                    port,
                    &format!("POST /api/headset/auto-off HTTP/1.1\r\n{authed}"),
                    "{\"value\":200}",
                ),
                request(port, &format!("GET /api/headset HTTP/1.1\r\n{authed}"), ""),
                request(port, &format!("GET /api/headset/status HTTP/1.1\r\n{authed}"), ""),
                request(port, &format!("GET /api/status HTTP/1.1\r\n{authed}"), ""),
            ]
        })
        .await
        .expect("requests");
        let [no_token, too_loud, mic, auto_off, info, status, overview] = replies;

        assert!(no_token.starts_with("HTTP/1.1 403"), "{no_token}");
        assert!(too_loud.starts_with("HTTP/1.1 400"), "sidetone is 0-100: {too_loud}");
        for reply in [&mic, &auto_off, &info, &status] {
            assert!(reply.starts_with("HTTP/1.1 503"), "authorised, but no headset: {reply}");
        }
        assert!(overview.contains("\"headset\":null"), "{overview}");
    }

    #[test]
    fn pattern_evaluator_supports_custom_order_and_behaviors() {
        let pal = vec![Color::RED, Color::BLUE];
        for behavior in ["wave", "scanner", "chase", "pulse", "step", "alternate", "sparkle"] {
            let cols = evaluate_pattern_colors(
                10,
                0.75,
                behavior,
                "custom",
                Some(&[9, 0, 8, 1, 7, 2, 6, 3, 5, 4]),
                &pal,
                Color::BLACK,
                true,
                1.5,
                2,
            );
            assert_eq!(cols.len(), 10, "behavior={behavior}");
        }
        let partial = evaluate_pattern_colors(
            10,
            0.0,
            "pulse",
            "custom",
            Some(&[0, 1]),
            &[Color::ORANGE],
            Color::BLACK,
            false,
            1.0,
            1,
        );
        assert_eq!(partial[5], Color::BLACK);
    }
}
