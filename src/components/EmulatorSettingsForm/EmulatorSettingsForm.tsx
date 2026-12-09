import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { EmulatorConfig, EMULATOR_PRESETS, EmulatorKind } from "../../types";

function EmulatorSettingsForm() {
  const [emulators, setEmulators] = useState<EmulatorConfig[]>([]);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    invoke<EmulatorConfig[]>("get_emulators")
      .then((data) => setEmulators(data.length ? data : []))
      .catch((err) => {
        console.error("Errore caricamento emulatori:", err);
        setError("Impossibile caricare la configurazione degli emulatori.");
      });
  }, []);

  const addEmulator = (preset?: (typeof EMULATOR_PRESETS)[number]) => {
    setEmulators((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: preset?.name ?? "Custom",
        logPath: preset?.logPath ?? "",
        windowTitle: preset?.windowTitle ?? "",
        kind: preset?.kind ?? "custom",
        processName: preset?.processName ?? "",
      },
    ]);
  };

  const handlePickLogFile = async (id: string) => {
    try {
      const selected = await open({
        multiple: false,
        directory: false,
        filters: [
          { name: "File di log", extensions: ["log", "txt"] },
          { name: "Tutti i file", extensions: ["*"] },
        ],
      });
      if (selected && typeof selected === "string") {
        updateEmulator(id, "logPath", selected);
      }
    } catch (err) {
      console.error("Selezione file fallita:", err);
    }
  };

  const updateEmulator = <K extends keyof EmulatorConfig>(
    id: string,
    key: K,
    value: EmulatorConfig[K],
  ) => {
    setEmulators((prev) =>
      prev.map((e) => (e.id === id ? { ...e, [key]: value } : e)),
    );
  };

  const removeEmulator = (id: string) => {
    setEmulators((prev) => prev.filter((e) => e.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await invoke("save_emulators", { emulators });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error("Salvataggio emulatori fallito:", err);
      setError("Salvataggio non riuscito. Controlla i percorsi e riprova.");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 max-w-lg">
      <div className="flex flex-col gap-3">
        {emulators.map((emu) => (
          <div key={emu.id} className="border rounded p-3 flex flex-col gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-sm font-semibold">Nome Emulatore</span>
              <input
                type="text"
                value={emu.name}
                onChange={(e) => updateEmulator(emu.id, "name", e.target.value)}
                className="border rounded px-2 py-1"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm">Percorso Log</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={emu.logPath}
                  readOnly
                  placeholder="Nessun file selezionato"
                  className="border rounded px-2 py-1 flex-1 bg-slate-50 text-sm"
                />
                <button
                  type="button"
                  onClick={() => handlePickLogFile(emu.id)}
                  className="bg-slate-200 rounded px-3 py-1 text-sm whitespace-nowrap"
                >
                  Sfoglia...
                </button>
              </div>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm">
                Titolo Finestra (per aggancio overlay)
              </span>
              <input
                type="text"
                value={emu.windowTitle}
                onChange={(e) =>
                  updateEmulator(emu.id, "windowTitle", e.target.value)
                }
                placeholder="es. RetroArch"
                className="border rounded px-2 py-1"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm">Tipo (per parsing log)</span>
              <select
                value={emu.kind}
                onChange={(e) =>
                  updateEmulator(emu.id, "kind", e.target.value as EmulatorKind)
                }
                className="border rounded px-2 py-1"
              >
                <option value="retroarch">RetroArch</option>
                <option value="pcsx2">PCSX2</option>
                <option value="dolphin">Dolphin</option>
                <option value="custom">Custom</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-sm">
                Nome Processo (per PCSX2, opzionale altrimenti)
              </span>
              <input
                type="text"
                value={emu.processName}
                onChange={(e) =>
                  updateEmulator(emu.id, "processName", e.target.value)
                }
                placeholder="es. pcsx2"
                className="border rounded px-2 py-1"
              />
            </label>
            <button
              type="button"
              onClick={() => removeEmulator(emu.id)}
              className="text-red-600 text-sm self-start"
            >
              Rimuovi
            </button>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {EMULATOR_PRESETS.map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() => addEmulator(preset)}
            className="bg-slate-200 rounded px-2 py-1 text-sm"
          >
            + {preset.name}
          </button>
        ))}
        <button
          type="button"
          onClick={() => addEmulator()}
          className="bg-slate-200 rounded px-2 py-1 text-sm"
        >
          + Custom
        </button>
      </div>

      <button
        type="submit"
        className="bg-blue-600 text-white rounded px-3 py-1 w-fit"
      >
        Salva
      </button>
      {saved && (
        <span className="text-green-600 text-sm">
          Salvato ✓ (applicato subito)
        </span>
      )}
      {error && <span className="text-red-600 text-sm">{error}</span>}
    </form>
  );
}

export default EmulatorSettingsForm;
