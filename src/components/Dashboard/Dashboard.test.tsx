import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn((command: string) => {
    if (
      command === "get_watcher_statuses" ||
      command === "get_achievement_history"
    ) {
      return Promise.resolve([]);
    }
    return Promise.resolve({ username: null, has_api_key: true });
  }),
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(() => Promise.resolve(() => undefined)),
}));

import Dashboard from "./Dashboard";

describe("Dashboard", () => {
  it("mostra gli stati vuoti di gioco e storico", async () => {
    render(<Dashboard />);

    expect(
      await screen.findByText("Nessun gioco rilevato"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Nessun achievement sbloccato in questa sessione."),
    ).toBeInTheDocument();
  });
});
