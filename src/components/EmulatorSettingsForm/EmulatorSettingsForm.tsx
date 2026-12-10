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
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-4">
        {emulators.length === 0 && (
          <p className="rounded-md border border-dashed border-ink-600 px-4 py-6 text-center text-sm text-fg-muted">
            Nessun emulatore configurato. Aggiungine uno qui sotto o usa il
            rilevamento automatico.
          </p>
        )}

        {emulators.map((emu) => (
          <fieldset
            key={emu.id}
            className="flex flex-col gap-3 border-t border-ink-700/70 pt-4 first:border-t-0 first:pt-0"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-baseline gap-2">
                <span className="truncate font-display text-sm font-semibold">
                  {emu.name || "Nuovo emulatore"}
                </span>
                <span className="meta shrink-0">{emu.kind}</span>
              </div>
              <button
                type="button"
                onClick={() => removeEmulator(emu.id)}
                className="btn-danger shrink-0 px-2 py-1 text-xs"
              >
                Rimuovi
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="label">Nome Emulatore</span>
                <input
                  type="text"
                  value={emu.name}
                  onChange={(e) =>
                    updateEmulator(emu.id, "name", e.target.value)
                  }
                  className="field"
                />
              </label>

              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="label">Percorso Log</span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={emu.logPath}
                    readOnly
                    placeholder="Nessun file selezionato"
                    className="field field-mono flex-1 text-fg-muted"
                  />
                  <button
                    type="button"
                    onClick={() => handlePickLogFile(emu.id)}
                    className="btn-secondary shrink-0 whitespace-nowrap"
                  >
                    Sfoglia...
                  </button>
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="label">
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
                  className="field"
                >
                  <option value="windowTitle">Titolo finestra</option>
                  <option value="processName">Nome processo</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="label">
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
                  className="field field-mono"
                />
              </label>

              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="label">Tipo (per parsing log)</span>
                <select
                  value={emu.kind}
                  onChange={(e) =>
                    updateEmulator(
                      emu.id,
                      "kind",
                      e.target.value as EmulatorKind,
                    )
                  }
                  className="field"
                >
                  <option value="retroarch">RetroArch</option>
                  <option value="pcsx2">PCSX2</option>
                  <option value="dolphin">Dolphin</option>
                  <option value="custom">Custom</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => handleProbe(emu)}
                disabled={probing[emu.id]}
                className="btn-secondary"
              >
                {probing[emu.id] ? "Prova..." : "Prova aggancio"}
              </button>
            </div>

            {probes[emu.id] && (
              <div className="flex flex-col gap-1.5 rounded-md border border-ink-700 bg-ink-950/60 p-3 font-mono text-[11px]">
                <span
                  className={`flex items-start gap-2 ${
                    probes[emu.id].log_exists ? "text-live" : "text-danger"
                  }`}
                >
                  <span
                    className={`status-dot mt-1 ${
                      probes[emu.id].log_exists ? "bg-live" : "bg-danger"
                    }`}
                  />
                  <span className="break-all">
                    Log:{" "}
                    {probes[emu.id].log_exists ? "trovato" : "non trovato"} (
                    {probes[emu.id].log_path})
                  </span>
                </span>
                <span
                  className={`flex items-start gap-2 ${
                    probes[emu.id].window_found ? "text-live" : "text-warn"
                  }`}
                >
                  <span
                    className={`status-dot mt-1 ${
                      probes[emu.id].window_found ? "bg-live" : "bg-warn"
                    }`}
                  />
                  <span className="break-all">
                    Finestra:{" "}
                    {probes[emu.id].window_found
                      ? "trovata"
                      : "non trovata (emulatore chiuso?)"}
                  </span>
                </span>
                {probes[emu.id].error && (
                  <span className="break-all text-danger">
                    {probes[emu.id].error}
                  </span>
                )}
              </div>
            )}
          </fieldset>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-ink-700/70 pt-4">
        <button
          type="button"
          onClick={handleDetect}
          disabled={detecting}
          className="btn-secondary"
        >
          {detecting ? "Rilevamento..." : "Rileva automaticamente"}
        </button>
        {detectMessage && (
          <span className="text-xs text-fg-muted">{detectMessage}</span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {EMULATOR_PRESETS.map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() => addEmulator(preset)}
            className="btn-secondary px-2.5 py-1 text-xs"
          >
            + {preset.name}
          </button>
        ))}
        <button
          type="button"
          onClick={() => addEmulator()}
          className="btn-secondary px-2.5 py-1 text-xs"
        >
          + Custom
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-ink-700/70 pt-4">
        <button type="submit" className="btn-primary">
          Salva
        </button>
        {saved && (
          <span className="flex items-center gap-2 text-sm text-live">
            <span className="status-dot bg-live" />
            Salvato ✓ (applicato subito)
          </span>
        )}
        {error && (
          <span className="flex items-center gap-2 text-sm text-danger">
            <span className="status-dot bg-danger" />
            {error}
          </span>
        )}
      </div>
    </form>
  );
}

export default EmulatorSettingsForm;
