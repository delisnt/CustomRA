import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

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

afterEach(() => {
  cleanup();
  listeners.clear();
  invokeMock.mockReset();
});

const game = {
  game_id: 1,
  game_title: "Sonic the Hedgehog",
  game_icon: "",
  unlocked: 3,
  total: 12,
  hardcore: false,
};

describe("Panel", () => {
  it("senza gioco lo dice", () => {
    render(<Panel />);
    expect(screen.getByText("Nessun gioco in corso")).toBeInTheDocument();
  });

  it("mostra titolo e progresso del gioco caricato", () => {
    render(<Panel />);
    act(() => listeners.get("game-loaded")?.({ payload: game }));

    expect(screen.getByText("Sonic the Hedgehog")).toBeInTheDocument();
    expect(screen.getByText("3/12 obiettivi sbloccati")).toBeInTheDocument();
  });

  it("torna vuoto quando il gioco si chiude", () => {
    render(<Panel />);
    act(() => listeners.get("game-loaded")?.({ payload: game }));
    act(() => listeners.get("game-unloaded")?.({ payload: null }));

    expect(screen.getByText("Nessun gioco in corso")).toBeInTheDocument();
  });

  it("Esc chiude il pannello", () => {
    render(<Panel />);
    fireEvent.keyDown(window, { key: "Escape" });

    expect(invokeMock).toHaveBeenCalledWith("close_panel");
  });

  it("il clic sul velo chiude, quello sulla card no", () => {
    render(<Panel />);
    fireEvent.click(screen.getByRole("dialog"));
    expect(invokeMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("dialog").parentElement!);
    expect(invokeMock).toHaveBeenCalledWith("close_panel");
  });
});
