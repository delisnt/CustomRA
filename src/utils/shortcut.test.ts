import { describe, expect, it } from "vitest";
import { formatShortcut, shortcutFromEvent } from "./shortcut";

const key = (code: string, mods: Partial<Record<string, boolean>> = {}) => ({
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods,
});

describe("shortcutFromEvent", () => {
  it("legge un tasto funzione da solo", () => {
    expect(shortcutFromEvent(key("F10"))).toBe("F10");
  });

  it("compone i modificatori in ordine fisso", () => {
    expect(
      shortcutFromEvent(key("KeyP", { shiftKey: true, ctrlKey: true })),
    ).toBe("Ctrl+Shift+KeyP");
    expect(shortcutFromEvent(key("Digit1", { altKey: true }))).toBe(
      "Alt+Digit1",
    );
    expect(shortcutFromEvent(key("F9", { metaKey: true }))).toBe("Super+F9");
  });

  it("aspetta il tasto vero se è premuto solo un modificatore", () => {
    expect(shortcutFromEvent(key("ControlLeft", { ctrlKey: true }))).toBeNull();
    expect(shortcutFromEvent(key("ShiftRight", { shiftKey: true }))).toBeNull();
  });
});

describe("formatShortcut", () => {
  it("rende leggibili lettere, cifre e il tasto Windows", () => {
    expect(formatShortcut("Ctrl+Shift+KeyP")).toBe("Ctrl+Shift+P");
    expect(formatShortcut("Alt+Digit1")).toBe("Alt+1");
    expect(formatShortcut("Super+F9")).toBe("Win+F9");
    expect(formatShortcut("F10")).toBe("F10");
  });
});
