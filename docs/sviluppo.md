# Sviluppo

## Prerequisiti

- Windows 10/11 (il progetto è solo Windows: Win32 e DPAPI)
- [Node.js](https://nodejs.org/) 20+
- [Rust](https://rustup.rs/) con toolchain MSVC
  (`rustup default stable-x86_64-pc-windows-msvc`)
- Visual Studio Build Tools con il workload "Desktop development with C++"
- Un account [RetroAchievements](https://retroachievements.org/) con API key
  (*Settings → Keys*)

## Comandi

```bash
npm install          # dipendenze frontend
npm run tauri dev    # app in sviluppo (Vite + Tauri)
npm run tauri build  # build di produzione
npm run build        # solo frontend (tsc + vite build)
npm run dev          # solo Vite (senza Tauri: niente invoke/listen reali)
```

`npm run tauri` equivale alla CLI `@tauri-apps/cli`.

Vite gira sulla porta **1420** in `strictPort`: se è occupata, `tauri dev`
fallisce invece di cambiare porta.

## Test

**Frontend** (Vitest + Testing Library, ambiente jsdom):

```bash
npm test          # una volta
npm run test:watch
npm run typecheck # solo TypeScript
npm run lint      # ESLint
```

Coprono `clampToastSettings`, `checkTrophy`, la coda dello store, il render dei
toast, la Dashboard (anche due emulatori con lo stesso log e badge hardcore),
il form delle credenziali (rimozione con conferma), il rilevamento/prova degli
emulatori, il toast di gioco completato e l'`ErrorBoundary`.

**Backend**:

```bash
cd src-tauri
cargo test
```

Coprono parsing dei log, lettura di righe non UTF-8/incomplete, deduplica degli
sblocchi, riconoscimento trigger e chiusura gioco, contatore e completamento
del gioco, rilevamento emulatori, bersaglio in primo piano ed espansione delle
variabili d'ambiente (vedi [backend.md](backend.md#test)).

**CI**: `.github/workflows/ci.yml` esegue su ogni push/PR `npm ci`,
`npm run lint`, `typecheck`, `npm test`, `npm run build` su Ubuntu e
`cargo fmt --check`, `cargo clippy --all-targets -- -D clippy::correctness`,
`cargo test` su Windows; un job `build` compila l'app con
`npm run tauri build -- --debug --no-bundle` per intercettare anche i
disallineamenti di versione tra crate Rust e pacchetti npm.

## Build

`npm run tauri build` produce l'app in `src-tauri/target/release/` e il
installer NSIS in `src-tauri/target/release/bundle/nsis/`.

`tauri.conf.json` attuale:

- `productName`: `customRA`
- `version`: `0.1.0`
- `identifier`: `com.danie.customRA`
- titolo finestra principale: `customRA`
- `bundle.targets`: `["nsis"]` (solo Windows; nessun bundle macOS/Linux)

## Rilascio

La versione è unica in tre posti e va aggiornata insieme: `package.json`,
`src-tauri/tauri.conf.json` e `src-tauri/Cargo.toml`.

1. Aggiorna la versione e aggiungi la sezione corrispondente in
   [`CHANGELOG.md`](../CHANGELOG.md).
2. Fai il merge su `main` e crea il tag: `git tag v0.1.0` e
   `git push origin v0.1.0`.
3. Il workflow `.github/workflows/release.yml` compila su Windows e crea una
   **release draft** con l'installer NSIS.
4. Controlla la draft su GitHub e pubblicala.

## Prima esecuzione

1. Avvia l'app.
2. **Impostazioni → Credenziali**: username + API key.
3. **Impostazioni → Emulatori**: aggiungi un preset (RetroArch, PCSX2, Dolphin) o
   un emulatore custom; controlla il percorso del log e il titolo
   finestra/processo.
4. Salva: i watcher ripartono subito.
5. Avvia l'emulatore e un gioco: quando il log segnala un trigger, appare il
   toast.

## Troubleshooting

| Sintomo | Probabile causa / rimedio |
|---|---|
| `tauri dev` non parte | porta 1420 occupata (Vite è in `strictPort`) |
| Nessun toast | percorso log sbagliato o emulatore senza achievement attivi; usa **Prova aggancio** in Impostazioni → Emulatori per capire se log e finestra sono corretti |
| Toast del gioco ma non dello sblocco | credenziali RA mancanti o errate; gli errori finiscono su stderr (terminal `tauri dev`) |
| "API key salvata non decifrabile" | `credentials.json` copiato da un altro utente/macchina: re-inserisci la chiave |
| Toast fuori posizione | l'overlay si riallinea ogni secondo mentre un gioco è attivo; se l'emulatore è stato spostato tra un riallineamento e l'altro attendi un istante |
| Nessun toast quando l'app non è in primo piano | è voluto: l'overlay si nasconde sopra altre applicazioni e ricompare quando torni al gioco |
| Badge o icone non visibili | la CSP blocca un host: aggiungi il dominio a `img-src` in `tauri.conf.json` |
| `cargo test` non compila | stai compilando fuori da Windows: il codice usa `winapi` e `crypt32` |
| `error calling dlltool 'dlltool.exe'` | la toolchain attiva è GNU: `rustup default stable-x86_64-pc-windows-msvc` (serve il target MSVC) |
| Due overlay | non dovrebbe più accadere: l'app è a istanza singola e la seconda apertura porta in primo piano la prima |

I log del backend vanno su stderr e su file: in sviluppo si vedono nel
terminale di `tauri dev`, in produzione si aprono da **Impostazioni →
Diagnostica → Apri cartella log** (`%LOCALAPPDATA%\com.danie.customRA\logs`).

## Convenzioni del codice

- Testi dell'interfaccia, commenti e messaggi in italiano; identificatori in
  inglese.
- I tipi condivisi tra Rust e TypeScript vanno tenuti allineati a mano
  (`src/types.ts` ↔ struct in `src-tauri/src/state.rs`).
- I `serde(rename)` sono necessari: il frontend usa camelCase (`logPath`), le
  API RetroAchievements chiavi maiuscole (`BadgeName`).
