//! Log su file oltre che su stderr: in produzione `eprintln!` non si vede.
//! Il file vive nella cartella log dell'app e viene ruotato quando cresce.

use std::fs::{self, File, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use winapi::um::minwinbase::SYSTEMTIME;
use winapi::um::sysinfoapi::GetLocalTime;

/// Nome del file di log nella cartella log dell'app.
pub(crate) const LOG_FILE_NAME: &str = "customra.log";
/// Oltre questa dimensione il file viene ruotato in `customra.log.1`.
const MAX_LOG_BYTES: u64 = 5 * 1024 * 1024;

static LOG_PATH: OnceLock<PathBuf> = OnceLock::new();
static LOG_FILE: OnceLock<Mutex<Option<File>>> = OnceLock::new();

/// Prepara il file di log nella cartella indicata. Se fallisce, l'app continua
/// a scrivere solo su stderr: il logging non deve impedire l'avvio.
pub(crate) fn init(log_dir: &Path) -> Result<PathBuf, String> {
    fs::create_dir_all(log_dir).map_err(|e| format!("cartella log: {}", e))?;
    let path = log_dir.join(LOG_FILE_NAME);

    if let Ok(metadata) = fs::metadata(&path) {
        if metadata.len() > MAX_LOG_BYTES {
            rotate_file(&path);
        }
    }

    let file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
        .map_err(|e| format!("file log: {}", e))?;

    let _ = LOG_PATH.set(path.clone());
    let _ = LOG_FILE.set(Mutex::new(Some(file)));
    Ok(path)
}

/// Percorso del file di log, se `init()` è già stato chiamato con successo.
pub(crate) fn path() -> Option<&'static Path> {
    LOG_PATH.get().map(PathBuf::as_path)
}

fn rotate_file(path: &Path) {
    let rotated = path.with_file_name(format!("{}.1", LOG_FILE_NAME));
    let _ = fs::remove_file(&rotated);
    let _ = fs::rename(path, rotated);
}

/// Ruota il log quando supera il limite anche durante una sessione lunga.
/// Su Windows il file va chiuso prima della rename, altrimenti l'operazione
/// fallisce perché l'handle è ancora aperto.
fn rotate_if_needed(path: &Path, file: &mut Option<File>) {
    let Some(handle) = file.as_ref() else {
        return;
    };
    let Ok(metadata) = handle.metadata() else {
        return;
    };
    if metadata.len() <= MAX_LOG_BYTES {
        return;
    }

    *file = None;
    rotate_file(path);
    if let Ok(new_file) = OpenOptions::new().create(true).append(true).open(path) {
        *file = Some(new_file);
    }
}

/// Scrive una riga con timestamp locale. Un errore di scrittura viene ignorato:
/// il log non deve far fallire l'operazione che lo ha generato.
pub(crate) fn write_line(message: &str) {
    let timestamp = timestamp();
    let Some(path) = path() else {
        return;
    };
    let Some(file) = LOG_FILE.get() else {
        return;
    };
    let Ok(mut guard) = file.lock() else {
        return;
    };

    rotate_if_needed(path, &mut guard);
    if let Some(file) = guard.as_mut() {
        let _ = writeln!(file, "[{}] {}", timestamp, message);
        let _ = file.flush();
    }
}

fn timestamp() -> String {
    let mut time = SYSTEMTIME {
        wYear: 0,
        wMonth: 0,
        wDayOfWeek: 0,
        wDay: 0,
        wHour: 0,
        wMinute: 0,
        wSecond: 0,
        wMilliseconds: 0,
    };
    unsafe { GetLocalTime(&mut time) };
    format!(
        "{:04}-{:02}-{:02} {:02}:{:02}:{:02}.{:03}",
        time.wYear,
        time.wMonth,
        time.wDay,
        time.wHour,
        time.wMinute,
        time.wSecond,
        time.wMilliseconds
    )
}

/// Logga su stderr e, se disponibile, sul file. Usare `log_line!` al posto di
/// `eprintln!` per non perdere i messaggi nella build di produzione.
macro_rules! log_line {
    ($($arg:tt)*) => {{
        let message = format!($($arg)*);
        eprintln!("{}", message);
        $crate::logging::write_line(&message);
    }};
}

pub(crate) use log_line;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ruota_il_file_oltre_il_limite() {
        let dir = std::env::temp_dir().join(format!("customra_log_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join(LOG_FILE_NAME);

        {
            let file = File::create(&path).unwrap();
            file.set_len(MAX_LOG_BYTES + 1).unwrap();
        }
        let file = OpenOptions::new().append(true).open(&path).unwrap();
        let mut file = Some(file);

        rotate_if_needed(&path, &mut file);

        assert!(path.with_file_name(format!("{}.1", LOG_FILE_NAME)).exists());
        assert!(path.exists());
        assert!(file.is_some());

        drop(file);
        let _ = fs::remove_dir_all(&dir);
    }
}
