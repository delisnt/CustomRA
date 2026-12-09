use serde::{Deserialize, Serialize};
use std::fs::File;
use std::io::{BufRead, BufReader, Seek, SeekFrom};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize};
use tauri_plugin_store::StoreExt;
use tokio::runtime::Runtime;
use winapi::shared::minwindef::{BOOL, LPARAM};
use winapi::shared::windef::{HWND, POINT, RECT};
use winapi::um::handleapi::CloseHandle;
use winapi::um::processthreadsapi::OpenProcess;
use winapi::um::psapi::GetModuleBaseNameW;
use winapi::um::winnt::{PROCESS_QUERY_INFORMATION, PROCESS_VM_READ};
use winapi::um::winuser::GetWindowThreadProcessId;
use winapi::um::winuser::{
    ClientToScreen, EnumWindows, GetClientRect, GetWindowTextW, IsWindowVisible,
};

/// Cifratura a riposo dei segreti con DPAPI (Data Protection API di Windows).
/// Il blob è decifrabile solo dallo stesso utente Windows sulla stessa macchina,
/// quindi le credenziali non stanno più in chiaro nel file di store.
mod secret {
    use std::ffi::c_void;
    use std::ptr;

    const CRYPTPROTECT_UI_FORBIDDEN: u32 = 0x1;

    #[repr(C)]
    struct DataBlob {
        cb_data: u32,
        pb_data: *mut u8,
    }

    #[link(name = "crypt32")]
    extern "system" {
        fn CryptProtectData(
            p_data_in: *mut DataBlob,
            sz_data_descr: *const u16,
            p_optional_entropy: *mut DataBlob,
            pv_reserved: *mut c_void,
            p_prompt_struct: *mut c_void,
            dw_flags: u32,
            p_data_out: *mut DataBlob,
        ) -> i32;

        fn CryptUnprotectData(
            p_data_in: *mut DataBlob,
            ppsz_data_descr: *mut *mut u16,
            p_optional_entropy: *mut DataBlob,
            pv_reserved: *mut c_void,
            p_prompt_struct: *mut c_void,
            dw_flags: u32,
            p_data_out: *mut DataBlob,
        ) -> i32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn LocalFree(h_mem: *mut c_void) -> *mut c_void;
    }

    /// Copia i byte prodotti da DPAPI e libera il buffer allocato dal sistema.
    fn copy_and_free(blob: DataBlob) -> Vec<u8> {
        let bytes =
            unsafe { std::slice::from_raw_parts(blob.pb_data, blob.cb_data as usize).to_vec() };
        unsafe { LocalFree(blob.pb_data as *mut c_void) };
        bytes
    }

    pub fn protect(plain: &str) -> Result<Vec<u8>, String> {
        let mut input = DataBlob {
            cb_data: plain.len() as u32,
            pb_data: plain.as_ptr() as *mut u8,
        };
        let mut output = DataBlob {
            cb_data: 0,
            pb_data: ptr::null_mut(),
        };

        let ok = unsafe {
            CryptProtectData(
                &mut input,
                ptr::null(),
                ptr::null_mut(),
                ptr::null_mut(),
                ptr::null_mut(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        };
        if ok == 0 {
            return Err(format!(
                "CryptProtectData: {}",
                std::io::Error::last_os_error()
            ));
        }
        Ok(copy_and_free(output))
    }

    pub fn unprotect(blob: &[u8]) -> Result<String, String> {
        if blob.is_empty() {
            return Err("blob DPAPI vuoto".into());
        }

        let mut input = DataBlob {
            cb_data: blob.len() as u32,
            pb_data: blob.as_ptr() as *mut u8,
        };
        let mut output = DataBlob {
            cb_data: 0,
            pb_data: ptr::null_mut(),
        };

        let ok = unsafe {
            CryptUnprotectData(
                &mut input,
                ptr::null_mut(),
                ptr::null_mut(),
                ptr::null_mut(),
                ptr::null_mut(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        };
        if ok == 0 {
            return Err(format!(
                "CryptUnprotectData: {}",
                std::io::Error::last_os_error()
            ));
        }
        String::from_utf8(copy_and_free(output)).map_err(|e| e.to_string())
    }
}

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
struct UserProgressResponse {
    #[serde(rename = "Title")]
    title: String,
    #[serde(rename = "ImageIcon")]
    image_icon: String,
    #[serde(rename = "NumAchievements")]
    num_achievements: u32,
    #[serde(rename = "NumAwardedToUser")]
    num_awarded_to_user: u32,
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

// 1. Struct coerente per la ricerca
struct SearchData {
    target_title: String,
    found_hwnd: Option<HWND>,
}

// 2. Callback pulita: deve solo trovare l'HWND
unsafe extern "system" fn enum_window_callback(hwnd: HWND, lparam: LPARAM) -> BOOL {
    let data = &mut *(lparam as *mut SearchData);
    if IsWindowVisible(hwnd) == 0 {
        return 1;
    }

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

fn get_emulator_client_rect(window_title: &str) -> Option<RECT> {
    let mut data = SearchData {
        target_title: window_title.to_string(),
        found_hwnd: None,
    };
    unsafe {
        EnumWindows(
            Some(enum_window_callback),
            &mut data as *mut SearchData as LPARAM,
        );
        if let Some(hwnd) = data.found_hwnd {
            let mut client_rect = RECT {
                left: 0,
                top: 0,
                right: 0,
                bottom: 0,
            };
            if GetClientRect(hwnd, &mut client_rect) != 0 {
                let mut top_left = POINT {
                    x: client_rect.left,
                    y: client_rect.top,
                };
                let mut bottom_right = POINT {
                    x: client_rect.right,
                    y: client_rect.bottom,
                };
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

const CREDENTIALS_STORE: &str = "credentials.json";
/// Chiave dello store in cui vive il blob DPAPI della API key (mai in chiaro).
const API_KEY_ENC: &str = "api_key_enc";

#[tauri::command]
fn save_credentials(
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
        store.delete("api_key");
    }

    store.set("username", serde_json::json!(username.clone()));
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
fn get_credentials(state: tauri::State<AppState>) -> CredentialsInfo {
    let has_api_key = state
        .api_key
        .lock()
        .unwrap()
        .as_ref()
        .map(|key| !key.is_empty())
        .unwrap_or(false);

    CredentialsInfo {
        username: state.username.lock().unwrap().clone(),
        has_api_key,
    }
}

#[tauri::command]
fn save_emulators(app: AppHandle, emulators: Vec<EmulatorConfig>) -> Result<(), String> {
    let store = app.store("emulators.json").map_err(|e| e.to_string())?;
    store.set("emulators", serde_json::json!(emulators));
    store.save().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn get_emulators(app: AppHandle) -> Result<Vec<EmulatorConfig>, String> {
    let store = app.store("emulators.json").map_err(|e| e.to_string())?;
    let emulators = store
        .get("emulators")
        .and_then(|v| serde_json::from_value::<Vec<EmulatorConfig>>(v.clone()).ok())
        .unwrap_or_else(|| {
            vec![EmulatorConfig {
                id: "default-retroarch".into(),
                name: "RetroArch".into(),
                log_path: "C:\\RetroArch-Win64\\logs\\retroarch.log".into(),
                window_title: "RetroArch".into(),
                process_name: "".into(),
                kind: "retroarch".into(),
            }]
        });
    Ok(emulators)
}

fn sync_overlay_position(app: &AppHandle, window_title: &str, process_name: &str) -> bool {
    let rect = if !process_name.is_empty() {
        get_client_rect_by_process(process_name)
    } else {
        get_emulator_client_rect(window_title)
    };

    if let Some(rect) = rect {
        if let Some(window) = app.get_webview_window("overlay") {
            let _ = window.set_position(PhysicalPosition::new(rect.left, rect.top));
            let w = (rect.right - rect.left) as u32;
            let h = (rect.bottom - rect.top) as u32;
            let _ = window.set_size(PhysicalSize::new(w, h));
            let _ = window.show();
            // Nessun set_focus(): l'overlay non deve togliere il focus all'emulatore.
        }
        true
    } else {
        if let Some(window) = app.get_webview_window("overlay") {
            let _ = window.hide();
        }
        false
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

/// Legge in continuo il file di log di UN emulatore ed emette gli eventi
/// verso l'overlay. Ogni emulatore configurato ha il proprio thread.
fn watch_log(
    app: AppHandle,
    log_path: String,
    window_title: String,
    process_name: String,
    kind: String,
) {
    let f = match File::open(&log_path) {
        Ok(f) => f,
        Err(e) => {
            return;
        }
    };
    let mut reader = BufReader::new(f);
    let rt = Runtime::new().unwrap();

    reader.seek(SeekFrom::End(0)).unwrap();

    let mut pending_game_id: Option<u32> = None;

    loop {
        let mut line = String::new();
        match reader.read_line(&mut line) {
            Ok(0) => {
                if let Ok(metadata) = std::fs::metadata(&log_path) {
                    if let Ok(current_pos) = reader.stream_position() {
                        if metadata.len() < current_pos {
                            if let Ok(new_f) = File::open(&log_path) {
                                reader = BufReader::new(new_f);
                            }
                        }
                    }
                }
                thread::sleep(Duration::from_millis(500));
                continue;
            }
            Ok(_) => {
                // "Game X loaded" ha lo stesso formato su RetroArch e PCSX2
                if line.contains("loaded") && line.contains("Game ") {
                    if let Some(id) = parse_game_loaded(&line) {
                        pending_game_id = Some(id);
                    }
                }

                // --- Stato gioco / totale achievement (formato diverso per emulatore) ---
                match kind.as_str() {
                    "pcsx2" => {
                        if line.contains("achievements active") {
                            if let Some(game_id) = pending_game_id {
                                let state = app.state::<AppState>();
                                let api_key =
                                    state.api_key.lock().unwrap().clone().unwrap_or_default();
                                let username =
                                    state.username.lock().unwrap().clone().unwrap_or_default();

                                let (game_title, game_icon, unlocked, total) = if api_key.is_empty()
                                    || username.is_empty()
                                {
                                    eprintln!("Credenziali RA non impostate, salto il recupero progresso gioco");
                                    (format!("Game {}", game_id), String::new(), 0, 0)
                                } else {
                                    match rt
                                        .block_on(get_game_progress(game_id, &api_key, &username))
                                    {
                                        Ok((title, icon, awarded, total)) => {
                                            (title, icon, awarded, total)
                                        }
                                        Err(e) => {
                                            eprintln!("Errore recupero progresso gioco: {}", e);
                                            (format!("Game {}", game_id), String::new(), 0, 0)
                                        }
                                    }
                                };

                                sync_overlay_position(&app, &window_title, &process_name);

                                let status = GameStatus {
                                    game_id,
                                    game_title,
                                    game_icon,
                                    unlocked,
                                    total,
                                };
                                let _ = app.emit("game-loaded", status);
                                pending_game_id = None;
                            }
                        }
                    }
                    _ => {
                        // RetroArch (default)
                        if line.contains("obiettivi sbloccati")
                            || line.contains("achievements unlocked")
                        {
                            if let Some(game_id) = pending_game_id {
                                let state = app.state::<AppState>();
                                let api_key =
                                    state.api_key.lock().unwrap().clone().unwrap_or_default();
                                let username =
                                    state.username.lock().unwrap().clone().unwrap_or_default();
                                let (game_title, game_icon, unlocked, total) =
                                    if api_key.is_empty() || username.is_empty() {
                                        (format!("Game {}", game_id), String::new(), 0, 0)
                                    } else {
                                        match rt.block_on(get_game_progress(
                                            game_id, &api_key, &username,
                                        )) {
                                            Ok((title, icon, awarded, total)) => {
                                                (title, icon, awarded, total)
                                            }
                                            Err(_) => {
                                                (format!("Game {}", game_id), String::new(), 0, 0)
                                            }
                                        }
                                    };

                                sync_overlay_position(&app, &window_title, &process_name);

                                let status = GameStatus {
                                    game_id,
                                    game_title,
                                    game_icon,
                                    unlocked,
                                    total,
                                };
                                let _ = app.emit("game-loaded", status);
                                pending_game_id = None;
                            }
                        }
                    }
                }

                // --- Sblocco achievement: stesso formato per entrambi ---
                if line.contains("Awarding achievement") {
                    if let Some(id) = find_id(&line) {
                        sync_overlay_position(&app, &window_title, &process_name);

                        let state = app.state::<AppState>();
                        let api_key = state.api_key.lock().unwrap().clone().unwrap_or_default();
                        let username = state.username.lock().unwrap().clone().unwrap_or_default();

                        if !api_key.is_empty() && !username.is_empty() {
                            if let Ok(result) =
                                rt.block_on(get_achievement(id, &api_key, &username))
                            {
                                let _ = app.emit("achievement-sent", result);
                            }
                        } else {
                            eprintln!("Credenziali RA non impostate, salto il recupero dettagli achievement");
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

struct ProcessSearchData {
    target_process: String, // lowercase, es. "pcsx2-qt.exe"
    found_hwnd: Option<HWND>,
}

fn get_process_name(hwnd: HWND) -> Option<String> {
    unsafe {
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid == 0 {
            return None;
        }

        let handle = OpenProcess(PROCESS_QUERY_INFORMATION | PROCESS_VM_READ, 0, pid);
        if handle.is_null() {
            return None;
        }

        let mut buffer: [u16; 260] = [0; 260];
        let len = GetModuleBaseNameW(
            handle,
            std::ptr::null_mut(),
            buffer.as_mut_ptr(),
            buffer.len() as u32,
        );
        CloseHandle(handle);

        if len == 0 {
            return None;
        }

        Some(String::from_utf16_lossy(&buffer[..len as usize]))
    }
}

unsafe extern "system" fn enum_window_by_process_callback(hwnd: HWND, lparam: LPARAM) -> BOOL {
    let data = &mut *(lparam as *mut ProcessSearchData);
    if IsWindowVisible(hwnd) == 0 {
        return 1;
    }

    if let Some(proc_name) = get_process_name(hwnd) {
        if proc_name.to_lowercase().contains(&data.target_process) {
            data.found_hwnd = Some(hwnd);
            return 0;
        }
    }
    1
}
fn get_client_rect_by_process(process_name: &str) -> Option<RECT> {
    let mut data = ProcessSearchData {
        target_process: process_name.to_lowercase(),
        found_hwnd: None,
    };
    unsafe {
        EnumWindows(
            Some(enum_window_by_process_callback),
            &mut data as *mut ProcessSearchData as LPARAM,
        );
        if let Some(hwnd) = data.found_hwnd {
            let mut client_rect = RECT {
                left: 0,
                top: 0,
                right: 0,
                bottom: 0,
            };
            if GetClientRect(hwnd, &mut client_rect) != 0 {
                let mut top_left = POINT {
                    x: client_rect.left,
                    y: client_rect.top,
                };
                let mut bottom_right = POINT {
                    x: client_rect.right,
                    y: client_rect.bottom,
                };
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

async fn get_game_progress(
    game_id: u32,
    api_key: &str,
    user: &str,
) -> Result<(String, String, u32, u32), String> {
    let url = format!(
        "https://retroachievements.org/API/API_GetGameInfoAndUserProgress.php?z={}&y={}&u={}&g={}",
        user, api_key, user, game_id
    );
    let response = reqwest::get(url).await.map_err(|e| e.to_string())?;
    let data: UserProgressResponse = response.json().await.map_err(|e| e.to_string())?;

    let icon_url = format!("https://media.retroachievements.org{}", data.image_icon);

    Ok((
        data.title,
        icon_url,
        data.num_awarded_to_user,
        data.num_achievements,
    ))
}

/// `BadgeName` dell'API RA è solo il nome del file (es. "00083"): va
/// trasformato nell'URL completo, altrimenti il frontend mostra un'immagine rotta.
fn badge_url(badge: Option<String>) -> Option<String> {
    badge
        .filter(|name| !name.trim().is_empty())
        .map(|name| format!("https://media.retroachievements.org/Badge/{}.png", name))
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
        badge: badge_url(full_data.achievement.badge),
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
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            simulate_achievement,
            simulate_game_status,
            save_credentials,
            get_credentials,
            save_emulators,
            get_emulators
        ])
        .setup(|app| {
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
                        eprintln!("API key salvata non decifrabile: {}", e);
                        None
                    }
                });

            // 2. Migrazione: le versioni precedenti salvavano la chiave in chiaro.
            if api_key.is_none() {
                let legacy = store
                    .get("api_key")
                    .and_then(|v| v.as_str().map(String::from))
                    .filter(|key| !key.is_empty());

                if let Some(plain) = legacy {
                    match secret::protect(&plain) {
                        Ok(blob) => {
                            store.set(API_KEY_ENC, serde_json::json!(blob));
                            store.delete("api_key");
                            match store.save() {
                                Ok(_) => api_key = Some(plain),
                                Err(e) => eprintln!("Migrazione API key fallita: {}", e),
                            }
                        }
                        // Se la cifratura non riesce teniamo quella in chiaro: meglio
                        // funzionare che perdere le credenziali dell'utente.
                        Err(e) => eprintln!("Cifratura API key fallita: {}", e),
                    }
                }
            }

            if let Some(api_key) = api_key {
                *state.api_key.lock().unwrap() = Some(api_key);
            }
            if let Some(username) = store
                .get("username")
                .and_then(|v| v.as_str().map(String::from))
            {
                *state.username.lock().unwrap() = Some(username);
            }

            if let Some(overlay) = app.get_webview_window("overlay") {
                let _ = overlay.set_ignore_cursor_events(true);
                let _ = overlay.set_skip_taskbar(true);
            }

            let emu_store = app.store("emulators.json")?;
            let emulators: Vec<EmulatorConfig> = emu_store
                .get("emulators")
                .and_then(|v| serde_json::from_value(v.clone()).ok())
                .unwrap_or_else(|| {
                    vec![EmulatorConfig {
                        id: "default-retroarch".into(),
                        name: "RetroArch".into(),
                        log_path: "C:\\RetroArch-Win64\\logs\\retroarch.log".into(),
                        window_title: "RetroArch".into(),
                        process_name: "".into(),
                        kind: "retroarch".into(),
                    }]
                });
            for emulator in emulators {
                let handle = app.handle().clone();
                thread::spawn(move || {
                    watch_log(
                        handle,
                        emulator.log_path,
                        emulator.window_title,
                        emulator.process_name,
                        emulator.kind,
                    );
                });
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
