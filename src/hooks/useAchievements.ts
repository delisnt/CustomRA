import { useEffect } from "react";
import { useStore } from "../store/store";
import { Achievement } from "../types";
import { listen } from "@tauri-apps/api/event";

export function useAchievement() {
  const add = useStore((state) => state.add);

  useEffect(() => {
    const unlistenPromise = listen<Achievement>("achievement-sent", (event) => {
      add({
        kind: "achievement",
        toastId: crypto.randomUUID(),
        data: event.payload,
      });
    });

    return () => {
      unlistenPromise.then((f) => f());
    };
  }, [add]);
}
