import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/plugin-autostart", () => ({
  isEnabled: vi.fn(() => Promise.resolve(true)),
  enable: vi.fn(() => Promise.resolve()),
  disable: vi.fn(() => Promise.resolve()),
}));

import StartupSettings from "./StartupSettings";

describe("StartupSettings", () => {
  it("riflette lo stato di avvio automatico del sistema", async () => {
    render(<StartupSettings />);

    expect(await screen.findByRole("checkbox")).toBeChecked();
  });
});
