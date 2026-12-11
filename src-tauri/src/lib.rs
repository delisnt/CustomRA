mod commands;
mod config;
mod logging;
mod overlay;
mod panel;
mod retroachievements;
mod secret;
mod state;
mod tray;
mod watcher;
mod win32;

use crate::logging::log_line;
use crate::overlay::OVERLAY_WINDOW;
use crate::state::{
    Achievement, AppState, API_KEY_ENC, CREDENTIALS_STORE, HISTORY_KEY, HISTORY_LIMIT,
    HISTORY_STORE, LEGACY_API_KEY, USERNAME_KEY,
};
use crate::watcher::spawn_watchers;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::Manager;
use tauri_plugin_store::StoreExt;

/// Identità usata prima del rename in RAbuddy: serve solo a migrare i dati.
const VECCHIA_IDENTIFIER: &str = "com.danie.customRA";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Deve essere il primo plugin: blocca la seconda istanza prima che
        // partano watcher e overlay duplicati.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            panel::show_app(app);
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(panel::shortcut_plugin())
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            commands::simulate_achievement,
            commands::simulate_game_status,
            commands::save_credentials,
            commands::delete_credentials,
            commands::verify_credentials,
            commands::get_credentials,
            commands::get_user_stats,
            commands::open_ra_profile,
            commands::save_emulators,
            commands::get_emulators,
            commands::detect_emulators,
            commands::probe_emulator,
            commands::get_watcher_statuses,
            commands::get_achievement_history,
            commands::open_log_folder,
            commands::close_panel,
            commands::get_panel_auto_open,
            commands::set_panel_auto_open,
            commands::get_panel_shortcut,
            commands::set_panel_shortcut,
            commands::get_game_card,
            commands::get_notifications_muted,
            commands::set_notifications_muted
        ])
        // Chiudere la finestra la nasconde soltanto: l'app resta nella tray e
        // continua a seguire i log. Per uscire c'è la voce "Esci".
        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .setup(|app| {
            // Log su file prima di tutto: anche gli errori di avvio finiscono li'.
            match app.path().app_log_dir() {
                Ok(dir) => {
                    if let Err(e) = logging::init(&dir) {
                        eprintln!("Log su file non disponibile: {}", e);
                    }
                }
                Err(e) => eprintln!("Cartella log non disponibile: {}", e),
            }

            // Rename dell'app: la prima volta si porta dietro i dati della
            // vecchia identità, altrimenti credenziali ed emulatori sparirebbero.
            migra_dati_vecchi(app);

            // Storico achievement persistente: se il file non si legge si
            // riparte da uno storico vuoto.
            if let Ok(store) = app.store(HISTORY_STORE) {
                if let Some(value) = store.get(HISTORY_KEY) {
                    match serde_json::from_value::<Vec<Achievement>>(value) {
                        Ok(items) => {
                            let state = app.state::<AppState>();
                            let mut history = state.history.lock().unwrap();
                            history.clear();
                            history.extend(items.into_iter().take(HISTORY_LIMIT));
                        }
                        Err(e) => log_line!("Storico achievement non leggibile: {}", e),
                    }
                }
            }

            let store = app.store(CREDENTIALS_STORE)?;
            let state = app.state::<AppState>();

            // 1. Chiave già cifrata: la decifriamo con DPAPI (utente/macchina corrente).
            let mut api_key = store
                .get(API_KEY_ENC)
                .and_then(|v| serde_json::from_value::<Vec<u8>>(v).ok())
                .and_then(|blob| match secret::unprotect(&blob) {
                    Ok(key) if !key.is_empty() => Some(key),
                    Ok(_) => None,
                    Err(e) => {
                        log_line!("API key salvata non decifrabile: {}", e);
                        None
                    }
                });

            // 2. Migrazione: le versioni precedenti salvavano la chiave in chiaro.
            if api_key.is_none() {
                let legacy = store
                    .get(LEGACY_API_KEY)
                    .and_then(|v| v.as_str().map(String::from))
                    .filter(|key| !key.is_empty());

                if let Some(plain) = legacy {
                    match secret::protect(&plain) {
                        Ok(blob) => {
                            store.set(API_KEY_ENC, serde_json::json!(blob));
                            store.delete(LEGACY_API_KEY);
                            match store.save() {
                                Ok(_) => api_key = Some(plain),
                                Err(e) => log_line!("Migrazione API key fallita: {}", e),
                            }
                        }
                        // Se la cifratura non riesce teniamo quella in chiaro: meglio
                        // funzionare che perdere le credenziali dell'utente.
                        Err(e) => log_line!("Cifratura API key fallita: {}", e),
                    }
                }
            }

            if let Some(api_key) = api_key {
                *state.api_key.lock().unwrap() = Some(api_key);
            }
            if let Some(username) = store
                .get(USERNAME_KEY)
                .and_then(|v| v.as_str().map(String::from))
            {
                *state.username.lock().unwrap() = Some(username);
            }

            if let Some(overlay) = app.get_webview_window(OVERLAY_WINDOW) {
                let _ = overlay.set_ignore_cursor_events(true);
                let _ = overlay.set_skip_taskbar(true);
            }

            if let Some(panel) = app.get_webview_window(panel::PANEL_WINDOW) {
                // Nascosto e click-through finché non viene aperto.
                let _ = panel.set_ignore_cursor_events(true);
            }
            panel::load_preferences(app.handle());
            panel::register_shortcut(app.handle());

            tray::setup_tray(app.handle())?;

            // Config non leggibile non deve impedire l'avvio: si riparte dai default.
            spawn_watchers(app.handle());

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

/// Copia una volta sola i dati della vecchia identità nella nuova. Le
/// credenziali DPAPI restano leggibili perché sono legate all'utente Windows,
/// non al nome dell'app.
fn migra_dati_vecchi(app: &tauri::App) {
    let Ok(nuova) = app.path().app_data_dir() else {
        return;
    };
    // Se la nuova cartella ha già dei dati veri, non c'è niente da migrare:
    // evita di sovrascrivere impostazioni cambiate dopo il rename.
    let gia_configurata = ["credentials.json", "settings.json", "emulators.json"]
        .iter()
        .any(|file| nuova.join(file).exists());
    if gia_configurata {
        return;
    }

    let Some(vecchia) = cartella_identita("APPDATA", VECCHIA_IDENTIFIER) else {
        return;
    };
    if !vecchia.is_dir() {
        return;
    }

    match copia_cartella(&vecchia, &nuova) {
        Ok(_) => log_line!("Dati migrati da {}", vecchia.display()),
        Err(e) => log_line!("Migrazione dei dati non riuscita: {}", e),
    }

    // Anche i log vecchi, se li hai: comodi per confrontare prima e dopo.
    if let (Some(vecchia_log), Ok(nuova_log)) = (
        cartella_identita("LOCALAPPDATA", VECCHIA_IDENTIFIER).map(|p| p.join("logs")),
        app.path().app_log_dir(),
    ) {
        if vecchia_log.is_dir() && !nuova_log.exists() {
            let _ = copia_cartella(&vecchia_log, &nuova_log);
        }
    }
}

fn cartella_identita(var: &str, identifier: &str) -> Option<PathBuf> {
    std::env::var_os(var).map(|base| PathBuf::from(base).join(identifier))
}

fn copia_cartella(da: &Path, a: &Path) -> std::io::Result<()> {
    fs::create_dir_all(a)?;
    for entry in fs::read_dir(da)? {
        let entry = entry?;
        let origine = entry.path();
        let destinazione = a.join(entry.file_name());
        if origine.is_dir() {
            copia_cartella(&origine, &destinazione)?;
        } else {
            fs::copy(&origine, &destinazione)?;
        }
    }
    Ok(())
}
