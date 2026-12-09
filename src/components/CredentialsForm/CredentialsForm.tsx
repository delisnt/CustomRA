import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

type CredentialsInfo = {
  username: string | null;
  has_api_key: boolean;
};

type Feedback = { ok: boolean; text: string };

function CredentialsForm() {
  const [apiKey, setApiKey] = useState("");
  const [username, setUsername] = useState("");
  const [hasSavedKey, setHasSavedKey] = useState(false);
  const [hasSavedCredentials, setHasSavedCredentials] = useState(false);
  const [saved, setSaved] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  useEffect(() => {
    invoke<CredentialsInfo>("get_credentials")
      .then((info) => {
        if (info.username) setUsername(info.username);
        setHasSavedKey(info.has_api_key);
        setHasSavedCredentials(Boolean(info.username || info.has_api_key));
      })
      .catch((err) => {
        console.error("Lettura credenziali fallita:", err);
        setFeedback({
          ok: false,
          text: "Impossibile leggere le credenziali salvate.",
        });
      });
  }, []);

  const handleVerify = async () => {
    setFeedback(null);
    setVerifying(true);
    try {
      // Campo vuoto = usa la chiave già salvata (lo gestisce il backend).
      await invoke("verify_credentials", {
        apiKey: apiKey.trim() || null,
        username,
      });
      setFeedback({ ok: true, text: "Credenziali valide." });
    } catch (err) {
      setFeedback({ ok: false, text: String(err) });
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!username.trim()) {
      setFeedback({
        ok: false,
        text: "Inserisci lo username RetroAchievements.",
      });
      return;
    }

    try {
      // Il backend non restituisce mai la chiave salvata: campo vuoto = mantieni quella attuale.
      await invoke("save_credentials", {
        apiKey: apiKey.trim() || null,
        username,
      });
      if (apiKey.trim()) setHasSavedKey(true);
      setHasSavedCredentials(true);
      setApiKey("");
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error("Salvataggio credenziali fallito:", err);
      setFeedback({
        ok: false,
        text: "Salvataggio non riuscito. Riprova.",
      });
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Rimuovere username e API key salvati?")) return;
    setFeedback(null);
    try {
      await invoke("delete_credentials");
      setApiKey("");
      setUsername("");
      setHasSavedKey(false);
      setHasSavedCredentials(false);
      setFeedback({ ok: true, text: "Credenziali rimosse." });
    } catch (err) {
      console.error("Rimozione credenziali fallita:", err);
      setFeedback({
        ok: false,
        text: "Rimozione non riuscita. Riprova.",
      });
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
      <div className="flex items-center gap-2">
        <button
          type="submit"
          className="bg-blue-600 text-white rounded px-3 py-1"
        >
          Salva
        </button>
        <button
          type="button"
          onClick={handleVerify}
          disabled={verifying}
          className="bg-slate-200 rounded px-3 py-1 disabled:opacity-60"
        >
          {verifying ? "Verifica in corso..." : "Verifica credenziali"}
        </button>
        {hasSavedCredentials && (
          <button
            type="button"
            onClick={handleDelete}
            className="text-red-600 rounded px-3 py-1 hover:bg-red-50"
          >
            Rimuovi credenziali
          </button>
        )}
      </div>
      {saved && <span className="text-green-600 text-sm">Salvato ✓</span>}
      {feedback && (
        <span
          className={`text-sm ${feedback.ok ? "text-green-600" : "text-red-600"}`}
        >
          {feedback.text}
        </span>
      )}
    </form>
  );
}

export default CredentialsForm;
