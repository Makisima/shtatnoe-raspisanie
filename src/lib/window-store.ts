"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface WindowState {
  showHeader: boolean;
  showChart: boolean;
  showCard: boolean;
  toggle: (key: "showHeader" | "showChart" | "showCard") => void;
  set: (patch: Partial<Pick<WindowState, "showHeader" | "showChart" | "showCard">>) => void;
}

export const useWindowStore = create<WindowState>()(
  persist(
    (set) => ({
      showHeader: true,
      showChart: true,
      showCard: true,
      toggle: (key) => set((s) => ({ [key]: !s[key] })),
      set: (patch) => set(patch),
    }),
    { name: "window-visibility-store" }
  )
);
