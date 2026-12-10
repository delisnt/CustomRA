import { useEffect } from "react";
import { useStore } from "../store/store";
import { ToastSettings } from "../types";
import { normalizeToastSettings } from "../utils/toastSettings";
import { listen } from "@tauri-apps/api/event";
import { load } from "@tauri-apps/plugin-store";

export function useToastSettingsSync() {
  const setSettings = useStore((state) => state.setSettings);

  useEffect(() => {
    (async () => {
      const store = await load("settings.json", { autoSave: false });
      const saved = await store.get<ToastSettings>("toastSettings");
      if (saved) setSettings(normalizeToastSettings(saved));
    })();

    const unlistenPromise = listen<ToastSettings>(
      "toast-settings-updated",
      (event) => {
        setSettings(normalizeToastSettings(event.payload));
      },
    );

    return () => {
      unlistenPromise.then((f) => f());
    };
  }, [setSettings]);
}
