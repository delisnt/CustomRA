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
    const { container } = render(
      <AchievementToast
        {...achievement}
        settings={settings("classic")}
        disableEntryAnimation
      />,
    );

    expect(screen.getByText("First Blood")).toBeInTheDocument();
    expect(screen.getByText("Defeat your first enemy")).toBeInTheDocument();
    // Badge e trofeo: entrambi decorativi, il testo accanto li descrive.
    expect(container.querySelectorAll("img")).toHaveLength(2);
    expect(screen.getByText("10")).toBeInTheDocument();
  });

  it("usa le etichette PS4 e PS5 con il trofeo come medaglia sul badge", () => {
    const { container, rerender } = render(
      <AchievementToast
        {...achievement}
        settings={settings("ps4")}
        disableEntryAnimation
      />,
    );
    expect(screen.getByText("Trofeo sbloccato")).toBeInTheDocument();
    expect(container.querySelectorAll("img")).toHaveLength(2);

    rerender(
      <AchievementToast
        {...achievement}
        settings={settings("ps5")}
        disableEntryAnimation
      />,
    );
    expect(screen.getByText("Trofeo ottenuto")).toBeInTheDocument();
    expect(container.querySelectorAll("img")).toHaveLength(2);
  });

  it("mostra lo stile RetroAchievements con etichetta e trofeo", () => {
    const { container } = render(
      <AchievementToast
        {...achievement}
        settings={settings("ra")}
        disableEntryAnimation
      />,
    );

    expect(screen.getByText("Achievement sbloccato")).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();
    // Badge e trofeo, come nel layout classico.
    expect(container.querySelectorAll("img")).toHaveLength(2);
  });

  it("mostra i punti come G nello stile Xbox 360, senza trofeo", () => {
    const { container } = render(
      <AchievementToast
        {...achievement}
        settings={settings("xbox360")}
        disableEntryAnimation
      />,
    );

    expect(screen.getByText("Obiettivo sbloccato")).toBeInTheDocument();
    expect(screen.getByText("10G")).toBeInTheDocument();
    // Solo il badge: il grado non si mostra, il gamerscore basta.
    expect(container.querySelectorAll("img")).toHaveLength(1);
  });

  it("applica sfondo, testo e accento personalizzati a ogni stile", () => {
    const { container } = render(
      <AchievementToast
        {...achievement}
        settings={{
          ...settings("ps4"),
          backgroundColor: "#112233",
          textColor: "#ffcc00",
          accentColor: "#ff00ff",
        }}
        disableEntryAnimation
      />,
    );

    const toast = container.firstElementChild as HTMLElement;
    expect(toast.style.getPropertyValue("--toast-bg")).toBe("#112233");
    expect(toast.style.getPropertyValue("--toast-text")).toBe("#ffcc00");
    expect(toast.style.getPropertyValue("--toast-accent")).toBe("#ff00ff");
  });

  it("usa l'accento dello stile quando manca dalle vecchie impostazioni", () => {
    const legacy = { ...settings("ps4") } as {
      accentColor?: string;
    };
    delete legacy.accentColor;

    const { container } = render(
      <AchievementToast
        {...achievement}
        settings={legacy as ReturnType<typeof settings>}
        disableEntryAnimation
      />,
    );

    const toast = container.firstElementChild as HTMLElement;
    expect(toast.style.getPropertyValue("--toast-accent")).toBe("#2f8ad6");
  });

  it("mostra il riflesso solo per gli obiettivi oro", () => {
    const { container, rerender } = render(
      <AchievementToast
        {...achievement}
        points={10}
        settings={settings("classic")}
        disableEntryAnimation
      />,
    );
    expect(container.querySelector(".toast-shine")).toBeNull();

    rerender(
      <AchievementToast
        {...achievement}
        points={25}
        settings={settings("classic")}
        disableEntryAnimation
      />,
    );
    expect(container.querySelector(".toast-shine")).not.toBeNull();
  });

  it("scala la dimensione del toast e del badge con fontSize", () => {
    const { container } = render(
      <AchievementToast
        {...achievement}
        settings={{ ...settings("ps5"), fontSize: 20 }}
        disableEntryAnimation
      />,
    );

    const toast = container.firstElementChild as HTMLElement;
    expect(toast.style.fontSize).toBe("20px");
    // Con font 14 il badge è circa 43px; a 20 deve crescere.
    const badge = Number.parseFloat(
      toast.style.getPropertyValue("--toast-badge"),
    );
    expect(badge).toBeGreaterThan(43);
  });
});
