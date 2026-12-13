"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface WindowState {
  showHeader: boolean;
  showChart: boolean;
  showCard: boolean;
  toggle: (key: "showHeader" | "showChart" | "showCard") => void;
  setAll: (patch: Partial<Pick<WindowState, "showHeader" | "showChart" | "showCard">>) => void;
}

export const useWindowStore = create<WindowState>()(
  persist(
    (set) => ({
      showHeader: true,
      showChart: true,
      showCard: true,
      toggle: (key) => set((s) => ({ [key]: !s[key] })),
      setAll: (patch) => set(patch),
    }),
    { name: "window-visibility-store" }
  )
);