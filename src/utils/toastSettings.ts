import { ToastSettings } from "../types";
import { TOAST_LIMITS } from "../constants/toastPresets";
import { emit } from "@tauri-apps/api/event";
import { load } from "@tauri-apps/plugin-store";

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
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
