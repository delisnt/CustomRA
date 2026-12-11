import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

function PanelSettings() {
  const [autoOpen, setAutoOpen] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    invoke<boolean>("get_panel_auto_open")
      .then(setAutoOpen)
      .catch((err) => {
        console.error("Lettura apertura automatica fallita:", err);
        setError("Impossibile leggere l'impostazione del pannello.");
      });
  }, []);

  const toggle = async (value: boolean) => {
    setError(null);
    try {
      await invoke("set_panel_auto_open", { enabled: value });
      setAutoOpen(value);
    } catch (err) {
      console.error("Modifica apertura automatica fallita:", err);
      setError("Impossibile salvare l'impostazione del pannello.");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-md text-sm leading-relaxed text-fg-muted">
        Con un gioco in corso il pannello si apre con F10. Non compare sopra un
        gioco a schermo intero esclusivo: serve la modalità a finestra senza
        bordi.
      </p>

      <label className="flex items-center justify-between gap-4">
        <span className="flex flex-col gap-1">
          <span className="text-sm font-medium">
            Apri il pannello all'avvio del gioco
          </span>
          <span className="text-xs leading-relaxed text-fg-muted">
            Il gioco può andare in pausa mentre il pannello è aperto.
          </span>
        </span>

        <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
          <input
            type="checkbox"
            className="peer sr-only"
            checked={autoOpen ?? false}
            disabled={autoOpen === null}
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

export default PanelSettings;
