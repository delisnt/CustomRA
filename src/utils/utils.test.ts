import { describe, expect, it } from "vitest";
import { checkTrophy } from "./utils";
import bronze from "../assets/bronze.png";
import silver from "../assets/silver.png";
import gold from "../assets/gold.png";

describe("checkTrophy", () => {
  it("usa il bronzo fino a 10 punti", () => {
    expect(checkTrophy(0)).toBe(bronze);
    expect(checkTrophy(10)).toBe(bronze);
  });

  it("usa l'argento da 11 a 20 punti", () => {
    expect(checkTrophy(11)).toBe(silver);
    expect(checkTrophy(20)).toBe(silver);
  });

  it("usa l'oro sopra i 20 punti", () => {
    expect(checkTrophy(21)).toBe(gold);
    expect(checkTrophy(100)).toBe(gold);
  });
});
