use serde::{Deserialize, Serialize};
use std::collections::{HashMap, VecDeque};
use std::sync::atomic::AtomicU64;
use std::sync::Mutex;
use tauri::{AppHandle, Manager};

/// Quanti achievement restano nello storico in memoria.
const HISTORY_LIMIT: usize = 20;

/// File in cui vivono le credenziali (API key cifrata + username).
pub(crate) const CREDENTIALS_STORE: &str = "credentials.json";
pub(crate) const USERNAME_KEY: &str = "username";
/// Chiave usata dalle versioni precedenti, salvata in chiaro: serve solo alla migrazione.
pub(crate) const LEGACY_API_KEY: &str = "api_key";
/// Chiave dello store in cui vive il blob DPAPI della API key (mai in chiaro).
pub(crate) const API_KEY_ENC: &str = "api_key_enc";

#[derive(Serialize, Deserialize, Clone)]
pub struct Achievement {
    pub id: i32,
    pub title: String,
    pub description: String,
    pub r#type: Option<String>,
    pub points: i32,
    pub badge: Option<String>,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct GameStatus {
    pub game_id: u32,
    pub game_title: String,
    pub game_icon: String,
    pub unlocked: u32,
    pub total: u32,
}

/// Configurazione di un singolo emulatore: percorso del log da leggere
/// e titolo (parziale) della finestra da agganciare per l'overlay.
#[derive(Serialize, Deserialize, Clone)]
pub struct EmulatorConfig {
    pub id: String,
    pub name: String,
    #[serde(rename = "logPath")]
    pub log_path: String,
    #[serde(rename = "windowTitle")]
    pub window_title: String,
    #[serde(rename = "processName", default)]
    pub process_name: String,
    #[serde(default = "default_kind")]
    pub kind: String,
}

fn default_kind() -> String {
    "retroarch".into()
}

#[derive(Default)]
pub struct AppState {
    pub api_key: Mutex<Option<String>>,
    pub username: Mutex<Option<String>>,
    /// Incrementata a ogni riavvio dei watcher: i thread con una generazione
    /// vecchia si accorgono di essere obsoleti e terminano.
    pub watcher_generation: AtomicU64,
    /// Ultimo stato noto di ogni watcher, per chiave `log_path`. Serve alla
    /// Dashboard quando si apre dopo che gli eventi sono gia' stati emessi.
    pub watcher_statuses: Mutex<HashMap<String, WatcherStatus>>,
    /// Achievement sbloccati in questa sessione, dal piu' recente.
    pub history: Mutex<VecDeque<Achievement>>,
}

/// Stato di un watcher, inviato alla Dashboard con l'evento `watcher-status`.
#[derive(Serialize, Deserialize, Clone)]
pub struct WatcherStatus {
    pub emulator: String,
    pub log_path: String,
    /// `waiting` (log assente), `watching` (attivo) oppure `error`.
    pub kind: String,
    pub message: String,
}

/// Credenziali correnti, come stringhe vuote quando assenti: chi chiama le API
/// deve solo controllare che non siano vuote, senza gestire gli `Option`.
pub(crate) fn current_credentials(app: &AppHandle) -> (String, String) {
    let state = app.state::<AppState>();
    let api_key = state.api_key.lock().unwrap().clone().unwrap_or_default();
    let username = state.username.lock().unwrap().clone().unwrap_or_default();
    (api_key, username)
}

/// Aggiunge un achievement allo storico in memoria, tenendo solo i piu' recenti.
pub(crate) fn remember_achievement(app: &AppHandle, achievement: &Achievement) {
    let state = app.state::<AppState>();
    let mut history = state.history.lock().unwrap();
    history.push_front(achievement.clone());
    history.truncate(HISTORY_LIMIT);
}
