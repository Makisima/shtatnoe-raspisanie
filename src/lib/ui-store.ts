"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UIState {
  viewMode: "view" | "edit";
  setViewMode: (mode: "view" | "edit") => void;
  zoom: number;
  setZoom: (zoom: number) => void;
  selectedNodeId: string | null;
  setSelectedNodeId: (id: string | null) => void;
  theme: string;
  setTheme: (theme: string) => void;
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
    }),
    {
      name: "org-fot-ui-store",
    }
  )
);