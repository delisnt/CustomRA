//! Aggancio alle finestre degli emulatori tramite API Win32.

use crate::state::WindowTarget;
use winapi::shared::minwindef::{BOOL, LPARAM};
use winapi::shared::windef::{HWND, POINT, RECT};
use winapi::um::handleapi::CloseHandle;
use winapi::um::processthreadsapi::{GetCurrentThreadId, OpenProcess};
use winapi::um::psapi::GetModuleBaseNameW;
use winapi::um::shellapi::{SHQueryUserNotificationState, QUNS_RUNNING_D3D_FULL_SCREEN};
use winapi::um::winnt::{PROCESS_QUERY_INFORMATION, PROCESS_VM_READ};
use winapi::um::winuser::{
    AttachThreadInput, BringWindowToTop, ClientToScreen, EnumWindows, GetAncestor, GetClientRect,
    GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId, IsIconic, IsWindow,
    IsWindowVisible, SetForegroundWindow, ShowWindow, GA_ROOT, SW_RESTORE,
};

struct SearchData {
    target_title: String,
    found_hwnd: Option<HWND>,
}

fn window_title(hwnd: HWND) -> Option<String> {
    let mut buffer: [u16; 512] = [0; 512];
    let len = unsafe { GetWindowTextW(hwnd, buffer.as_mut_ptr(), buffer.len() as i32) };
    if len <= 0 {
        return None;
    }
    Some(String::from_utf16_lossy(&buffer[..len as usize]))
}

unsafe extern "system" fn enum_window_callback(hwnd: HWND, lparam: LPARAM) -> BOOL {
    let data = &mut *(lparam as *mut SearchData);
    if IsWindowVisible(hwnd) == 0 {
        return 1;
    }

    if let Some(title) = window_title(hwnd) {
        if title.contains(&data.target_title) {
            data.found_hwnd = Some(hwnd);
            return 0; // Trovata, ferma tutto
        }
    }
    1
}

/// Client area della finestra, convertita in coordinate schermo: e' il
/// rettangolo su cui va posizionato l'overlay.
unsafe fn client_rect(hwnd: HWND) -> Option<RECT> {
    let mut rect = RECT {
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
    };
    if GetClientRect(hwnd, &mut rect) == 0 {
        return None;
    }

    let mut top_left = POINT {
        x: rect.left,
        y: rect.top,
    };
    let mut bottom_right = POINT {
        x: rect.right,
        y: rect.bottom,
    };
    ClientToScreen(hwnd, &mut top_left);
    ClientToScreen(hwnd, &mut bottom_right);

    Some(RECT {
        left: top_left.x,
        top: top_left.y,
        right: bottom_right.x,
        bottom: bottom_right.y,
    })
}

fn find_hwnd_by_title(window_title: &str) -> Option<HWND> {
    let mut data = SearchData {
        target_title: window_title.to_string(),
        found_hwnd: None,
    };
    unsafe {
        EnumWindows(
            Some(enum_window_callback),
            &mut data as *mut SearchData as LPARAM,
        );
    }
    data.found_hwnd
}

pub(crate) fn get_emulator_client_rect(window_title: &str) -> Option<RECT> {
    find_hwnd_by_title(window_title).and_then(|hwnd| unsafe { client_rect(hwnd) })
}

struct ProcessSearchData {
    target_process: String, // lowercase, es. "pcsx2-qt.exe"
    found_hwnd: Option<HWND>,
}

fn get_process_name(hwnd: HWND) -> Option<String> {
    unsafe {
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid == 0 {
            return None;
        }

        let handle = OpenProcess(PROCESS_QUERY_INFORMATION | PROCESS_VM_READ, 0, pid);
        if handle.is_null() {
            return None;
        }

        let mut buffer: [u16; 260] = [0; 260];
        let len = GetModuleBaseNameW(
            handle,
            std::ptr::null_mut(),
            buffer.as_mut_ptr(),
            buffer.len() as u32,
        );
        CloseHandle(handle);

        if len == 0 {
            return None;
        }

        Some(String::from_utf16_lossy(&buffer[..len as usize]))
    }
}

unsafe extern "system" fn enum_window_by_process_callback(hwnd: HWND, lparam: LPARAM) -> BOOL {
    let data = &mut *(lparam as *mut ProcessSearchData);
    if IsWindowVisible(hwnd) == 0 {
        return 1;
    }

    if let Some(proc_name) = get_process_name(hwnd) {
        if proc_name.to_lowercase().contains(&data.target_process) {
            data.found_hwnd = Some(hwnd);
            return 0;
        }
    }
    1
}

fn find_hwnd_by_process(process_name: &str) -> Option<HWND> {
    let mut data = ProcessSearchData {
        target_process: process_name.to_lowercase(),
        found_hwnd: None,
    };
    unsafe {
        EnumWindows(
            Some(enum_window_by_process_callback),
            &mut data as *mut ProcessSearchData as LPARAM,
        );
    }
    data.found_hwnd
}

pub(crate) fn get_client_rect_by_process(process_name: &str) -> Option<RECT> {
    find_hwnd_by_process(process_name).and_then(|hwnd| unsafe { client_rect(hwnd) })
}

/// Vero se Windows segnala un'app Direct3D a schermo intero esclusivo: sopra
/// non si può disegnare un pannello, quindi aprirlo darebbe una schermata vuota.
pub(crate) fn is_exclusive_fullscreen() -> bool {
    let mut state = 0;
    let hr = unsafe { SHQueryUserNotificationState(&mut state) };
    hr >= 0 && state == QUNS_RUNNING_D3D_FULL_SCREEN
}

/// Client area dell'emulatore agganciato, in coordinate schermo.
pub(crate) fn get_client_rect_for_target(target: &WindowTarget) -> Option<RECT> {
    match target {
        WindowTarget::WindowTitle(title) => get_emulator_client_rect(title),
        WindowTarget::ProcessName(process) => get_client_rect_by_process(process),
    }
}

/// Finestra dell'emulatore agganciato, come intero: l'HWND non e' `Send`, e
/// cosi' si puo' conservare nello stato dell'app fino a quando serve ridare il
/// focus.
pub(crate) fn find_target_window(target: &WindowTarget) -> Option<isize> {
    match target {
        WindowTarget::WindowTitle(title) => find_hwnd_by_title(title),
        WindowTarget::ProcessName(process) => find_hwnd_by_process(process),
    }
    .map(|hwnd| hwnd as isize)
}

/// Vero se l'handle indica ancora una finestra esistente: l'emulatore puo'
/// averla ricreata (cambio di gioco, passaggio a schermo intero).
pub(crate) fn window_exists(handle: isize) -> bool {
    unsafe { IsWindow(handle as HWND) != 0 }
}

/// Vero se la finestra top-level in primo piano e' proprio questa.
fn is_foreground(hwnd: HWND) -> bool {
    unsafe { GetAncestor(GetForegroundWindow(), GA_ROOT) == hwnd }
}

/// Riporta in primo piano una finestra e verifica che ci sia arrivata. Falso se
/// e' stata chiusa o se Windows rifiuta il cambio.
///
/// `SetForegroundWindow` riesce solo se il processo ha il diritto di cambiare
/// il primo piano: succede di solito dopo la combo globale, ma non se il
/// pannello aveva perso il focus. In quel caso ci si aggancia temporaneamente
/// alla coda di input della finestra in primo piano, che e' il modo
/// documentato per ottenere quel diritto.
pub(crate) fn focus_window(handle: isize) -> bool {
    let hwnd = handle as HWND;
    unsafe {
        if IsWindow(hwnd) == 0 {
            return false;
        }
        if IsIconic(hwnd) != 0 {
            ShowWindow(hwnd, SW_RESTORE);
        }
        if SetForegroundWindow(hwnd) != 0 && is_foreground(hwnd) {
            return true;
        }

        let foreground_thread =
            GetWindowThreadProcessId(GetForegroundWindow(), std::ptr::null_mut());
        let this_thread = GetCurrentThreadId();
        let attached = foreground_thread != 0
            && foreground_thread != this_thread
            && AttachThreadInput(this_thread, foreground_thread, 1) != 0;

        BringWindowToTop(hwnd);
        SetForegroundWindow(hwnd);

        if attached {
            AttachThreadInput(this_thread, foreground_thread, 0);
        }
        is_foreground(hwnd)
    }
}

/// Confronta il bersaglio con la finestra indicata. Estratto dal controllo
/// Win32 per poterlo testare senza finestre reali.
fn window_matches_target(target: &WindowTarget, title: &str, process: Option<&str>) -> bool {
    match target {
        WindowTarget::WindowTitle(expected) => title.contains(expected),
        WindowTarget::ProcessName(expected) => {
            let expected = expected.to_lowercase();
            process.is_some_and(|name| name.to_lowercase().contains(&expected))
        }
    }
}

/// Vero se la finestra in primo piano e' quella dell'emulatore configurato.
/// L'overlay non deve comparire sopra altre applicazioni quando l'utente
/// cambia finestra.
pub(crate) fn is_target_foreground(target: &WindowTarget) -> bool {
    // Se il focus e' su una finestra figlia (capita con alcuni renderer),
    // risali alla finestra top-level prima di confrontare titolo e processo.
    let hwnd = unsafe { GetAncestor(GetForegroundWindow(), GA_ROOT) };
    if hwnd.is_null() {
        return false;
    }

    let title = window_title(hwnd).unwrap_or_default();
    let process = match target {
        WindowTarget::ProcessName(_) => get_process_name(hwnd),
        WindowTarget::WindowTitle(_) => None,
    };

    window_matches_target(target, &title, process.as_deref())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn riconosce_il_titolo_in_primo_piano() {
        let target = WindowTarget::WindowTitle("RetroArch".into());
        assert!(window_matches_target(&target, "RetroArch 1.19.0", None));
        assert!(!window_matches_target(&target, "Visual Studio Code", None));
    }

    #[test]
    fn riconosce_il_processo_in_primo_piano() {
        let target = WindowTarget::ProcessName("pcsx2".into());
        assert!(window_matches_target(&target, "", Some("pcsx2-qt.exe")));
        assert!(!window_matches_target(&target, "", Some("explorer.exe")));
    }
}
