# Backend (Rust)

Il backend sta in `src-tauri/src/` (la `main.rs` chiama solo
`rabuddy_lib::run()`). Il crate si chiama `rabuddy`, la libreria
`rabuddy_lib`.

## Panoramica

```
src/
├── lib.rs                  run() + setup() + invoke_handler
├── commands.rs             comandi Tauri invocabili dal frontend
├── state.rs                AppState, tipi condivisi, costanti dello store
├── config.rs               credenziali/emulatori su plugin-store, env vars
├── secret.rs               cifratura DPAPI dei segreti
├── win32.rs                aggancio finestre (EnumWindows, client rect)
├── overlay.rs              posizione e visibilità della finestra overlay
├── panel.rs                finestra a pannello: combo globale configurabile (default F10), guardie, apertura sopra
│                           l'emulatore, focus restituito alla chiusura
├── tray.rs                 icona tray e menu Mostra/Esci
├── watcher.rs              thread dei log, parsing righe, emissione eventi
└── retroachievements.rs    client HTTP + API RetroAchievements
```

Ogni modulo espone solo il necessario (`pub(crate)`); i comandi Tauri sono
`pub` perché la macro `generate_handler!` deve poterli riferire come
`commands::nome_comando`.

## AppState

```rust
pub struct AppState {
    pub api_key: Mutex<Option<String>>,
    pub username: Mutex<Option<String>>,
    pub watcher_generation: AtomicU64,
    pub watcher_statuses: Mutex<HashMap<String, WatcherStatus>>,
    pub history: Mutex<VecDeque<Achievement>>,
    pub stats_cache: Mutex<Option<StatsCache>>,
    pub panel_auto_open: AtomicBool,
    pub panel_shortcut: Mutex<String>,
    pub game_card: Mutex<Option<GameCard>>,
    pub notifications_muted: AtomicBool,
    pub active_game: Mutex<Option<ActiveGame>>,
    pub main_hidden_by_game: Mutex<bool>,
    pub panel_return_focus: Mutex<Option<isize>>,
}
```

- `api_key` / `username`: credenziali tenute in memoria dopo l'avvio (la chiave
  viene decifrata da `credentials.json`).
- `watcher_generation`: generazione corrente dei watcher. Ogni riavvio la
  incrementa; i thread vecchi la confrontano con la propria e terminano.
- `watcher_statuses`: ultimo stato noto per `id` dell'emulatore, letto dalla
  Dashboard. La chiave è l'id e non `log_path`: due emulatori possono puntare
  allo stesso file di log.
- `history`: ultimi 20 achievement sbloccati (dal più recente), alimentato da
  `remember_achievement` e persistito in `history.json`, così sopravvive al
  riavvio dell'app.
- `stats_cache`: ultime statistiche del profilo RetroAchievements, con l'istante
  della lettura. Scade dopo 120 secondi; `get_user_stats` può ignorarla con
  `force: true` (pulsante **Aggiorna** della Dashboard).

- `panel_auto_open` / `panel_shortcut`: preferenze del pannello, caricate da
  `panel.json` all'avvio (vedi [configurazione.md](configurazione.md)).
- `game_card`: scheda del gioco corrente (stato, obiettivi mancanti, inizio
  sessione, sblocchi). Creata al caricamento del gioco, aggiornata a ogni
  sblocco, azzerata a fine gioco.
- `notifications_muted`: toast silenziati dal pannello; torna `false` a fine
  gioco.
- `active_game`: gioco agganciato (il bersaglio della finestra), usato per
  aprire il pannello e ridare il focus.
- `main_hidden_by_game`: la finestra principale è stata nascosta dal gioco, e
  quindi a fine gioco va ripristinata.
- `panel_return_focus`: handle dell'emulatore mentre il pannello è aperto.

## Comandi Tauri

Registrati in `invoke_handler`:

| Comando | Parametri | Ritorna | Cosa fa |
|---|---|---|---|
| `save_credentials` | `apiKey: string \| null`, `username: string` | `()` | Cifra con DPAPI la nuova chiave (se non vuota), salva l'username e aggiorna lo stato. Una chiave assente/vuota significa "mantieni quella salvata". |
| `delete_credentials` | — | `()` | Rimuove da `credentials.json` la chiave cifrata, l'eventuale chiave legacy in chiaro e lo username, e svuota lo stato in memoria. |
| `get_credentials` | — | `CredentialsInfo { username, has_api_key }` | Dice solo *se* esiste una chiave, mai il valore. |
| `verify_credentials` | `apiKey: string \| null`, `username: string` | `()` | Chiama `API_GetUserProfile` e conferma la coppia username/API key. Se `apiKey` è vuota usa quella salvata. |
| `get_user_stats` | `force: boolean` | `UserStats` | Legge avatar, punti, rank, giochi completati/battuti/giocati e gli ultimi completamenti; include `fetched_at` (secondi Unix) dell'ultima lettura. Usa la cache di 120 s, saltata con `force: true`. |
| `open_ra_profile` | — | `()` | Apre `retroachievements.org/user/<username>` nel browser di sistema tramite `tauri-plugin-opener`. |
| `save_emulators` | `emulators: EmulatorConfig[]` | `()` | Espande le variabili d'ambiente, salva in `emulators.json` e riavvia i watcher. |
| `get_emulators` | — | `EmulatorConfig[]` | Legge la configurazione e espande i percorsi. |
| `detect_emulators` | — | `EmulatorConfig[]` | Cerca RetroArch, PCSX2 e Dolphin nei percorsi più comuni e restituisce solo quelli con un log esistente. |
| `probe_emulator` | `emulator: EmulatorConfig` | `EmulatorProbe { log_path, log_exists, window_found }` | Verifica che il log sia leggibile e che la finestra/processo sia agganciabile. |
| `get_watcher_statuses` | — | `WatcherStatus[]` | Ultimo stato noto di ogni watcher, per la Dashboard al montaggio. |
| `get_achievement_history` | — | `Achievement[]` | Storico in memoria degli achievement sbloccati (max 20, dal più recente). |
| `open_log_folder` | — | `()` | Apre Esplora risorse sulla cartella del log, selezionando il file. |
| `get_panel_shortcut` | — | `string` | Combinazione che apre il pannello (es. `F10`, `Ctrl+Shift+KeyP`). |
| `set_panel_shortcut` | `shortcut: string` | `string` | Valida (un tasto F o almeno un modificatore), registra la nuova combo prima di lasciare la vecchia e la salva in `panel.json`. Errore se è già in uso. |
| `get_panel_auto_open` / `set_panel_auto_open` | `enabled: boolean` | `bool` / `()` | Preferenza di apertura automatica del pannello all'avvio del gioco. |
| `get_game_card` | — | `GameCard \| null` | Scheda del gioco corrente per il pannello. |
| `get_notifications_muted` / `set_notifications_muted` | `muted: boolean` | `bool` / `()` | Silenzia i toast; emette `notifications-muted` verso l'overlay. |
| `close_panel` | — | `()` | Chiude il pannello (Esc) e restituisce il focus all'emulatore. |
| `simulate_achievement` | `cheevo: Achievement` | - | Emette `achievement-sent` (usato dalla Dashboard per provare i toast); aggiorna lo storico in memoria ma non scrive `history.json`. |
| `simulate_game_status` | `status: GameStatus` | — | Emette `game-loaded`. |

## Watcher dei log

`spawn_watchers()` crea un thread `watch_log()` per ogni emulatore configurato.
Tutti i watcher condividono un unico `Runtime` Tokio (`shared_runtime()`, in
`OnceLock`), invece di crearne uno per thread.
Il ciclo di vita di un thread:

1. **Attesa del file**: se il log non esiste, aspetta che compaia (controllo
   ogni 2 s). Se nel frattempo i watcher sono stati riavviati, termina.
2. **Lettura in coda (tail)**: legge riga per riga da `BufReader`, dormendo
   500 ms quando non c'è niente di nuovo.
3. **Log ruotato/troncato**: a EOF confronta lunghezza e identità del file
   (creation time su Windows); se è più corto o è un altro file, riapre
   dall'inizio.
4. **File sparito**: nasconde l'overlay e torna in attesa che ricompaia.
5. **Riavvio configurazione**: a ogni riga controlla `is_stale()`; se la
   generazione è cambiata, esce.
6. **Riallineamento overlay**: mentre un gioco è attivo (`active_status` è
   impostato) riallinea l'overlay alla finestra dell'emulatore ogni secondo.

### Sessione già in corso all'avvio

RAbuddy può essere avviato (o riavviato) quando il gioco è già partito: il log
non riceverà un nuovo `Game loaded`. Prima di mettersi in coda, se la finestra
dell'emulatore esiste, `watch_log` legge al massimo gli ultimi 4 MB del file
(`recover_session`) e ricostruisce l'ultimo `Game <id> loaded` non seguito da
un'uscita, insieme agli achievement già premiati nel fondo.

Se la scheda del gioco non esiste ancora, il watcher chiama
`attach_active_game`: aggancia il gioco e crea la scheda, ma non nasconde la
finestra principale e non apre il pannello, perché il gioco non è appena
partito. Emette `game-progress-updated` (non `game-loaded`), così la Dashboard
si aggiorna senza mostrare un toast. Gli id trovati nel fondo alimentano la
deduplica: una rilettura del log non rimanda i toast di sblocchi già avvenuti.
Se invece il watcher viene riavviato a partita in corso e la scheda è già quella
del gioco, riprende solo `active_status` senza azzerare durata e sblocchi.

### Stato dei watcher

Ogni watcher emette l'evento `watcher-status` con
`{ id, emulator, log_path, kind, message }`:

| `kind` | Quando |
|---|---|
| `waiting` | il log non esiste, il thread aspetta che compaia |
| `watching` | il log è aperto e il monitoraggio è attivo |
| `error` | errore di lettura, credenziali mancanti o errore API RetroAchievements |

La Dashboard ascolta l'evento e mostra nome emulatore, stato e messaggio,
così un percorso sbagliato o un errore API non restano solo su stderr. Lo
stato è anche conservato in `AppState.watcher_statuses` (per `id`
dell'emulatore) e letto con `get_watcher_statuses` al montaggio (gli eventi di
avvio possono precedere il listener). Quando si salva la configurazione i
watcher ripubblicano `watcher-status-reset` e gli stati vecchi vengono scartati.
Dopo un errore transitorio, il primo evento letto con successo riporta lo stato
a `watching`.

Per emulatore tiene due stati locali: `pending_game_id` (impostato da
`Game <id> loaded` e consumato al primo trigger di progresso) e
`active_status`, lo `GameStatus` del gioco in corso. Sulla chiusura gioco
(`is_game_unload`), o quando il log sparisce, il watcher azzera entrambi e
chiama `unload_game`: nasconde l'overlay ed emette `game-unloaded`, così la
Dashboard non continua a mostrare l'ultimo gioco e la finestra trasparente non
resta sopra lo schermo a emulatore chiuso.

### Parsing delle righe

| Riconoscimento | Funzione | Esempi di riga |
|---|---|---|
| Gioco caricato | `parse_game_loaded` | `[INFO] [RCHEEVOS] Game 4033 loaded, hardcore enabled` |
| Gioco chiuso | `is_game_unload` | `Game unloaded`, `Game closed`, `Game stopped`, `Game ended` |
| Trigger progresso | `is_progress_trigger(kind, line)` | PCSX2: `achievements active`; RetroArch/Dolphin/Custom: `achievements unlocked` o `obiettivi sbloccati` |
| Achievement sbloccato | `find_id` | `Awarding achievement 12345: First Blood` |

`parse_game_loaded` restituisce anche il flag **hardcore** quando la riga
contiene `hardcore enabled`; il flag finisce in `GameStatus` e alimenta il
badge Hardcore di Dashboard e toast di stato gioco.

Le righe sono lette come byte e convertite in modo lossy: un log non UTF-8 non
fa fallire il watcher. Una riga senza `\n` (l'emulatore la sta ancora
scrivendo) viene rimessa in attesa e riletta quando è completa. Se una lettura
fallisce il file viene riaperto alla posizione raggiunta, non dall'inizio, così
non si duplicano toast e storico; gli id degli achievement già gestiti vengono
ricordati per la stessa ragione.

Quando il trigger di progresso scatta con un `pending_game_id`, il backend:

1. legge credenziali e id gioco;
2. chiama `get_game_progress` (se le credenziali ci sono);
3. crea la scheda del gioco (`GameCard`: obiettivi mancanti, inizio sessione) per il pannello;
4. emette `game-loaded` con `GameStatus` e salva lo stato in `active_status`.

Quando una riga contiene `Awarding achievement`, il backend estrae l'id,
incrementa `active_status.unlocked` (senza superare il totale) ed emette
`game-progress-updated`, così il contatore della Dashboard resta aggiornato
senza mostrare un toast. Se l'incremento porta `unlocked` al totale emette
anche `game-completed`, che l'Overlay trasforma in un toast di completamento.
Poi sincronizza l'overlay e, se ci sono credenziali, chiama `get_achievement`
ed emette `achievement-sent`. Prima di salvarlo nello storico e di emetterlo,
il watcher aggiunge `game_title` prendendolo dallo `GameStatus` attivo: l'API
dell'achievement non restituisce il gioco.

Senza credenziali non si chiama l'API: si emette comunque il gioco corrente con
titolo di ripiego `Game <id>` e progresso `0/0`, e si logga un avviso su stderr.

## Aggancio alla finestra dell'emulatore

Il bersaglio arriva da `EmulatorConfig.target` (`WindowTarget`), che è o un
titolo o un nome processo: due strategie, mai entrambe.

- **Per titolo finestra** (`get_emulator_client_rect`): `EnumWindows` +
  `GetWindowTextW`, cerca una finestra visibile il cui titolo *contiene* la
  stringa configurata (RetroArch, Dolphin, Custom).
- **Per nome processo** (`get_client_rect_by_process`): `EnumWindows` +
  `GetWindowThreadProcessId` + `OpenProcess` + `GetModuleBaseNameW`, confronta
  il nome del processo in minuscolo (PCSX2, dove il titolo della finestra
  cambia col gioco).

In entrambi i casi si legge la client area (`GetClientRect`) e la si converte in
coordinate schermo (`ClientToScreen`). Con la rettangolo ottenuto l'overlay
viene posizionato, ridimensionato e mostrato; se la finestra non si trova,
l'overlay viene nascosto.

## Cifratura delle credenziali (DPAPI)

Il modulo `secret` incapsula `CryptProtectData` / `CryptUnprotectData` di
Windows:

- la API key viene salvata come blob cifrato (`api_key_enc`, un array di byte);
- il blob è decifrabile **solo dallo stesso utente Windows sulla stessa
  macchina**;
- al primo avvio, se esiste una vecchia `api_key` in chiaro, viene cifrata e
  cancellata (migrazione);
- il frontend non riceve mai la chiave: `get_credentials` risponde solo con
  `has_api_key`.

Se la decifratura fallisce (utente o macchina diversi, file corrotto), l'errore
finisce su stderr e la chiave va re-inserita.

## API RetroAchievements

Client HTTP condiviso (`OnceLock`) con timeout di 10 s e user agent
`RAbuddy/<versione>`. `throttle()` serializza le richieste con almeno 1
secondo tra una e l'altra, come chiede RetroAchievements.

| Endpoint | Usato per | URL |
|---|---|---|
| `API_GetGameInfoAndUserProgress.php` | titolo gioco, icona, achievement sbloccati/totali, elenco degli obiettivi (quelli senza data di sblocco alimentano la scheda del pannello) | `?z=<user>&y=<key>&u=<user>&g=<game_id>` |
| `API_GetAchievementUnlocks.php` | dettagli dell'achievement sbloccato | `?z=<user>&y=<key>&a=<id>&c=1` |
| `API_GetUserSummary.php` | avatar, punti, punti veri, rank e totale classificati | `?z=<user>&y=<key>&u=<user>&g=0&a=0` |
| `API_GetUserAwards.php` | giochi completati/battuti e ultimi completamenti | `?z=<user>&y=<key>&u=<user>` |
| `API_GetUserCompletionProgress.php` | solo il totale dei giochi giocati | `?z=<user>&y=<key>&u=<user>&c=1` |

Le tre chiamate delle statistiche passano dallo stesso `get_json()`, quindi
`throttle()` le distanzia di almeno un secondo; per questo la Dashboard mostra
un caricamento e il backend tiene una cache di due minuti. Gli ultimi
completamenti sono gli award di tipo `Mastery/Completion`, ordinati in locale
per `AwardedAt` (l'API usa l'ordine di visualizzazione) e limitati a cinque.
Il riepilogo utente sostituisce il profilo perché è l'endpoint documentato che
espone `Rank` e `TotalRanked`.

`get_json()` gestisce esplicitamente:

- errori di rete: `reqwest` allega all'errore l'URL completo, che contiene la
  API key in `y=...`; `transport_error` la toglie con `without_url` prima che
  il messaggio finisca nei log o nella Dashboard;
- risposta non JSON;
- `{"Success": false, "Error": "..."}`;
- status HTTP non 2xx.

Il `BadgeName` restituito dall'API è solo il nome del file: `badge_url()` lo
trasforma in `https://media.retroachievements.org/Badge/<nome>.png`, altrimenti
il toast mostrerebbe un'immagine rotta.

## Avvio (`setup`)

0. Registra `tauri-plugin-single-instance` per primo: una seconda istanza porta
   in primo piano la finestra `main` invece di duplicare watcher e overlay.
1. Inizializza il log su file nella cartella `app_log_dir` (su Windows
   `%LOCALAPPDATA%\com.danie.rabuddy\logs`). Se fallisce, resta solo stderr:
   il logging non deve impedire l'avvio.
2. Migra una volta sola i dati della vecchia identità
   `com.danie.customRA`, se la nuova cartella non contiene già credenziali,
   impostazioni o emulatori.
3. Legge `credentials.json`.
4. Decifra la API key con DPAPI; se non c'è, migra l'eventuale chiave in chiaro
   delle versioni precedenti.
5. Carica username e chiave in `AppState`.
6. Configura l'overlay (click-through, fuori dalla taskbar, non focusable).
7. Crea l'icona nella tray e il menu Mostra/Esci.
8. Avvia i watcher.

Una configurazione illeggibile non blocca l'avvio: si riparte dai default.

## Log

I moduli chiamano `log_line!` (definito in `logging.rs`) al posto di
`eprintln!`: scrive su stderr e, se il file è inizializzato, anche su
`rabuddy.log` con timestamp locale. Oltre 5 MB il file viene ruotato in
`rabuddy.log.1`, anche durante una sessione lunga. Il comando
`open_log_folder` apre Esplora risorse sulla cartella del log selezionando il
file.

## Test

I test stanno accanto al codice che coprono: `#[cfg(test)] mod tests` in
`config.rs`, `watcher.rs`, `win32.rs` e `retroachievements.rs`. Coprono:

- `parse_game_loaded` (id estratto, righe senza gioco ignorate);
- `find_id` (id estratto, righe rotte ignorate);
- `is_progress_trigger` per PCSX2 e RetroArch/Dolphin;
- `is_game_unload`;
- `expand_env_vars` (una e più variabili, variabili sconosciute, `%` isolate);
- `read_next_line` (righe non UTF-8, righe incomplete);
- `already_awarded` (deduplica degli sblocchi);
- `recover_session` (sessione già in corso dal fondo del log, chiusura gioco,
  deduplica degli sblocchi, coda tagliata a metà riga, log assente);
- `increment_unlocked` (contatore senza superare il totale);
- `is_game_completed` (completamento al raggiungimento del totale);
- `first_existing_log` (rilevamento solo di file esistenti);
- `window_matches_target` (titolo o processo in primo piano);
- `transport_error` / `build_user_stats` (statistiche e messaggi d'errore senza
  la API key).

Si lanciano con `cargo test` dentro `src-tauri/`.
