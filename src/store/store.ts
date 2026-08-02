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
  history: [],
  settings: DEFAULT_TOAST_SETTINGS,
  add: (data: ToastItem) => set((state) => ({ queue: [...state.queue, data] })),
  pop: () =>
    set((state) => {
      if (state.queue.length === 0) return state;
      const [next, ...rest] = state.queue;
      return { queue: rest, history: [...state.history, next] };
    }),
  setSettings: (settings) => set({ settings }),
}));
