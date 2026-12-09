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
    <div className="flex flex-col gap-2">
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={enabled ?? false}
          disabled={enabled === null}
          onChange={(e) => toggle(e.target.checked)}
        />
        <span className="text-sm">Avvia customRA con Windows</span>
      </label>
      <span className="text-xs text-slate-500">
        L'app parte ridotta nella tray e continua a seguire i log.
      </span>
      {error && <span className="text-red-600 text-sm">{error}</span>}
    </div>
  );
}

export default StartupSettings;
