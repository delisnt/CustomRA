//! Posizionamento e visibilità della finestra overlay sopra l'emulatore.

use crate::state::WindowTarget;
use crate::win32::{get_client_rect_by_process, get_emulator_client_rect, is_target_foreground};
use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize};

/// Label della finestra overlay, usata per ricavarla da `AppHandle`.
pub(crate) const OVERLAY_WINDOW: &str = "overlay";

pub(crate) fn sync_overlay_position(app: &AppHandle, target: &WindowTarget) -> bool {
    // Non coprire altre applicazioni: se l'emulatore non e' in primo piano,
    // nascondi l'overlay finche' l'utente non torna al gioco.
    if !is_target_foreground(target) {
        hide_overlay(app);
        return false;
    }

    let rect = match target {
        WindowTarget::WindowTitle(title) => get_emulator_client_rect(title),
        WindowTarget::ProcessName(process) => get_client_rect_by_process(process),
    };

    let Some(window) = app.get_webview_window(OVERLAY_WINDOW) else {
        return rect.is_some();
    };

    let Some(rect) = rect else {
        let _ = window.hide();
        return false;
    };

    let _ = window.set_position(PhysicalPosition::new(rect.left, rect.top));
    let _ = window.set_size(PhysicalSize::new(
        (rect.right - rect.left) as u32,
        (rect.bottom - rect.top) as u32,
    ));
    let _ = window.show();
    // Nessun set_focus(): l'overlay non deve togliere il focus all'emulatore.
    true
}

/// Nasconde l'overlay quando il gioco termina. La finestra e' trasparente,
/// sempre in primo piano e click-through: se non viene nascosta esplicitamente
/// resta sopra lo schermo anche a emulatore chiuso.
pub(crate) fn hide_overlay(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(OVERLAY_WINDOW) {
        let _ = window.hide();
    }
}

/// Mostra l'overlay senza cercare l'emulatore: serve ai comandi di simulazione
/// della Dashboard, che non hanno una finestra di gioco a cui agganciarsi.
pub(crate) fn show_overlay(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(OVERLAY_WINDOW) {
        let _ = window.show();
    }
}
