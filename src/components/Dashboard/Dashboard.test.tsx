import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { listeners, watcherStatuses, userStats } = vi.hoisted(() => ({
  listeners: new Map<string, (event: { payload: unknown }) => void>(),
  watcherStatuses: [] as unknown[],
  userStats: {
    username: "danie",
    avatar: "",
    fetched_at: 1765000000,
    total_points: 1234,
    true_points: 5678,
    rank: 4616,
    total_ranked: 45654,
    games_played: 187,
    games_completed: 23,
    games_beaten: 41,
    recent_completions: [
      {
        title: "Chrono Trigger",
        icon: "",
        console_name: "SNES",
        awarded_at: "2026-01-02T00:00:00+00:00",
      },
    ],
  },
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn((command: string) => {
    if (command === "get_watcher_statuses") {
      return Promise.resolve(watcherStatuses);
    }
    if (command === "get_achievement_history") {
      return Promise.resolve([]);
    }
    if (command === "get_user_stats") {
      return Promise.resolve(userStats);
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

  it("mostra rank, statistiche e ultimi completamenti", async () => {
    render(<Dashboard />);

    // Il separatore delle migliaia dipende dall'ICU disponibile nell'ambiente.
    expect(await screen.findByText(/^#4[.,]?616$/)).toBeInTheDocument();
    expect(screen.getByText(/^su 45[.,]?654$/)).toBeInTheDocument();
    expect(screen.getByText(/^1[.,]?234$/)).toBeInTheDocument();
    expect(screen.getByText(/^5[.,]?678 veri$/)).toBeInTheDocument();
    expect(screen.getByText("23")).toBeInTheDocument();
    expect(screen.getByText("41 battuti")).toBeInTheDocument();
    expect(screen.getByText("187")).toBeInTheDocument();
    expect(screen.getByText("Ultimi completamenti")).toBeInTheDocument();
    expect(screen.getByText("Chrono Trigger")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(screen.getByText(/Aggiornato alle/)).toBeInTheDocument();
  });

  it("mostra il gioco di provenienza negli achievement recenti", async () => {
    render(<Dashboard />);
    await screen.findByText("Nessun gioco rilevato");

    act(() => {
      listeners.get("achievement-sent")?.({
        payload: {
          id: 99,
          title: "Primo passo",
          description: "Completa il tutorial",
          type: "progression",
          points: 10,
          game_title: "Secret of Mana",
        },
      });
    });

    expect(await screen.findByText("Primo passo")).toBeInTheDocument();
    expect(screen.getByText("Secret of Mana")).toBeInTheDocument();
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
