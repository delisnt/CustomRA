import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { formatShortcut, shortcutFromEvent } from "../../utils/shortcut";

function PanelSettings() {
  const [autoOpen, setAutoOpen] = useState<boolean | null>(null);
  const [shortcut, setShortcut] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    invoke<boolean>("get_panel_auto_open")
      .then(setAutoOpen)
      .catch((err) => {
        console.error("Lettura apertura automatica fallita:", err);
        setError("Impossibile leggere l'impostazione del pannello.");
      });
    invoke<string>("get_panel_shortcut")
      .then(setShortcut)
      .catch((err) => {
        console.error("Lettura combo del pannello fallita:", err);
        setError("Impossibile leggere la combinazione del pannello.");
      });
  }, []);

  // Durante la cattura il prossimo tasto (con i modificatori premuti) diventa
  // la combo; Esc annulla. Il listener è in fase di cattura per non far
  // arrivare il tasto ad altri gestori.
  useEffect(() => {
    if (!capturing) return;

    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();

      if (event.code === "Escape") {
        setCapturing(false);
        return;
      }
      const next = shortcutFromEvent(event);
      if (!next) return;

      setCapturing(false);
      setError(null);
      invoke<string>("set_panel_shortcut", { shortcut: next })
        .then(setShortcut)
        .catch((err) => {
          console.error("Modifica combo del pannello fallita:", err);
          setError(
            typeof err === "string" && err
              ? err
              : "Impossibile salvare la combinazione del pannello.",
          );
        });
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [capturing]);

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
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <span className="flex flex-col gap-1">
          <span className="text-sm font-medium">
            Combinazione per aprire il pannello
          </span>
          <span className="max-w-md text-xs leading-relaxed text-fg-muted">
            Un tasto F oppure una combinazione con Ctrl, Alt o Maiusc. Il
            pannello non compare sopra un gioco a schermo intero esclusivo:
            serve la modalità a finestra senza bordi.
          </span>
        </span>

        <span className="flex shrink-0 items-center gap-2">
          <kbd className="rounded border border-ink-600 bg-ink-800 px-2 py-1 font-mono text-xs">
            {capturing
              ? "Premi i tasti…"
              : shortcut
                ? formatShortcut(shortcut)
                : "…"}
          </kbd>
          <button
            type="button"
            className="btn-secondary"
            disabled={shortcut === null}
            onClick={() => {
              setError(null);
              setCapturing((value) => !value);
            }}
          >
            {capturing ? "Annulla" : "Cambia"}
          </button>
        </span>
      </div>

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
