//! Comandi Tauri invocabili dal frontend.

use crate::config;
use crate::overlay::show_overlay;
use crate::retroachievements::verify_credentials as verify_ra_credentials;
use crate::secret;
use crate::state::{
    remember_achievement, Achievement, AppState, EmulatorConfig, GameStatus, WatcherStatus,
    WindowTarget, API_KEY_ENC, CREDENTIALS_STORE, LEGACY_API_KEY, USERNAME_KEY,
};
use serde::Serialize;
use tauri::{AppHandle, Emitter};
use tauri_plugin_store::StoreExt;

#[tauri::command]
pub fn save_credentials(
    app: AppHandle,
    state: tauri::State<AppState>,
    api_key: Option<String>,
    username: String,
) -> Result<(), String> {
    let username = username.trim().to_string();
    if username.is_empty() {
        return Err("Inserisci lo username RetroAchievements.".into());
    }

    let store = app.store(CREDENTIALS_STORE).map_err(|e| e.to_string())?;

    // api_key assente o vuota significa "mantieni quella gia' salvata".
    let new_key = api_key
        .map(|key| key.trim().to_string())
        .filter(|key| !key.is_empty());

    if let Some(key) = &new_key {
        let blob = secret::protect(key)?;
        store.set(API_KEY_ENC, serde_json::json!(blob));
        // Non deve restare nessuna copia in chiaro, nemmeno da versioni precedenti.
        store.delete(LEGACY_API_KEY);
    }

    store.set(USERNAME_KEY, serde_json::json!(username.clone()));
    store.save().map_err(|e| e.to_string())?;

    if let Some(key) = new_key {
        *state.api_key.lock().unwrap() = Some(key);
    }
    *state.username.lock().unwrap() = Some(username);

    Ok(())
}

#[derive(Serialize)]
pub struct CredentialsInfo {
    /// Username RetroAchievements salvato, se presente.
    pub username: Option<String>,
    /// Indica solo *se* esiste una API key, senza mai restituirla al frontend.
    pub has_api_key: bool,
}

/// Rimuove le credenziali salvate (chiave cifrata, eventuale chiave legacy in
/// chiaro e username) e svuota lo stato in memoria.
#[tauri::command]
pub fn delete_credentials(app: AppHandle, state: tauri::State<AppState>) -> Result<(), String> {
    let store = app.store(CREDENTIALS_STORE).map_err(|e| e.to_string())?;
    store.delete(API_KEY_ENC);
    store.delete(LEGACY_API_KEY);
    store.delete(USERNAME_KEY);
    store.save().map_err(|e| e.to_string())?;

    *state.api_key.lock().unwrap() = None;
    *state.username.lock().unwrap() = None;

    Ok(())
}

#[tauri::command]
pub fn get_credentials(state: tauri::State<AppState>) -> CredentialsInfo {
    let has_api_key = state
        .api_key
        .lock()
        .unwrap()
        .as_ref()
        .is_some_and(|key| !key.is_empty());

    CredentialsInfo {
        username: state.username.lock().unwrap().clone(),
        has_api_key,
    }
}

/// Verifica le credenziali contro RetroAchievements. Se `api_key` e' vuota usa
/// quella gia' salvata, cosi' il form puo' verificare senza reinserirla.
#[tauri::command]
pub async fn verify_credentials(
    state: tauri::State<'_, AppState>,
    api_key: Option<String>,
    username: String,
) -> Result<(), String> {
    let username = username.trim().to_string();
    if username.is_empty() {
        return Err("Inserisci lo username RetroAchievements.".into());
    }

    let key = api_key
        .map(|key| key.trim().to_string())
        .filter(|key| !key.is_empty())
        .or_else(|| state.api_key.lock().unwrap().clone())
        .unwrap_or_default();

    if key.is_empty() {
        return Err("Inserisci la API key RetroAchievements.".into());
    }

    verify_ra_credentials(&key, &username)
        .await
        .map_err(|e| format!("Credenziali non valide: {}", e))
}

#[tauri::command]
pub fn save_emulators(app: AppHandle, emulators: Vec<EmulatorConfig>) -> Result<(), String> {
    config::save_emulators(&app, emulators)
}

#[tauri::command]
pub fn get_emulators(app: AppHandle) -> Result<Vec<EmulatorConfig>, String> {
    config::load_emulators(&app)
}

/// Cerca gli emulatori installati nei percorsi più comuni.
#[tauri::command]
pub fn detect_emulators() -> Vec<EmulatorConfig> {
    config::detect_emulators()
}

#[derive(Serialize)]
pub struct EmulatorProbe {
    pub log_path: String,
    pub log_exists: bool,
    pub window_found: bool,
}

/// Verifica se il log è leggibile e se la finestra dell'emulatore è agganciabile.
#[tauri::command]
pub fn probe_emulator(emulator: EmulatorConfig) -> EmulatorProbe {
    let log_path = config::expand_env_vars(&emulator.log_path);
    let log_exists =
        std::path::Path::new(&log_path).is_file() && std::fs::File::open(&log_path).is_ok();
    let window_found = match &emulator.target {
        WindowTarget::WindowTitle(title) => crate::win32::get_emulator_client_rect(title).is_some(),
        WindowTarget::ProcessName(process) => {
            crate::win32::get_client_rect_by_process(process).is_some()
        }
    };

    EmulatorProbe {
        log_path,
        log_exists,
        window_found,
    }
}

/// Ultimo stato noto di ogni watcher: la Dashboard lo usa al montaggio, perché
/// gli eventi emessi all'avvio possono precedere il listener del frontend.
#[tauri::command]
pub fn get_watcher_statuses(state: tauri::State<AppState>) -> Vec<WatcherStatus> {
    state
        .watcher_statuses
        .lock()
        .unwrap()
        .values()
        .cloned()
        .collect()
}

/// Storico degli achievement sbloccati in questa sessione, dal più recente.
#[tauri::command]
pub fn get_achievement_history(state: tauri::State<AppState>) -> Vec<Achievement> {
    state.history.lock().unwrap().iter().cloned().collect()
}

/// Apre Esplora risorse sulla cartella del log, selezionando il file.
#[tauri::command]
pub fn open_log_folder() -> Result<(), String> {
    let path = crate::logging::path().ok_or("Log su file non inizializzato")?;
    std::process::Command::new("explorer")
        .arg(format!("/select,{}", path.display()))
        .spawn()
        .map_err(|e| format!("Impossibile aprire la cartella dei log: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn simulate_achievement(app: AppHandle, cheevo: Achievement) {
    remember_achievement(&app, &cheevo, false);
    show_overlay(&app);
    let _ = app.emit("achievement-sent", cheevo);
}

#[tauri::command]
pub fn simulate_game_status(app: AppHandle, status: GameStatus) {
    show_overlay(&app);
    let _ = app.emit("game-loaded", status);
}
