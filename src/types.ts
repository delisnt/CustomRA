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

export type GameStatusToastProps = Pick<
  GameStatus,
  "game_id" | "game_title" | "game_icon" | "unlocked" | "total"
>;

export type ToastPosition =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"
  | "top"
  | "bottom"
  | "left"
  | "right";
export type ToastSettings = {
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
