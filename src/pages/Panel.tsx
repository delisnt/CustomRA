import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { GameStatus } from "../types";
import { formatShortcut } from "../utils/shortcut";

/**
 * Guscio del pannello: la finestra è trasparente e copre l'emulatore, quindi
 * si vede solo il velo scuro e la card al centro. La scheda del gioco con gli
 * obiettivi mancanti arriva in un passo successivo.
 */
function Panel() {
  const [game, setGame] = useState<GameStatus | null>(null);
  const [shortcut, setShortcut] = useState("F10");

  // Il pannello nasce all'avvio dell'app, nascosto: segue gli stessi eventi
  // dell'overlay per sapere quale gioco è in corso.
  useEffect(() => {
    const loaded = listen<GameStatus>("game-loaded", (event) =>
      setGame(event.payload),
    );
    const unloaded = listen("game-unloaded", () => setGame(null));
    return () => {
      void loaded.then((unlisten) => unlisten());
      void unloaded.then((unlisten) => unlisten());
    };
  }, []);

  // La combo si cambia dalle Impostazioni mentre il pannello è nascosto: la
  // rileggo a ogni apertura così il suggerimento non resta indietro.
  useEffect(() => {
    const refresh = () =>
      void invoke<string>("get_panel_shortcut")
        .then(setShortcut)
        .catch(() => {});
    refresh();
    const visibility = listen<boolean>("panel-visibility", (event) => {
      if (event.payload) refresh();
    });
    return () => void visibility.then((unlisten) => unlisten());
  }, []);

  // Esc chiude e restituisce il focus all'emulatore (lo fa il backend).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        void invoke("close_panel");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div
      className="flex h-screen w-screen items-center justify-center bg-black/60"
      onClick={() => void invoke("close_panel")}
    >
      <section
        role="dialog"
        aria-label="Pannello di gioco"
        className="w-full max-w-md rounded border border-ink-600 bg-ink-950 p-6 text-fg shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <h1 className="text-lg font-semibold">
          {game?.game_title ?? "Nessun gioco in corso"}
        </h1>
        {game && (
          <p className="mt-1 text-sm text-fg-muted">
            {game.unlocked}/{game.total} obiettivi sbloccati
          </p>
        )}
        <p className="mt-4 text-xs text-fg-muted">
          Premi Esc o {formatShortcut(shortcut)} per tornare al gioco.
        </p>
      </section>
    </div>
  );
}

export default Panel;
