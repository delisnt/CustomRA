import { useState, useEffect } from "react";
import { ToastSettings, DEFAULT_TOAST_SETTINGS } from "../../types";
import { TOAST_PRESETS, TOAST_LIMITS } from "../../constants/toastPresets";
import {
  saveToastSettings,
  clampToastSettings,
} from "../../utils/toastSettings";
import { load } from "@tauri-apps/plugin-store";
import ToastPreview from "../ToastPreview/ToastPreview.tsx";

function ToastSettingsForm() {
  const [settings, setSettings] = useState<ToastSettings>(
    DEFAULT_TOAST_SETTINGS,
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const store = await load("settings.json", { autoSave: false });
        const saved = await store.get<ToastSettings>("toastSettings");
        if (saved) setSettings(saved);
      } catch (err) {
        console.error("Caricamento impostazioni toast fallito:", err);
        setError("Impossibile caricare le impostazioni salvate.");
      }
    })();
  }, []);

  const update = <K extends keyof ToastSettings>(
    key: K,
    value: ToastSettings[K],
  ) => setSettings((prev) => ({ ...prev, [key]: value }));

  const applyPreset = (presetName: string) => {
    const preset = TOAST_PRESETS.find((p) => p.name === presetName);
    if (preset) {
      setSettings(preset.settings); // sovrascrive tutto, posizione inclusa
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const clamped = clampToastSettings(settings);
    setSettings(clamped); // riflette subito eventuali correzioni nel form
    try {
      await saveToastSettings(clamped);
    } catch (err) {
      console.error("Salvataggio impostazioni toast fallito:", err);
      setError("Salvataggio non riuscito. Riprova.");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 max-w-sm">
      <ToastPreview settings={settings} />
      <label className="flex flex-col gap-1">
        <span className="text-sm font-semibold">Preset</span>
        <select
          defaultValue=""
          onChange={(e) => e.target.value && applyPreset(e.target.value)}
          className="border rounded px-2 py-1"
        >
          <option value="" disabled>
            Scegli un preset...
          </option>
          {TOAST_PRESETS.map((preset) => (
            <option key={preset.name} value={preset.name}>
              {preset.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-semibold">Stile Toast</span>
        <select
          value={settings.style}
          onChange={(e) =>
            update("style", e.target.value as ToastSettings["style"])
          }
          className="border rounded px-2 py-1"
        >
          <option value="classic">Classico (personalizzabile)</option>
          <option value="ps4">PlayStation 4</option>
          <option value="ps5">PlayStation 5</option>
          <option value="xbox360">Xbox 360</option>
        </select>
      </label>

      <hr />

      <label className="flex flex-col gap-1">
        <span className="text-sm">Posizione</span>
        <select
          value={settings.position}
          onChange={(e) =>
            update("position", e.target.value as ToastSettings["position"])
          }
          className="border rounded px-2 py-1"
        >
          <option value="top-left">In alto a sinistra</option>
          <option value="top-right">In alto a destra</option>
          <option value="bottom-left">In basso a sinistra</option>
          <option value="bottom-right">In basso a destra</option>
          <option value="top">In alto (centro)</option>
          <option value="bottom">In basso (centro)</option>
          <option value="left">A sinistra (centro)</option>
          <option value="right">A destra (centro)</option>
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-sm">
          Durata (ms) — {TOAST_LIMITS.durationMs.min}–
          {TOAST_LIMITS.durationMs.max}
        </span>
        <input
          type="number"
          min={TOAST_LIMITS.durationMs.min}
          max={TOAST_LIMITS.durationMs.max}
          value={settings.durationMs}
          onChange={(e) => update("durationMs", Number(e.target.value))}
          className="border rounded px-2 py-1"
        />
      </label>

      {settings.style === "classic" && (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-sm">Colore sfondo</span>
            <input
              type="color"
              value={settings.backgroundColor}
              onChange={(e) => update("backgroundColor", e.target.value)}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-sm">Colore testo</span>
            <input
              type="color"
              value={settings.textColor}
              onChange={(e) => update("textColor", e.target.value)}
            />
          </label>
        </>
      )}

      <label className="flex flex-col gap-1">
        <span className="text-sm">
          Dimensione font (px) — {TOAST_LIMITS.fontSize.min}–
          {TOAST_LIMITS.fontSize.max}
        </span>
        <input
          type="number"
          min={TOAST_LIMITS.fontSize.min}
          max={TOAST_LIMITS.fontSize.max}
          value={settings.fontSize}
          onChange={(e) => update("fontSize", Number(e.target.value))}
          className="border rounded px-2 py-1"
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-sm">
          Larghezza toast (px) — {TOAST_LIMITS.width.min}–
          {TOAST_LIMITS.width.max}
        </span>
        <input
          type="number"
          min={TOAST_LIMITS.width.min}
          max={TOAST_LIMITS.width.max}
          value={settings.width}
          onChange={(e) => update("width", Number(e.target.value))}
          className="border rounded px-2 py-1"
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-sm">
          Altezza toast (px) — {TOAST_LIMITS.height.min}–
          {TOAST_LIMITS.height.max}
        </span>
        <input
          type="number"
          min={TOAST_LIMITS.height.min}
          max={TOAST_LIMITS.height.max}
          value={settings.height}
          onChange={(e) => update("height", Number(e.target.value))}
          className="border rounded px-2 py-1"
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-sm">
          Offset orizzontale (px) — {TOAST_LIMITS.offsetX.min}–
          {TOAST_LIMITS.offsetX.max}
        </span>
        <input
          type="number"
          min={TOAST_LIMITS.offsetX.min}
          max={TOAST_LIMITS.offsetX.max}
          value={settings.offsetX}
          onChange={(e) => update("offsetX", Number(e.target.value))}
          className="border rounded px-2 py-1"
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-sm">
          Offset verticale (px) — {TOAST_LIMITS.offsetY.min}–
          {TOAST_LIMITS.offsetY.max}
        </span>
        <input
          type="number"
          min={TOAST_LIMITS.offsetY.min}
          max={TOAST_LIMITS.offsetY.max}
          value={settings.offsetY}
          onChange={(e) => update("offsetY", Number(e.target.value))}
          className="border rounded px-2 py-1"
        />
      </label>

      <button
        type="submit"
        className="bg-blue-600 text-white rounded px-3 py-1"
      >
        Salva
      </button>
      {error && <span className="text-red-600 text-sm">{error}</span>}
    </form>
  );
}

export default ToastSettingsForm;
