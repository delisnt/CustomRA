//! Cifratura a riposo dei segreti con DPAPI (Data Protection API di Windows).
//! Il blob è decifrabile solo dallo stesso utente Windows sulla stessa macchina,
//! quindi le credenziali non stanno più in chiaro nel file di store.

use std::ffi::c_void;
use std::ptr;

const CRYPTPROTECT_UI_FORBIDDEN: u32 = 0x1;

#[repr(C)]
struct DataBlob {
    cb_data: u32,
    pb_data: *mut u8,
}

#[link(name = "crypt32")]
extern "system" {
    fn CryptProtectData(
        p_data_in: *mut DataBlob,
        sz_data_descr: *const u16,
        p_optional_entropy: *mut DataBlob,
        pv_reserved: *mut c_void,
        p_prompt_struct: *mut c_void,
        dw_flags: u32,
        p_data_out: *mut DataBlob,
    ) -> i32;

    fn CryptUnprotectData(
        p_data_in: *mut DataBlob,
        ppsz_data_descr: *mut *mut u16,
        p_optional_entropy: *mut DataBlob,
        pv_reserved: *mut c_void,
        p_prompt_struct: *mut c_void,
        dw_flags: u32,
        p_data_out: *mut DataBlob,
    ) -> i32;
}

#[link(name = "kernel32")]
extern "system" {
    fn LocalFree(h_mem: *mut c_void) -> *mut c_void;
}

/// Copia i byte prodotti da DPAPI e libera il buffer allocato dal sistema.
fn copy_and_free(blob: DataBlob) -> Vec<u8> {
    let bytes = unsafe { std::slice::from_raw_parts(blob.pb_data, blob.cb_data as usize).to_vec() };
    unsafe { LocalFree(blob.pb_data as *mut c_void) };
    bytes
}

pub(crate) fn protect(plain: &str) -> Result<Vec<u8>, String> {
    let mut input = DataBlob {
        cb_data: plain.len() as u32,
        pb_data: plain.as_ptr() as *mut u8,
    };
    let mut output = DataBlob {
        cb_data: 0,
        pb_data: ptr::null_mut(),
    };

    let ok = unsafe {
        CryptProtectData(
            &mut input,
            ptr::null(),
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null_mut(),
            CRYPTPROTECT_UI_FORBIDDEN,
            &mut output,
        )
    };
    if ok == 0 {
        return Err(format!(
            "CryptProtectData: {}",
            std::io::Error::last_os_error()
        ));
    }
    Ok(copy_and_free(output))
}

pub(crate) fn unprotect(blob: &[u8]) -> Result<String, String> {
    if blob.is_empty() {
        return Err("blob DPAPI vuoto".into());
    }

    let mut input = DataBlob {
        cb_data: blob.len() as u32,
        pb_data: blob.as_ptr() as *mut u8,
    };
    let mut output = DataBlob {
        cb_data: 0,
        pb_data: ptr::null_mut(),
    };

    let ok = unsafe {
        CryptUnprotectData(
            &mut input,
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null_mut(),
            CRYPTPROTECT_UI_FORBIDDEN,
            &mut output,
        )
    };
    if ok == 0 {
        return Err(format!(
            "CryptUnprotectData: {}",
            std::io::Error::last_os_error()
        ));
    }
    String::from_utf8(copy_and_free(output)).map_err(|e| e.to_string())
}
