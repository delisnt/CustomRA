# RAbuddy

Overlay desktop per RetroAchievements: legge il log dell'emulatore, intercetta
sblocco achievement e caricamento gioco, e mostra un toast in stile PS4, PS5 o
Xbox 360 sopra la finestra del gioco. Con una combinazione di tasti apre anche
un pannello sopra l'emulatore con il progresso e gli obiettivi ancora da
sbloccare.

App Tauri 2 (Rust) + React 19 + TypeScript. Windows only: l'aggancio alla
finestra dell'emulatore e la cifratura delle credenziali usano API Win32.

## Cosa serve

- Windows 10/11
- [Node.js](https://nodejs.org/) 20+
- [Rust](https://rustup.rs/) con toolchain MSVC (`rustup default stable-x86_64-pc-windows-msvc`)
- Visual Studio Build Tools con il workload "Desktop development with C++"
- Un account [RetroAchievements](https://retroachievements.org/) con API key
  (la trovi in *Settings → Keys*)

## Sviluppo

```bash
npm install
npm run tauri dev
```

## Build

```bash
npm run tauri build
```

## Come funziona

1. Al primo avvio le credenziali si inseriscono da **Impostazioni**. La API key
   viene cifrata con **DPAPI** (`CryptProtectData`) e salvata in
   `credentials.json` nella cartella dati dell'app: è decifrabile solo dallo
   stesso utente Windows sulla stessa macchina. Il frontend riceve solo
   l'informazione "chiave presente", mai il valore; gli errori di rete non
   riportano l'URL, quindi la chiave non finisce nei log.
2. Per ogni emulatore configurato parte un thread che segue il file di log in
   coda (tail). Se il log non esiste ancora, il thread aspetta invece di
   morire; se il file ruota o sparisce, riapre o torna in attesa. Se RAbuddy
   parte a partita già iniziata, ricostruisce la sessione dal fondo del log.
3. Dal log si riconoscono due cose:
   - `Game <id> loaded` → id del gioco in corso;
   - la riga di trigger per emulatore (`achievements active` su PCSX2,
     `achievements unlocked` / `obiettivi sbloccati` altrove) e
     `Awarding achievement <id>`.
4. Con l'id si interrogano le API RetroAchievements (timeout 10 s, errori
   HTTP e `Success: false` gestiti) e si emette un evento Tauri.
5. La finestra `overlay` è trasparente, sempre in primo piano, click-through e
   viene posizionata sulla client area della finestra dell'emulatore.

Salvare la configurazione degli emulatori riavvia i watcher: non serve
riavviare l'app.

## Pannello di gioco

Con un gioco in corso, **F10** (configurabile) apre un pannello sopra
l'emulatore; la stessa combinazione, **Esc** o un clic sul velo lo chiudono e
il focus torna al gioco. Il pannello mostra:

- titolo, icona e barra `sbloccati/totali`;
- gli obiettivi ancora da sbloccare, con descrizione e punti;
- la durata della sessione e gli sblocchi fatti;
- il pulsante **Silenzia notifiche**, che nasconde i toast fino a fine gioco.

Dalle **Impostazioni → Pannello di gioco**:

- si cambia la combinazione: un tasto F oppure una combinazione con Ctrl, Alt,
  Maiusc o Win (un tasto da solo intercetterebbe quel tasto in tutto Windows);
- si attiva l'apertura automatica all'avvio del gioco (spenta di default,
  perché il gioco può andare in pausa).

Mentre c'è un gioco la finestra principale lascia il posto al pannello: si
nasconde all'avvio del gioco e torna a fine gioco solo se era visibile prima
(se l'app era nella tray resta nella tray). "Mostra RAbuddy" dalla tray apre
il pannello.

Il pannello non si apre, e la finestra principale non si nasconde, se
l'emulatore non è in primo piano o se è in schermo intero esclusivo: in
quel caso un toast invita a passare alla modalità a finestra senza bordi.

## Log supportati

| Emulatore | Riconoscimento finestra | Trigger progresso |
|---|---|---|
| RetroArch | titolo finestra | `achievements unlocked`, `obiettivi sbloccati` |
| PCSX2 | nome processo | `achievements active` |
| Dolphin | titolo finestra | come RetroArch |
| Custom | titolo finestra | come RetroArch |

I percorsi possono usare variabili d'ambiente (`%USERNAME%`, `%APPDATA%`):
vengono espanse sia al caricamento sia al salvataggio.

## Test

```bash
npm test                        # frontend (Vitest + Testing Library)
cd src-tauri && cargo test      # backend (parsing log, trigger, env vars)
```

La CI in `.github/workflows/ci.yml` esegue lint, typecheck, test frontend e
build su Ubuntu, più `cargo fmt --check`, `cargo clippy`, `cargo test` e una
build completa dell'app Tauri su Windows.

## Struttura

```
src/                    frontend React
  components/           toast, form delle impostazioni, dashboard
  pages/                overlay (toast), pannello di gioco, impostazioni
  hooks/                listener eventi, sincronizzazione impostazioni, timer coda
  store/                stato della coda dei toast (zustand)
src-tauri/src/          backend Rust
  lib.rs                run() + setup() + registrazione comandi
  commands.rs           comandi Tauri (invoke dal frontend)
  state.rs              AppState, tipi condivisi, costanti
  config.rs             credenziali/emulatori su store, variabili d'ambiente
  secret.rs             cifratura DPAPI
  win32.rs              aggancio finestre (EnumWindows, client rect)
  overlay.rs            posizione/visibilità della finestra overlay
  panel.rs              pannello: combo globale, apertura/chiusura, guardie
  watcher.rs            thread che seguono i log e parsing delle righe
  retroachievements.rs  client HTTP + endpoint RetroAchievements
```

## Documentazione

Documentazione completa in [`docs/`](docs/README.md): architettura, backend
Rust, frontend React, configurazione e guida allo sviluppo.

Le novità di ogni versione sono in [`CHANGELOG.md`](CHANGELOG.md).

## Licenza

Distribuito con licenza [MIT](LICENSE).
