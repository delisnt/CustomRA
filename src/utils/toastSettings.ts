import { DEFAULT_TOAST_SETTINGS, ToastSettings } from "../types";
import { TOAST_LIMITS } from "../constants/toastPresets";
import { TOAST_STYLE_COLORS } from "../constants/toastThemes";
import { emit } from "@tauri-apps/api/event";
import { load } from "@tauri-apps/plugin-store";

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Completa le impostazioni lette da `settings.json` con i default mancanti.
 * Serve anche alle configurazioni salvate prima dell'introduzione di
 * `accentColor`: lo stile scelto fornisce il colore d'accento di partenza.
 */
export function normalizeToastSettings(
  saved?: Partial<ToastSettings> | null,
): ToastSettings {
  const style = saved?.style ?? DEFAULT_TOAST_SETTINGS.style;
  const styleColors = TOAST_STYLE_COLORS[style] ?? TOAST_STYLE_COLORS.classic;

  return {
    ...DEFAULT_TOAST_SETTINGS,
    ...styleColors,
    ...saved,
    style,
    backgroundColor: saved?.backgroundColor || styleColors.backgroundColor,
    textColor: saved?.textColor || styleColors.textColor,
    accentColor: saved?.accentColor || styleColors.accentColor,
  };
}

export function clampToastSettings(settings: ToastSettings): ToastSettings {
  return {
    ...settings,
    durationMs: clampNumber(
      settings.durationMs,
      TOAST_LIMITS.durationMs.min,
      TOAST_LIMITS.durationMs.max,
    ),
    fontSize: clampNumber(
      settings.fontSize,
      TOAST_LIMITS.fontSize.min,
      TOAST_LIMITS.fontSize.max,
    ),
    width: clampNumber(
      settings.width,
      TOAST_LIMITS.width.min,
      TOAST_LIMITS.width.max,
    ),
    height: clampNumber(
      settings.height,
      TOAST_LIMITS.height.min,
      TOAST_LIMITS.height.max,
    ),
    offsetX: clampNumber(
      settings.offsetX,
      TOAST_LIMITS.offsetX.min,
      TOAST_LIMITS.offsetX.max,
    ),
    offsetY: clampNumber(
      settings.offsetY,
      TOAST_LIMITS.offsetY.min,
      TOAST_LIMITS.offsetY.max,
    ),
  };
}

export async function saveToastSettings(settings: ToastSettings) {
  const store = await load("settings.json", { autoSave: false });
  await store.set("toastSettings", settings);
  await store.save();
  await emit("toast-settings-updated", settings);
}
