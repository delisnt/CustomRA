use crate::logging::log_line;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, VecDeque};
use std::sync::atomic::{AtomicBool, AtomicU64};
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};
use tauri_plugin_store::StoreExt;

/// Quanti achievement restano nello storico.
pub(crate) const HISTORY_LIMIT: usize = 20;
/// File in cui viene salvato lo storico degli achievement.
pub(crate) const HISTORY_STORE: &str = "history.json";
pub(crate) const HISTORY_KEY: &str = "achievements";
/// Le statistiche del profilo cambiano lentamente: le teniamo in memoria per
/// due minuti, così tornare sulla Dashboard non ripete tre chiamate all'API.
pub(crate) const STATS_CACHE_TTL: Duration = Duration::from_secs(120);

/// File e chiave della preferenza di apertura automatica del pannello.
pub(crate) const PANEL_STORE: &str = "panel.json";
pub(crate) const PANEL_AUTO_OPEN_KEY: &str = "auto_open";
pub(crate) const PANEL_SHORTCUT_KEY: &str = "shortcut";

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
    /// Gioco in cui è stato sbloccato; vuoto per lo storico salvato prima.
    #[serde(default)]
    pub game_title: String,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct GameStatus {
    pub game_id: u32,
    pub game_title: String,
    pub game_icon: String,
    pub unlocked: u32,
    pub total: u32,
    /// La partita è in modalità hardcore (riga "hardcore enabled" del log).
    pub hardcore: bool,
}

/// Statistiche del profilo RetroAchievements mostrate dalla Dashboard.
#[derive(Serialize, Deserialize, Clone)]
pub struct UserStats {
    pub username: String,
    /// URL dell'avatar del profilo (stringa vuota se assente).
    pub avatar: String,
    /// Secondi Unix dell'ultima lettura delle statistiche.
    pub fetched_at: u64,
    pub total_points: i64,
    pub true_points: i64,
    /// Posizione nella classifica generale, se l'utente è classificato.
    pub rank: Option<u32>,
    /// Quanti utenti entrano nella classifica.
    pub total_ranked: Option<u32>,
    /// Giochi con almeno un achievement sbloccato (totale dell'account).
    pub games_played: u32,
    /// Giochi con tutti gli achievement sbloccati (mastery/completion).
    pub games_completed: u32,
    /// Giochi portati a termine senza il 100%.
    pub games_beaten: u32,
    /// Gli ultimi giochi completati al 100%, dal più recente.
    pub recent_completions: Vec<Completion>,
}

/// Un gioco completato al 100%, con la data del premio.
#[derive(Serialize, Deserialize, Clone)]
pub struct Completion {
    pub title: String,
    pub icon: String,
    pub console_name: String,
    /// Data ISO del premio (stringa vuota se assente).
    pub awarded_at: String,
}

/// Statistiche in cache insieme all'istante in cui sono state lette.
pub struct StatsCache {
    pub at: Instant,
    pub stats: UserStats,
}

/// Come agganciare la finestra dell'emulatore: per titolo (RetroArch, Dolphin)
/// oppure per nome processo (PCSX2, che cambia titolo col gioco). Le varianti
/// sono mutuamente esclusive anche nel JSON: `{"windowTitle": "..."}` oppure
/// `{"processName": "..."}`.
#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub enum WindowTarget {
    WindowTitle(String),
    ProcessName(String),
}

impl<'de> Deserialize<'de> for WindowTarget {
    /// Accetta sia il formato nuovo (una sola chiave) sia quello vecchio, dove
    /// `windowTitle` e `processName` erano entrambi presenti e uno era vuoto.
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        #[derive(Deserialize)]
        struct Fields {
            #[serde(rename = "windowTitle", default)]
            window_title: String,
            #[serde(rename = "processName", default)]
            process_name: String,
        }

        let fields = Fields::deserialize(deserializer)?;

        let process_name = fields.process_name.trim();
        if !process_name.is_empty() {
            return Ok(WindowTarget::ProcessName(process_name.to_string()));
        }

        let window_title = fields.window_title.trim();
        if window_title.is_empty() {
            return Err(serde::de::Error::custom(
                "serve un titolo finestra o un nome processo",
            ));
        }

        Ok(WindowTarget::WindowTitle(window_title.to_string()))
    }
}

impl WindowTarget {
    pub fn value(&self) -> &str {
        match self {
            WindowTarget::WindowTitle(value) | WindowTarget::ProcessName(value) => value,
        }
    }
}

/// Configurazione di un singolo emulatore: percorso del log da leggere
/// e bersaglio da agganciare per l'overlay.
#[derive(Serialize, Deserialize, Clone)]
pub struct EmulatorConfig {
    pub id: String,
    pub name: String,
    #[serde(rename = "logPath")]
    pub log_path: String,
    #[serde(flatten)]
    pub target: WindowTarget,
    #[serde(default = "default_kind")]
    pub kind: String,
}

fn default_kind() -> String {
    "retroarch".into()
}

/// Un obiettivo non ancora sbloccato, per la scheda del gioco.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct MissingAchievement {
    pub id: i32,
    pub title: String,
    pub description: String,
    pub points: i32,
    /// URL completo dell'icona (vuoto se assente).
    pub badge: String,
}

/// Scheda del gioco corrente mostrata dal pannello (sola lettura).
#[derive(Serialize, Clone)]
pub struct GameCard {
    pub status: GameStatus,
    /// Obiettivi ancora da sbloccare, nell'ordine del gioco.
    pub missing: Vec<MissingAchievement>,
    /// Secondi Unix del caricamento del gioco: il frontend ne ricava la durata.
    pub started_at: u64,
    /// Obiettivi sbloccati da quando il gioco è stato caricato.
    pub session_unlocks: u32,
}

/// Il gioco in corso, come lo vede il pannello: serve a sapere se c'è qualcosa
/// da mostrare e a quale finestra agganciarsi e restituire il focus.
#[derive(Clone)]
pub struct ActiveGame {
    pub target: WindowTarget,
}

#[derive(Default)]
pub struct AppState {
    /// Preferenza: aprire il pannello da solo all'avvio del gioco. Di default
    /// no, perché il gioco può andare in pausa.
    pub panel_auto_open: AtomicBool,
    /// Combo che apre e chiude il pannello, come testo (vedi `panel.rs`).
    pub panel_shortcut: Mutex<String>,
    /// Scheda del gioco corrente (`None` senza gioco).
    pub game_card: Mutex<Option<GameCard>>,
    /// Notifiche (toast di obiettivi e completamento) silenziate per questa
    /// sessione di gioco: si riattivano da sole quando il gioco finisce.
    pub notifications_muted: AtomicBool,
    /// Gioco agganciato in questo momento (`None` se non ce n'è).
    pub active_game: Mutex<Option<ActiveGame>>,
    /// La finestra principale è stata nascosta perché è partito un gioco: alla
    /// fine del gioco torna solo se era stata lei a sparire (se l'app era in
    /// tray, resta in tray).
    pub main_hidden_by_game: Mutex<bool>,
    /// Finestra dell'emulatore a cui ridare il focus quando il pannello si
    /// chiude; `Some` solo mentre il pannello è aperto.
    pub panel_return_focus: Mutex<Option<isize>>,
    pub api_key: Mutex<Option<String>>,
    pub username: Mutex<Option<String>>,
    /// Incrementata a ogni riavvio dei watcher: i thread con una generazione
    /// vecchia si accorgono di essere obsoleti e terminano.
    pub watcher_generation: AtomicU64,
    /// Ultimo stato noto di ogni watcher, per chiave `id` dell'emulatore.
    /// Serve alla Dashboard quando si apre dopo che gli eventi sono gia' stati
    /// emessi; due emulatori possono condividere lo stesso `log_path`.
    pub watcher_statuses: Mutex<HashMap<String, WatcherStatus>>,
    /// Achievement sbloccati in questa sessione, dal piu' recente.
    pub history: Mutex<VecDeque<Achievement>>,
    /// Ultime statistiche del profilo lette dalle API, con scadenza.
    pub stats_cache: Mutex<Option<StatsCache>>,
}

/// Stato di un watcher, inviato alla Dashboard con l'evento `watcher-status`.
#[derive(Serialize, Deserialize, Clone)]
pub struct WatcherStatus {
    /// Id dell'emulatore configurato: e' la chiave univoca, perche' due
    /// emulatori possono puntare allo stesso `log_path`.
    pub id: String,
    pub emulator: String,
    pub log_path: String,
    /// `waiting` (log assente), `watching` (attivo) oppure `error`.
    pub kind: String,
    pub message: String,
}

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// Nuova scheda per il gioco appena caricato.
pub(crate) fn begin_game_card(
    app: &AppHandle,
    status: GameStatus,
    missing: Vec<MissingAchievement>,
) {
    *app.state::<AppState>().game_card.lock().unwrap() = Some(GameCard {
        status,
        missing,
        started_at: now_secs(),
        session_unlocks: 0,
    });
}

/// Registra uno sblocco: toglie l'obiettivo dai mancanti, aggiorna il
/// progresso e conta lo sblocco della sessione.
pub(crate) fn record_unlock(app: &AppHandle, achievement_id: i32, status: &GameStatus) {
    if let Some(card) = app.state::<AppState>().game_card.lock().unwrap().as_mut() {
        apply_unlock(card, achievement_id, status);
    }
}

fn apply_unlock(card: &mut GameCard, achievement_id: i32, status: &GameStatus) {
    card.missing.retain(|item| item.id != achievement_id);
    card.status = status.clone();
    card.session_unlocks += 1;
}

/// Fine del gioco: via la scheda e le notifiche tornano attive.
pub(crate) fn clear_game_card(app: &AppHandle) {
    let state = app.state::<AppState>();
    *state.game_card.lock().unwrap() = None;
    state
        .notifications_muted
        .store(false, std::sync::atomic::Ordering::Relaxed);
}

/// Credenziali correnti, come stringhe vuote quando assenti: chi chiama le API
/// deve solo controllare che non siano vuote, senza gestire gli `Option`.
pub(crate) fn current_credentials(app: &AppHandle) -> (String, String) {
    let state = app.state::<AppState>();
    let api_key = state.api_key.lock().unwrap().clone().unwrap_or_default();
    let username = state.username.lock().unwrap().clone().unwrap_or_default();
    (api_key, username)
}

/// Aggiunge un achievement allo storico, tenendo solo i piu' recenti, e lo
/// salva su disco: la Dashboard mostra gli ultimi achievement anche dopo un
/// riavvio dell'app.
pub(crate) fn remember_achievement(app: &AppHandle, achievement: &Achievement, persist: bool) {
    let state = app.state::<AppState>();
    let mut history = state.history.lock().unwrap();
    history.push_front(achievement.clone());
    history.truncate(HISTORY_LIMIT);

    // Le simulazioni di sviluppo aggiornano la UI ma non sporcano history.json.
    if persist {
        if let Ok(store) = app.store(HISTORY_STORE) {
            store.set(
                HISTORY_KEY,
                serde_json::json!(history.iter().collect::<Vec<_>>()),
            );
            if let Err(e) = store.save() {
                log_line!("Salvataggio storico achievement fallito: {}", e);
            }
        }
    }
}

#[cfg(test)]
mod game_card_tests {
    use super::*;

    fn status(unlocked: u32) -> GameStatus {
        GameStatus {
            game_id: 1,
            game_title: "Sonic".into(),
            game_icon: String::new(),
            unlocked,
            total: 3,
            hardcore: false,
        }
    }

    fn missing(id: i32) -> MissingAchievement {
        MissingAchievement {
            id,
            title: format!("Obiettivo {}", id),
            description: String::new(),
            points: 5,
            badge: String::new(),
        }
    }

    #[test]
    fn uno_sblocco_toglie_l_obiettivo_e_aggiorna_il_progresso() {
        let mut card = GameCard {
            status: status(0),
            missing: vec![missing(1), missing(2), missing(3)],
            started_at: 0,
            session_unlocks: 0,
        };

        apply_unlock(&mut card, 2, &status(1));

        let ids: Vec<i32> = card.missing.iter().map(|m| m.id).collect();
        assert_eq!(ids, vec![1, 3]);
        assert_eq!(card.status.unlocked, 1);
        assert_eq!(card.session_unlocks, 1);
    }

    #[test]
    fn uno_sblocco_di_un_obiettivo_sconosciuto_conta_comunque() {
        let mut card = GameCard {
            status: status(0),
            missing: vec![missing(1)],
            started_at: 0,
            session_unlocks: 0,
        };

        apply_unlock(&mut card, 99, &status(1));

        assert_eq!(card.missing.len(), 1);
        assert_eq!(card.session_unlocks, 1);
    }
}
