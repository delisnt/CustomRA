import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import GameStatusToastBody from "./GameStatusToastBody";

describe("GameStatusToastBody", () => {
  it("mostra titolo e progresso del gioco", () => {
    render(
      <GameStatusToastBody
        game_id={4033}
        game_title="Chrono Trigger"
        game_icon=""
        unlocked={12}
        total={40}
      />,
    );

    expect(screen.getByText("Chrono Trigger")).toBeInTheDocument();
    expect(
      screen.getByText("12/40 obiettivi sbloccati"),
    ).toBeInTheDocument();
  });

  it("mostra il completamento del gioco", () => {
    render(
      <GameStatusToastBody
        game_id={4033}
        game_title="Chrono Trigger"
        game_icon=""
        unlocked={40}
        total={40}
        completed
      />,
    );

    expect(
      screen.getByText("Chrono Trigger completato!"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Tutti gli obiettivi sbloccati (40/40)"),
    ).toBeInTheDocument();
  });

  it("non renderizza l'icona se manca", () => {
    const { container } = render(
      <GameStatusToastBody
        game_id={1}
        game_title="Senza icona"
        game_icon=""
        unlocked={0}
        total={0}
      />,
    );

    expect(container.querySelector("img")).toBeNull();
  });
});
