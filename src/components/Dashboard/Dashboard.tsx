import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { achievements } from "../../mocks";
import { GameStatus } from "../../types";
import CredentialsForm from "../CredentialsForm/CredentialsForm";
import ToastSettingsForm from "../ToastSettingsForm/ToastSettingsForm";
import Sidebar from "../Sidebar/Sidebar";
import SettingsPage from "../../pages/SettingsPage";

function Dashboard() {
  const [activeSection, setActiveSection] = useState<string>("dashboard");
  const [gameShown, setGameShown] = useState<string>("");
  const [gameIcon, setGameIcon] = useState<string>("");
  const [enableTracking, setEnableTracking] = useState<boolean>(false);

  useEffect(() => {
    const unlistenPromise = listen<GameStatus>("game-loaded", (event) => {
      setGameShown(event.payload.game_title);
      setGameIcon(event.payload.game_icon);
    });
    return () => {
      unlistenPromise.then((f) => f());
    };
  }, []);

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

  return (
    <main className="bg-slate-400 min-h-screen flex">
      <Sidebar active={activeSection} onSelect={setActiveSection} />

      <div className="flex-1 flex flex-col items-center justify-center gap-5">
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
