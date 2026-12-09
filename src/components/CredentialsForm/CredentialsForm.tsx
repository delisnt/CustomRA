import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

type CredentialsInfo = {
  username: string | null;
  has_api_key: boolean;
};

function CredentialsForm() {
  const [apiKey, setApiKey] = useState("");
  const [username, setUsername] = useState("");
  const [hasSavedKey, setHasSavedKey] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    invoke<CredentialsInfo>("get_credentials")
      .then((info) => {
        if (info.username) setUsername(info.username);
        setHasSavedKey(info.has_api_key);
      })
      .catch((err) => console.error("Lettura credenziali fallita:", err));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      // Il backend non restituisce mai la chiave salvata: campo vuoto = mantieni quella attuale.
      await invoke("save_credentials", {
        apiKey: apiKey.trim() || null,
        username,
      });
      if (apiKey.trim()) setHasSavedKey(true);
      setApiKey("");
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error("Salvataggio credenziali fallito:", err);
      setError("Salvataggio non riuscito. Riprova.");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 max-w-sm">
      <label className="flex flex-col gap-1">
        <span className="text-sm">Username RetroAchievements</span>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="border rounded px-2 py-1"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">API Key</span>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder={
            hasSavedKey ? "•••••••• (chiave già salvata)" : "Inserisci la API key"
          }
          className="border rounded px-2 py-1"
        />
        <span className="text-xs text-slate-500">
          {hasSavedKey
            ? "Una chiave è già salvata e cifrata dal sistema operativo. Lascia il campo vuoto per non cambiarla."
            : "Viene salvata cifrata tramite Windows DPAPI, mai in chiaro su disco."}
        </span>
      </label>
      <button
        type="submit"
        className="bg-blue-600 text-white rounded px-3 py-1"
      >
        Salva
      </button>
      {saved && <span className="text-green-600 text-sm">Salvato ✓</span>}
      {error && <span className="text-red-600 text-sm">{error}</span>}
    </form>
  );
}

export default CredentialsForm;
