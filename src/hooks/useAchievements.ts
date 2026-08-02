import { useEffect } from "react";
import { useStore } from "../store/store";
import { Achievement } from "../types";
import { listen } from "@tauri-apps/api/event";

export function useAchievement() {
  const add = useStore((state) => state.add);
  const pop = useStore((state) => state.pop);

  useEffect(() => {
    const unlistenPromise = listen<Achievement>("achievement-sent", (event) => {
      console.log("evento ricevuto", event.payload);
      add({
        kind: "achievement",
        toastId: crypto.randomUUID(),
        data: event.payload,
      });
      handlePop();
    });

    return () => {
      unlistenPromise.then((f) => f());
    };
  }, []);

  function getAchievements(data: Achievement[]) {
    data.forEach((cheevo) => {
      if (useStore.getState().queue.length < 3) {
        add({
          kind: "achievement",
          toastId: crypto.randomUUID(),
          data: cheevo,
        });
      }
    });
  }

  function handlePop() {
    const duration = useStore.getState().settings.durationMs;
    setTimeout(() => {
      pop();
    }, duration);
  }

  return { getAchievements, handlePop };
}
