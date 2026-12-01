"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UIState {
  // Режим просмотра/редактирования
  viewMode: "view" | "edit";
  setViewMode: (mode: "view" | "edit") => void;

  // Зум схемы
  zoom: number;
  setZoom: (zoom: number) => void;

  // Выбранный узел
  selectedNodeId: string | null;
  setSelectedNodeId: (id: string | null) => void;

  // Тема оформления
  theme: string;
  setTheme: (theme: string) => void;

  // Развернутые узлы в дереве (org-tree.tsx)
  expandedIds: string[];
  toggleExpand: (id: string) => void;
  expandAll: (ids: string[]) => void;
  collapseAll: () => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      viewMode: "edit",
      setViewMode: (mode) => set({ viewMode: mode }),

      zoom: 1,
      setZoom: (zoom) => set({ zoom }),

      selectedNodeId: null,
      setSelectedNodeId: (id) => set({ selectedNodeId: id }),

      theme: "default",
      setTheme: (theme) => set({ theme }),

      // Развернутые узлы — UI-состояние, сохраняется в localStorage
      expandedIds: [],
      toggleExpand: (id) =>
        set((s) => ({
          expandedIds: s.expandedIds.includes(id)
            ? s.expandedIds.filter((x) => x !== id)
            : [...s.expandedIds, id],
        })),
      expandAll: (ids) => set({ expandedIds: ids }),
      collapseAll: () => set({ expandedIds: [] }),
    }),
    {
      name: "org-fot-ui-store",
    }
  )
);
