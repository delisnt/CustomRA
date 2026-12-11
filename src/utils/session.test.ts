import { describe, expect, it } from "vitest";
import { completionPercent, formatSessionDuration } from "./session";

describe("formatSessionDuration", () => {
  it("formatta minuti e ore", () => {
    expect(formatSessionDuration(0)).toBe("meno di 1 min");
    expect(formatSessionDuration(59)).toBe("meno di 1 min");
    expect(formatSessionDuration(60)).toBe("1 min");
    expect(formatSessionDuration(42 * 60 + 30)).toBe("42 min");
    expect(formatSessionDuration(65 * 60)).toBe("1 h 05 min");
    expect(formatSessionDuration(3 * 3600)).toBe("3 h 00 min");
  });

  it("ignora durate negative (orologio di sistema spostato)", () => {
    expect(formatSessionDuration(-500)).toBe("meno di 1 min");
  });
});

describe("completionPercent", () => {
  it("arrotonda e limita a 100", () => {
    expect(completionPercent(12, 40)).toBe(30);
    expect(completionPercent(1, 3)).toBe(33);
    expect(completionPercent(5, 4)).toBe(100);
  });

  it("senza totale noto è 0", () => {
    expect(completionPercent(0, 0)).toBe(0);
  });
});
