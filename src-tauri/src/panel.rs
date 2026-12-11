//! Finestra a pannello: si apre con una combo globale sopra l'emulatore,
//! prende il focus e lo restituisce al gioco quando si chiude.

use crate::logging::log_line;
use crate::state::{ActiveGame, AppState, PANEL_AUTO_OPEN_KEY, PANEL_STORE};
use crate::win32::{
    find_target_window, focus_window, get_client_rect_for_target, is_exclusive_fullscreen,
    is_target_foreground,
};
use std::sync::atomic::Ordering;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};
use tauri_plugin_store::StoreExt;

/// Label della finestra pannello.
pub(crate) const PANEL_WINDOW: &str = "panel";
/// Combo di default per aprire e chiudere il pannello.
pub(crate) const PANEL_SHORTCUT: &str = "F10";
/// Evento verso il frontend del pannello quando si apre o si chiude.
const PANEL_VISIBILITY_EVENT: &str = "panel-visibility";
/// Evento verso l'overlay quando la finestra principale cede il posto al
/// pannello: il payload è la combo da mostrare nell'avviso.
const OVERLAY_MODE_EVENT: &str = "overlay-mode";
/// Evento verso l'overlay quando il pannello non può aprirsi: il payload è il
/// motivo (`fullscreen`).
const PANEL_BLOCKED_EVENT: &str = "panel-blocked";

/// Perché il pannello non può aprirsi sopra il gioco.
#[derive(Debug, PartialEq)]
enum Block {
    /// L'emulatore non è in primo piano: meglio non coprire altre app.
    NotForeground,
    /// Schermo intero esclusivo: il pannello non sarebbe visibile.
    ExclusiveFullscreen,
}

fn block_reason(emulator_foreground: bool, exclusive_fullscreen: bool) -> Option<Block> {
    if !emulator_foreground {
        Some(Block::NotForeground)
    } else if exclusive_fullscreen {
        Some(Block::ExclusiveFullscreen)
    } else {
        None
    }
}

/// Cosa fare quando si preme la combo.
#[derive(Debug, PartialEq)]
enum ToggleAction {
    Open,
    Close,
    /// Nessun gioco agganciato e pannello chiuso: non si apre nulla.
    Ignore,
}

fn toggle_action(panel_open: bool, game_active: bool) -> ToggleAction {
    if panel_open {
        ToggleAction::Close
    } else if game_active {
        ToggleAction::Open
    } else {
        ToggleAction::Ignore
    }
}

/// Cosa fare con la finestra principale quando cambia lo stato del gioco.
#[derive(Debug, PartialEq)]
enum MainAction {
    Hide,
    Restore,
    Keep,
}

fn main_action(
    was_active: bool,
    now_active: bool,
    main_visible: bool,
    hidden_by_game: bool,
    can_open_panel: bool,
) -> MainAction {
    match (was_active, now_active) {
        // Parte un gioco: la main cede il posto al pannello, se era visibile e
        // se il pannello può davvero aprirsi (altrimenti resterebbe il vuoto).
        (false, true) if main_visible && can_open_panel => MainAction::Hide,
        // Il gioco finisce: torna solo se l'avevamo nascosta noi.
        (true, false) if hidden_by_game => MainAction::Restore,
        _ => MainAction::Keep,
    }
}

/// Plugin da registrare nel builder: la pressione della combo apre o chiude.
pub(crate) fn shortcut_plugin() -> tauri::plugin::TauriPlugin<tauri::Wry> {
    tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, _shortcut, event| {
            // Il tasto genera sia Pressed sia Released: ne basta uno.
            if event.state() == ShortcutState::Pressed {
                toggle_panel(app);
            }
        })
        .build()
}

pub(crate) fn register_shortcut(app: &AppHandle) {
    match PANEL_SHORTCUT.parse::<Shortcut>() {
        Ok(shortcut) => {
            if let Err(e) = app.global_shortcut().register(shortcut) {
                // Combo già presa da un'altra app: l'app funziona lo stesso.
                log_line!(
                    "Combo del pannello ({}) non registrata: {}",
                    PANEL_SHORTCUT,
                    e
                );
            }
        }
        Err(e) => log_line!("Combo del pannello non valida: {}", e),
    }
}

/// Legge la preferenza di apertura automatica salvata (default: spenta).
pub(crate) fn load_preferences(app: &AppHandle) {
    let enabled = app
        .store(PANEL_STORE)
        .ok()
        .and_then(|store| store.get(PANEL_AUTO_OPEN_KEY))
        .and_then(|value| value.as_bool())
        .unwrap_or(false);
    app.state::<AppState>()
        .panel_auto_open
        .store(enabled, Ordering::Relaxed);
}

/// Salva la preferenza: se il salvataggio fallisce l'errore torna alla UI e il
/// valore in memoria non cambia, così interfaccia e backend restano allineati.
pub(crate) fn set_auto_open(app: &AppHandle, enabled: bool) -> Result<(), String> {
    let store = app.store(PANEL_STORE).map_err(|e| e.to_string())?;
    store.set(PANEL_AUTO_OPEN_KEY, serde_json::json!(enabled));
    store.save().map_err(|e| e.to_string())?;
    app.state::<AppState>()
        .panel_auto_open
        .store(enabled, Ordering::Relaxed);
    Ok(())
}

/// Aggiorna il gioco agganciato. Se il gioco finisce con il pannello aperto,
/// il pannello si chiude da solo.
pub(crate) fn set_active_game(app: &AppHandle, game: Option<ActiveGame>) {
    let state = app.state::<AppState>();
    let now_active = game.is_some();
    let was_active = std::mem::replace(&mut *state.active_game.lock().unwrap(), game).is_some();

    let main = app.get_webview_window("main");
    let main_visible = main
        .as_ref()
        .is_some_and(|window| window.is_visible().unwrap_or(false));
    let hidden_by_game = *state.main_hidden_by_game.lock().unwrap();

    // Le guardie contano solo all'avvio del gioco.
    let starting = !was_active && now_active;
    let block = if starting {
        let target = state
            .active_game
            .lock()
            .unwrap()
            .as_ref()
            .map(|g| g.target.clone());
        target.and_then(|t| block_reason(is_target_foreground(&t), is_exclusive_fullscreen()))
    } else {
        None
    };
    if block == Some(Block::ExclusiveFullscreen) {
        // Niente schermata vuota: spiega cosa fare invece di aprire a vuoto.
        let _ = app.emit(PANEL_BLOCKED_EVENT, "fullscreen");
    }

    let action = main_action(
        was_active,
        now_active,
        main_visible,
        hidden_by_game,
        block.is_none(),
    );

    match action {
        MainAction::Hide => {
            if let Some(window) = &main {
                let _ = window.hide();
                *state.main_hidden_by_game.lock().unwrap() = true;
                // Avvisa l'utente (toast nell'overlay) di dove è finita la finestra.
                let _ = app.emit(OVERLAY_MODE_EVENT, PANEL_SHORTCUT);
            }
        }
        MainAction::Restore => {
            if let Some(window) = &main {
                let _ = window.show();
            }
            *state.main_hidden_by_game.lock().unwrap() = false;
        }
        MainAction::Keep => {}
    }

    // Apertura automatica: solo se l'utente la vuole e le guardie lo permettono.
    if starting && block.is_none() && state.panel_auto_open.load(Ordering::Relaxed) {
        open(app);
    }

    if !now_active && is_open(app) {
        // Il gioco è chiuso: non c'è più una finestra a cui ridare il focus.
        close(app, false);
    }
}

/// "Mostra RAbuddy": con un gioco in corso apre il pannello, altrimenti la
/// finestra principale. Se il pannello non si può aprire (emulatore non
/// trovato) si ripiega sulla main, così il comando non resta muto.
pub(crate) fn show_app(app: &AppHandle) {
    let game_active = app
        .state::<AppState>()
        .active_game
        .lock()
        .unwrap()
        .is_some();
    if game_active && (is_open(app) || open(app)) {
        return;
    }
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn is_open(app: &AppHandle) -> bool {
    app.state::<AppState>()
        .panel_return_focus
        .lock()
        .unwrap()
        .is_some()
}

pub(crate) fn toggle_panel(app: &AppHandle) {
    let game_active = app
        .state::<AppState>()
        .active_game
        .lock()
        .unwrap()
        .is_some();
    match toggle_action(is_open(app), game_active) {
        ToggleAction::Open => {
            // Anche a mano: sopra uno schermo intero esclusivo non si vedrebbe.
            if is_exclusive_fullscreen() {
                let _ = app.emit(PANEL_BLOCKED_EVENT, "fullscreen");
            } else {
                open(app);
            }
        }
        ToggleAction::Close => close(app, true),
        ToggleAction::Ignore => {}
    }
}

/// Apre il pannello; falso se non è stato possibile.
fn open(app: &AppHandle) -> bool {
    let Some(game) = app.state::<AppState>().active_game.lock().unwrap().clone() else {
        return false;
    };
    let Some(window) = app.get_webview_window(PANEL_WINDOW) else {
        return false;
    };
    // Senza emulatore non c'è un rettangolo su cui posizionarsi.
    let (Some(rect), Some(emulator)) = (
        get_client_rect_for_target(&game.target),
        find_target_window(&game.target),
    ) else {
        return false;
    };

    let _ = window.set_position(PhysicalPosition::new(rect.left, rect.top));
    let _ = window.set_size(PhysicalSize::new(
        (rect.right - rect.left) as u32,
        (rect.bottom - rect.top) as u32,
    ));
    // Il pannello è interattivo: niente click-through finché è aperto.
    let _ = window.set_ignore_cursor_events(false);
    let _ = window.set_always_on_top(true);
    let _ = window.show();
    let _ = window.set_focus();

    *app.state::<AppState>().panel_return_focus.lock().unwrap() = Some(emulator);
    let _ = app.emit(PANEL_VISIBILITY_EVENT, true);
    true
}

/// Chiude il pannello. Con `restore_focus` il gioco torna in primo piano,
/// altrimenti il focus resta dov'è (gioco già chiuso).
pub(crate) fn close(app: &AppHandle, restore_focus: bool) {
    let emulator = app
        .state::<AppState>()
        .panel_return_focus
        .lock()
        .unwrap()
        .take();

    if let Some(window) = app.get_webview_window(PANEL_WINDOW) {
        // Torna a essere trasparente agli eventi del mouse prima di sparire.
        let _ = window.set_ignore_cursor_events(true);
        let _ = window.hide();
    }
    let _ = app.emit(PANEL_VISIBILITY_EVENT, false);

    if let (true, Some(handle)) = (restore_focus, emulator) {
        if !focus_window(handle) {
            log_line!("Focus non restituito all'emulatore: finestra non più valida");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn senza_gioco_la_combo_non_apre_nulla() {
        assert_eq!(toggle_action(false, false), ToggleAction::Ignore);
    }

    #[test]
    fn con_un_gioco_la_combo_apre() {
        assert_eq!(toggle_action(false, true), ToggleAction::Open);
    }

    #[test]
    fn all_avvio_del_gioco_la_main_visibile_si_nasconde() {
        assert_eq!(
            main_action(false, true, true, false, true),
            MainAction::Hide
        );
    }

    #[test]
    fn se_l_app_era_in_tray_la_main_non_si_tocca() {
        assert_eq!(
            main_action(false, true, false, false, true),
            MainAction::Keep
        );
        // E a fine gioco non compare dal nulla.
        assert_eq!(
            main_action(true, false, false, false, true),
            MainAction::Keep
        );
    }

    #[test]
    fn a_fine_gioco_la_main_torna_solo_se_l_abbiamo_nascosta() {
        assert_eq!(
            main_action(true, false, false, true, true),
            MainAction::Restore
        );
    }

    #[test]
    fn il_cambio_di_gioco_non_sfarfalla() {
        assert_eq!(main_action(true, true, false, true, true), MainAction::Keep);
    }

    #[test]
    fn se_il_pannello_non_puo_aprirsi_la_main_resta() {
        assert_eq!(
            main_action(false, true, true, false, false),
            MainAction::Keep
        );
    }

    #[test]
    fn le_guardie_bloccano_fuori_fuoco_e_schermo_intero() {
        assert_eq!(block_reason(true, false), None);
        assert_eq!(block_reason(false, false), Some(Block::NotForeground));
        assert_eq!(block_reason(true, true), Some(Block::ExclusiveFullscreen));
        // Fuori fuoco prevale: niente avviso se l'utente sta già altrove.
        assert_eq!(block_reason(false, true), Some(Block::NotForeground));
    }

    #[test]
    fn a_pannello_aperto_la_combo_chiude() {
        assert_eq!(toggle_action(true, true), ToggleAction::Close);
        // Anche se il gioco è sparito nel frattempo.
        assert_eq!(toggle_action(true, false), ToggleAction::Close);
    }
}
