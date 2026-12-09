import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { achievements } from "../../mocks";
import { Achievement, GameStatus, WatcherStatus } from "../../types";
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

const HISTORY_LIMIT = 20;

function HistoryRow({ achievement }: { achievement: Achievement }) {
  return (
    <div className="flex items-center gap-3 bg-slate-300 rounded px-3 py-2">
      {achievement.badge && (
        <img
          src={achievement.badge}
          alt=""
          className="w-9 h-9 rounded shrink-0"
        />
      )}
      <div className="flex flex-col min-w-0 flex-1">
        <span className="text-sm font-semibold truncate">
          {achievement.title}
        </span>
        <span className="text-xs truncate">{achievement.description}</span>
      </div>
      <span className="text-xs font-bold shrink-0">{achievement.points}</span>
    </div>
  );
}

function Dashboard() {
  const [activeSection, setActiveSection] = useState<string>("dashboard");
  const [game, setGame] = useState<GameStatus | null>(null);
  const [history, setHistory] = useState<Achievement[]>([]);
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);
  const [watchStatuses, setWatchStatuses] = useState<
    Record<string, WatcherStatus>
  >({});

  useEffect(() => {
    const unlistenGame = listen<GameStatus>("game-loaded", (event) => {
      setGame(event.payload);
    });
    // Il progresso cambia durante la sessione (uno sblocco alla volta) e non
    // deve produrre un toast: lo ascolta solo la Dashboard.
    const unlistenProgress = listen<GameStatus>(
      "game-progress-updated",
      (event) => setGame(event.payload),
    );
    // A emulatore chiuso la Dashboard torna allo stato vuoto.
    const unlistenUnloaded = listen("game-unloaded", () => setGame(null));

    return () => {
      unlistenGame.then((f) => f());
      unlistenProgress.then((f) => f());
      unlistenUnloaded.then((f) => f());
    };
  }, []);

  useEffect(() => {
    const unlistenPromise = listen<WatcherStatus>(
      "watcher-status",
      (event) => {
        setWatchStatuses((prev) => ({
          ...prev,
          [event.payload.id]: event.payload,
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
          Object.fromEntries(list.map((status) => [status.id, status])),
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

  // Storico degli achievement: vive nel backend, così è condiviso tra le
  // finestre e sopravvive all'apertura della dashboard.
  useEffect(() => {
    invoke<Achievement[]>("get_achievement_history")
      .then(setHistory)
      .catch((err) =>
        console.error("Lettura storico achievement fallita:", err),
      );

    const unlistenPromise = listen<Achievement>(
      "achievement-sent",
      (event) => {
        setHistory((prev) => [event.payload, ...prev].slice(0, HISTORY_LIMIT));
      },
    );
    return () => {
      unlistenPromise.then((f) => f());
    };
  }, []);

  // Rilegge lo stato delle credenziali ogni volta che si torna alla dashboard,
  // così dopo un salvataggio in Impostazioni il banner si aggiorna.
  useEffect(() => {
    if (activeSection !== "dashboard") return;
    invoke<CredentialsInfo>("get_credentials")
      .then((info) => setHasApiKey(info.has_api_key))
      .catch((err) => console.error("Lettura credenziali fallita:", err));
  }, [activeSection]);

  const simulateAchievement = () =>
    invoke("simulate_achievement", { cheevo: achievements[0] }).catch((err) =>
      console.error("Simulazione achievement fallita:", err),
    );

  const mockStatus = {
    game_id: 4033,
    game_title: "Mock Game",
    game_icon: "",
    unlocked: 0,
    total: 36,
    hardcore: false,
  };

  const simulateGameStatus = () =>
    invoke("simulate_game_status", { status: mockStatus }).catch((err) =>
      console.error("Simulazione stato gioco fallita:", err),
    );

  const statusList = Object.values(watchStatuses);

  return (
    <main className="bg-slate-400 min-h-screen flex">
      <Sidebar active={activeSection} onSelect={setActiveSection} />

      <div className="flex-1 flex flex-col items-center justify-start gap-5 p-6">
        {activeSection === "dashboard" && (
          <>
            <span className="font-bold text-4xl">
              Custom Retro Achievements
            </span>

            <section className="flex items-center gap-3 bg-slate-300 rounded-lg px-4 py-3 w-full max-w-lg">
              {game?.game_icon && (
                <img
                  src={game.game_icon}
                  alt={game.game_title}
                  className="w-12 h-12 rounded"
                />
              )}
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-extrabold text-xl truncate">
                    {game ? game.game_title : "Nessun gioco rilevato"}
                  </span>
                  {game?.hardcore && (
                    <span className="text-[10px] uppercase tracking-wide bg-red-700 text-white rounded px-1.5 py-0.5 font-bold shrink-0">
                      Hardcore
                    </span>
                  )}
                </div>
                {game && game.total > 0 && (
                  <span className="text-sm">
                    {game.unlocked}/{game.total} obiettivi sbloccati
                  </span>
                )}
              </div>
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
                    key={status.id}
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

            <section className="flex flex-col gap-2 w-full max-w-lg pb-8">
              <h2 className="font-semibold text-lg">Achievement recenti</h2>
              {history.length === 0 ? (
                <span className="text-sm text-slate-600">
                  Nessun achievement registrato.
                </span>
              ) : (
                history.map((achievement) => (
                  <HistoryRow
                    key={`${achievement.id}-${achievement.title}`}
                    achievement={achievement}
                  />
                ))
              )}
            </section>

            {import.meta.env.DEV && (
              <details className="text-sm bg-slate-300 rounded px-3 py-2 w-full max-w-lg">
                <summary className="cursor-pointer font-semibold">
                  Strumenti di sviluppo
                </summary>
                <div className="flex gap-2 mt-2">
                  <button
                    type="button"
                    onClick={simulateAchievement}
                    className="bg-slate-200 rounded px-2 py-1"
                  >
                    Simula achievement
                  </button>
                  <button
                    type="button"
                    onClick={simulateGameStatus}
                    className="bg-slate-200 rounded px-2 py-1"
                  >
                    Simula stato gioco
                  </button>
                </div>
              </details>
            )}
          </>
        )}

        {activeSection === "settings" && <SettingsPage />}
      </div>
    </main>
  );
}

export default Dashboard;
