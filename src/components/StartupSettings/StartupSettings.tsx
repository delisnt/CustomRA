import { useEffect, useState } from "react";
import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";

function StartupSettings() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    isEnabled()
      .then(setEnabled)
      .catch((err) => {
        console.error("Lettura autostart fallita:", err);
        setError("Impossibile leggere l'impostazione di avvio automatico.");
      });
  }, []);

  const toggle = async (value: boolean) => {
    setError(null);
    try {
      await (value ? enable() : disable());
      setEnabled(value);
    } catch (err) {
      console.error("Modifica autostart fallita:", err);
      setError("Impossibile modificare l'avvio automatico.");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center justify-between gap-4">
        <span className="flex flex-col gap-1">
          <span className="text-sm font-medium">
            Avvia customRA con Windows
          </span>
          <span className="text-xs leading-relaxed text-fg-muted">
            L'app parte ridotta nella tray e continua a seguire i log.
          </span>
        </span>

        <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
          <input
            type="checkbox"
            className="peer sr-only"
            checked={enabled ?? false}
            disabled={enabled === null}
            onChange={(e) => toggle(e.target.checked)}
          />
          <span
            aria-hidden="true"
            className="h-6 w-11 rounded-full border border-ink-600 bg-ink-800 transition-colors peer-checked:border-bar/60 peer-checked:bg-bar/25 peer-focus-visible:ring-2 peer-focus-visible:ring-bar/50 peer-disabled:opacity-50"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-fg-muted transition-transform peer-checked:translate-x-5 peer-checked:bg-bar peer-disabled:opacity-50"
          />
        </span>
      </label>

      {error && (
        <span className="flex items-center gap-2 text-sm text-danger">
          <span className="status-dot bg-danger" />
          {error}
        </span>
      )}
    </div>
  );
}

export default StartupSettings;
