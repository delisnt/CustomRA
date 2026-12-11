import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { useStore } from "../store/store";

/**
 * Il backend emette `overlay-mode` (con la combo del pannello) quando la
 * finestra principale si nasconde perché è partito un gioco: qui diventa un
 * toast che spiega dov'è finita e come riaprirla.
 */
export function useOverlayNotice() {
  const add = useStore((state) => state.add);

  useEffect(() => {
    const unlistenPromise = listen<string>("overlay-mode", (event) => {
      add({
        kind: "notice",
        toastId: crypto.randomUUID(),
        data: { hotkey: event.payload },
      });
    });

    return () => {
      unlistenPromise.then((f) => f());
    };
  }, [add]);
}
