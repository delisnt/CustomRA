# Architettura

## Obiettivo

Mostrare notifiche di RetroAchievements (achievement sbloccati e progresso
del gioco) sopra la finestra dell'emulatore, senza rubarle il focus e senza
dover modificare l'emulatore: tutto passa dalla lettura del suo file di log.

## Stack

| Livello | Tecnologia |
|---|---|
| Shell desktop | Tauri 2 |
| Backend | Rust (edition 2021) |
| Frontend | React 19 + TypeScript 5.8 |
| Build frontend | Vite 7 |
| Stili | Tailwind CSS 3 |
| Animazioni toast | Framer Motion |
| Stato frontend | Zustand |
| Routing | react-router-dom 7 |
| Persistenza | `tauri-plugin-store` (file JSON) |
| HTTP | `reqwest` (timeout 10 s) |
| API Win32 | crate `winapi` + `crypt32` (DPAPI) |

## Le finestre

Definite in `src-tauri/tauri.conf.json`:

| Finestra | URL | Caratteristiche |
|---|---|---|
| `main` | `/` | Finestra normale (800×600), dashboard + impostazioni |
| `overlay` | `/overlay` | Trasparente, senza decorazioni, senza ombra, sempre in primo piano, fuori dalla taskbar, click-through, non focusable |
| `panel` | `/panel` | Trasparente, senza decorazioni, sempre in primo piano, fuori dalla taskbar, nascosta finché non si apre con la combo; interattiva e con focus solo da aperta |

All'avvio, in `setup()` (`src-tauri/src/lib.rs`), all'overlay vengono applicati
`set_ignore_cursor_events(true)` e `set_skip_taskbar(true)`.

L'app è a **istanza singola**: `tauri-plugin-single-instance` è registrato come
primo plugin, quindi una seconda apertura non crea altri watcher/overlay, ma
riporta in primo piano la finestra `main` e termina.

L'icona nella **tray** offre "Mostra RAbuddy" e "Esci". Chiudere la finestra
principale la nasconde soltanto: l'app resta in background a seguire i log.
Con un gioco in corso la finestra principale lascia il posto al pannello
(vedi sotto): si nasconde all'avvio del gioco e torna a fine gioco solo se era
visibile prima; "Mostra RAbuddy" apre il pannello invece della principale.
L'avvio con Windows si attiva da **Impostazioni → Avvio**
(`tauri-plugin-autostart`).

L'overlay viene **posizionato e mostrato** dal backend quando serve: il watcher
trova la finestra dell'emulatore (per titolo o per nome processo), ne legge la
client area e fa `set_position` + `set_size` + `show` sulla finestra overlay.
Nessun `set_focus()`: l'emulatore non deve perdere il focus.

Prima di mostrarlo il backend controlla che la finestra dell'emulatore sia in
primo piano (`GetForegroundWindow`): se l'utente passa a un'altra applicazione
l'overlay viene nascosto e ricompare quando torna al gioco. La finestra overlay
è `focusable: false` (Win32 `WS_EX_NOACTIVATE`), quindi non può rubare il focus
nemmeno quando viene mostrata.

### Il pannello

La finestra `panel` si apre con una **combinazione globale** (default `F10`,
configurabile da Impostazioni → Pannello di gioco) registrata con
`tauri-plugin-global-shortcut`. È un'altra finestra rispetto all'overlay: copre
la client area dell'emulatore, riceve mouse e tastiera e prende il focus.

- **Apertura**: solo con un gioco agganciato. Il backend ricorda la finestra
  dell'emulatore (`panel_return_focus`) e toglie il click-through.
- **Chiusura** (combo, Esc, clic sul velo o fine del gioco): click-through di
  nuovo attivo e focus restituito all'emulatore con `SetForegroundWindow`. Il
  risultato è verificato; se Windows rifiuta il cambio si riprova agganciandosi
  alla coda di input della finestra in primo piano, e se l'handle ricordato non
  vale più la finestra si cerca di nuovo dal bersaglio del gioco.
- **Apertura automatica** all'avvio del gioco: preferenza spenta di default,
  perché il gioco può andare in pausa.
- **Guardie**: all'avvio del gioco il pannello non si apre, e la finestra
  principale non si nasconde, se l'emulatore non è in primo piano o se Windows
  segnala uno schermo intero Direct3D esclusivo (`SHQueryUserNotificationState`).
  In quest'ultimo caso un toast invita a passare a finestra senza bordi; la
  stessa guardia vale per la combo premuta a mano.
- **Scheda del gioco**: titolo, progresso, obiettivi ancora da sbloccare (letti
  dalla stessa risposta API del progresso), durata e sblocchi della sessione, e
  "Silenzia notifiche" (vale fino a fine gioco).

La webview ha una **CSP esplicita** in `tauri.conf.json`: `default-src 'self'`,
immagini limitate ai domini RetroAchievements (badge e icone), `style-src` con
`'unsafe-inline'` per gli stili dinamici dei toast e `connect-src` per l'IPC di
Tauri. Nonce e hash dei bundle vengono aggiunti da Tauri in fase di build.

## Flusso di un evento

```mermaid
sequenceDiagram
    participant E as Emulatore
    participant W as Watcher (Rust)
    participant RA as RetroAchievements
    participant O as Overlay (React)

    E->>W: scrive nel log ("Game 4033 loaded")
    E->>W: trigger progresso / "Awarding achievement 12345"
    W->>RA: API GetGameInfoAndUserProgress / GetAchievementUnlocks
    RA-->>W: JSON (titolo, icona, badge, punti...)
    W-->>O: evento Tauri "game-loaded" / "achievement-sent"
    O->>O: coda toast (Zustand) + timer di auto-dismiss
    O-->>E: toast disegnato sopra la finestra del gioco
```

Eventi Tauri usati:

| Evento | Emesso da | Ascoltato da |
|---|---|---|
| `game-loaded` | watcher / `simulate_game_status` | Dashboard e Overlay |
| `game-progress-updated` | watcher (dopo ogni sblocco) | Dashboard (aggiorna il contatore senza toast) |
| `game-unloaded` | watcher (chiusura gioco o log sparito) | Dashboard (torna a "Nessun gioco rilevato") |
| `game-completed` | watcher (ultimo obiettivo sbloccato) | Overlay (toast di completamento) |
| `achievement-sent` | watcher / `simulate_achievement` | Overlay |
| `watcher-status` | watcher | Dashboard (stato/errori degli emulatori) |
| `panel-visibility` | pannello (apertura/chiusura) | Panel (rilegge combo e silenzioso a ogni apertura) |
| `overlay-mode` | backend (la finestra principale cede il posto al pannello) | Overlay (toast "passato in overlay") |
| `panel-blocked` | backend (pannello non apribile, schermo intero esclusivo) | Overlay (toast "Pannello non disponibile") |
| `notifications-muted` | `set_notifications_muted` / fine gioco | Overlay (scarta i toast) e Panel |
| `toast-settings-updated` | `saveToastSettings()` (frontend) | Overlay |

## Modello dati condiviso

I tipi vivono in due posti che devono restare allineati:

- `src/types.ts` (TypeScript) per il frontend;
- struct `#[derive(Serialize, Deserialize)]` in `src-tauri/src/state.rs` per il
  backend (i tipi delle API RA stanno in `retroachievements.rs`).

Le struct Rust usano `#[serde(rename = "...")]` per parlare la stessa lingua
del frontend (`logPath`, `windowTitle`, `game_title`, ecc.) e, nel caso delle
API RA, le chiavi maiuscole originali (`Title`, `BadgeName`,
`NumAchievements`...).

Tipi principali:

- `Achievement` — id, titolo, descrizione, tipo, punti, badge (URL).
- `GameStatus` - id gioco, titolo, icona, sbloccati, totali, hardcore.
- `EmulatorConfig` — id, nome, percorso log, bersaglio (`WindowTarget`:
  titolo finestra *oppure* nome processo), tipo.
- `ToastSettings` e `ToastItem` (unione discriminata
  `achievement` | `game-status`).

## Thread e ciclo di vita dei watcher

- Ogni emulatore configurato ha **un thread dedicato** (`watch_log`).
- `AppState.watcher_generation` (un `AtomicU64`) viene incrementato a ogni
  salvataggio della configurazione. I thread con una generazione vecchia se ne
  accorgono (`is_stale`) e terminano: così salvare in Impostazioni ha effetto
  immediato, senza riavviare l'app.
- Se il log non esiste, il thread **aspetta** che compaia (polling ogni 2 s)
  invece di morire.
- Le righe si leggono come byte (UTF-8 lossy) e solo quando sono complete; un
  errore di lettura riapre il file alla posizione raggiunta, mai dall'inizio.
- Se il log ruota, si accorcia o cambia identità, il watcher riapre il file
  dall'inizio; gli achievement già visti non vengono duplicati.
- Se il log sparisce (emulatore chiuso) il watcher nasconde l'overlay, emette
  `game-unloaded` e torna in attesa.
- Mentre un gioco è attivo l'overlay viene riallineato ogni secondo, così
  segue spostamenti e cambi di risoluzione della finestra dell'emulatore.

Dettagli di parsing, API e cifratura in [backend.md](backend.md).

## Dove vivono i dati

Nella cartella dati dell'app gestita da Tauri
(su Windows tipicamente `%APPDATA%\com.danie.rabuddy\`):

| File | Scritto da | Contenuto |
|---|---|---|
| `credentials.json` | backend | API key cifrata DPAPI (`api_key_enc`) + `username` |
| `emulators.json` | backend | lista degli `EmulatorConfig` |
| `settings.json` | frontend | `toastSettings` (stile, posizione, dimensioni...) |
| `ui.json` | frontend | tema dell'interfaccia (`dark`, `black`, `light`) |
| `history.json` | backend | ultimi 20 achievement sbloccati, così la Dashboard li mostra anche dopo un riavvio |
| `logs\rabuddy.log` | backend | log diagnostico; su Windows sta in `%LOCALAPPDATA%\com.danie.rabuddy\logs\` e viene ruotato in `.1` oltre 5 MB |

Inoltre il backend tiene in memoria (`AppState`) l'ultimo stato dei watcher e
una cache di due minuti delle statistiche del profilo RetroAchievements.
Gli ultimi 20 achievement, invece, vengono salvati in `history.json` e
ricaricati all'avvio.

## Limiti noti

Cose che il codice fa oggi e che chi lo tocca deve sapere:

- **Nessun updater**: l'app non si aggiorna da sola. Serve una chiave di firma
  e un endpoint di release configurati (`tauri-plugin-updater`), quindi è un
  passo separato dalla build.
- **Fullscreen esclusivo**: l'overlay e il pannello sono normali finestre
  always-on-top. Con il fullscreen esclusivo (non borderless) Windows può non
  disegnarli sopra il gioco; il pannello lo rileva e avvisa, ma il rilevamento
  è un'euristica di Windows e può scattare anche con alcuni giochi in
  fullscreen ottimizzato. Usare il fullscreen borderless o la modalità finestra.
