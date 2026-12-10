import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { listeners, watcherStatuses } = vi.hoisted(() => ({
  listeners: new Map<string, (event: { payload: unknown }) => void>(),
  watcherStatuses: [] as unknown[],
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn((command: string) => {
    if (command === "get_watcher_statuses") {
      return Promise.resolve(watcherStatuses);
    }
    if (command === "get_achievement_history") {
      return Promise.resolve([]);
    }
    return Promise.resolve({ username: null, has_api_key: true });
  }),
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(
    (event: string, handler: (event: { payload: unknown }) => void) => {
      listeners.set(event, handler);
      return Promise.resolve(() => listeners.delete(event));
    },
  ),
}));

import Dashboard from "./Dashboard";

const gameStatus = {
  game_id: 4033,
  game_title: "Sonic",
  game_icon: "",
  unlocked: 2,
  total: 10,
  hardcore: false,
};

// Vitest gira senza `globals`, quindi Testing Library non fa cleanup da solo.
afterEach(() => {
  cleanup();
  listeners.clear();
  watcherStatuses.length = 0;
});

describe("Dashboard", () => {
  it("mostra gli stati vuoti di gioco e storico", async () => {
    render(<Dashboard />);

    expect(
      await screen.findByText("Nessun gioco rilevato"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Nessun achievement registrato."),
    ).toBeInTheDocument();
  });

  it("aggiorna gioco e progresso e si svuota alla chiusura", async () => {
    render(<Dashboard />);
    await screen.findByText("Nessun gioco rilevato");

    act(() => {
      listeners.get("game-loaded")?.({ payload: gameStatus });
    });
    expect(await screen.findByText("Sonic")).toBeInTheDocument();
    // Il conteggio è spezzato in span per dare risalto ai numeri.
    expect(screen.getByText(/obiettivi sbloccati/)).toHaveTextContent(
      "2/10 obiettivi sbloccati",
    );

    act(() => {
      listeners.get("game-progress-updated")?.({
        payload: { ...gameStatus, unlocked: 3 },
      });
    });
    expect(screen.getByText(/obiettivi sbloccati/)).toHaveTextContent(
      "3/10 obiettivi sbloccati",
    );

    act(() => {
      listeners.get("game-unloaded")?.({ payload: null });
    });
    expect(await screen.findByText("Nessun gioco rilevato")).toBeInTheDocument();
  });

  it("mostra il badge hardcore quando il log lo segnala", async () => {
    render(<Dashboard />);
    await screen.findByText("Nessun gioco rilevato");

    act(() => {
      listeners.get("game-loaded")?.({ payload: { ...gameStatus, hardcore: true } });
    });

    expect(await screen.findByText("Hardcore")).toBeInTheDocument();
  });

  it("mostra due emulatori che condividono lo stesso log", async () => {
    watcherStatuses.push(
      {
        id: "retroarch",
        emulator: "RetroArch",
        log_path: "C:\\logs\\emu.log",
        kind: "watching",
        message: "Monitoraggio attivo",
      },
      {
        id: "dolphin",
        emulator: "Dolphin",
        log_path: "C:\\logs\\emu.log",
        kind: "error",
        message: "Errore di lettura",
      },
    );

    render(<Dashboard />);

    expect(await screen.findByText("RetroArch")).toBeInTheDocument();
    expect(screen.getByText("Dolphin")).toBeInTheDocument();
    expect(screen.getByText("Monitoraggio attivo")).toBeInTheDocument();
    expect(screen.getByText("Errore di lettura")).toBeInTheDocument();
  });
});
