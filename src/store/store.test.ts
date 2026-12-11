import { beforeEach, describe, expect, it } from "vitest";
import { useStore } from "./store";
import { DEFAULT_TOAST_SETTINGS, ToastItem } from "../types";

const achievement: ToastItem = {
  kind: "achievement",
  toastId: "toast-1",
  data: {
    id: 1,
    title: "First Blood",
    description: "Defeat your first enemy",
    type: "progression",
    points: 10,
  },
};

const gameStatus: ToastItem = {
  kind: "game-status",
  toastId: "toast-2",
  data: {
    game_id: 4033,
    game_title: "Mock Game",
    game_icon: "",
    unlocked: 0,
    total: 36,
    hardcore: false,
  },
};

beforeEach(() => {
  useStore.setState({
    queue: [],
    settings: DEFAULT_TOAST_SETTINGS,
    muted: false,
  });
});

describe("store della coda toast", () => {
  it("accoda nell'ordine di arrivo", () => {
    useStore.getState().add(achievement);
    useStore.getState().add(gameStatus);

    expect(useStore.getState().queue.map((item) => item.toastId)).toEqual([
      "toast-1",
      "toast-2",
    ]);
  });

  it("pop rimuove il toast in testa", () => {
    useStore.getState().add(achievement);
    useStore.getState().add(gameStatus);

    useStore.getState().pop();

    expect(useStore.getState().queue.map((item) => item.toastId)).toEqual([
      "toast-2",
    ]);
  });

  it("pop sulla coda vuota non cambia nulla", () => {
    useStore.getState().pop();

    expect(useStore.getState().queue).toEqual([]);
  });

  it("silenziato scarta obiettivi e stato gioco ma non gli avvisi", () => {
    useStore.getState().setMuted(true);

    useStore.getState().add(achievement);
    useStore.getState().add(gameStatus);
    useStore.getState().add({
      kind: "notice",
      toastId: "toast-3",
      data: { title: "Avviso", text: "Resta visibile" },
    });

    expect(useStore.getState().queue.map((item) => item.toastId)).toEqual([
      "toast-3",
    ]);
  });

  it("riattivato accoda di nuovo", () => {
    useStore.getState().setMuted(true);
    useStore.getState().setMuted(false);

    useStore.getState().add(achievement);

    expect(useStore.getState().queue).toHaveLength(1);
  });

  it("aggiorna le impostazioni", () => {
    const settings = { ...DEFAULT_TOAST_SETTINGS, durationMs: 5000 };
    useStore.getState().setSettings(settings);

    expect(useStore.getState().settings.durationMs).toBe(5000);
  });
});
