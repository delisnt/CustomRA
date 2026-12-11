export type Achievement = {
  id: number;
  title: string;
  description: string;
  type: string;
  points: number;
  badge?: string;
  /** Gioco di provenienza; assente nello storico salvato prima. */
  game_title?: string;
};

/** Un gioco completato al 100% nel profilo RetroAchievements. */
export type Completion = {
  title: string;
  icon: string;
  console_name: string;
  awarded_at: string;
};

/** Statistiche del profilo mostrate dalla Dashboard. */
export type UserStats = {
  username: string;
  avatar: string;
  fetched_at: number;
  total_points: number;
  true_points: number;
  rank: number | null;
  total_ranked: number | null;
  games_played: number;
  games_completed: number;
  games_beaten: number;
  recent_completions: Completion[];
};

export type GameStatus = {
  game_id: number;
  game_title: string;
  game_icon: string;
  unlocked: number;
  total: number;
  /** true se il log ha segnalato "hardcore enabled". */
  hardcore: boolean;
};

/// Stato di un watcher di log, inviato dal backend con l'evento
/// `watcher-status`.
export type WatcherStatus = {
  /** Id dell'emulatore: chiave univoca, due emulatori possono avere lo stesso log. */
  id: string;
  emulator: string;
  log_path: string;
  kind: "waiting" | "watching" | "error";
  message: string;
};

export type GameStatusToastProps = Pick<
  GameStatus,
  "game_id" | "game_title" | "game_icon" | "unlocked" | "total" | "hardcore"
> & {
  /** true quando il toast segnala il completamento del gioco. */
  completed?: boolean;
};

export type EmulatorKind = "retroarch" | "pcsx2" | "dolphin" | "custom";

export type WindowTargetKind = "windowTitle" | "processName";

/// Forma in cui il backend salva un emulatore: esattamente uno tra
/// `windowTitle` e `processName` (enum `WindowTarget` lato Rust).
export type EmulatorConfigJson = {
  id: string;
  name: string;
  logPath: string;
  kind: EmulatorKind;
} & ({ windowTitle: string } | { processName: string });

/// Forma usata dal form: il bersaglio è esplicito e sempre valorizzato.
export type EmulatorConfig = {
  id: string;
  name: string;
  logPath: string;
  kind: EmulatorKind;
  targetKind: WindowTargetKind;
  targetValue: string;
};

export function emulatorFromJson(json: EmulatorConfigJson): EmulatorConfig {
  const isProcess = "processName" in json;
  return {
    id: json.id,
    name: json.name,
    logPath: json.logPath,
    kind: json.kind,
    targetKind: isProcess ? "processName" : "windowTitle",
    targetValue: isProcess ? json.processName : json.windowTitle,
  };
}

export function emulatorToJson(emu: EmulatorConfig): EmulatorConfigJson {
  const { targetKind, targetValue, ...rest } = emu;
  return { ...rest, [targetKind]: targetValue } as EmulatorConfigJson;
}

/** Esito di "Prova aggancio": log leggibile e finestra trovata. */
export type EmulatorProbe = {
  log_path: string;
  log_exists: boolean;
  window_found: boolean;
  /** Solo lato frontend: errore dell'invoke. */
  error?: string;
};

export const EMULATOR_PRESETS: Pick<
  EmulatorConfig,
  "name" | "logPath" | "targetKind" | "targetValue" | "kind"
>[] = [
  {
    name: "RetroArch",
    logPath: "C:\\RetroArch-Win64\\logs\\retroarch.log",
    targetKind: "windowTitle",
    targetValue: "RetroArch",
    kind: "retroarch",
  },
  {
    name: "PCSX2",
    logPath: "C:\\Users\\%USERNAME%\\Documents\\PCSX2\\logs\\emuLog.txt",
    targetKind: "processName",
    targetValue: "pcsx2",
    kind: "pcsx2",
  },
  {
    name: "Dolphin",
    logPath:
      "C:\\Users\\%USERNAME%\\AppData\\Roaming\\Dolphin Emulator\\Logs\\dolphin.log",
    targetKind: "windowTitle",
    targetValue: "Dolphin",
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
export type ToastStyleKind = "classic" | "ra" | "ps4" | "ps5" | "xbox360";

export type ToastSettings = {
  style: ToastStyleKind;
  position: ToastPosition;
  offsetX: number;
  offsetY: number;
  durationMs: number;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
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
  accentColor: "#ffffff",
  fontSize: 14,
  width: 384,
  height: 64,
};

export type ToastItem =
  | { kind: "achievement"; toastId: string; data: Achievement }
  | { kind: "game-status"; toastId: string; data: GameStatus }
  | { kind: "game-completed"; toastId: string; data: GameStatus }
  | { kind: "notice"; toastId: string; data: { title: string; text: string } };

/// Obiettivo non ancora sbloccato, come lo manda il backend (`MissingAchievement`).
export type MissingAchievement = {
  id: number;
  title: string;
  description: string;
  points: number;
  /** URL completo dell'icona; stringa vuota se assente. */
  badge: string;
};

/// Scheda del gioco corrente per il pannello (`GameCard` lato Rust).
export type GameCard = {
  status: GameStatus;
  missing: MissingAchievement[];
  /** Secondi Unix del caricamento del gioco. */
  started_at: number;
  /** Obiettivi sbloccati da quando il gioco è stato caricato. */
  session_unlocks: number;
};

export type Achievements = {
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
