//! Lettura dei log degli emulatori: riconosce gioco caricato e achievement
//! sbloccati, chiama le API e emette gli eventi verso l'overlay.

use crate::config::{default_emulators, load_emulators};
use crate::logging::log_line;
use crate::overlay::{hide_overlay, sync_overlay_position};
use crate::panel;
use crate::retroachievements::{get_achievement, get_game_progress};
use crate::state::{
    begin_game_card, clear_game_card, current_credentials, record_unlock, remember_achievement,
    ActiveGame, AppState, GameStatus, MissingAchievement, WatcherStatus, WindowTarget,
};
use crate::win32::find_target_window;
use std::collections::VecDeque;
use std::fs::File;
use std::io::{BufRead, BufReader, Read, Seek, SeekFrom};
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
/// Gioco caricato: la Dashboard mostra il titolo e l'Overlay il toast di stato.
const GAME_LOADED_EVENT: &str = "game-loaded";
/// Progresso aggiornato: lo ascolta solo la Dashboard, cosi' il contatore
/// resta corretto senza mostrare un toast di stato gioco a ogni sblocco.
const GAME_PROGRESS_EVENT: &str = "game-progress-updated";
/// Gioco chiuso: la Dashboard torna a "Nessun gioco rilevato".
const GAME_UNLOADED_EVENT: &str = "game-unloaded";
/// Ultimo obiettivo sbloccato: l'Overlay mostra un toast di completamento.
const GAME_COMPLETED_EVENT: &str = "game-completed";

/// Quanti id di achievement ricordare per non duplicare i toast quando il log
/// viene riletto (rotazione, troncamento o errore di lettura).
const RECENT_AWARD_LIMIT: usize = 128;

/// Quanti byte del fondo del log leggere all'avvio per capire se c'è già una
/// sessione in corso (RAbuddy può partire dopo l'emulatore). Quattro megabyte
/// coprono ampiamente una sessione anche quando il log viene accodato.
const RECOVERY_TAIL_BYTES: u64 = 4 * 1024 * 1024;

fn emit_watcher_status(
    app: &AppHandle,
    emulator_id: &str,
    emulator: &str,
    log_path: &str,
    kind: &str,
    message: String,
) {
    let status = WatcherStatus {
        id: emulator_id.to_string(),
        emulator: emulator.to_string(),
        log_path: log_path.to_string(),
        kind: kind.to_string(),
        message,
    };

    app.state::<AppState>()
        .watcher_statuses
        .lock()
        .unwrap()
        .insert(status.id.clone(), status.clone());

    let _ = app.emit(WATCHER_STATUS_EVENT, status);
}

/// Chiude la sessione di gioco: nasconde l'overlay e avvisa la Dashboard, che
/// altrimenti continuerebbe a mostrare l'ultimo gioco come se fosse in corso.
fn unload_game(app: &AppHandle) {
    hide_overlay(app);
    clear_game_card(app);
    // Le notifiche silenziate per questo gioco tornano attive (il frontend lo
    // legge dall'evento).
    let _ = app.emit("notifications-muted", false);
    panel::set_active_game(app, None);
    let _ = app.emit(GAME_UNLOADED_EVENT, ());
}

/// Se l'ultimo stato era `error`, il primo evento letto con successo riporta il
/// watcher a `watching`: un errore transitorio non deve lasciare la Dashboard
/// rossa per sempre.
fn clear_watcher_error(app: &AppHandle, emulator_id: &str, emulator: &str, log_path: &str) {
    let is_error = app
        .state::<AppState>()
        .watcher_statuses
        .lock()
        .unwrap()
        .get(emulator_id)
        .is_some_and(|status| status.kind == "error");

    if is_error {
        emit_watcher_status(
            app,
            emulator_id,
            emulator,
            log_path,
            "watching",
            "Monitoraggio attivo".into(),
        );
    }
}

fn parse_game_loaded(line: &str) -> Option<(u32, bool)> {
    // "[INFO] [RCHEEVOS] Game 4033 loaded, hardcore enabled"
    let id = line
        .split("Game ")
        .nth(1)?
        .split_whitespace()
        .next()?
        .parse::<u32>()
        .ok()?;
    let hardcore = line.to_lowercase().contains("hardcore enabled");
    Some((id, hardcore))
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
/// lo storico del file. Se l'ultima riga non è terminata, parte dal suo inizio
/// così non la legge troncata.
fn open_log_at_end(log_path: &str) -> Option<BufReader<File>> {
    let mut file = File::open(log_path).ok()?;
    let len = file.metadata().ok()?.len();
    let position = last_line_start(&mut file, len).unwrap_or(len);
    let mut reader = BufReader::new(file);
    reader.seek(SeekFrom::Start(position)).ok()?;
    Some(reader)
}

const LINE_SCAN_CHUNK: usize = 4096;

/// Posizione in cui inizia l'ultima riga del file: se il file finisce con
/// `\n`, è la fine; altrimenti è l'inizio della riga incompleta.
fn last_line_start<R: Read + Seek>(reader: &mut R, len: u64) -> std::io::Result<u64> {
    if len == 0 {
        return Ok(0);
    }

    let mut position = len;
    let mut buffer = [0u8; LINE_SCAN_CHUNK];
    while position > 0 {
        let chunk_start = position.saturating_sub(LINE_SCAN_CHUNK as u64);
        let chunk_len = (position - chunk_start) as usize;
        reader.seek(SeekFrom::Start(chunk_start))?;
        reader.read_exact(&mut buffer[..chunk_len])?;
        if let Some(index) = buffer[..chunk_len].iter().rposition(|&byte| byte == b'\n') {
            return Ok(chunk_start + index as u64 + 1);
        }
        position = chunk_start;
    }
    Ok(0)
}

fn reopen_from_start(log_path: &str) -> Option<BufReader<File>> {
    File::open(log_path).ok().map(BufReader::new)
}

/// Riapre il log alla posizione indicata, senza rileggere cio' che e' gia'
/// stato processato.
fn reopen_at(log_path: &str, position: u64) -> Option<BufReader<File>> {
    let file = File::open(log_path).ok()?;
    let mut reader = BufReader::new(file);
    reader.seek(SeekFrom::Start(position)).ok()?;
    Some(reader)
}

/// Legge una riga completa. I log degli emulatori non sono sempre UTF-8, quindi
/// si leggono i byte e si convertono in modo lossy invece di far fallire la
/// lettura. Una riga senza `\n` viene rimessa in attesa: l'emulatore potrebbe
/// averla scritta solo a meta'.
fn read_next_line<R: BufRead + Seek>(reader: &mut R) -> std::io::Result<Option<String>> {
    let mut bytes = Vec::new();
    let read = reader.read_until(b'\n', &mut bytes)?;
    if read == 0 {
        return Ok(None);
    }
    if !bytes.ends_with(b"\n") {
        reader.seek(SeekFrom::Current(-(read as i64)))?;
        return Ok(None);
    }
    Ok(Some(String::from_utf8_lossy(&bytes).into_owned()))
}

#[cfg(windows)]
fn metadata_identity(metadata: &std::fs::Metadata) -> u64 {
    use std::os::windows::fs::MetadataExt;
    metadata.creation_time()
}

#[cfg(not(windows))]
fn metadata_identity(_metadata: &std::fs::Metadata) -> u64 {
    0
}

fn log_file_identity(log_path: &str) -> Option<u64> {
    std::fs::metadata(log_path)
        .ok()
        .map(|metadata| metadata_identity(&metadata))
}

/// Vero se il file è stato troncato o sostituito da un altro file.
fn should_reopen(known: Option<u64>, current: u64, len: u64, position: u64) -> bool {
    len < position || known.is_some_and(|identity| identity != current)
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
    emulator_id: &str,
    emulator: &str,
    log_path: &str,
) -> Option<BufReader<File>> {
    emit_watcher_status(
        app,
        emulator_id,
        emulator,
        log_path,
        "waiting",
        format!("Log non trovato: {}", log_path),
    );
    log_line!("Log '{}' non disponibile: attendo che compaia", log_path);
    loop {
        if is_stale(app, generation) {
            return None;
        }
        if let Some(reader) = open_log_at_end(log_path) {
            emit_watcher_status(
                app,
                emulator_id,
                emulator,
                log_path,
                "watching",
                "Monitoraggio attivo".into(),
            );
            log_line!("Log '{}' trovato, avvio il monitoraggio", log_path);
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
    emulator_id: &str,
    emulator: &str,
    log_path: &str,
    reader: &mut BufReader<File>,
) -> bool {
    match wait_for_log(app, generation, emulator_id, emulator, log_path) {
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
            log_line!("Runtime async non disponibile: {}", e);
            None
        }
    }
}

/// Recupera titolo, icona e progressi del gioco dalle API. Se le credenziali
/// mancano o la chiamata fallisce restituisce un fallback e pubblica lo stato
/// di errore, cosi' la Dashboard non resta muta.
fn load_game_status(
    app: &AppHandle,
    rt: &Runtime,
    emulator_id: &str,
    emulator: &str,
    log_path: &str,
    game_id: u32,
    hardcore: bool,
) -> (GameStatus, Vec<MissingAchievement>) {
    let (api_key, username) = current_credentials(app);
    let fallback = || {
        (
            GameStatus {
                game_id,
                game_title: format!("Game {}", game_id),
                game_icon: String::new(),
                unlocked: 0,
                total: 0,
                hardcore,
            },
            Vec::new(),
        )
    };

    if api_key.is_empty() || username.is_empty() {
        log_line!("Credenziali RA non impostate, salto il recupero progresso gioco");
        emit_watcher_status(
            app,
            emulator_id,
            emulator,
            log_path,
            "error",
            "Credenziali RetroAchievements non impostate".into(),
        );
        return fallback();
    }

    match rt.block_on(get_game_progress(game_id, &api_key, &username)) {
        Ok(progress) => (
            GameStatus {
                game_id,
                game_title: progress.title,
                game_icon: progress.icon,
                unlocked: progress.unlocked,
                total: progress.total,
                hardcore,
            },
            progress.missing,
        ),
        Err(e) => {
            log_line!("Errore recupero progresso gioco: {}", e);
            emit_watcher_status(
                app,
                emulator_id,
                emulator,
                log_path,
                "error",
                format!("Errore RetroAchievements: {}", e),
            );
            fallback()
        }
    }
}

/// Il log e' la fonte autorevole dello sblocco: incrementiamo il contatore
/// senza superare il totale noto. Con totale 0 (credenziali mancanti o API
/// fallita) lo lasciamo invariato, per non mostrare un progresso inventato.
fn increment_unlocked(status: &mut GameStatus) -> bool {
    if status.total > 0 && status.unlocked < status.total {
        status.unlocked += 1;
        true
    } else {
        false
    }
}

fn is_game_completed(status: &GameStatus) -> bool {
    status.total > 0 && status.unlocked >= status.total
}

/// Vero se il log segnala un gioco diverso da quello attivo: in quel caso il
/// vecchio stato non deve essere usato per gli achievement del nuovo gioco.
fn is_new_game(active: Option<&GameStatus>, game_id: u32) -> bool {
    active.is_some_and(|status| status.game_id != game_id)
}

/// Vero se l'id e' gia' stato gestito: evita toast e incrementi doppi quando
/// il file viene riletto da capo. Ricorda solo gli ultimi `RECENT_AWARD_LIMIT`.
fn already_awarded(recent: &mut VecDeque<u32>, id: u32) -> bool {
    if recent.contains(&id) {
        return true;
    }
    recent.push_back(id);
    if recent.len() > RECENT_AWARD_LIMIT {
        recent.pop_front();
    }
    false
}

/// Legge in continuo il file di log di UN emulatore ed emette gli eventi
/// verso l'overlay. Ogni emulatore configurato ha il proprio thread.
fn watch_log(
    app: AppHandle,
    generation: u64,
    emulator_id: String,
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
    let mut reader = match wait_for_log(&app, generation, &emulator_id, &emulator, &log_path) {
        Some(reader) => reader,
        // Watcher riavviato mentre aspettavamo il file: questo thread ha finito.
        None => return,
    };

    let mut known_identity = log_file_identity(&log_path);
    let mut pending_game_id: Option<u32> = None;
    let mut pending_hardcore = false;
    // Stato del gioco attivo: serve a riallineare l'overlay e ad aggiornare il
    // contatore degli obiettivi senza rifare una chiamata API a ogni sblocco.
    let mut active_status: Option<GameStatus> = None;
    // Id gia' gestiti: se il log viene riletto non si duplicano i toast.
    let mut recent_awards: VecDeque<u32> = VecDeque::new();
    let mut last_sync = Instant::now();

    // RAbuddy può partire a partita già iniziata (riavvio o aggiornamento): il
    // log non riceverà un nuovo "Game loaded", quindi la sessione va
    // ricostruita dal fondo. Niente apertura automatica né finestra principale
    // nascosta, e niente toast per gli sblocchi già avvenuti.
    let tracked_card = app.state::<AppState>().game_card.lock().unwrap().clone();
    if find_target_window(&target).is_some() {
        if let Some(recovered) = recover_session(&log_path, RECOVERY_TAIL_BYTES) {
            if let Some(card) = tracked_card
                .as_ref()
                .filter(|card| card.status.game_id == recovered.game_id)
            {
                // Watcher riavviato a partita in corso: conserva la scheda e
                // riprendi solo il contatore degli sblocchi.
                active_status = Some(card.status.clone());
            } else if tracked_card.is_none() {
                let (status, missing) = load_game_status(
                    &app,
                    rt,
                    &emulator_id,
                    &emulator,
                    &log_path,
                    recovered.game_id,
                    recovered.hardcore,
                );
                // Prima la scheda: se il pannello si apre subito ha già i dati.
                begin_game_card(&app, status.clone(), missing);
                panel::attach_active_game(
                    &app,
                    ActiveGame {
                        target: target.clone(),
                    },
                );
                let _ = app.emit(GAME_PROGRESS_EVENT, status.clone());
                active_status = Some(status);
                log_line!(
                    "Sessione già in corso rilevata: gioco {}",
                    recovered.game_id
                );
            }

            if active_status.is_some() {
                // Le righe del fondo sono già state lette: riparti dopo di
                // esse, altrimenti un "Game loaded" appena scritto verrebbe
                // processato una seconda volta.
                let _ = reader.seek(SeekFrom::Start(recovered.scanned_to));
                // Semina la deduplica: una rilettura del log non deve
                // rimandare i toast di sblocchi già premiati.
                for id in recovered.awarded {
                    let _ = already_awarded(&mut recent_awards, id);
                }
            }
        }
    }

    loop {
        // Config modificata e watcher riavviati: questo thread e' obsoleto.
        if is_stale(&app, generation) {
            return;
        }

        // Se l'emulatore si sposta o cambia risoluzione l'overlay resta indietro:
        // riallinealo mentre un gioco e' in corso.
        if active_status.is_some() && last_sync.elapsed() >= OVERLAY_RESYNC_INTERVAL {
            sync_overlay_position(&app, &target);
            last_sync = Instant::now();
        }

        match read_next_line(&mut reader) {
            Ok(None) => {
                match std::fs::metadata(&log_path) {
                    Ok(metadata) => {
                        let position = reader.stream_position().unwrap_or(0);
                        let identity = metadata_identity(&metadata);
                        if should_reopen(known_identity, identity, metadata.len(), position) {
                            // Log troncato o sostituito: riparti dall'inizio.
                            if let Some(fresh) = reopen_from_start(&log_path) {
                                reader = fresh;
                            }
                        }
                        known_identity = Some(identity);
                    }
                    // File sparito (emulatore chiuso): non lasciare l'overlay
                    // a schermo mentre si aspetta che il log ricompaia.
                    Err(_) => {
                        active_status = None;
                        pending_game_id = None;
                        pending_hardcore = false;
                        unload_game(&app);
                        if !refresh_reader(
                            &app,
                            generation,
                            &emulator_id,
                            &emulator,
                            &log_path,
                            &mut reader,
                        ) {
                            return;
                        }
                        known_identity = log_file_identity(&log_path);
                    }
                }
                thread::sleep(Duration::from_millis(500));
                continue;
            }
            Ok(Some(line)) => {
                clear_watcher_error(&app, &emulator_id, &emulator, &log_path);

                // "Game X loaded" ha lo stesso formato su RetroArch e PCSX2
                if line.contains("loaded") && line.contains("Game ") {
                    if let Some((id, hardcore)) = parse_game_loaded(&line) {
                        if is_new_game(active_status.as_ref(), id) {
                            active_status = None;
                            hide_overlay(&app);
                        }
                        pending_game_id = Some(id);
                        pending_hardcore = hardcore;
                    }
                }

                // Uscita dal gioco: l'id non deve sopravvivere alla sessione,
                // altrimenti un trigger del gioco successivo mostrerebbe i dati vecchi.
                // Va nascosto anche l'overlay: resta always-on-top e click-through.
                if is_game_unload(&line) {
                    pending_game_id = None;
                    pending_hardcore = false;
                    active_status = None;
                    unload_game(&app);
                }

                // --- Stato gioco / totale achievement (formato diverso per emulatore) ---
                if is_progress_trigger(&kind, &line) {
                    if let Some(game_id) = pending_game_id.take() {
                        let hardcore = pending_hardcore;
                        pending_hardcore = false;
                        let (status, missing) = load_game_status(
                            &app,
                            rt,
                            &emulator_id,
                            &emulator,
                            &log_path,
                            game_id,
                            hardcore,
                        );

                        sync_overlay_position(&app, &target);
                        panel::set_active_game(
                            &app,
                            Some(ActiveGame {
                                target: target.clone(),
                            }),
                        );
                        begin_game_card(&app, status.clone(), missing);
                        let _ = app.emit(GAME_LOADED_EVENT, status.clone());
                        active_status = Some(status);
                    }
                }

                // --- Sblocco achievement: stesso formato per entrambi ---
                if line.contains("Awarding achievement") {
                    if let Some(id) = find_id(&line) {
                        // Il log puo' essere riletto (rotazione o errore): lo
                        // stesso id non deve produrre un secondo toast.
                        if !already_awarded(&mut recent_awards, id) {
                            sync_overlay_position(&app, &target);

                            // Il log e' la fonte autorevole dello sblocco: aggiorna
                            // subito il contatore, anche se la chiamata API per i
                            // dettagli dovesse fallire.
                            let completed_status = if let Some(status) = active_status.as_mut() {
                                let incremented = increment_unlocked(status);
                                record_unlock(&app, id as i32, status);
                                let _ = app.emit(GAME_PROGRESS_EVENT, status.clone());
                                if incremented && is_game_completed(status) {
                                    Some(status.clone())
                                } else {
                                    None
                                }
                            } else {
                                None
                            };

                            let (api_key, username) = current_credentials(&app);

                            if !api_key.is_empty() && !username.is_empty() {
                                match rt.block_on(get_achievement(id, &api_key, &username)) {
                                    Ok(mut result) => {
                                        // Il gioco corrente è la fonte del titolo: l'API
                                        // dell'achievement non lo restituisce.
                                        if let Some(status) = active_status.as_ref() {
                                            result.game_title = status.game_title.clone();
                                        }
                                        remember_achievement(&app, &result, true);
                                        let _ = app.emit("achievement-sent", result);
                                    }
                                    Err(e) => {
                                        log_line!("Errore recupero achievement: {}", e);
                                        emit_watcher_status(
                                            &app,
                                            &emulator_id,
                                            &emulator,
                                            &log_path,
                                            "error",
                                            format!("Errore RetroAchievements: {}", e),
                                        );
                                    }
                                }
                            } else {
                                log_line!("Credenziali RA non impostate, salto il recupero dettagli achievement");
                                emit_watcher_status(
                                    &app,
                                    &emulator_id,
                                    &emulator,
                                    &log_path,
                                    "error",
                                    "Credenziali RetroAchievements non impostate".into(),
                                );
                            }

                            // Dopo achievement-sent: il completamento non deve
                            // comparire prima dell'ultimo achievement.
                            if let Some(status) = completed_status {
                                let _ = app.emit(GAME_COMPLETED_EVENT, status);
                            }
                        }
                    }
                }
            }
            Err(e) => {
                log_line!("Errore di lettura su '{}': {}", log_path, e);
                emit_watcher_status(
                    &app,
                    &emulator_id,
                    &emulator,
                    &log_path,
                    "error",
                    format!("Errore di lettura del log: {}", e),
                );
                // Riapri alla posizione raggiunta, non dall'inizio: rileggere
                // tutto duplicherebbe toast e storico per le righe gia' viste.
                // Se la posizione non e' recuperabile, meglio perdere qualche
                // riga che ripeterla.
                let reopened = match reader.stream_position() {
                    Ok(position) => reopen_at(&log_path, position),
                    Err(_) => open_log_at_end(&log_path),
                };
                match reopened {
                    Some(fresh) => {
                        reader = fresh;
                        known_identity = log_file_identity(&log_path);
                    }
                    None => {
                        // Il file non si riapre: emulatore chiuso, nascondi
                        // l'overlay e svuota la Dashboard.
                        active_status = None;
                        pending_game_id = None;
                        pending_hardcore = false;
                        unload_game(&app);
                        if !refresh_reader(
                            &app,
                            generation,
                            &emulator_id,
                            &emulator,
                            &log_path,
                            &mut reader,
                        ) {
                            return;
                        }
                        known_identity = log_file_identity(&log_path);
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
        log_line!("Configurazione emulatori non leggibile: {}", e);
        default_emulators()
    });

    for emulator in emulators {
        let handle = app.clone();
        thread::spawn(move || {
            watch_log(
                handle,
                generation,
                emulator.id,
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

/// Stato ricavato dal fondo del log quando RAbuddy parte a partita già
/// iniziata: l'ultimo gioco caricato (se non seguito da un'uscita) e gli
/// achievement già premiati, per non duplicarne i toast.
#[derive(Debug, PartialEq)]
struct RecoveredSession {
    game_id: u32,
    hardcore: bool,
    awarded: Vec<u32>,
    /// Fine del file al momento della lettura: il watcher riparte da qui per
    /// non riprocessare le righe già viste (niente toast doppi all'avvio).
    scanned_to: u64,
}

/// Legge la coda del log e ricostruisce la sessione in corso. `tail_bytes`
/// limita la lettura: se il caricamento del gioco è più indietro, non c'è
/// sessione da recuperare (il prossimo "Game loaded" farà partire tutto).
fn recover_session(log_path: &str, tail_bytes: u64) -> Option<RecoveredSession> {
    let mut file = File::open(log_path).ok()?;
    let len = file.metadata().ok()?.len();
    let start = len.saturating_sub(tail_bytes);
    file.seek(SeekFrom::Start(start)).ok()?;

    let mut bytes = Vec::new();
    file.read_to_end(&mut bytes).ok()?;
    let text = String::from_utf8_lossy(&bytes);

    let mut lines = text.split('\n');
    if start > 0 {
        // Il taglio può cadere a metà riga: la prima è inaffidabile.
        lines.next();
    }

    let mut loaded: Option<(u32, bool)> = None;
    let mut awarded: VecDeque<u32> = VecDeque::new();
    for line in lines {
        if line.contains("loaded") && line.contains("Game ") {
            if let Some((game_id, hardcore)) = parse_game_loaded(line) {
                loaded = Some((game_id, hardcore));
            }
        }
        if is_game_unload(line) {
            loaded = None;
        }
        if line.contains("Awarding achievement") {
            if let Some(id) = find_id(line) {
                if !awarded.contains(&id) {
                    awarded.push_back(id);
                    if awarded.len() > RECENT_AWARD_LIMIT {
                        awarded.pop_front();
                    }
                }
            }
        }
    }

    loaded.map(|(game_id, hardcore)| RecoveredSession {
        game_id,
        hardcore,
        awarded: awarded.into_iter().collect(),
        scanned_to: len,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn parse_game_loaded_estrae_l_id() {
        assert_eq!(
            parse_game_loaded("[INFO] [RCHEEVOS] Game 4033 loaded, hardcore enabled"),
            Some((4033, true))
        );
        assert_eq!(parse_game_loaded("[INFO] Game 7 loaded"), Some((7, false)));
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

    fn game_status(unlocked: u32, total: u32) -> GameStatus {
        GameStatus {
            game_id: 4033,
            game_title: "Sonic".into(),
            game_icon: String::new(),
            unlocked,
            total,
            hardcore: false,
        }
    }

    #[test]
    fn incrementa_gli_obiettivi_sbloccati() {
        let mut status = game_status(2, 10);
        assert!(increment_unlocked(&mut status));
        assert_eq!(status.unlocked, 3);
    }

    #[test]
    fn non_supera_il_totale_degli_obiettivi() {
        let mut status = game_status(10, 10);
        assert!(!increment_unlocked(&mut status));
        assert_eq!(status.unlocked, 10);
    }

    #[test]
    fn non_incrementa_senza_totale_noto() {
        let mut status = game_status(0, 0);
        assert!(!increment_unlocked(&mut status));
        assert_eq!(status.unlocked, 0);
    }

    #[test]
    fn riconosce_il_gioco_completato() {
        assert!(is_game_completed(&game_status(10, 10)));
        assert!(!is_game_completed(&game_status(9, 10)));
        assert!(!is_game_completed(&game_status(0, 0)));
    }

    #[test]
    fn riconosce_un_gioco_diverso() {
        let status = game_status(0, 10);
        assert!(!is_new_game(Some(&status), 4033));
        assert!(is_new_game(Some(&status), 1));
        assert!(!is_new_game(None, 4033));
    }

    #[test]
    fn legge_righe_non_utf8_senza_errore() {
        let mut reader = Cursor::new(b"riga valida\nAwarding achievement 1: caf\xe9\n".to_vec());

        assert_eq!(
            read_next_line(&mut reader).unwrap().as_deref(),
            Some("riga valida\n")
        );
        let line = read_next_line(&mut reader).unwrap().unwrap();
        assert!(line.contains("Awarding achievement 1"));
        assert_eq!(read_next_line(&mut reader).unwrap(), None);
    }

    #[test]
    fn attende_una_riga_incompleta() {
        let mut reader = Cursor::new(b"Game 4033 loa".to_vec());
        assert_eq!(read_next_line(&mut reader).unwrap(), None);

        // Il resto arriva dopo: la riga si legge intera, non a meta'.
        reader.get_mut().extend_from_slice(b"ded\n");
        assert_eq!(
            read_next_line(&mut reader).unwrap().as_deref(),
            Some("Game 4033 loaded\n")
        );
    }

    #[test]
    fn ignora_gli_sblocchi_gia_visti() {
        let mut recent = VecDeque::new();
        assert!(!already_awarded(&mut recent, 1));
        assert!(already_awarded(&mut recent, 1));
        assert!(!already_awarded(&mut recent, 2));
    }

    #[test]
    fn trova_l_inizio_dell_ultima_riga() {
        let mut complete = Cursor::new(b"abc\ndef\n".to_vec());
        assert_eq!(last_line_start(&mut complete, 8).unwrap(), 8);

        let mut partial = Cursor::new(b"abc\ndef".to_vec());
        assert_eq!(last_line_start(&mut partial, 7).unwrap(), 4);

        let mut no_newline = Cursor::new(b"abc".to_vec());
        assert_eq!(last_line_start(&mut no_newline, 3).unwrap(), 0);

        let mut empty = Cursor::new(Vec::new());
        assert_eq!(last_line_start(&mut empty, 0).unwrap(), 0);
    }

    #[test]
    fn riapre_il_log_se_cambia_o_si_accorcia() {
        assert!(should_reopen(Some(1), 2, 100, 50));
        assert!(should_reopen(Some(1), 1, 40, 50));
        assert!(!should_reopen(Some(1), 1, 100, 50));
        assert!(!should_reopen(None, 1, 100, 50));
    }

    fn write_temp_log(name: &str, contents: &[u8]) -> std::path::PathBuf {
        let path = std::env::temp_dir().join(format!(
            "rabuddy_recover_{}_{}.log",
            std::process::id(),
            name
        ));
        std::fs::write(&path, contents).unwrap();
        path
    }

    #[test]
    fn ricostruisce_la_sessione_dal_fondo_del_log() {
        let path = write_temp_log(
            "sessione",
            b"Game 1 loaded\nGame unloaded\nGame 42 loaded, hardcore enabled\nAwarding achievement 7: First\n",
        );
        let recovered = recover_session(path.to_str().unwrap(), 1024).unwrap();

        assert_eq!(recovered.game_id, 42);
        assert!(recovered.hardcore);
        assert_eq!(recovered.awarded, vec![7]);
        assert_eq!(
            recovered.scanned_to,
            std::fs::metadata(&path).unwrap().len()
        );
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn un_gioco_chiuso_non_lascia_una_sessione() {
        let path = write_temp_log("chiuso", b"Game 42 loaded\nGame unloaded\n");

        assert_eq!(recover_session(path.to_str().unwrap(), 1024), None);
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn gli_sblocchi_nel_fondo_non_si_duplicano() {
        let path = write_temp_log(
            "dedup",
            b"Game 42 loaded\nAwarding achievement 7: First\nAwarding achievement 7: First\nAwarding achievement 8: Second\n",
        );
        let recovered = recover_session(path.to_str().unwrap(), 1024).unwrap();

        assert_eq!(recovered.awarded, vec![7, 8]);
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn il_taglio_della_coda_salta_la_prima_riga_incompleta() {
        // La coda parte dentro la riga di "Game 99": viene scartata, ma il
        // caricamento successivo resta leggibile.
        let path = write_temp_log("taglio", b"Game 99 loaded\nGame 42 loaded\n");
        let recovered = recover_session(path.to_str().unwrap(), 16).unwrap();

        assert_eq!(recovered.game_id, 42);
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn un_log_senza_gioco_caricato_non_ha_sessione() {
        let path = write_temp_log("vuoto", b"Loading shaders...\n");

        assert_eq!(recover_session(path.to_str().unwrap(), 1024), None);
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn un_log_inesistente_non_ha_sessione() {
        let path = std::env::temp_dir().join(format!(
            "rabuddy_recover_assente_{}.log",
            std::process::id()
        ));
        let _ = std::fs::remove_file(&path);

        assert_eq!(recover_session(path.to_str().unwrap(), 1024), None);
    }
}
