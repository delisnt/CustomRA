import { describe, expect, it } from "vitest";
import { clampToastSettings, normalizeToastSettings } from "./toastSettings";
import { DEFAULT_TOAST_SETTINGS, ToastSettings } from "../types";

function settings(patch: Partial<ToastSettings>): ToastSettings {
  return { ...DEFAULT_TOAST_SETTINGS, ...patch };
}

describe("clampToastSettings", () => {
  it("limita durata, font e dimensioni ai valori minimi e massimi", () => {
    const clamped = clampToastSettings(
      settings({
        durationMs: 99_999,
        fontSize: 0,
        width: 1_000,
        height: 1,
        offsetX: -50,
        offsetY: 999,
      }),
    );

    expect(clamped.durationMs).toBe(10_000);
    expect(clamped.fontSize).toBe(10);
    expect(clamped.width).toBe(600);
    expect(clamped.height).toBe(40);
    expect(clamped.offsetX).toBe(0);
    expect(clamped.offsetY).toBe(200);
  });

  it("lascia intatti stile, posizione e colori", () => {
    const clamped = clampToastSettings(
      settings({ style: "ps5", position: "bottom-right", textColor: "#ff0000" }),
    );

    expect(clamped.style).toBe("ps5");
    expect(clamped.position).toBe("bottom-right");
    expect(clamped.textColor).toBe("#ff0000");
  });

  it("non modifica valori già nei limiti", () => {
    expect(clampToastSettings(DEFAULT_TOAST_SETTINGS)).toEqual(
      DEFAULT_TOAST_SETTINGS,
    );
  });
});

describe("normalizeToastSettings", () => {
  it("aggiunge l'accento di default dello stile alle vecchie impostazioni", () => {
    const legacy: Partial<ToastSettings> = settings({ style: "ps5" });
    delete legacy.accentColor;

    const normalized = normalizeToastSettings(legacy);

    expect(normalized.accentColor).toBe("#6b7280");
  });

  it("conserva i colori personalizzati già salvati", () => {
    const normalized = normalizeToastSettings(
      settings({
        style: "xbox360",
        backgroundColor: "#101010",
        textColor: "#eeeeee",
        accentColor: "#ff8800",
      }),
    );

    expect(normalized.backgroundColor).toBe("#101010");
    expect(normalized.textColor).toBe("#eeeeee");
    expect(normalized.accentColor).toBe("#ff8800");
  });

  it("senza impostazioni salvate parte dai default", () => {
    expect(normalizeToastSettings(null)).toEqual(DEFAULT_TOAST_SETTINGS);
    expect(normalizeToastSettings(undefined)).toEqual(DEFAULT_TOAST_SETTINGS);
  });
});
