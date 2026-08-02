import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

function CredentialsForm() {
  const [apiKey, setApiKey] = useState("");
  const [username, setUsername] = useState("");
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await invoke("save_credentials", { apiKey, username });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error("Salvataggio credenziali fallito:", err);
    }
  };

  useEffect(() => {
    invoke<[string | null, string | null]>("get_credentials").then(
      ([savedKey, savedUser]) => {
        if (savedKey) setApiKey(savedKey);
        if (savedUser) setUsername(savedUser);
      },
    );
  }, []);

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
          className="border rounded px-2 py-1"
        />
      </label>
      <button
        type="submit"
        className="bg-blue-600 text-white rounded px-3 py-1"
      >
        Salva
      </button>
      {saved && <span className="text-green-600 text-sm">Salvato ✓</span>}
    </form>
  );
}

export default CredentialsForm;
