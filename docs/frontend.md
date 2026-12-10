# Frontend (React)

Il frontend sta in `src/`. React 19 + TypeScript, bundlato da Vite.

## Struttura

```
src/
├── main.tsx                 entry point
├── App.tsx                  router (/, /overlay)
├── index.css                Tailwind
├── types.ts                 tipi condivisi
├── mocks.ts                 dati finti per la Dashboard
├── assets/                  badge e trofei (bronze/silver/gold/platinum/cheevo)
├── constants/toastPresets.ts preset e limiti dei toast
├── utils/
│   ├── toastSettings.ts     clamp + salvataggio impostazioni
│   └── utils.ts             scelta del trofeo in base ai punti
├── store/store.ts           store Zustand
├── hooks/                   listener eventi Tauri e timer
├── pages/
│   ├── Overlay.tsx          pagina della finestra overlay
│   └── SettingsPage.tsx     sezione Impostazioni della dashboard
└── components/
    ├── Dashboard/
    ├── Sidebar/
    ├── CredentialsForm/
    ├── EmulatorSettingsForm/
    ├── ToastSettingsForm/
    ├── ToastPreview/
    ├── ToastQueue/
    ├── AchievementToast/
    └── GameStatusToast/
```

## Routing

`App.tsx` crea il router con `createBrowserRouter`:

| Percorso | Pagina |
|---|---|
| `/` | `Dashboard` |
| `/overlay` | `Overlay` |

La finestra `main` di Tauri apre `/`, la finestra `overlay` apre `/overlay`
(vedi `tauri.conf.json`).

## Componenti

```
Dashboard
├── Sidebar                  sezioni "dashboard" e "settings"
├── sezione dashboard        gioco corrente + pulsanti di simulazione
└── SettingsPage
    ├── SettingsSection      titolo + descrizione + pannello
    ├── CredentialsForm      username + API key
    ├── ToastSettingsForm     aspetto dei toast
    │   └── ToastPreview      anteprima statica dei toast
    ├── EmulatorSettingsForm percorso log, bersaglio, rilevamento automatico, prova aggancio
    ├── StartupSettings       avvio automatico con Windows
    └── LogSettings           apre la cartella dei log

Overlay
└── ToastQueue               coda animata (Framer Motion / AnimatePresence)
    ├── AchievementToast
    │   └── AchievementToastContainer + tema da toastThemes
    └── GameStatusToast
        └── AchievementToastContainer + tema da toastThemes
```

## Aspetto della GUI

Dashboard e Impostazioni hanno un tema scuro da console, definito in
`tailwind.config.js` e in `src/index.css`.

| Token | Valore | Uso |
|---|---|---|
| `ink-900` / `ink-850` | `#10161b` / `#131b21` | sfondo finestra e pannelli |
| `ink-700` / `ink-600` | `#1e2932` / `#2a3742` | linee e bordi |
| `fg` / `fg-muted` / `fg-faint` | `#e6edf3` / `#93a4b3` / `#7b8c9a` | testo, testo secondario, note |
| `ps` | `#3f9be0` | azioni, selezione, barra progressi |
| `live` / `warn` / `danger` | `#8fc74a` / `#e3a64a` / `#e06060` | stato watcher e feedback |

I font sono quelli di Windows, così l'app resta utilizzabile offline:
**Bahnschrift** per titoli e intestazioni (`font-display`), **Segoe UI
Variable** per il testo (`font-sans`), **Cascadia Mono** per numeri, percorsi e
metadati (`font-mono`).

Le classi condivise stanno in `src/index.css` (`@layer components`): `.field`,
`.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.btn-danger`, `.label`,
`.panel`, `.meta`, `.hud-frame`. Il pannello del gioco usa `.hud-frame` per i
due angoli in accento e una barra di avanzamento con tacche; le altre sezioni
sono piatte, separate da linee.

Il `body` non ha sfondo: la finestra `overlay` deve restare trasparente. Lo
sfondo scuro della finestra principale viene da `main` e da
`backgroundColor`/`theme` in `tauri.conf.json`.

### Toast

`AchievementToast` e `GameStatusToast` sono **un solo componente per tipo**:
leggono `settings.style` e prendono classi e testi da
`src/constants/toastThemes.ts` (`ACHIEVEMENT_THEMES` e `GAME_STATUS_THEMES`).
Aggiungere uno stile significa aggiungere una voce alla tabella, non un nuovo
componente.

`AchievementToastContainer` è il wrapper comune: applica font,
larghezza/altezza e colori dalle impostazioni, oltre all'animazione di
entrata/uscita (Framer Motion). La direzione dell'animazione dipende dalla
posizione scelta: entra dal lato in cui apparirà il toast.
`disableEntryAnimation` è usato dalle anteprime statiche; con
`prefers-reduced-motion` l'animazione diventa una semplice dissolvenza.

Il container calcola variabili CSS usate dai temi: `--toast-pad` (spazio
orizzontale) e `--toast-badge` (lato del badge), derivate da altezza e font;
`--toast-bg`, `--toast-text` e `--toast-accent` vengono invece dalle
impostazioni. I testi dei temi usano `em`, quindi **fontSize scala anche PS4,
PS5 e Xbox 360**, non solo il classico. I temi applicano i colori tramite
queste variabili: niente tinte fisse, così ogni stile è personalizzabile.

Lo sfondo di PS4 e Xbox 360 è una sfumatura derivata da `--toast-bg` con
`color-mix()`, così resta fedele allo stile anche cambiando colore. Il colore
d'accento colora la barra laterale PS4, la barra superiore e il gamerscore
Xbox 360, le etichette PS4/PS5 e i punti nel classico; le descrizioni usano il
colore del testo con opacità ridotta.

PS4 e PS5 mostrano il trofeo del grado come una piccola medaglia sul badge; lo
stile Xbox 360 non lo usa e mette il gamerscore a destra.

`ToastQueue` posiziona la pila con `position: fixed` in base a
`settings.position` (8 posizioni) e a `offsetX`/`offsetY`.

## Store (Zustand)

`src/store/store.ts`:

```ts
{
  queue: ToastItem[];      // toast da mostrare, in ordine
  settings: ToastSettings; // aspetto corrente
  add(item);               // accoda
  pop();                   // rimuove il toast in testa
  setSettings(settings);
}
```

Lo store della finestra overlay non è condiviso con la dashboard (sono due
webview distinti): lo storico degli achievement vive nel backend e la
Dashboard lo legge con `get_achievement_history`.

## Hook

| Hook | Dove | Cosa fa |
|---|---|---|
| `useAchievement` | Overlay | ascolta `achievement-sent` e accoda il toast |
| `useGameStatus` | Overlay | ascolta `game-loaded` e accoda il toast |
| `useGameCompleted` | Overlay | ascolta `game-completed` e accoda un toast "gioco completato" |
| `useToastSettingsSync` | Overlay | carica `toastSettings` da `settings.json` all'avvio e ascolta `toast-settings-updated` |
| `useToastAutoDismiss` | Overlay | un solo timer legato al toast in testa: dopo `durationMs` fa `pop()` |

`useToastAutoDismiss` è legato all'id del toast in testa (non a un timer per
evento): con più toast ravvicinati ognuno resta a schermo esattamente per la
durata configurata.

## Impostazioni dei toast

`ToastSettingsForm` carica e salva `settings.json` tramite
`@tauri-apps/plugin-store`. `saveToastSettings()` (in
`src/utils/toastSettings.ts`):

1. salva su store;
2. emette `toast-settings-updated`, così l'overlay aperto si aggiorna subito
   senza riavvio.

Prima del salvataggio i valori sono limitati con `clampToastSettings()`.

Campi (`ToastSettings`):

| Campo | Default | Limiti |
|---|---|---|
| `style` | `classic` | `classic` · `ps4` · `ps5` · `xbox360` |
| `position` | `top-left` | 8 posizioni (angoli, lati, centro alto/basso) |
| `offsetX` / `offsetY` | 8 px | 0–200 |
| `durationMs` | 3000 | 1000–10000 |
| `fontSize` | 14 | 10–32 |
| `width` | 384 | 200–600 |
| `height` | 64 | 40–160 |
| `backgroundColor` | dipende dallo stile | tutti gli stili |
| `textColor` | dipende dallo stile | tutti gli stili |
| `accentColor` | dipende dallo stile | tutti gli stili |

I colori di partenza di ogni stile sono in `TOAST_STYLE_COLORS`
(`src/constants/toastThemes.ts`): classico nero/bianco, PS4 blu, PS5 bianco,
Xbox 360 verde. `normalizeToastSettings()` completa le impostazioni salvate
prima dell'introduzione di `accentColor` usando la tavolozza dello stile.

Preset disponibili (`src/constants/toastPresets.ts`): **Classico**, **Neon**,
**Minimal**, **Retro CRT**. Un preset sovrascrive *tutte* le impostazioni,
posizione inclusa.

Scegliere uno stile nel form riporta i colori alla tavolozza di quello stile;
il pulsante **Ripristina i colori dello stile** fa la stessa cosa senza
cambiare stile. Font, larghezza e altezza valgono per tutti gli stili: nei temi
console badge e testi si ridimensionano di conseguenza.

In sviluppo la rotta `/toast-lab` (solo con `npm run dev`) mostra tutti gli
stili a tre dimensioni, utile per confronti e screenshot.

## Icone e trofei

`checkTrophy(points)` in `src/utils/utils.ts`:

| Punti | Trofeo |
|---|---|
| ≤ 10 | bronzo |
| 11–20 | argento |
| > 20 | oro |

PS4 e PS5 usano il trofeo come medaglia sul badge; lo stile Xbox 360 non usa
il trofeo: mostra i punti come `NG`.

## Dashboard

La sezione dashboard mostra:

- **Gioco corrente** — titolo, icona e progresso (`unlocked/total`) ricevuti da
  `game-loaded`, aggiornati da `game-progress-updated` a ogni sblocco e azzerati
  da `game-unloaded` alla chiusura del gioco; se il log segnala `hardcore
  enabled` compare il badge **Hardcore**;
- **Banner credenziali** — se `get_credentials` risponde `has_api_key: false`
  compare un avviso che porta a Impostazioni;
- **Stato emulatori** — ascolta `watcher-status` e mostra un pallino
  verde/giallo/rosso con nome e messaggio per ogni emulatore (chiave `id`,
  quindi due emulatori possono condividere lo stesso log);
- **Achievement recenti** — legge `get_achievement_history` al montaggio e
  ascolta `achievement-sent` per aggiungere i nuovi in cima (max 20, badge,
  titolo, descrizione e punti). Lo storico è persistito in `history.json`,
  quindi resta anche dopo un riavvio.

I pulsanti di simulazione (`simulate_achievement` / `simulate_game_status`)
sono dentro un `details` "Strumenti di sviluppo" visibile solo con
`import.meta.env.DEV`: non compaiono nella build di produzione.

## Credenziali

`CredentialsForm` salva username e API key, e ha un pulsante **Verifica
credenziali** che invoca `verify_credentials`: il backend interroga
`API_GetUserProfile` e risponde `Ok` oppure con un messaggio d'errore che il
form mostra sotto i campi. Se il campo API key è vuoto la verifica usa la
chiave già salvata.

Quando esistono credenziali salvate compare anche **Rimuovi credenziali**:
dopo una conferma invoca `delete_credentials` e svuota il form. È l'unico modo
per cancellare davvero la API key, visto che salvare con il campo vuoto la
mantiene.

## Avvio

`StartupSettings` (sezione "Avvio" delle Impostazioni) usa
`@tauri-apps/plugin-autostart` per leggere e cambiare l'avvio automatico con
il sistema operativo. L'app parte ridotta nella tray.

## Diagnostica

`LogSettings` (sezione "Diagnostica") ha il pulsante **Apri cartella log**, che
invoca `open_log_folder` e apre Esplora risorse sul file di log del backend.
Serve a leggere gli errori in produzione, dove stderr non è visibile.

## Emulatori

`EmulatorSettingsForm` ha **Rileva automaticamente**, che invoca
`detect_emulators` e aggiunge RetroArch, PCSX2 e Dolphin solo se il loro log
esiste davvero nei percorsi comuni. Per ogni emulatore **Prova aggancio**
invoca `probe_emulator` e mostra se il log è leggibile e se la finestra o il
processo sono agganciabili in quel momento.

## Error boundary

`App` avvolge il router in `ErrorBoundary`: se un componente lancia durante il
render, al posto della finestra bianca compare un messaggio con il pulsante
**Riprova**.
