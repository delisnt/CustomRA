# Documentazione customRA

**Custom Retro Achievements** è un overlay desktop per
[RetroAchievements](https://retroachievements.org/): legge il log
dell'emulatore, riconosce il caricamento di un gioco e lo sblocco di un
achievement, interroga le API di RetroAchievements e mostra un toast in stile
PS4, PS5 o Xbox 360 sopra la finestra del gioco.

App desktop **[Tauri 2](https://tauri.app/)** (Rust) + **React 19** +
**TypeScript**, solo Windows: l'aggancio alla finestra dell'emulatore e la
cifratura delle credenziali usano API Win32.

## Indice

| Documento | Contenuto |
|---|---|
| [architettura.md](architettura.md) | Come è fatta l'app: finestre, flusso eventi, thread, dove vivono i dati |
| [backend.md](backend.md) | Il lato Rust: comandi Tauri, watcher dei log, DPAPI, API RetroAchievements |
| [frontend.md](frontend.md) | Il lato React: componenti, store, hook, impostazioni dei toast |
| [configurazione.md](configurazione.md) | File di configurazione, formati JSON, emulatori supportati |
| [sviluppo.md](sviluppo.md) | Setup, comandi, test, build, rilascio e troubleshooting |
| [CHANGELOG.md](../CHANGELOG.md) | Novità delle versioni pubblicate |

## Riassunto in 30 secondi

1. Avvii l'app: la finestra principale è la dashboard, più una finestra
   `overlay` trasparente, sempre in primo piano e click-through.
2. In **Impostazioni** inserisci username e API key di RetroAchievements (la
   chiave viene cifrata con DPAPI) e configuri gli emulatori (percorso del log
   + finestra/processo da agganciare).
3. Per ogni emulatore parte un thread che segue il file di log.
4. Quando il log segnala un gioco caricato o un achievement sbloccato, il
   backend chiama le API di RetroAchievements ed emette un evento Tauri.
5. L'overlay riceve l'evento, lo mette in coda e mostra il toast con lo stile
   scelto.

## Stato del progetto

Prima release `0.1.0`. Funziona il flusso completo
(log → API → evento → toast), con watcher riavviabili a caldo e credenziali
cifrate. Le novità sono in [`CHANGELOG.md`](../CHANGELOG.md); i limiti noti e
le cose ancora da sistemare sono in
[architettura.md](architettura.md#limiti-noti).
