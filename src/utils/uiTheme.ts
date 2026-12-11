import { load } from "@tauri-apps/plugin-store";

/** Gli schemi del sito RetroAchievements. */
export type UiScheme = "dark" | "black" | "light";

export type UiSchemeOption = {
  id: UiScheme;
  label: string;
  description: string;
};

export const UI_SCHEMES: UiSchemeOption[] = [
  {
    id: "dark",
    label: "Scuro",
    description: "Il tema classico di RetroAchievements.",
  },
  {
    id: "black",
    label: "Nero",
    description: "Nero pieno, pensato per gli OLED.",
  },
  {
    id: "light",
    label: "Chiaro",
    description: "Per ambienti molto luminosi.",
  },
];

const CACHE_KEY = "uiScheme";
const UI_STORE = "ui.json";
const UI_KEY = "theme";

function isScheme(value: unknown): value is UiScheme {
  return value === "dark" || value === "black" || value === "light";
}

/** Schema letto in modo sincrono all'avvio, prima del primo render. */
export function cachedScheme(): UiScheme {
  try {
    const value = localStorage.getItem(CACHE_KEY);
    return isScheme(value) ? value : "dark";
  } catch {
    return "dark";
  }
}

export function currentScheme(): UiScheme {
  const value = document.documentElement.dataset.scheme;
  return isScheme(value) ? value : cachedScheme();
}

export function applyScheme(scheme: UiScheme) {
  document.documentElement.dataset.scheme = scheme;
  try {
    localStorage.setItem(CACHE_KEY, scheme);
  } catch {
    // localStorage può essere disabilitato: il tema resta applicato alla sessione.
  }
  void syncWindowChrome(scheme);
}

/** Allinea la finestra principale (titolo e sfondo), mai l'overlay trasparente. */
async function syncWindowChrome(scheme: UiScheme) {
  if (!("__TAURI_INTERNALS__" in window)) return;

  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const mainWindow = getCurrentWindow();
    if (mainWindow.label !== "main") return;

    await mainWindow.setTheme(scheme === "light" ? "light" : "dark");
    await mainWindow.setBackgroundColor(
      scheme === "light"
        ? "#f8f8f8"
        : scheme === "black"
          ? "#0a0a0a"
          : "#1a1a1a",
    );
  } catch (err) {
    console.error("Tema della finestra non aggiornato:", err);
  }
}

/** Rilegge lo schema salvato e lo applica; in caso di errore tiene la cache. */
export async function loadStoredScheme(): Promise<UiScheme> {
  try {
    const store = await load(UI_STORE, { autoSave: false });
    const saved = await store.get<UiScheme>(UI_KEY);
    if (isScheme(saved)) {
      applyScheme(saved);
      return saved;
    }
  } catch (err) {
    console.error("Lettura tema interfaccia fallita:", err);
  }
  return cachedScheme();
}

export async function saveScheme(scheme: UiScheme) {
  applyScheme(scheme);
  try {
    const store = await load(UI_STORE, { autoSave: false });
    await store.set(UI_KEY, scheme);
    await store.save();
  } catch (err) {
    console.error("Salvataggio tema interfaccia fallito:", err);
  }
}
