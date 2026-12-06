"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface WindowState {
  showHeader: boolean;
  showChart: boolean;
  showCard: boolean;
  setShowHeader: (value: boolean) => void;
  setShowChart: (value: boolean) => void;
  setShowCard: (value: boolean) => void;
  toggleHeader: () => void;
  toggleChart: () => void;
  toggleCard: () => void;
  showAll: () => void;
  hideAll: () => void;
}

export const useWindowStore = create<WindowState>()(
  persist(
    (set) => ({
      showHeader: true,
      showChart: true,
      showCard: true,
      setShowHeader: (value) => set({ showHeader: value }),
      setShowChart: (value) => set({ showChart: value }),
      setShowCard: (value) => set({ showCard: value }),
      toggleHeader: () => set((s) => ({ showHeader: !s.showHeader })),
      toggleChart: () => set((s) => ({ showChart: !s.showChart })),
      toggleCard: () => set((s) => ({ showCard: !s.showCard })),
      showAll: () => set({ showHeader: true, showChart: true, showCard: true }),
      hideAll: () => set({ showHeader: false, showChart: false, showCard: false }),
    }),
    { name: "window-visibility-store" }
  )
);