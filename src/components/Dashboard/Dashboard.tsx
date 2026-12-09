import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { achievements } from "../../mocks";
import { GameStatus, WatcherStatus } from "../../types";
import Sidebar from "../Sidebar/Sidebar";
import SettingsPage from "../../pages/SettingsPage";

type CredentialsInfo = {
  username: string | null;
  has_api_key: boolean;
};

const STATUS_DOT: Record<WatcherStatus["kind"], string> = {
  watching: "bg-green-600",
  waiting: "bg-amber-500",
  error: "bg-red-600",
};

function Dashboard() {
  const [activeSection, setActiveSection] = useState<string>("dashboard");
  const [gameShown, setGameShown] = useState<string>("");
  const [gameIcon, setGameIcon] = useState<string>("");
  const [enableTracking, setEnableTracking] = useState<boolean>(false);
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);
  const [watchStatuses, setWatchStatuses] = useState<
    Record<string, WatcherStatus>
  >({});

  useEffect(() => {
    const unlistenPromise = listen<GameStatus>("game-loaded", (event) => {
      setGameShown(event.payload.game_title);
      setGameIcon(event.payload.game_icon);
    });
    return () => {
      unlistenPromise.then((f) => f());
    };
  }, []);

  useEffect(() => {
    const unlistenPromise = listen<WatcherStatus>(
      "watcher-status",
      (event) => {
        setWatchStatuses((prev) => ({
          ...prev,
          [event.payload.log_path]: event.payload,
        }));
      },
    );

    const resetPromise = listen("watcher-status-reset", () => {
      setWatchStatuses({});
    });

    // Gli eventi emessi all'avvio possono arrivare prima di questo listener:
    // chiediamo al backend l'ultimo stato noto e poi continuiamo ad ascoltare.
    invoke<WatcherStatus[]>("get_watcher_statuses")
      .then((list) =>
        setWatchStatuses(
          Object.fromEntries(list.map((status) => [status.log_path, status])),
        ),
      )
      .catch((err) =>
        console.error("Lettura stato watcher fallita:", err),
      );

    return () => {
      unlistenPromise.then((f) => f());
      resetPromise.then((f) => f());
    };
  }, []);

  // Rilegge lo stato delle credenziali ogni volta che si torna alla dashboard,
  // così dopo un salvataggio in Settings il banner si aggiorna.
  useEffect(() => {
    if (activeSection !== "dashboard") return;
    invoke<CredentialsInfo>("get_credentials")
      .then((info) => setHasApiKey(info.has_api_key))
      .catch((err) => console.error("Lettura credenziali fallita:", err));
  }, [activeSection]);

  const simCheevo = () =>
    invoke("simulate_achievement", { cheevo: achievements[0] });

  const mockStatus = {
    game_id: 4033,
    game_title: "Mock Game",
    game_icon: "",
    unlocked: 0,
    total: 36,
  };

  const simGameStatus = () =>
    invoke("simulate_game_status", { status: mockStatus }).catch((err) =>
      console.error("invoke fallita:", err),
    );

  const statusList = Object.values(watchStatuses);

  return (
    <main className="bg-slate-400 min-h-screen flex">
      <Sidebar active={activeSection} onSelect={setActiveSection} />

      <div className="flex-1 flex flex-col items-center justify-center gap-5 p-6">
        {activeSection === "dashboard" && (
          <>
            <span className="font-bold text-4xl">
              Custom Retro Achievements
            </span>
            <section className="flex items-center gap-3">
              {gameIcon && (
                <img
                  src={gameIcon}
                  alt={gameShown}
                  className="w-12 h-12 rounded"
                />
              )}
              <span className="font-extrabold text-xl">
                {gameShown || "No Game Found"}
              </span>
            </section>

            {hasApiKey === false && (
              <div className="bg-amber-200 text-amber-900 rounded px-4 py-2 max-w-lg text-sm">
                Nessuna API key salvata: gli achievement arriveranno senza
                titolo né badge.{" "}
                <button
                  type="button"
                  onClick={() => setActiveSection("settings")}
                  className="underline font-semibold"
                >
                  Configura le credenziali
                </button>
              </div>
            )}

            {statusList.length > 0 && (
              <section className="flex flex-col gap-2 w-full max-w-lg">
                <h2 className="font-semibold text-lg">Stato emulatori</h2>
                {statusList.map((status) => (
                  <div
                    key={status.log_path}
                    className="flex items-start gap-2 bg-slate-300 rounded px-3 py-2"
                  >
                    <span
                      className={`mt-1.5 w-2.5 h-2.5 rounded-full shrink-0 ${STATUS_DOT[status.kind]}`}
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-semibold">
                        {status.emulator}
                      </span>
                      <span className="text-xs break-all">
                        {status.message}
                      </span>
                    </div>
                  </div>
                ))}
              </section>
            )}

            <section>
              <input
                type="checkbox"
                checked={enableTracking}
                onChange={(e) => setEnableTracking(e.target.checked)}
              />
              <label>Enable Tracking</label>
              <button onClick={simCheevo}> Simulate Cheevo Pop</button>
              <button onClick={simGameStatus}>Simulate Game Status</button>
            </section>
          </>
        )}

        {activeSection === "settings" && <SettingsPage />}
      </div>
    </main>
  );
}

export default Dashboard;
