# Piano di lavoro — RAbuddy

Stato al 11 dicembre 2026: la `0.1.0` è **pronta ma non pubblicata**. Su `main`
ci sono già changelog, workflow di release su tag e licenza MIT. Non esiste
ancora nessun tag né release. La dashboard mostra già rank, punti, completati e
ultimi completamenti.

Legenda: **P0** = blocca la release, **P1** = prossima iterazione,
**P2** = idea da valutare. Sforzo: S (< mezza giornata), M (1–2 giorni),
L (3+ giorni).

## 1. Prima di pubblicare la 0.1.0 (P0)

- [ ] **Smoke test dell'installer** (S)
  Installare `RAbuddy_0.1.0_x64-setup.exe` su una macchina pulita e verificare:
  - avvio, icona nella tray, "Mostra RAbuddy" ed "Esci"
  - chiusura della finestra → resta in background
  - avvio con Windows attivabile da Impostazioni → Avvio
  - credenziali: salvataggio, riavvio, DPAPI, rimozione con conferma
  - aggiunta emulatore, "Prova aggancio", salvataggio che riavvia i watcher
  - overlay: posizione, click-through, nascosto sopra altre app
  - disinstallazione senza residui in `%APPDATA%\com.danie.rabuddy`
- [x] **Decidere il publisher definitivo** (S, fatto)
  È `delisnt` in `bundle.publisher`. È solo metadato dell'installer e si può
  cambiare anche dopo la release.
- [ ] **Valutare la firma del binario** (L, costo esterno)
  Senza certificato di code signing Windows mostra "editore sconosciuto" in
  SmartScreen. Non blocca la release, ma va deciso consapevolmente.
- [x] **Rilettura finale di README, CHANGELOG e docs** (S, fatto)
  Verificare che descrivano la versione che si pubblica.
- [ ] **Pubblicare** (S)
  `git tag v0.1.0 && git push origin v0.1.0`; la CI crea la draft con
  l'installer, si controlla e si pubblica a mano.

## 2. Manutenzione subito dopo la release (P1)

- [ ] **Auto-updater** (M)
  Limite noto in `docs/architettura.md`. Serve:
  - generare la chiave di firma (`tauri signer generate`) e conservarla
  - `tauri-plugin-updater` + `createUpdaterArtifacts` in `tauri.conf.json`
  - endpoint: release GitHub (`latest.json` gestito da `tauri-action`)
  - pulsante/stato "Controlla aggiornamenti" in Impostazioni
  - provare un aggiornamento reale tra due versioni
- [ ] **Seguire il warning `STATIC_VCRUNTIME`** (S)
  Lo emette la CLI Tauri stessa (deprecazione upstream): aggiornare appena
  arriva il fix, senza workaround nel progetto.

## 3. Funzionalità per la 0.2 (P1/P2)

- [ ] **Overlay in fullscreen esclusivo** (L, P1)
  Altro limite noto. Prima capire se è risolvibile con una finestra topmost
  (WS_EX_TOPMOST, DWM) o se conviene solo **rilevare** il fullscreen esclusivo
  e avvisare l'utente di usare il borderless.
- [ ] **Altri preset di emulatori** (M, P2)
  Oggi: RetroArch, PCSX2, Dolphin, custom. Da valutare DuckStation, Snes9x,
  mGBA, Ares… solo dopo aver verificato le righe di log reali di ciascuno:
  niente preset inventati.
- [x] **Dashboard più ricca** (M, P2, fatto)
  Statistiche per gioco, completati, punti totali, ultimi completamenti: in
  `2856efe`. Restano da valutare i grafici nel tempo (vedi sotto).
- [ ] **Impostazioni dei toast** (S/M, P2)
  Suono di notifica, raggruppamento di più sblocchi ravvicinati, durata diversa
  per achievement e gioco completato.
- [ ] **Import/export della configurazione** (S, P2)
  Emulatori e impostazioni dei toast in un file, per cambiare PC senza rifare
  tutto.

Nota: `docs/mockups/toast-console-originali.html` conserva tre card alternative
con animazioni CSS (non fedeli alle console, tenute come riferimento). Non è
codice dell'app.

## 4. Overlay a pannello (stile Steam) (P1)

Non è un'injection nella GPU come Steam: è una finestra Tauri separata da quella
dei toast, che si apre con una combo globale e prende focus. Mentre c'è un gioco
sostituisce la finestra principale dell'app: la main si nasconde e il pannello
diventa l'interfaccia con cui si consultano gioco e obiettivi. La finestra dei
toast resta indipendente.

- [x] **Combo globale e finestra a pannello** (M, P1, fatto)
  Finestra propria, trasparente e a schermo intero, nascosta finché non si preme
  la combo (configurabile; default `F10`, `Shift+Tab` solo se non collide con
  l'emulatore). All'apertura: `ignore_cursor_events(false)`, focus e sempre in
  primo piano. Alla chiusura (stessa combo o Esc): click-through di nuovo attivo
  e focus restituito all'emulatore con `SetForegroundWindow`. Non aprire nulla
  se nessun gioco è agganciato.
- [x] **Sostituzione della finestra principale** (M, P1, fatto)
  All'avvio del gioco la finestra `main` si nasconde e il pannello prende il suo
  posto; alla chiusura del gioco (`game-unloaded`) il pannello si nasconde e la
  main torna solo se era visibile prima (se l'app era in tray resta in tray).
  Con un gioco attivo, "Mostra RAbuddy" dalla tray apre il pannello, non la
  main.
- [x] **Apertura automatica configurabile** (S, P1, fatto)
  All'avvio del gioco il pannello si apre da solo e prende focus: il gioco può
  mettersi in pausa, quindi è una preferenza attivabile/disattivabile. Se è
  disattivata resta solo la combo.
- [x] **Guardie sull'apertura automatica** (S, P1, fatto)
  Non aprire il pannello (e non nascondere la main) se il gioco è in fullscreen
  esclusivo o se la finestra dell'emulatore non è in primo piano: meglio un
  avviso "passa a borderless" che una schermata vuota.
- [x] **Scheda del gioco corrente** (M, P1, fatto)
  Prima versione di sola lettura: titolo, barra `sbloccati/totali`, elenco degli
  obiettivi mancanti (da `GetGameInfoAndUserProgress`, già scaricato), sblocchi
  e durata della sessione, pulsante "silenzia notifiche".
- [x] **Ripristino del focus affidabile** (S, P1, fatto)
  Alla chiusura il gioco deve tornare in primo piano e non restare appeso:
  ricordare la finestra agganciata e verificarla prima di ridarle il focus.

Nota: espandere il pannello a navigazione completa (libreria, filtri) solo dopo
che la scheda di sola lettura è stabile.

## 5. Qualità e debito tecnico (P1/P2)

- [ ] **Generare i tipi TypeScript dal backend** (M, P1)
  Oggi `src/types.ts` e `src-tauri/src/state.rs` vanno allineati a mano.
  Valutare `typeshare` o `tauri-specta`: un solo posto da cui derivano entrambi.
- [ ] **Copertura test dei watcher** (M, P1)
  Ci sono test su parsing e trigger; mancano casi di rotazione/cambio identità
  del log visti insieme e watcher che riparte dopo il salvataggio.
- [ ] **Accessibilità** (S, P2)
  `prefers-reduced-motion` è rispettato (ingresso, uscita e scorrimento della
  coda, più le animazioni CSS). Resta il controllo del contrasto nei temi dei
  toast.
- [ ] **Tempi e affidabilità della CI** (S, P2)
  Il job `build` compila l'app a ogni push: valutare se limitarlo a `main` e
  alle PR che toccano `src-tauri/` o `package.json`.

## Ordine consigliato

1. Smoke test dell'installer
2. Publisher (ed eventuale firma)
3. Tag `v0.1.0` e pubblicazione della release
4. Auto-updater
5. Overlay a pannello (scheda del gioco corrente)
6. Fullscreen esclusivo
7. Il resto in base a cosa serve davvero
