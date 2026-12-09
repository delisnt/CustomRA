import { describe, expect, it } from "vitest";
import {
  EmulatorConfig,
  EmulatorConfigJson,
  emulatorFromJson,
  emulatorToJson,
} from "./types";

describe("conversione EmulatorConfig", () => {
  it("legge la variante per titolo finestra", () => {
    const json: EmulatorConfigJson = {
      id: "1",
      name: "RetroArch",
      logPath: "C:\\ra.log",
      kind: "retroarch",
      windowTitle: "RetroArch",
    };

    expect(emulatorFromJson(json)).toMatchObject({
      targetKind: "windowTitle",
      targetValue: "RetroArch",
    });
  });

  it("legge la variante per nome processo", () => {
    const json: EmulatorConfigJson = {
      id: "2",
      name: "PCSX2",
      logPath: "C:\\pcsx2.log",
      kind: "pcsx2",
      processName: "pcsx2",
    };

    expect(emulatorFromJson(json)).toMatchObject({
      targetKind: "processName",
      targetValue: "pcsx2",
    });
  });

  it("scrive solo la chiave della variante scelta", () => {
    const emu: EmulatorConfig = {
      id: "3",
      name: "Dolphin",
      logPath: "C:\\dolphin.log",
      kind: "dolphin",
      targetKind: "windowTitle",
      targetValue: "Dolphin",
    };

    const json = emulatorToJson(emu);

    expect(json).toEqual({
      id: "3",
      name: "Dolphin",
      logPath: "C:\\dolphin.log",
      kind: "dolphin",
      windowTitle: "Dolphin",
    });
    expect("processName" in json).toBe(false);
  });
});
