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
};

export const useStore = create<StoreState>()((set) => ({
  queue: [],
  settings: DEFAULT_TOAST_SETTINGS,
  add: (data: ToastItem) => set((state) => ({ queue: [...state.queue, data] })),
  pop: () =>
    set((state) =>
      state.queue.length === 0
        ? state
        : { queue: state.queue.slice(1) },
    ),
  setSettings: (settings) => set({ settings }),
}));
