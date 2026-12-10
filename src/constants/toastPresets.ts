import { ToastPreset } from "../types";

export const TOAST_PRESETS: ToastPreset[] = [
  {
    name: "Classico",
    settings: {
      style: "classic",
      position: "top-left",
      offsetX: 8,
      offsetY: 8,
      backgroundColor: "#000000",
      textColor: "#ffffff",
      accentColor: "#ffffff",
      fontSize: 14,
      width: 384,
      height: 64,
      durationMs: 3000,
    },
  },
  {
    name: "Neon",
    settings: {
      style: "classic",
      position: "top-right",
      offsetX: 12,
      offsetY: 12,
      backgroundColor: "#1a0033",
      textColor: "#00ffcc",
      accentColor: "#ff2fd0",
      fontSize: 16,
      width: 420,
      height: 72,
      durationMs: 4000,
    },
  },
  {
    name: "Minimal",
    settings: {
      style: "classic",
      position: "bottom-right",
      offsetX: 16,
      offsetY: 16,
      backgroundColor: "#ffffff",
      textColor: "#111111",
      accentColor: "#111111",
      fontSize: 13,
      width: 320,
      height: 56,
      durationMs: 2500,
    },
  },
  {
    name: "Retro CRT",
    settings: {
      style: "classic",
      position: "bottom-left",
      offsetX: 10,
      offsetY: 10,
      backgroundColor: "#0d1b0d",
      textColor: "#33ff33",
      accentColor: "#33ff33",
      fontSize: 15,
      width: 400,
      height: 68,
      durationMs: 3500,
    },
  },
];

export const TOAST_LIMITS = {
  durationMs: { min: 1000, max: 10000 },
  fontSize: { min: 10, max: 32 },
  width: { min: 200, max: 600 },
  height: { min: 40, max: 160 },
  offsetX: { min: 0, max: 200 },
  offsetY: { min: 0, max: 200 },
};
