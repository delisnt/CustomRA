import { useEffect } from "react";
import { useStore } from "../store/store";
import { GameStatus } from "../types";
import { listen } from "@tauri-apps/api/event";

export function useGameStatus() {
  const add = useStore((state) => state.add);
  const pop = useStore((state) => state.pop);

  useEffect(() => {
    const unlistenPromise = listen<GameStatus>("game-loaded", (event) => {
      console.log("game-loaded ricevuto", event.payload);
      add({
        kind: "game-status",
        data: event.payload,
        toastId: crypto.randomUUID(),
      });
      handlePop();
    });
    return () => {
      unlistenPromise.then((f) => f());
    };
  }, []);

  function handlePop() {
    const duration = useStore.getState().settings.durationMs;
    setTimeout(() => {
      pop();
    }, duration);
  }
}
