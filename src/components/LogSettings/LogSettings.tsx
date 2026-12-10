import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";

function LogSettings() {
  const [error, setError] = useState<string | null>(null);

  const openLogFolder = () => {
    setError(null);
    invoke("open_log_folder").catch((err) => {
      console.error("Apertura cartella log fallita:", err);
      setError("Impossibile aprire la cartella dei log.");
    });
  };

  return (
    <div className="flex max-w-md flex-col gap-3">
      <p className="text-sm leading-relaxed text-fg-muted">
        I messaggi del backend vengono salvati in un file di log nella cartella
        dati dell'app, così un errore non resta solo nel terminale.
      </p>
      <button
        type="button"
        onClick={openLogFolder}
        className="btn-secondary w-fit"
      >
        Apri cartella log
      </button>
      {error && (
        <span className="flex items-center gap-2 text-sm text-danger">
          <span className="status-dot bg-danger" />
          {error}
        </span>
      )}
    </div>
  );
}

export default LogSettings;
