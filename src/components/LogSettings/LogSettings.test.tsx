import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));

import LogSettings from "./LogSettings";

afterEach(() => {
  cleanup();
  invokeMock.mockReset();
});

describe("LogSettings", () => {
  it("apre la cartella dei log", async () => {
    invokeMock.mockResolvedValue(undefined);

    render(<LogSettings />);
    fireEvent.click(screen.getByRole("button", { name: "Apri cartella log" }));

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("open_log_folder"),
    );
  });

  it("mostra un errore se l'apertura fallisce", async () => {
    invokeMock.mockRejectedValue("boom");

    render(<LogSettings />);
    fireEvent.click(screen.getByRole("button", { name: "Apri cartella log" }));

    expect(
      await screen.findByText("Impossibile aprire la cartella dei log."),
    ).toBeInTheDocument();
  });
});
