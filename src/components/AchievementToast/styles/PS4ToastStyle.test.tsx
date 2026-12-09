import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PS4ToastStyle from "./PS4ToastStyle";

describe("PS4ToastStyle", () => {
  it("mostra etichetta, titolo e descrizione", () => {
    render(
      <PS4ToastStyle
        title="First Blood"
        description="Defeat your first enemy"
        points={10}
      />,
    );

    expect(screen.getByText("Trofeo sbloccato")).toBeInTheDocument();
    expect(screen.getByText("First Blood")).toBeInTheDocument();
    expect(screen.getByText("Defeat your first enemy")).toBeInTheDocument();
    expect(screen.getByAltText("badge")).toBeInTheDocument();
  });
});
