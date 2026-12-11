import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GameCard } from "../types";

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

import Panel from "./Panel";

const card: GameCard = {
  status: {
    game_id: 1,
    game_title: "Sonic the Hedgehog",
    game_icon: "https://example.test/icon.png",
    unlocked: 3,
    total: 12,
    hardcore: false,
  },
  missing: [
    {
      id: 10,
      title: "Green Hill",
      description: "Finisci la prima zona",
      points: 10,
      badge: "https://example.test/10.png",
    },
    {
      id: 11,
      title: "Anelli",
      description: "Raccogli 100 anelli",
      points: 5,
      badge: "",
    },
  ],
  started_at: Math.floor(Date.now() / 1000) - 42 * 60,
  session_unlocks: 2,
};

/** Backend finto: `state` decide cosa risponde ai comandi di lettura. */
function backend(state: { card?: GameCard | null; shortcut?: string } = {}) {
  invokeMock.mockImplementation((cmd: string) => {
    if (cmd === "get_game_card") return Promise.resolve(state.card ?? null);
    if (cmd === "get_panel_shortcut")
      return Promise.resolve(state.shortcut ?? "F10");
    if (cmd === "get_notifications_muted") return Promise.resolve(false);
    return Promise.resolve(undefined);
  });
}

beforeEach(() => backend());

afterEach(() => {
  cleanup();
  listeners.clear();
  invokeMock.mockReset();
});

describe("Panel", () => {
  it("senza gioco lo dice e non offre le notifiche", () => {
    render(<Panel />);

    expect(screen.getByText("Nessun gioco in corso")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /notifiche/ }),
    ).not.toBeInTheDocument();
  });

  it("mostra titolo, progresso, sessione e obiettivi mancanti", async () => {
    backend({ card });
    render(<Panel />);

    expect(await screen.findByText("Sonic the Hedgehog")).toBeInTheDocument();
    expect(screen.getByText("3/12 obiettivi sbloccati")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "25",
    );
    expect(
      screen.getByText("Sessione: 42 min · 2 sblocchi"),
    ).toBeInTheDocument();
    expect(screen.getByText("Da sbloccare (2)")).toBeInTheDocument();
    expect(screen.getByText("Green Hill")).toBeInTheDocument();
    expect(screen.getByText("Raccogli 100 anelli")).toBeInTheDocument();
    expect(screen.getByText("10 pt")).toBeInTheDocument();
  });

  it("a gioco completato lo dice invece dell'elenco", async () => {
    backend({
      card: {
        ...card,
        status: { ...card.status, unlocked: 12 },
        missing: [],
      },
    });
    render(<Panel />);

    expect(
      await screen.findByText("Tutti gli obiettivi sono sbloccati."),
    ).toBeInTheDocument();
  });

  it("senza obiettivi noti non mostra barra né elenco", async () => {
    backend({
      card: { ...card, status: { ...card.status, total: 0 }, missing: [] },
    });
    render(<Panel />);

    expect(
      await screen.findByText("Obiettivi non disponibili"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("rilegge la scheda quando arriva uno sblocco", async () => {
    backend({ card });
    render(<Panel />);
    await screen.findByText("Green Hill");

    backend({
      card: {
        ...card,
        status: { ...card.status, unlocked: 4 },
        missing: card.missing.slice(1),
        session_unlocks: 3,
      },
    });
    act(() => listeners.get("achievement-sent")?.({ payload: {} }));

    await waitFor(() =>
      expect(screen.queryByText("Green Hill")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("4/12 obiettivi sbloccati")).toBeInTheDocument();
  });

  it("si svuota quando il gioco si chiude", async () => {
    backend({ card });
    render(<Panel />);
    await screen.findByText("Sonic the Hedgehog");

    act(() => listeners.get("game-unloaded")?.({ payload: null }));

    expect(screen.getByText("Nessun gioco in corso")).toBeInTheDocument();
  });

  it("silenzia e riattiva le notifiche", async () => {
    backend({ card });
    render(<Panel />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Silenzia notifiche" }),
    );
    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("set_notifications_muted", {
        muted: true,
      }),
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Riattiva notifiche" }),
    );
    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("set_notifications_muted", {
        muted: false,
      }),
    );
  });

  it("se il cambio notifiche fallisce lo segnala e non cambia il pulsante", async () => {
    backend({ card });
    invokeMock.mockImplementation((cmd: string) => {
      if (cmd === "set_notifications_muted") return Promise.reject("boom");
      if (cmd === "get_game_card") return Promise.resolve(card);
      return Promise.resolve(cmd === "get_panel_shortcut" ? "F10" : false);
    });
    render(<Panel />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Silenzia notifiche" }),
    );

    expect(
      await screen.findByText("Impossibile cambiare le notifiche."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Silenzia notifiche" }),
    ).toBeInTheDocument();
  });

  it("mostra la combo configurata nel suggerimento", async () => {
    backend({ shortcut: "Ctrl+Shift+KeyP" });
    render(<Panel />);

    act(() => listeners.get("panel-visibility")?.({ payload: true }));

    expect(
      await screen.findByText("Premi Esc o Ctrl+Shift+P per tornare al gioco."),
    ).toBeInTheDocument();
  });

  it("Esc chiude il pannello", () => {
    render(<Panel />);
    fireEvent.keyDown(window, { key: "Escape" });

    expect(invokeMock).toHaveBeenCalledWith("close_panel");
  });

  it("il clic sul velo chiude, quello sulla scheda no", () => {
    render(<Panel />);
    fireEvent.click(screen.getByRole("dialog"));
    expect(invokeMock).not.toHaveBeenCalledWith("close_panel");

    fireEvent.click(screen.getByRole("dialog").parentElement!);
    expect(invokeMock).toHaveBeenCalledWith("close_panel");
  });
});
