//! Aggancio alle finestre degli emulatori tramite API Win32.

use winapi::shared::minwindef::{BOOL, LPARAM};
use winapi::shared::windef::{HWND, POINT, RECT};
use winapi::um::handleapi::CloseHandle;
use winapi::um::processthreadsapi::OpenProcess;
use winapi::um::psapi::GetModuleBaseNameW;
use winapi::um::winnt::{PROCESS_QUERY_INFORMATION, PROCESS_VM_READ};
use winapi::um::winuser::{
    ClientToScreen, EnumWindows, GetClientRect, GetWindowTextW, GetWindowThreadProcessId,
    IsWindowVisible,
};

struct SearchData {
    target_title: String,
    found_hwnd: Option<HWND>,
}

unsafe extern "system" fn enum_window_callback(hwnd: HWND, lparam: LPARAM) -> BOOL {
    let data = &mut *(lparam as *mut SearchData);
    if IsWindowVisible(hwnd) == 0 {
        return 1;
    }

    let mut buffer: [u16; 512] = [0; 512];
    let len = GetWindowTextW(hwnd, buffer.as_mut_ptr(), buffer.len() as i32);
    if len > 0 {
        let title = String::from_utf16_lossy(&buffer[..len as usize]);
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

pub(crate) fn get_emulator_client_rect(window_title: &str) -> Option<RECT> {
    let mut data = SearchData {
        target_title: window_title.to_string(),
        found_hwnd: None,
    };
    unsafe {
        EnumWindows(
            Some(enum_window_callback),
            &mut data as *mut SearchData as LPARAM,
        );
        data.found_hwnd.and_then(|hwnd| client_rect(hwnd))
    }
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

pub(crate) fn get_client_rect_by_process(process_name: &str) -> Option<RECT> {
    let mut data = ProcessSearchData {
        target_process: process_name.to_lowercase(),
        found_hwnd: None,
    };
    unsafe {
        EnumWindows(
            Some(enum_window_by_process_callback),
            &mut data as *mut ProcessSearchData as LPARAM,
        );
        data.found_hwnd.and_then(|hwnd| client_rect(hwnd))
    }
}
