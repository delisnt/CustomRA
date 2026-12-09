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

import CredentialsForm from "./CredentialsForm";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  invokeMock.mockReset();
});

function mockSavedCredentials() {
  invokeMock.mockImplementation((command: string) => {
    if (command === "get_credentials") {
      return Promise.resolve({ username: "mario", has_api_key: true });
    }
    return Promise.resolve(undefined);
  });
}

describe("CredentialsForm", () => {
  it("rimuove le credenziali salvate dopo conferma", async () => {
    mockSavedCredentials();
    vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<CredentialsForm />);
    await screen.findByDisplayValue("mario");

    fireEvent.click(
      screen.getByRole("button", { name: "Rimuovi credenziali" }),
    );

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("delete_credentials"),
    );
    expect(window.confirm).toHaveBeenCalled();
    expect(
      await screen.findByText("Credenziali rimosse."),
    ).toBeInTheDocument();
    expect(screen.queryByDisplayValue("mario")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Rimuovi credenziali" }),
    ).not.toBeInTheDocument();
  });

  it("non rimuove nulla se l'utente annulla", async () => {
    mockSavedCredentials();
    vi.spyOn(window, "confirm").mockReturnValue(false);

    render(<CredentialsForm />);
    await screen.findByDisplayValue("mario");

    fireEvent.click(
      screen.getByRole("button", { name: "Rimuovi credenziali" }),
    );

    expect(invokeMock).not.toHaveBeenCalledWith("delete_credentials");
    expect(screen.getByDisplayValue("mario")).toBeInTheDocument();
  });
});
