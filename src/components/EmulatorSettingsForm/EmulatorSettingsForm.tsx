import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import {
  EmulatorConfig,
  EmulatorConfigJson,
  EmulatorProbe,
  EMULATOR_PRESETS,
  EmulatorKind,
  WindowTargetKind,
  emulatorFromJson,
  emulatorToJson,
} from "../../types";

function EmulatorSettingsForm() {
  const [emulators, setEmulators] = useState<EmulatorConfig[]>([]);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [detectMessage, setDetectMessage] = useState<string | null>(null);
  const [probing, setProbing] = useState<Record<string, boolean>>({});
  const [probes, setProbes] = useState<Record<string, EmulatorProbe>>({});

  useEffect(() => {
    invoke<EmulatorConfigJson[]>("get_emulators")
      .then((data) => setEmulators(data.map(emulatorFromJson)))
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
        targetKind: preset?.targetKind ?? "windowTitle",
        targetValue: preset?.targetValue ?? "",
        kind: preset?.kind ?? "custom",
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

  const clearProbe = (id: string) => {
    setProbes((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const updateEmulator = <K extends keyof EmulatorConfig>(
    id: string,
    key: K,
    value: EmulatorConfig[K],
  ) => {
    clearProbe(id);
    setEmulators((prev) =>
      prev.map((e) => (e.id === id ? { ...e, [key]: value } : e)),
    );
  };

  const removeEmulator = (id: string) => {
    clearProbe(id);
    setEmulators((prev) => prev.filter((e) => e.id !== id));
  };

  const handleDetect = async () => {
    setDetectMessage(null);
    setDetecting(true);
    try {
      const detected = await invoke<EmulatorConfigJson[]>("detect_emulators");
      const known = new Set(emulators.map((e) => `${e.kind}|${e.logPath}`));
      const additions = detected
        .map(emulatorFromJson)
        .filter((e) => !known.has(`${e.kind}|${e.logPath}`))
        .map((e) => ({ ...e, id: crypto.randomUUID() }));

      if (additions.length === 0) {
        setDetectMessage("Nessun nuovo emulatore rilevato.");
        return;
      }

      setEmulators((prev) => [...prev, ...additions]);
      setDetectMessage(`Emulatori aggiunti: ${additions.length}.`);
    } catch (err) {
      console.error("Rilevamento emulatori fallito:", err);
      setDetectMessage("Rilevamento non riuscito.");
    } finally {
      setDetecting(false);
    }
  };

  const handleProbe = async (emu: EmulatorConfig) => {
    setProbing((prev) => ({ ...prev, [emu.id]: true }));
    clearProbe(emu.id);
    try {
      const probe = await invoke<EmulatorProbe>("probe_emulator", {
        emulator: emulatorToJson(emu),
      });
      setProbes((prev) => ({ ...prev, [emu.id]: probe }));
    } catch (err) {
      console.error("Prova emulatore fallita:", err);
      setProbes((prev) => ({
        ...prev,
        [emu.id]: {
          log_path: emu.logPath,
          log_exists: false,
          window_found: false,
          error: String(err),
        },
      }));
    } finally {
      setProbing((prev) => ({ ...prev, [emu.id]: false }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const missingName = emulators.find((emu) => !emu.name.trim());
    if (missingName) {
      setError("Ogni emulatore deve avere un nome.");
      return;
    }
    const missingLog = emulators.find((emu) => !emu.logPath.trim());
    if (missingLog) {
      setError(`Imposta il percorso del log per '${missingLog.name}'.`);
      return;
    }
    const missingTarget = emulators.find((emu) => !emu.targetValue.trim());
    if (missingTarget) {
      setError(
        `Configura un titolo finestra o un nome processo per '${missingTarget.name}'.`,
      );
      return;
    }

    try {
      await invoke("save_emulators", {
        emulators: emulators.map(emulatorToJson),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error("Salvataggio emulatori fallito:", err);
      setError(String(err));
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
                Aggancio overlay (per posizionare i toast)
              </span>
              <select
                value={emu.targetKind}
                onChange={(e) =>
                  updateEmulator(
                    emu.id,
                    "targetKind",
                    e.target.value as WindowTargetKind,
                  )
                }
                className="border rounded px-2 py-1"
              >
                <option value="windowTitle">Titolo finestra</option>
                <option value="processName">Nome processo</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm">
                {emu.targetKind === "windowTitle"
                  ? "Titolo finestra (parziale)"
                  : "Nome processo"}
              </span>
              <input
                type="text"
                value={emu.targetValue}
                onChange={(e) =>
                  updateEmulator(emu.id, "targetValue", e.target.value)
                }
                placeholder={
                  emu.targetKind === "windowTitle"
                    ? "es. RetroArch"
                    : "es. pcsx2"
                }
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
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleProbe(emu)}
                disabled={probing[emu.id]}
                className="bg-slate-200 rounded px-2 py-1 text-sm disabled:opacity-60"
              >
                {probing[emu.id] ? "Prova..." : "Prova aggancio"}
              </button>
              <button
                type="button"
                onClick={() => removeEmulator(emu.id)}
                className="text-red-600 text-sm"
              >
                Rimuovi
              </button>
            </div>
            {probes[emu.id] && (
              <div className="text-xs flex flex-col gap-0.5 bg-slate-50 rounded p-2">
                <span
                  className={
                    probes[emu.id].log_exists ? "text-green-700" : "text-red-600"
                  }
                >
                  Log: {probes[emu.id].log_exists ? "trovato" : "non trovato"} (
                  {probes[emu.id].log_path})
                </span>
                <span
                  className={
                    probes[emu.id].window_found
                      ? "text-green-700"
                      : "text-amber-600"
                  }
                >
                  Finestra:{" "}
                  {probes[emu.id].window_found
                    ? "trovata"
                    : "non trovata (emulatore chiuso?)"}
                </span>
                {probes[emu.id].error && (
                  <span className="text-red-600">{probes[emu.id].error}</span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleDetect}
          disabled={detecting}
          className="bg-emerald-600 text-white rounded px-3 py-1 text-sm disabled:opacity-60"
        >
          {detecting ? "Rilevamento..." : "Rileva automaticamente"}
        </button>
        {detectMessage && (
          <span className="text-xs text-slate-600">{detectMessage}</span>
        )}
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
