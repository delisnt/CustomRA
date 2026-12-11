import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useStore } from "../store/store";

const { invokeMock, listeners } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  listeners: new Map<string, (event: { payload: unknown }) => void>(),
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));
vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(
    (event: string, handler: (event: { payload: unknown }) => void) => {
      listeners.set(event, handler);
      return Promise.resolve(() => listeners.delete(event));
    },
  ),
}));

import { useNotificationsMuted } from "./useNotificationsMuted";

afterEach(() => {
  listeners.clear();
  invokeMock.mockReset();
  useStore.setState({ muted: false, queue: [] });
});

describe("useNotificationsMuted", () => {
  it("legge il valore iniziale dal backend", async () => {
    invokeMock.mockResolvedValue(true);

    renderHook(() => useNotificationsMuted());

    await waitFor(() => expect(useStore.getState().muted).toBe(true));
    expect(invokeMock).toHaveBeenCalledWith("get_notifications_muted");
  });

  it("segue l'evento del backend", async () => {
    invokeMock.mockResolvedValue(false);
    renderHook(() => useNotificationsMuted());

    act(() => listeners.get("notifications-muted")?.({ payload: true }));
    expect(useStore.getState().muted).toBe(true);

    act(() => listeners.get("notifications-muted")?.({ payload: false }));
    expect(useStore.getState().muted).toBe(false);
  });
});
