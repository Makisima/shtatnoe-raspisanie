"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface WindowState {
  /** Показывать шапку с метриками ФОТ */
  showHeader: boolean;
  /** Показывать панель оргструктуры (схема/список) */
  showChart: boolean;
  /** Показывать правую панель с карточкой */
  showCard: boolean;
  /** Переключить видимость окна */
  toggle: (key: "showHeader" | "showChart" | "showCard") => void;
  /** Установить видимость напрямую */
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
