//! Finestra a pannello: si apre con una combo globale sopra l'emulatore,
//! prende il focus e lo restituisce al gioco quando si chiude.

use crate::logging::log_line;
use crate::state::{ActiveGame, AppState};
use crate::win32::{find_target_window, focus_window, get_client_rect_for_target};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

/// Label della finestra pannello.
pub(crate) const PANEL_WINDOW: &str = "panel";
/// Combo di default per aprire e chiudere il pannello.
pub(crate) const PANEL_SHORTCUT: &str = "F10";
/// Evento verso il frontend del pannello quando si apre o si chiude.
const PANEL_VISIBILITY_EVENT: &str = "panel-visibility";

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

/// Aggiorna il gioco agganciato. Se il gioco finisce con il pannello aperto,
/// il pannello si chiude da solo.
pub(crate) fn set_active_game(app: &AppHandle, game: Option<ActiveGame>) {
    let ended = game.is_none();
    *app.state::<AppState>().active_game.lock().unwrap() = game;
    if ended && is_open(app) {
        // Il gioco è chiuso: non c'è più una finestra a cui ridare il focus.
        close(app, false);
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
        ToggleAction::Open => open(app),
        ToggleAction::Close => close(app, true),
        ToggleAction::Ignore => {}
    }
}

fn open(app: &AppHandle) {
    let Some(game) = app.state::<AppState>().active_game.lock().unwrap().clone() else {
        return;
    };
    let Some(window) = app.get_webview_window(PANEL_WINDOW) else {
        return;
    };
    // Senza emulatore non c'è un rettangolo su cui posizionarsi.
    let (Some(rect), Some(emulator)) = (
        get_client_rect_for_target(&game.target),
        find_target_window(&game.target),
    ) else {
        return;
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
    fn a_pannello_aperto_la_combo_chiude() {
        assert_eq!(toggle_action(true, true), ToggleAction::Close);
        // Anche se il gioco è sparito nel frattempo.
        assert_eq!(toggle_action(true, false), ToggleAction::Close);
    }
}
