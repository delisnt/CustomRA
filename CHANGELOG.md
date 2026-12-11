# Changelog

Tutte le modifiche rilevanti a RAbuddy. Il formato segue
[Keep a Changelog](https://keepachangelog.com/it/1.1.0/) e il versionamento
segue [SemVer](https://semver.org/lang/it/).

## [Non rilasciato]

### Aggiunto

- **Pannello di gioco** con combinazione globale (default `F10`, configurabile
  da Impostazioni → Pannello di gioco): si apre sopra l'emulatore, si chiude con
  la stessa combo, Esc o un clic, e restituisce il focus al gioco. Mostra
  progresso, obiettivi ancora da sbloccare, durata e sblocchi della sessione e
  un pulsante per silenziare i toast fino a fine gioco.
- Apertura automatica del pannello all'avvio del gioco (spenta di default).
- Il pannello non si apre, e la finestra principale non si nasconde, se
  l'emulatore non è in primo piano o è in schermo intero esclusivo: in quel caso
  un toast invita a passare a finestra senza bordi.
- Toast "RAbuddy è passato in overlay" quando la finestra principale cede il
  posto al pannello.
- Toast con movimento proprio per ogni stile, scorrimento della coda quando un
  toast scade e arrivi simultanei scaglionati.
- Momento del 100%: platino sull'icona del gioco, alone sulla card e riflesso
  diagonale per oro e platino.
- Colori dei toast personalizzabili per tutti gli stili: sfondo, testo e colore
  d'accento (barra laterale PS4/Xbox 360, etichette PS4/PS5, punti e
  gamerscore). Scegliendo uno stile si parte dalla sua tavolozza, con un
  pulsante per ripristinarla.
- Dashboard più ricca: rank, punti e punti veri, giochi completati/battuti/
  giocati e ultimi completamenti, letti dal profilo RetroAchievements con cache
  di due minuti e pulsante di aggiornamento.
- Toast in stile RetroAchievements: fondo box RA, titolo blu, bordo e punti oro.
- Avatar dell'utente nel chip dell'account e apertura del profilo RA nel
  browser; ora dell'ultima lettura delle statistiche e skeleton di caricamento.
- Gli achievement recenti mostrano anche il gioco in cui sono stati sbloccati.
- Tema dell'interfaccia completo con gli schemi RetroAchievements: scuro, nero
  e chiaro, scelti da Impostazioni → Tema, applicati subito e persistiti in
  `ui.json`.
- Avvio a partita già in corso: se RAbuddy parte dopo l'emulatore, ricostruisce
  la sessione dal fondo del log. Dashboard, scheda e pannello funzionano subito,
  senza toast per gli sblocchi già avvenuti e senza nascondere la finestra
  principale.

### Modificato

- Con un gioco in corso la finestra principale lascia il posto al pannello e
  torna a fine gioco solo se era visibile prima; "Mostra RAbuddy" dalla tray
  apre il pannello.
- L'app si chiama **RAbuddy** (era customRA): nuovo `identifier`
  `com.danie.rabuddy` e nuova cartella dati. Al primo avvio i file della vecchia
  identità vengono copiati automaticamente, credenziali comprese.
- Impostazioni dei toast con slider al posto dei campi numerici e anteprima
  sticky con tab Achievement/Stato gioco aggiornata in tempo reale.
- Interfaccia allineata al tema scuro di RetroAchievements: superfici
  `#1a1a1a`/`#232323`/`#161616`, Verdana, titoli blu con bordo inferiore,
  pulsanti oro su fondo embed, barre blu/oro e badge con bordo da 2px. Restano
  la sidebar con stato, il pannello del gioco, i form uniformati e la finestra
  overlay trasparente.

### Sicurezza

- Gli errori di rete di RetroAchievements non riportano più l'URL completo, che
  contiene la API key in `y=...`: il messaggio viene ripulito prima di finire
  nei log e nella Dashboard.

## [0.1.0] - 2026-12-10

Prima release pubblica: overlay desktop per RetroAchievements su Windows.

### Aggiunto

- Overlay trasparente, always-on-top e click-through sopra la finestra
  dell'emulatore, riallineato mentre il gioco è attivo e nascosto quando
  l'utente passa a un'altra applicazione.
- Toast degli achievement in stile PS4, PS5 e Xbox 360, con coda, anteprima e
  impostazioni di stile, posizione, dimensioni e durata.
- Lettura del log di RetroArch, PCSX2, Dolphin ed emulatori custom: gioco
  caricato, progresso, sblocco achievement e completamento del gioco.
- Dashboard con gioco in corso, contatore degli obiettivi, badge hardcore,
  ultimi achievement sbloccati (storico persistente) e stato dei watcher.
- Rilevamento automatico degli emulatori installati e prova di aggancio di log
  e finestra dalle Impostazioni.
- Avvio con Windows e icona nella tray; istanza singola per non duplicare
  watcher e overlay.
- Log diagnostico su file con rotazione e pulsante per aprire la cartella.
- Error boundary e validazione dei form delle impostazioni.

### Sicurezza

- API key di RetroAchievements cifrata con DPAPI e mai esposta al frontend.
- CSP esplicita per la webview, con immagini limitate ai domini
  RetroAchievements.

### Corretto

- Watcher resistente a log mancanti, righe incomplete o non UTF-8, rotazione e
  cambio di identità del file; niente toast duplicati.
- Salvataggio delle impostazioni applicato subito, senza riavviare l'app.
- Timeout e errori HTTP/API di RetroAchievements gestiti senza bloccare il
  watcher.
- Riconoscimento della finestra in primo piano per non coprire altre
  applicazioni e non rubare il focus all'emulatore.
