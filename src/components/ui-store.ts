import { create } from 'zustand'
import type { ViewMode } from '@/lib/types'

interface UIState {
  selectedId: string | null
  selectNode: (id: string | null) => void
  viewMode: ViewMode
  setViewMode: (mode: ViewMode) => void
  currentThemeId: string
  setTheme: (id: string) => void
  chartZoom: number
  chartScrollLeft: number
  chartScrollTop: number
  setChartViewport: (zoom: number, left: number, top: number) => void
  collapsedInChartIds: string[]
  toggleCollapsedInChart: (id: string) => void
  setCollapsedInChart: (ids: string[]) => void
  positionOverrides: Record<string, { x: number; y: number }>
  setPositionOverride: (nodeId: string, pos: { x: number; y: number }) => void
  resetPositions: () => void
}

export const useUIStore = create<UIState>((set) => ({
  selectedId: null,
  selectNode: (id) => set({ selectedId: id }),
  viewMode: 'edit',
  setViewMode: (mode) => set({ viewMode: mode }),
  currentThemeId: 'default',
  setTheme: (id) => set({ currentThemeId: id }),
  chartZoom: 1,
  chartScrollLeft: 0,
  chartScrollTop: 0,
  setChartViewport: (zoom, left, top) => set({ chartZoom: zoom, chartScrollLeft: left, chartScrollTop: top }),
  collapsedInChartIds: [],
  toggleCollapsedInChart: (id) => set((s) => ({
    collapsedInChartIds: s.collapsedInChartIds.includes(id)
      ? s.collapsedInChartIds.filter(x => x !== id)
      : [...s.collapsedInChartIds, id]
  })),
  setCollapsedInChart: (ids) => set({ collapsedInChartIds: ids }),
  positionOverrides: {},
  setPositionOverride: (nodeId, pos) => set((s) => ({
    positionOverrides: { ...s.positionOverrides, [nodeId]: pos }
  })),
  resetPositions: () => set({ positionOverrides: {} }),
}))