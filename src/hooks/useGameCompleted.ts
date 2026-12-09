import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { useStore } from "../store/store";
import { GameStatus } from "../types";

/**
 * Quando il backend segnala che il gioco è stato completato, accoda un toast
 * in stile achievement con l'icona del gioco.
 */
export function useGameCompleted() {
  const add = useStore((state) => state.add);

  useEffect(() => {
    const unlistenPromise = listen<GameStatus>("game-completed", (event) => {
      add({
        kind: "game-completed",
        toastId: crypto.randomUUID(),
        data: event.payload,
      });
    });

    return () => {
      unlistenPromise.then((f) => f());
    };
  }, [add]);
}
