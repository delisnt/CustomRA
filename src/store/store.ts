import { create } from "zustand";
import {
  Achievements,
  ToastItem,
  ToastSettings,
  DEFAULT_TOAST_SETTINGS,
} from "../types";

type StoreState = Achievements & {
  settings: ToastSettings;
  setSettings: (settings: ToastSettings) => void;
  /** Toast silenziati dal pannello: restano solo gli avvisi dell'app. */
  muted: boolean;
  setMuted: (muted: boolean) => void;
};

export const useStore = create<StoreState>()((set) => ({
  queue: [],
  settings: DEFAULT_TOAST_SETTINGS,
  muted: false,
  setMuted: (muted) => set({ muted }),
  add: (data: ToastItem) =>
    set((state) =>
      state.muted && data.kind !== "notice"
        ? state
        : { queue: [...state.queue, data] },
    ),
  pop: () =>
    set((state) =>
      state.queue.length === 0 ? state : { queue: state.queue.slice(1) },
    ),
  setSettings: (settings) => set({ settings }),
}));
