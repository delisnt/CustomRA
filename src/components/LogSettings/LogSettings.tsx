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
    <div className="flex flex-col gap-2 max-w-sm">
      <p className="text-sm text-slate-600">
        I messaggi del backend vengono salvati in un file di log nella cartella
        dati dell'app, così un errore non resta solo nel terminale.
      </p>
      <button
        type="button"
        onClick={openLogFolder}
        className="bg-slate-200 rounded px-3 py-1 w-fit"
      >
        Apri cartella log
      </button>
      {error && <span className="text-red-600 text-sm">{error}</span>}
    </div>
  );
}

export default LogSettings;
