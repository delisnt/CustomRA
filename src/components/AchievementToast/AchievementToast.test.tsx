import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import AchievementToast from "./AchievementToast";
import { DEFAULT_TOAST_SETTINGS, ToastStyleKind } from "../../types";

afterEach(cleanup);

const achievement = {
  title: "First Blood",
  description: "Defeat your first enemy",
  points: 10,
};

function settings(style: ToastStyleKind) {
  return { ...DEFAULT_TOAST_SETTINGS, style };
}

describe("AchievementToast", () => {
  it("mostra il layout classico con trofeo e punti", () => {
    render(
      <AchievementToast
        {...achievement}
        settings={settings("classic")}
        disableEntryAnimation
      />,
    );

    expect(screen.getByText("First Blood")).toBeInTheDocument();
    expect(screen.getByText("Defeat your first enemy")).toBeInTheDocument();
    expect(screen.getByAltText("badge")).toBeInTheDocument();
    expect(screen.getByAltText("trophy")).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();
  });

  it("usa le etichette PS4 e PS5", () => {
    const { rerender } = render(
      <AchievementToast
        {...achievement}
        settings={settings("ps4")}
        disableEntryAnimation
      />,
    );
    expect(screen.getByText("Trofeo sbloccato")).toBeInTheDocument();

    rerender(
      <AchievementToast
        {...achievement}
        settings={settings("ps5")}
        disableEntryAnimation
      />,
    );
    expect(screen.getByText("Trofeo ottenuto")).toBeInTheDocument();
  });

  it("mostra i punti come G nello stile Xbox 360", () => {
    render(
      <AchievementToast
        {...achievement}
        settings={settings("xbox360")}
        disableEntryAnimation
      />,
    );

    expect(screen.getByText("Obiettivo sbloccato")).toBeInTheDocument();
    expect(screen.getByText("10G")).toBeInTheDocument();
    expect(screen.queryByAltText("trophy")).not.toBeInTheDocument();
  });
});
