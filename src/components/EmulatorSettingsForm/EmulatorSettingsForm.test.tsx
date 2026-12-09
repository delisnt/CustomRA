import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));

import EmulatorSettingsForm from "./EmulatorSettingsForm";

const retroarch = {
  id: "detected-retroarch",
  name: "RetroArch",
  logPath: "C:\\logs\\retroarch.log",
  kind: "retroarch",
  windowTitle: "RetroArch",
};

afterEach(() => {
  cleanup();
  invokeMock.mockReset();
  vi.restoreAllMocks();
});

describe("EmulatorSettingsForm", () => {
  it("aggiunge gli emulatori rilevati", async () => {
    invokeMock.mockImplementation((command: string) => {
      if (command === "get_emulators") return Promise.resolve([]);
      if (command === "detect_emulators") return Promise.resolve([retroarch]);
      return Promise.resolve(undefined);
    });

    render(<EmulatorSettingsForm />);
    fireEvent.click(
      screen.getByRole("button", { name: "Rileva automaticamente" }),
    );

    expect(
      await screen.findByRole("button", { name: "Prova aggancio" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Emulatori aggiunti: 1.")).toBeInTheDocument();
  });

  it("mostra l'esito di Prova aggancio", async () => {
    invokeMock.mockImplementation((command: string) => {
      if (command === "get_emulators") return Promise.resolve([retroarch]);
      if (command === "probe_emulator") {
        return Promise.resolve({
          log_path: "C:\\logs\\retroarch.log",
          log_exists: true,
          window_found: false,
        });
      }
      return Promise.resolve(undefined);
    });

    render(<EmulatorSettingsForm />);
    await screen.findByRole("button", { name: "Prova aggancio" });

    fireEvent.click(screen.getByRole("button", { name: "Prova aggancio" }));

    expect(await screen.findByText(/Log: trovato/)).toBeInTheDocument();
    expect(screen.getByText(/Finestra: non trovata/)).toBeInTheDocument();
    expect(invokeMock).toHaveBeenCalledWith("probe_emulator", {
      emulator: retroarch,
    });
  });
});
