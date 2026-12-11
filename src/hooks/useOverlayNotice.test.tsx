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

import { useOverlayNotice } from "./useOverlayNotice";

afterEach(() => {
  listeners.clear();
  useStore.setState({ queue: [], settings: DEFAULT_TOAST_SETTINGS });
});

describe("useOverlayNotice", () => {
  it("accoda un avviso con la combo del pannello", () => {
    renderHook(() => useOverlayNotice());

    act(() => {
      listeners.get("overlay-mode")?.({ payload: "F10" });
    });

    const [item] = useStore.getState().queue;
    expect(item.kind).toBe("notice");
    expect(item.data).toEqual({ hotkey: "F10" });
  });
});
