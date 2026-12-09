//! Comandi Tauri invocabili dal frontend.

use crate::config;
use crate::overlay::show_overlay;
use crate::secret;
use crate::state::{
    Achievement, AppState, EmulatorConfig, GameStatus, API_KEY_ENC, CREDENTIALS_STORE,
    LEGACY_API_KEY, USERNAME_KEY,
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

#[tauri::command]
pub fn save_emulators(app: AppHandle, emulators: Vec<EmulatorConfig>) -> Result<(), String> {
    config::save_emulators(&app, emulators)
}

#[tauri::command]
pub fn get_emulators(app: AppHandle) -> Result<Vec<EmulatorConfig>, String> {
    config::load_emulators(&app)
}

#[tauri::command]
pub fn simulate_achievement(app: AppHandle, cheevo: Achievement) {
    show_overlay(&app);
    let _ = app.emit("achievement-sent", cheevo);
}

#[tauri::command]
pub fn simulate_game_status(app: AppHandle, status: GameStatus) {
    show_overlay(&app);
    let _ = app.emit("game-loaded", status);
}
