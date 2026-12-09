import { useEffect } from "react";
import { useStore } from "../store/store";
import { GameStatus } from "../types";
import { listen } from "@tauri-apps/api/event";

export function useGameStatus() {
  const add = useStore((state) => state.add);

  useEffect(() => {
    const unlistenPromise = listen<GameStatus>("game-loaded", (event) => {
      add({
        kind: "game-status",
        toastId: crypto.randomUUID(),
        data: event.payload,
      });
    });

    return () => {
      unlistenPromise.then((f) => f());
    };
  }, [add]);
}
