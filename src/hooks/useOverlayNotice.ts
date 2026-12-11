import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { useStore } from "../store/store";
import { formatShortcut } from "../utils/shortcut";

/**
 * Avvisi del backend che diventano toast nell'overlay:
 * - `overlay-mode` (payload: la combo): la finestra principale si è nascosta
 *   perché è partito un gioco, qui si dice dov'è finita e come riaprirla;
 * - `panel-blocked` (payload: il motivo): il pannello non si può aprire,
 *   per ora solo per lo schermo intero esclusivo.
 */
export function useOverlayNotice() {
  const add = useStore((state) => state.add);

  useEffect(() => {
    const overlayMode = listen<string>("overlay-mode", (event) => {
      add({
        kind: "notice",
        toastId: crypto.randomUUID(),
        data: {
          title: "RAbuddy è passato in overlay",
          text: `Premi ${formatShortcut(event.payload)} per aprire il pannello`,
        },
      });
    });

    const blocked = listen<string>("panel-blocked", () => {
      add({
        kind: "notice",
        toastId: crypto.randomUUID(),
        data: {
          title: "Pannello non disponibile",
          text: "Passa il gioco a finestra senza bordi",
        },
      });
    });

    return () => {
      void overlayMode.then((unlisten) => unlisten());
      void blocked.then((unlisten) => unlisten());
    };
  }, [add]);
}
