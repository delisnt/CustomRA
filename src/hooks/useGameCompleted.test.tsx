import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useStore } from "../store/store";
import { DEFAULT_TOAST_SETTINGS } from "../types";

const { listeners } = vi.hoisted(() => ({
  listeners: new Map<string, (event: { payload: unknown }) => void>(),
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(
    (event: string, handler: (event: { payload: unknown }) => void) => {
      listeners.set(event, handler);
      return Promise.resolve(() => listeners.delete(event));
    },
  ),
}));

import { useGameCompleted } from "./useGameCompleted";

afterEach(() => {
  listeners.clear();
  useStore.setState({ queue: [], settings: DEFAULT_TOAST_SETTINGS });
});

describe("useGameCompleted", () => {
  it("accoda un toast quando il gioco è completato", () => {
    renderHook(() => useGameCompleted());

    act(() => {
      listeners.get("game-completed")?.({
        payload: {
          game_id: 4033,
          game_title: "Sonic",
          game_icon: "https://example.test/icon.png",
          unlocked: 10,
          total: 10,
          hardcore: false,
        },
      });
    });

    const queue = useStore.getState().queue;
    expect(queue).toHaveLength(1);
    expect(queue[0].kind).toBe("game-completed");
    if (queue[0].kind === "game-completed") {
      expect(queue[0].data.game_title).toBe("Sonic");
      expect(queue[0].data.unlocked).toBe(10);
      expect(queue[0].data.total).toBe(10);
    }
  });
});
