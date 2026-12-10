import { useState, useEffect } from "react";
import { ToastSettings, DEFAULT_TOAST_SETTINGS } from "../../types";
import { TOAST_PRESETS, TOAST_LIMITS } from "../../constants/toastPresets";
import { TOAST_STYLE_COLORS } from "../../constants/toastThemes";
import {
  saveToastSettings,
  clampToastSettings,
  normalizeToastSettings,
} from "../../utils/toastSettings";
import { load } from "@tauri-apps/plugin-store";
import ToastPreview from "../ToastPreview/ToastPreview.tsx";

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-md border border-ink-600 bg-ink-950/50 px-3 py-2">
      <span className="text-[13px] text-fg-muted">{label}</span>
      <span className="flex items-center gap-2">
        <span className="font-mono text-[11px] text-fg-muted">{value}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 w-10 cursor-pointer rounded border border-ink-600 bg-ink-950 p-0.5 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded [&::-webkit-color-swatch]:border-0"
        />
      </span>
    </label>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="label">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="field font-mono"
      />
      <span className="font-mono text-[11px] text-fg-faint">
        {min}–{max}
        {unit ? ` ${unit}` : ""}
      </span>
    </label>
  );
}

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
        if (saved) setSettings(normalizeToastSettings(saved));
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

  // Cambiare stile riporta i colori della tavolozza dello stile scelto:
  // le vecchie tinte (es. classico bianco/nero) non hanno senso su PS5.
  const applyStyle = (style: ToastSettings["style"]) => {
    setSettings((prev) => ({ ...prev, style, ...TOAST_STYLE_COLORS[style] }));
  };

  const resetColors = () => {
    setSettings((prev) => ({ ...prev, ...TOAST_STYLE_COLORS[prev.style] }));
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
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <ToastPreview settings={settings} />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="label">Preset</span>
          <select
            defaultValue=""
            onChange={(e) => e.target.value && applyPreset(e.target.value)}
            className="field"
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

        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="label">Stile toast</span>
          <select
            value={settings.style}
            onChange={(e) =>
              applyStyle(e.target.value as ToastSettings["style"])
            }
            className="field"
          >
            <option value="classic">Classico</option>
            <option value="ps4">PlayStation 4</option>
            <option value="ps5">PlayStation 5</option>
            <option value="xbox360">Xbox 360</option>
          </select>
        </label>
      </div>

      <div className="flex flex-col gap-3 border-t border-ink-700/70 pt-5">
        <div>
          <h3 className="font-display text-sm font-semibold">Colori</h3>
          <p className="mt-1 text-xs leading-relaxed text-fg-muted">
            L'accento colora la barra laterale, l'etichetta o i punti secondo
            lo stile.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <ColorField
            label="Sfondo"
            value={settings.backgroundColor}
            onChange={(value) => update("backgroundColor", value)}
          />
          <ColorField
            label="Testo"
            value={settings.textColor}
            onChange={(value) => update("textColor", value)}
          />
          <ColorField
            label="Accento"
            value={settings.accentColor}
            onChange={(value) => update("accentColor", value)}
          />
        </div>

        <button
          type="button"
          onClick={resetColors}
          className="btn-ghost w-fit px-0 text-xs hover:bg-transparent"
        >
          Ripristina i colori dello stile
        </button>
      </div>

      <div className="flex flex-col gap-3 border-t border-ink-700/70 pt-5">
        <h3 className="font-display text-sm font-semibold">
          Posizione e dimensioni
        </h3>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="label">Posizione</span>
            <select
              value={settings.position}
              onChange={(e) =>
                update("position", e.target.value as ToastSettings["position"])
              }
              className="field"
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

          <NumberField
            label="Durata"
            value={settings.durationMs}
            min={TOAST_LIMITS.durationMs.min}
            max={TOAST_LIMITS.durationMs.max}
            unit="ms"
            onChange={(value) => update("durationMs", value)}
          />

          <NumberField
            label="Dimensione font"
            value={settings.fontSize}
            min={TOAST_LIMITS.fontSize.min}
            max={TOAST_LIMITS.fontSize.max}
            unit="px"
            onChange={(value) => update("fontSize", value)}
          />

          <NumberField
            label="Larghezza toast"
            value={settings.width}
            min={TOAST_LIMITS.width.min}
            max={TOAST_LIMITS.width.max}
            unit="px"
            onChange={(value) => update("width", value)}
          />

          <NumberField
            label="Altezza toast"
            value={settings.height}
            min={TOAST_LIMITS.height.min}
            max={TOAST_LIMITS.height.max}
            unit="px"
            onChange={(value) => update("height", value)}
          />

          <NumberField
            label="Offset orizzontale"
            value={settings.offsetX}
            min={TOAST_LIMITS.offsetX.min}
            max={TOAST_LIMITS.offsetX.max}
            unit="px"
            onChange={(value) => update("offsetX", value)}
          />

          <NumberField
            label="Offset verticale"
            value={settings.offsetY}
            min={TOAST_LIMITS.offsetY.min}
            max={TOAST_LIMITS.offsetY.max}
            unit="px"
            onChange={(value) => update("offsetY", value)}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-ink-700/70 pt-4">
        <button type="submit" className="btn-primary">
          Salva
        </button>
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

export default ToastSettingsForm;
