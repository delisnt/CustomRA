//! Persistenza della configurazione degli emulatori.

use crate::state::{EmulatorConfig, WindowTarget};
use crate::watcher::spawn_watchers;
use tauri::AppHandle;
use tauri_plugin_store::StoreExt;

const EMULATORS_STORE: &str = "emulators.json";
const EMULATORS_KEY: &str = "emulators";

pub(crate) fn default_emulators() -> Vec<EmulatorConfig> {
    vec![EmulatorConfig {
        id: "default-retroarch".into(),
        name: "RetroArch".into(),
        log_path: "C:\\RetroArch-Win64\\logs\\retroarch.log".into(),
        target: WindowTarget::WindowTitle("RetroArch".into()),
        kind: "retroarch".into(),
    }]
}

const RETROARCH_PATHS: &[&str] = &[
    r"C:\RetroArch-Win64\logs\retroarch.log",
    r"%APPDATA%\RetroArch\logs\retroarch.log",
    r"%LOCALAPPDATA%\RetroArch\logs\retroarch.log",
    r"C:\Program Files\RetroArch\logs\retroarch.log",
    r"C:\Program Files (x86)\Steam\steamapps\common\RetroArch\logs\retroarch.log",
];

const PCSX2_PATHS: &[&str] = &[
    r"%USERPROFILE%\Documents\PCSX2\logs\emulog.txt",
    r"%USERPROFILE%\Documents\PCSX2\logs\emuLog.txt",
    r"%APPDATA%\PCSX2\logs\emulog.txt",
    r"%LOCALAPPDATA%\PCSX2\logs\emulog.txt",
];

const DOLPHIN_PATHS: &[&str] = &[
    r"%APPDATA%\Dolphin Emulator\Logs\dolphin.log",
    r"%LOCALAPPDATA%\Dolphin Emulator\Logs\dolphin.log",
    r"%USERPROFILE%\Documents\Dolphin Emulator\Logs\dolphin.log",
];

/// Cerca gli emulatori supportati nei percorsi più comuni. Restituisce solo
/// quelli il cui file di log esiste davvero, così il form può aggiungerli con
/// un click invece di farli copiare a mano.
pub(crate) fn detect_emulators() -> Vec<EmulatorConfig> {
    let candidates = [
        (
            "RetroArch",
            "retroarch",
            WindowTarget::WindowTitle("RetroArch".into()),
            RETROARCH_PATHS,
        ),
        (
            "PCSX2",
            "pcsx2",
            WindowTarget::ProcessName("pcsx2".into()),
            PCSX2_PATHS,
        ),
        (
            "Dolphin",
            "dolphin",
            WindowTarget::WindowTitle("Dolphin".into()),
            DOLPHIN_PATHS,
        ),
    ];

    candidates
        .into_iter()
        .filter_map(|(name, kind, target, paths)| {
            let log_path = first_existing_log(paths)?;
            Some(EmulatorConfig {
                id: format!("detected-{}", kind),
                name: name.into(),
                log_path,
                target,
                kind: kind.into(),
            })
        })
        .collect()
}

fn first_existing_log(paths: &[&str]) -> Option<String> {
    paths
        .iter()
        .map(|path| expand_env_vars(path))
        .find(|path| std::path::Path::new(path).is_file())
}

/// Espande le variabili d'ambiente in stile Windows (`%USERNAME%`, `%APPDATA%`...).
/// Serve perche' i preset dei percorsi le usano, ma `File::open` non le espande:
/// senza questo passaggio PCSX2 e Dolphin puntavano a un file inesistente.
pub(crate) fn expand_env_vars(input: &str) -> String {
    let mut expanded = String::with_capacity(input.len());
    let mut rest = input;

    while let Some(start) = rest.find('%') {
        expanded.push_str(&rest[..start]);
        let after = &rest[start + 1..];

        match after.find('%') {
            Some(end) => {
                let name = &after[..end];
                match std::env::var(name) {
                    Ok(value) if !name.is_empty() => expanded.push_str(&value),
                    // Variabile sconosciuta: lasciala com'era, e' piu' utile di un path vuoto.
                    _ => {
                        expanded.push('%');
                        expanded.push_str(name);
                        expanded.push('%');
                    }
                }
                rest = &after[end + 1..];
            }
            // Percentuale isolata a fine stringa.
            None => {
                expanded.push_str(&rest[start..]);
                rest = "";
            }
        }
    }

    expanded.push_str(rest);
    expanded
}

pub(crate) fn load_emulators(app: &AppHandle) -> Result<Vec<EmulatorConfig>, String> {
    let store = app.store(EMULATORS_STORE).map_err(|e| e.to_string())?;
    let mut emulators = store
        .get(EMULATORS_KEY)
        .and_then(|v| serde_json::from_value::<Vec<EmulatorConfig>>(v.clone()).ok())
        .unwrap_or_else(default_emulators);

    for emulator in &mut emulators {
        emulator.log_path = expand_env_vars(&emulator.log_path);
    }

    Ok(emulators)
}

pub(crate) fn save_emulators(
    app: &AppHandle,
    mut emulators: Vec<EmulatorConfig>,
) -> Result<(), String> {
    // Salva i percorsi gia' espansi, cosi' quello che si vede nel form e'
    // quello che verra' aperto davvero.
    for emulator in &mut emulators {
        emulator.name = emulator.name.trim().to_string();
        emulator.log_path = expand_env_vars(&emulator.log_path).trim().to_string();

        if emulator.name.is_empty() {
            return Err("Ogni emulatore deve avere un nome.".into());
        }
        if emulator.log_path.is_empty() {
            return Err(format!(
                "Imposta il percorso del log per '{}'.",
                emulator.name
            ));
        }
        // Un bersaglio vuoto farebbe agganciare la prima finestra visibile.
        if emulator.target.value().trim().is_empty() {
            return Err(format!(
                "Configura un titolo finestra o un nome processo per '{}'.",
                emulator.name
            ));
        }
    }

    let store = app.store(EMULATORS_STORE).map_err(|e| e.to_string())?;
    store.set(EMULATORS_KEY, serde_json::json!(emulators));
    store.save().map_err(|e| e.to_string())?;

    // Effetto immediato: i watcher vecchi terminano, ne partono di nuovi.
    spawn_watchers(app);

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn espande_le_variabili_d_ambiente() {
        std::env::set_var("CUSTOMRA_TEST_USER", "mario");
        assert_eq!(
            expand_env_vars(r"C:\Users\%CUSTOMRA_TEST_USER%\Documents\emuLog.txt"),
            r"C:\Users\mario\Documents\emuLog.txt"
        );
    }

    #[test]
    fn espande_piu_variabili_nella_stessa_stringa() {
        std::env::set_var("CUSTOMRA_TEST_A", "x");
        std::env::set_var("CUSTOMRA_TEST_B", "y");
        assert_eq!(
            expand_env_vars("%CUSTOMRA_TEST_A%/%CUSTOMRA_TEST_B%"),
            "x/y"
        );
    }

    #[test]
    fn lascia_intatte_le_variabili_sconosciute() {
        assert_eq!(
            expand_env_vars(r"%CUSTOMRA_VARIABILE_INESISTENTE%\log.txt"),
            r"%CUSTOMRA_VARIABILE_INESISTENTE%\log.txt"
        );
    }

    #[test]
    fn gestisce_percentuali_isolate() {
        assert_eq!(expand_env_vars("50% certo"), "50% certo");
        assert_eq!(expand_env_vars("%"), "%");
        assert_eq!(expand_env_vars("%%"), "%%");
    }

    #[test]
    fn first_existing_log_trova_solo_file_esistenti() {
        let path = std::env::temp_dir().join(format!("customra_detect_{}.log", std::process::id()));
        std::fs::write(&path, b"x").unwrap();
        let existing = path.to_string_lossy().to_string();
        let missing = format!("{}.missing", existing);

        assert_eq!(
            first_existing_log(&[missing.as_str(), existing.as_str()]),
            Some(existing.clone())
        );
        assert_eq!(first_existing_log(&[missing.as_str()]), None);

        let _ = std::fs::remove_file(&path);
    }
}
