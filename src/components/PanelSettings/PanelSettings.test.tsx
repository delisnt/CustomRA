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

import PanelSettings from "./PanelSettings";

afterEach(() => {
  cleanup();
  invokeMock.mockReset();
});

const toggle = () =>
  screen.getByRole("checkbox", { name: /Apri il pannello all'avvio/ });

/**
 * Avvia la cattura della combo. Il pulsante esiste subito ma resta disabilitato
 * finché la combo salvata non è stata letta: cliccarlo prima non fa nulla, e su
 * una macchina lenta (la CI) succedeva proprio questo.
 */
async function startCapture() {
  const button = await screen.findByRole("button", { name: "Cambia" });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
}

/** Risposte di base: preferenza e combo salvate, `overrides` per i comandi di scrittura. */
function backend(
  state: { autoOpen?: boolean; shortcut?: string } = {},
  overrides: Record<string, (args?: unknown) => Promise<unknown>> = {},
) {
  invokeMock.mockImplementation((cmd: string, args?: unknown) => {
    if (overrides[cmd]) return overrides[cmd](args);
    if (cmd === "get_panel_auto_open")
      return Promise.resolve(state.autoOpen ?? false);
    if (cmd === "get_panel_shortcut")
      // Risposta in ritardo, come su una macchina lenta.
      return new Promise((resolve) =>
        setTimeout(() => resolve(state.shortcut ?? "F10"), 30),
      );
    return Promise.resolve(undefined);
  });
}

describe("PanelSettings", () => {
  it("mostra la preferenza e la combo salvate", async () => {
    backend({ autoOpen: true, shortcut: "Ctrl+Shift+KeyP" });

    render(<PanelSettings />);

    await waitFor(() => expect(toggle()).toBeChecked());
    expect(await screen.findByText("Ctrl+Shift+P")).toBeInTheDocument();
  });

  it("salva la modifica dell'apertura automatica", async () => {
    backend();

    render(<PanelSettings />);
    await waitFor(() => expect(toggle()).not.toBeDisabled());
    fireEvent.click(toggle());

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("set_panel_auto_open", {
        enabled: true,
      }),
    );
    await waitFor(() => expect(toggle()).toBeChecked());
  });

  it("non cambia l'interruttore se il salvataggio fallisce", async () => {
    backend({}, { set_panel_auto_open: () => Promise.reject("boom") });

    render(<PanelSettings />);
    await waitFor(() => expect(toggle()).not.toBeDisabled());
    fireEvent.click(toggle());

    expect(
      await screen.findByText(
        "Impossibile salvare l'impostazione del pannello.",
      ),
    ).toBeInTheDocument();
    expect(toggle()).not.toBeChecked();
  });

  it("registra la nuova combinazione premuta", async () => {
    backend(
      {},
      {
        set_panel_shortcut: (args) =>
          Promise.resolve((args as { shortcut: string }).shortcut),
      },
    );

    render(<PanelSettings />);
    await startCapture();
    expect(screen.getByText("Premi i tasti…")).toBeInTheDocument();

    fireEvent.keyDown(window, { code: "KeyP", ctrlKey: true, shiftKey: true });

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("set_panel_shortcut", {
        shortcut: "Ctrl+Shift+KeyP",
      }),
    );
    expect(await screen.findByText("Ctrl+Shift+P")).toBeInTheDocument();
  });

  it("mostra l'errore del backend e tiene la combo precedente", async () => {
    backend(
      {},
      {
        set_panel_shortcut: () =>
          Promise.reject("Combinazione già in uso da un'altra applicazione."),
      },
    );

    render(<PanelSettings />);
    await startCapture();
    fireEvent.keyDown(window, { code: "F9" });

    expect(
      await screen.findByText(
        "Combinazione già in uso da un'altra applicazione.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("F10")).toBeInTheDocument();
  });

  it("Esc annulla la cattura senza salvare", async () => {
    backend();

    render(<PanelSettings />);
    await startCapture();
    fireEvent.keyDown(window, { code: "Escape" });

    expect(screen.queryByText("Premi i tasti…")).not.toBeInTheDocument();
    expect(invokeMock).not.toHaveBeenCalledWith(
      "set_panel_shortcut",
      expect.anything(),
    );
  });
});
