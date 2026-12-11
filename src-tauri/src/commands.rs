//! Comandi Tauri invocabili dal frontend.

use crate::config;
use crate::overlay::show_overlay;
use crate::retroachievements::verify_credentials as verify_ra_credentials;
use crate::secret;
use crate::state::{
    remember_achievement, Achievement, AppState, EmulatorConfig, GameStatus, StatsCache, UserStats,
    WatcherStatus, WindowTarget, API_KEY_ENC, CREDENTIALS_STORE, LEGACY_API_KEY, STATS_CACHE_TTL,
    USERNAME_KEY,
};
use serde::Serialize;
use std::time::{Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};
use tauri_plugin_opener::OpenerExt;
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

    // Credenziali diverse significano statistiche diverse.
    *state.stats_cache.lock().unwrap() = None;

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
    *state.stats_cache.lock().unwrap() = None;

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

/// Statistiche del profilo RetroAchievements per la Dashboard. Usa una cache in
/// memoria di due minuti; `force` la salta quando l'utente preme "Aggiorna".
#[tauri::command]
pub async fn get_user_stats(
    state: tauri::State<'_, AppState>,
    force: bool,
) -> Result<UserStats, String> {
    let (api_key, username) = {
        let api_key = state.api_key.lock().unwrap().clone().unwrap_or_default();
        let username = state.username.lock().unwrap().clone().unwrap_or_default();
        (api_key, username)
    };

    if api_key.is_empty() || username.is_empty() {
        return Err("Credenziali RetroAchievements non configurate.".into());
    }

    if !force {
        let cached = {
            let cache = state.stats_cache.lock().unwrap();
            cache
                .as_ref()
                .filter(|entry| entry.at.elapsed() < STATS_CACHE_TTL)
                .map(|entry| entry.stats.clone())
        };
        if let Some(stats) = cached {
            return Ok(stats);
        }
    }

    let mut stats = crate::retroachievements::get_user_stats(&api_key, &username).await?;
    // La cache conserva l'istante della lettura: la Dashboard mostra l'ora vera.
    stats.fetched_at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_secs())
        .unwrap_or(0);

    *state.stats_cache.lock().unwrap() = Some(StatsCache {
        at: Instant::now(),
        stats: stats.clone(),
    });

    Ok(stats)
}

/// Apre il profilo RetroAchievements dell'utente salvato nel browser di sistema.
#[tauri::command]
pub fn open_ra_profile(app: AppHandle, state: tauri::State<AppState>) -> Result<(), String> {
    let username = state.username.lock().unwrap().clone().unwrap_or_default();
    let username = username.trim();
    if username.is_empty() {
        return Err("Username RetroAchievements non configurato.".into());
    }

    let url = format!("https://retroachievements.org/user/{}", username);
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| e.to_string())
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

/// Preferenza: apri il pannello da solo all'avvio del gioco.
#[tauri::command]
pub fn get_panel_auto_open(state: tauri::State<AppState>) -> bool {
    state
        .panel_auto_open
        .load(std::sync::atomic::Ordering::Relaxed)
}

/// Combo che apre il pannello, come testo (es. `F10`).
#[tauri::command]
pub fn get_panel_shortcut(app: AppHandle) -> String {
    crate::panel::current_shortcut(&app)
}

/// Cambia la combo; l'errore (combo non valida o già occupata) torna alla UI.
#[tauri::command]
pub fn set_panel_shortcut(app: AppHandle, shortcut: String) -> Result<String, String> {
    crate::panel::set_shortcut(&app, &shortcut)
}

#[tauri::command]
pub fn set_panel_auto_open(app: AppHandle, enabled: bool) -> Result<(), String> {
    crate::panel::set_auto_open(&app, enabled)
}

/// Chiude il pannello (Esc nel frontend) e restituisce il focus al gioco.
#[tauri::command]
pub fn close_panel(app: tauri::AppHandle) {
    crate::panel::close(&app, true);
}

/// Scheda del gioco corrente per il pannello (`None` senza gioco).
#[tauri::command]
pub fn get_game_card(state: tauri::State<AppState>) -> Option<crate::state::GameCard> {
    state.game_card.lock().unwrap().clone()
}

#[tauri::command]
pub fn get_notifications_muted(state: tauri::State<AppState>) -> bool {
    state
        .notifications_muted
        .load(std::sync::atomic::Ordering::Relaxed)
}

/// Silenzia o riattiva i toast di obiettivi e completamento. L'evento arriva
/// all'overlay, che è un'altra finestra.
#[tauri::command]
pub fn set_notifications_muted(app: AppHandle, state: tauri::State<AppState>, muted: bool) {
    state
        .notifications_muted
        .store(muted, std::sync::atomic::Ordering::Relaxed);
    let _ = app.emit("notifications-muted", muted);
}
