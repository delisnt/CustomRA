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
        emulator.log_path = expand_env_vars(&emulator.log_path);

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
}
