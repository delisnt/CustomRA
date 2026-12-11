# Configurazione

L'app si configura quasi tutta dall'interfaccia (**Impostazioni**). I file JSON
servono per capire cosa viene salvato e per il debug.

I file vivono nella cartella dati dell'app gestita da Tauri, su Windows
tipicamente:

```
%APPDATA%\com.danie.rabuddy\
```

(`com.danie.rabuddy` è l'`identifier` in `tauri.conf.json`.) Il log del
backend sta invece nella cartella locale:
`%LOCALAPPDATA%\com.danie.rabuddy\logs\`.

## credentials.json

Scritto dal backend. La API key **non è mai in chiaro**: è un blob DPAPI
salvato come array di byte.

```json
{
  "api_key_enc": [1, 2, 3],
  "username": "mio-utente"
}
```

- `api_key_enc` — blob cifrato con `CryptProtectData`. Decifrabile solo dallo
  stesso utente Windows sulla stessa macchina.
- `username` — username RetroAchievements.

Il formato esatto del blob è illustrativo: non va modificato a mano. Per
cambiare credenziali si usa il form in Impostazioni. Un campo API key vuoto
mantiene la chiave già salvata.

## emulators.json

Scritto dal backend quando si salva la configurazione degli emulatori.

```json
{
  "emulators": [
    {
      "id": "default-retroarch",
      "name": "RetroArch",
      "logPath": "C:\\RetroArch-Win64\\logs\\retroarch.log",
      "windowTitle": "RetroArch",
      "kind": "retroarch"
    },
    {
      "id": "pcsx2",
      "name": "PCSX2",
      "logPath": "C:\\Users\\mario\\Documents\\PCSX2\\logs\\emuLog.txt",
      "processName": "pcsx2",
      "kind": "pcsx2"
    }
  ]
}
```

| Campo | Significato |
|---|---|
| `id` | identificativo univoco (nel form è un UUID) |
| `name` | nome mostrato |
| `logPath` | percorso del file di log da seguire |
| `windowTitle` **oppure** `processName` | bersaglio da agganciare: **esattamente uno dei due**. `windowTitle` è il titolo (parziale) della finestra, `processName` il nome del processo (es. `pcsx2`) |
| `kind` | tipo di emulatore, decide il parsing del log: `retroarch`, `pcsx2`, `dolphin`, `custom` |

Lato Rust il bersaglio è l'enum `WindowTarget` (`WindowTitle` / `ProcessName`),
quindi lo stato "entrambi vuoti" o "entrambi valorizzati" non è rappresentabile.
I file salvati dal formato precedente (con `windowTitle` e `processName`
insieme) vengono letti scegliendo il campo non vuoto.

Se il file manca o è illeggibile si usano i default (un solo RetroArch).

## settings.json

Scritto dal frontend (plugin-store).

```json
{
  "toastSettings": {
    "style": "classic",
    "position": "top-left",
    "offsetX": 8,
    "offsetY": 8,
    "durationMs": 3000,
    "backgroundColor": "#000000",
    "textColor": "#ffffff",
    "fontSize": 14,
    "width": 384,
    "height": 64
  }
}
```

Significato dei campi e limiti in [frontend.md](frontend.md#impostazioni-dei-toast).

## panel.json

Scritto dal backend. Preferenze del pannello di gioco:

```json
{ "shortcut": "F10", "auto_open": false }
```

- `shortcut`: combinazione che apre il pannello. Un tasto F oppure una
  combinazione con almeno un modificatore (`Ctrl`, `Alt`, `Shift`, `Super`),
  con il nome del tasto come in `KeyboardEvent.code` (`Ctrl+Shift+KeyP`). Se il
  valore salvato non è valido si torna a `F10`.
- `auto_open`: apre il pannello da solo all'avvio del gioco. Default `false`.

Si cambiano da **Impostazioni → Pannello di gioco**.

## history.json

Scritto dal backend. Contiene gli ultimi 20 achievement sbloccati (stessa
forma di `Achievement`), così la Dashboard li mostra anche dopo un riavvio:

```json
{
  "achievements": [
    { "id": 12345, "title": "First Blood", "description": "...", "type": "progression", "points": 10, "badge": "https://media.retroachievements.org/Badge/00083.png" }
  ]
}
```

## logs\rabuddy.log

Scritto dal backend. Oltre 5 MB viene ruotato in `rabuddy.log.1`; si apre da
**Impostazioni → Diagnostica → Apri cartella log**.

## Variabili d'ambiente nei percorsi

I percorsi dei log possono contenere variabili in stile Windows
(`%USERNAME%`, `%APPDATA%`, ...). Vengono espanse:

- quando la configurazione viene **caricata** dal backend;
- quando viene **salvata** dal form.

Quindi quello che si vede nel form è quello che verrà aperto davvero. Una
variabile sconosciuta resta com'era (`%NON_ESISTE%`), invece di diventare un
percorso vuoto.

## Emulatori supportati

| Emulatore | Percorso log predefinito | Aggancio finestra | Trigger progresso |
|---|---|---|---|
| RetroArch | `C:\RetroArch-Win64\logs\retroarch.log` | titolo `RetroArch` | `achievements unlocked`, `obiettivi sbloccati` |
| PCSX2 | `C:\Users\%USERNAME%\Documents\PCSX2\logs\emuLog.txt` | processo `pcsx2` | `achievements active` |
| Dolphin | `C:\Users\%USERNAME%\AppData\Roaming\Dolphin Emulator\Logs\dolphin.log` | titolo `Dolphin` | `achievements unlocked`, `obiettivi sbloccati` |
| Custom | da scegliere | titolo finestra | `achievements unlocked`, `obiettivi sbloccati` |

`kind: "custom"` si comporta come RetroArch per il parsing del log, ma non ha
preset: percorso e bersaglio vanno inseriti a mano. Il salvataggio rifiuta un
bersaglio vuoto, perché aggancerebbe la prima finestra visibile.

## Stili dei toast

| Stile | Aspetto |
|---|---|
| `classic` | layout originale, colori e dimensioni personalizzabili |
| `ps4` | sfondo blu scuro `#0c1826`, bordo sinistro blu `#0072ce` |
| `ps5` | card bianca arrotondata, testo scuro |
| `xbox360` | sfondo nero, bordo superiore verde `#6ba539`, punti in stile `NG` |

Gli stili PS4/PS5/Xbox360 hanno layout fisso: i campi colore e font del form
valgono solo per `classic` (larghezza/altezza/posizione/durata valgono per
tutti).
