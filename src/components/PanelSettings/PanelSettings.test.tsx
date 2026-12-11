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

describe("PanelSettings", () => {
  it("mostra la preferenza salvata", async () => {
    invokeMock.mockResolvedValue(true);

    render(<PanelSettings />);

    await waitFor(() => expect(toggle()).toBeChecked());
    expect(invokeMock).toHaveBeenCalledWith("get_panel_auto_open");
  });

  it("salva la modifica", async () => {
    invokeMock.mockImplementation((cmd: string) =>
      Promise.resolve(cmd === "get_panel_auto_open" ? false : undefined),
    );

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
    invokeMock.mockImplementation((cmd: string) =>
      cmd === "get_panel_auto_open"
        ? Promise.resolve(false)
        : Promise.reject("boom"),
    );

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
});
