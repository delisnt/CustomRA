use tauri::{Emitter, AppHandle, Manager, PhysicalPosition, PhysicalSize};
use tauri_plugin_store::StoreExt;
use std::fs::File;
use std::io::{BufReader, BufRead, Seek, SeekFrom};
use std::thread;
use std::time::Duration;
use serde::{Serialize, Deserialize};
use tokio::runtime::Runtime;
use winapi::shared::minwindef::{BOOL, LPARAM};
use winapi::shared::windef::{HWND, RECT, POINT};
use winapi::um::winuser::{EnumWindows, GetClientRect, ClientToScreen, GetWindowTextW, IsWindowVisible};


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
struct GameExtendedResponse {
    #[serde(rename = "Title")]
    title: String,
    #[serde(rename = "ImageIcon")]
    image_icon: String,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct Achievement_Clean {
    #[serde(rename = "ID")]
    pub id: i32,
    #[serde(rename = "Title")]
    pub title: String,
    #[serde(rename = "Description")]
    pub description: String,
    #[serde(rename = "Type")]
    pub r#type: Option<String>,
    #[serde(rename = "Points")]
    pub points: i32,
    #[serde(rename = "BadgeName")]
    pub badge: Option<String>,
}

#[derive(Serialize, Deserialize, Clone)]
struct RAUnlockResponse {
    #[serde(rename = "Achievement")]
    achievement: Achievement_Clean,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct GameStatus {
    pub game_id: u32,
    pub game_title: String,
    pub game_icon: String,
    pub unlocked: u32,
    pub total: u32,
}

use std::sync::Mutex;

#[derive(Default)]
pub struct AppState {
    pub api_key: Mutex<Option<String>>,
    pub username: Mutex<Option<String>>,
}

// 1. Struct coerente per la ricerca
struct SearchData {
    target_title: String,
    found_hwnd: Option<HWND>,
}

// 2. Callback pulita: deve solo trovare l'HWND
unsafe extern "system" fn enum_window_callback(hwnd: HWND, lparam: LPARAM) -> BOOL {
    let data = &mut *(lparam as *mut SearchData);
    if IsWindowVisible(hwnd) == 0 { return 1; }

    let mut buffer: [u16; 512] = [0; 512];
    let len = GetWindowTextW(hwnd, buffer.as_mut_ptr(), buffer.len() as i32);
    if len > 0 {
        let title = String::from_utf16_lossy(&buffer[..len as usize]);
        if title.contains(&data.target_title) {
            data.found_hwnd = Some(hwnd);
            return 0; // Trovata, ferma tutto
        }
    }
    1
}

// 3. Funzione che restituisce il RECT di RetroArch
fn get_retroarch_client_rect() -> Option<RECT> {
    let mut data = SearchData {
        target_title: "RetroArch".to_string(),
        found_hwnd: None,
    };
    unsafe {
        EnumWindows(Some(enum_window_callback), &mut data as *mut SearchData as LPARAM);
        if let Some(hwnd) = data.found_hwnd {
            let mut client_rect = RECT { left: 0, top: 0, right: 0, bottom: 0 };
            if GetClientRect(hwnd, &mut client_rect) != 0 {
                let mut top_left = POINT { x: client_rect.left, y: client_rect.top };
                let mut bottom_right = POINT { x: client_rect.right, y: client_rect.bottom };

                ClientToScreen(hwnd, &mut top_left);
                ClientToScreen(hwnd, &mut bottom_right);

                return Some(RECT {
                    left: top_left.x,
                    top: top_left.y,
                    right: bottom_right.x,
                    bottom: bottom_right.y,
                });
            }
        }
    }
    None
}

#[tauri::command]
fn save_credentials(app: AppHandle, state: tauri::State<AppState>, api_key: String, username: String) -> Result<(), String> {
    *state.api_key.lock().unwrap() = Some(api_key.clone());
    *state.username.lock().unwrap() = Some(username.clone());

    let store = app.store("credentials.json").map_err(|e| e.to_string())?;
    store.set("api_key", serde_json::json!(api_key));
    store.set("username", serde_json::json!(username));
    store.save().map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
fn get_credentials(state: tauri::State<AppState>) -> (Option<String>, Option<String>) {
    let api_key = state.api_key.lock().unwrap().clone();
    let username = state.username.lock().unwrap().clone();
    (api_key, username)
}
// 4. Sincronizza posizione/dimensione dell'overlay con la finestra di RetroArch.
// Ritorna true se RetroArch è stato trovato, false altrimenti.
fn sync_overlay_position(app: &AppHandle) -> bool {
    if let Some(rect) = get_retroarch_client_rect() { 
        if let Some(window) = app.get_webview_window("overlay") {
            let _ = window.set_position(PhysicalPosition::new(rect.left, rect.top));
            let w = (rect.right - rect.left) as u32;
            let h = (rect.bottom - rect.top) as u32;
            let _ = window.set_size(PhysicalSize::new(w, h));
            let _ = window.show();
        }
        true
    } else {
        if let Some(window) = app.get_webview_window("overlay") {
            let _ = window.hide();
        }
        false
    }
}

// 5. Thread che tiene l'overlay agganciato a RetroArch mentre è aperto
fn track_retroarch_window(app: AppHandle) {
    loop {
        sync_overlay_position(&app);
        thread::sleep(Duration::from_millis(500));
    }
}

fn parse_game_loaded(line: &str) -> Option<u32> {
    // "[INFO] [RCHEEVOS] Game 4033 loaded, hardcore enabled"
    line.split("Game ")
        .nth(1)?
        .split_whitespace()
        .next()?
        .parse::<u32>()
        .ok()
}

fn parse_progress(line: &str) -> Option<(u32, u32)> {
    // "[INFO] [RCHEEVOS] Hai 0 di 36 obiettivi sbloccati"
    // gestisce anche l'eventuale variante inglese
    let nums: Vec<u32> = line
        .split_whitespace()
        .filter_map(|w| w.parse::<u32>().ok())
        .collect();

    if nums.len() >= 2 {
        Some((nums[0], nums[1]))
    } else {
        None
    }
}

fn watch_log(app: AppHandle, _path: &str) {
    let log_path = "C:\\RetroArch-Win64\\logs\\retroarch.log";
    let f = File::open(log_path).expect("Impossibile aprire il file log");
    let mut reader = BufReader::new(f);
    let rt = Runtime::new().unwrap();

    reader.seek(SeekFrom::End(0)).unwrap();

    let mut pending_game_id: Option<u32> = None;

    loop {
        let mut line = String::new();
        match reader.read_line(&mut line) {
            Ok(0) => {
                // Nessun nuovo dato: controlla se il file è stato troncato/ricreato
                if let Ok(metadata) = std::fs::metadata(log_path) {
                    if let Ok(current_pos) = reader.stream_position() {
                        if metadata.len() < current_pos {
                            println!("DEBUG: log troncato/ricreato, riapro il file da capo");
                            if let Ok(new_f) = File::open(log_path) {
                                reader = BufReader::new(new_f);
                                // NB: qui parte dall'inizio del nuovo file, non dalla fine,
                                // per non perdere le righe "Game loaded" che potrebbero
                                // essere già state scritte prima che ce ne accorgessimo
                            }
                        }
                    }
                }
                thread::sleep(Duration::from_millis(500));
                continue;
            }
            Ok(bytes) => {
                let _ = bytes; // silenzia unused warning se non lo usi altrove
                println!("DEBUG RAW LINE: {}", line.trim());

                // --- Rilevamento gioco avviato ---
                if line.contains("loaded") && line.contains("Game ") {
                    if let Some(id) = parse_game_loaded(&line) {
                        pending_game_id = Some(id);
                    }
                }

                // --- Rilevamento conteggio obiettivi ---
                    if line.contains("obiettivi sbloccati") || line.contains("achievements unlocked") {
                        if let (Some(game_id), Some((unlocked, total))) =
                            (pending_game_id, parse_progress(&line))
                        {
                            let state = app.state::<AppState>();
                            let api_key = state.api_key.lock().unwrap().clone().unwrap_or_default();
                            let username = state.username.lock().unwrap().clone().unwrap_or_default();

                            let (game_title, game_icon) = if api_key.is_empty() || username.is_empty() {
                                eprintln!("Credenziali RA non impostate, salto il recupero dettagli gioco");
                                (format!("Game {}", game_id), String::new())
                            } else {
                                match rt.block_on(get_game_details(game_id, &api_key, &username)) {
                                    Ok((title, icon)) => (title, icon),
                                    Err(e) => {
                                        eprintln!("Errore recupero dettagli gioco: {}", e);
                                        (format!("Game {}", game_id), String::new())
                                    }
                                }
                            };

                            let status = GameStatus { game_id, game_title, game_icon, unlocked, total };
                            let _ = app.emit("game-loaded", status);
                            pending_game_id = None;
                        }
                    }
                // --- Achievement sbloccato ---
                if line.contains("Awarding achievement") {
                    if let Some(id) = find_id(&line) {
                        sync_overlay_position(&app);

                        let  api_key = std::env::var("RA_API_KEY").unwrap_or_default();
                        let username = std::env::var("RA_USERNAME").unwrap_or_default();

                        if api_key.is_empty() || username.is_empty() {
                            eprintln!("RA_API_KEY o RA_USERNAME non impostate, salto la chiamata API");
                        } else if let Ok(result) = rt.block_on(get_achievement(id, &api_key, &username)) {
                            let _ = app.emit("achievement-sent", result);
                        }
                    }
                }
            }
            Err(_) => {
                thread::sleep(Duration::from_millis(500));
                continue;
            }
        }
    }
}

fn find_id(line: &str) -> Option<u32> {
    line.split("Awarding achievement ")
        .nth(1)?
        .split(':')
        .next()?
        .trim()
        .parse::<u32>()
        .ok()
}

async fn get_game_details(game_id: u32, api_key: &str, user: &str) -> Result<(String, String), String> {
    let url = format!(
        "https://retroachievements.org/API/API_GetGameExtended.php?z={}&y={}&i={}",
        user, api_key, game_id
    );
    let response = reqwest::get(url).await.map_err(|e| e.to_string())?;
    let data: GameExtendedResponse = response.json().await.map_err(|e| e.to_string())?;

    let icon_url = format!("https://media.retroachievements.org{}", data.image_icon);

    Ok((data.title, icon_url))
}

async fn get_achievement(id: u32, api_key: &str, user: &str) -> Result<Achievement, String> {
    let url = format!(
        "https://retroachievements.org/API/API_GetAchievementUnlocks.php?z={}&y={}&a={}&c=1",
        user, api_key, id
    );
    let response = reqwest::get(url).await.map_err(|e| e.to_string())?;
    let full_data: RAUnlockResponse = response.json().await.map_err(|e| e.to_string())?;

    Ok(Achievement {
        id: full_data.achievement.id,
        title: full_data.achievement.title,
        description: full_data.achievement.description,
        r#type: full_data.achievement.r#type,
        points: full_data.achievement.points,
        badge: full_data.achievement.badge,
    })
}

#[tauri::command]
fn simulate_achievement(app: AppHandle, cheevo: Achievement) {
    let _ = app.emit("achievement-sent", cheevo);
}

#[tauri::command]
fn simulate_game_status(app: AppHandle, status: GameStatus) {
    let _ = app.emit("game-loaded", status);
}


#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            simulate_achievement,
            simulate_game_status,
            save_credentials,
            get_credentials
        ])
        .setup(|app| {
            // carica le credenziali salvate su disco nello state in memoria, all'avvio
            let store = app.store("credentials.json")?;
            let state = app.state::<AppState>();

            if let Some(api_key) = store.get("api_key").and_then(|v| v.as_str().map(String::from)) {
                *state.api_key.lock().unwrap() = Some(api_key);
            }
            if let Some(username) = store.get("username").and_then(|v| v.as_str().map(String::from)) {
                *state.username.lock().unwrap() = Some(username);
            }

            if let Some(overlay) = app.get_webview_window("overlay") {
                let _ = overlay.set_ignore_cursor_events(true);
                let _ = overlay.set_skip_taskbar(true);
            }

            let handle = app.handle().clone();
            thread::spawn(move || {
                watch_log(handle, "");
            });

            let handle_tracking = app.handle().clone();
            thread::spawn(move || {
                track_retroarch_window(handle_tracking);
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}