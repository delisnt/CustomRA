//! Lettura dei log degli emulatori: riconosce gioco caricato e achievement
//! sbloccati, chiama le API e emette gli eventi verso l'overlay.

use crate::config::{default_emulators, load_emulators};
use crate::overlay::{hide_overlay, sync_overlay_position};
use crate::retroachievements::{get_achievement, get_game_progress};
use crate::state::{
    current_credentials, remember_achievement, AppState, GameStatus, WatcherStatus, WindowTarget,
};
use std::fs::File;
use std::io::{BufRead, BufReader, Seek, SeekFrom};
use std::sync::atomic::Ordering;
use std::sync::OnceLock;
use std::thread;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};
use tokio::runtime::Runtime;

/// Intervallo di riallineamento dell'overlay mentre un gioco e' attivo:
/// copre spostamenti e cambi di risoluzione della finestra dell'emulatore.
const OVERLAY_RESYNC_INTERVAL: Duration = Duration::from_secs(1);

/// Evento con cui il watcher comunica stato ed errori alla dashboard.
const WATCHER_STATUS_EVENT: &str = "watcher-status";
/// Emesso quando la configurazione cambia e gli stati precedenti non valgono piu'.
const WATCHER_STATUS_RESET_EVENT: &str = "watcher-status-reset";

fn emit_watcher_status(
    app: &AppHandle,
    emulator: &str,
    log_path: &str,
    kind: &str,
    message: String,
) {
    let status = WatcherStatus {
        emulator: emulator.to_string(),
        log_path: log_path.to_string(),
        kind: kind.to_string(),
        message,
    };

    app.state::<AppState>()
        .watcher_statuses
        .lock()
        .unwrap()
        .insert(status.log_path.clone(), status.clone());

    let _ = app.emit(WATCHER_STATUS_EVENT, status);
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

/// Riga che segnala l'avvio del tracciamento achievement. Il formato dipende
/// dall'emulatore: PCSX2 usa "achievements active", RetroArch le altre.
fn is_progress_trigger(kind: &str, line: &str) -> bool {
    match kind {
        "pcsx2" => line.contains("achievements active"),
        _ => line.contains("obiettivi sbloccati") || line.contains("achievements unlocked"),
    }
}

/// Righe che indicano la chiusura del gioco: da qui in poi l'id del gioco
/// precedente non deve piu' essere riusato.
fn is_game_unload(line: &str) -> bool {
    let line = line.to_lowercase();
    line.contains("game unloaded")
        || line.contains("game closed")
        || line.contains("game stopped")
        || line.contains("game ended")
}

/// Apre il log posizionandosi in fondo: all'avvio non vogliamo rileggere tutto
/// lo storico del file.
fn open_log_at_end(log_path: &str) -> Option<BufReader<File>> {
    let file = File::open(log_path).ok()?;
    let mut reader = BufReader::new(file);
    reader.seek(SeekFrom::End(0)).ok()?;
    Some(reader)
}

fn reopen_from_start(log_path: &str) -> Option<BufReader<File>> {
    File::open(log_path).ok().map(BufReader::new)
}

/// Vero quando i watcher sono stati riavviati: il thread della generazione
/// indicata non deve piu' continuare a lavorare.
fn is_stale(app: &AppHandle, generation: u64) -> bool {
    app.state::<AppState>()
        .watcher_generation
        .load(Ordering::Relaxed)
        != generation
}

/// Aspetta che il file di log compaia. Blocca il thread del watcher, che e'
/// dedicato all'emulatore: meglio un thread in attesa che un thread morto.
/// Restituisce `None` se nel frattempo i watcher sono stati riavviati.
fn wait_for_log(
    app: &AppHandle,
    generation: u64,
    emulator: &str,
    log_path: &str,
) -> Option<BufReader<File>> {
    emit_watcher_status(
        app,
        emulator,
        log_path,
        "waiting",
        format!("Log non trovato: {}", log_path),
    );
    eprintln!("Log '{}' non disponibile: attendo che compaia", log_path);
    loop {
        if is_stale(app, generation) {
            return None;
        }
        if let Some(reader) = open_log_at_end(log_path) {
            emit_watcher_status(app, emulator, log_path, "watching", "Monitoraggio attivo".into());
            eprintln!("Log '{}' trovato, avvio il monitoraggio", log_path);
            return Some(reader);
        }
        thread::sleep(Duration::from_secs(2));
    }
}

/// Sostituisce il reader con uno nuovo, aspettando che il log torni.
/// `false` significa che questo watcher e' obsoleto e deve terminare.
fn refresh_reader(
    app: &AppHandle,
    generation: u64,
    emulator: &str,
    log_path: &str,
    reader: &mut BufReader<File>,
) -> bool {
    match wait_for_log(app, generation, emulator, log_path) {
        Some(fresh) => {
            *reader = fresh;
            true
        }
        None => false,
    }
}

/// Runtime Tokio condiviso: uno solo per tutta l'app, invece di uno per
/// emulatore. `block_on` e' chiamato dai thread dei watcher, mai in async.
fn shared_runtime() -> Option<&'static Runtime> {
    static RUNTIME: OnceLock<Runtime> = OnceLock::new();

    if let Some(runtime) = RUNTIME.get() {
        return Some(runtime);
    }

    match Runtime::new() {
        Ok(runtime) => Some(RUNTIME.get_or_init(|| runtime)),
        Err(e) => {
            eprintln!("Runtime async non disponibile: {}", e);
            None
        }
    }
}

/// Legge in continuo il file di log di UN emulatore ed emette gli eventi
/// verso l'overlay. Ogni emulatore configurato ha il proprio thread.
fn watch_log(
    app: AppHandle,
    generation: u64,
    log_path: String,
    emulator: String,
    target: WindowTarget,
    kind: String,
) {
    let rt = match shared_runtime() {
        Some(rt) => rt,
        None => return,
    };

    // Se il log non esiste ancora (emulatore mai avviato o percorso sbagliato)
    // aspettiamo che compaia: prima il thread moriva in silenzio e l'app restava
    // senza watcher fino al riavvio.
    let mut reader = match wait_for_log(&app, generation, &emulator, &log_path) {
        Some(reader) => reader,
        // Watcher riavviato mentre aspettavamo il file: questo thread ha finito.
        None => return,
    };

    let mut pending_game_id: Option<u32> = None;
    // Gioco attivo: serve a riallineare l'overlay anche senza un nuovo evento.
    let mut active_game: Option<u32> = None;
    let mut last_sync = Instant::now();

    loop {
        // Config modificata e watcher riavviati: questo thread e' obsoleto.
        if is_stale(&app, generation) {
            return;
        }

        // Se l'emulatore si sposta o cambia risoluzione l'overlay resta indietro:
        // riallinealo mentre un gioco e' in corso.
        if active_game.is_some() && last_sync.elapsed() >= OVERLAY_RESYNC_INTERVAL {
            sync_overlay_position(&app, &target);
            last_sync = Instant::now();
        }

        let mut line = String::new();
        match reader.read_line(&mut line) {
            Ok(0) => {
                match std::fs::metadata(&log_path) {
                    Ok(metadata) => {
                        let position = reader.stream_position().unwrap_or(0);
                        if metadata.len() < position {
                            // Log ruotato o troncato: riparti dall'inizio.
                            if let Some(fresh) = reopen_from_start(&log_path) {
                                reader = fresh;
                            }
                        }
                    }
                    // File sparito (emulatore chiuso): non lasciare l'overlay
                    // a schermo mentre si aspetta che il log ricompaia.
                    Err(_) => {
                        active_game = None;
                        pending_game_id = None;
                        hide_overlay(&app);
                        if !refresh_reader(&app, generation, &emulator, &log_path, &mut reader) {
                            return;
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

                // Uscita dal gioco: l'id non deve sopravvivere alla sessione,
                // altrimenti un trigger del gioco successivo mostrerebbe i dati vecchi.
                // Va nascosto anche l'overlay: resta always-on-top e click-through.
                if is_game_unload(&line) {
                    pending_game_id = None;
                    active_game = None;
                    hide_overlay(&app);
                }

                // --- Stato gioco / totale achievement (formato diverso per emulatore) ---
                if is_progress_trigger(&kind, &line) {
                    if let Some(game_id) = pending_game_id.take() {
                        let (api_key, username) = current_credentials(&app);
                        let fallback = || (format!("Game {}", game_id), String::new(), 0, 0);

                        let (game_title, game_icon, unlocked, total) =
                            if api_key.is_empty() || username.is_empty() {
                                eprintln!("Credenziali RA non impostate, salto il recupero progresso gioco");
                                emit_watcher_status(
                                    &app,
                                    &emulator,
                                    &log_path,
                                    "error",
                                    "Credenziali RetroAchievements non impostate".into(),
                                );
                                fallback()
                            } else {
                                match rt.block_on(get_game_progress(game_id, &api_key, &username)) {
                                    Ok(progress) => progress,
                                    Err(e) => {
                                        eprintln!("Errore recupero progresso gioco: {}", e);
                                        emit_watcher_status(
                                            &app,
                                            &emulator,
                                            &log_path,
                                            "error",
                                            format!("Errore RetroAchievements: {}", e),
                                        );
                                        fallback()
                                    }
                                }
                            };

                        sync_overlay_position(&app, &target);

                        let status = GameStatus {
                            game_id,
                            game_title,
                            game_icon,
                            unlocked,
                            total,
                        };
                        let _ = app.emit("game-loaded", status);
                        active_game = Some(game_id);
                    }
                }

                // --- Sblocco achievement: stesso formato per entrambi ---
                if line.contains("Awarding achievement") {
                    if let Some(id) = find_id(&line) {
                        sync_overlay_position(&app, &target);

                        let (api_key, username) = current_credentials(&app);

                        if !api_key.is_empty() && !username.is_empty() {
                            match rt.block_on(get_achievement(id, &api_key, &username)) {
                                Ok(result) => {
                                    remember_achievement(&app, &result);
                                    let _ = app.emit("achievement-sent", result);
                                }
                                Err(e) => {
                                    eprintln!("Errore recupero achievement: {}", e);
                                    emit_watcher_status(
                                        &app,
                                        &emulator,
                                        &log_path,
                                        "error",
                                        format!("Errore RetroAchievements: {}", e),
                                    );
                                }
                            }
                        } else {
                            eprintln!("Credenziali RA non impostate, salto il recupero dettagli achievement");
                            emit_watcher_status(
                                &app,
                                &emulator,
                                &log_path,
                                "error",
                                "Credenziali RetroAchievements non impostate".into(),
                            );
                        }
                    }
                }
            }
            Err(e) => {
                eprintln!("Errore di lettura su '{}': {}", log_path, e);
                emit_watcher_status(
                    &app,
                    &emulator,
                    &log_path,
                    "error",
                    format!("Errore di lettura del log: {}", e),
                );
                // Riprova a riaprire il file: un handle rotto non deve fermare il watcher.
                match reopen_from_start(&log_path) {
                    Some(fresh) => reader = fresh,
                    None => {
                        // Il file non si riapre: emulatore chiuso, nascondi l'overlay.
                        active_game = None;
                        pending_game_id = None;
                        hide_overlay(&app);
                        if !refresh_reader(&app, generation, &emulator, &log_path, &mut reader) {
                            return;
                        }
                    }
                }
                thread::sleep(Duration::from_millis(500));
                continue;
            }
        }
    }
}

/// Avvia un thread di monitoraggio per ogni emulatore configurato.
/// Bumpando la generazione i watcher precedenti terminano: cosi' salvare la
/// configurazione ha effetto immediato, senza riavviare l'app.
pub(crate) fn spawn_watchers(app: &AppHandle) {
    let generation = app
        .state::<AppState>()
        .watcher_generation
        .fetch_add(1, Ordering::SeqCst)
        + 1;

    // Gli stati della configurazione precedente non valgono piu'.
    app.state::<AppState>()
        .watcher_statuses
        .lock()
        .unwrap()
        .clear();
    let _ = app.emit(WATCHER_STATUS_RESET_EVENT, ());

    let emulators = load_emulators(app).unwrap_or_else(|e| {
        eprintln!("Configurazione emulatori non leggibile: {}", e);
        default_emulators()
    });

    for emulator in emulators {
        let handle = app.clone();
        thread::spawn(move || {
            watch_log(
                handle,
                generation,
                emulator.log_path,
                emulator.name,
                emulator.target,
                emulator.kind,
            );
        });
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_game_loaded_estrae_l_id() {
        assert_eq!(
            parse_game_loaded("[INFO] [RCHEEVOS] Game 4033 loaded, hardcore enabled"),
            Some(4033)
        );
    }

    #[test]
    fn parse_game_loaded_ignora_righe_senza_gioco() {
        assert_eq!(parse_game_loaded("Loading shaders..."), None);
        assert_eq!(parse_game_loaded("Game loaded"), None);
    }

    #[test]
    fn find_id_estrae_l_achievement() {
        assert_eq!(
            find_id("Awarding achievement 12345: First Blood"),
            Some(12345)
        );
    }

    #[test]
    fn find_id_ignora_righe_senza_id() {
        assert_eq!(find_id("Awarding achievement: rotto"), None);
        assert_eq!(find_id("niente da vedere"), None);
    }

    #[test]
    fn trigger_progresso_pcsx2() {
        assert!(is_progress_trigger(
            "pcsx2",
            "[ACH] achievements active for game 42"
        ));
        assert!(!is_progress_trigger("pcsx2", "achievements unlocked"));
    }

    #[test]
    fn trigger_progresso_retroarch() {
        assert!(is_progress_trigger("retroarch", "achievements unlocked"));
        assert!(is_progress_trigger("retroarch", "3 obiettivi sbloccati"));
        assert!(is_progress_trigger("dolphin", "achievements unlocked"));
        assert!(!is_progress_trigger("retroarch", "Game 1 loaded"));
    }

    #[test]
    fn riconosce_la_chiusura_del_gioco() {
        assert!(is_game_unload("[INFO] Game unloaded"));
        assert!(is_game_unload("Game closed by user"));
        assert!(is_game_unload("GAME STOPPED"));
        assert!(!is_game_unload("[INFO] [RCHEEVOS] Game 4033 loaded"));
        assert!(!is_game_unload("Awarding achievement 12345: First Blood"));
    }
}
