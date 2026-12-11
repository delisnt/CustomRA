import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import NoticeToast from "./NoticeToast";
import { DEFAULT_TOAST_SETTINGS, ToastStyleKind } from "../../types";

afterEach(cleanup);

describe("NoticeToast", () => {
  it.each<ToastStyleKind>(["classic", "ra", "ps4", "ps5", "xbox360"])(
    "mostra titolo e testo nello stile %s",
    (style) => {
      render(
        <NoticeToast
          title="RAbuddy è passato in overlay"
          text="Premi F10 per aprire il pannello"
          settings={{ ...DEFAULT_TOAST_SETTINGS, style }}
          disableEntryAnimation
        />,
      );

      expect(
        screen.getByText("RAbuddy è passato in overlay"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Premi F10 per aprire il pannello"),
      ).toBeInTheDocument();
    },
  );
});
