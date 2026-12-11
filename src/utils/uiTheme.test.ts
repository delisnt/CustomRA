import { beforeEach, describe, expect, it } from "vitest";
import { applyScheme, cachedScheme, currentScheme } from "./uiTheme";

beforeEach(() => {
  delete document.documentElement.dataset.scheme;
  localStorage.clear();
});

describe("tema dell'interfaccia", () => {
  it("applica e ricorda lo schema", () => {
    applyScheme("light");

    expect(document.documentElement.dataset.scheme).toBe("light");
    expect(cachedScheme()).toBe("light");
    expect(currentScheme()).toBe("light");
  });

  it("accetta anche lo schema nero", () => {
    applyScheme("black");

    expect(document.documentElement.dataset.scheme).toBe("black");
    expect(cachedScheme()).toBe("black");
  });

  it("senza preferenze parte dal tema scuro", () => {
    expect(cachedScheme()).toBe("dark");
    expect(currentScheme()).toBe("dark");
  });
});
