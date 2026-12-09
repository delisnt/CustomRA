export type Achievement = {
  id: number;
  title: string;
  description: string;
  type: string;
  points: number;
  badge?: string;
};

export type GameStatus = {
  game_id: number;
  game_title: string;
  game_icon: string;
  unlocked: number;
  total: number;
};

/// Stato di un watcher di log, inviato dal backend con l'evento
/// `watcher-status`.
export type WatcherStatus = {
  emulator: string;
  log_path: string;
  kind: "waiting" | "watching" | "error";
  message: string;
};

export type GameStatusToastProps = Pick<
  GameStatus,
  "game_id" | "game_title" | "game_icon" | "unlocked" | "total"
>;

export type EmulatorKind = "retroarch" | "pcsx2" | "dolphin" | "custom";

export type EmulatorConfig = {
  id: string;
  name: string;
  logPath: string;
  windowTitle: string; // usato per RetroArch/Dolphin (titolo fisso)
  processName: string; // usato per PCSX2 (titolo finestra variabile)
  kind: EmulatorKind;
};

export const EMULATOR_PRESETS: Pick<
  EmulatorConfig,
  "name" | "logPath" | "windowTitle" | "processName" | "kind"
>[] = [
  {
    name: "RetroArch",
    logPath: "C:\\RetroArch-Win64\\logs\\retroarch.log",
    windowTitle: "RetroArch",
    processName: "",
    kind: "retroarch",
  },
  {
    name: "PCSX2",
    logPath: "C:\\Users\\%USERNAME%\\Documents\\PCSX2\\logs\\emuLog.txt",
    windowTitle: "",
    processName: "pcsx2",
    kind: "pcsx2",
  },
  {
    name: "Dolphin",
    logPath:
      "C:\\Users\\%USERNAME%\\AppData\\Roaming\\Dolphin Emulator\\Logs\\dolphin.log",
    windowTitle: "Dolphin",
    processName: "",
    kind: "dolphin",
  },
];

export type ToastPosition =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"
  | "top"
  | "bottom"
  | "left"
  | "right";
export type ToastStyleKind = "classic" | "ps4" | "ps5" | "xbox360";

export type ToastSettings = {
  style: ToastStyleKind;
  position: ToastPosition;
  offsetX: number;
  offsetY: number;
  durationMs: number;
  backgroundColor: string;
  textColor: string;
  fontSize: number;
  width: number;
  height: number;
};

export const DEFAULT_TOAST_SETTINGS: ToastSettings = {
  style: "classic",
  position: "top-left",
  offsetX: 8,
  offsetY: 8,
  durationMs: 3000,
  backgroundColor: "#000000",
  textColor: "#ffffff",
  fontSize: 14,
  width: 384,
  height: 64,
};

export type ToastItem =
  | { kind: "achievement"; toastId: string; data: Achievement }
  | { kind: "game-status"; toastId: string; data: GameStatus };

export type Achievements = {
  history: ToastItem[];
  queue: ToastItem[];
  add: (item: ToastItem) => void;
  pop: () => void;
};

export type AchievementToastProps = Pick<
  Achievement,
  "title" | "description" | "points" | "badge"
>;

export type ToastPreset = {
  name: string;
  settings: ToastSettings; // ora il preset copre TUTTO, posizione inclusa
};
